const { embaralha, colocacao } = require('../util');
const TURNO = 25e3, FORA = 6e3;
const soma = m => m.reduce((s, [a, b]) => s + a + b, 0);
const pontas = d => d.mesa.length ? [d.mesa[0][0], d.mesa.at(-1)[1]] : null;
const lados = (d, [a, b]) => { const [e, r] = pontas(d); return [(a === e || b === e) && 0, (a === r || b === r) && 1].filter(x => x !== false); };
const podeJogar = (d, id) => d.maos[id].some(p => lados(d, p).length);
const quem = (sala, id, api) => api.jogam(sala).find(j => j.id === id);
function rodada(sala, api) {
  const d = sala.d; if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  const js = embaralha(api.jogam(sala)), n = js.length;
  // mais gente, peças maiores: até 4 vai ao duplo 6, até 7 ao duplo 9, até 15 ao duplo 12
  const max = n <= 4 ? 6 : n <= 7 ? 9 : 12, cada = n <= 13 ? 7 : 6, pecas = [];
  for (let a = 0; a <= max; a++) for (let b = a; b <= max; b++) pecas.push([a, b]);
  embaralha(pecas); Object.assign(d, { n: d.n + 1, etapa: 'jogar', max, ordem: js.map(j => j.id), maos: {}, mesa: [], diz: [], res: null });
  for (const j of js) d.maos[j.id] = pecas.splice(0, cada); d.monte = pecas;
  // sai quem tem a maior bucha; se ninguém tiver, a maior peça
  let m = [-1]; for (const id of d.ordem) for (const p of d.maos[id]) { const v = (p[0] === p[1] ? 100 : 0) + p[0] + p[1]; if (v > m[0]) m = [v, id, p]; }
  d.vez = d.ordem.indexOf(m[1]); poe(sala, m[1], m[2], 1, api);
}
const fala = (d, t) => { d.diz.push(t); if (d.diz.length > 4) d.diz.shift(); };
function poe(sala, id, p, lado, api) {
  const d = sala.d, mao = d.maos[id], [a, b] = p; mao.splice(mao.indexOf(p), 1);
  if (!d.mesa.length) d.mesa.push(p); else if (lado) d.mesa.push(a === pontas(d)[1] ? [a, b] : [b, a]); else d.mesa.unshift(b === pontas(d)[0] ? [a, b] : [b, a]);
  fala(d, `${quem(sala, id, api)?.nome} jogou ${a}|${b}`); if (!mao.length) return acaba(sala, `${quem(sala, id, api)?.nome} bateu!`, api);
  passa(sala, api);
}
function passa(sala, api) {
  const d = sala.d; for (let i = 0; i < d.ordem.length; i++) { d.vez = (d.vez + 1) % d.ordem.length; const id = d.ordem[d.vez];
    if (podeJogar(d, id) || d.monte.length) return turno(sala, api); fala(d, `${quem(sala, id, api)?.nome} passou`); }
  acaba(sala, 'O jogo fechou! Ganha quem tem menos pontos na mão.', api);
}
function turno(sala, api) { const j = quem(sala, sala.d.ordem[sala.d.vez], api); api.relogio(sala, j?.ws ? TURNO : FORA, () => sozinho(sala, api)); api.avisa(sala); }
function compra(sala, id, api) { // compra até ter o que jogar
  const d = sala.d; let n = 0; while (!podeJogar(d, id) && d.monte.length) { d.maos[id].push(d.monte.pop()); n++; }
  if (n) fala(d, `${quem(sala, id, api)?.nome} comprou ${n}`); return podeJogar(d, id);
}
function sozinho(sala, api) { // o tempo acabou: joga uma peça qualquer para a mesa não travar
  const d = sala.d, id = d.ordem[d.vez]; if (!compra(sala, id, api)) return passa(sala, api);
  const p = embaralha(d.maos[id].filter(p => lados(d, p).length))[0]; poe(sala, id, p, lados(d, p)[0], api);
}
function acaba(sala, motivo, api) {
  const d = sala.d; d.etapa = 'mostrar'; const js = api.jogam(sala).filter(j => d.maos[j.id]);
  d.res = { motivo, lista: colocacao(js, Object.fromEntries(js.map(j => [j.id, d.maos[j.id].length ? soma(d.maos[j.id]) + .5 : 0]))).map(x => ({ ...x, sobra: Math.floor(x.sobra) })) };
  api.relogio(sala, 9e3, () => rodada(sala, api)); api.avisa(sala);
}
module.exports = {
  ordem: 7, nome: 'Dominó', resumo: 'Encaixe as peças e bata primeiro. Até 15 na mesa.', min: 2, cor: 'B',
  opcoes: [{ id: 'rodadas', nome: 'Rodadas', padrao: 3, valores: [[1, '1'], [3, '3'], [5, '5']] }],
  comeca(sala, api) { sala.d = { n: 0 }; rodada(sala, api); },
  saiu(sala, j, api) {
    const d = sala.d, i = d.ordem.indexOf(j.id); if (i < 0) return; if (d.etapa !== 'jogar') { d.ordem.splice(i, 1); return; }
    d.monte.push(...d.maos[j.id]); embaralha(d.monte); delete d.maos[j.id]; const era = i === d.vez; d.ordem.splice(i, 1);
    if (i <= d.vez) d.vez = (d.vez - 1 + d.ordem.length) % d.ordem.length; if (era) passa(sala, api);
  },
  visao({ d, opcoes }, j) {
    const minha = d.ordem[d.vez] === j.id && d.etapa === 'jogar', mao = d.maos[j.id] || [];
    return { n: d.n, de: opcoes.rodadas, etapa: d.etapa, mesa: d.mesa, pontas: pontas(d), monte: d.monte.length, diz: d.diz, res: d.res, vez: d.ordem[d.vez], minha,
      mao: mao.map(p => ({ p, l: minha ? lados(d, p) : [] })), compra: minha && !podeJogar(d, j.id), ordem: d.ordem.map(id => ({ id, n: d.maos[id]?.length ?? 0 })) };
  },
  acoes: {
    peca(sala, j, m, api) { const d = sala.d, p = d.maos[j.id]?.[m.i]; if (d.etapa !== 'jogar' || d.ordem[d.vez] !== j.id || !p) return; const l = lados(d, p); if (!l.length) return api.recado(j, 'Essa peça não encaixa.'); poe(sala, j.id, p, l.includes(m.lado) ? m.lado : l[0], api); },
    compra(sala, j, m, api) { const d = sala.d; if (d.etapa !== 'jogar' || d.ordem[d.vez] !== j.id || podeJogar(d, j.id)) return; if (compra(sala, j.id, api)) turno(sala, api); else passa(sala, api); },
  },
};
