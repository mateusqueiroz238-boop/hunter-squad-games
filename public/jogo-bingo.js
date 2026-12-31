{
  const LETRAS = 'BINGO', letra = n => LETRAS[Math.floor((n - 1) / 15)], cor = n => `--c:var(--c${letra(n)})`;
  const cartela = (alvo, cart, clica) => alvo.replaceChildren(...[...LETRAS].map(l => { const c = el('div', 'cab', l); c.style = `--c:var(--c${l})`; return c; }),
    ...cart.map(n => { const b = el(clica && n ? 'button' : 'div', 'casa' + (n ? '' : ' livre m')); b.append(el('span', '', n || 'LIVRE')); if (n) b.dataset.n = n; return b; }));
  // Globo do bingo: gaiola girando, bolinhas com física simples e a bola sorteada saindo pela calha
  const CORES = ['#1668d6', '#cf3a2c', '#7b3fc4', '#137a4c', '#b34d00'], R = 74, CX = 100, CY = 84, r = 11;
  class Globo {
    constructor() {
      this.c = el('canvas', 'globo'); this.c.width = 400; this.c.height = 420; this.c.setAttribute('aria-hidden', 'true'); this.x = this.c.getContext('2d');
      this.b = Array.from({ length: 18 }, (_, i) => ({ x: Math.cos(i * 2.4) * 4 * Math.sqrt(i) * 3, y: Math.sin(i * 2.4) * 4 * Math.sqrt(i) * 3, vx: 0, vy: 0, k: i % 5 }));
      this.giro = 0; this.sai = null; this.ate = 0; this.quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (let i = 0; i < 90; i++) this.passo(.6); this.pinta(); if (!this.quieto) this.roda();
    }
    roda() { this.raf = requestAnimationFrame(t => { const d = Math.min(2, (t - (this.t || t)) / 16.7); this.t = t; const v = t < this.ate ? 2.2 : .8; this.giro += .02 * v * d; this.passo(v, d); this.pinta(t); this.roda(); }); }
    para() { cancelAnimationFrame(this.raf); }
    solta(n) { const t = performance.now(); this.ate = t + 700; this.sai = { t: t + 350, k: Math.floor((n - 1) / 15), n }; } // gira mais forte e solta a bola
    restam(n) { this.b.length = Math.min(this.b.length, n); }
    passo(v, d = 1) {
      const L = R - r - 2;
      for (const b of this.b) { b.vy += .22 * d; const q = Math.hypot(b.x, b.y);
        if (q > L * .6 && b.x > -25 && b.y > -8) { const f = .16 + .1 * v; b.vx += b.y / q * f * d; b.vy -= b.x / q * f * d; } // a parede sobe com as bolas; lá em cima elas caem
        b.vx *= .97; b.vy *= .97; b.x += b.vx * d; b.y += b.vy * d; }
      for (let i = 0; i < this.b.length; i++) for (let j = 0; j < i; j++) { const a = this.b[i], b = this.b[j], dx = a.x - b.x, dy = a.y - b.y, q = Math.hypot(dx, dy) || .01; if (q >= r * 2) continue;
        const nx = dx / q, ny = dy / q, e = (r * 2 - q) / 2; a.x += nx * e; a.y += ny * e; b.x -= nx * e; b.y -= ny * e; const w = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (w < 0) { const p = w * .85; a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny; } }
      for (const b of this.b) { const q = Math.hypot(b.x, b.y); if (q > L) { const nx = b.x / q, ny = b.y / q, w = b.vx * nx + b.vy * ny; b.x = nx * L; b.y = ny * L; if (w > 0) { b.vx -= 1.5 * w * nx; b.vy -= 1.5 * w * ny; } } }
    }
    bolinha(x, y, q, k, n) {
      const c = this.x, g = c.createRadialGradient(x - q * .35, y - q * .4, q * .1, x, y, q); g.addColorStop(0, '#fff'); g.addColorStop(.35, CORES[k]); g.addColorStop(1, CORES[k]);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, q * .52, 0, 7); c.fill();
      if (n) { c.fillStyle = '#1a1f55'; c.font = `800 ${q * .8}px Baloo, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + 1); }
    }
    pinta(t = 0) {
      const c = this.x; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 200, 210); c.lineCap = 'round';
      const ouro = c.createLinearGradient(20, 0, 180, 0); ouro.addColorStop(0, '#c97a12'); ouro.addColorStop(.35, '#ffe07a'); ouro.addColorStop(.7, '#f0a52a'); ouro.addColorStop(1, '#b96a10'); c.strokeStyle = ouro;
      c.lineWidth = 7; c.beginPath(); c.moveTo(22, CY); c.lineTo(10, 200); c.moveTo(22, CY); c.lineTo(48, 200); c.moveTo(178, CY); c.lineTo(190, 200); c.moveTo(178, CY); c.lineTo(152, 200); c.moveTo(8, 201); c.lineTo(192, 201); c.stroke();
      const grade = frente => { c.lineWidth = frente ? 2.4 : 1.5; c.globalAlpha = frente ? 1 : .45;
        for (let i = 0; i < 5; i++) { const a = (this.giro + i * Math.PI / 5) % Math.PI, h = Math.cos(a) * R; c.beginPath(); c.ellipse(CX, CY, R, Math.abs(h), 0, frente === h > 0 ? 0 : Math.PI, frente === h > 0 ? Math.PI : Math.PI * 2); c.stroke(); }
        if (frente) for (const k of [-.55, 0, .55]) { c.beginPath(); c.ellipse(CX + k * R, CY, 5, Math.sqrt(1 - k * k) * R, 0, Math.PI / 2, Math.PI * 1.5); c.stroke(); } c.globalAlpha = 1; };
      c.fillStyle = '#8fb4ff26'; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.fill(); grade(false);
      for (const b of this.b) this.bolinha(CX + b.x, CY + b.y, r, b.k);
      grade(true); c.lineWidth = 5; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.stroke(); c.fillStyle = '#f0a52a'; for (const x of [22, 178]) { c.beginPath(); c.arc(x, CY, 9, 0, 7); c.fill(); }
      c.lineWidth = 5; c.beginPath(); c.moveTo(88, 172); c.lineTo(166, 192); c.stroke(); // calha
      if (this.sai && t >= this.sai.t) { const p = Math.min(1, (t - this.sai.t) / 650), cai = Math.min(1, p / .35), rola = Math.max(0, (p - .35) / .65); this.bolinha(CX + rola * 56, CY + R - 6 + cai * 7 + rola * 14.5, 10 + rola * 3, this.sai.k, this.sai.n); }
    }
  }
  Jogo.bingo = {
    voz: false,
    monta(raiz) {
      const s = el('section', 'sorteio'), d = el('div', 'anteriores'); this.bola = el('div', 'bola', '…'); this.bola.setAttribute('aria-live', 'polite'); this.cont = el('span'); this.ult = el('div', 'ultimas'); d.append(this.cont, this.ult); d.prepend(this.bola); this.globo = new Globo(); s.append(this.globo.c, d); clearTimeout(this.espera); this.ultimo = undefined;
      this.cart = el('section', 'cartela'); this.cart.onclick = e => { const b = e.target.closest('[data-n]'); if (b) joga('marca', { n: +b.dataset.n }); }; this.feita = false;
      const b = el('button', 'bingo', 'BINGO!'); b.onclick = () => joga('bingo'); this.grito = b;
      this.sala = el('section', 'papel espera-bingo');
      const chave = (t, f) => { const l = el('label', 'chave'), i = el('input'); i.type = 'checkbox'; i.onchange = () => f(i.checked); l.append(i, el('span', '', t)); return [l, i]; };
      const [l2, voz] = chave('Cantar os números em voz alta', v => { this.voz = v; if (v) fala('Voz ligada'); }); voz.checked = this.voz;
      const det = el('details', 'papel'); this.painel = el('div', 'painel'); det.append(el('summary', '', 'Números que já saíram'), this.painel);
      raiz.append(this.sala, s, this.cart, b, l2, det);
    },
    atualiza(v, E, a) {
      this.sala.hidden = !v.espera; this.grito.hidden = v.espera;
      if (v.espera) {
        const on = E.jogadores.filter(p => p.online), dono = E.voce.dono, gente = el('div', 'palavras'); gente.append(...on.map(p => el('span', '', p.nome)));
        this.sala.replaceChildren(el('h2', '', dono ? 'Todo mundo já entrou?' : 'Esperando o sorteio'), el('p', '', dono ? `${plural(on.length, 'pessoa na sala', 'pessoas na sala')}. Quando todos estiverem aqui, libere o globo.` : `${E.jogadores.find(p => p.dono)?.nome ?? 'O dono da sala'} vai liberar o globo quando todos entrarem.`), gente);
        const cv = el('button', '', 'Convidar amigos'); cv.onclick = () => $('bConvidar').click(); this.sala.append(cv);
        if (dono) { const b = el('button', 'forte', 'Iniciar o sorteio'); b.onclick = () => joga('iniciar'); this.sala.append(b); }
      }
      if (!this.feita) { cartela(this.cart, v.cart, true); this.feita = true; }
      this.cart.querySelectorAll('[data-n]').forEach(b => { const m = v.marc.includes(+b.dataset.n); b.classList.toggle('m', m); b.setAttribute('aria-pressed', m); });
      const s = v.saiu, u = s.at(-1);
      if (!u) this.mostra(s);
      if (u === this.ultimo) return;
      const primeira = this.ultimo === undefined; this.ultimo = u || 0; this.globo.restam(75 - s.length);
      clearTimeout(this.espera);
      if (!u) return this.mostra(s);
      // o número só aparece depois que a bola sai do globo; quem acabou de voltar vê na hora
      if (primeira || this.globo.quieto || document.hidden) this.mostra(s); else { this.globo.solta(u); this.espera = setTimeout(() => this.mostra(s), 1000); }
    },
    mostra(s) {
      const u = s.at(-1);
      if (u) { this.bola.style = cor(u); this.bola.replaceChildren(el('small', '', letra(u)), String(u)); this.bola.classList.remove('nova'); void this.bola.offsetWidth; this.bola.classList.add('nova'); if (this.voz) fala(`${letra(u)}, ${u}`); }
      this.cont.textContent = s.length ? `Bola ${s.length} de 75` : (E.v?.espera ? 'Aguardando o dono' : 'O sorteio já vai começar');
      this.ult.replaceChildren(...s.slice(-5, -1).reverse().map(n => { const b = el('b', '', n); b.style = cor(n); return b; }));
      this.painel.replaceChildren(...Array.from({ length: 75 }, (_, i) => { const x = el('i', s.includes(i + 1) ? 's' : '', i + 1); x.style = cor(i + 1); return x; }));
    },
    desmonta() { clearTimeout(this.espera); this.globo.para(); },
    evento(m) { if (m.k === 'perdidos') recado(m.n.length === 1 ? `Você voltou! Saiu 1 número, confira.` : `Você voltou! Saíram ${m.n.length} números, confira a lista.`, 7000); },
    fim(alvo, r) { if (!r.cartela) return alvo.replaceChildren(el('p', '', 'Ninguém gritou bingo.')); const c = el('div', 'cartela mini'); cartela(c, r.cartela, false); r.casas.forEach(i => c.children[5 + i].classList.add('g')); alvo.append(el('p', '', `Bingo com ${r.bolas} bolas!`), c); },
  };
}
