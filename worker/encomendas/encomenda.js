/* A ENCOMENDA: a forma (docs/ENCOMENDAS.md, §4), os ids, a chave, os estados e as vistas. A verdade de
 * cada uma está no objecto dela (objecto.js); o KV fica com a cópia para a lista.
 *
 * Chaves do namespace ORDERS (só este Worker escreve):
 *   order:<id>       a cópia da encomenda inteira, 400 dias (cada escrita renova o prazo)
 *   idem:<pedido>    a resposta do /checkout a uma tentativa, 1 dia (a tentativa repetida)
 *
 * Cada escrita conta para a quota do KV, que é da conta inteira (1 000 por dia no plano
 * gratuito): grava-se o menos possível, e nunca por pedidos que não dão em nada.
 */

import { pedirAoObjecto } from './objecto.js';

export const TTL_ENCOMENDA = 400 * 86400;
export const TTL_EVENTO = 30 * 86400;

/* Sem 0/O/1/I: os ids dizem-se ao telefone e escrevem-se à mão. */
export const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const RE_ID = /^LF-\d{8}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;
export const RE_CHAVE = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{20}$/;

/* 256 = 8 × 32: o resto por 32 não enviesa nenhuma letra. */
export function aleatorio(n) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => ALFABETO[x % ALFABETO.length]).join('');
}
/* LF-AAAAMMDD-XXXXXX: a data (de Lisboa) à frente faz os ids ordenarem por dia no list(). */
export const novoId = (hoje) => `LF-${String(hoje).replace(/-/g, '')}-${aleatorio(6)}`;
export const novaChave = () => aleatorio(20);

/* Comparação em tempo constante: a chave de uma encomenda não se adivinha letra a letra pelo
   tempo de resposta. */
export function iguais(a, b) {
  const x = String(a ?? ''), y = String(b ?? '');
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

export const primeiroNome = (nome) => String(nome || '').trim().split(/\s+/)[0] || '';
export const agoraISO = () => new Date().toISOString();

/* ---------------------------------------------------------------- estados */

export const ESTADOS = Object.freeze(['registada', 'pendente', 'paga', 'pronta', 'enviada', 'levantada', 'anulada', 'reembolsada', 'falhou', 'expirou']);

/* As transições que o painel pode pedir (§4, a coluna «quem»). As do pagamento no site são do Worker
   (pagamento.js: paga, expirou; e reembolsada, pela rota do reembolso). Os finais (levantada, anulada,
   reembolsada) não mudam mais. */
export const TRANSICOES_PAINEL = Object.freeze({
  registada: ['paga', 'pronta', 'anulada'],
  pendente: ['paga', 'anulada'],
  paga: ['pronta', 'enviada', 'levantada', 'anulada'],
  pronta: ['levantada', 'anulada'],
  enviada: ['anulada'],
  falhou: ['paga', 'anulada'],
  expirou: ['paga', 'anulada'],
  levantada: [],
  anulada: [],
  reembolsada: [],
});

const NOMES = { registada: 'registada', pendente: 'pendente', paga: 'paga', pronta: 'pronta', enviada: 'enviada', levantada: 'levantada', anulada: 'anulada', reembolsada: 'reembolsada', falhou: 'falhou', expirou: 'expirou' };

/* A razão de uma transição do painel não se poder fazer, ou null quando pode. */
export function razaoParaNao(enc, novo) {
  if (!ESTADOS.includes(novo)) return 'Esse estado não existe.';
  const levantamento = enc.entrega === 'levantamento';
  if (novo === 'pronta' && !levantamento) return 'Só uma encomenda para levantar na loja fica «pronta»; uma para enviar marca-se «enviada».';
  if (novo === 'levantada' && !levantamento) return 'Só uma encomenda para levantar na loja se marca «levantada».';
  if (novo === 'enviada' && levantamento) return 'Uma encomenda para levantar na loja não se marca «enviada»; marque-a «pronta».';
  if (enc.estado === novo) return `A encomenda já está «${NOMES[novo]}».`;
  // Só as transições que fazem sentido para ESTA entrega: a mensagem lista-as.
  const permitidas = (TRANSICOES_PAINEL[enc.estado] || []).filter((e) => (levantamento ? e !== 'enviada' : !['pronta', 'levantada'].includes(e)));
  if (!permitidas.includes(novo)) {
    return permitidas.length
      ? `De «${NOMES[enc.estado]}» só se passa a ${permitidas.map((e) => `«${NOMES[e]}»`).join(', ')}.`
      : `Uma encomenda «${NOMES[enc.estado]}» não muda mais de estado.`;
  }
  return null;
}

/* Muda o estado e acrescenta a linha ao histórico (`por`: site, ifthenpay, ou o email de quem
   marcou no painel; `nota` opcional). */
export function mudarEstado(enc, estado, { por, nota = '', em = agoraISO() } = {}) {
  enc.estado = estado;
  const linha = { em, estado, por: por || 'painel' };
  if (nota) linha.nota = nota;
  enc.historico = [...(enc.historico || []), linha];
  enc.actualizada_em = em;
  return enc;
}

/* ---------------------------------------------------------------- a encomenda */

/* A encomenda nova, com a forma do §4. `contas` vem de contas.js. */
export function criarEncomenda({ id, chave, modo, estado, zona, contas, cliente, termosPagina, em = agoraISO() }) {
  return {
    v: 1,
    encomenda: id,
    chave,
    modo,
    estado,
    entrega: zona.id,
    linhas: contas.linhas,
    artigos_cents: contas.artigos_cents,
    ...(contas.cupao ? { cupao: contas.cupao, desconto_cents: contas.desconto_cents || 0, ...(contas.cupao_portes ? { cupao_portes: true } : {}) } : {}),
    peso_kg: contas.peso_kg,
    portes_cents: contas.portes_cents,
    portes_por_confirmar: contas.portes_por_confirmar,
    total_cents: contas.total_cents,
    cliente,
    termos: { aceites_em: em, pagina: termosPagina },
    historico: [{ em, estado, por: 'site' }],
    criada_em: em,
    actualizada_em: em,
  };
}

/* ---------------------------------------------------------------- KV */

export const chaveKV = (id) => `order:${id}`;

/* A encomenda como está AGORA: a do objecto dela (objecto.js, Encomenda); uma de antes do objecto, do
   KV (até à primeira escrita, que a passa para o objecto). Traz `versao`, que a escrita seguinte leva. */
export async function lerEncomenda(env, id) {
  const { enc } = await pedirAoObjecto(env, 'ENCOMENDA', id, { op: 'ler' });
  if (enc) return enc;
  const bruto = await env.ORDERS.get(chaveKV(id));
  return bruto ? JSON.parse(bruto) : null;
}

/* Os metadados da chave: o que a lista do painel precisa SEM ler cada encomenda (uma leitura por
   encomenda esgotava os subpedidos de um pedido do Worker). Cabe em 1 024 bytes: corta-se o que
   for preciso e diz-se quantas linhas ficaram de fora. Cada linha leva o artigo (o slug, `produto`): é
   por ele que a lista do painel mostra a fotografia; um metadado antigo tem só [nome, qtd]. */
const corte = (s, n) => String(s || '').slice(0, n);
export function metadadosDe(enc) {
  const c = enc.cliente || {};
  const base = {
    estado: enc.estado,
    modo: enc.modo,
    entrega: enc.entrega,
    total_cents: enc.total_cents,
    criada_em: enc.criada_em,
    actualizada_em: enc.actualizada_em,
    nome: corte(c.nome, 60),
    telefone: corte(c.telefone, 20),
    email: corte(c.email, 80),
  };
  // Enquanto se espera um pagamento no site: a varredura (pagamento.js, varrer) escolhe por aqui as que
  // tem de perguntar à ifthenpay, sem abrir cada encomenda.
  const pg = enc.pagamento;
  if (pg && !pg.pago_em && pg.prazo) base.prazo = pg.prazo;
  // o limite do KV é em BYTES: um nome com acentos, noutra escrita ou com emojis ocupa mais do que os
  // caracteres que tem (a 1 018 bytes, uma encomenda ficava por gravar)
  const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
  const linhas = (enc.linhas || []).map((l) => [corte(l.nome, 50), l.qtd, corte(l.produto, 80)]);
  let m = { ...base, linhas };
  while (bytes(m) > 1000 && linhas.length > 1) {
    linhas.pop();
    m = { ...base, linhas, mais: (enc.linhas || []).length - linhas.length };
  }
  if (bytes(m) > 1000) m = { ...m, nome: corte(c.nome, 20), email: corte(c.email, 40) };
  return m;
}

/* Outra escrita passou entre a leitura e esta escrita: volta-se a ler e a fazer (alterarEncomenda). */
export class Conflito extends Error {
  constructor(id) { super(`a encomenda ${id} mudou entretanto`); this.name = 'Conflito'; }
}

/* Grava a encomenda SE ninguém a mudou desde que se leu (a `versao` que trouxe; uma nova vai com 0).
   O objecto copia-a para o KV. Lança Conflito quando outra escrita passou primeiro. */
export async function gravarEncomenda(env, enc, { em = agoraISO() } = {}) {
  enc.actualizada_em = em;
  const r = await pedirAoObjecto(env, 'ENCOMENDA', enc.encomenda, { op: 'gravar', enc, versao: Number(enc.versao) || 0 });
  if (r.conflito) throw new Conflito(enc.encomenda);
  enc.versao = r.enc.versao;
  return enc;
}

/* LER, MUDAR E GRAVAR SEM PERDER A ESCRITA DE OUTRO: `fn(enc)` muda a encomenda (a de agora) e devolve
   o que quiser; com `{ parar: true }` não se grava nada. Se outra escrita passou entretanto, lê-se
   outra vez e repete-se o `fn` (até 6 vezes). → { enc, ...o que o fn devolveu }; { enc: null } se a
   encomenda não existe. O `fn` pode repetir-se: não manda emails nem mexe em nada fora dela. */
export async function alterarEncomenda(env, id, fn, { em } = {}) {
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const enc = await lerEncomenda(env, id);
    if (!enc) return { enc: null };
    const r = (await fn(enc)) || {};
    if (r.parar) return { ...r, enc };
    try {
      await gravarEncomenda(env, enc, { em: em || agoraISO() });
      return { ...r, enc };
    } catch (e) {
      if (!(e instanceof Conflito)) throw e;
    }
  }
  throw new Error(`a encomenda ${id} não se gravou: escritas ao mesmo tempo de mais`);
}

/* Um id que ainda não existe (uma colisão em 2^30 por dia é improvável, mas uma leitura custa
   pouco e evita gravar por cima de uma encomenda de outra pessoa). */
export async function idLivre(env, hoje) {
  for (let i = 0; i < 5; i++) {
    const id = novoId(hoje);
    if (!(await lerEncomenda(env, id))) return id;
  }
  throw new Error('não se arranjou um id livre');
}

/* ---------------------------------------------------------------- vistas */

/* O que o site lê (§3): só o que a pessoa já sabe. Sem email, telefone, morada nem chave. */
export function vistaPublica(enc) {
  return {
    encomenda: enc.encomenda,
    estado: enc.estado,
    modo: enc.modo,
    entrega: enc.entrega,
    portes_por_confirmar: Boolean(enc.portes_por_confirmar),
    linhas: (enc.linhas || []).map((l) => ({ nome: l.nome, qtd: l.qtd, total_cents: l.total_cents, escolhas: l.escolhas || [] })),
    artigos_cents: enc.artigos_cents,
    ...(enc.cupao ? { cupao: enc.cupao, desconto_cents: enc.desconto_cents || 0 } : {}),
    portes_cents: enc.portes_cents,
    total_cents: enc.total_cents,
    cliente: { nome: primeiroNome((enc.cliente || {}).nome) },
  };
}

/* O resumo da lista do painel (§5), feito dos metadados da chave. */
export function resumoDeMetadados(nome, m) {
  const id = nome.replace(/^order:/, '');
  if (!m) return { encomenda: id };
  const r = {
    encomenda: id,
    estado: m.estado,
    modo: m.modo,
    entrega: m.entrega,
    total_cents: m.total_cents,
    cliente: { nome: m.nome || '', telefone: m.telefone || '' },
    criada_em: m.criada_em,
    actualizada_em: m.actualizada_em,
    linhas: (m.linhas || []).map(([nome, qtd, produto]) => ({ nome, qtd, ...(produto ? { produto } : {}) })),
  };
  if (m.mais) r.linhas_a_mais = m.mais;
  return r;
}
