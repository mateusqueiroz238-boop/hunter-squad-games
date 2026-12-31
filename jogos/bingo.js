const { embaralha, faixa } = require('../util');
// Cartela linha a linha; B=1-15, I=16-30, N=31-45, G=46-60, O=61-75; 0 = centro livre
function cartela() { const cols = faixa(0, 5).map(c => embaralha(faixa(c * 15 + 1, 15)).slice(0, 5)); return faixa(0, 25).map(i => i === 12 ? 0 : cols[i % 5][Math.floor(i / 5)]); }
const LINHAS = [...faixa(0, 5).flatMap(i => [faixa(i * 5, 5), faixa(0, 5).map(l => l * 5 + i)]), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
const vence = (sala, p) => (sala.opcoes.modo === 'cheia' ? [faixa(0, 25)] : LINHAS).find(l => l.every(i => !p.cart[i] || p.marc.has(p.cart[i])));
// Quantos números faltavam para o bingo: decide o 2º e o 3º lugar
const faltam = (sala, p) => Math.min(...(sala.opcoes.modo === 'cheia' ? [faixa(0, 25)] : LINHAS).map(l => l.filter(i => p.cart[i] && !p.marc.has(p.cart[i])).length));
function ganha(sala, j, casas, api) {
  const p = sala.d.p[j.id];
  for (const o of api.jogam(sala)) o.placar = o === j ? 30 : 25 - Math.min(24, faltam(sala, sala.d.p[o.id]));
  api.fim(sala, { vencedores: [j.id], cartela: p.cart, casas, bolas: sala.d.saiu.length });
}
const senta = (sala, j) => { sala.d.p[j.id] = { cart: cartela(), marc: new Set(), trava: 0, visto: 0 }; };
const agenda = (sala, api) => api.relogio(sala, sala.d.globo.length ? sala.opcoes.ritmo * 1000 : 30e3, () => sorteia(sala, api), false);
function sorteia(sala, api) {
  const d = sala.d;
  if (!d.globo.length) return api.fim(sala);
  d.saiu.push(d.globo.pop());
  agenda(sala, api); api.avisa(sala);
}
// Não existe marcação automática: quem não marcar, passa batido.
module.exports = {
  ordem: 6, nome: 'Bingo', resumo: 'Marque a cartela e grite bingo antes de todo mundo.', min: 1, cor: 'I',
  opcoes: [{ id: 'modo', nome: 'Ganha quem fizer', padrao: 'linha', valores: [['linha', 'Uma linha'], ['cheia', 'Cartela cheia']] }, { id: 'ritmo', nome: 'Sorteio', padrao: 6, valores: [[9, 'Calmo'], [6, 'Normal'], [4, 'Rápido']] }],
  comeca(sala, api) { sala.d = { espera: true, globo: embaralha(faixa(1, 75)), saiu: [], p: {} }; for (const j of api.jogam(sala)) senta(sala, j); },
  // enquanto o dono não libera o globo, quem entrar na sala ainda recebe cartela; depois, só na próxima
  aberto: sala => sala.d.espera,
  chegou(sala, j) { senta(sala, j); },
  saiu({ d }, j) { delete d.p[j.id]; },
  desconectou({ d }, j) { if (d.p[j.id]) d.p[j.id].visto = d.saiu.length; },
  conectou({ d }, j, api, voltou) { const p = d.p[j.id]; if (voltou && p && d.saiu.length > p.visto) api.eventoPara(j, { k: 'perdidos', n: d.saiu.slice(p.visto) }); },
  visao({ d }, j) { const p = d.p[j.id]; return { espera: !!d.espera, saiu: d.saiu, cart: p?.cart ?? null, marc: p ? [...p.marc] : [] }; },
  acoes: {
    iniciar(sala, j, m, api) { if (sala.dono !== j.id || !sala.d.espera) return; sala.d.espera = false; agenda(sala, api); api.avisa(sala); },
    marca(sala, j, m, api) { const p = sala.d.p[j.id]; if (!m.n || !p.cart.includes(m.n)) return; if (!sala.d.saiu.includes(m.n)) return api.recado(j, `O ${m.n} ainda não saiu.`); p.marc.add(m.n); api.avisaUm(sala, j); },
    bingo(sala, j, m, api) {
      const p = sala.d.p[j.id]; if (sala.d.espera || Date.now() < p.trava) return; const c = vence(sala, p); if (c) return ganha(sala, j, c, api);
      p.trava = Date.now() + 3000; api.recado(j, sala.opcoes.modo === 'cheia' ? 'Ainda não! Falta marcar a cartela toda.' : 'Ainda não! Você precisa de 5 marcados em linha.');
    },
  },
};
