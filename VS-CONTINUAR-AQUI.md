# VS (playback) no Somun Tela: onde está e o que falta

Ramo `etapa-vs`, feito a partir de `main` em `c872cc0`. Nada disto está publicado. Juntar em `main` dispara a montagem do Windows e do Mac: só com o sim da dona do projeto.

## Decisões da dona do projeto
- O som sai do computador do Tela, pelo fone, para a mesa. Um lado é a igreja (mono), o outro são os fones da banda, com Click e Guia.
- Passar de música não começa o VS. Quando o VS acaba, para e fica na mesma música.
- Tocar outra música com um VS tocando: a velha some em cerca de 2 segundos.
- O VS pode ser posto no Tela, pelo diretor e pelo ministro de louvor.
- O programa Timbres (outro computador, no palco) também controla o VS e mostra a cifra, com opção de desligar a cifra. Lista nova do Diretor só troca lá quando ela aceitar.
- Desenhos aprovados: `rascunhos-vs/` (17 Diretor, 18 ministro, 19 Tela, 20 Deck).
- Propostas que ela viu nos desenhos e não contestou: o que o ministro envia só entra quando o diretor publica; mandar Click ou Guia para a igreja pede confirmação.

## Pronto neste ramo
- `src/electron/projetoLive/vs.ts`: guarda os arquivos (pasta `VS Projeto Live` nos dados), abre `.zip`, limpa sobras depois de 45 dias.
- `src/frontend/audio/somunVsMotor.ts`: toca todas as faixas juntas. `somunVsSaida.ts` e `audioRoutingManager.ts`: com a saída dividida, o resto do som do Tela vai só para o lado da igreja.
- `src/frontend/utils/somunVs.ts` (estado e comandos) e `somunVsLogica.ts` (regras puras).
- `popups/SomunVs.svelte` (janela do VS), botões em `SomunPartes.svelte`, aviso com Parar em `SomunTop.svelte`.
- O VS é da MÚSICA, não do culto: procura pelo id e depois pelo nome, inclusive "Rio de paz 2", porque cada culto recria a música.
- A saída inteira (igreja nos dois lados) é o padrão. Dividir é escolha na janela do VS, porque precisa do cabo certo.
- Comandos na API: `somun_vs_estado {id?}`, `somun_vs_tocar {id?}`, `somun_vs_parar`, `somun_vs_ir_para {id?, tempo}`, `somun_vs_faixa {id?, faixa, volume?, calada?, destino?}`. Não chamar nenhum campo de `index`: `triggerAction` diminui 1 dele.

## Testado com o programa aberto (Linux, placa de som simulada, sem conta da igreja)
- Pôr um `.zip` com 5 faixas; nomes e destinos reconhecidos.
- Saída inteira: Click e Guia não saem em lugar nenhum. Saída dividida: Click e Guia só nos fones; 9 segundos comparados com o original, faixas na mesma batida.
- Marcar os slides com "Começa aqui" e a letra trocar sozinha no telão.
- Barra de espaço não para o VS; Parar pelo topo funciona.
- Trocar de música: só abrir a outra não muda nada; ao tocar, a velha some em 2 segundos.
- Música recriada com o mesmo nome acha o VS sozinha, depois de fechar e abrir o programa.
- Testes automáticos: `npx vitest run --config config/testing/vitest.config.ts`.

## Testado em 30/12 (Linux, placa de som simulada que grava esquerdo e direito; vídeo com 440 Hz num lado e 880 Hz no outro)
- Vídeo com saída inteira: estéreo certo. Dividida: vídeo em mono só no lado da igreja, nada nos fones. Lados trocados: certo.
- CORRIGIDO: com a saída dividida guardada, ao abrir o Tela o som dos vídeos ia para os dois lados (fones da banda) até alguém abrir uma música. Agora o VS carrega na abertura (`startup.ts`).
- CORRIGIDO (era do FreeShow): aparelho escolhido em Configurações > Som com a saída inteira saía só no lado esquerdo. Agora estéreo (`audioRoutingManager.ts`). Com aparelho escolhido: dividida e lados trocados certos.
- CORRIGIDO: `somun_vs_estado` e `somun_estado` não respondiam pela rede (REST/WebSocket só devolviam os `get_`). Agora devolvem (`electron/utils/api.ts`).
- VS pela API da rede: tocar, ir para, volume 0, mudo, mudar destino (Guia para a igreja), fim da música (para, fica na mesma, posição 0), lados trocados, `.mp3`, música de 6 min com 6 faixas (abre em 10 s, toca certo aos 5:40), "Rio de paz 2" acha o VS.
- YouTube e sites (pelo código): o som sai direto da janela da saída para o Windows, nos dois lados; não passa pela divisão, então vai para os fones da banda. Decisão dela pendente.

## Deck no celular (30/12, pronto)
- `SomunDeck.svelte` + `SomunDeckVs.svelte` (cartão). O cartão mostra o VS que está tocando; se nada toca, o da música aberta no deck (com o nome pequeno em cima quando é de outra música).
- Com marcas da letra, os botões de parte são os do VS (levam a música e a letra); sem marcas, os grupos de sempre.
- "Faixas" troca a tela pelas faixas: Fones/Igreja e volume. Click ou Guia para a igreja pede confirmação. Mudo não entrou no Deck (não está no desenho).
- Comando novo `somun_vs_quais {ids}` devolve quais músicas têm VS (a lista marca "VS"). O deck pergunta o estado a cada 1 s enquanto toca e a cada 4 s parado; o tempo anda no celular entre uma resposta e outra.
- Testado com o programa aberto e um celular simulado: tocar, parar, parte Ponte (música e letra foram juntas), Fones, confirmação, marca VS.

## Tom, BPM e VS do Diretor (30/12, pronto)
- Diretor (ramo `etapa-vs` do projeto-live-diretor, NÃO publicado): na música, Tom, BPM e "VS · link do Google Drive"; a linha do roteiro mostra "Sol · 72 BPM · VS". Os campos vão no item publicado (`tom`, `bpm`, `vs`).
- Tela: `PLItem` ganhou `tom`, `bpm`, `vs`. `plDownload` baixa o VS junto com os vídeos (chave `<item>|vs`). Só entra na música quando a versão é aberta (`plOpenVersion` → `plVsDaVersao` → `vsDoDiretor`).
- O VS guarda `origem` (id do Drive): versão nova com o mesmo link não abre de novo, só atualiza tom e BPM. Com o VS daquela música tocando, não troca. Janela do VS mostra "veio do Diretor".
- Testado com o programa aberto, simulando o arquivo já baixado (o Drive é bloqueado aqui): VS entrou com Ré e 120; v2 com o mesmo link manteve o mesmo VS e mudou para 122. O download de verdade pelo Drive não foi testado.

## A ligação com o Timbres (30/12, pronta e testada com o Timbres de verdade)
As regras dos dois lados estão em `COMBINADO-COM-O-TELA.md`, no repositório `timbres-ao-vivo`. A primeira versão da lista (`somun_culto_lista`) saiu: o Timbres publicado já esperava `somun_palco`.
- Caminho: `POST http://<ip>:5506/`, a API do Tela. Em Conexões, a opção se chama "Timbres / Stream Deck" e vem DESLIGADA. O Timbres não manda senha.
- `somun_palco {versao?}` (`somunPalco.ts`): culto aberto, músicas (nome, tom, BPM, VS, partes com letra e acordes), o que está no telão e o aviso. Avisos, Bíblia e apresentações ficam de fora.
- `somun_vamos_para {id, slide, tempo?}` (`somunVs.ts`): para onde a banda vai. Sem `slide`, cancela.
  - Com `tempo` (VS tocando), a música vai para lá quando a parte acabar. O pulo fica marcado no próprio som (`VsMotor.pularEm`): não depende da rede nem da tela.
  - As marcas "Começa aqui" são de ouvido e não caem na batida. `acertarPulo` compara o Click nos dois lugares e acerta o ponto; sem Click usa o BPM; sem os dois, vai de marca a marca.
  - Sem `tempo`, é só um recado para o operador.
- O operador vê a faixa clara no pé da tela do culto (`SomunRecado.svelte`), com qualquer coisa aberta, e o slide de destino com contorno branco. O Deck mostra a mesma faixa (`somun_recado`, `somun_recado_mostrar`), perguntando a cada 1 s.
- O botão "Mostrar o Refrão" só aparece quando a letra não vai sozinha (sem VS, ou VS com "A letra acompanha" desligado). Mostrar antes da hora não cancela o pulo da música.
- Medido na saída de som, com marcas até 0,12 s fora da batida: 0,5000 s entre todos os toques do Click, na volta para o Refrão e do fim da música para o Verso.
- NÃO testado: Windows, dois computadores numa rede de verdade, VS sem Click.
- Limite: música com VS, tocada sem ele, não tem os botões "Vamos para" no Timbres.

## YouTube e sites com a saída dividida (30/12, decidido por ela: "Mudo no YouTube")
- Com a saída dividida, YouTube, Vimeo e sites no telão ficam mudos (o som deles sai direto do telão e não passa pela divisão). Vídeo do computador continua com som (passa pela divisão).
- Como: `listeners.ts` manda ao telão o estado dos vídeos com `muted: true` e a ação `somun_mudo` para os sites (`websiteDomPool.ts`). Ao voltar para a saída inteira, voltam ao normal.
- NÃO testado: aqui o YouTube é bloqueado e a montagem de teste com site no telão não funcionou. Testar com ela.

## Falta testar
- Windows e Mac, placa de som real e o cabo na mesa.
- Pular de parte pelos botões (com marcas "Começa aqui") e os botões da janela do VS com o mouse.

O Tela é GPL-3.0: nenhum código daqui vai para o Timbres. Os dois só conversam pela rede.
