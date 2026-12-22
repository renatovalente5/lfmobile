/* O RESUMO PARA O PAINEL DA R-DIGITAL (r-digital-painel): quanto entrou em cada dia, e nada de quem comprou.
 * Só outro Worker da mesma conta lhe chega, por uma ligação de serviço com `entrypoint = "Resumo"`: da internet não se vê.
 * O que é igual em todas as lojas está no resumo-comum.js; aqui só o que é desta. */
import { chavesDe, deTeste, quandoFicou, totaisDasEncomendas } from './resumo-comum.js';
import { lerEncomenda } from './encomenda.js';

/* Paga no site (pago_em), marcada «paga» no painel, ou paga ao balcão quando se levanta. Nas duas últimas, se a
   encomenda for anulada, o dinheiro voltou por fora. */
export function reduzir(enc) {
  const pg = enc.pagamento ?? {};
  const em = pg.pago_em ?? quandoFicou(enc, 'paga') ?? quandoFicou(enc, 'levantada');
  const cents = pg.pago_em ? pg.pago_cents ?? enc.total_cents : enc.total_cents;
  const saidas = (pg.reembolsos ?? []).map((r) => ({ em: r.em, cents: r.cents }));
  if (em && !pg.pago_em && enc.estado === 'anulada') saidas.push({ em: quandoFicou(enc, 'anulada'), cents });
  return {
    criada: enc.criada_em, entradas: em ? [{ em, cents }] : [], saidas,
    por_tratar: ['paga', 'pronta'].includes(enc.estado), estranha: ['anulada', 'expirou', 'falhou'].includes(enc.estado),
  };
}

export const Resumo = {
  // Os três argumentos têm de cá estar, mesmo sem uso: é pelo número deles que o Worker sabe que há de dar o env.
  async totais(janela, env, ctx) {
    return totaisDasEncomendas(janela, {
      listar: () => chavesDe(env.ORDERS),
      ler: (id) => lerEncomenda(env, id),
      reduzir: (enc) => (deTeste(enc.encomenda, enc, env) ? null : reduzir(enc)),
    });
  },
};
