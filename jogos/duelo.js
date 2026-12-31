const { embaralha, traco } = require('../util'); const { SECRETAS } = require('../palavras');
function rodada(sala, api) {
  const d = sala.d; if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  Object.assign(d, { n: d.n + 1, etapa: 'desenhar', tema: d.temas.pop(), des: {}, prontos: [], duelos: null, votos: {} });
  api.evento(sala, { k: 'tela', d: [] }); api.relogio(sala, sala.opcoes.tempo * 1000, () => fecha(sala, api)); api.avisa(sala);
}
function fecha(sala, api) {
  const d = sala.d, ids = embaralha(api.jogam(sala).filter(j => d.des[j.id]?.length).map(j => j.id));
  d.nomes = Object.fromEntries(api.jogam(sala).map(j => [j.id, j.nome])); d.pids = Object.fromEntries(api.jogam(sala).map(j => [j.id, j.pid]));
  // cada desenho enfrenta o próximo da roda, mas com mais de 6 pessoas é um X1 por desenho, para não demorar
  d.duelos = ids.length < 2 ? [] : ids.length === 2 ? [ids] : ids.length > 6 ? ids.flatMap((a, i) => i % 2 ? [] : [[a, ids[i + 1] ?? ids[0]]]) : ids.map((a, i) => [a, ids[(i + 1) % ids.length]]);
  d.i = -1; proximo(sala, api);
}
function mostra(d) { const [a, b] = d.duelos[d.i]; return { k: 'duelo', a: d.des[a], b: d.des[b] }; }
function proximo(sala, api) {
  const d = sala.d; if (++d.i >= d.duelos.length) return rodada(sala, api);
  d.etapa = 'votar'; d.votos = {}; api.relogio(sala, 20e3, () => placar(sala, api)); api.avisa(sala); api.evento(sala, mostra(d));
}
function placar(sala, api) {
  const d = sala.d, c = [0, 0]; for (const v of Object.values(d.votos)) c[v]++; d.etapa = 'placar'; d.cont = c;
  d.duelos[d.i].forEach((id, k) => { const j = api.jogam(sala).find(j => j.id === id); if (j && c[k]) j.placar += c[k] * 2 + (c[k] > c[1 - k] ? 5 : 0); });
  api.relogio(sala, 5e3, () => proximo(sala, api)); api.avisa(sala);
}
function confere(sala, api) {
  const d = sala.d, on = api.jogam(sala).filter(j => j.ws);
  if (d.etapa === 'desenhar' && on.length && on.every(j => d.prontos.includes(j.id))) { fecha(sala, api); return true; }
  if (d.etapa === 'votar') { const q = on.filter(j => !d.duelos[d.i].includes(j.id)); if (q.length && q.every(j => j.id in d.votos)) { placar(sala, api); return true; } }
}
const meu = (d, j) => d.etapa === 'desenhar' && !d.prontos.includes(j.id);
module.exports = {
  ordem: 3, nome: 'X1 de desenhos', resumo: 'Mesmo tema, um contra um. A turma vota no melhor.', min: 3, cor: 'O',
  opcoes: [{ id: 'rodadas', nome: 'Rodadas', padrao: 2, valores: [[1, '1'], [2, '2'], [3, '3']] }, { id: 'tempo', nome: 'Tempo do desenho', padrao: 90, valores: [[60, '60 s'], [90, '90 s'], [150, '2 min 30']] }],
  comeca(sala, api) { sala.d = { n: 0, temas: embaralha([...SECRETAS]) }; rodada(sala, api); },
  chegou() {},
  autor: ({ d }, lado) => d?.etapa !== 'desenhar' ? d?.duelos?.[d.i]?.[lado] : null,
  conectou(sala, j, api) { const d = sala.d; api.eventoPara(j, d.etapa === 'desenhar' ? { k: 'tela', d: d.des[j.id] || [] } : mostra(d)); },
  desconectou(sala, j, api) { confere(sala, api); }, saiu(sala, j, api) { confere(sala, api); },
  visao({ d, opcoes }, j) {
    const v = { n: d.n, de: opcoes.rodadas, etapa: d.etapa, tema: d.tema, prontos: d.prontos, pronto: d.prontos.includes(j.id) }; if (d.etapa === 'desenhar') return v;
    const par = d.duelos[d.i], fim = d.etapa === 'placar';
    return { ...v, i: d.i + 1, total: d.duelos.length, participa: par.includes(j.id), oculto: par.map(id => j.bloq.has(d.pids[id])), meus: par.map(id => id === j.id), voto: d.votos[j.id] ?? null, nomes: fim ? par.map(id => d.nomes[id]) : null, cont: fim ? d.cont : null };
  },
  acoes: {
    traco({ d }, j, m) { if (meu(d, j)) traco(d.des[j.id] ||= [], m); },
    desfaz({ d }, j) { if (meu(d, j)) d.des[j.id]?.pop(); },
    limpa({ d }, j) { if (meu(d, j)) d.des[j.id] = []; },
    pronto(sala, j, m, api) { const d = sala.d; if (!meu(d, j)) return; if (!d.des[j.id]?.length) return api.recado(j, 'Desenhe alguma coisa primeiro.'); d.prontos.push(j.id); if (!confere(sala, api)) api.avisa(sala); },
    vota(sala, j, m, api) { const d = sala.d; if (d.etapa !== 'votar' || d.duelos[d.i].includes(j.id) || ![0, 1].includes(m.v)) return; d.votos[j.id] = m.v; if (!confere(sala, api)) api.avisa(sala); },
  },
};
