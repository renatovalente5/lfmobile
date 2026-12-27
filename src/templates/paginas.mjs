// As páginas do site. Cada função devolve { caminho, titulo, descricao, conteudo, ... } e o
// build.mjs veste-a com a moldura (layout.mjs). As reparações estão em reparacoes.mjs e a retoma em
// retoma.mjs.
import { esc, euros, precoDe, markdown, inline, textoSimples, resumir, numeroWhatsApp, numeroLegivel, notaChamada, dataPorExtenso } from './util.mjs';
import { icones } from './icones.mjs';
import { usarAparelho, spriteAparelhos, desenhoCategoria } from './aparelhos.mjs';
import { numeroPortugues, opcoesDe, temSuplementos, estadoDe, disponibilidadeDe, compravel, enviavel, linhasDe, GARANTIAS_USADOS, ESTADOS, categoriasDoArtigo } from '../lib/regras.mjs';
import { imagem, temRecorte, preco, cartaoProduto, migalhas, botaoSeta, desconto, promocaoAte, cabecaDePagina, convite, promocaoNota, horarioHtml, moradaHtml, estadoRotulo, especificacoes, categoriasComArtigos, categoriasDeCima, filhasDe, categoriasSemFilhas, campanhaDe, fila, energiaDe, energiaNaFicha, carregadorNaFicha } from './componentes.mjs';
import { BOTAO_ENCOMENDA } from '../../legal-comum/index.mjs';

/* Os artigos de uma categoria: os dela e, numa categoria de marca (Apple, Samsung), os dessa marca. */
const produtosDe = (ctx, cat) => ctx.produtos.filter((p) => categoriasDoArtigo(p, ctx.categorias).includes(cat));
/* As categorias de equipamentos: na ficha, a etiqueta diz «Novo» (nos acessórios não faz falta). */
const EQUIPAMENTOS = new Set(['apple', 'samsung', 'recondicionados', 'tablets', 'smartwatches', 'audio']);
const categoriaDe = (ctx, slug) => ctx.categorias.find((c) => c.slug === slug);

/* Os portes numa frase curta (a ficha, o carrinho): «Envio Nacex: 5,90 € até 5 kg». */
export function portesCurtos(ctx) {
  const e = ctx.escaloes;
  const t = ctx.site.entrega.transportadora;
  if (!e.length) return 'portes a confirmar';
  return `${e.length > 1 ? 'desde ' : ''}${euros(e[0].preco)}${t ? ` pela ${esc(t)}` : ''}`;
}
/* A entrega numa linha, para a ficha: o envio com os portes, ou só o levantamento na loja. */
const entregaNaFicha = (ctx, p) => {
  if (!enviavel(p)) return `Só na loja, em ${ctx.site.local.localidade}: escolha o levantamento.`;
  const g = ctx.site.entrega.portes?.gratisAPartirDe;
  const gratis = Number.isFinite(g) ? `, grátis acima de ${euros(g)}` : '';
  return `Envio em 24 a 48 horas úteis (${portesCurtos(ctx)}${gratis}) ou levantamento grátis na loja.`;
};
/* A garantia dos recondicionados e usados, como a loja a escolheu (18 meses por acordo, ou 3 anos). */
const garantiaUsadosMeses = (ctx) => (GARANTIAS_USADOS.includes(ctx.site.garantias?.recondicionados) ? ctx.site.garantias.recondicionados : null);
export const garantiaTexto = (ctx, p) => {
  if (estadoDe(p) === 'novo') return 'Garantia legal de 3 anos';
  const m = garantiaUsadosMeses(ctx);
  if (m === 36) return 'Garantia legal de 3 anos';
  if (m === 18) return 'Garantia de 18 meses (acordada na compra)';
  return null;
};

/* O desenho de uma categoria quando não há recorte de nenhum artigo dela: o de um aparelho (os telemóveis, o tablet,
   o relógio, o portátil) ou o da categoria (aparelhos.mjs, CATEGORIAS), desenhado a partir do que a loja vende: a
   coluna, a máquina de café, a capa, o cartão localizador… Seis tinham a mesma caixa, e o Renato, a 24 nov 2026,
   pediu desenhos mais adequados ao que ele vende. Uma categoria nova, ainda sem desenho, leva o saco da loja. */
const DESENHO_CATEGORIA = { telemoveis: 'galaxy', apple: 'iphone-ilha', samsung: 'galaxy', recondicionados: 'iphone-entalhe', tablets: 'tablet', smartwatches: 'relogio', computadores: 'portatil' };
const DESENHO_DA_CATEGORIA = { 'outras-marcas': 'marcas', gadgets: 'coluna', 'outros-gadgets': 'coluna', audio: 'auscultadores', casa: 'cafe', kids: 'comando', acessorios: 'carregador', 'outros-acessorios': 'carregador', cabos: 'cabo', capas: 'capa', powerbanks: 'powerbank', braceletes: 'bracelete', localizadores: 'localizador' };
function imagemDaCategoria(ctx, slug) {
  const p = produtosDe(ctx, slug).find((x) => temRecorte(ctx, x.fotos[0]));
  if (p) return imagem(ctx, p.fotos[0], { tamanhos: '120px', alt: '', recorte: true, classe: 'cat-fila__img' });
  if (DESENHO_CATEGORIA[slug]) return usarAparelho(DESENHO_CATEGORIA[slug], `cat-fila__desenho${slug === 'computadores' ? ' cat-fila__desenho--largo' : ''}`);
  // as películas têm sempre o recorte (o desenho da película no telemóvel); sem ele, o ícone
  if (slug === 'peliculas') return `<span class="cat-fila__icone">${icones.pelicula}</span>`;
  return desenhoCategoria(DESENHO_DA_CATEGORIA[slug], 'cat-fila__desenho cat-fila__desenho--quadrado');
}

/* AS MARCAS que a capa mostra em baixo, à direita (como na imagem do Leandro, pela ordem dele): só
   as que estão nas reparações. */
const MARCAS_DA_CAPA = ['apple', 'samsung', 'xiaomi', 'oppo', 'huawei', 'realme'];

// ---------------------------------------------------------------- página inicial
export function inicio(ctx) {
  const h = ctx.inicio;
  const camp = ctx.campanhas[0];

  /* A CAPA, a ocupar o ecrã (o Leandro, 12 nov 2026, com uma imagem dele: «Consegues meter algo assim
     de banner na página inicial?»; o Renato: «tira isso tudo e mete assim uma capa grande a ocupar a
     página toda»). Saíram o cartão da reparação com a escolha do modelo, o da retoma e o dos
     recondicionados: as reparações e a retoma estão no menu, e a loja logo por baixo da capa. O
     cabeçalho fica por cima dela, transparente (layout.mjs, topo--capa). À esquerda a frase pequena, a
     frase grande, o texto e os botões; à direita a fotografia (os aparelhos, num fundo escuro que se
     funde no da capa); em baixo as três vantagens e, no computador largo, as marcas que se reparam.
     Os textos e a fotografia mudam-se no painel (Página inicial › A capa). */
  const cp = h.capa;
  const fotoCapa = cp.foto && ctx.manifesto.fotos[cp.foto] ? cp.foto : null;
  const transportadora = ctx.site.entrega.transportadora;
  const wa = ctx.site.contactos?.whatsapp;
  const vantagens = [
    { href: ctx.url('/envios-e-devolucoes/'), icone: icones.camiao, titulo: 'Envio rápido', texto: `${transportadora ? `${transportadora}, 24` : '24'} a 48 h úteis` },
    { href: ctx.url('/garantia/'), icone: icones.escudo, titulo: 'Garantia legal', texto: '3 anos' },
    wa
      ? { href: `https://wa.me/${numeroWhatsApp(wa)}`, icone: icones.whatsapp, titulo: 'Apoio ao cliente', texto: 'Na loja e no WhatsApp', fora: true }
      : { href: ctx.url('/contactos/'), icone: icones.loja, titulo: 'Apoio ao cliente', texto: 'Na loja' },
  ];
  const marcasCapa = MARCAS_DA_CAPA.map((id) => ctx.aparelhos.marcas.find((m) => m.id === id)).filter(Boolean);
  const capa = `<section class="capa${fotoCapa ? '' : ' capa--sem-foto'}" aria-labelledby="capa-titulo">
  <div class="capa__dentro">
    <div class="capa__palavras">
      ${cp.rotulo ? `<p class="capa__rotulo">${esc(cp.rotulo)}</p>` : ''}
      <h1 class="capa__titulo" id="capa-titulo">${esc(cp.titulo)}</h1>
      ${cp.texto ? `<p class="capa__texto">${esc(cp.texto)}</p>` : ''}
      <div class="capa__botoes">
        <a class="botao botao--ouro" href="${ctx.url('/loja/')}">${esc(cp.botao)}${icones.seta}</a>
        <a class="botao botao--vidro" href="${ctx.url('/reparacoes/')}">Reparações</a>
      </div>
    </div>
    ${fotoCapa ? `<figure class="capa__foto">${imagem(ctx, fotoCapa, { tamanhos: '(min-width: 1440px) 820px, (min-width: 900px) 58vw, 100vw', prioridade: true })}</figure>` : ''}
    <div class="capa__pe">
      <ul class="capa__vantagens">
        ${vantagens.map((v) => `<li><a href="${esc(v.href)}"${v.fora ? ' target="_blank" rel="noopener"' : ''}><span class="capa__vicone">${v.icone}</span><span class="capa__vtexto"><strong>${esc(v.titulo)}</strong><span>${esc(v.texto)}</span></span></a></li>`).join('')}
      </ul>
      ${marcasCapa.length ? `<p class="capa__marcas"><span class="visualmente-escondido">Reparamos todas as marcas, como: </span>${marcasCapa.map((m) => `<span>${esc(m.nome)}</span>`).join('')}</p>` : ''}
    </div>
  </div>
</section>`;

  /* AS CATEGORIAS numa fila redonda (como as lojas de electrónica): a imagem de um artigo dela, sem
     fundo, ou o desenho do aparelho. As que não têm filhas (Apple, Samsung, Áudio, Capas…): as mães (Telemóveis,
     Acessórios) estão no menu, e na fila repetiam as filhas. Só a loja: as Reparações, que fechavam a fila num círculo
     escuro, saíram a 25 nov 2026 (o Renato: «Reparações pode sair dessa lista»). */
  const cats = categoriasSemFilhas(ctx);
  // as setas (as da fila dos destaques, site.js) só aparecem no computador e quando a fila não cabe (20 nov 2026:
  // com as categorias novas deixou de caber, e a página inteira deslizava para o lado)
  const filaCats = `<nav class="cat-fila" aria-label="Categorias da loja">
  <ul data-fila>${cats.map((k) => `<li><a href="${ctx.url(`/loja/${k.slug}/`)}"><span class="cat-fila__poco">${imagemDaCategoria(ctx, k.slug)}</span><span class="cat-fila__nome">${esc(k.nome)}</span></a></li>`).join('')}
  </ul>
  <button class="fila__seta cat-fila__seta cat-fila__seta--ant" type="button" data-fila-anterior aria-label="Categorias anteriores" tabindex="-1">${icones.setaEsq}</button>
  <button class="fila__seta cat-fila__seta cat-fila__seta--seg" type="button" data-fila-seguinte aria-label="Mais categorias" tabindex="-1">${icones.seta}</button>
</nav>`;

  /* OS DESTAQUES: os artigos marcados no painel (até doze); sem nenhum, os primeiros pela ordem. */
  const marcados = ctx.produtos.filter((p) => p.destaque === true);
  const destaques = fila(ctx, (marcados.length ? marcados : ctx.produtos).slice(0, 12), { id: 'destaques-titulo', titulo: h.destaques.titulo, sub: h.destaques.texto, ligacao: '/loja/', textoLigacao: h.destaques.botao });
  const daCampanha = camp ? ctx.produtos.filter((p) => p.campanha === camp.slug) : [];
  const filaCampanha = camp && daCampanha.length ? fila(ctx, daCampanha.slice(0, 12), { id: 'campanha-titulo', titulo: camp.titulo, sub: camp.desconto ? `${camp.desconto}% de desconto até ${dataPorExtenso(camp.ate)}.` : '', ligacao: `/campanhas/${camp.slug}/`, textoLigacao: 'Ver tudo' }) : '';

  /* AS PELÍCULAS: os tipos (cada um leva à ficha, onde se diz o modelo). */
  const pels = produtosDe(ctx, 'peliculas');
  const faixaPeliculas = pels.length ? `<section class="faixa-peliculas" aria-labelledby="peliculas-titulo">
  <div class="faixa-peliculas__texto">
    <h2 class="titulo-seccao" id="peliculas-titulo">${esc(h.peliculas.titulo)}</h2>
    ${h.peliculas.texto ? `<p class="seccao__texto">${esc(h.peliculas.texto)}</p>` : ''}
    <a class="botao botao--cheio" href="${ctx.url('/loja/peliculas/')}">${esc(h.peliculas.botao)}${icones.seta}</a>
  </div>
  <ul class="faixa-peliculas__tipos">${pels.slice(0, 5).map((p) => `<li><a href="${ctx.url(`/produtos/${p.slug}/`)}"><span class="faixa-peliculas__img">${imagem(ctx, p.fotos[0], { tamanhos: '140px', alt: '', recorte: true })}</span><span class="faixa-peliculas__nome">${esc(p.nomeCurto || p.nome).replace(/^Película (de |para a )?/i, '')}</span>${precoDe(p, ctx.hoje).atual !== null ? `<span class="faixa-peliculas__preco">${euros(precoDe(p, ctx.hoje).atual)}</span>` : ''}</a></li>`).join('')}</ul>
</section>` : '';

  /* AS GARANTIAS, no fim da página inicial e só nela (o Renato, 11 nov 2026; antes estavam no rodapé
     de todas as páginas): a nota do Google primeiro, com as estrelas da própria nota e a ligação para
     as opiniões (para quem quiser conferir; as opiniões em si não se copiam, DL 57/2008, art. 8.º,
     al. cc) — sem a nota ou sem a ligação, não aparece —, e depois o orçamento e o levantamento. Os
     envios já estão na capa, nas três vantagens, e saíram daqui a 13 nov 2026 (memória
     sem-informacao-repetida). Cada cartão leva ao sítio onde isso se explica. */
  const g = ctx.site.google || {};
  const nota = Math.min(5, Math.max(0, Number(String(g.nota).replace(',', '.')) || 0));
  const estrelas = `<span class="estrelas" style="--nota: ${nota}" aria-hidden="true"><span class="estrelas__fundo">${icones.estrela.repeat(5)}</span><span class="estrelas__cheias">${icones.estrela.repeat(5)}</span></span>`;
  const garantia = (href, icone, titulo, texto, fora = false) => `<li><a class="garantia" href="${esc(href)}"${fora ? ' target="_blank" rel="noopener"' : ''}>
      <span class="garantia__icone">${icone}</span>
      <span class="garantia__corpo"><strong class="garantia__titulo">${titulo}</strong><span class="garantia__texto">${texto}</span></span>
      <span class="garantia__seta">${fora ? icones.externo : icones.seta}</span>
    </a></li>`;
  const garantias = `<section class="garantias" aria-labelledby="garantias-titulo">
  <h2 class="visualmente-escondido" id="garantias-titulo">Porquê a ${esc(ctx.site.marca)}</h2>
  <ul class="garantias__lista">
    ${g.nota && g.ligacao ? garantia(g.ligacao, icones.estrela, `${esc(String(g.nota).replace('.', ','))} no Google`, `${estrelas}${g.opinioes ? `${g.opinioes} opiniões.` : 'Ver as opiniões.'}`, true) : ''}
    ${garantia(ctx.url('/reparacoes/'), icones.ferramentas, 'Preço antes de reparar', 'Dizemos o que tem e quanto custa.')}
    ${garantia(ctx.url('/contactos/'), icones.loja, 'Levantamento grátis', `Na loja, em ${esc(ctx.site.local.localidade)}.`)}
  </ul>
</section>`;

  /* A LOJA: a fotografia da fachada, a morada, o horário e os botões. */
  const loja = `<section class="loja-casa" aria-labelledby="loja-titulo">
  ${h.loja.foto && ctx.manifesto.fotos[h.loja.foto] ? `<div class="loja-casa__foto">${imagem(ctx, h.loja.foto, { tamanhos: '(min-width: 900px) 48vw, 100vw', proporcao: '4 / 3' })}</div>` : ''}
  <div class="loja-casa__texto">
    <p class="rotulo">A loja</p>
    <h2 class="titulo-seccao" id="loja-titulo">${esc(h.loja.titulo === 'A loja' ? `Em ${ctx.site.local.localidade}, ${ctx.site.local.concelho}` : h.loja.titulo)}</h2>
    ${h.loja.texto ? `<p class="seccao__texto">${esc(h.loja.texto)}</p>` : ''}
    <div class="loja-casa__dados">
      <div><p class="loja-casa__rotulo">${icones.local}Morada</p>${moradaHtml(ctx)}</div>
      <div><p class="loja-casa__rotulo">${icones.relogio}Horário</p><p class="estado-loja" data-estado-loja hidden></p>${horarioHtml(ctx)}</div>
    </div>
    <div class="botoes">
      ${ctx.site.local.mapa ? `<a class="botao botao--cheio" href="${esc(ctx.site.local.mapa)}" target="_blank" rel="noopener">${icones.local}<span>Como chegar</span></a>` : ''}
      <a class="botao botao--contorno" href="${ctx.url('/contactos/')}">Contactos</a>
    </div>
  </div>
</section>`;

  const org = organizacao(ctx);
  return {
    caminho: '/',
    titulo: h.seo.titulo,
    descricao: h.seo.descricao,
    classe: 'pagina-inicio',
    /* O nome do site para o Google (a linha por cima do endereço, nos resultados): «LF Mobile», e a forma colada
       («LFMobile», como no domínio) como alternativa. Dois dias depois de abrir, o Google ainda mostrava «lfmobile.pt»
       (o Renato, 13 nov 2026). O nome só se declara aqui, na página inicial. */
    jsonld: [org, { '@context': 'https://schema.org', '@type': 'WebSite', '@id': ctx.absoluto('/#site'), name: ctx.site.marca, ...(/\s/.test(ctx.site.marca) ? { alternateName: [ctx.site.marca.replace(/\s+/g, '')] } : {}), url: ctx.absoluto('/'), inLanguage: 'pt-PT', publisher: { '@id': ctx.absoluto('/#loja') } }],
    conteudo: `${spriteAparelhos()}
${capa}
<div class="contentor inicio">
  ${filaCats}
  ${filaCampanha}
  ${destaques}
  ${faixaPeliculas}
  ${loja}
  ${garantias}
</div>`,
  };
}


// ---------------------------------------------------------------- loja e categorias
/* OS FILTROS da loja (loja.js): a marca, o estado, o preço, e «compra-se no site». Só aparecem os
   que dividem a lista (uma marca só, ou um estado só, não se filtra). */
function filtros(ctx, lista) {
  const marcas = [...new Set(lista.map((p) => (p.marca || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
  const semMarca = lista.some((p) => !(p.marca || '').trim());
  const estados = [...new Set(lista.map((p) => estadoDe(p)))];
  const precos = lista.map((p) => precoDe(p, ctx.hoje).atual).filter((v) => v !== null);
  const FAIXAS = [[0, 50, 'Até 50 €'], [50, 200, '50 € a 200 €'], [200, 500, '200 € a 500 €'], [500, 100000, 'Mais de 500 €']].filter(([a, b]) => precos.some((v) => v >= a && v < b));
  const grupos = [];
  if (marcas.length + (semMarca ? 1 : 0) > 1) grupos.push(`<fieldset class="filtro"><legend>Marca</legend>${marcas.map((m) => `<label class="caixa"><input type="checkbox" name="marca" value="${esc(m.toLowerCase())}"><span>${esc(m)}</span></label>`).join('')}${semMarca ? '<label class="caixa"><input type="checkbox" name="marca" value=""><span>Outras</span></label>' : ''}</fieldset>`);
  if (estados.length > 1) grupos.push(`<fieldset class="filtro"><legend>Estado</legend>${estados.map((e) => `<label class="caixa"><input type="checkbox" name="estado" value="${esc(e)}"><span>${esc(ESTADOS[e])}</span></label>`).join('')}</fieldset>`);
  if (FAIXAS.length > 1) grupos.push(`<fieldset class="filtro"><legend>Preço</legend>${FAIXAS.map(([a, b, t]) => `<label class="caixa"><input type="checkbox" name="preco" value="${a}-${b}"><span>${esc(t)}</span></label>`).join('')}</fieldset>`);
  if (lista.some((p) => compravel(p)) && lista.some((p) => !compravel(p))) grupos.push('<fieldset class="filtro"><legend>Compra</legend><label class="caixa"><input type="checkbox" name="compravel" value="sim"><span>Compra-se no site</span></label></fieldset>');
  if (!grupos.length) return '';
  return `<aside class="filtros" id="filtros" aria-label="Filtros" data-filtros>
  <div class="filtros__topo"><p class="filtros__titulo">Filtrar</p><button class="filtros__fechar" type="button" data-fechar-filtros>${icones.fechar}<span class="visualmente-escondido">Fechar os filtros</span></button></div>
  <form class="filtros__corpo" data-filtros-form>${grupos.join('')}</form>
  <div class="filtros__pe"><button class="botao botao--contorno botao--pequeno" type="button" data-limpar-filtros>Limpar</button><button class="botao botao--cheio botao--pequeno filtros__ver" type="button" data-fechar-filtros>Ver os artigos</button></div>
</aside>`;
}

/* O LUGAR DA LOJA ao mudar de separador (loja.js guarda-o no toque): em linha, logo a seguir à loja, para correr
   antes da primeira pintura. A página nova abre com a fila dos separadores onde ela estava no ecrã, e a fila
   deslizada como estava. A altura por cima dos separadores ainda muda uns píxeis quando as letras chegam, e a
   página pode não ser comprida que chegue antes de o rodapé ser lido: repete no DOMContentLoaded, no load e quando
   as letras estão prontas, até a pessoa mexer (roda, toque, tecla, rato). Um lugar guardado há mais de 15 s não
   conta (um toque que não chegou a abrir a página). */
const LUGAR_DA_LOJA = "(function(){try{var k='lfmobile:lugar-da-loja',v=JSON.parse(sessionStorage.getItem(k)||'null');sessionStorage.removeItem(k);if(!v||v.para!==location.pathname||!(v.topo>=0)||!(Date.now()-v.t<15000))return;var n=document.querySelector('.chips');if(!n)return;var r=document.documentElement,parar=false,y=function(){return Math.max(0,n.getBoundingClientRect().top+window.scrollY-v.topo)},ir=function(){if(parar)return;var b=r.style.scrollBehavior;r.style.scrollBehavior='auto';window.scrollTo(0,y());r.style.scrollBehavior=b};ir();['wheel','touchstart','keydown','mousedown'].forEach(function(e){addEventListener(e,function(){parar=true},{once:true,passive:true,capture:true})});document.addEventListener('DOMContentLoaded',ir);addEventListener('load',ir);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(ir);var u=n.querySelector('ul');if(u)u.scrollLeft=v.esq||0;r.dataset.lugarDaLoja=String(v.esq||0)}catch(e){}})();";

/* O título e a descrição de uma categoria para o Google (13 nov 2026). O título da página (o do painel) fica como
   está; quando é só o nome («Apple», «Smartwatches»), junta-se-lhe o resumo, para o resultado não ser «Apple | LF
   Mobile». À descrição curta do painel junta-se onde é a loja e como se recebe, enquanto couber nos ~158 caracteres
   que o Google mostra. */
/* OS PORTES DE UM ARTIGO SOZINHO, para o Google (OfferShippingDetails; o resultado do artigo pode dizer «Entrega
   5,90 €»): o escalão do peso dele (ou o da categoria) para a zona com morada (Portugal Continental), e o prazo da
   Nacex — 24 a 48 horas úteis depois de a encomenda estar confirmada e paga (até um dia para a preparar). Um artigo
   que só se levanta na loja, ou sem peso, não diz portes. 22 nov 2026. */
function portesDoArtigo(ctx, p, preco) {
  if (!enviavel(p)) return null;
  const entrega = ctx.site.entrega || {};
  const zona = (entrega.zonas || []).find((z) => z.morada);
  const escaloes = zona && entrega.portes ? entrega.portes[zona.id] : null;
  if (!Array.isArray(escaloes) || !escaloes.length) return null;
  const cat = ctx.categorias.find((k) => k.slug === p.categoria);
  const kg = typeof p.peso === 'number' ? p.peso : typeof cat?.peso === 'number' ? cat.peso : null;
  const escalao = kg === null ? null : escaloes.find((e) => kg <= e.ate);
  if (!escalao) return null;
  const gratis = entrega.portes.gratisAPartirDe;
  const valor = typeof gratis === 'number' && typeof preco === 'number' && preco >= gratis ? 0 : escalao.preco;
  const dias = (min, max) => ({ '@type': 'QuantitativeValue', minValue: min, maxValue: max, unitCode: 'DAY' });
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: valor, currency: 'EUR' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'PT' },
    deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: dias(0, 1), transitTime: dias(1, 2) },
  };
}

function tituloDaCategoria(c) {
  const resumo = textoSimples(c.resumo || '').replace(/[.\s]+$/, '');
  if (!(c.titulo === c.nome && resumo)) return c.titulo;
  /* Com « | LF Mobile», até ~65 caracteres (o Google corta o resto): o resumo até à última vírgula que caiba, ou à
     última palavra que caiba (sem acabar em «a», «de», «para»…). 22 nov 2026: «Localizadores — Para encontrar as
     chaves, a carteira ou o passaporte | LF Mobile» tinha 80. */
  const MAX = 52 - c.titulo.length;
  if (resumo.length <= MAX) return `${c.titulo} — ${resumo}`;
  const virgula = resumo.slice(0, MAX + 1).lastIndexOf(',');
  let corte = virgula > 12 ? resumo.slice(0, virgula) : resumo.slice(0, resumo.slice(0, MAX + 1).lastIndexOf(' '));
  corte = corte.replace(/(\s+(a|o|as|os|e|de|do|da|dos|das|em|no|na|para|com|ao|à|um|uma))+$/i, '').trim();
  return corte.length > 10 ? `${c.titulo} — ${corte}` : c.titulo;
}
function descricaoDaCategoria(ctx, c) {
  const base = textoSimples(c.resumo || c.titulo);
  const zonas = ctx.site.entrega.zonas;
  const envios = zonas.filter((z) => z.morada).map((z) => z.curto);
  const como = [envios.length ? `envios para ${envios.join(' e ')}` : '', zonas.some((z) => !z.morada) ? 'levantamento grátis na loja' : ''].filter(Boolean).join(' e ');
  const comLoja = `${/[.!?]$/.test(base) ? base : `${base}.`} Na ${ctx.site.marca}, em ${ctx.site.local.localidade}${como ? `: ${como}` : ''}.`;
  return comLoja.length <= 158 ? comLoja : base.slice(0, 158);
}

export function loja(ctx, cat = null) {
  const c = cat && categoriaDe(ctx, cat);
  const lista = c ? produtosDe(ctx, cat) : ctx.produtos;
  const caminho = c ? `/loja/${c.slug}/` : '/loja/';
  /* Em dois níveis (13 nov 2026): a fila de cima com as categorias de cima (a mãe da que está aberta assinalada), e,
     numa mãe ou numa filha, uma segunda fila com «Todos» e as filhas. */
  const mae = c && c.grupo ? categoriaDe(ctx, c.grupo) : null;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Loja', caminho: '/loja/' }, ...(mae ? [{ nome: mae.nome, caminho: `/loja/${mae.slug}/` }] : []), ...(c ? [{ nome: c.nome, caminho }] : [])]);
  const deCima = mae ? mae.slug : (c ? c.slug : '');
  const chips = [{ slug: '', nome: 'Tudo' }, ...categoriasDeCima(ctx)]
    .map((k) => {
      const href = ctx.url(k.slug ? `/loja/${k.slug}/` : '/loja/');
      const atual = k.slug === deCima ? (k.slug === (cat || '') ? ' aria-current="page"' : ' aria-current="true"') : '';
      return `<li><a class="chip" href="${href}"${atual}>${esc(k.nome)}</a></li>`;
    }).join('');
  const grupoAberto = mae || (c && filhasDe(ctx, c.slug).length ? c : null);
  const filhas = grupoAberto ? [{ slug: grupoAberto.slug, nome: 'Todos' }, ...filhasDe(ctx, grupoAberto.slug)]
    .map((k) => `<li><a class="chip chip--filha" href="${ctx.url(`/loja/${k.slug}/`)}"${k.slug === cat ? ' aria-current="page"' : ''}>${esc(k.nome)}</a></li>`).join('') : '';
  const f = filtros(ctx, lista);
  const conteudo = `<div class="contentor loja" data-loja>
  <header class="loja-cabeca">
    <h1 class="titulo-pagina">${esc(c ? c.titulo : 'Loja')}</h1>
    ${c?.resumo ? `<p class="cabeca__sub">${esc(c.resumo)}</p>` : '<p class="cabeca__sub">iPhone e Samsung novos e recondicionados, películas para qualquer telemóvel, áudio e acessórios.</p>'}
  </header>
  <nav class="chips" aria-label="Categorias"><ul>${chips}</ul>${filhas ? `<ul class="chips__filhas" aria-label="${esc(grupoAberto.nome)}">${filhas}</ul>` : ''}</nav>
  <div class="loja-barra">
    <p class="loja-barra__conta" data-conta-artigos aria-live="polite">${lista.length} ${lista.length === 1 ? 'artigo' : 'artigos'}</p>
    <p class="loja-barra__procura" data-loja-procura hidden></p>
    ${f ? `<button class="botao botao--contorno botao--pequeno loja-barra__filtrar" type="button" data-abrir-filtros aria-controls="filtros">${icones.filtro}<span>Filtrar</span></button>` : ''}
    <label class="loja-barra__ordem"><span class="visualmente-escondido">Ordenar</span>${icones.ordenar}<select data-ordenar><option value="">Em destaque</option><option value="preco-asc">Preço: mais baixo</option><option value="preco-desc">Preço: mais alto</option><option value="nome">Nome</option></select></label>
  </div>
  <div class="loja-corpo${f ? '' : ' loja-corpo--sem-filtros'}">
    ${f}
    ${lista.length ? `<div class="grelha" data-grelha-loja>
      ${lista.map((p) => cartaoProduto(ctx, p, { titulo: 'h2' })).join('\n')}
    </div>` : `<p class="loja__vazia">Ainda não há artigos nesta categoria. <a href="${ctx.url('/loja/')}">Ver toda a loja</a></p>`}
    <p class="loja__vazia" data-loja-vazia hidden>Nenhum artigo com estes filtros. <button class="botao botao--texto" type="button" data-limpar-filtros>Limpar os filtros</button></p>
  </div>
  ${convite(ctx, { titulo: 'Não encontra o que procura? Encomendamos para si.', texto: 'Olá! Gostava de encomendar um equipamento: ', contactos: false })}
</div>
<script>${LUGAR_DA_LOJA}</script>`;
  return {
    caminho,
    titulo: c ? tituloDaCategoria(c) : 'Loja — iPhone, Samsung, películas e acessórios',
    descricao: c ? descricaoDaCategoria(ctx, c) : `iPhone e Samsung novos e recondicionados, películas para qualquer telemóvel, áudio e acessórios na ${ctx.site.marca}, em ${ctx.site.local.localidade}. Envios para Portugal Continental.`,
    classe: 'pagina-loja',
    // uma categoria ainda sem artigos fica fora do Google (e do mapa do site) até ter
    indexar: !(c && !lista.length),
    jsonld: [m.ld, {
      '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: lista.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: ctx.absoluto(`/produtos/${p.slug}/`), name: p.nome })),
    }],
    conteudo,
  };
}

// ---------------------------------------------------------------- campanhas
/* A PÁGINA DE UMA CAMPANHA (a que está a correr): a faixa escura com o nome, o desconto e as datas,
   o texto, e os artigos que ela apanha. */
export function campanha(ctx, c) {
  const caminho = `/campanhas/${c.slug}/`;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: c.nome, caminho }]);
  const lista = ctx.produtos.filter((p) => p.campanha === c.slug);
  const conteudo = `<section class="camp-capa">
  <div class="contentor camp-capa__dentro">
    <p class="rotulo rotulo--ouro">${esc(c.nome)}</p>
    <h1 class="camp-capa__titulo">${esc(c.titulo)}</h1>
    ${c.texto ? `<p class="camp-capa__sub">${esc(c.texto)}</p>` : ''}
    <p class="camp-capa__datas">${icones.relogio}De ${dataPorExtenso(c.desde)} a ${dataPorExtenso(c.ate, true)}</p>
    ${c.desconto ? `<p class="camp-capa__desconto" aria-hidden="true">−${c.desconto}%</p>` : ''}
  </div>
</section>
<div class="contentor campanha-pagina">
  ${lista.length ? `<div class="grelha">${lista.map((p) => cartaoProduto(ctx, p, { titulo: 'h2' })).join('\n')}</div>` : `<p class="loja__vazia">${esc(c.nome)}: veja a <a href="${ctx.url('/loja/')}">loja</a>.</p>`}
  <p class="nota">Os preços riscados são os mais baixos dos 30 dias anteriores à campanha. Os descontos não se juntam a outras promoções.</p>
</div>`;
  return {
    caminho,
    titulo: c.titulo,
    descricao: resumir(`${c.faixa}. Na ${ctx.site.marca}, em ${ctx.site.local.localidade}, e no site.`),
    classe: 'pagina-campanha',
    jsonld: [m.ld],
    conteudo,
  };
}


/* O horário em openingHoursSpecification (o que o Google lê), a partir das linhas em texto: só as
   linhas que se percebem («Segunda a sexta», «Sábado», «10:00–13:00 · 14:30–19:00»); as outras ficam
   de fora, sem erro. */
const DIAS = { segunda: 'Monday', terca: 'Tuesday', terça: 'Tuesday', quarta: 'Wednesday', quinta: 'Thursday', sexta: 'Friday', sabado: 'Saturday', sábado: 'Saturday', domingo: 'Sunday', domingos: 'Sunday' };
const ORDEM_DIAS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function horarioLd(ctx) {
  const out = [];
  for (const l of Array.isArray(ctx.site.horario) ? ctx.site.horario : []) {
    if (!l || !l.dias || !l.horas) continue;
    const dias = String(l.dias).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const nomes = dias.match(/segunda|terca|quarta|quinta|sexta|sabado|domingos?/g) || [];
    if (!nomes.length) continue;
    let lista;
    if (/\sa\s/.test(dias) && nomes.length === 2) {
      const a = ORDEM_DIAS.indexOf(DIAS[nomes[0]]); const b = ORDEM_DIAS.indexOf(DIAS[nomes[1]]);
      lista = a >= 0 && b >= a ? ORDEM_DIAS.slice(a, b + 1) : [];
    } else lista = nomes.map((n) => DIAS[n]).filter(Boolean);
    const horas = [...String(l.horas).matchAll(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/g)];
    if (!lista.length) continue;
    if (!horas.length) { if (/encerrad|fechad/.test(String(l.horas).toLowerCase())) out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: lista, opens: '00:00', closes: '00:00' }); continue; }
    for (const m of horas) out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: lista, opens: m[1].padStart(5, '0'), closes: m[2].padStart(5, '0') });
  }
  return out;
}

export function organizacao(ctx) {
  const c = ctx.site.contactos;
  const e = ctx.site.empresa;
  const coords = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(ctx.site.local.coordenadas || '');
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'MobilePhoneStore',
    '@id': ctx.absoluto('/#loja'),
    name: ctx.site.marca,
    description: ctx.site.descricao,
    url: ctx.absoluto('/'),
    logo: ctx.absoluto(`/assets/img/${ctx.manifesto.logo.altura[256].png}`),
    image: ctx.absoluto(`/assets/img/${ctx.manifesto.partilha._site}`),
    address: { '@type': 'PostalAddress', ...(e.morada ? { streetAddress: e.morada } : {}), ...(e.codigoPostal ? { postalCode: e.codigoPostal } : {}), addressLocality: e.localidade || ctx.site.local.localidade, addressRegion: ctx.site.local.distrito, addressCountry: 'PT' },
    areaServed: { '@type': 'Country', name: 'Portugal' },
    currenciesAccepted: 'EUR',
    // sem paymentAccepted: escrito à mão, dizia «Cartão» com a loja em modo «encomenda» (e os meios da loja não estão confirmados)
    sameAs: [c.instagram && `https://www.instagram.com/${c.instagram}/`, c.facebook && `https://www.facebook.com/${c.facebook}/`].filter(Boolean),
  };
  if (coords) ld.geo = { '@type': 'GeoCoordinates', latitude: Number(coords[1]), longitude: Number(coords[2]) };
  if (ctx.site.local.mapa) ld.hasMap = ctx.site.local.mapa;
  const horas = horarioLd(ctx);
  if (horas.length) ld.openingHoursSpecification = horas;
  if (c.email) ld.email = c.email;
  if (c.whatsapp) ld.telephone = `+${numeroWhatsApp(c.whatsapp)}`;
  if (e.nif) ld.vatID = `PT${e.nif.replace(/\D/g, '')}`;
  return ld;
}


/* ---------------------------------------------------------------- vídeo */
function capaDoVideo(ctx, nome) {
  const poster = ctx.manifesto.posters[`video-${nome}`];
  const w = poster.larguras[0];
  return `<img src="${ctx.asset(`img/video-${nome}-${poster.resumo}-${w}.webp`)}" width="${w}" height="${Math.round((w * poster.altura) / poster.largura)}" alt="" loading="lazy" decoding="async">`;
}
export function video(ctx, nome) {
  const poster = ctx.manifesto.posters[`video-${nome}`];
  if (!poster) throw new Error(`vídeo «${nome}» sem capa em media/video/${nome}.jpg`);
  const posterUrl = ctx.asset(`img/video-${nome}-${poster.resumo}-${poster.larguras[poster.larguras.length - 1]}.webp`);
  return `<div class="video" data-video>
  <video muted loop playsinline preload="none" poster="${posterUrl}" width="${poster.largura}" height="${poster.altura}" aria-label="Vídeo sem som: ${esc(ctx.videos[nome] || nome)}">
    <source src="${ctx.asset(ctx.ficheiros.videos[nome])}" type="video/mp4">
  </video>
  <button class="video__botao" type="button" aria-pressed="false" data-video-botao>${icones.tocar}<span class="visualmente-escondido">Ver o vídeo</span></button>
</div>`;
}


// ---------------------------------------------------------------- ficha de artigo
export function produto(ctx, p) {
  const c = categoriaDe(ctx, p.categoria);
  const caminho = `/produtos/${p.slug}/`;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Loja', caminho: '/loja/' }, { nome: c.nome, caminho: `/loja/${c.slug}/` }, { nome: p.nome, caminho }]);
  const v = precoDe(p, ctx.hoje);
  const pct = desconto(ctx, p);
  const disp = disponibilidadeDe(p);
  const estado = estadoDe(p);

  // A galeria: a fotografia inteira (sem cortes), numa moldura com a forma da mais alta do artigo.
  const itens = p.fotos.map((f, i) => ({ foto: f, n: i + 1 }));
  if (p.video && ctx.ficheiros.videos[p.video]) itens.splice(1, 0, { video: p.video });
  const formas = p.fotos.map((f) => { const mm = ctx.manifesto.fotos[f]; return mm ? mm.largura / mm.altura : 1; });
  const forma = Math.max(0.7, Math.min(1.25, Math.min(...formas)));
  const comRecorte = temRecorte(ctx, p.fotos[0]);
  const galeria = `<div class="galeria" data-galeria style="--forma:${forma.toFixed(3)}">
    <div class="galeria__pista" tabindex="0" role="region" aria-label="${p.video ? 'Fotografias e vídeo' : 'Fotografias'} de ${esc(p.nome)}">
      ${itens.map((it) => (it.video
    ? `<figure class="galeria__foto galeria__foto--video" id="video">${video(ctx, it.video)}</figure>`
    : `<figure class="galeria__foto${it.n === 1 && comRecorte ? ' galeria__foto--recorte' : ''}" id="foto-${it.n}">${imagem(ctx, it.foto, { tamanhos: '(min-width: 1000px) 46vw, 100vw', prioridade: it.n === 1, recorte: it.n === 1 })}</figure>`)).join('\n')}
    </div>
    ${itens.length > 1 ? `<ul class="galeria__miniaturas">${itens.map((it, i) => `<li>${it.video
    ? `<button class="galeria__mini-video" type="button" data-foto="${i}">${capaDoVideo(ctx, it.video)}<span class="galeria__tocar">${icones.tocar}</span><span class="visualmente-escondido">Vídeo</span></button>`
    : `<button type="button" data-foto="${i}"${i === 0 ? ' aria-current="true"' : ''}${i === 0 && comRecorte ? ' class="galeria__mini-recorte"' : ''}>${imagem(ctx, it.foto, { tamanhos: '80px', alt: '', prioridade: true, recorte: i === 0 }).replace(' fetchpriority="high"', '')}<span class="visualmente-escondido">Fotografia ${it.n} de ${p.fotos.length}</span></button>`}</li>`).join('')}</ul>` : ''}
  </div>`;

  const camp = campanhaDe(ctx, p);
  const selos = [
    pct ? `<span class="selo selo--desconto">−${pct}%</span>` : '',
    camp ? `<a class="selo selo--campanha" href="${ctx.url(`/campanhas/${camp.slug}/`)}">${esc(camp.nome)}</a>` : (pct ? `<span class="selo selo--promocao">${esc(promocaoAte(ctx, p) || 'Promoção')}</span>` : ''),
    p.novidade ? '<span class="selo selo--novidade">Novidade</span>' : '',
  ].filter(Boolean).join('');

  // A grade, a bateria e a capacidade já estão por cima do preço: não se repetem na lista.
  const jaDitas = new Set(especificacoes(p));
  const caracteristicas = linhasDe(p.caracteristicas).filter((t) => !/^grade\s/i.test(t) && !jaDitas.has(t) && !jaDitas.has(t.replace(/\s*de armazenamento/i, '')));
  const inclui = linhasDe(p.inclui);
  const listas = `${caracteristicas.length ? `<div class="lista-ficha"><p class="lista-ficha__titulo">Características</p><ul>${caracteristicas.map((t) => `<li>${icones.certo}<span>${esc(t)}</span></li>`).join('')}</ul></div>` : ''}
  ${inclui.length ? `<div class="lista-ficha"><p class="lista-ficha__titulo">Inclui</p><ul>${inclui.map((t) => `<li>${icones.caixa}<span>${esc(t)}</span></li>`).join('')}</ul></div>` : ''}`;

  // --- o formulário: as escolhas (cor, capacidade), o modelo, a quantidade e o botão ---------------
  const grupos = opcoesDe(p);
  /* O MODELO DO TELEMÓVEL (as películas): a marca e o modelo em duas listas, como na escolha da capa
     (o modelo agrupado pela família da marca escolhida, content/aparelhos.json), e «Outro modelo» no
     fim de cada lista, que abre o campo para o escrever; com «Outra marca», só o campo. Sem
     JavaScript fica só o campo escrito (a lista dos modelos enche-se no browser, site.js). Sem
     modelo não se junta ao carrinho. Uma página que chega com #modelo=Marca|Modelo (das reparações)
     já o traz escolhido, e muda-se como outro qualquer. */
  const idm = esc(p.slug);
  const blocoModelo = p.pedeModelo === true ? `<fieldset class="campo escolha-modelo" data-escolha-modelo>
    <legend>O seu telemóvel</legend>
    <div class="campos-lado">
      <div class="campo"><label for="m-marca-${idm}">Marca</label><select id="m-marca-${idm}" name="marcaModelo" required data-modelo-marca><option value="">Escolha…</option>${ctx.marcasParaModelo.map((mm) => `<option>${esc(mm)}</option>`).join('')}<option value="Outra">Outra marca</option></select></div>
      <div class="campo" data-modelo-lista-campo hidden><label for="m-lista-${idm}">Modelo</label><select id="m-lista-${idm}" data-modelo-lista disabled><option value="">Primeiro, a marca</option></select></div>
      <div class="campo" data-modelo-nome-campo><label for="m-modelo-${idm}" data-modelo-nome-rotulo>Modelo</label><input id="m-modelo-${idm}" name="modelo" type="text" maxlength="60" required autocomplete="off" placeholder="Ex.: iPhone 13, Galaxy A55" data-modelo-nome></div>
    </div>
    <p class="campo__ajuda">Preparamos a película para este modelo. Se não souber o nome, veja em Definições › Geral › Informações (iPhone) ou Definições › Acerca do telemóvel (Android).</p>
  </fieldset>` : '';
  const blocoOpcoes = grupos.map((g, i) => `<fieldset class="campo escolha" data-escolha="${i}">
    <legend>${esc(g.nome)}</legend>
    <div class="escolha__lista">${g.valores.map((x, j) => `<label class="escolha__opcao"><input type="radio" name="opcao-${i}" value="${j}" required${j === g.valores.findIndex((y) => !y.suplemento) ? ' checked' : ''}><span>${esc(x.nome)}${x.suplemento ? ` <span class="escolha__mais">+ ${euros(x.suplemento)}</span>` : ''}</span></label>`).join('')}</div>
  </fieldset>`).join('');

  const perguntar = (texto) => (ctx.site.contactos.whatsapp ? `<a class="botao botao--whatsapp botao--largo" href="${ctx.whatsapp(texto)}" target="_blank" rel="noopener">${icones.whatsapp}<span>${texto.startsWith('Olá! Este artigo ainda está disponível') ? 'Perguntar disponibilidade' : 'Perguntar pelo WhatsApp'}</span></a>` : '');
  let comprar;
  if (compravel(p)) {
    comprar = `<form class="comprar" data-comprar="${esc(p.slug)}" novalidate>
      ${blocoOpcoes}
      ${blocoModelo}
      <div class="comprar__linha">
        <div class="quantidade" data-quantidade>
          <button type="button" data-menos>${icones.menos}<span class="visualmente-escondido">Menos um</span></button>
          <label class="visualmente-escondido" for="qtd-${p.slug}">Quantidade</label>
          <input id="qtd-${p.slug}" name="quantidade" type="number" inputmode="numeric" min="1" max="20" value="1">
          <button type="button" data-mais>${icones.mais}<span class="visualmente-escondido">Mais um</span></button>
        </div>
        <button class="botao botao--cheio botao--largo" type="submit">${icones.carrinho}<span>Adicionar ao carrinho</span></button>
      </div>
      <p class="comprar__total" data-total aria-live="polite"></p>
      <p class="comprar__erro" data-erro role="alert" hidden></p>
    </form>
    <noscript><p>${perguntar(`Olá! Gostava de encomendar: ${p.nome}.`)}</p></noscript>`;
  } else if (disp === 'esgotado') {
    comprar = `<div class="comprar comprar--sem">
      <p class="comprar__estado">Esgotado</p>
      ${perguntar(`Olá! O artigo «${p.nome}» está esgotado. Avisam-me quando voltar a haver?`)}
    </div>`;
  } else {
    // «Preço sob consulta» já está no lugar do preço: aí a caixa leva só o botão.
    const frase = v.atual === null ? '' : estado === 'novo' ? 'Confirme a disponibilidade antes de comprar.' : 'Peça única: confirme a disponibilidade antes de comprar.';
    comprar = `<div class="comprar comprar--sem">
      ${frase ? `<p class="comprar__estado">${frase}</p>` : ''}
      ${perguntar(`Olá! Este artigo ainda está disponível? ${p.nome} (${ctx.absoluto(caminho)})`)}
    </div>`;
  }

  /* --- por baixo do botão, só o essencial (o Renato, 8 nov 2026: «muita informação repetida, apenas
     quero o essencial, simples e direto»): a entrega numa linha e a garantia com a ligação para a
     página dela. O pagamento diz-se no carrinho, no início da encomenda (DL 24/2014); os prazos, os
     portes e a desistência estão nas páginas de cada um. */
  const garantia = garantiaTexto(ctx, p);
  const notas = `<ul class="confianca">
    <li>${icones.camiao}<span>${esc(entregaNaFicha(ctx, p))}</span></li>
    <li>${icones.escudo}<span>${garantia ? `<a href="${ctx.url('/garantia/')}">${esc(garantia)}</a>` : `${ctx.marcador('a garantia dos recondicionados (18 meses ou 3 anos)')} · <a href="${ctx.url('/garantia/')}">Garantia</a>`}</span></li>
  </ul>`;

  /* O que a lei pede numa venda à distância, só quando o artigo o tem (Regulamento (UE) 2023/988,
     art. 19.º): os avisos de segurança, a referência e o fabricante (nome, morada e email, quando o
     painel os diz por inteiro). */
  const fab = fabricanteDoArtigo(p);
  /* Um relógio que mede a tensão é um dispositivo médico, e a publicidade dele ao público tem de aconselhar a ler as
     instruções (DL 29/2024, art. 52.º): a ficha di-lo sozinha. */
  const medeTensao = /(press[ãa]o|tens[ãa]o) arterial/i.test([p.descricao, ...linhasDe(p.caracteristicas)].join(' '));
  const avisos = [...linhasDe(String(p.avisos || '').split(/\n+/)), ...(medeTensao ? ['Medição da pressão arterial: ler com atenção as instruções antes de usar. Não substitui o médico.'] : [])];
  const infoLegal = avisos.length || p.referencia || fab ? `<div class="info-legal">
    ${avisos.length ? `<div class="info-legal__bloco"><p class="info-legal__titulo">Avisos de segurança</p><ul>${avisos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    ${p.referencia ? `<p class="info-legal__linha"><strong>Referência:</strong> ${esc(p.referencia)}</p>` : ''}
    ${fab ? `<p class="info-legal__linha"><strong>Fabricante:</strong> ${[fab.nome, fab.morada, fab.email].map(esc).join(' · ')}</p>` : ''}
  </div>` : '';

  const relacionados = ctx.produtos.filter((x) => x.slug !== p.slug)
    .sort((a, b) => (b.categoria === p.categoria) - (a.categoria === p.categoria) || (a.ordem ?? 500) - (b.ordem ?? 500)).slice(0, 8);

  // A marca (ou a categoria) e o estado: «Huawei · Novo», «Apple · Recondicionado». Os
  // acessórios sem marca ficam só com a categoria.
  const estadoTexto = estadoRotulo(p) || (EQUIPAMENTOS.has(p.categoria) ? 'Novo' : '');
  const specs = especificacoes(p);
  const etiqueta = [p.marca || c.nome, estadoTexto].filter(Boolean).join(' · ');
  const conteudo = `<div class="contentor produto">
  ${m.html}
  <div class="produto__grelha">
    ${galeria}
    <div class="produto__info">
      ${selos ? `<div class="produto__selos">${selos}</div>` : ''}
      <p class="etiqueta">${esc(etiqueta)}</p>
      <h1 class="produto__nome">${esc(p.nome)}</h1>
      ${specs.length ? `<ul class="produto__specs">${specs.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <div class="produto__preco">${preco(ctx, p, { grande: true })}${promocaoNota(ctx, p)}${energiaNaFicha(p)}${carregadorNaFicha(p)}</div>
      <div class="produto__resumo">${markdown(p.descricao, ctx.url, { quebras: true })}</div>
      ${listas}
      ${comprar}
      ${notas}
      ${infoLegal}
    </div>
  </div>
  ${fila(ctx, relacionados, { id: 'rel-titulo', titulo: 'Também lhe pode interessar' })}
</div>
${p.pedeModelo === true ? `<script type="application/json" id="dados-modelos">${JSON.stringify(ctx.modelosPorMarca).replace(/</g, '\\u003c')}</script>` : ''}`;

  const CONDICAO = { novo: 'https://schema.org/NewCondition', recondicionado: 'https://schema.org/RefurbishedCondition', usado: 'https://schema.org/UsedCondition' };
  const DISPONIVEL = { disponivel: 'https://schema.org/InStock', loja: 'https://schema.org/InStoreOnly', confirmar: 'https://schema.org/LimitedAvailability', esgotado: 'https://schema.org/OutOfStock' };
  const ldProduto = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.nome,
    description: p.resumo,
    image: p.fotos.slice(0, 4).map((f) => {
      const mm = ctx.manifesto.fotos[f];
      return ctx.absoluto(`/assets/img/${f}-${mm.resumo}-${mm.larguras[mm.larguras.length - 1]}.webp`);
    }),
    // a marca do artigo; sem ela, nenhuma (a LF Mobile não fabrica os InPods nem as películas)
    ...(p.marca ? { brand: { '@type': 'Brand', name: p.marca } } : {}),
    category: c.titulo,
    // o registo europeu da etiqueta de energia (o Google lê-o e mostra a classe)
    ...(energiaDe(p) ? { hasCertification: { '@type': 'Certification', name: 'EPREL', issuedBy: { '@type': 'Organization', name: 'European_Commission' }, certificationIdentification: energiaDe(p).eprel } } : {}),
  };
  if (v.atual !== null) {
    ldProduto.offers = {
      '@type': 'Offer',
      url: ctx.absoluto(caminho),
      priceCurrency: 'EUR',
      price: v.atual.toFixed(2),
      availability: DISPONIVEL[disp],
      itemCondition: CONDICAO[estado],
      seller: { '@id': ctx.absoluto('/#loja') },
      hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'PT', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 14, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility' },
      ...(portesDoArtigo(ctx, p, v.atual) ? { shippingDetails: portesDoArtigo(ctx, p, v.atual) } : {}),
      ...(v.ate ? { priceValidUntil: v.ate } : {}),
      ...(v.anterior && /^\d{4}-\d{2}-\d{2}$/.test(p.promocaoDesde || '') ? { validFrom: p.promocaoDesde } : {}),
      ...(p.referencia ? { sku: p.referencia } : {}),
    };
  }
  if (p.referencia) ldProduto.sku = p.referencia;
  /* O título leva o preço (22 nov 2026: «Capas para telemóvel» era o título do artigo E o da categoria; e o preço no
     resultado do Google diz logo o que se procura). */
  const precoNoTitulo = v.atual !== null ? ` — ${temSuplementos(p) ? 'desde ' : ''}${euros(v.atual)}` : '';
  return {
    caminho,
    // com « | LF Mobile» até ~66 caracteres: num nome comprido o preço fica só na página
    titulo: `${p.nome}${precoNoTitulo} | ${ctx.site.marca}`.length <= 66 ? `${p.nome}${precoNoTitulo}` : p.nome,
    descricao: resumir(`${p.resumo}${v.atual !== null ? ` ${temSuplementos(p) ? 'Desde ' : ''}${euros(v.atual)}.` : ''} Na ${ctx.site.marca}, em ${ctx.site.local.localidade}.`),
    tipo: 'product',
    partilha: ctx.manifesto.partilha[p.slug],
    jsonld: [m.ld, ldProduto],
    conteudo,
  };
}


// ---------------------------------------------------------------- carrinho e checkout
/* O CUPÃO: o campo e o botão «Usar»; o carrinho pergunta ao Worker (POST /cupao) e mostra o
   desconto nos totais. Fechado num <details> enquanto não há cupão (é o que quase ninguém usa). */
const cupao = (onde) => `<details class="cupao" data-cupao>
  <summary class="cupao__abrir">${icones.presente}<span>Tem um cupão?</span></summary>
  <div class="cupao__linha">
    <label class="visualmente-escondido" for="cupao-${onde}">Código do cupão</label>
    <input id="cupao-${onde}" type="text" maxlength="30" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Código" data-cupao-codigo>
    <button class="botao botao--contorno botao--pequeno" type="button" data-cupao-usar>Usar</button>
  </div>
  <p class="cupao__estado" data-cupao-estado role="status" hidden></p>
</details>`;

export function carrinho(ctx) {
  const conteudo = `<div class="contentor carrinho-pagina">
  <h1 class="titulo-pagina">Carrinho</h1>
  <div class="carrinho-pagina__grelha" data-carrinho-pagina>
    <section class="carrinho-pagina__artigos" aria-labelledby="artigos-titulo">
      <h2 id="artigos-titulo" class="visualmente-escondido">Artigos</h2>
      <div data-carrinho-lista><p class="carrinho-vazio">O carrinho está vazio. <a href="${ctx.url('/loja/')}">Ver a loja</a></p></div>
    </section>
    <aside class="carrinho-pagina__resumo" aria-labelledby="resumo-titulo" data-carrinho-resumo hidden>
      <h2 id="resumo-titulo" class="resumo__titulo">Resumo</h2>
      <fieldset class="entrega-escolha">
        <legend>Como quer receber?</legend>
        ${ctx.site.entrega.zonas.map((z, i) => `<label class="opcao-entrega"><input type="radio" name="entrega" value="${esc(z.id)}"${i === 0 ? ' checked' : ''}><span class="opcao-entrega__nome">${esc(z.nome)}</span><span class="opcao-entrega__preco" data-preco-zona="${esc(z.id)}"></span></label>`).join('\n')}
      </fieldset>
      ${cupao('carrinho')}
      <div class="totais" data-totais aria-live="polite"></div>
      <p class="comprar__erro" data-erro-carrinho role="alert" hidden></p>
      <a class="botao botao--cheio botao--largo" href="${ctx.url('/checkout/')}" data-seguir>Continuar</a>
      <p class="resumo__nota">${ctx.site.pagamentos?.modo === 'online' ? 'Pagamento no site: MB WAY, Multibanco ou cartão.' : 'Pagamento: combinamos consigo depois de confirmar a encomenda.'}</p>
    </aside>
  </div>
  <noscript><p class="nota">O carrinho precisa de JavaScript. Pode sempre encomendar pelo <a href="${ctx.whatsapp('Olá! Gostava de fazer uma encomenda.')}">WhatsApp</a>.</p></noscript>
</div>`;
  return { caminho: '/carrinho/', titulo: 'Carrinho', descricao: 'Reveja os artigos, escolha a entrega e continue para a encomenda.', conteudo, classe: 'pagina-carrinho', indexar: false };
}

export function checkout(ctx) {
  const online = ctx.site.pagamentos?.modo === 'online';
  const conteudo = `<div class="contentor checkout">
  <h1 class="titulo-pagina">${online ? 'Pagamento' : 'Encomenda'}</h1>
  <div class="checkout__grelha" data-checkout-pagina>
    <form class="formulario checkout__form" data-checkout novalidate>
      <fieldset class="checkout__bloco">
        <legend>Os seus dados</legend>
        <p class="formulario__nota" data-checkout-conta hidden>Preenchido com os dados da sua conta.</p>
        <div class="campo"><label for="c-nome">Nome</label><input id="c-nome" name="nome" type="text" autocomplete="name" required maxlength="80"></div>
        <div class="campos-lado">
          <div class="campo"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required maxlength="120" inputmode="email"></div>
          <div class="campo"><label for="c-telefone">Telemóvel</label><input id="c-telefone" name="telefone" type="tel" autocomplete="tel" required maxlength="20" inputmode="tel"></div>
        </div>
        <div class="campo"><label for="c-nif">NIF para a fatura <span class="campo__opcional">(opcional)</span></label><input id="c-nif" name="nif" type="text" inputmode="numeric" maxlength="12" autocomplete="off"></div>
      </fieldset>
      <fieldset class="checkout__bloco">
        <legend>Entrega</legend>
        ${ctx.site.entrega.zonas.map((z, i) => `<label class="opcao-entrega"><input type="radio" name="entrega" value="${esc(z.id)}"${i === 0 ? ' checked' : ''}><span class="opcao-entrega__nome">${esc(z.nome)}</span><span class="opcao-entrega__preco" data-preco-zona="${esc(z.id)}"></span></label>`).join('\n')}
        <div data-so-envio hidden>
          <div class="campo"><label for="c-morada">Morada</label><input id="c-morada" name="morada" type="text" autocomplete="street-address" maxlength="160" data-obrigatorio-envio></div>
          <div class="campos-lado">
            <div class="campo"><label for="c-cp">Código postal</label><input id="c-cp" name="codigoPostal" type="text" autocomplete="postal-code" maxlength="8" placeholder="0000-000" inputmode="numeric" data-obrigatorio-envio></div>
            <div class="campo"><label for="c-local">Localidade</label><input id="c-local" name="localidade" type="text" autocomplete="address-level2" maxlength="60" data-obrigatorio-envio></div>
          </div>
          <p class="formulario__nota">Enviamos só para Portugal Continental${ctx.site.entrega.transportadora ? `, pela ${esc(ctx.site.entrega.transportadora)}` : ''}.</p>
        </div>
        <div class="campo"><label for="c-notas">Observações <span class="campo__opcional">(opcional)</span></label><textarea id="c-notas" name="notas" rows="2" maxlength="500"></textarea></div>
        <p class="formulario__nota">Tem um aparelho ou uma bateria velhos do mesmo tipo? Recebemo-los sem custos: diga-nos nas observações.</p>
      </fieldset>
      ${online ? metodosDePagamento() : ''}
      <label class="caixa caixa--termos"><input type="checkbox" name="termos" required><span>Li e aceito os <a href="${ctx.url('/termos-e-condicoes/')}" target="_blank" rel="noopener">termos e condições</a>. Posso desistir da compra em 14 dias.</span></label>
      <p class="comprar__erro" data-erro-checkout role="alert" hidden></p>
      <p class="checkout__total" data-checkout-total hidden><span>Total</span><strong></strong></p>
      <button class="botao botao--cheio botao--largo" type="submit" data-botao-checkout>${online ? icones.cadeado : icones.certo}<span>${online ? esc(BOTAO_ENCOMENDA) : 'Enviar encomenda'}</span></button>
      <p class="formulario__nota">${online ? 'Sem o pagamento no prazo, a encomenda fica sem efeito e nada é cobrado.' : 'Registamos a encomenda e confirmamos consigo o pagamento e a entrega, por email ou WhatsApp. A encomenda fica feita quando a confirmarmos.'}</p>
    </form>
    <aside class="checkout__resumo" aria-labelledby="c-resumo-titulo">
      <h2 id="c-resumo-titulo" class="resumo__titulo">A sua encomenda</h2>
      <div data-checkout-resumo><p class="carrinho-vazio">O carrinho está vazio. <a href="${ctx.url('/loja/')}">Ver a loja</a></p></div>
      ${cupao('checkout')}
    </aside>
  </div>
  <noscript><p class="nota">A encomenda precisa de JavaScript. Pode sempre encomendar pelo <a href="${ctx.whatsapp('Olá! Gostava de fazer uma encomenda.')}">WhatsApp</a>.</p></noscript>
</div>`;
  return { caminho: '/checkout/', titulo: online ? 'Pagamento' : 'Encomenda', descricao: 'Os seus dados, a entrega e a confirmação da encomenda.', conteudo, classe: 'pagina-checkout', indexar: false };
}

/* COMO PAGAR (só no pagamento no site, pela ifthenpay): nenhum método vem escolhido (quem paga
   escolhe). O finalizar pergunta ao Worker os que estão ligados (GET /metodos) e esconde os outros. O MB
   WAY vai para o telemóvel dos dados de cima. */
export const METODOS_PAGAMENTO = Object.freeze([
  { id: 'MBWAY', nome: 'MB WAY', nota: 'Aceita o pedido na app, no telemóvel que escreveu acima.', icone: 'telemovel' },
  { id: 'MB', nome: 'Referência Multibanco', nota: 'Paga num multibanco ou no homebanking.', icone: 'euro' },
  { id: 'CCARD', nome: 'Cartão', nota: 'Na página segura da ifthenpay.', icone: 'cartao' },
]);
function metodosDePagamento() {
  return `<fieldset class="checkout__bloco" data-metodos>
        <legend>Pagamento</legend>
        ${METODOS_PAGAMENTO.map((m) => `<label class="opcao-entrega opcao-metodo" data-metodo="${m.id}"><input type="radio" name="metodo" value="${m.id}" required><span class="opcao-entrega__nome">${esc(m.nome)}<small>${esc(m.nota)}</small></span>${icones[m.icone]}</label>`).join('\n        ')}
        <p class="formulario__nota" data-sem-metodos hidden>O pagamento no site não está disponível agora. Fale connosco pelo WhatsApp.</p>
      </fieldset>`;
}

/* A PÁGINA DE PAGAMENTO (/pagar/?e=<número>&c=<chave>): o cliente fica no site. Cada bloco é um estado, e
   o carrinho.js mostra um de cada vez, com o que o Worker diz (GET /encomenda, de 1,5 em 1,5 s no MB WAY
   e de 20 em 20 s na referência): a espera do MB WAY com o relógio dos 4 minutos, a referência Multibanco
   (cada número copia-se), a confirmação do cartão, o pagamento que não se concluiu (com «Tentar outra
   vez» e os outros métodos, na MESMA encomenda: POST /pagar) e o fim (o prazo acabou, ou foi anulada).
   Pago, segue para a «obrigado». */
export function pagar(ctx) {
  const copiar = (qual) => `<button class="pagar__copiar" type="button" data-copiar="${qual}">${icones.copiar}<span>Copiar</span></button>`;
  const conteudo = `<div class="contentor pagar" data-pagar data-url-obrigado="${ctx.url('/obrigado/')}">
  <div class="pagar__cartao">
    <p class="pagar__a-carregar" data-pagar-carregar role="status">A carregar o pagamento…</p>
    <section class="pagar__bloco" data-pagar-bloco="mbway" hidden>
      <span class="pagar__icone">${icones.telemovel}</span>
      <h1 class="titulo-pagina">Aceite o pagamento no MB WAY</h1>
      <p class="pagar__texto">Enviámos o pedido de <strong data-pagar-valor></strong> para o seu telemóvel. Abra a app MB WAY e aceite-o.</p>
      <p class="pagar__relogio"><span>Tempo para aceitar</span><strong data-pagar-relogio>4:00</strong></p>
    </section>
    <section class="pagar__bloco" data-pagar-bloco="mb" hidden>
      <span class="pagar__icone">${icones.euro}</span>
      <h1 class="titulo-pagina">Pague com a referência Multibanco</h1>
      <dl class="pagar__referencia">
        <div><dt>Entidade</dt><dd data-pagar-entidade></dd>${copiar('entidade')}</div>
        <div><dt>Referência</dt><dd data-pagar-referencia></dd>${copiar('referencia')}</div>
        <div><dt>Valor</dt><dd data-pagar-valor-mb></dd>${copiar('valor')}</div>
      </dl>
      <p class="pagar__texto"><span data-pagar-validade-frase hidden>Válida até <strong data-pagar-validade></strong>. </span>Pague num multibanco ou no homebanking: a encomenda segue quando o pagamento entrar. Enviámos-lhe esta referência por email.</p>
    </section>
    <section class="pagar__bloco" data-pagar-bloco="cartao" hidden>
      <span class="pagar__icone">${icones.cartao}</span>
      <h1 class="titulo-pagina">A confirmar o pagamento</h1>
      <p class="pagar__texto">Estamos a confirmar o pagamento com cartão. Não feche esta página.</p>
    </section>
    <section class="pagar__bloco" data-pagar-bloco="falhou" hidden>
      <span class="pagar__icone pagar__icone--aviso">${icones.aviso}</span>
      <h1 class="titulo-pagina" data-pagar-falhou-titulo>O pagamento não se concluiu</h1>
      <p class="pagar__texto" data-pagar-falhou-texto>Nada foi cobrado.</p>
    </section>
    <section class="pagar__bloco" data-pagar-bloco="fim" hidden>
      <span class="pagar__icone pagar__icone--aviso">${icones.aviso}</span>
      <h1 class="titulo-pagina" data-pagar-fim-titulo>Esta encomenda já não espera pagamento</h1>
      <p class="pagar__texto" data-pagar-fim-texto></p>
      <a class="botao botao--cheio" href="${ctx.url('/loja/')}">Voltar à loja</a>
    </section>
    <details class="pagar__outra" data-pagar-escolha hidden>
      <summary data-pagar-escolha-titulo>Pagar de outra forma</summary>
      <div class="pagar__metodos">
        ${METODOS_PAGAMENTO.map((m) => `<button class="botao botao--contorno" type="button" data-pagar-metodo="${m.id}" hidden>${icones[m.icone]}<span>${esc(m.nome)}</span></button>`).join('\n        ')}
      </div>
      <p class="comprar__erro" data-pagar-erro role="alert" hidden></p>
    </details>
    <p class="pagar__numero" data-pagar-numero hidden><span>Encomenda</span> <strong></strong></p>
    ${ctx.site.contactos.whatsapp ? `<a class="botao botao--whatsapp-suave" href="${ctx.whatsapp('Olá! Fiz uma encomenda no site e tenho uma dúvida sobre o pagamento.')}" target="_blank" rel="noopener">${icones.whatsapp}<span>Falar no WhatsApp</span></a>` : ''}
  </div>
  <noscript><p class="nota">O pagamento precisa de JavaScript. Pode sempre falar connosco pelo <a href="${ctx.whatsapp('Olá! Fiz uma encomenda no site e tenho uma dúvida sobre o pagamento.')}">WhatsApp</a>.</p></noscript>
</div>`;
  return { caminho: '/pagar/', titulo: 'Pagamento', descricao: 'O pagamento da sua encomenda.', conteudo, classe: 'pagina-pagar', indexar: false };
}

export function obrigado(ctx) {
  const conteudo = `<div class="contentor obrigado" data-obrigado data-url-pagar="${ctx.url('/pagar/')}">
  <div class="obrigado__cartao">
    <span class="obrigado__icone">${icones.certo}</span>
    <h1 class="titulo-pagina" data-obrigado-titulo>Obrigado!</h1>
    <p class="obrigado__texto" data-obrigado-texto>A sua encomenda ficou registada. Enviámos-lhe um email com o resumo.</p>
    <div class="obrigado__detalhe" data-obrigado-detalhe hidden></div>
    <div class="obrigado__botoes">
      <a class="botao botao--contorno" href="${ctx.url('/conta/')}">${icones.pessoa}<span>As minhas encomendas</span></a>
      <a class="botao botao--contorno" href="${ctx.url('/loja/')}">Voltar à loja</a>
      ${ctx.site.contactos.whatsapp ? `<a class="botao botao--whatsapp-suave" href="${ctx.whatsapp('Olá! Fiz uma encomenda no site e tenho uma dúvida.')}" target="_blank" rel="noopener">${icones.whatsapp}<span>Falar no WhatsApp</span></a>` : ''}
    </div>
  </div>
</div>`;
  return { caminho: '/obrigado/', titulo: 'Encomenda registada', descricao: 'A sua encomenda ficou registada.', conteudo, classe: 'pagina-obrigado', indexar: false };
}

/* O «G» do Google, de quatro cores, como as regras de marca do Google pedem nos botões de entrar. */
const LOGO_GOOGLE = '<svg class="logo-google" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

/* A CONTA DO CLIENTE (13 nov 2026; o Leandro: «a conta cliente para o cliente ver as encomendas»).
   Entrar com o email e um código que vai por email; lá dentro, as encomendas desse email e, na ficha de
   cada uma (?e=<número>), em que ponto está e o caminho que fez. O src/scripts/conta.js desenha tudo
   com o que /conta/api/… responde (o Worker das encomendas, pelo worker/www.js). Fora do Google: noindex
   e fora do mapa (não vai ao robots.txt, para o Google ver o noindex). */
export function conta(ctx) {
  const zap = ctx.site.contactos.whatsapp ? ctx.whatsapp('Olá! Tenho uma dúvida sobre a encomenda ') : '';
  const recond = Number.isInteger(ctx.site.garantias?.recondicionados) ? ctx.site.garantias.recondicionados : 18;
  const campo = (id, nome, rotulo, extra = '') => `<div class="campo"><label for="${id}">${rotulo}</label><input id="${id}" name="${nome}" ${extra}></div>`;
  const conteudo = `<div class="contentor conta" data-area-cliente data-contactos-url="${ctx.url('/contactos/')}" data-localidade="${esc(ctx.site.local?.localidade || '')}"${zap ? ` data-whatsapp="${esc(zap)}"` : ''}>
  <p class="conta__carregar" data-conta-carregar role="status">A abrir a sua conta…</p>
  <section class="conta__entrar" data-conta-entrar hidden aria-labelledby="conta-titulo-entrar">
    <h1 class="titulo-pagina" id="conta-titulo-entrar">A minha conta</h1>
    <p class="conta__intro">As suas encomendas, o cartão das películas e as garantias.</p>
    <div class="conta__google" data-conta-google hidden>
      <button class="botao botao--google botao--largo" type="button" data-conta-google-botao>${LOGO_GOOGLE}<span>Continuar com o Google</span></button>
      <p class="conta__ou"><span>ou com o email</span></p>
    </div>
    <p class="comprar__erro" data-conta-google-erro role="alert" hidden></p>
    <form class="formulario conta__form" data-conta-form-email novalidate>
      <div class="campo"><label for="conta-email">Email</label><input id="conta-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required maxlength="160"></div>
      <p class="comprar__erro" data-conta-erro role="alert" hidden></p>
      <button class="botao botao--cheio botao--largo" type="submit"><span>Receber o código</span></button>
      <p class="formulario__nota">Use o email das suas encomendas. Enviamos-lhe um código para entrar.</p>
    </form>
    <form class="formulario conta__form" data-conta-form-codigo novalidate hidden>
      <p class="conta__enviado" data-conta-enviado></p>
      <div class="campo"><label for="conta-codigo">Código</label><input id="conta-codigo" class="conta__codigo" name="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" required maxlength="12"></div>
      <p class="comprar__erro" data-conta-erro role="alert" hidden></p>
      <button class="botao botao--cheio botao--largo" type="submit"><span>Entrar</span></button>
      <p class="conta__outras"><button class="conta__ligacao" type="button" data-conta-reenviar>Enviar outro código</button><button class="conta__ligacao" type="button" data-conta-mudar>Usar outro email</button></p>
    </form>
  </section>
  <section class="conta__painel" data-conta-lista hidden aria-labelledby="conta-titulo-lista">
    <div class="conta__cabeca">
      <h1 class="titulo-pagina" id="conta-titulo-lista" data-conta-ola>A minha conta</h1>
      <p class="conta__quem"><span data-conta-quem></span><button class="conta__ligacao" type="button" data-conta-sair>Sair</button></p>
    </div>
    <section class="cartao-peliculas" data-conta-cartao hidden aria-labelledby="cartao-peliculas-titulo"></section>
    <section class="conta__seccao" id="encomendas" aria-labelledby="conta-titulo-encomendas">
      <h2 class="conta__h2" id="conta-titulo-encomendas">As minhas encomendas</h2>
      <ul class="conta__encomendas" data-conta-encomendas></ul>
      <div class="conta__vazia" data-conta-vazia hidden>
        <p>Ainda não há encomendas com este email.</p>
        <a class="botao botao--contorno" href="${ctx.url('/loja/')}">Ver a loja</a>
      </div>
    </section>
    <section class="conta__seccao" data-conta-garantias hidden aria-labelledby="conta-titulo-garantias">
      <h2 class="conta__h2" id="conta-titulo-garantias">Garantias</h2>
      <ul class="conta__garantias" data-conta-garantias-lista></ul>
      <p class="conta__nota">Contam do dia da entrega: 3 anos${recond === 36 ? '' : ` nos artigos novos, ${recond} meses nos recondicionados`}.</p>
    </section>
    <section class="conta__seccao" id="dados" aria-labelledby="conta-titulo-dados">
      <div class="conta__seccao-topo"><h2 class="conta__h2" id="conta-titulo-dados">Os meus dados</h2><button class="conta__ligacao" type="button" data-conta-dados-editar>Editar</button></div>
      <div class="conta__dados-resumo" data-conta-dados-resumo></div>
      <form class="formulario conta__dados" data-conta-dados-form novalidate hidden>
        ${campo('dados-nome', 'nome', 'Nome', 'type="text" autocomplete="name" maxlength="120"')}
        <div class="campos-lado">
          ${campo('dados-telefone', 'telefone', 'Telemóvel', 'type="tel" autocomplete="tel" inputmode="tel" maxlength="20"')}
          ${campo('dados-nif', 'nif', 'NIF <span class="campo__opcional">(para a fatura)</span>', 'type="text" inputmode="numeric" maxlength="12" autocomplete="off"')}
        </div>
        ${campo('dados-morada', 'morada', 'Morada', 'type="text" autocomplete="street-address" maxlength="160"')}
        <div class="campos-lado">
          ${campo('dados-cp', 'codigoPostal', 'Código postal', 'type="text" autocomplete="postal-code" inputmode="numeric" maxlength="8" placeholder="0000-000"')}
          ${campo('dados-localidade', 'localidade', 'Localidade', 'type="text" autocomplete="address-level2" maxlength="60"')}
        </div>
        <p class="comprar__erro" data-conta-dados-erro role="alert" hidden></p>
        <div class="conta__botoes"><button class="botao botao--cheio" type="submit">Gravar</button><button class="botao botao--contorno" type="button" data-conta-dados-cancelar>Cancelar</button></div>
        <p class="formulario__nota">Ficam na sua conta e preenchem a próxima encomenda.</p>
      </form>
    </section>
    ${/* AS DEFINIÇÕES DA CONTA, fechadas, no fundo (16 nov 2026; o Renato: «isto de apagar conta não pode estar assim
        tão exposto»): como nas lojas grandes, apagar a conta é uma ligação discreta lá dentro, e pergunta antes. */ ''}<details class="conta__definicoes">
      <summary>Definições da conta</summary>
      <div class="conta__definicoes-corpo">
        <div class="conta__definicao"><button class="conta__ligacao" type="button" data-conta-sair-todos>Sair em todos os aparelhos</button><p class="conta__nota">Termina a sessão neste e nos outros aparelhos onde entrou.</p></div>
        <div class="conta__definicao"><button class="conta__ligacao conta__ligacao--perigo" type="button" data-conta-apagar>Apagar a conta</button><p class="conta__nota">Apaga os seus dados e as películas marcadas na loja. As encomendas ficam.</p></div>
      </div>
    </details>
  </section>
  <section class="conta__ficha" data-conta-ficha hidden aria-labelledby="conta-titulo-ficha"></section>
  <p class="comprar__erro conta__falha" data-conta-falha role="alert" hidden></p>
  <dialog class="conta-janela" data-conta-janela aria-labelledby="conta-janela-titulo">
    <form class="conta-janela__corpo" method="dialog">
      <h2 class="conta-janela__titulo" id="conta-janela-titulo" data-janela-titulo></h2>
      <div class="conta-janela__texto" data-janela-texto></div>
      <div class="conta-janela__botoes" data-janela-botoes></div>
    </form>
  </dialog>
  <template data-icone-whatsapp>${icones.whatsapp}</template>
  <template data-icone-certo>${icones.certo}</template>
  <template data-icone-presente>${icones.presente}</template>
  <noscript><p class="nota">A conta precisa de JavaScript. Pode sempre perguntar pela sua encomenda no <a href="${ctx.whatsapp('Olá! Queria saber da minha encomenda.')}">WhatsApp</a>.</p></noscript>
</div>`;
  return { caminho: '/conta/', titulo: 'A minha conta', descricao: 'As suas encomendas na LF Mobile, o cartão das películas e as garantias.', conteudo, classe: 'pagina-conta', indexar: false };
}

// ---------------------------------------------------------------- páginas de texto
const ICONE_DA_NOTA = { pagamento: 'cartao', prazos: 'relogio', prazo: 'relogio', levantamento: 'local', entrega: 'camiao', envios: 'camiao', devolucoes: 'retoma' };
const chaveDe = (t) => textoSimples(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
// O HTML do Markdown partido pelos <h2>: o que vem antes e cada secção (id, título, corpo).
function seccoes(html) {
  const partes = html.split(/(?=<h2[ >])/);
  const intro = partes.length && !partes[0].startsWith('<h2') ? partes.shift().trim() : '';
  return { intro, lista: partes.map((x) => {
    const m = /^<h2(?: id="([^"]*)")?>([\s\S]*?)<\/h2>([\s\S]*)$/.exec(x.trim());
    return m ? { id: m[1] || '', titulo: m[2], corpo: m[3].trim() } : { id: '', titulo: '', corpo: x };
  }) };
}
/* Um parágrafo só de ligações, no fim de um cartão, vira os botões do fundo dele («Como chegar», «Desistência»). */
const comAccoes = (corpo) => corpo.replace(/<p>((?:\s*<a [^>]*>[^<]*<\/a>\s*)+)<\/p>\s*$/, (_, ls) => `<p class="nota-cartao__accoes">${ls.trim()}</p>`);
function comoPassos(html) {
  const { intro, lista } = seccoes(html);
  const numerado = (x) => /^\d+\.\s/.test(textoSimples(x.titulo));
  const passos = lista.filter(numerado);
  const notas = lista.filter((x) => !numerado(x));
  return `${intro ? `<div class="texto__intro">${intro}</div>` : ''}
    ${passos.length ? `<ol class="passos">${passos.map((x, i) => `<li class="passo"><span class="passo__numero" aria-hidden="true">${i + 1}</span><div class="passo__texto"><h2 id="${x.id}">${x.titulo.replace(/^\d+\.\s*/, '')}</h2>${x.corpo}</div></li>`).join('')}</ol>` : ''}
    ${notas.length ? `<div class="notas">${notas.map((x) => { const ic = icones[ICONE_DA_NOTA[chaveDe(x.titulo)]]; return `<section class="nota-cartao">${ic ? `<span class="nota-cartao__icone">${ic}</span>` : ''}<h2 id="${x.id}">${x.titulo}</h2>${comAccoes(x.corpo)}</section>`; }).join('')}</div>` : ''}`;
}
function comoPerguntas(html) {
  const { intro, lista } = seccoes(html);
  return `${intro ? `<div class="texto__intro">${intro}</div>` : ''}
    <div class="perguntas">${lista.map((x) => `<details class="pergunta"><summary><h2 class="pergunta__titulo" id="${x.id}">${x.titulo}</h2><span class="pergunta__sinal" aria-hidden="true"></span></summary><div class="pergunta__resposta">${x.corpo}</div></details>`).join('')}</div>`;
}

/* O SOBRE (modelo «sobre»): curto e direto, com a fotografia num tamanho contido (o Renato, 8 nov 2026:
   «quero algo curto e direto, e a imagem não precisa de estar gigante»). O título, a frase de abertura
   (o primeiro parágrafo), um facto por cada «##» do texto (o título e uma linha) e os botões «Como
   chegar» e «Contactos»; a fachada ao lado, no computador, e por baixo, no telemóvel. */
function paginaSobre(ctx, pag, m) {
  const { intro, lista } = seccoes(pag.html);
  const mapa = ctx.site.local?.mapa;
  return `<div class="contentor sobre">
  <div class="sobre__grelha">
    <div class="sobre__texto">
      <h1 class="titulo-pagina">${esc(pag.titulo)}</h1>
      ${intro ? `<div class="sobre__abertura">${intro}</div>` : ''}
      ${lista.length ? `<ul class="sobre__factos">${lista.map((x) => `<li><h2 id="${x.id}">${x.titulo}</h2>${x.corpo}</li>`).join('')}</ul>` : ''}
      <div class="sobre__botoes">
        ${mapa ? `<a class="botao botao--cheio" href="${esc(mapa)}" target="_blank" rel="noopener">${icones.local}<span>Como chegar</span></a>` : ''}
        <a class="botao botao--contorno" href="${ctx.url('/contactos/')}">Contactos</a>
      </div>
    </div>
    ${pag.foto ? `<figure class="sobre__foto">${imagem(ctx, pag.foto, { tamanhos: '(min-width: 900px) 420px, 100vw', foco: '50% 55%' })}</figure>` : ''}
  </div>
</div>`;
}

export function texto(ctx, pag) {
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: pag.titulo, caminho: pag.caminho }]);
  if (pag.modelo === 'sobre') return { caminho: pag.caminho, titulo: pag.tituloSeo || pag.titulo, descricao: pag.descricao, indexar: pag.indexar, jsonld: [m.ld], conteudo: paginaSobre(ctx, pag, m) };
  const legal = Boolean(pag.atualizado);
  const data = legal ? `Atualizado a ${new Date(`${pag.atualizado}T12:00:00Z`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Lisbon' })}` : '';
  const corpo = pag.modelo === 'passos' ? comoPassos(pag.html) : pag.modelo === 'perguntas' ? comoPerguntas(pag.html) : pag.html;
  const conteudo = `<div class="contentor texto-pagina${pag.modelo ? ` texto-pagina--${esc(pag.modelo)}` : ''}${legal ? ' texto-pagina--legal' : ''}">
  ${cabecaDePagina(ctx, { titulo: pag.titulo, sub: pag.subtitulo, data })}
  <article class="texto">
    ${pag.foto ? `<figure class="texto__foto">${imagem(ctx, pag.foto, { tamanhos: '(min-width: 900px) 720px, 100vw' })}</figure>` : ''}
    ${corpo}
  </article>
  ${pag.modelo === 'perguntas' ? convite(ctx) : ''}
</div>`;
  return { caminho: pag.caminho, titulo: pag.tituloSeo || pag.titulo, descricao: pag.descricao, indexar: pag.indexar, jsonld: [m.ld], conteudo };
}

/* OS CONTACTOS (8 nov 2026, «melhora a página de contactos»): três cartões para falar connosco (o WhatsApp
   à cabeça, só a ligação; o telefone com a nota da chamada; o email), a loja com o mapa visível logo ao
   abrir (desenhado pelo próprio site, scripts/mapa.mjs: sem o Google, sem cookies, sem esperar), a
   morada, quem vende (o nome e o NIF: a ifthenpay pediu-os à vista, 11 nov 2026) e o horário, e as redes
   numa linha. Tocar no mapa abre o Google Maps (a ligação «Como chegar»). */
export function contactos(ctx) {
  const c = ctx.site.contactos;
  const e = ctx.site.empresa;
  const m = migalhas(ctx, [{ nome: 'Início', caminho: '/' }, { nome: 'Contactos', caminho: '/contactos/' }]);
  const tel = numeroPortugues(c.telefone);
  const cartoes = [];
  cartoes.push(c.whatsapp
    ? `<li class="contacto-cartao contacto-cartao--whatsapp"><span class="contacto-cartao__icone">${icones.whatsapp}</span><h2 class="contacto-cartao__nome">WhatsApp</h2><p class="contacto-cartao__texto">É por aqui que respondemos mais depressa.</p><a class="botao botao--whatsapp" href="${ctx.whatsapp('Olá!')}" target="_blank" rel="noopener">Enviar mensagem</a></li>`
    : `<li class="contacto-cartao"><h2 class="contacto-cartao__nome">WhatsApp</h2><p>${ctx.marcador('o número de WhatsApp')}</p></li>`);
  if (tel) cartoes.push(`<li class="contacto-cartao"><span class="contacto-cartao__icone">${icones.telefone}</span><h2 class="contacto-cartao__nome">Telefone</h2><p class="contacto-cartao__valor"><a href="tel:+351${tel}">${esc(numeroLegivel(tel))}</a></p><p class="contacto-cartao__texto">${notaChamada(tel)}</p></li>`);
  cartoes.push(`<li class="contacto-cartao"><span class="contacto-cartao__icone">${icones.email}</span><h2 class="contacto-cartao__nome">Email</h2><p class="contacto-cartao__valor">${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ctx.marcador('o email da loja')}</p></li>`);

  const mapaUrl = ctx.site.local.mapa;
  const mapa = ctx.mapaLoja
    ? `<figure class="mapa-loja">
      ${ctx.mapaLoja}
      ${mapaUrl ? `<a class="mapa-loja__ligacao" href="${esc(mapaUrl)}" target="_blank" rel="noopener"><span class="mapa-loja__abrir">${icones.local}<span>Como chegar</span><span class="visualmente-escondido"> (abre o Google Maps)</span></span></a>` : ''}
      <figcaption class="mapa-loja__credito"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></figcaption>
    </figure>`
    : (mapaUrl ? `<p><a class="botao botao--cheio" href="${esc(mapaUrl)}" target="_blank" rel="noopener">Como chegar${icones.externo}</a></p>` : '');

  const redes = [];
  if (c.instagram) redes.push(`<li><a class="pilula" href="https://www.instagram.com/${esc(c.instagram)}/" target="_blank" rel="noopener">${icones.instagram}<span>@${esc(c.instagram)}</span></a></li>`);
  if (c.facebook) redes.push(`<li><a class="pilula" href="https://www.facebook.com/${esc(c.facebook)}/" target="_blank" rel="noopener">${icones.facebook}<span>Facebook</span></a></li>`);
  const g = ctx.site.google || {};
  if (g.ligacao) redes.push(`<li><a class="pilula" href="${esc(g.ligacao)}" target="_blank" rel="noopener">${icones.estrela}<span>${g.nota ? `${esc(String(g.nota).replace('.', ','))} no Google` : 'Opiniões no Google'}${g.opinioes ? ` · ${g.opinioes} opiniões` : ''}</span></a></li>`);

  const conteudo = `<div class="contentor contactos-pagina">
  ${cabecaDePagina(ctx, { titulo: 'Contactos' })}
  <ul class="contactos-cartoes">${cartoes.join('')}</ul>
  <section class="contactos-loja" aria-labelledby="loja-titulo">
    ${mapa}
    <div class="contactos-loja__dados">
      <h2 class="contactos-loja__titulo" id="loja-titulo">A loja</h2>
      ${moradaHtml(ctx)}
      ${e.nome ? `<p class="contactos-loja__vendedor">${esc(e.nome)}${e.tipo ? `, ${esc(e.tipo)}` : ''}${e.nif ? `\u00A0· NIF\u00A0${esc(e.nif)}` : ''}</p>` : ''}
      <h3 class="contactos-loja__rotulo">Horário</h3>
      <p class="estado-loja" data-estado-loja hidden></p>
      ${horarioHtml(ctx)}
    </div>
  </section>
  ${redes.length ? `<ul class="contactos-redes" aria-label="Redes sociais e opiniões">${redes.join('')}</ul>` : ''}
</div>`;
  return { caminho: '/contactos/', titulo: 'Contactos', descricao: `Fale com a ${ctx.site.marca}: WhatsApp, ${tel ? 'telefone, ' : ''}email, Instagram e Facebook. ${e.morada ? `${e.morada}, ` : ''}${ctx.site.local.localidade}, ${ctx.site.local.concelho}.`, jsonld: [m.ld, organizacao(ctx)], conteudo };
}

export function erro404(ctx) {
  const conteudo = `<div class="contentor erro">
  ${cabecaDePagina(ctx, { titulo: 'Esta página não existe', sub: 'Pode ter mudado de sítio, ou o endereço tem um erro. Experimente procurar lá em cima.' })}
  <p class="erro__loja">${botaoSeta(ctx.url('/loja/'), 'Ver toda a loja', { classe: 'botao botao--cheio' })} ${botaoSeta(ctx.url('/reparacoes/'), 'Reparações')} ${botaoSeta(ctx.url('/retoma/'), 'Retoma')}</p>
</div>`;
  return { caminho: '/404.html', titulo: 'Página não encontrada', descricao: 'Esta página não existe.', conteudo };
}

/* O fabricante de um artigo, quando o painel o diz por inteiro (nome, morada e email); senão null,
   e a ficha não o mostra (só o que existe: memória sites-so-o-essencial). */
export function fabricanteDoArtigo(p) {
  const f = p.fabricante;
  if (!f || typeof f !== 'object') return null;
  const ok = ['nome', 'morada', 'email'].every((k) => typeof f[k] === 'string' && f[k].trim());
  return ok ? { nome: f.nome.trim(), morada: f.morada.trim(), email: f.email.trim() } : null;
}
/* Os avisos de segurança de um artigo: um por linha do campo. */
export const avisosDoArtigo = (p) => String(typeof p.avisos === 'string' ? p.avisos : '').split(/\n+/).map((t) => t.trim()).filter(Boolean);

// usada pelo build para as páginas de texto com o quadro dos portes
export { inline };
