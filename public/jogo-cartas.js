{
  // Naipes próprios: cor + forma, para quem não distingue bem as cores
  const NOMES = ['Azul', 'Coral', 'Verde', 'Roxo'], CORES = ['#1668d6', '#d2402f', '#137a4c', '#7b3fc4'];
  const FORMA = [c => `<circle cx="32" cy="48" r="23" fill="${c}"/>`, c => `<path d="M32 22l27 48H5z" fill="${c}"/>`, c => `<rect x="10" y="26" width="44" height="44" rx="6" fill="${c}"/>`, c => `<path d="M32 18l27 30-27 30L5 48z" fill="${c}"/>`];
  const TXT = { pula: '»', volta: '⇄', cor: '?' }, DIZ = { pula: 'pula a vez', volta: 'inverte', cor: 'troca a cor', '+2': 'mais 2', '+4': 'mais 4' };
  const desenho = (k, naipe) => { const c = k.c >= 0 ? k.c : naipe, t = TXT[k.v] || k.v, n = `${DIZ[k.v] || k.v}${c >= 0 ? ' ' + NOMES[c] : ''}`;
    const meio = c >= 0 ? FORMA[c](CORES[c]) : CORES.map((x, i) => `<rect x="${i % 2 ? 33 : 9}" y="${i > 1 ? 49 : 25}" width="22" height="22" rx="5" fill="${x}"/>`).join('');
    return `<svg viewBox="0 0 64 96" role="img" aria-label="${n}"><rect x="1" y="1" width="62" height="94" rx="10" fill="#fff" stroke="${c >= 0 ? CORES[c] : '#1a1f55'}" stroke-width="2"/>${meio}<text x="32" y="${c === 1 && k.c >= 0 ? 65 : 58}" class="gr">${t}</text><text x="6" y="17" class="pq" fill="${c >= 0 ? CORES[c] : '#1a1f55'}">${t}</text></svg>`; };
  Jogo.cartas = {
    monta(raiz) { this.dica = el('p', 'dica'); this.gente = el('div', 'gente'); this.centro = el('div', 'centro'); this.diz = el('p', 'diz'); this.vez = el('p', 'vez'); this.vez.setAttribute('role', 'status'); this.acao = el('div', 'opcoes'); this.mao = el('div', 'maocartas'); this.res = el('section', 'papel'); this.sel = null; raiz.append(this.dica, this.gente, this.centro, this.diz, this.vez, this.acao, this.mao, this.res); },
    atualiza(v, E, a) {
      if (!a || a.vez !== v.vez || a.mao.length !== v.mao.length) this.sel = null; if (v.minha && !a?.minha) navigator.vibrate?.(80);
      const fim = v.etapa === 'mostrar'; this.dica.textContent = `Rodada ${v.n} de ${v.de}. Sentido: ${v.sentido === 1 ? '→' : '←'}`; gente(this.gente, v, 'carta', 'cartas');
      const monte = el('button', 'monte', v.pena ? `Comprar ${v.pena}` : 'Comprar'); monte.disabled = !v.minha || v.comprou; monte.onclick = () => joga('compra');
      const t = el('div', 'topo-carta'); t.innerHTML = desenho(v.topo, v.naipe); const cor = el('b', '', `Cor: ${NOMES[v.naipe]}`); this.centro.replaceChildren(monte, t, cor);
      this.diz.textContent = v.diz.slice(-3).join(' · '); this.vez.textContent = fim ? '' : v.minha ? (v.pena ? `Sua vez! Compre ${v.pena}${v.mao.some(k => k.ok) ? ' ou jogue outra + em cima' : ''}.` : 'Sua vez!') : `Vez de ${nomeDe(v.vez)}`; this.vez.classList.toggle('eu', v.minha); this.mao.classList.toggle('minha-vez', v.minha);
      const bt = (txt, f, c = '') => { const b = el('button', c, txt); b.onclick = f; this.acao.append(b); return b; }; this.acao.replaceChildren();
      if (!fim) {
        if (this.sel != null) NOMES.forEach((n, i) => { bt(n, () => { const s = this.sel; this.sel = null; joga('carta', { i: s, naipe: i }); }).style.cssText = `background:${CORES[i]};color:#fff`; });
        if (v.comprou) bt('Passar', () => joga('passa'));
        if (v.grita) bt('Última carta!', () => joga('grita'), 'forte meio');
        if (v.pega) bt(`Pegar ${nomeDe(v.pega)}!`, () => joga('pega'), 'pegar');
      }
      this.mao.hidden = fim; this.mao.replaceChildren(...v.mao.map((k, i) => { const b = el('button', 'ct' + (this.sel === i ? ' sel' : '')); b.innerHTML = desenho(k, -1); b.disabled = !k.ok; b.onclick = () => { if (k.c === -1) { this.sel = i; this.atualiza(v, E, v); } else joga('carta', { i }); }; return b; }));
      resultadoRodada(this.res, v.res, 'carta', 'cartas');
    },
  };
}
