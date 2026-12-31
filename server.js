// Hunter Squad Games: servidor das salas.
// Ideia central: o lugar do jogador pertence ao TOKEN dele, não à conexão.
// A conexão pode cair; o lugar, a cartela e os pontos ficam guardados.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const GUARDA_LUGAR = Number(process.env.GUARDA_LUGAR_MS || 10 * 60e3); // tempo que o lugar fica guardado
const TROCA_DONO = Number(process.env.TROCA_DONO_MS || 30e3);          // dono fora: passa o comando
const ESCALA = Number(process.env.ESCALA_TEMPO || 1);                  // só para testes
const MAX_SALAS = 2000, MAX_JOGADORES = 15;

// ---------- arquivos do site ----------
const PUB = path.join(__dirname, 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const arquivos = new Map(fs.readdirSync(PUB).map(f => ['/' + f, f]));
arquivos.set('/', 'index.html');
arquivos.set('/privacidade', 'privacidade.html');
arquivos.set('/termos', 'termos.html');

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/saude') return res.end('ok');
  if (url === '/.well-known/assetlinks.json') { // liga o site ao app da Play Store
    res.setHeader('Content-Type', 'application/json');
    return res.end(process.env.ASSETLINKS || fs.readFileSync(path.join(__dirname, 'assetlinks.json')));
  }
  if (url === '/catalogo.json') { res.setHeader('Content-Type', 'application/json'); return res.end(catalogo); }
  const f = arquivos.get(url);
  if (!f) { res.statusCode = 404; return res.end('Página não encontrada'); }
  const ext = path.extname(f);
  res.setHeader('Content-Type', TIPOS[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', ext === '.woff2' || ext === '.png' || ext === '.webp' ? 'public, max-age=604800' : 'no-cache');
  if (f === 'privacidade.html' || f === 'termos.html') {
    const contato = (process.env.CONTATO || 'mateusqueiroz238@gmail.com').replace(/[<>&"]/g, '');
    return res.end(fs.readFileSync(path.join(PUB, f), 'utf8').replaceAll('{{CONTATO}}', contato));
  }
  fs.createReadStream(path.join(PUB, f)).pipe(res);
});

// ---------- jogos: cada arquivo da pasta "jogos" vira um jogo do app ----------
const DIR = path.join(__dirname, 'jogos');
const jogos = new Map(fs.readdirSync(DIR).filter(f => f.endsWith('.js')).map(f => [f.slice(0, -3), require(path.join(DIR, f))])
  .sort((a, b) => (a[1].ordem ?? 99) - (b[1].ordem ?? 99)));
const catalogo = JSON.stringify([...jogos].map(([id, g]) => ({ id, nome: g.nome, resumo: g.resumo, min: g.min, cor: g.cor, opcoes: g.opcoes })));
const opcoesPadrao = id => Object.fromEntries(jogos.get(id).opcoes.map(o => [o.id, o.padrao]));

// ---------- salas ----------
const salas = new Map();
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function novoCodigo() {
  let c;
  do { c = Array.from({ length: 4 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join(''); } while (salas.has(c));
  return c;
}
const limpaTexto = (n, max) => String(n ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);

function envia(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
const todos = sala => [...sala.jogadores.values()];
const online = sala => todos(sala).filter(j => j.ws);
// Troca nome e textos de quem o jogador bloqueou, em qualquer jogo
function esconde(x, ids, nomes) {
  if (typeof x === 'string') { for (const n of nomes) if (x === n || x.startsWith(n + ' ') || x.startsWith(n + ':')) return 'Bloqueado' + x.slice(n.length); return x; }
  if (Array.isArray(x)) return x.map(y => esconde(y, ids, nomes));
  if (!x || typeof x !== 'object') return x;
  const o = {}; for (const k in x) o[k] = k === 't' && ids.has(x.id) && typeof x.t === 'string' ? '(oculto)' : esconde(x[k], ids, nomes); return o;
}
function estado(sala, j) {
  const alvos = todos(sala).filter(p => p !== j && j.bloq.has(p.pid)); let e = estadoCru(sala, j);
  if (alvos.length) { const ids = new Set(alvos.map(p => p.id)); e = esconde(e, ids, alvos.map(p => p.nome)); e.jogadores.forEach(p => { p.bloq = ids.has(p.id); }); }
  return e;
}
function estadoCru(sala, j) {
  const base = sala.estadoBase;
  return { ...base, voce: { id: j.id, dono: sala.dono === j.id, joga: j.joga }, v: sala.fase === 'jogo' ? jogos.get(sala.jogo).visao(sala, j) : null };
}
function avisaTodos(sala) { for (const j of online(sala)) avisaUm(sala, j); }
function avisaUm(sala, j) {
  sala.estadoBase = {
    t: 'estado', codigo: sala.codigo, fase: sala.fase, jogo: sala.jogo, opcoes: sala.opcoes, partida: sala.partida,
    resta: sala.prazo ? Math.max(0, sala.prazo - Date.now()) : null, resultado: sala.resultado,
    jogadores: todos(sala).map(p => ({ id: p.id, nome: p.nome, placar: p.placar, ranking: p.ranking, online: !!p.ws, dono: sala.dono === p.id, joga: p.joga })),
  };
  envia(j.ws, estado(sala, j));
}

// O que cada jogo pode usar
const api = {
  // Um relógio por sala. Se todos saírem, o jogo espera alguém voltar.
  relogio(sala, ms, fn, mostrar = true) {
    clearTimeout(sala.timer); sala.pendente = null;
    sala.prazo = mostrar ? Date.now() + (mostrar === true ? ms : mostrar) * ESCALA : null; // número: tempo que aparece na tela
    sala.timer = setTimeout(() => { sala.timer = null; if (online(sala).length) fn(); else sala.pendente = fn; }, ms * ESCALA);
  },
  avisa: avisaTodos, avisaUm,
  evento(sala, ev, exceto) { for (const j of online(sala)) if (j !== exceto) envia(j.ws, { t: 'ev', ...ev }); },
  eventoPara(j, ev) { envia(j.ws, { t: 'ev', ...ev }); },
  recado(j, msg) { envia(j.ws, { t: 'aviso', msg }); },
  jogam: sala => todos(sala).filter(j => j.joga),
  limpaTexto,
  // Termina a partida. Sem "vencedores", ganha quem tiver mais pontos.
  fim(sala, extra = {}) {
    clearTimeout(sala.timer); sala.timer = sala.pendente = sala.prazo = null;
    const top = Math.max(0, ...api.jogam(sala).map(j => j.placar));
    const v = extra.vencedores || api.jogam(sala).filter(j => top > 0 && j.placar === top).map(j => j.id);
    // Ranking da sala: 1º ganha 3, 2º ganha 2, 3º ganha 1 (empatados dividem a mesma posição)
    const nota = j => v.includes(j.id) ? Infinity : j.placar, notas = api.jogam(sala).map(nota);
    const podio = {};
    for (const j of api.jogam(sala)) { const pos = 1 + notas.filter(n => n > nota(j)).length; if (nota(j) > 0 && pos <= 3) { podio[j.id] = pos; j.ranking += 4 - pos; } }
    sala.fase = 'fim'; sala.resultado = { ...extra, vencedores: v, podio }; sala.d = null;
    avisaTodos(sala);
  },
};

function removeJogador(sala, j) {
  clearTimeout(j.tSaida); clearTimeout(j.tDono);
  sala.jogadores.delete(j.token);
  if (j.ws) { j.ws.jogador = null; j.ws.sala = null; j.ws = null; }
  if (!sala.jogadores.size) { clearTimeout(sala.timer); salas.delete(sala.codigo); return; }
  if (sala.dono === j.id) passaDono(sala);
  if (sala.fase === 'jogo' && j.joga) {
    const g = jogos.get(sala.jogo);
    if (api.jogam(sala).length < Math.min(2, g.min)) return api.fim(sala);
    g.saiu?.(sala, j, api);
  }
  avisaTodos(sala);
}
function passaDono(sala) {
  const novo = online(sala).find(j => j.id !== sala.dono) || todos(sala).find(j => j.id !== sala.dono);
  if (novo) sala.dono = novo.id;
}
// Identidade do aparelho: o servidor só guarda o resumo (pid), usado para bloquear e banir da sala
const pidDe = a => crypto.createHash('sha256').update(typeof a === 'string' && a.length >= 16 && a.length <= 64 ? a : crypto.randomUUID()).digest('hex').slice(0, 16);
const listaPids = l => new Set((Array.isArray(l) ? l : []).filter(p => typeof p === 'string' && /^[0-9a-f]{16}$/.test(p)).slice(-150));
function novoJogador(sala, nome, m) {
  const j = { id: crypto.randomUUID().slice(0, 8), pid: pidDe(m.aparelho), bloq: listaPids(m.bloq), denuncias: new Set(), token: crypto.randomBytes(18).toString('base64url'), nome, ws: null, joga: false, placar: 0, ranking: 0 };
  sala.jogadores.set(j.token, j);
  if (sala.fase === 'jogo') { const g = jogos.get(sala.jogo); if (g.chegou && (!g.aberto || g.aberto(sala))) { j.joga = true; g.chegou(sala, j, api); } }
  return j;
}
function conecta(ws, sala, j, voltou) {
  if (j.ws && j.ws !== ws) { const velho = j.ws; velho.jogador = velho.sala = null; envia(velho, { t: 'outraTela' }); velho.close(4001); }
  clearTimeout(j.tSaida); clearTimeout(j.tDono);
  j.ws = ws; ws.jogador = j; ws.sala = sala;
  envia(ws, { t: 'entrou', codigo: sala.codigo, token: j.token, voltou });
  const dono = todos(sala).find(p => p.id === sala.dono);
  if (dono && !dono.ws && Date.now() - dono.saiuEm > TROCA_DONO) sala.dono = j.id;
  if (sala.pendente) { const fn = sala.pendente; sala.pendente = null; fn(); } // o jogo estava esperando alguém
  avisaTodos(sala);
  if (sala.fase === 'jogo') jogos.get(sala.jogo).conectou?.(sala, j, api, voltou);
}
function desconecta(ws) {
  const { sala, jogador: j } = ws;
  if (!j || j.ws !== ws) return;
  j.ws = null; j.saiuEm = Date.now();
  j.tSaida = setTimeout(() => removeJogador(sala, j), GUARDA_LUGAR);
  j.tDono = setTimeout(() => { if (sala.dono === j.id && online(sala).length) { passaDono(sala); avisaTodos(sala); } }, TROCA_DONO + 5);
  if (sala.fase === 'jogo') jogos.get(sala.jogo).desconectou?.(sala, j, api);
  avisaTodos(sala);
}

// ---------- segurança ----------
const MOTIVOS = { ofensa: 'Ofensa ou ódio', sexual: 'Conteúdo sexual', ameaca: 'Ameaça ou perseguição', menor: 'Risco para criança ou adolescente', outro: 'Outro motivo' };
function expulsa(sala, alvo, msg) { sala.banidos.add(alvo.pid); envia(alvo.ws, { t: 'saiu', msg }); removeJogador(sala, alvo); }
// A denúncia vai para o registro do servidor e, se DENUNCIAS_WEBHOOK existir, para um canal do Discord
function registra(sala, de, alvo, motivo) {
  const textos = [...(sala.d?.chat || []).filter(c => c.id === alvo.id && c.t).map(c => c.t), ...Object.values(sala.d?.resp?.[alvo.id] || {})].slice(-12);
  const linha = { quando: new Date().toISOString(), motivo, nome: alvo.nome, aparelho: alvo.pid, denunciadoPor: de.pid, sala: sala.codigo, jogo: sala.jogo, textos };
  console.log('DENUNCIA ' + JSON.stringify(linha));
  if (process.env.DENUNCIAS_WEBHOOK) fetch(process.env.DENUNCIAS_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: ('Denúncia: ' + JSON.stringify(linha)).slice(0, 1900), allowed_mentions: { parse: [] } }) }).catch(e => console.log('webhook falhou', e.message));
}

// ---------- mensagens ----------
const acoes = {
  criar(ws, m) {
    const nome = limpaTexto(m.nome, 16);
    if (!nome) return envia(ws, { t: 'erro', msg: 'Escreva seu nome primeiro.' });
    if (!m.aceito) return envia(ws, { t: 'erro', msg: 'Aceite os termos de uso para jogar.' });
    if (salas.size >= MAX_SALAS) return envia(ws, { t: 'erro', msg: 'Estamos com salas demais agora. Tente daqui a pouco.' });
    if (ws.sala) return;
    const jogo = jogos.keys().next().value;
    const sala = { codigo: novoCodigo(), fase: 'espera', jogo, opcoes: opcoesPadrao(jogo), jogadores: new Map(), partida: 0, resultado: null, banidos: new Set(), d: null, timer: null, prazo: null, pendente: null };
    salas.set(sala.codigo, sala);
    const j = novoJogador(sala, nome, m); sala.dono = j.id;
    conecta(ws, sala, j, false);
  },
  entrar(ws, m) {
    const nome = limpaTexto(m.nome, 16), sala = salas.get(String(m.codigo ?? '').toUpperCase());
    if (!nome) return envia(ws, { t: 'erro', msg: 'Escreva seu nome primeiro.' });
    if (ws.sala) return;
    if (!m.aceito) return envia(ws, { t: 'erro', msg: 'Aceite os termos de uso para jogar.' });
    if (!sala) return envia(ws, { t: 'erro', msg: 'Não achei essa sala. Confira o código.' });
    const pid = pidDe(m.aparelho);
    if (sala.banidos.has(pid) || todos(sala).find(p => p.id === sala.dono)?.bloq.has(pid)) return envia(ws, { t: 'erro', msg: 'Você não pode entrar nesta sala.' });
    if (sala.jogadores.size >= MAX_JOGADORES) return envia(ws, { t: 'erro', msg: `Essa sala já tem ${MAX_JOGADORES} pessoas.` });
    if (todos(sala).some(j => j.nome.toLowerCase() === nome.toLowerCase())) return envia(ws, { t: 'erro', msg: 'Já tem alguém com esse nome na sala. Escolha outro.' });
    conecta(ws, sala, novoJogador(sala, nome, m), false);
  },
  voltar(ws, m) {
    if (ws.sala) return;
    const sala = salas.get(String(m.codigo)), j = sala && sala.jogadores.get(String(m.token));
    if (!j) return envia(ws, { t: 'semLugar' });
    conecta(ws, sala, j, true);
  },
  ping(ws) { envia(ws, { t: 'pong' }); },
  sair(ws) { if (ws.sala) { removeJogador(ws.sala, ws.jogador); envia(ws, { t: 'saiu' }); } },
  escolher(ws, m, sala, j) {
    if (sala.dono !== j.id || sala.fase === 'jogo' || !jogos.has(m.jogo)) return;
    if (m.jogo !== sala.jogo) { sala.jogo = m.jogo; sala.opcoes = opcoesPadrao(m.jogo); }
    avisaTodos(sala);
  },
  opcao(ws, m, sala, j) {
    if (sala.dono !== j.id || sala.fase === 'jogo') return;
    const o = jogos.get(sala.jogo).opcoes.find(o => o.id === m.id);
    if (o && o.valores.some(([v]) => v === m.v)) sala.opcoes[o.id] = m.v;
    avisaTodos(sala);
  },
  comecar(ws, m, sala, j) {
    if (sala.dono !== j.id || sala.fase === 'jogo') return;
    const g = jogos.get(sala.jogo);
    if (sala.jogadores.size < g.min) return api.recado(j, `${g.nome} precisa de pelo menos ${g.min} pessoas.`);
    sala.fase = 'jogo'; sala.partida++; sala.resultado = null; sala.d = {};
    for (const p of todos(sala)) { p.placar = 0; p.joga = true; }
    g.comeca(sala, api);
    avisaTodos(sala);
  },
  terminar(ws, m, sala, j) { if (sala.dono === j.id && sala.fase === 'jogo') api.fim(sala); },
  remover(ws, m, sala, j) {
    if (sala.dono !== j.id || m.id === j.id) return;
    const alvo = todos(sala).find(p => p.id === m.id);
    if (alvo) expulsa(sala, alvo, 'O dono da sala removeu você.');
  },
  bloquear(ws, m, sala, j) {
    const alvo = todos(sala).find(p => p.id === m.id); if (!alvo || alvo === j) return;
    m.v ? j.bloq.add(alvo.pid) : j.bloq.delete(alvo.pid);
    envia(ws, { t: 'bloqueio', pid: alvo.pid, v: !!m.v });
    if (m.v && sala.dono === j.id) expulsa(sala, alvo, 'O dono da sala removeu você.'); else avisaUm(sala, j);
  },
  denunciar(ws, m, sala, j) {
    // no X1 os desenhos são anônimos: a pessoa denuncia o lado e o servidor descobre de quem é
    const id = [0, 1].includes(m.lado) ? jogos.get(sala.jogo).autor?.(sala, m.lado) : m.id, alvo = todos(sala).find(p => p.id === id);
    if (!alvo || alvo === j || !Object.hasOwn(MOTIVOS, m.motivo)) return;
    if (alvo.denuncias.has(j.pid)) return api.recado(j, 'Você já denunciou esta pessoa.');
    alvo.denuncias.add(j.pid); registra(sala, j, alvo, MOTIVOS[m.motivo]);
    api.recado(j, 'Denúncia enviada. Obrigado por avisar.');
    // metade dos outros jogadores (no mínimo 2) denunciou: sai da sala na hora
    if (alvo.denuncias.size >= Math.max(2, Math.ceil((sala.jogadores.size - 1) / 2))) expulsa(sala, alvo, 'Você saiu da sala por causa de denúncias.');
  },
  // Jogada: vai para o arquivo do jogo
  j(ws, m, sala, j) {
    const g = jogos.get(sala.jogo);
    if (sala.fase === 'jogo' && j.joga && typeof m.a === 'string' && Object.hasOwn(g.acoes, m.a)) g.acoes[m.a](sala, j, m, api);
  },
};
const LIVRES = new Set(['criar', 'entrar', 'voltar', 'ping', 'sair']);

const wss = new WebSocketServer({ server, maxPayload: 8192 });
wss.on('connection', ws => {
  ws.vivo = true; ws.cota = 400;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('error', () => {});
  ws.on('close', () => desconecta(ws));
  ws.on('message', dados => {
    ws.vivo = true;
    if (--ws.cota < 0) return ws.close(4008);
    let m; try { m = JSON.parse(dados); } catch { return; }
    if (!m || typeof m !== 'object' || !Object.hasOwn(acoes, m.t)) return;
    if (!LIVRES.has(m.t) && !ws.sala) return;
    acoes[m.t](ws, m, ws.sala, ws.jogador);
  });
});
// Descobre conexões mortas (celular que congelou o navegador sem avisar)
setInterval(() => {
  for (const ws of wss.clients) {
    ws.cota = 400;
    if (!ws.vivo) { ws.terminate(); continue; }
    ws.vivo = false; ws.ping();
  }
}, 10e3).unref();

server.listen(PORT, () => console.log(`Hunter Squad Games: http://localhost:${PORT}`));
