// DOIS TOQUES SEGUIDOS NAS DEFINIÇÕES DA CONTA (30 dez 2026). Num telemóvel estreito, a janela que pergunta põe o botão
// que confirma mesmo por baixo do dedo que a abriu: dois toques seguidos em «Apagar a conta» apagavam-na sem ninguém ler
// a pergunta. Aqui leva-se o botão que abre à altura de cada botão da janela e de fora dela, e dão-se dois toques
// seguidos, com o dedo à esquerda, ao meio e à direita: nenhum pedido pode sair e a pergunta tem de ficar à vista. No
// fim, com a janela já assente, um toque tem de confirmar.
// Não corre na CI (precisa do Playwright), mas não precisa de servidores: as páginas saem do _site/ e a conta é inventada
// aqui; nada chega à rede. Menos de um minuto:
//   node scripts/build.mjs --sem-imagens && node scripts/pente-fino-dois-toques.mjs [chromium,webkit]
//   (PLAYWRIGHT=<pasta do pacote>; sem a variável: ~/Websites/carimbo/node_modules/playwright)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || path.join(os.homedir(), 'Websites', 'carimbo', 'node_modules', 'playwright'));

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '_site');
const B = 'https://loja.test';   // não existe: tudo o que a página pede é respondido aqui
const MOTORES = (process.argv[2] || 'chromium,webkit').split(',');
const ECRAS = [[320, 568], [360, 640], [360, 740], [390, 664]];
const BOTOES = [['«Apagar a conta»', '[data-conta-apagar]', '/conta/api/apagar'], ['«Sair em todos os aparelhos»', '[data-conta-sair-todos]', '/conta/api/sair-todos']];
const JANELA = '[data-conta-janela][open]';
const SEGUIDOS = 400;   // ms: com a máquina ocupada os dois toques afastam-se, e esse par repete-se
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const CONTA = { conta: 'ensaio', email: 'ensaio@exemplo.pt', nome: '', dados: null, encomendas: [], garantias: [], cartao: { por_cartao: 5, total: 2, atuais: 2, disponiveis: 0 } };

let mal = 0;
function certo(cond, nome, detalhe) {
  if (!cond) mal += 1;
  console.log(`  ${cond ? '✓' : '✗'} ${nome}${cond ? '' : `  — ${detalhe}`}`);
}

async function ensaiar(browser, [width, height]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'pt-PT' });
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  const pedidos = [];
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== B) return r.abort();
    if (u.pathname === '/conta/api/eu') return r.fulfill({ json: CONTA });
    // recusa-se, para a mesma conta servir a posição seguinte; aqui só interessa se o pedido saiu
    if (u.pathname.startsWith('/conta/api/')) { pedidos.push(u.pathname); return r.fulfill({ status: 500, json: { erro: 'Ensaio.' } }); }
    let f = path.join(SITE, decodeURIComponent(u.pathname));
    if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ body: fs.readFileSync(f), contentType: TIPOS[path.extname(f).slice(1)] || 'application/octet-stream' });
  });
  await p.addInitScript(() => { window.__toques = []; addEventListener('click', () => window.__toques.push(performance.now()), true); });
  await p.goto(`${B}/conta/`);
  await p.waitForSelector('[data-conta-lista]:not([hidden])');
  await p.click('.conta__definicoes summary');
  const fechar = async () => { await p.keyboard.press('Escape'); await p.waitForSelector(JANELA, { state: 'detached' }); };
  const maus = [], saiu = [];
  let esperados = 0, pares = 0, porBaixo = 0;
  for (const [nome, botao, caminho] of BOTOES) {
    await p.click(botao);
    const alturas = await p.$eval(JANELA, (d) => {
      const meio = (v) => { const c = d.querySelector(`button[value="${v}"]`).getBoundingClientRect(); return Math.round(c.y + c.height / 2); };
      return [...new Set([meio('sim'), meio('nao'), Math.round((d.getBoundingClientRect().bottom + innerHeight) / 2)])];
    });
    await fechar();
    for (const y of alturas) {
      for (const parte of [0.05, 0.5, 0.95]) {
        esperados += 1;
        for (let vez = 0; vez < 5; vez += 1) {
          const x = await p.$eval(botao, (e, [y, parte]) => {
            const c = e.getBoundingClientRect();
            scrollBy({ top: c.y + c.height / 2 - y, behavior: 'instant' });
            window.__toques = [];
            const px = c.x + c.width * parte;
            return document.elementFromPoint(px, y)?.closest('button') === e ? px : null;
          }, [y, parte]);
          if (x === null) { maus.push(`${nome} a ${y} px do topo, dedo a ${parte * 100} %: não se chega ao botão`); break; }
          pedidos.length = 0;
          await p.touchscreen.tap(x, y);
          await p.waitForTimeout(120);
          await p.touchscreen.tap(x, y);
          await p.waitForTimeout(120);
          const entre = await p.evaluate(() => (window.__toques.length > 1 ? window.__toques[1] - window.__toques[0] : Infinity));
          const [aberta, pergunta, vermelho] = await p.evaluate(([x, y, j]) => { const d = document.querySelector(j); return [!!d, !!d?.querySelector('button[value="sim"]'), document.elementFromPoint(x, y)?.value === 'sim']; }, [x, y, JANELA]);
          const pediu = pedidos.includes(caminho);
          if (aberta || pediu) { await p.waitForSelector(JANELA); await fechar(); }
          if (entre > SEGUIDOS) continue;
          pares += 1;
          if (vermelho) porBaixo += 1;
          if (pediu || !pergunta) maus.push(`${nome} a ${y} px do topo, dedo a ${parte * 100} %: ${pediu ? 'o pedido saiu' : 'a pergunta fechou-se'}`);
          break;
        }
      }
    }
    // e um toque a sério, com a janela já assente, confirma
    pedidos.length = 0;
    await p.click(botao);
    await p.waitForTimeout(700);
    await p.tap(`${JANELA} button[value="sim"]`);
    await p.waitForFunction((j) => /Ensaio/.test(document.querySelector(j)?.textContent ?? ''), JANELA).catch(() => {});
    if (pedidos.join() === caminho) saiu.push(nome);
    await p.reload();
    await p.waitForSelector('[data-conta-lista]:not([hidden])');
    await p.click('.conta__definicoes summary');
  }
  await ctx.close();
  if (pares < esperados) maus.push(`só ${pares} dos ${esperados} pares de toques saíram seguidos`);
  return { ecra: `${width}×${height}`, maus, pares, porBaixo, saiu };
}

for (const motor of MOTORES) {
  console.log(`\n▸ ${motor}`);
  const browser = await pw[motor].launch();
  try {
    const r = [];
    for (const ecra of ECRAS) r.push(await ensaiar(browser, ecra));
    const maus = r.flatMap((x) => x.maus.map((m) => `${x.ecra} ${m}`));
    certo(!maus.length, `dois toques seguidos só abrem a pergunta (${r.reduce((n, x) => n + x.pares, 0)} pares, ${r.map((x) => x.ecra).join(', ')})`, maus.join('; '));
    // sem isto a prova não provava nada: o botão que confirma tem de estar mesmo por baixo do dedo
    certo(maus.length || r.filter((x) => x.porBaixo >= 3).length >= 3, 'e o botão que confirma estava mesmo por baixo do dedo', r.map((x) => `${x.ecra}: ${x.porBaixo}`).join(', '));
    certo(r.every((x) => x.saiu.length === BOTOES.length), 'com a janela já assente, um toque confirma', r.map((x) => `${x.ecra}: ${x.saiu.join(' e ') || 'nenhum'}`).join('; '));
  } catch (e) { certo(false, `a corrida no ${motor} chegou ao fim`, String(e?.stack || e).split('\n').slice(0, 4).join(' | ')); }
  await browser.close();
}
console.log(mal ? `\n${mal} erradas` : '\ntudo certo');
process.exit(mal ? 1 : 0);
