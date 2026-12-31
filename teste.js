// Testa o que mais importa: cair, voltar para a mesma sala, e uma partida completa de cada jogo.
const { spawn } = require('child_process'); const WebSocket = require('ws'); const assert = require('assert'); const { soLetras } = require('./util');
const P = 3987, srv = spawn('node', ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: P, ESCALA_TEMPO: 0.02, TROCA_DONO_MS: 300, GUARDA_LUGAR_MS: 13000 }, stdio: ['ignore', 'pipe', 'inherit'] });
const espera = ms => new Promise(r => setTimeout(r, ms));
async function cli(m) { if (m && ['criar', 'entrar'].includes(m.t)) m = { aceito: true, aparelho: 'aparelho-de-teste-' + m.nome, ...m }; const w = new WebSocket(`ws://localhost:${P}`), c = { w, msgs: [], evs: [], manda: m => w.send(JSON.stringify(m)), joga: (a, d) => c.manda({ t: 'j', a, ...d }) };
  w.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); if (m.t === 'estado') c.e = m; if (m.t === 'entrou') c.l = m; if (m.t === 'ev') c.evs.push(m); }); await new Promise(r => w.on('open', r)); if (m) { c.manda(m); await ate(() => c.e, 'entrar ' + JSON.stringify(m)); } return c; }
const ate = async (f, q, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return; await espera(5); } throw Error('não aconteceu: ' + q); };
const volta = c => cli({ t: 'voltar', codigo: c.l.codigo, token: c.l.token });
const eu = c => c.e.jogadores.find(p => p.id === c.e.voce.id);
(async () => {
  await new Promise(r => srv.stdout.once('data', r));
  let a = await cli({ t: 'criar', nome: 'Ana' }); const cod = a.l.codigo;
  let b = await cli({ t: 'entrar', nome: 'Beto', codigo: cod.toLowerCase() }), c = await cli({ t: 'entrar', nome: 'Caio', codigo: cod });
  const x = await cli(); x.manda({ t: 'entrar', nome: 'ana', codigo: cod, aceito: true }); x.manda({ t: 'voltar', codigo: cod, token: 'errado' }); x.manda({ t: 'constructor' }); await ate(() => x.msgs.length === 2, 'recusas'); assert.deepEqual(x.msgs.map(m => m.t), ['erro', 'semLugar']);
  const cheia = []; for (let i = 0; i < 12; i++) cheia.push(await cli({ t: 'entrar', nome: 'N' + i, codigo: cod })); x.manda({ t: 'entrar', nome: 'Dezesseis', aceito: true, codigo: cod }); await ate(() => x.msgs.at(-1).msg?.includes('15 pessoas'), 'limite de 15');
  for (const n of cheia) n.manda({ t: 'sair' }); await ate(() => a.e.jogadores.length === 3, 'saíram'); console.log('ok: sala com limite de 15');
  const inicia = async (jogo, op = {}) => { a.manda({ t: 'escolher', jogo }); for (const [id, v] of Object.entries(op)) a.manda({ t: 'opcao', id, v }); a.manda({ t: 'comecar' }); await ate(() => [a, b, c].every(k => k.e.jogo === jogo && k.e.fase === 'jogo'), 'começar ' + jogo); };
  const fim = async j => { await ate(() => a.e.fase === 'fim', 'fim ' + j, 25000); console.log('ok:', j, a.e.jogadores.map(p => p.nome + ' ' + p.placar).join(', ')); };
  b.manda({ t: 'comecar' }); await espera(40); assert.equal(a.e.fase, 'espera');

  // segurança: termos, bloqueio, denúncia e banimento
  { x.manda({ t: 'entrar', nome: 'Semtermos', codigo: cod }); await ate(() => x.msgs.at(-1).msg?.includes('termos'), 'exige termos');
    const m1 = await cli({ t: 'entrar', nome: 'Mau', codigo: cod }), id = m1.e.voce.id; b.manda({ t: 'bloquear', id, v: true }); await ate(() => b.e.jogadores.some(p => p.bloq && p.nome === 'Bloqueado'), 'bloqueio'); assert(c.e.jogadores.some(p => p.nome === 'Mau'));
    b.manda({ t: 'denunciar', id, motivo: 'ofensa' }); b.manda({ t: 'denunciar', id, motivo: 'ofensa' }); await espera(50); assert(a.e.jogadores.some(p => p.id === id), 'uma pessoa sozinha não expulsa'); c.manda({ t: 'denunciar', id, motivo: 'outro' }); await ate(() => m1.msgs.some(m => m.t === 'saiu'), 'expulso por denúncias');
    m1.manda({ t: 'entrar', nome: 'Voltei', codigo: cod, aceito: true, aparelho: 'aparelho-de-teste-Mau' }); await ate(() => m1.msgs.at(-1).msg?.includes('não pode entrar'), 'banido não volta'); await ate(() => a.e.jogadores.length === 3, 'três'); console.log('ok: termos, bloqueio e denúncia'); }

  await inicia('adedonha', { rodadas: 3, tempo: 150 }); let L = a.e.v.letra;
  for (let i = 0; i < 6; i++) { a.joga('escreve', { c: i, v: L + 'aaa' }); b.joga('escreve', { c: i, v: i ? L + 'bbb' : L + 'aaa' }); } c.joga('escreve', { c: 0, v: '9errado' });
  await espera(30); b.w.terminate(); b = await volta(b); assert.equal(b.e.v.minhas[1], L + 'bbb'); a.joga('stop'); await ate(() => a.e.v.etapa === 'votar', 'stop'); await espera(20);
  b.joga('contesta', { id: a.e.voce.id, c: 1 }); c.joga('contesta', { id: a.e.voce.id, c: 1 }); await espera(20); [a, b, c].forEach(k => k.joga('pronto')); await ate(() => a.e.v?.etapa === 'pontos', 'pontos');
  assert.deepEqual([eu(a).placar, eu(b).placar, eu(c).placar], [45, 55, 0]); a.manda({ t: 'terminar' }); await fim('adedonha');

  await inicia('desenho', { voltas: 1, tempo: 120 }); for (let t = 0; t < 3; t++) {
    await ate(() => a.e.v?.etapa === 'escolher' && (t === 0 || a.e.v.artista !== ult), 'vez'); var ult = a.e.v.artista; await ate(() => [a, b, c].every(k => k.e.v.artista === ult), 'sinc');
    const art = [a, b, c].find(k => k.e.voce.id === ult), q = [a, b, c].filter(k => k !== art); assert(!q[0].e.v.escolhas); art.joga('escolhe', { i: 1 }); await ate(() => art.e.v.etapa === 'desenhar' && q[0].e.v.etapa === 'desenhar', 'desenhar');
    assert(q[0].e.v.palavra.includes('_')); art.joga('traco', { novo: true, c: 2, e: 8, p: [1, 2, 3, 4] }); art.joga('traco', { p: [5, 6] }); q[0].joga('traco', { novo: true, p: [9, 9] }); art.joga('traco', { p: ['x'] }); await ate(() => q[0].evs.filter(e => e.k === 'traco').length >= 2, 'traço chega');
    if (t === 0) { const i = [a, b, c].indexOf(q[1]); q[1].w.terminate(); const n = await volta(q[1]); await ate(() => n.evs.length, 'tela'); assert.deepEqual(n.evs[0].d, [{ c: 2, e: 8, p: [1, 2, 3, 4, 5, 6] }]); if (i === 0) a = n; else if (i === 1) b = n; else c = n; q[1] = n; }
    q[0].joga('palpite', { v: 'nada a ver' }); q.forEach(k => k.joga('palpite', { v: soLetras(art.e.v.palavra).toLowerCase() }));
  } await fim('desenho'); assert.deepEqual(a.e.jogadores.reduce((s, p) => s + p.placar, 0), 3 * (10 + 9 + 6));

  await inicia('duelo', { rodadas: 1, tempo: 150 }); [a, b, c].forEach((k, i) => { k.joga('traco', { novo: true, c: i, e: 8, p: [i, i] }); k.joga('pronto'); });
  for (let i = 1; i <= 3; i++) { await ate(() => [a, b, c].every(k => k.e.v?.etapa === 'votar' && k.e.v.i === i), 'duelo ' + i); const j = [a, b, c].find(k => !k.e.v.participa); await ate(() => j.evs.filter(e => e.k === 'duelo').length === i, 'desenhos'); j.joga('vota', { v: 0 }); } await fim('duelo'); assert.equal(a.e.jogadores.reduce((s, p) => s + p.placar, 0), 21);

  await inicia('forca', { rodadas: 3 }); for (let r = 1; r <= 3; r++) { await ate(() => [a, b, c].every(k => k.e.v?.n === r && k.e.v.etapa === 'jogar'), 'palavra ' + r); for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') [a, b, c].forEach(k => k.joga('letra', { l })); await ate(() => a.e.v?.parou, 'balões'); } await fim('forca');

  await inicia('cacapalavras', { rodadas: 1, nivel: 'dificil' }); const { g, pal } = a.e.v; assert.equal(g.length, 100);
  for (const { p } of pal) { const s = soLetras(p); for (let i = 0; i < 100; i++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]]) { const n = s.length - 1, X = i % 10 + dx * n, Y = Math.floor(i / 10) + dy * n; if (X < 0 || X > 9 || Y < 0 || Y > 9) continue; if ([...s].every((l, k) => g[i + k * (dy * 10 + dx)] === l)) (i % 2 ? a : b).joga('acha', { de: i, ate: Y * 10 + X }); } }
  await fim('cacapalavras'); assert.equal(a.e.jogadores.reduce((s, p) => s + p.placar, 0), 40);

  { const ps = a.e.jogadores, r = a.e.resultado.podio, m = [...ps].sort((x, y) => y.placar - x.placar); assert.equal(r[m[0].id], 1); if (m[1].placar < m[0].placar) assert.equal(r[m[1].id], 2); if (!m[2].placar) assert(!(m[2].id in r)); console.log('ok: pódio e ranking', ps.map(p => p.nome + ' ' + p.ranking).join(', ')); }
  await inicia('bingo', { modo: 'cheia', ritmo: 6 }); await espera(400); assert(a.e.v.espera && !a.e.v.saiu.length, 'globo espera o dono'); b.joga('iniciar'); await espera(50); assert(a.e.v.espera, 'só o dono libera'); const dd = await cli({ t: 'entrar', nome: 'Duda', codigo: cod }); assert.equal(dd.e.v.cart.length, 25, 'quem chega antes ganha cartela'); dd.manda({ t: 'sair' }); a.joga('iniciar'); await ate(() => a.e.v.saiu.length, 'sorteio começa'); const cart = b.e.v.cart; assert.equal(new Set(cart).size, 25); b.joga('bingo'); await ate(() => b.msgs.some(m => m.t === 'aviso' && m.msg.startsWith('Ainda não')), 'bingo falso');
  [a, b, c].forEach(k => k.w.terminate()); await espera(400); a = await volta(a); const n1 = a.e.v.saiu.length; await ate(() => a.e.v.saiu.length > n1 + 1, 'retoma'); b = await volta(b); assert.deepEqual(b.e.v.cart, cart); await ate(() => b.evs.some(e => e.k === 'perdidos'), 'perdidos'); console.log('ok: todos saíram, a sala esperou e continuou');
  await ate(() => a.e.v.saiu.length === 75, '75 bolas'); assert.equal(b.e.v.marc.length, 0, 'nada se marca sozinho'); a.e.v.cart.filter(Boolean).forEach(n => a.joga('marca', { n })); a.joga('bingo'); await fim('bingo (só quem marca ganha)'); assert.equal(a.e.resultado.vencedores[0], a.e.voce.id);
  c = await volta(c);
  // jogos de mesa: três robôs jogam rodadas inteiras; a soma de peças e cartas tem que fechar
  for (const [jogo, op, passo] of [['domino', { rodadas: 3 }, k => { const v = k.e.v; if (v.compra) return k.joga('compra'); const i = v.mao.findIndex(p => p.l.length); if (i >= 0) k.joga('peca', { i, lado: v.mao[i].l.at(-1) }); }],
    ['cartas', { rodadas: 3 }, k => { const v = k.e.v; if (v.pega) k.joga('pega'); if (v.comprou) return k.joga('passa'); if (v.grita && Math.random() < .5) k.joga('grita'); const i = v.mao.findIndex(p => p.ok); i >= 0 ? k.joga('carta', { i, naipe: 2 }) : k.joga('compra'); }]]) {
    await inicia(jogo, op); const visto = new Set(), t0 = Date.now();
    while (a.e.fase === 'jogo' && Date.now() - t0 < 60000) { for (const k of [a, b, c]) { const v = k.e.v; if (v?.minha && !visto.has(k.e)) { visto.add(k.e); passo(k); } if (v && jogo === 'domino') { for (let i = 1; i < v.mesa.length; i++) assert.equal(v.mesa[i - 1][1], v.mesa[i][0]); assert.equal(v.mesa.length + v.monte + v.ordem.reduce((s, o) => s + o.n, 0), 28); } } await espera(2); }
    await fim(jogo); assert(a.e.resultado.vencedores.length);
  } a.w.terminate(); await ate(() => b.e.voce.dono, 'troca de dono'); await ate(() => b.e.jogadores.length === 2, 'lugar expira', 20000); console.log('ok: comando passa e lugar vence depois do prazo');
  console.log('Tudo certo.');
})().then(() => { srv.kill(); process.exit(0); }, e => { console.error(e); srv.kill(); process.exit(1); });
