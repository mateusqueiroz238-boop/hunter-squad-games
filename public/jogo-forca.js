Jogo.forca = {
  monta(raiz) {
    this.dica = el('p', 'dica'); this.bal = el('div', 'baloes'); this.pal = el('div', 'palavra'); this.msg = el('p', 'dica'); this.msg.setAttribute('role', 'status'); this.tec = el('div', 'teclas'); this.outros = el('section', 'papel');
    this.tec.append(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => { const b = el('button', '', l); b.onclick = () => joga('letra', { l }); return b; }));
    const cores = ['cB', 'cI', 'cN', 'cG', 'cO', 'ouro'];
    this.bal.innerHTML = cores.map(c => `<svg viewBox="0 0 44 104" aria-hidden="true"><path d="M22 56c-5 12 5 22 0 46" fill="none" stroke="var(--texto)" stroke-width="2"/><g class="b"><ellipse cx="22" cy="28" rx="20" ry="26" fill="var(--${c})"/><path d="M22 52l-5 7h10z" fill="var(--${c})"/><ellipse cx="15" cy="18" rx="4" ry="7" fill="#fff" opacity=".6"/></g></svg>`).join('');
    raiz.append(this.dica, this.bal, this.pal, this.msg, this.tec, this.outros);
  },
  atualiza(v) {
    this.dica.textContent = `Palavra ${v.n} de ${v.de}. Dica: ${v.tema}`; const resta = v.max - v.erradas.length;
    this.bal.querySelectorAll('svg').forEach((s, i) => { s.classList.toggle('foi', i >= resta); s.querySelector('.b').style.display = i >= resta ? 'none' : ''; });
    // uma caixa por palavra, para "Rio Grande do Sul" não quebrar no meio de "Grande"
    const partes = [[]]; for (const l of v.letras) l === ' ' ? partes.push([]) : partes.at(-1).push(el('i', l === '-' ? 'e' : '', l === '_' ? '\u00a0' : l));
    this.pal.replaceChildren(...partes.map(p => { const s = el('span'); s.append(...p); return s; }));
    this.msg.textContent = v.ganhou ? 'Você acertou!' : v.parou ? 'Seus balões acabaram.' : v.etapa === 'mostrar' ? 'O tempo acabou.' : plural(resta, 'balão sobrando', 'balões sobrando');
    this.tec.hidden = v.parou || v.etapa !== 'jogar';
    this.tec.querySelectorAll('button').forEach(b => { const c = v.certas.includes(b.textContent), e = v.erradas.includes(b.textContent); b.className = c ? 'c' : e ? 'e' : ''; b.disabled = c || e; });
    this.outros.hidden = !v.outros.length; this.outros.replaceChildren(...v.outros.map(o => { const p = el('p'); p.append(el('b', '', o.nome), o.ok ? ' já acertou!' : o.baloes ? `: ${plural(o.baloes, 'balão', 'balões')}` : ' ficou sem balões'); return p; }));
  },
};
