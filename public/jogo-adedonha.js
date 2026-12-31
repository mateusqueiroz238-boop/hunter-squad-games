Jogo.adedonha = {
  monta(raiz) {
    this.raiz = raiz; this.n = 0; this.topo = el('div', 'linha'); this.corpo = el('div', 'mesa'); raiz.append(this.topo, this.corpo);
  },
  // a internet caiu e voltou: reenvia o que foi digitado enquanto isso
  voltou() { this.corpo.querySelectorAll('.campos input').forEach((x, i) => joga('escreve', { c: i, v: x.value })); },
  atualiza(v, E, a) {
    const txt = el('div'); txt.append(el('b', '', `Rodada ${v.n} de ${v.de}`), el('p', '', v.etapa === 'escrever' ? `Tudo começando com ${v.letra}` : v.etapa === 'votar' ? (v.parou ? `STOP de ${v.parou}! ` : 'Tempo! ') + 'Conteste o que não vale.' : 'Pontos da rodada'));
    const l = el('div', 'letrona', v.letra); this.topo.replaceChildren(txt, l);
    if (v.etapa === 'escrever') {
      if (this.n === v.n) return; // não mexe nos campos enquanto a pessoa digita
      this.n = v.n; this.espera = {};
      const f = el('form', 'papel campos');
      v.cats.forEach((c, i) => { const r = el('label', '', c), x = el('input'); x.maxLength = 30; x.autocomplete = 'off'; x.value = v.minhas[i] || ''; x.enterKeyHint = 'next';
        const manda1 = () => { clearTimeout(this.espera[i]); delete this.espera[i]; joga('escreve', { c: i, v: x.value }); };
        x.oninput = () => { clearTimeout(this.espera[i]); this.espera[i] = setTimeout(manda1, 300); }; x.onchange = manda1;
        x.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); f.querySelectorAll('input')[i + 1]?.focus(); } }; r.append(x); f.append(r); });
      const b = el('button', 'bingo', 'STOP!'); b.type = 'button'; b.onclick = () => { f.querySelectorAll('input').forEach((x, i) => joga('escreve', { c: i, v: x.value })); joga('stop'); };
      this.corpo.replaceChildren(f, b); return;
    }
    this.n = 0;
    const votar = v.etapa === 'votar', secoes = v.quadro.map((q, c) => { const s = el('section', 'papel'); s.append(el('h2', '', v.cats[c]));
      if (!q.length) s.append(el('p', '', 'Ninguém respondeu.'));
      q.forEach(r => { const d = el('div', 'resp' + (r.ok ? '' : ' x')), t = el('div'); t.append(el('div', 't', r.t), el('small', '', r.nome + (r.letraErrada ? ', letra errada' : r.votos ? `, ${plural(r.votos, 'contestação', 'contestações')}` : ''))); d.append(t);
        if (!votar) d.append(el('span', 'p', '+' + r.p)); else if (r.id !== E.voce.id && !r.letraErrada) { const b = el('button', '', r.meu ? 'Contestado' : 'Contestar'); b.setAttribute('aria-pressed', r.meu); b.onclick = () => joga('contesta', { id: r.id, c }); d.append(b); }
        s.append(d); }); return s; });
    this.corpo.replaceChildren(...secoes);
    if (votar) { const foi = v.prontos.includes(E.voce.id), b = el('button', 'forte', foi ? `Esperando os outros (${v.prontos.length} de ${E.jogadores.filter(p => p.joga).length})` : 'Conferi tudo'); b.disabled = foi; b.onclick = () => joga('pronto'); this.corpo.append(b); }
    if (a && a.etapa !== v.etapa) scrollTo(0, 0);
  },
};
