Jogo.desenho = {
  monta(raiz) {
    this.dica = el('p', 'dica'); this.masc = el('div', 'mascara'); this.esc = el('div', 'opcoes'); this.pr = new Prancheta(); this.chat = el('div', 'papel chat'); this.chat.setAttribute('aria-live', 'polite');
    this.f = el('form', 'lado'); const x = el('input'); x.placeholder = 'Seu palpite'; x.maxLength = 40; x.autocomplete = 'off'; x.setAttribute('aria-label', 'Seu palpite'); this.f.append(x, el('button', '', 'Enviar'));
    this.f.onsubmit = e => { e.preventDefault(); if (x.value.trim()) joga('palpite', { v: x.value }); x.value = ''; };
    this.den = el('button', 'texto', 'Denunciar desenho');
    raiz.append(this.dica, this.masc, this.esc, this.pr.raiz, this.den, this.f, this.chat);
  },
  atualiza(v, E) {
    const eu = v.artista === E.voce.id;
    this.dica.textContent = v.etapa === 'escolher' ? (eu ? 'Sua vez! Escolha o que desenhar:' : `${v.nomeArtista} está escolhendo a palavra…`) : v.etapa === 'mostrar' ? `Era "${v.palavra}"! ${plural(v.acertos.length, 'pessoa acertou', 'pessoas acertaram')}.` : eu ? 'Desenhe, sem escrever a palavra:' : v.sabe ? 'Você acertou!' : `${v.nomeArtista} está desenhando`;
    this.masc.textContent = v.etapa === 'desenhar' ? v.palavra : ''; this.masc.hidden = v.etapa !== 'desenhar';
    this.esc.replaceChildren(...(v.escolhas || []).map((p, i) => { const b = el('button', '', p); b.onclick = () => joga('escolhe', { i }); return b; })); this.esc.hidden = !v.escolhas;
    this.den.hidden = eu || v.etapa === 'escolher'; this.den.onclick = () => abrePessoa({ id: v.artista }); this.pr.raiz.classList.toggle('oculto', !!E.jogadores.find(p => p.id === v.artista)?.bloq);
    this.pr.libera(eu && v.etapa === 'desenhar'); this.f.hidden = eu || v.sabe || v.etapa !== 'desenhar';
    this.chat.replaceChildren(...v.chat.map(m => { const p = el('p', m.ok ? 'ok' : ''); if (m.ok) p.textContent = `${m.nome} acertou!`; else p.append(el('b', '', m.nome + ': '), m.t); return p; })); this.chat.scrollTop = 1e6;
  },
  evento(m) { if (m.k === 'traco') this.pr.traco(m); else if (m.k === 'desfaz') this.pr.desfaz(); else if (m.k === 'tela') this.pr.poe(m.d); },
};
