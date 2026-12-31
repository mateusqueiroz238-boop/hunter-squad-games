const { embaralha, semAcento } = require('../util'); const { TEMAS, NOMES } = require('../palavras');
const ERROS = 6, LUGARES = ['cidades', 'estados', 'paises', 'cidade', 'natureza'];
const letras = p => [...new Set(semAcento(p).replace(/[^A-Z]/g, ''))];
const erros = (d, id) => (d.chutes[id] || []).filter(l => !letras(d.palavra).includes(l)).length;
const ganhou = (d, id) => letras(d.palavra).every(l => (d.chutes[id] || []).includes(l));
const parou = (d, id) => ganhou(d, id) || erros(d, id) >= ERROS;
function rodada(sala, api) {
  const d = sala.d; if (d.n >= sala.opcoes.rodadas) return api.fim(sala);
  const [tema, palavra] = d.baralho.pop(); Object.assign(d, { n: d.n + 1, etapa: 'jogar', tema, palavra, chutes: {}, ordem: [] });
  api.relogio(sala, 90e3, () => mostrar(sala, api)); api.avisa(sala);
}
function mostrar(sala, api) { sala.d.etapa = 'mostrar'; api.relogio(sala, 6e3, () => rodada(sala, api)); api.avisa(sala); }
function confere(sala, api) { const on = api.jogam(sala).filter(j => j.ws); if (sala.d.etapa === 'jogar' && on.length && on.every(j => parou(sala.d, j.id))) { mostrar(sala, api); return true; } }
module.exports = {
  ordem: 4, nome: 'Forca', resumo: 'Todos na mesma palavra. Cada erro estoura um balão.', min: 1, cor: 'N',
  opcoes: [{ id: 'rodadas', nome: 'Palavras', padrao: 5, valores: [[3, '3'], [5, '5'], [10, '10']] }, { id: 'tema', nome: 'Tema', padrao: 'todos', valores: [['todos', 'Todos'], ['animais', 'Animais'], ['comidas', 'Comidas'], ['lugares', 'Lugares'], ['objetos', 'Objetos']] }],
  comeca(sala, api) { const t = sala.opcoes.tema; sala.d = { n: 0, baralho: embaralha(Object.entries(TEMAS).filter(([k]) => t === 'todos' || k === t || (t === 'lugares' && LUGARES.includes(k))).flatMap(([k, ps]) => ps.map(p => [k, p]))) }; rodada(sala, api); },
  chegou() {}, desconectou(sala, j, api) { confere(sala, api); }, saiu(sala, j, api) { confere(sala, api); },
  visao(sala, j) {
    const d = sala.d, c = d.chutes[j.id] || [], abre = d.etapa === 'mostrar' || parou(d, j.id), certas = letras(d.palavra);
    return { n: d.n, de: sala.opcoes.rodadas, etapa: d.etapa, tema: NOMES[d.tema], letras: [...d.palavra].map(x => abre || !/\p{L}/u.test(x) || c.includes(semAcento(x)) ? x.toUpperCase() : '_'),
      certas: c.filter(l => certas.includes(l)), erradas: c.filter(l => !certas.includes(l)), max: ERROS, ganhou: ganhou(d, j.id), parou: parou(d, j.id),
      outros: [...sala.jogadores.values()].filter(p => p.joga && p !== j).map(p => ({ nome: p.nome, baloes: ERROS - erros(d, p.id), ok: ganhou(d, p.id) })) };
  },
  acoes: { letra(sala, j, m, api) {
    const d = sala.d; if (d.etapa !== 'jogar' || typeof m.l !== 'string' || !/^[A-Z]$/.test(m.l) || parou(d, j.id)) return;
    const c = d.chutes[j.id] ||= []; if (c.includes(m.l)) return; c.push(m.l);
    if (ganhou(d, j.id)) { j.placar += Math.max(3, 10 - d.ordem.length * 2); d.ordem.push(j.id); } // quem acerta antes ganha mais
    if (!confere(sala, api)) api.avisa(sala);
  } },
};
