Jogo.cacapalavras = {
  cores: ['#0b63c5', '#c62839', '#0b7a4b', '#6b3fa0', '#b04a00', '#00707a', '#a0237a', '#4d5a00', '#70452a', '#4a4f6a', '#8a1f3c', '#2f6b1f', '#5a3aa8', '#7a5a00', '#1f5f8a'],
  monta(raiz) {
    this.dica = el('p', 'dica'); this.q = el('div', 'quadro'); this.p = el('div', 'palavras'); raiz.append(this.dica, this.q, this.p); this.g = ''; this.ini = null;
    const casa = e => { const i = document.elementFromPoint(e.clientX, e.clientY)?.closest('.quadro i'); return i ? +i.dataset.i : null; };
    // arraste da primeira à última letra, ou toque em uma e depois na outra
    this.q.onpointerdown = e => { const c = casa(e); if (c == null) return; this.q.setPointerCapture(e.pointerId); if (this.ini != null && this.toque && c !== this.ini) { this.manda(c); return; } this.ini = c; this.pos = c; this.toque = false; this.arrasta = true; this.pinta(); };
    this.q.onpointermove = e => { if (!this.arrasta) return; const c = casa(e); if (c != null && c !== this.pos) { this.pos = c; this.pinta(); } };
    this.q.onpointerup = () => { if (!this.arrasta) return; this.arrasta = false; if (this.pos === this.ini) this.toque = true; else this.manda(this.pos); };
    this.q.onpointercancel = () => { this.arrasta = false; this.ini = null; this.pinta(); };
  },
  manda(c) { joga('acha', { de: this.ini, ate: c }); this.ini = null; this.toque = this.arrasta = false; this.pinta(); },
  pinta() {
    const s = new Set(); if (this.ini != null) { const t = 10, a = this.ini, b = this.pos, X = b % t - a % t, Y = Math.floor(b / t) - Math.floor(a / t), n = Math.max(Math.abs(X), Math.abs(Y)); s.add(a); if (!X || !Y || Math.abs(X) === Math.abs(Y)) for (let i = 0; i <= n; i++) s.add(a + i * (Math.sign(Y) * t + Math.sign(X))); }
    [...this.q.children].forEach((x, i) => x.classList.toggle('s', s.has(i)));
  },
  atualiza(v, E) {
    const cor = id => this.cores[Math.max(0, E.jogadores.findIndex(p => p.id === id)) % 15];
    this.dica.textContent = `Quadro ${v.n} de ${v.de}: ${v.tema}` + (v.etapa === 'mostrar' ? '. Próximo já vem!' : '');
    if (this.g !== v.g) { this.g = v.g; this.ini = null; this.q.replaceChildren(...[...v.g].map((l, i) => { const x = el('i', '', l); x.dataset.i = i; return x; })); }
    v.pal.forEach(p => p.casas?.forEach(c => { const x = this.q.children[c]; x.classList.add('f'); x.style.setProperty('--k', cor(p.por)); }));
    this.p.replaceChildren(...v.pal.map(p => { const s = el('span', p.por ? 'f' : '', p.p); if (p.por) { s.style.setProperty('--k', cor(p.por)); s.title = nomeDe(p.por); } return s; }));
  },
};
