{
  const G = [-1, 0, 1], P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]] };
  P[0] = []; P[5] = [...P[4], [0, 0]]; P[6] = [...P[4], [-1, 0], [1, 0]]; P[7] = [...P[6], [0, 0]]; P[8] = [...P[6], [0, -1], [0, 1]]; P[9] = [...P[8], [0, 0]];
  const l4 = y => [-1.2, -.4, .4, 1.2].map(x => [x, y]); P[10] = [...l4(-1), [-.4, 0], [.4, 0], ...l4(1)]; P[11] = [...l4(-1), [-.8, 0], [0, 0], [.8, 0], ...l4(1)]; P[12] = G.flatMap(l4);
  const CORES = ['', '#1668d6', '#137a4c', '#cf3a2c', '#7b3fc4', '#b34d00', '#1a1f55', '#00707a', '#a0237a', '#4d5a00', '#8a4b1c', '#3f4a9a', '#b0203a'];
  const metade = (n, x, y) => P[n].map(([a, b]) => `<circle cx="${x + a * 9}" cy="${y + b * 9}" r="${n > 9 ? 3.1 : 3.9}" fill="${CORES[n]}"/>`).join('');
  // peça deitada (bucha fica em pé, como na mesa de verdade)
  const peca = ([a, b], pe) => pe ? `<svg viewBox="0 0 34 66" class="pe" role="img" aria-label="${a} e ${b}"><rect x="1" y="1" width="32" height="64" rx="6"/><path d="M6 33h22"/>${metade(a, 17, 17)}${metade(b, 17, 49)}</svg>`
    : `<svg viewBox="0 0 66 34" role="img" aria-label="${a} e ${b}"><rect x="1" y="1" width="64" height="32" rx="6"/><path d="M33 6v22"/>${metade(a, 17, 17)}${metade(b, 49, 17)}</svg>`;
  Jogo.domino = {
    monta(raiz) { this.dica = el('p', 'dica'); this.gente = el('div', 'gente'); this.mesa = el('div', 'mesadom'); this.diz = el('p', 'diz'); this.vez = el('p', 'vez'); this.vez.setAttribute('role', 'status'); this.acao = el('div', 'opcoes'); this.mao = el('div', 'maodom'); this.res = el('section', 'papel'); this.sel = null; raiz.append(this.dica, this.gente, this.mesa, this.diz, this.vez, this.acao, this.mao, this.res); },
    atualiza(v, E, a) {
      const joga1 = (i, lado) => { this.sel = null; joga('peca', { i, lado }); };
      if (!a || a.vez !== v.vez || a.mesa.length !== v.mesa.length) this.sel = null; if (v.minha && !a?.minha) navigator.vibrate?.(80);
      const fim = v.etapa === 'mostrar'; this.dica.textContent = `Rodada ${v.n} de ${v.de}. Monte: ${v.monte}. Pontas: ${v.pontas.join(' e ')}`; gente(this.gente, v, 'peça', 'peças');
      if (!a || a.mesa.length !== v.mesa.length || a.n !== v.n) { this.mesa.innerHTML = v.mesa.map(p => peca(p, p[0] === p[1])).join(''); }
      this.diz.textContent = v.diz.slice(-3).join(' · '); this.vez.textContent = fim ? '' : v.minha ? (v.compra ? 'Sua vez! Nada encaixa: compre.' : 'Sua vez! Toque em uma peça.') : `Vez de ${nomeDe(v.vez)}`; this.vez.classList.toggle('eu', v.minha); this.mao.classList.toggle('minha-vez', v.minha);
      const s = this.sel != null && v.mao[this.sel]; this.acao.replaceChildren();
      if (v.compra) { const b = el('button', 'forte', 'Comprar do monte'); b.onclick = () => joga('compra'); this.acao.append(b); }
      if (s) for (const l of [0, 1]) { const b = el('button', 'forte meio', `${l ? 'Direita' : 'Esquerda'} (${v.pontas[l]})`); b.onclick = () => joga1(this.sel, l); this.acao.append(b); }
      this.mao.replaceChildren(...v.mao.map(({ p, l }, i) => { const b = el('button', 'pc' + (this.sel === i ? ' sel' : '')); b.innerHTML = peca(p, true); b.disabled = !l.length; b.onclick = () => { if (l.length > 1 && v.pontas[0] !== v.pontas[1]) { this.sel = i; this.atualiza(v, E, v); } else joga1(i, l[0]); }; return b; }));
      this.mao.hidden = fim; resultadoRodada(this.res, v.res, 'ponto na mão', 'pontos na mão');
    },
  };
}
