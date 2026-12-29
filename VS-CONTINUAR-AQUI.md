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

## Falta testar
- Windows e Mac, placa de som real e o cabo na mesa.
- Som de vídeo junto com a saída dividida, inclusive com um aparelho escolhido em Configurações > Som. Suspeita antiga, não confirmada: nesse caso o som pode sair só no lado esquerdo.
- Vídeo do YouTube e sites: pelo código, não passam por esse caminho e podem vazar para os fones.
- Chegar ao fim da música, pular de parte, calar, mudar volume, "Separar os dois lados", trocar os lados, `.mp3` e música longa.
- Os comandos da API pela rede. Cópia da música com número no fim ("Rio de paz 2") só foi testada no teste automático.

## Falta fazer
1. Deck no celular (desenho 20), em `src/server/remote/components/SomunDeck.svelte`, com os comandos acima.
2. Receber do Diretor os campos `tom`, `bpm` e `vs` (link do Drive) de cada música: `PLItem` em `projetoLiveCultos.ts`. Baixar o VS junto com os vídeos e imagens, para tocar sem internet, e só quando o operador aceitar a versão nova.
3. Entregar ao Timbres, pela rede local, a lista do culto com nome, tom, BPM, partes, cifra e se tem VS.

O Tela é GPL-3.0: nenhum código daqui vai para o Timbres. Os dois só conversam pela rede.
