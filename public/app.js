const $ = id => document.getElementById(id);
const guarda = { // memória do aparelho; nunca derruba o app se estiver bloqueada
  le(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  poe(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
// Cada arquivo jogo-NOME.js registra a tela de um jogo aqui:
// monta(raiz) cria a tela, atualiza(v, E, antes) desenha o estado, evento(ev) recebe avisos rápidos.
const Jogo = {};
let catalogo = [], lugar = guarda.le('lugar'), ws, E = null, fila = null, tentativas = 0, tReconecta, tPong, parado = false, viuFim = 0, montado = null, prazo = null;

// ---------- conexão ----------
function manda(m) {
  if (ws && ws.readyState === 1) return ws.send(JSON.stringify(m));
  if (m.t === 'criar' || m.t === 'entrar') { fila = m; recado('Conectando… o servidor pode levar até um minuto para acordar.', 6e4); }
  else recado('Sem conexão agora. Tentando voltar…');
  if (!ws || ws.readyState > 1) liga();
}
function liga() {
  clearTimeout(tReconecta); clearTimeout(tPong);
  parado = false;
  if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; ws.close(); }
  ws = new WebSocket(location.origin.replace(/^http/, 'ws'));
  ws.onopen = () => {
    tentativas = 0;
    if (lugar) ws.send(JSON.stringify({ t: 'voltar', ...lugar }));
    else { $('faixa').hidden = true; if (fila) { ws.send(JSON.stringify(fila)); fila = null; $('recado').hidden = true; } }
  };
  ws.onmessage = e => recebe(JSON.parse(e.data));
  ws.onclose = caiu;
}
function caiu() {
  clearTimeout(tPong);
  if (parado) return;
  if (lugar) $('faixa').hidden = false;
  tReconecta = setTimeout(liga, Math.min(8000, 500 * 2 ** tentativas++));
}
function confere() { // a conexão ainda está viva? se não responder, refaz
  if (parado) return;
  if (!ws || ws.readyState > 1) return liga();
  if (ws.readyState !== 1) return;
  ws.send('{"t":"ping"}');
  clearTimeout(tPong); tPong = setTimeout(liga, 4000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { confere(); telaAcesa(); } });
addEventListener('online', confere); addEventListener('pageshow', e => { if (e.persisted) confere(); });
setInterval(() => { if (!document.hidden) confere(); }, 20e3);

function recebe(m) {
  clearTimeout(tPong);
  if (m.t === 'entrou') {
    lugar = { codigo: m.codigo, token: m.token }; guarda.poe('lugar', lugar); fila = null;
    $('faixa').hidden = true; $('recado').hidden = true;
    history.replaceState(null, '', '/');
    if (m.voltou && montado) Jogo[montado.id].voltou?.();
  } else if (m.t === 'estado') { const antes = E; E = m; desenha(antes); }
  else if (m.t === 'ev') { if (montado) Jogo[montado.id].evento?.(m); }
  else if (m.t === 'erro' || m.t === 'aviso') recado(m.msg);
  else if (m.t === 'bloqueio') { const l = (guarda.le('bloqueados') || []).filter(p => p !== m.pid); if (m.v) l.push(m.pid); guarda.poe('bloqueados', l.slice(-150)); recado(m.v ? 'Bloqueado. Você não vai mais ver os textos e desenhos desta pessoa.' : 'Desbloqueado.'); }
  else if (m.t === 'semLugar') { esquece(); recado('Aquela sala já foi encerrada. Crie outra!'); }
  else if (m.t === 'saiu') { esquece(); if (m.msg) recado(m.msg); }
  else if (m.t === 'outraTela') { parado = true; $('faixa').hidden = true; esconde(); recado('Você abriu esta sala em outra tela. Atualize a página para jogar aqui.', 6e5); }
}
function esquece() { lugar = null; E = null; viuFim = 0; desmonta(); guarda.poe('lugar', null); $('faixa').hidden = true; if ($('fim').open) $('fim').close(); if ($('pessoa').open) $('pessoa').close(); $('bDesbloqueia').hidden = !guarda.le('bloqueados')?.length; mostra('inicio'); }

// ---------- telas ----------
const TELAS = ['inicio', 'espera', 'jogo'];
const mostra = t => { if ($(t).hidden) { TELAS.forEach(x => $(x).hidden = x !== t); scrollTo(0, 0); } };
const esconde = () => TELAS.forEach(x => $(x).hidden = true);
let tRecado;
function recado(txt, ms = 3500) { const r = $('recado'); r.textContent = txt; r.hidden = false; clearTimeout(tRecado); tRecado = setTimeout(() => r.hidden = true, ms); }
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

const nomeDe = id => E.jogadores.find(p => p.id === id)?.nome ?? 'Alguém';
const joga = (a, dados) => manda({ t: 'j', a, ...dados }); // manda uma jogada para o servidor
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// Pódio: 2º à esquerda, 1º no meio, 3º à direita. itens = [{ pos, nome, valor }]
function podio(alvo, itens) {
  const top = itens.slice(0, 3), ordem = [top[1], top[0], top[2]].filter(Boolean);
  const ol = el('div', 'podio'); ol.setAttribute('role', 'list');
  ol.append(...ordem.map(i => { const d = el('div', 'lugar l' + i.pos); d.setAttribute('role', 'listitem'); d.append(el('b', 'n', i.nome), el('small', '', i.valor), el('div', 'degrau', i.pos + 'º')); return d; }));
  alvo.replaceChildren(...(top.length ? [ol] : []));
}
function lista(ul, emJogo) {
  const ps = emJogo ? [...E.jogadores].sort((a, b) => b.placar - a.placar) : E.jogadores;
  ul.replaceChildren(...ps.map(p => {
    const li = el('li', p.online ? '' : 'fora');
    li.append(el('span', 'n', p.nome + (p.id === E.voce.id ? ' (você)' : '')));
    if (p.dono) li.append(el('small', '', 'dono'));
    if (!p.online) li.append(el('small', '', 'fora, lugar guardado'));
    li.append(el('small', 'fim', emJogo ? plural(p.placar, 'ponto', 'pontos') : p.ranking ? plural(p.ranking, 'ponto', 'pontos') : ''));
    if (p.id !== E.voce.id) { const b = el('button', 'texto', 'Opções'); b.setAttribute('aria-label', `Opções de ${p.nome}`); b.onclick = () => abrePessoa({ id: p.id }); li.append(b); }
    return li;
  }));
}
// Denunciar, bloquear e remover. alvo = { id } ou { lado } (desenho anônimo do X1)
const MOTIVOS = { ofensa: 'Ofensa ou ódio', sexual: 'Conteúdo sexual', ameaca: 'Ameaça ou perseguição', menor: 'Risco para criança ou adolescente', outro: 'Outro motivo' };
function abrePessoa(alvo) {
  const p = E.jogadores.find(p => p.id === alvo.id), d = $('pessoa'), fecha = m => { manda(m); d.close(); };
  $('pessoaNome').textContent = p ? p.nome : 'Este desenho'; $('pessoaAcoes').hidden = !p;
  $('bBloquear').textContent = p?.bloq ? 'Desbloquear' : 'Bloquear: não ver mais nada desta pessoa'; $('bBloquear').onclick = () => fecha({ t: 'bloquear', id: alvo.id, v: !p.bloq });
  $('bRemover').hidden = !E.voce.dono; $('bRemover').onclick = () => { if (confirm(`Remover ${p.nome}? Não vai poder voltar a esta sala.`)) fecha({ t: 'remover', id: alvo.id }); };
  $('motivos').replaceChildren(...Object.entries(MOTIVOS).map(([k, r]) => { const b = el('button', '', r); b.onclick = () => fecha({ t: 'denunciar', ...alvo, motivo: k }); return b; }));
  d.showModal(); d.scrollTop = 0;
}
function desmonta() { if (montado) { Jogo[montado.id].desmonta?.(); $('mesa').replaceChildren(); montado = null; } }
function monta() {
  if (montado?.id === E.jogo && montado.partida === E.partida) return;
  desmonta(); montado = { id: E.jogo, partida: E.partida }; $('mesa').hidden = false; Jogo[E.jogo].monta($('mesa'));
}
function desenha(antes) {
  const { voce } = E, dono = E.jogadores.find(p => p.dono), g = catalogo.find(g => g.id === E.jogo);
  if (!g) return; // catálogo ainda carregando; ele chama desenha() quando chegar
  lista($('lista')); lista($('lista2'), true);
  const rk = E.jogadores.filter(p => p.ranking).sort((a, b) => b.ranking - a.ranking);
  $('ranking').hidden = !rk.length;
  podio($('podioSala'), rk.map(p => ({ pos: 1 + rk.filter(o => o.ranking > p.ranking).length, nome: p.nome, valor: plural(p.ranking, 'ponto', 'pontos') })));
  $('codigoGrande').textContent = $('codigoPeq').textContent = E.codigo;
  $('qtd').textContent = E.jogadores.length;
  $('bComecar').hidden = $('bTerminar').hidden = !voce.dono; $('aguarde').hidden = voce.dono; $('nomeDono').textContent = dono?.nome ?? '';
  $('tituloJogos').textContent = voce.dono ? 'Escolha o jogo' : 'Jogo escolhido';
  $('jogos').replaceChildren(...catalogo.filter(x => voce.dono || x.id === E.jogo).map(x => { const b = el('button', 'cartaz'); b.style = `--c:var(--c${x.cor})`; b.dataset.jogo = x.id; b.disabled = !voce.dono; b.setAttribute('aria-pressed', x.id === E.jogo); b.append(el('b', '', x.nome), el('span', '', x.resumo)); return b; }));
  $('nomeJogo').textContent = g.nome;
  $('opcoes').replaceChildren(...g.opcoes.map(o => { const f = el('fieldset'); f.disabled = !voce.dono; f.append(el('legend', '', o.nome)); const d = el('div', 'opcoes');
    d.append(...o.valores.map(([v, r]) => { const b = el('button', '', r); b.setAttribute('aria-pressed', E.opcoes[o.id] === v); b.onclick = () => manda({ t: 'opcao', id: o.id, v }); return b; })); f.append(d); return f; }));
  prazo = E.resta == null ? null : Date.now() + E.resta; relogio();
  telaAcesa();

  if (E.fase === 'jogo') {
    if ($('fim').open) $('fim').close();
    mostra('jogo'); $('espectador').hidden = voce.joga;
    if (voce.joga) { monta(); Jogo[E.jogo].atualiza(E.v, E, antes?.partida === E.partida && antes.fase === 'jogo' ? antes.v : null); } else desmonta();
  } else if (E.fase === 'fim' && viuFim !== E.partida) {
    const r = E.resultado, v = r.vencedores;
    $('fimTitulo').textContent = !v.length ? 'Fim de jogo!' : v.length > 1 ? 'Empate!' : v[0] === voce.id ? 'Você ganhou!' : `${nomeDe(v[0])} ganhou!`;
    $('fimExtra').replaceChildren(); Jogo[E.jogo].fim?.($('fimExtra'), r);
    const bingo = !!Jogo[E.jogo].fim, naOrdem = E.jogadores.filter(p => r.podio[p.id]).sort((a, b) => r.podio[a.id] - r.podio[b.id]), noPodio = naOrdem.slice(0, 3);
    podio($('fimPodio'), noPodio.map(p => ({ pos: r.podio[p.id], nome: p.nome, valor: bingo ? (r.podio[p.id] === 1 ? 'Bingo!' : 'quase!') : plural(p.placar, 'ponto', 'pontos') })));
    $('fimPlacar').replaceChildren(...E.jogadores.filter(p => p.joga && !noPodio.includes(p)).sort((a, b) => b.placar - a.placar).map(p => { const li = el('li'); li.append(el('span', 'n', p.nome), el('small', 'fim', bingo ? '' : plural(p.placar, 'ponto', 'pontos'))); return li; }));
    $('bDeNovo').hidden = !voce.dono; $('fimAguarde').textContent = voce.dono ? '' : `${dono?.nome ?? 'O dono'} pode começar outra partida.`;
    if ($('jogo').hidden) mostra('espera');
    if (!$('fim').open) $('fim').showModal();
    $('fim').scrollTop = $('fimPlacar').scrollTop = 0; // o pódio sempre aparece primeiro
  } else mostra('espera');
}
function relogio() { const s = prazo && E?.fase === 'jogo' ? Math.max(0, Math.ceil((prazo - Date.now()) / 1000)) : null; const t = $('tempo'); t.textContent = s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; t.classList.toggle('pouco', s != null && s <= 10); }
setInterval(relogio, 250);

// ---------- jogos de mesa: quem está jogando, de quem é a vez, resultado da rodada ----------
function gente(alvo, v, um, varios) { alvo.replaceChildren(...v.ordem.map(o => { const p = E.jogadores.find(p => p.id === o.id), d = el('div', 'pes' + (o.id === v.vez && v.etapa === 'jogar' ? ' vez' : '') + (p?.online ? '' : ' fora')); d.append(el('b', '', p?.nome ?? '?'), el('small', '', plural(o.n, um, varios))); return d; })); alvo.querySelector('.vez')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
function resultadoRodada(alvo, r, um, varios) { alvo.hidden = !r; if (!r) return; alvo.replaceChildren(el('h2', '', r.motivo), ...r.lista.map(x => { const d = el('div', 'resp'), t = el('div'); t.append(el('div', 't', x.nome), el('small', '', x.sobra ? plural(x.sobra, um, varios) : 'mão vazia')); d.append(t, el('span', 'p', '+' + x.pts)); return d; })); }

// ---------- prancheta: usada por todos os jogos de desenho ----------
const TINTAS = ['#1c1830', '#ffffff', '#d3203a', '#f28c00', '#ffd21f', '#1f9d4d', '#1f7ae0', '#7b3fb5', '#f58fb8', '#80502c'];
const NOMES_TINTAS = ['Preto', 'Branco', 'Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Azul', 'Roxo', 'Rosa', 'Marrom'];
class Prancheta {
  constructor() {
    this.d = []; this.cor = 0; this.esp = 8; this.ativa = false;
    this.raiz = el('div', 'prancheta'); this.tela = el('canvas'); this.tela.width = this.tela.height = 800; this.raiz.append(this.tela);
    this.x = this.tela.getContext('2d'); this.redesenha();
    this.barra = el('div', 'barra'); this.barra.hidden = true;
    const cores = el('div', 'tintas'), ferr = el('div', 'opcoes');
    TINTAS.forEach((c, i) => { const b = el('button', 'tinta'); b.style.background = c; b.setAttribute('aria-label', NOMES_TINTAS[i]); b.onclick = () => { this.cor = i; this.marca(); }; cores.append(b); });
    [['Fino', 8], ['Médio', 20], ['Grosso', 50]].forEach(([n, e]) => { const b = el('button', '', n); b.dataset.e = e; b.onclick = () => { this.esp = e; this.marca(); }; ferr.append(b); });
    const des = el('button', '', 'Desfazer'), lim = el('button', '', 'Limpar');
    des.onclick = () => { this.desfaz(); joga('desfaz'); }; lim.onclick = () => { this.poe([]); joga('limpa'); }; ferr.append(des, lim);
    this.barra.append(cores, ferr); this.raiz.append(this.barra); this.marca();
    let fila = [], novo = false, t, ult;
    const solta = () => { clearTimeout(t); t = null; if (fila.length) { joga('traco', { novo, c: this.cor, e: this.esp, p: fila }); fila = []; novo = false; } };
    const ponto = e => { const r = this.tela.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(v => Math.max(-50, Math.min(1050, Math.round(v * 1000)))); };
    const poe = p => { this.traco({ novo: !ult, c: this.cor, e: this.esp, p }); fila.push(...p); ult = p; if (fila.length > 200) solta(); t ||= setTimeout(solta, 80); };
    this.tela.onpointerdown = e => { if (!this.ativa || ult) return; this.tela.setPointerCapture(e.pointerId); this.dedo = e.pointerId; solta(); novo = true; poe(ponto(e)); };
    this.tela.onpointermove = e => { if (!ult || e.pointerId !== this.dedo) return; for (const c of e.getCoalescedEvents?.() || [e]) { const p = ponto(c); if (Math.hypot(p[0] - ult[0], p[1] - ult[1]) > 4) poe(p); } };
    this.tela.onpointerup = this.tela.onpointercancel = e => { if (e.pointerId === this.dedo) { solta(); ult = null; } };
  }
  marca() { [...this.barra.querySelectorAll('.tinta')].forEach((b, i) => b.setAttribute('aria-pressed', i === this.cor)); this.barra.querySelectorAll('[data-e]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.e === this.esp)); }
  libera(v) { this.ativa = v; this.barra.hidden = !v; this.tela.classList.toggle('livre', v); }
  poe(d) { this.d = d || []; this.redesenha(); }
  desfaz() { this.d.pop(); this.redesenha(); }
  redesenha() { this.x.fillStyle = '#fff'; this.x.fillRect(0, 0, 800, 800); this.d.forEach(t => this.risca(t, 0)); }
  traco({ novo, c, e, p }) { if (novo || !this.d.length) this.d.push({ c, e, p: [...p] }); else this.d.at(-1).p.push(...p); const t = this.d.at(-1); this.risca(t, Math.max(0, t.p.length - p.length - 2)); }
  risca(t, i) { const x = this.x, k = .8; x.strokeStyle = TINTAS[t.c]; x.lineWidth = t.e * k; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(t.p[i] * k, t.p[i + 1] * k); for (; i < t.p.length; i += 2) x.lineTo(t.p[i] * k, t.p[i + 1] * k); x.stroke(); }
}
function fala(t) { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; speechSynthesis.speak(u); }
let trava, pedindo;
async function telaAcesa() { // evita a tela apagar sozinha durante a partida
  if (E?.fase !== 'jogo') { trava?.release(); trava = null; return; }
  if (pedindo || document.hidden || (trava && !trava.released)) return;
  pedindo = true; try { trava = await navigator.wakeLock?.request('screen'); } catch {} pedindo = false;
}

// ---------- toques ----------
const nome = () => { const n = $('nome').value.trim(); if (!n) { recado('Escreva seu nome primeiro.'); $('nome').focus(); } else guarda.poe('nome', n); return n; };
let aparelho = guarda.le('aparelho'); if (!aparelho) { aparelho = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); guarda.poe('aparelho', aparelho); }
const eu = () => ({ aparelho, bloq: guarda.le('bloqueados') || [], aceito: true });
const aceitou = () => { if ($('aceito').checked) { guarda.poe('aceito', true); return true; } recado('Marque a caixinha dos termos de uso para jogar.'); $('aceito').focus(); return false; };
$('aceito').checked = !!guarda.le('aceito');
$('bDesbloqueia').hidden = !guarda.le('bloqueados')?.length; $('bDesbloqueia').onclick = () => { guarda.poe('bloqueados', null); $('bDesbloqueia').hidden = true; recado('Lista de bloqueados limpa.'); };
$('bFechaPessoa').onclick = () => $('pessoa').close();
$('bCriar').onclick = () => { const n = nome(); if (n && aceitou()) manda({ t: 'criar', nome: n, ...eu() }); };
$('fEntrar').onsubmit = e => { e.preventDefault(); const n = nome(), c = $('codigo').value.trim().toUpperCase(); if (!n || !aceitou()) return; if (c.length !== 4) return recado('O código tem 4 letras.'); manda({ t: 'entrar', nome: n, codigo: c, ...eu() }); };
$('bConvidar').onclick = async () => {
  const url = `${location.origin}/?sala=${E.codigo}`, text = `Vem jogar comigo! Sala ${E.codigo}`;
  if (navigator.share) { try { await navigator.share({ text, url }); } catch {} return; }
  try { await navigator.clipboard.writeText(`${text}: ${url}`); recado('Convite copiado. É só colar na conversa.'); } catch { recado(`Passe o código ${E.codigo} para os amigos.`); }
};
$('bComecar').onclick = $('bDeNovo').onclick = () => manda({ t: 'comecar' });
$('bVerSala').onclick = () => $('fim').close();
$('fim').onclose = () => { if (E?.fase === 'fim') { viuFim = E.partida; desmonta(); mostra('espera'); } };
$('bTerminar').onclick = () => { if (confirm('Terminar a partida para todos?')) manda({ t: 'terminar' }); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('sair' in b.dataset && confirm('Sair de vez? Você perde seu lugar e seus pontos.')) manda({ t: 'sair' });
  if (b.dataset.jogo) manda({ t: 'escolher', jogo: b.dataset.jogo });
});

// O navegador da Samsung recolore páginas no modo escuro e o site não consegue impedir: mostra como desligar
$('dicaCores').hidden = !/SamsungBrowser/.test(navigator.userAgent) || !!guarda.le('dicaCores');
$('bDicaCores').onclick = () => { guarda.poe('dicaCores', true); $('dicaCores').hidden = true; };
$('nome').value = guarda.le('nome') || '';
$('codigo').value = (new URLSearchParams(location.search).get('sala') || '').slice(0, 4).toUpperCase();
if (lugar) $('faixa').hidden = false;
(async function carrega() { // busca a lista de jogos e a tela de cada um
  try {
    const c = await (await fetch('/catalogo.json')).json();
    await Promise.all(c.map(g => new Promise((ok, erro) => { if (Jogo[g.id]) return ok(); const s = el('script'); s.src = `/jogo-${g.id}.js`; s.onload = ok; s.onerror = erro; document.head.append(s); })));
    catalogo = c; $('quais').textContent = c.map(g => g.nome).join(', ') + '.'; if (E) desenha(null);
  } catch { setTimeout(carrega, 3000); }
})();
liga();
navigator.serviceWorker?.register('/sw.js').catch(() => {});
