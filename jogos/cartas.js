const { embaralha, faixa, colocacao } = require('../util');
// Carta: { c: naipe 0-3 (ou -1 no coringa), v: '0'-'9', 'pula', 'volta', '+2', 'cor', '+4' }
const TURNO = 25e3, FORA = 6e3;
const baralho = n => faixa(0, n).flatMap(() => [...faixa(0, 4).flatMap(c => ['0', ...'123456789', ...'123456789', 'pula', 'pula', 'volta', 'volta', '+2', '+2'].map(v => ({ c, v }))), ...faixa(0, 4).flatMap(() => [{ c: -1, v: 'cor' }, { c: -1, v: '+4' }])]);
const quem = (sala, id, api) => api.jogam(sala).find(j => j.id === id);
const fala = (d, t) => { d.diz.push(t); if (d.diz.length > 4) d.diz.shift(); };
const serve = (d, k) => { const t = d.topo; if (d.pena) return d.junta && (k.v === '+4' || (k.v === '+2' && t.v === '+2')); return k.c === -1 || k.c === d.naipe || k.v === t.v; };
function puxa(d, id, n) { let q = 0; for (; q < n; q++) { if (!d.monte.length) { d.monte = embaralha(d.lixo.map(k => ['cor', '+4'].includes(k.v) ? { ...k, c: -1 } : k)); d.lixo = []; } if (!d.monte.length) break; d.maos[id].push(d.monte.pop()); } if (q && d.maos[id].length > 1) delete d.gritou[id]; return q; }
function rodada(sala, api) {
  const d = sala.d; if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  const js = embaralha(api.jogam(sala)); Object.assign(d, { n: d.n + 1, etapa: 'jogar', junta: sala.opcoes.junta, ordem: js.map(j => j.id), maos: {}, lixo: [], diz: [], res: null, vez: 0, sentido: 1, pena: 0, comprou: false, gritou: {}, alvo: null });
  d.monte = embaralha(baralho(js.length > 7 ? 2 : 1)); for (const j of js) d.maos[j.id] = d.monte.splice(0, 7);
  const i = d.monte.findIndex(k => /^\d$/.test(k.v)); d.topo = d.monte.splice(i, 1)[0]; d.naipe = d.topo.c; turno(sala, api);
}
const anda = (d, n = 1) => { d.vez = (d.vez + d.sentido * n + d.ordem.length * n) % d.ordem.length; d.comprou = false; };
function turno(sala, api) { const j = quem(sala, sala.d.ordem[sala.d.vez], api); api.relogio(sala, j?.ws ? TURNO : FORA, () => sozinho(sala, api)); api.avisa(sala); }
function sozinho(sala, api) { const d = sala.d, id = d.ordem[d.vez], n = d.pena || (d.comprou ? 0 : 1); if (n) { puxa(d, id, n); d.pena = 0; } d.alvo = null; fala(d, `Acabou o tempo de ${quem(sala, id, api)?.nome}`); anda(d); turno(sala, api); }
function acaba(sala, nome, api) {
  const d = sala.d; d.etapa = 'mostrar'; const js = api.jogam(sala).filter(j => d.maos[j.id]); d.res = { motivo: `${nome} ficou sem cartas!`, lista: colocacao(js, Object.fromEntries(js.map(j => [j.id, d.maos[j.id].length]))) };
  api.relogio(sala, 9e3, () => rodada(sala, api)); api.avisa(sala);
}
const naVez = (d, j) => d.etapa === 'jogar' && d.ordem[d.vez] === j.id;
module.exports = {
  ordem: 8, nome: 'Última Carta', resumo: 'Combine cor ou número e fique sem cartas. Não esqueça de avisar!', min: 2, cor: 'O',
  opcoes: [{ id: 'rodadas', nome: 'Rodadas', padrao: 3, valores: [[1, '1'], [3, '3'], [5, '5']] }, { id: 'junta', nome: 'Acumular +2 e +4', padrao: true, valores: [[true, 'Pode'], [false, 'Não pode']] }],
  comeca(sala, api) { sala.d = { n: 0 }; rodada(sala, api); },
  saiu(sala, j, api) {
    const d = sala.d, i = d.ordem.indexOf(j.id); if (i < 0) return; const era = i === d.vez; d.ordem.splice(i, 1); if (d.etapa !== 'jogar') return;
    d.monte.unshift(...d.maos[j.id]); delete d.maos[j.id]; if (d.alvo === j.id) d.alvo = null;
    if (i < d.vez) d.vez--; else if (era) { d.comprou = false; d.vez = (d.sentido === 1 ? i : i - 1 + d.ordem.length) % d.ordem.length; turno(sala, api); }
  },
  visao({ d, opcoes }, j) {
    const minha = naVez(d, j), mao = d.maos[j.id] || [];
    return { n: d.n, de: opcoes.rodadas, etapa: d.etapa, topo: d.topo, naipe: d.naipe, sentido: d.sentido, pena: d.pena, vez: d.ordem[d.vez], minha, comprou: minha && d.comprou, diz: d.diz, res: d.res,
      mao: mao.map(k => ({ ...k, ok: minha && serve(d, k) })), gritou: !!d.gritou[j.id], grita: !d.gritou[j.id] && (mao.length === 1 || (mao.length === 2 && minha)), pega: d.alvo && d.alvo !== j.id && !d.gritou[d.alvo] ? d.alvo : null,
      ordem: d.ordem.map(id => ({ id, n: d.maos[id]?.length ?? 0, avisou: !!d.gritou[id] })) };
  },
  acoes: {
    carta(sala, j, m, api) {
      const d = sala.d, mao = d.maos[j.id], k = mao?.[m.i]; if (!naVez(d, j) || !k) return; if (!serve(d, k)) return api.recado(j, d.pena ? 'Agora só vale +2 ou +4, ou comprar.' : 'Essa carta não combina.');
      if (k.c === -1 && ![0, 1, 2, 3].includes(m.naipe)) return;
      mao.splice(m.i, 1); d.lixo.push(d.topo); d.naipe = k.c === -1 ? m.naipe : k.c; d.topo = k; d.alvo = null; fala(d, `${j.nome} jogou`);
      if (!mao.length) return acaba(sala, j.nome, api);
      if (mao.length === 1) d.alvo = j.id; // sem avisar, os outros podem pegar até a próxima jogada
      let passo = 1; if (k.v === 'pula') passo = 2; if (k.v === 'volta') { d.sentido *= -1; if (d.ordem.length === 2) passo = 2; } if (k.v[0] === '+') d.pena += +k.v[1];
      anda(d, passo); if (d.pena && !d.junta) { const id = d.ordem[d.vez]; puxa(d, id, d.pena); fala(d, `${quem(sala, id, api)?.nome} comprou ${d.pena}`); d.pena = 0; anda(d); }
      turno(sala, api);
    },
    compra(sala, j, m, api) {
      const d = sala.d; if (!naVez(d, j) || d.comprou) return; d.alvo = null; const q = puxa(d, j.id, d.pena || 1); fala(d, `${j.nome} comprou ${q}`);
      if (d.pena || !d.maos[j.id].some(k => serve(d, k))) { d.pena = 0; anda(d); } else d.comprou = true; turno(sala, api);
    },
    passa(sala, j, m, api) { const d = sala.d; if (naVez(d, j) && d.comprou) { anda(d); turno(sala, api); } },
    grita(sala, j, m, api) { const d = sala.d, n = d.maos[j.id]?.length; if (d.etapa !== 'jogar' || !(n === 1 || (n === 2 && naVez(d, j)))) return; d.gritou[j.id] = true; fala(d, `${j.nome}: última carta!`); api.avisa(sala); },
    pega(sala, j, m, api) { const d = sala.d, id = d.alvo; if (d.etapa !== 'jogar' || !id || id === j.id || d.gritou[id]) return; d.alvo = null; puxa(d, id, 2); fala(d, `${j.nome} pegou ${quem(sala, id, api)?.nome} sem avisar: +2`); api.avisa(sala); },
  },
};
