const { embaralha, soLetras, traco } = require('../util'); const { DESENHO } = require('../palavras');
const acha = (sala, id, api) => api.jogam(sala).find(j => j.id === id);
function vez(sala, api) {
  const d = sala.d; let a;
  while (d.fila.length && !(a = acha(sala, d.fila.shift(), api))?.ws) a = null; // pula quem está fora
  if (!a) return api.fim(sala);
  if (d.baralho.length < 3) d.baralho = embaralha([...DESENHO]);
  Object.assign(d, { etapa: 'escolher', artista: a.id, nomeArtista: a.nome, escolhas: d.baralho.splice(-3), palavra: null, tracos: [], acertos: [], dicas: [] });
  api.evento(sala, { k: 'tela', d: [] });
  api.relogio(sala, 15e3, () => desenhar(sala, d.escolhas[0], api)); api.avisa(sala);
}
function desenhar(sala, p, api) {
  const d = sala.d; d.etapa = 'desenhar'; d.palavra = p; const t = sala.opcoes.tempo * 1000;
  api.relogio(sala, t / 2, () => { // na metade do tempo, mostra uma letra
    const i = embaralha([...p].map((c, i) => /[\p{L}]/u.test(c) ? i : -1).filter(i => i >= 0))[0]; d.dicas.push(i);
    api.relogio(sala, t / 2, () => mostrar(sala, api)); api.avisa(sala);
  }, t); api.avisa(sala);
}
function mostrar(sala, api) { sala.d.etapa = 'mostrar'; api.relogio(sala, 6e3, () => vez(sala, api)); api.avisa(sala); }
function confere(sala, api) { // todos que estão online acertaram?
  const d = sala.d; if (d.etapa !== 'desenhar') return false;
  const q = api.jogam(sala).filter(j => j.ws && j.id !== d.artista);
  if (q.length && d.acertos.length && q.every(j => d.acertos.includes(j.id))) { mostrar(sala, api); return true; }
}
const chat = (d, m) => { d.chat.push(m); if (d.chat.length > 30) d.chat.shift(); };
function quase(a, b) { // uma letra de diferença
  if (Math.abs(a.length - b.length) > 1 || b.length < 4) return false; let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length >= b.length) i++; if (b.length >= a.length) j++; }
  return e + (a.length - i) + (b.length - j) <= 1;
}
module.exports = {
  ordem: 2, nome: 'Desenha e adivinha', resumo: 'Um desenha, os outros tentam acertar a palavra.', min: 2, cor: 'I',
  opcoes: [{ id: 'voltas', nome: 'Cada um desenha', padrao: 2, valores: [[1, '1 vez'], [2, '2 vezes'], [3, '3 vezes']] }, { id: 'tempo', nome: 'Tempo do desenho', padrao: 80, valores: [[60, '60 s'], [80, '80 s'], [120, '2 min']] }],
  comeca(sala, api) { const ids = embaralha(api.jogam(sala).map(j => j.id)); sala.d = { fila: Array(sala.opcoes.voltas).fill(ids).flat(), baralho: [], chat: [] }; vez(sala, api); },
  chegou(sala, j) { sala.d.fila.push(j.id); },
  conectou(sala, j, api) { api.eventoPara(j, { k: 'tela', d: sala.d.tracos }); },
  desconectou(sala, j, api) { confere(sala, api); },
  saiu(sala, j, api) { if (j.id === sala.d.artista && sala.d.etapa !== 'mostrar') vez(sala, api); else confere(sala, api); },
  visao({ d }, j) {
    const sabe = j.id === d.artista || d.etapa === 'mostrar' || d.acertos.includes(j.id);
    return { etapa: d.etapa, artista: d.artista, nomeArtista: d.nomeArtista, escolhas: j.id === d.artista && d.etapa === 'escolher' ? d.escolhas : null, faltam: d.fila.length,
      palavra: d.palavra && (sabe ? d.palavra : [...d.palavra].map((c, i) => d.dicas.includes(i) || !/\p{L}/u.test(c) ? c : '_').join('')), sabe, acertos: d.acertos, chat: d.chat };
  },
  acoes: {
    escolhe(sala, j, m, api) { const d = sala.d; if (d.etapa === 'escolher' && j.id === d.artista && d.escolhas[m.i]) desenhar(sala, d.escolhas[m.i], api); },
    traco(sala, j, m, api) { const d = sala.d; if (d.etapa !== 'desenhar' || j.id !== d.artista) return; const t = traco(d.tracos, m); if (t) api.evento(sala, { k: 'traco', ...t }, j); },
    desfaz(sala, j, m, api) { const d = sala.d; if (d.etapa === 'desenhar' && j.id === d.artista) { d.tracos.pop(); api.evento(sala, { k: 'desfaz' }, j); } },
    limpa(sala, j, m, api) { const d = sala.d; if (d.etapa === 'desenhar' && j.id === d.artista) { d.tracos = []; api.evento(sala, { k: 'tela', d: [] }, j); } },
    palpite(sala, j, m, api) {
      const d = sala.d, t = api.limpaTexto(m.v, 40); if (!t || d.etapa !== 'desenhar' || j.id === d.artista || d.acertos.includes(j.id)) return;
      const a = soLetras(t), b = soLetras(d.palavra);
      if (a === b) {
        j.placar += Math.max(4, 10 - d.acertos.length); d.acertos.push(j.id); const art = acha(sala, d.artista, api); if (art) art.placar += 3;
        chat(d, { id: j.id, nome: j.nome, ok: true }); if (confere(sala, api)) return;
      } else { chat(d, { id: j.id, nome: j.nome, t }); if (quase(a, b)) api.recado(j, `"${t}" está quase!`); }
      api.avisa(sala);
    },
  },
};
