Jogo.duelo = {
  monta(raiz) {
    this.dica = el('p', 'dica'); this.tema = el('h2'); this.pr = new Prancheta(); this.ok = el('button', 'forte'); this.ok.onclick = () => joga('pronto');
    this.par = el('div', 'par'); this.lados = [0, 1].map(i => { const d = el('div'), p = new Prancheta(), b = el('button', '', 'Este!'), n = el('b'), x = el('button', 'texto', 'Denunciar'); x.onclick = () => abrePessoa({ lado: i }); b.onclick = () => joga('vota', { v: i }); d.append(p.raiz, b, n, x); this.par.append(d); return { p, b, n, x }; });
    raiz.append(this.dica, this.tema, this.pr.raiz, this.par, this.ok);
  },
  atualiza(v, E) {
    const des = v.etapa === 'desenhar'; this.tema.textContent = `Tema: ${v.tema}`;
    this.dica.textContent = des ? `Rodada ${v.n} de ${v.de}. ${v.pronto ? 'Esperando os outros…' : 'Desenhe o tema!'}` : `X1 ${v.i} de ${v.total}. ` + (v.etapa === 'placar' ? 'Resultado!' : v.participa ? 'Seu desenho está neste X1. A turma está votando.' : 'Qual é o melhor?');
    this.pr.raiz.hidden = !des; this.pr.libera(des && !v.pronto); this.ok.hidden = !des; this.ok.disabled = v.pronto; this.ok.textContent = v.pronto ? `Prontos: ${v.prontos.length} de ${E.jogadores.filter(p => p.joga).length}` : 'Terminei'; this.par.hidden = des;
    if (!des) this.lados.forEach((l, i) => { l.x.hidden = v.meus[i]; l.p.raiz.classList.toggle('oculto', v.oculto[i]); l.b.hidden = v.participa || v.etapa !== 'votar'; l.b.setAttribute('aria-pressed', v.voto === i); l.n.textContent = v.nomes ? `${v.nomes[i]}: ${plural(v.cont[i], 'voto', 'votos')}` : ''; });
  },
  evento(m) { if (m.k === 'tela') this.pr.poe(m.d); else if (m.k === 'duelo') { this.lados[0].p.poe(m.a); this.lados[1].p.poe(m.b); } },
};
