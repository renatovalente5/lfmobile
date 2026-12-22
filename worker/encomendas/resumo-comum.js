/* O RESUMO PARA O PAINEL DA R-DIGITAL: a parte comum a todas as lojas.
 *
 * O painel pergunta de hora a hora quanto se vendeu em cada dia. Daqui saem só totais: nunca um nome, um contacto nem um
 * número de encomenda. Quem o chama é a entrada `Resumo` (resumo.js), que só existe para outro Worker da mesma conta.
 *
 * O ORIGINAL é r-digital-painel/lojas/resumo-comum.js, e vai igual para todas as lojas: muda-se lá e copia-se. */

const LISBOA = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaDeLisboa = (iso) => LISBOA.format(new Date(iso));

const soma = (lista) => lista.reduce((t, x) => t + x.cents, 0);
const porDia = (mapa) => [...mapa.values()].sort((a, b) => a.dia.localeCompare(b.dia));

/** Os totais de umas encomendas já reduzidas a:
 *    { criada: ISO, entradas: [{ em, cents, taxa_cents? }], saidas: [{ em, cents }],
 *      por_tratar: paga e ainda não enviada, entregue nem levantada, estranha: anulada ou expirada }
 *  Cada euro conta no dia (de Lisboa) em que entrou ou saiu; a encomenda, no dia em que entrou o primeiro. */
export function contar(encomendas, { desde, ate }) {
  const dias = new Map();
  const paradas = new Map();
  let ultima_tentativa = null;
  let estranhas = 0;
  const noDia = (dia) => {
    if (dia < desde || dia > ate) return null;
    if (!dias.has(dia)) dias.set(dia, { dia, vendas: 0, vendido_cents: 0, devolvido_cents: 0, taxas_cents: 0 });
    return dias.get(dia);
  };
  for (const e of encomendas) {
    const criada = diaDeLisboa(e.criada);
    if (!ultima_tentativa || criada > ultima_tentativa) ultima_tentativa = criada;
    const entradas = [...e.entradas].sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
    entradas.forEach((x, i) => {
      const d = noDia(diaDeLisboa(x.em));
      if (!d) return;
      if (i === 0) d.vendas += 1;
      d.vendido_cents += x.cents;
      d.taxas_cents = d.taxas_cents === null || !Number.isInteger(x.taxa_cents) ? null : d.taxas_cents + x.taxa_cents;
    });
    for (const x of e.saidas) {
      const d = noDia(diaDeLisboa(x.em));
      if (d) d.devolvido_cents += x.cents;
    }
    const fica = soma(entradas) - soma(e.saidas);
    if (fica <= 0) continue;
    if (e.por_tratar) {
      const dia = diaDeLisboa(entradas[0].em);
      const p = paradas.get(dia) ?? { dia, n: 0, cents: 0 };
      paradas.set(dia, { dia, n: p.n + 1, cents: p.cents + fica });
    }
    if (e.estranha) estranhas += 1;
  }
  return { dias: porDia(dias), por_tratar: porDia(paradas), ultima_tentativa, estranhas };
}

/** A resposta inteira, a partir do KV das encomendas.
 *    listar()      as chaves com os metadados: { name: 'order:<id>', metadata: { estado, criada_em, actualizada_em } }
 *    ler(id)       a encomenda, ou null se já não existir
 *    reduzir(enc)  a encomenda no formato do contar(), ou null se for de teste
 *    abertos       os estados em que uma encomenda paga ainda está por enviar ou entregar
 *    visitas(j)    [{ dia, visitas }], nas lojas que as contam
 *  Só se abrem as encomendas mexidas na janela e as que podem estar por tratar. Se uma não se conseguir ler, a resposta
 *  inteira falha: um erro vê-se no painel, um total a menos não. */
export async function totaisDasEncomendas(janela, { listar, ler, reduzir, abertos = ['paga', 'pronta'], visitas = null }) {
  const abrir = [];
  const fechadas = [];
  for await (const { name, metadata: m } of listar()) {
    const id = name.slice(name.indexOf(':') + 1);
    const mexida = !m?.actualizada_em || !m.criada_em || diaDeLisboa(m.actualizada_em) >= janela.desde;
    if (mexida || abertos.includes(m.estado)) abrir.push(id);
    else fechadas.push({ criada: m.criada_em, entradas: [], saidas: [], por_tratar: false, estranha: false });
  }
  const lidas = [];
  for (let i = 0; i < abrir.length; i += 20) lidas.push(...await Promise.all(abrir.slice(i, i + 20).map((id) => ler(id))));
  const encomendas = lidas.filter(Boolean).map((e) => reduzir(e)).filter(Boolean);
  return { v: 1, ...contar([...fechadas, ...encomendas], janela), visitas: visitas ? await visitas(janela) : null };
}

/** As chaves `order:` de um KV, página a página. */
export async function* chavesDe(kv, prefix = 'order:') {
  let cursor;
  do {
    const p = await kv.list({ prefix, cursor });
    yield* p.keys;
    cursor = p.list_complete ? null : p.cursor;
  } while (cursor);
}

/** As visitas por dia, nas lojas que as contam (a tabela `visitas` da D1). Sem elas, o resto dos totais segue na mesma. */
export async function visitasPorDia(db, { desde, ate }) {
  if (!db) return null;
  try {
    return (await db.prepare('SELECT dia, SUM(visitas) AS visitas FROM visitas WHERE dia BETWEEN ? AND ? GROUP BY dia').bind(desde, ate).all()).results;
  } catch (e) {
    console.error('RESUMO SEM VISITAS', e.message);
    return null;
  }
}

/** Quando a encomenda mudou para um estado (a primeira linha do histórico com ele), ou null. */
export const quandoFicou = (enc, estado) => (enc.historico ?? []).find((h) => h.estado === estado)?.em ?? null;

/** Uma encomenda das lojas com Stripe, no formato do contar(). O `stripe.pago_em` só o webhook o grava. Uma marcada «paga»
 *  à mão só tem a linha do histórico; se depois for anulada, o dinheiro voltou por fora. */
export function daStripe(enc, { criada = enc.criada_em, total = enc.total_cents, abertos = ['paga', 'pronta'] } = {}) {
  const cobrada = enc.stripe?.pago_em;
  const em = cobrada ?? quandoFicou(enc, 'paga');
  const saidas = devolucoesDoStripe(enc);
  if (em && !cobrada && enc.estado === 'anulada') saidas.push({ em: quandoFicou(enc, 'anulada'), cents: total });
  return { criada, entradas: em ? [{ em, cents: total }] : [], saidas, por_tratar: abertos.includes(enc.estado), estranha: enc.estado === 'anulada' };
}

/** O que a Stripe devolveu, com o dia de cada devolução. As notas do histórico dizem o total devolvido até ali. */
function devolucoesDoStripe(enc) {
  const total = enc.stripe?.reembolsado_cents ?? 0;
  const saidas = [];
  let ja = 0;
  const ate = (cents, em) => { if (cents > ja) { saidas.push({ em, cents: cents - ja }); ja = cents; } };
  for (const h of total ? enc.historico ?? [] : []) {
    const parcial = /^Reembolso parcial: (\d+),(\d{2}) €/.exec(h.nota ?? '');
    if (h.estado === 'reembolsada') ate(total, h.em);
    else if (parcial) ate(Math.min(total, Number(parcial[1] + parcial[2])), h.em);
  }
  ate(total, enc.actualizada_em);
  return saidas;
}

/** Uma encomenda de teste não é uma venda: quem comprou tem o email da loja, ou o número dela está em ENCOMENDAS_DE_TESTE
 *  (os números separados por vírgulas; põe-se com `wrangler secret put`, para não ficarem no repositório). */
export function deTeste(id, enc, env) {
  const limpo = (x) => String(x ?? '').trim().toLowerCase();
  const quem = limpo(enc.cliente?.email);
  return String(env.ENCOMENDAS_DE_TESTE ?? '').split(',').some((x) => x.trim() === id)
    || (quem !== '' && [env.STORE_EMAIL, enc.empresa?.email].map(limpo).includes(quem));
}
