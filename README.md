# Hunter Squad Games

Jogos em sala para até 15 pessoas. Quem sai da tela (ou perde a internet) tem o lugar guardado por 10 minutos e volta para a mesma partida.

## Testar no computador
Instale o Node.js (versão 20 ou mais nova). Depois, nesta pasta:

    npm install
    npm start

Abra http://localhost:3000. Para rodar os testes: `npm test`.

## Colocar na internet
1. Crie uma conta no GitHub e um repositório novo. Envie todos os arquivos e pastas daqui (menos `node_modules`).
2. Crie uma conta no Render, escolha **New > Blueprint** e conecte o repositório. O arquivo `render.yaml` preenche tudo; só falta digitar o `CONTATO`, o e-mail que aparece na página de privacidade.
3. Abra o endereço que o Render mostrar e mande para os amigos. No celular, use "Adicionar à tela inicial".

Use só **uma** instância do servidor: as salas ficam na memória dele. Se o servidor reiniciar (ao publicar uma atualização, por exemplo), as salas abertas acabam.

## Publicar no Google Play
1. Com o site no ar, gere o pacote Android (.aab) em pwabuilder.com, usando o endereço do site. Guarde bem o arquivo da chave de assinatura: sem ele fica difícil atualizar o app.
2. Crie a conta no Play Console e envie o .aab para um teste fechado.
3. No Play Console, em Assinatura de apps, copie a impressão digital SHA-256 da chave do Google e acrescente em `assetlinks.json`, junto da que já está lá. Sem isso, o app instalado pela loja abre com a barra do navegador.
4. Política de privacidade: `https://SEU-ENDERECO/privacidade`.

Mudanças nos jogos vão para o site e aparecem no app sem precisar publicar de novo na loja.

## Adicionar um jogo novo
São dois arquivos com o mesmo nome. O jogo aparece sozinho na lista.

**`jogos/meujogo.js`** (regras, no servidor)

    module.exports = {
      ordem: 7, nome: 'Meu jogo', resumo: 'Uma frase.', min: 2, cor: 'G', // cor: B, I, N, G ou O
      opcoes: [],
      comeca(sala, api) { sala.d = { cliques: 0 }; api.relogio(sala, 30000, () => api.fim(sala)); },
      chegou(sala, j, api) {},          // apague esta linha se ninguém puder entrar no meio
      visao(sala, j) { return { cliques: sala.d.cliques }; }, // o que o jogador j pode ver
      acoes: { clica(sala, j, m, api) { sala.d.cliques++; j.placar++; api.avisa(sala); } },
    };

**`public/jogo-meujogo.js`** (tela, no celular)

    Jogo.meujogo = {
      monta(raiz) { this.b = el('button', 'bingo'); this.b.onclick = () => joga('clica'); raiz.append(this.b); },
      atualiza(v) { this.b.textContent = 'Cliques: ' + v.cliques; },
    };

A volta para a sala, o placar, o relógio e o convite já vêm prontos. Nunca mande em `visao` algo que o jogador não deveria saber (a palavra secreta, por exemplo). Nos dados de `joga('acao', {...})`, não use os nomes `t` e `a`.

## Mudar as palavras
Edite `palavras.js`. As categorias da adedonha estão no começo de `jogos/adedonha.js`.
