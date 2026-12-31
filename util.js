const crypto = require('crypto');
const embaralha = a => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const faixa = (ini, n) => Array.from({ length: n }, (_, i) => ini + i);
const semAcento = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const soLetras = t => semAcento(t).replace(/[^A-Z0-9]/g, '');
// Guarda os traços de um desenho, com limites para ninguém lotar o servidor
function traco(desenho, m) {
  if (!Array.isArray(m.p) || !m.p.length || m.p.length > 400 || m.p.length % 2 || !m.p.every(n => Number.isInteger(n) && n >= -50 && n <= 1050)) return null;
  const pontos = desenho.reduce((s, t) => s + t.p.length, 0);
  if (pontos + m.p.length > 30000) return null;
  const novo = !!m.novo || !desenho.length;
  if (novo) { if (desenho.length >= 1500) return null; desenho.push({ c: Math.min(9, Math.max(0, m.c | 0)), e: Math.min(60, Math.max(2, m.e | 0)), p: [...m.p] }); }
  else desenho.at(-1).p.push(...m.p);
  const t = desenho.at(-1);
  return { novo, c: t.c, e: t.e, p: m.p };
}
module.exports = { embaralha, faixa, semAcento, soLetras, traco };
// Pontos da rodada pela colocação. notas: { idDoJogador: quanto sobrou na mão }; menos é melhor
module.exports.colocacao = (jogadores, notas) => {
  const tabela = [10, 7, 5, 3, 2, 1];
  return jogadores.map(j => { const pos = jogadores.filter(o => notas[o.id] < notas[j.id]).length; const pts = tabela[pos] || 0; j.placar += pts; return { nome: j.nome, id: j.id, sobra: notas[j.id], pts }; }).sort((a, b) => a.sobra - b.sobra);
};
