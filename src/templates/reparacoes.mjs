// AS REPARAÇÕES, como a iServices e melhor (o Renato, 9 nov 2026: «Para a página das reparações ele
// gosta de um sistema como a iServices tem»). Três páginas:
//   /reparacoes/            escolher o aparelho (marca → família → modelo, com procura; Apple e
//                           Samsung à vista, as outras marcas atrás de «Outras») e a grelha
//                           dos problemas, cada um com a explicação e os sintomas;
//   /reparacoes/<família>/  os modelos de uma família (iPhone, Galaxy S…), para quem chega do Google
//                           ou do rodapé;
//   /reparacoes/<modelo>/   as reparações daquele modelo com o preço (ou «Pedir orçamento»), os
//                           níveis (o ecrã compatível, de qualidade original ou original) e a marcação
//                           pelo WhatsApp com tudo escrito; por baixo, as películas para aquele modelo.
// Os preços são só os que o Leandro deu (22 nov 2026: «Outras [reparações] que tenha no site e eu não tenha
// valor, metes pedir orçamento»); o diagnóstico, a mão de obra e a oxidação estão nas tabelas da /reparacoes/.
// Melhor do que a iServices: tudo numa página (escolher o nível não abre outra), várias reparações de
// uma vez com o total, e a película já com o modelo escolhido.
import { esc, euros, numeroWhatsApp, resumir } from './util.mjs';
import { icones, iconeReparacao } from './icones.mjs';
import { usarAparelho, spriteAparelhos } from './aparelhos.mjs';
import { migalhas, imagem, cartaoProduto, notaPorConfirmar, convite } from './componentes.mjs';
import { reparacoesDoModelo, servicosDasReparacoes } from '../lib/regras.mjs';

const nomeMarca = (ctx, id) => (ctx.aparelhos.marcas.find((m) => m.id === id) || {}).nome || '';
const familiaDe = (ctx, id) => ctx.aparelhos.familias.find((f) => f.id === id);
const modelosDaFamilia = (ctx, id) => ctx.aparelhos.modelos.filter((m) => m.familia === id);
/* «do iPhone», mas «da PlayStation»: as consolas dizem-se no feminino («a PS5»). */
const doAparelho = (x) => (x?.tipo === 'consola' ? 'da' : 'do');
const oMeu = (x) => (x?.tipo === 'consola' ? 'a minha' : 'o meu');
/* «Reparação iPhone 15», mas «Reparação de portátil»: os computadores não são modelos com nome. */
const reparacaoDe = (x) => (x.tipo === 'computador' ? `de ${x.nome.toLowerCase()}` : x.nome);

/* A DESCRIÇÃO PARA O GOOGLE com uma lista de nomes: «antes» + os nomes que couberem + «depois», sem passar dos ~158
   caracteres que o resultado mostra (22 nov 2026: as das famílias tinham até 246, e as dos modelos cortavam a meio de
   uma palavra). */
function frasesQueCabem(antes, nomes, depois, max = 158) {
  let usados = [];
  for (const n of nomes) {
    const prova = [...usados, n];
    if (`${antes}${prova.join(', ')}${prova.length < nomes.length ? ' e outros' : ''}. ${depois}`.length > max) break;
    usados = prova;
  }
  if (!usados.length) return resumir(`${antes.replace(/[:\s]+$/, '')}. ${depois}`, max);
  const lista = usados.length < nomes.length ? `${usados.join(', ')} e outros` : usados.join(', ').replace(/, ([^,]*)$/, ' e $1');
  return `${antes}${lista}. ${depois}`;
}
/* Um modelo com preços do Leandro (não só o diagnóstico e o software, que são de toda a loja). */
const temPrecosProprios = (reps) => reps.some((r) => r.preco !== null && !r.precoGeral && !r.porConfirmar);

/* O preço de uma reparação, como se diz na lista: «129,90 €», «desde 129,90 €», «Grátis» ou
   «Pedir orçamento» (o Leandro, 22 nov 2026: sem o valor dele, «pedir orçamento»; o diagnóstico deixou
   de ser grátis nesse dia, por isso o orçamento já não se diz grátis). */
export function precoDaReparacao(r) {
  if (r.gratis) return 'Grátis';
  if (r.preco === null) return r.orcamento ? 'Depois do diagnóstico' : 'Pedir orçamento';
  return `${r.desde ? 'desde ' : ''}${euros(r.preco)}`;
}

/* A ESCOLHA DO APARELHO: a marca, a família e o modelo. Sem JavaScript, as famílias são ligações
   para as páginas delas e os modelos estão todos à vista; com JavaScript (reparacoes.js), a marca e
   a família filtram a lista e a procura encontra pelo nome. */
export function seletorDeModelo(ctx, { id = 'escolher', destino = 'reparacoes', titulo = 'Escolha o seu aparelho' } = {}) {
  const { marcas, familias } = ctx.aparelhos;
  const comModelos = familias.filter((f) => modelosDaFamilia(ctx, f.id).length);
  // Apple e Samsung à vista; as outras marcas (o dono repara todas, 9 nov 2026) atrás de «Outras»
  const comFamilias = marcas.filter((m) => comModelos.some((f) => f.marca === m.id));
  // os computadores (11 nov 2026) não são uma marca: ficam à vista, depois da Apple e da Samsung
  const deComputadores = (m) => comModelos.some((f) => f.marca === m.id && f.tipo === 'computador');
  const principais = [...comFamilias.filter((m) => !deComputadores(m)).slice(0, 2), ...comFamilias.filter(deComputadores)];
  const outras = comFamilias.filter((m) => !principais.includes(m));
  return `<div class="seletor" id="${id}" data-seletor="${destino}">
  <p class="seletor__titulo">${esc(titulo)}</p>
  <div class="seletor__marcas${outras.length ? ' seletor__marcas--com-outras' : ''}" role="group" aria-label="Marca">
    ${principais.map((m, i) => `<button class="seletor__marca" type="button" data-marca="${esc(m.id)}" aria-pressed="${i === 0 ? 'true' : 'false'}">${deComputadores(m) ? 'PC<span class="visualmente-escondido"> e portáteis</span>' : esc(m.nome)}</button>`).join('')}
    ${outras.length ? `<button class="seletor__marca" type="button" data-outras aria-pressed="false" aria-expanded="false" aria-controls="${id}-outras">Outras<span class="visualmente-escondido"> marcas</span></button>` : ''}
  </div>
  ${outras.length ? `<div class="seletor__outras" id="${id}-outras" role="group" aria-label="Outras marcas" hidden>
    ${outras.map((m) => `<button class="seletor__outra" type="button" data-marca="${esc(m.id)}" aria-pressed="false">${esc(m.nome)}</button>`).join('')}
  </div>` : ''}
  <ul class="seletor__familias" aria-label="Aparelho">
    ${comModelos.map((f) => `<li><a class="seletor__familia" href="${ctx.url(`/reparacoes/${f.id}/`)}" data-familia="${esc(f.id)}" data-marca-da-familia="${esc(f.marca)}">${esc(f.nome)}</a></li>`).join('')}
  </ul>
  <div class="seletor__procura">
    <label class="visualmente-escondido" for="${id}-procura">Procurar o modelo</label>
    ${icones.pesquisa}<input id="${id}-procura" type="search" placeholder="Modelo (ex.: 13 Pro, S24)" autocomplete="off" data-seletor-procura>
  </div>
  <ul class="seletor__modelos" data-seletor-modelos>
    ${ctx.aparelhos.modelos.map((m) => `<li data-familia="${esc(m.familia)}" data-marca="${esc(m.marca)}" data-nome="${esc(m.nome.toLowerCase())}"><a href="${ctx.url(`/${destino}/${m.id}/`)}">${usarAparelho(m.desenho, 'aparelho--mini')}<span>${esc(m.nome)}</span></a></li>`).join('')}
  </ul>
  <p class="seletor__vazio" data-seletor-vazio hidden>Não encontramos esse modelo.</p>
  <p class="seletor__outro">Outra marca ou modelo? <a href="${ctx.whatsapp('Olá! Queria um orçamento para reparar o meu telemóvel. Marca e modelo: ')}" target="_blank" rel="noopener">Peça-nos o orçamento pelo WhatsApp</a>.</p>
</div>`;
}

/* A GRELHA DOS PROBLEMAS (a da iServices): o desenho e o nome de cada um; tocar abre a explicação e
   os sintomas por baixo. Sem JavaScript, as explicações estão todas à vista, uma a seguir à outra. */
export function grelhaDosProblemas(ctx, { titulo, texto = '', ligacaoModelo = '#escolher', comPeliculas = true } = {}) {
  // os problemas dos telemóveis: os das consolas (HDMI, leitor, comandos…) estão na página de cada uma
  const deTelemovel = new Set(ctx.aparelhos.familias.filter((f) => f.tipo === 'telemovel').map((f) => f.id));
  const tipos = ctx.tiposReparacao.filter((t) => t.familias.some((f) => deTelemovel.has(f)));
  const peliculas = comPeliculas && ctx.produtos.some((p) => p.categoria === 'peliculas');
  return `<section class="problemas" aria-labelledby="problemas-titulo" data-problemas>
  <div class="seccao__cabeca seccao__cabeca--centro">
    <div>
      <h2 class="titulo-seccao" id="problemas-titulo">${esc(titulo)}</h2>
      ${texto ? `<p class="seccao__texto">${esc(texto)}</p>` : ''}
    </div>
  </div>
  <ul class="problemas__grelha" role="tablist" aria-label="Problemas">
    ${tipos.map((t, i) => `<li role="presentation"><a class="problema" href="#problema-${esc(t.id)}" role="tab" id="aba-${esc(t.id)}" aria-controls="problema-${esc(t.id)}" aria-selected="${i === 0 ? 'true' : 'false'}" data-problema="${esc(t.id)}"><span class="problema__icone">${iconeReparacao(t.icone)}</span><span class="problema__nome">${esc(t.nome)}</span></a></li>`).join('')}
    ${peliculas ? `<li role="presentation"><a class="problema problema--loja" href="${ctx.url('/loja/peliculas/')}"><span class="problema__icone">${icones.pelicula}</span><span class="problema__nome">Películas</span></a></li>` : ''}
  </ul>
  <div class="problemas__paineis">
    ${tipos.map((t) => `<div class="problema-painel${t.foto ? ' problema-painel--foto' : ''}" id="problema-${esc(t.id)}" role="tabpanel" aria-labelledby="aba-${esc(t.id)}" data-painel="${esc(t.id)}">
      ${t.foto && ctx.manifesto.fotos[t.foto] ? `<figure class="problema-painel__foto">${imagem(ctx, t.foto, { tamanhos: '(min-width: 900px) 420px, 100vw' })}</figure>` : ''}
      <div class="problema-painel__texto">
        <h3>${esc(t.titulo)}</h3>
        <p>${esc(t.resumo)}</p>
        ${t.sintomas.length ? `<ul class="lista-certa">${t.sintomas.map((s) => `<li>${icones.certo}<span>${esc(s)}</span></li>`).join('')}</ul>` : ''}
        <a class="botao botao--cheio" href="${esc(ligacaoModelo)}" data-ir-escolher>Ver o preço para o meu modelo${icones.seta}</a>
      </div>
    </div>`).join('\n')}
  </div>
</section>`;
}

const passos = (ctx) => `<section class="passos-faixa" aria-labelledby="passos-titulo">
  <h2 class="titulo-seccao" id="passos-titulo">Como funciona</h2>
  <ol class="passos-faixa__lista">
    <li><span class="passos-faixa__n">1</span><strong>Veja o preço</strong><span>Escolha o modelo e a reparação aqui no site.</span></li>
    <li><span class="passos-faixa__n">2</span><strong>Marque ou passe na loja</strong><span>Pelo WhatsApp, com tudo já escrito, ou em ${esc(ctx.site.local.localidade)}.</span></li>
    <li><span class="passos-faixa__n">3</span><strong>Diagnóstico</strong><span>Confirmamos o problema e o preço antes de reparar.</span></li>
  </ol>
</section>`;

/* AS TABELAS DOS SERVIÇOS (as do Leandro, 22 nov 2026: «Orçamento de Diagnóstico e Mão de Obra» e «Orçamento
   Limpeza de Oxidação»), iguais em toda a loja: o nome, o preço ou «Sob orçamento», e as notas por baixo. Os
   preços de cada modelo estão na página dele; o diagnóstico e o software também lá aparecem. */
function tabelasDosServicos(ctx) {
  const servicos = servicosDasReparacoes(ctx.dados.reparacoes);
  if (!servicos.length) return '';
  return `<section class="servicos" id="servicos" aria-labelledby="servicos-titulo">
  <h2 class="titulo-seccao" id="servicos-titulo">Diagnóstico e outros serviços</h2>
  <div class="servicos__grelha">
    ${servicos.map((s) => `<div class="servicos__cartao">
      <h3 class="servicos__titulo" id="servicos-${esc(s.id)}">${esc(s.titulo)}</h3>
      <table class="servicos__tabela" aria-labelledby="servicos-${esc(s.id)}">
        <tbody>
          ${s.linhas.map((x) => `<tr><th scope="row">${esc(x.nome)}${x.texto ? `<small>${esc(x.texto)}</small>` : ''}</th><td${x.preco === null ? ' class="servicos__sob"' : ''}>${x.preco === null ? 'Sob orçamento' : euros(x.preco)}</td></tr>`).join('\n          ')}
        </tbody>
      </table>
      ${s.notas.length ? `<ul class="servicos__notas">${s.notas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    </div>`).join('\n    ')}
  </div>
</section>`;
}

// ---------------------------------------------------------------- /reparacoes/
export function reparacoes(ctx) {
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Reparações', caminho: '/reparacoes/' }]);
  const conteudo = `${spriteAparelhos()}
<section class="rep-capa">
  <div class="contentor rep-capa__grelha">
    <div class="rep-capa__texto">
      <p class="rotulo rotulo--claro">Reparações</p>
      <h1 class="rep-capa__titulo">Reparação de telemóveis, com o preço antes de reparar.</h1>
      <p class="rep-capa__sub">Telemóveis de todas as marcas, tablets, relógios, consolas PlayStation e computadores. Escolha o seu modelo e veja o preço ou peça o orçamento.</p>
      <ul class="rep-capa__pontos">
        <li>${icones.certo}Orçamento pelo WhatsApp</li>
        <li>${icones.certo}Microsoldadura e reparação da placa</li>
        <li>${icones.certo}Na loja, em ${esc(ctx.site.local.localidade)}</li>
      </ul>
    </div>
    ${seletorDeModelo(ctx)}
  </div>
</section>
<div class="contentor">
  ${grelhaDosProblemas(ctx, { titulo: 'O que se passa com o seu telemóvel?', texto: 'Escolha o problema para ver o que fazemos.' })}
  ${passos(ctx)}
  ${tabelasDosServicos(ctx)}
  ${convite(ctx, { titulo: 'Não encontra o seu caso? Pergunte-nos.', texto: 'Olá! Queria um orçamento para uma reparação.' })}
</div>`;
  return {
    caminho: '/reparacoes/',
    // até ~65 caracteres com « | LF Mobile»; o concelho é o que se escreve no Google (22 nov 2026: tinha 74)
    titulo: `Reparação de telemóveis em ${ctx.site.local.concelho}`,
    descricao: `Reparação de telemóveis de todas as marcas, tablets, relógios, consolas e computadores em ${ctx.site.local.localidade}, ${ctx.site.local.concelho}. Veja o preço ou peça o orçamento.`,
    classe: 'pagina-reparacoes',
    jsonld: [m.ld, {
      '@context': 'https://schema.org', '@type': 'Service', name: 'Reparação de telemóveis, tablets, relógios, consolas e computadores', provider: { '@id': ctx.absoluto('/#loja') }, areaServed: { '@type': 'Country', name: 'Portugal' },
      hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Reparações', itemListElement: ctx.tiposReparacao.map((t) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: t.titulo, description: t.resumo } })) },
    }],
    conteudo,
  };
}

// ---------------------------------------------------------------- /reparacoes/<família>/
export function familia(ctx, f) {
  const lista = modelosDaFamilia(ctx, f.id);
  const caminho = `/reparacoes/${f.id}/`;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Reparações', caminho: '/reparacoes/' }, { nome: f.nome, caminho }]);
  const conteudo = `${spriteAparelhos()}
<div class="contentor familia-pagina">
  ${m.html}
  <header class="cabeca">
    <p class="rotulo">${esc(nomeMarca(ctx, f.marca))}</p>
    <h1 class="titulo-pagina">${f.tipo === 'computador' ? 'Reparação de computadores' : `Reparação ${esc(f.nome)}`}</h1>
    <p class="cabeca__sub">${f.tipo === 'computador' ? 'Portáteis e computadores fixos, de qualquer marca. Escolha o seu para ver as reparações e pedir o orçamento.' : 'Escolha o seu modelo para ver as reparações e os preços.'}</p>
  </header>
  <ul class="modelos-grelha modelos-grelha--${esc(f.tipo)}">
    ${lista.map((x) => `<li><a class="modelo-cartao" href="${ctx.url(`/reparacoes/${x.id}/`)}">${usarAparelho(x.desenho)}<span class="modelo-cartao__nome">${esc(x.nome)}</span>${x.ano ? `<span class="modelo-cartao__ano">${x.ano}</span>` : ''}</a></li>`).join('')}
  </ul>
  ${f.tipo === 'computador'
    ? convite(ctx, { titulo: 'Uma dúvida? Pergunte-nos.', texto: 'Olá! Queria um orçamento para reparar o meu computador: ' })
    : convite(ctx, { titulo: 'O seu modelo não está na lista? Pergunte-nos.', texto: `Olá! Queria um orçamento para reparar ${oMeu(f)} ${f.nome}: ` })}
</div>`;
  return {
    caminho,
    titulo: f.tipo === 'computador' ? 'Reparação de computadores — portáteis e fixos' : `Reparação ${f.nome} — escolha o modelo`,
    descricao: f.tipo === 'computador'
      ? `Reparação de portáteis e computadores fixos em ${ctx.site.local.localidade}: limpeza e pasta térmica, formatação, placa gráfica e montagem de PC gaming. Orçamento pelo WhatsApp.`
      : frasesQueCabem(`Reparação de ${f.nome} em ${ctx.site.local.localidade}: `, lista.map((x) => x.nome),
        lista.some((x) => temPrecosProprios(reparacoesDoModelo(ctx.dados.reparacoes, x, { mostrarPorConfirmar: !ctx.producao }))) ? 'Veja o preço do seu modelo.' : 'Peça o orçamento pelo WhatsApp.'),
    classe: 'pagina-familia',
    jsonld: [m.ld],
    conteudo,
  };
}

// ---------------------------------------------------------------- /reparacoes/<modelo>/
export function modelo(ctx, x) {
  const f = familiaDe(ctx, x.familia);
  const caminho = `/reparacoes/${x.id}/`;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Reparações', caminho: '/reparacoes/' }, { nome: f.nome, caminho: `/reparacoes/${f.id}/` }, { nome: x.nome, caminho }]);
  const reps = reparacoesDoModelo(ctx.dados.reparacoes, x, { mostrarPorConfirmar: !ctx.producao });
  const porConfirmar = reps.some((r) => r.porConfirmar);
  const marca = nomeMarca(ctx, x.marca);
  const lista = reps.map((r) => {
    const niveisComPreco = r.niveis.filter((n) => n.preco !== null);
    const escolherNivel = r.niveis.length > 1 && niveisComPreco.length > 1;
    /* Com um nível só com preço (o ecrã de qualidade original nos iPhone), a linha diz qual é: o preço
       de um ecrã não diz nada sem a peça (revisão de 11 nov 2026: só o resumo, depois de marcar, o dizia).
       «Ecrã de qualidade original» diz-se «(de qualidade original)»: o nome da reparação já lá está. */
    const nivelUnico = !escolherNivel && r.niveis.length > 1 && niveisComPreco.length === 1 ? niveisComPreco[0].nome : '';
    const semONome = (t) => (t.toLowerCase().startsWith(`${r.nome.toLowerCase()} `) ? t.slice(r.nome.length + 1) : t);
    return `<div class="rep" id="${esc(r.id)}" data-rep="${esc(r.id)}" data-nome="${esc(r.nome)}">
      <label class="rep__cabeca">
        <input type="checkbox" name="reparacao" value="${esc(r.id)}" data-preco="${r.preco ?? ''}" data-gratis="${r.gratis ? 'sim' : ''}"${!escolherNivel && r.niveis.length > 1 && niveisComPreco.length === 1 ? ` data-nivel="${esc(niveisComPreco[0].nome)}"` : ''}>
        <span class="rep__icone">${iconeReparacao(r.icone)}</span>
        <span class="rep__texto"><span class="rep__nome">${esc(r.titulo)}${nivelUnico ? ` <span class="rep__nivel">(${esc(semONome(nivelUnico))})</span>` : ''}</span><span class="rep__resumo">${esc(r.resumo)}</span></span>
        <span class="rep__preco${r.preco === null && !r.gratis ? ' rep__preco--orcamento' : ''}">${esc(precoDaReparacao(r))}</span>
        <span class="rep__marca" aria-hidden="true">${icones.certo}</span>
      </label>
      ${escolherNivel ? `<fieldset class="rep__niveis" data-niveis hidden>
        <legend>${esc(r.pergunta || `Que ${r.nome.toLowerCase()}?`)}</legend>
        ${niveisComPreco.map((n, i) => `<label class="nivel">
          <input type="radio" name="nivel-${esc(r.id)}" value="${esc(n.id)}" data-preco="${n.preco}" data-nome-nivel="${esc(n.nome)}"${n.preco === r.preco && !niveisComPreco.slice(0, i).some((y) => y.preco === r.preco) ? ' checked' : ''}>
          <span class="nivel__texto"><strong>${esc(n.nome)}</strong>${n.texto ? `<span>${esc(n.texto)}</span>` : ''}</span>
          <span class="nivel__preco">${euros(n.preco)}</span>
        </label>`).join('')}
      </fieldset>` : ''}
    </div>`;
  }).join('\n');
  // as películas são para telemóveis («para qualquer telemóvel»): nem os tablets, nem os relógios, nem as consolas
  const peliculas = x.tipo !== 'telemovel' ? [] : ctx.produtos.filter((p) => p.categoria === 'peliculas' && p.pedeModelo === true).slice(0, 4);
  /* Os outros modelos da família: os 8 mais próximos na lista (a mesma geração e as vizinhas) e «Ver todos». Todos
     de uma vez eram ~40 pílulas, uma parede no fim da página do telemóvel (13 nov 2026). */
  const daFamilia = modelosDaFamilia(ctx, f.id);
  const VIZINHOS = 8;
  const pos = Math.max(0, daFamilia.findIndex((y) => y.id === x.id));
  const ini = Math.max(0, Math.min(pos - VIZINHOS / 2, daFamilia.length - VIZINHOS - 1));
  const irmaos = daFamilia.slice(ini, ini + VIZINHOS + 1).filter((y) => y.id !== x.id);
  const irmaosTodos = daFamilia.length - 1 > irmaos.length;
  const msgBase = `Olá! Quero marcar uma reparação.\n\nEquipamento: ${x.nome}`;
  const conteudo = `<div class="contentor modelo-pagina" data-modelo="${esc(x.id)}" data-nome-modelo="${esc(x.nome)}"${porConfirmar ? ' data-por-confirmar="sim"' : ''}>
  ${m.html}
  <header class="modelo-cabeca">
    <div class="modelo-cabeca__desenho">${usarAparelho(x.desenho, 'aparelho--grande')}</div>
    <div class="modelo-cabeca__texto">
      <p class="rotulo">${marca === f.nome ? esc(f.nome) : `${esc(marca)} · ${esc(f.nome)}`}</p>
      <h1 class="titulo-pagina">Reparação ${esc(reparacaoDe(x))}</h1>
      <p class="cabeca__sub">Escolha o que quer reparar: pode juntar mais do que uma.</p>
      ${porConfirmar ? notaPorConfirmar(ctx, 'preços de referência do mercado, a confirmar pela loja') : ''}
    </div>
  </header>
  <div class="modelo-grelha">
    <form class="reps" data-reparacoes novalidate>
      <fieldset class="reps__lista">
        <legend class="visualmente-escondido">Reparações ${doAparelho(x)} ${esc(x.nome)}</legend>
        ${lista}
      </fieldset>
    </form>
    <aside class="resumo-rep" id="marcar" aria-labelledby="resumo-rep-titulo" data-resumo-rep>
      <h2 class="resumo-rep__titulo" id="resumo-rep-titulo">A sua reparação</h2>
      <p class="resumo-rep__aparelho">${usarAparelho(x.desenho, 'aparelho--mini')}<span>${esc(x.nome)}</span></p>
      <ul class="resumo-rep__linhas" data-resumo-linhas><li class="resumo-rep__vazio">Escolha uma ou mais reparações.</li></ul>
      <p class="resumo-rep__total" data-resumo-total hidden></p>
      <div class="campo"><label for="rep-nome">O seu nome <span class="campo__opcional">(opcional)</span></label><input id="rep-nome" type="text" maxlength="60" autocomplete="name" data-resumo-nome></div>
      ${ctx.site.contactos.whatsapp ? `<button class="botao botao--whatsapp botao--largo" type="button" data-marcar data-mensagem="${esc(msgBase)}">${icones.whatsapp}<span>Marcar pelo WhatsApp</span></button>` : ''}
      <p class="resumo-rep__nota">O preço confirma-se no diagnóstico, antes de reparar.</p>
    </aside>
  </div>
  <div class="barra-rep" data-barra-rep hidden>
    <p class="barra-rep__texto" data-barra-texto></p>
    <a class="botao botao--cheio" href="#marcar">Marcar</a>
  </div>
  ${peliculas.length ? `<section class="modelo-peliculas" aria-labelledby="pel-titulo">
    <div class="seccao__cabeca"><div><h2 class="titulo-seccao" id="pel-titulo">Películas para o ${esc(x.nome)}</h2><p class="seccao__texto">Escolha o tipo: o modelo já vai escolhido.</p></div></div>
    <div class="grelha grelha--4">${peliculas.map((p) => cartaoProduto(ctx, p).replace(`href="${ctx.url(`/produtos/${p.slug}/`)}"`, `href="${ctx.url(`/produtos/${p.slug}/`)}#modelo=${encodeURIComponent(`${marca}|${x.nome}`)}"`)).join('\n')}</div>
  </section>` : ''}
  ${irmaos.length ? `<section class="modelo-irmaos" aria-labelledby="irmaos-titulo">
    <h2 class="titulo-pequeno" id="irmaos-titulo">Outros ${f.tipo === 'computador' ? 'computadores' : esc(f.nome)}</h2>
    <ul class="pilulas">${irmaos.map((y) => `<li><a class="pilula" href="${ctx.url(`/reparacoes/${y.id}/`)}">${esc(y.nome)}</a></li>`).join('')}${irmaosTodos ? `<li><a class="pilula pilula--todos" href="${ctx.url(`/reparacoes/${f.id}/`)}">Ver todos${icones.seta}</a></li>` : ''}</ul>
  </section>` : ''}
</div>
${spriteAparelhos()}`;
  const comPreco = ctx.producao ? reps.filter((r) => r.preco !== null && !r.porConfirmar) : [];
  return {
    caminho,
    // o título com « | LF Mobile» até ~65 caracteres: num nome comprido («iPad Pro 12,9″ (6.ª geração)») sai o «— ecrã, bateria e mais»
    titulo: ((t) => (`${t} | ${ctx.site.marca}`.length <= 65 ? t : `Reparação ${reparacaoDe(x)}`))(`Reparação ${reparacaoDe(x)} — ${x.tipo === 'consola' ? 'porta HDMI, limpeza e mais' : x.tipo === 'computador' ? 'limpeza, formatação e mais' : 'ecrã, bateria e mais'}`),
    descricao: x.tipo === 'computador'
      ? frasesQueCabem(`Reparação ${reparacaoDe(x)} em ${ctx.site.local.localidade}, ${ctx.site.local.concelho}: `, reps.filter((r) => !r.gratis && r.id !== 'diagnostico').map((r) => (/^PC/.test(r.nome) ? r.nome : r.nome.toLowerCase())), 'Orçamento pelo WhatsApp.')
      : frasesQueCabem(`Reparação ${doAparelho(x)} ${x.nome} em ${ctx.site.local.localidade}, ${ctx.site.local.concelho}: `, reps.filter((r) => r.id !== 'diagnostico').map((r) => r.nome.toLowerCase()),
        temPrecosProprios(reps) ? 'Veja o preço ou peça o orçamento pelo WhatsApp.' : 'Peça o orçamento pelo WhatsApp.'),
    classe: 'pagina-modelo',
    jsonld: [m.ld, {
      '@context': 'https://schema.org', '@type': 'Service', name: `Reparação ${x.nome}`, provider: { '@id': ctx.absoluto('/#loja') }, areaServed: { '@type': 'Country', name: 'Portugal' },
      ...(comPreco.length ? { hasOfferCatalog: { '@type': 'OfferCatalog', name: `Reparações ${x.nome}`, itemListElement: comPreco.map((r) => ({ '@type': 'Offer', priceCurrency: 'EUR', price: r.preco.toFixed(2), itemOffered: { '@type': 'Service', name: `${r.titulo} ${x.nome}` } })) } } : {}),
    }],
    conteudo,
  };
}
