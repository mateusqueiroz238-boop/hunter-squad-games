const { embaralha, soLetras } = require('../util'); const { TEMAS } = require('../palavras'); const { randomInt } = require('crypto');
const T = 10, DIR = { facil: [[1, 0], [0, 1]], medio: [[1, 0], [0, 1], [1, 1], [1, -1]], dificil: [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] };
function monta(tema, nivel) {
  for (;;) {
    const g = Array(T * T).fill(''), pal = [];
    for (const p of embaralha([...TEMAS[tema]])) {
      const s = soLetras(p); if (pal.length === 8) break;
      if (s.length < 3 || s.length > 9 || pal.some(q => q.s.includes(s) || s.includes(q.s))) continue;
      for (let k = 0; k < 80; k++) {
        const [dx, dy] = DIR[nivel][randomInt(DIR[nivel].length)], x = randomInt(T), y = randomInt(T), n = s.length - 1;
        if (x + dx * n < 0 || x + dx * n >= T || y + dy * n < 0 || y + dy * n >= T) continue;
        const casas = [...s].map((_, i) => (y + dy * i) * T + x + dx * i);
        if (casas.every((c, i) => !g[c] || g[c] === s[i])) { casas.forEach((c, i) => g[c] = s[i]); pal.push({ p, s, por: null, casas: null }); break; }
      }
    }
    if (pal.length === 8) return { g: g.map(c => c || 'ABCDEFGHIJLMNOPRSTUV'[randomInt(20)]).join(''), pal };
  }
}
function rodada(sala, api) {
  const d = sala.d; if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  const tema = d.temas[d.n % d.temas.length]; Object.assign(d, { n: d.n + 1, etapa: 'jogar', tema }, monta(tema, sala.opcoes.nivel));
  api.relogio(sala, 180e3, () => pausa(sala, api)); api.avisa(sala);
}
function pausa(sala, api) { sala.d.etapa = 'mostrar'; api.relogio(sala, 6e3, () => rodada(sala, api)); api.avisa(sala); }
const NOMES = { animais: 'Animais', comidas: 'Comidas', lugares: 'Lugares', objetos: 'Objetos', profissoes: 'Profissões' };
module.exports = {
  ordem: 5, nome: 'Caça-palavras', resumo: 'O mesmo quadro para todos. Quem acha primeiro, leva.', min: 1, cor: 'G',
  opcoes: [{ id: 'rodadas', nome: 'Quadros', padrao: 3, valores: [[1, '1'], [3, '3'], [5, '5']] }, { id: 'nivel', nome: 'Dificuldade', padrao: 'medio', valores: [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']] }],
  comeca(sala, api) { sala.d = { n: 0, temas: embaralha(Object.keys(TEMAS)) }; rodada(sala, api); },
  chegou() {},
  visao({ d, opcoes }) { return { n: d.n, de: opcoes.rodadas, etapa: d.etapa, tema: NOMES[d.tema], t: T, g: d.g, pal: d.pal.map(({ p, por, casas }) => ({ p, por, casas })) }; },
  acoes: { acha(sala, j, m, api) {
    const d = sala.d, { de: a, ate: b } = m; if (d.etapa !== 'jogar' || ![a, b].every(n => Number.isInteger(n) && n >= 0 && n < T * T)) return;
    const X = b % T - a % T, Y = Math.floor(b / T) - Math.floor(a / T), n = Math.max(Math.abs(X), Math.abs(Y)); if (!n || (X && Y && Math.abs(X) !== Math.abs(Y))) return;
    const casas = Array.from({ length: n + 1 }, (_, i) => a + (Math.sign(Y) * T + Math.sign(X)) * i), s = casas.map(c => d.g[c]).join(''), r = [...s].reverse().join('');
    const p = d.pal.find(p => p.s === s || p.s === r); if (!p) return;
    if (p.por) return p.por === j.id ? null : api.recado(j, 'Essa já foi achada.');
    p.por = j.id; p.casas = casas; j.placar += 5; if (d.pal.every(p => p.por)) pausa(sala, api); else api.avisa(sala);
  } },
};
