/* O resumo para o painel da R-Digital: totais por dia, tirados de encomendas a sério, e nada de quem comprou. */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { Resumo } from '../index.js';
import { alterarEncomenda, lerEncomenda, mudarEstado } from '../encomenda.js';
import { aplicarPagamento } from '../pagamento.js';
import { catalogoBase, envFalso, online, redeFalsa, registar } from './ajuda.mjs';

const JULHO = { desde: '2026-07-01', ate: '2026-07-31' };
const as = (dia, h = '10:00') => `2026-07-${dia}T${h}:00.000Z`;
let rede;
afterEach(() => { if (rede) rede.repor(); rede = null; });

test('o resumo conta o que a ifthenpay recebeu e o que se devolveu, cada valor no seu dia de Lisboa', async () => {
  const x = await online(); rede = x.rede;
  const { total_cents: total, cliente } = await x.ler();
  await alterarEncomenda(x.env, x.numero, (e) => { aplicarPagamento(e, { cents: total, metodo: 'MBWAY', recebido_cents: total, n: 1 }, as('10', '23:30')); return {}; }, { em: as('10', '23:30') });
  await alterarEncomenda(x.env, x.numero, (e) => { e.pagamento.reembolsos = [{ em: as('20'), cents: 300, como: 'à mão', por: 'painel' }]; return {}; }, { em: as('20') });

  const r = await Resumo.totais(JULHO, x.env, {});
  assert.deepEqual(r.dias, [
    { dia: '2026-07-11', vendas: 1, vendido_cents: total, devolvido_cents: 0, taxas_cents: null },
    { dia: '2026-07-20', vendas: 0, vendido_cents: 0, devolvido_cents: 300, taxas_cents: 0 },
  ]);
  assert.deepEqual(r.por_tratar, [{ dia: '2026-07-11', n: 1, cents: total - 300 }]);
  const texto = JSON.stringify(r);
  for (const y of [x.numero, cliente.nome, cliente.email, cliente.telefone]) assert.ok(y && !texto.includes(y), 'o resumo diz quem comprou');

  x.env.ENCOMENDAS_DE_TESTE = x.numero;
  assert.deepEqual((await Resumo.totais(JULHO, x.env, {})).dias, [], 'uma encomenda de teste não é uma venda');
  assert.equal(Resumo.totais.length, 3, 'sem os três argumentos o Worker não dá o env');
});

test('o resumo conta as que se pagam ao balcão: ao marcar «paga», ou ao levantar; e desconta as anuladas', async () => {
  rede = redeFalsa({ catalogo: catalogoBase() });
  const env = envFalso();
  const nova = async (...passos) => {
    const { encomenda: id } = await registar(worker, env);
    for (const [estado, em] of passos) await alterarEncomenda(env, id, (e) => { mudarEstado(e, estado, { por: 'painel', em }); return {}; }, { em });
    return (await lerEncomenda(env, id)).total_cents;
  };
  const total = await nova(['pronta', as('05')], ['levantada', as('07')]);
  assert.deepEqual((await Resumo.totais(JULHO, env, {})).dias.map((d) => [d.dia, d.vendas, d.vendido_cents]), [['2026-07-07', 1, total]]);
  assert.deepEqual((await Resumo.totais(JULHO, env, {})).por_tratar, []);
  await nova(['paga', as('08')], ['anulada', as('09')]);
  const r = await Resumo.totais(JULHO, env, {});
  assert.deepEqual(r.dias.at(-1), { dia: '2026-07-09', vendas: 0, vendido_cents: 0, devolvido_cents: total, taxas_cents: 0 });
  assert.equal(r.estranhas, 0);
});
