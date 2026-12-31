const { embaralha, semAcento, soLetras } = require('../util');
const CATS = ['Nome', 'Animal', 'Comida', 'Cor', 'Objeto', 'Cidade ou país', 'Profissão', 'Filme ou série', 'Marca', 'Parte do corpo'];
function rodada(sala, api) {
  const d = sala.d;
  if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  Object.assign(d, { n: d.n + 1, etapa: 'escrever', letra: d.letras.pop(), resp: {}, contra: {}, prontos: [], pontos: null, parou: null });
  api.relogio(sala, sala.opcoes.tempo * 1000, () => votar(sala, api)); api.avisa(sala);
}
function votar(sala, api) {
  sala.d.etapa = 'votar'; sala.d.autores = api.jogam(sala).map(j => ({ id: j.id, nome: j.nome }));
  api.relogio(sala, 60e3, () => pontua(sala, api)); api.avisa(sala);
}
const texto = (d, id, c) => d.resp[id]?.[c] || '';
const comecaCerto = (d, t) => soLetras(t).length > 1 && semAcento(t).trim()[0] === d.letra;
function vale(d, id, c) {
  const t = texto(d, id, c); if (!comecaCerto(d, t)) return false;
  const votos = d.contra[id + ':' + c] || [];
  return votos.length * 2 <= d.autores.length - 1 || !votos.length; // cai se mais da metade dos outros contestar
}
function pontua(sala, api) {
  const d = sala.d; d.etapa = 'pontos'; d.pontos = {};
  for (let c = 0; c < d.cats.length; c++) {
    const ok = d.autores.filter(a => vale(d, a.id, c));
    for (const a of ok) {
      const igual = ok.some(b => b !== a && soLetras(texto(d, b.id, c)) === soLetras(texto(d, a.id, c)));
      const p = igual ? 5 : 10; d.pontos[a.id + ':' + c] = p;
      const j = api.jogam(sala).find(j => j.id === a.id); if (j) j.placar += p;
    }
  }
  api.relogio(sala, 10e3, () => rodada(sala, api)); api.avisa(sala);
}
function conferePronto(sala, api) { const d = sala.d, on = api.jogam(sala).filter(j => j.ws); if (d.etapa === 'votar' && on.length && on.every(j => d.prontos.includes(j.id))) { pontua(sala, api); return true; } }
module.exports = {
  ordem: 1, nome: 'Stop (Adedonha)', resumo: 'Uma letra, várias categorias. Preencha e grite STOP!', min: 2, cor: 'B',
  opcoes: [{ id: 'rodadas', nome: 'Rodadas', padrao: 5, valores: [[3, '3'], [5, '5'], [8, '8']] },
    { id: 'tempo', nome: 'Tempo por rodada', padrao: 90, valores: [[60, '1 min'], [90, '1 min 30'], [150, '2 min 30']] },
    { id: 'cats', nome: 'Categorias', padrao: 6, valores: [[6, '6'], [8, '8'], [10, '10']] }],
  comeca(sala, api) { sala.d = { n: 0, letras: embaralha([...'ABCDEFGIJLMNOPRSTV']), cats: CATS.slice(0, sala.opcoes.cats) }; rodada(sala, api); },
  chegou() {},
  desconectou(sala, j, api) { conferePronto(sala, api); }, saiu(sala, j, api) { conferePronto(sala, api); },
  visao({ d, opcoes }, j) {
    const v = { n: d.n, de: opcoes.rodadas, etapa: d.etapa, letra: d.letra, cats: d.cats, parou: d.parou };
    if (d.etapa === 'escrever') return { ...v, minhas: d.resp[j.id] || [] };
    return { ...v, prontos: d.prontos, quadro: d.cats.map((_, c) => d.autores.filter(a => texto(d, a.id, c)).map(a => {
      const k = a.id + ':' + c, votos = d.contra[k] || [];
      return { id: a.id, nome: a.nome, t: texto(d, a.id, c), ok: vale(d, a.id, c), letraErrada: !comecaCerto(d, texto(d, a.id, c)), votos: votos.length, meu: votos.includes(j.id), p: d.pontos?.[k] ?? 0 }; })) };
  },
  acoes: {
    // as respostas vão chegando enquanto a pessoa digita; se ela cair, nada se perde
    escreve({ d }, j, m, api) { if (d.etapa === 'escrever' && Number.isInteger(m.c) && m.c >= 0 && m.c < d.cats.length) (d.resp[j.id] ||= [])[m.c] = api.limpaTexto(m.v, 30); },
    stop(sala, j, m, api) {
      const d = sala.d; if (d.etapa !== 'escrever') return;
      if (d.cats.some((_, c) => !texto(d, j.id, c))) return api.recado(j, 'Preencha todas as categorias antes do STOP.');
      d.parou = j.nome; votar(sala, api);
    },
    contesta(sala, j, m, api) {
      const d = sala.d; if (d.etapa !== 'votar' || m.id === j.id || !d.autores.some(a => a.id === m.id) || !Number.isInteger(m.c) || !texto(d, m.id, m.c)) return;
      const v = d.contra[m.id + ':' + m.c] ||= [], i = v.indexOf(j.id); i < 0 ? v.push(j.id) : v.splice(i, 1); api.avisa(sala);
    },
    pronto(sala, j, m, api) { const d = sala.d; if (d.etapa !== 'votar') return; if (!d.prontos.includes(j.id)) d.prontos.push(j.id); if (!conferePronto(sala, api)) api.avisa(sala); },
  },
};
