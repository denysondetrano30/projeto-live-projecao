<script lang="ts">
    // Projeto Live (somun Telão, 19/11): o que fica embaixo do telão na coluna da direita.
    // Só 2 botões de limpar à vista (letra e tudo); os outros limpar ficam no botão direito da
    // prévia. Controles de vídeo/áudio só quando tem mídia tocando. "Indo para a live": as prévias da
    // transmissão (16:9 e 9:16). Embaixo, o recado do diretor (antes ele flutuava no canto).
    import { onMount } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { requestMain } from "../../../IPC/main"
    import { activePopup, activeProject, activeTimers, outLocked, outputs, overlays, overlayTimers, playingAudio, playingMetronome, popupData, projetoLiveObs, special, timers } from "../../../stores"
    import { camadasNoAr, DESTINOS, destinoEscolhido, escolherDestino, esperaAtual, foraDoAr, irParaEspera, limparCamada, sairDoAr, type Camada, type DestinoSaida } from "../../../utils/somunCamadas"
    import { temporizadorEmUso } from "../../../utils/projetoLiveContagem"
    import ProjetoLiveAoVivo from "../../main/ProjetoLiveAoVivo.svelte"
    import { getExtension, getMediaType } from "../../helpers/media"
    import { isOutCleared } from "../../helpers/output"
    import { clearAll } from "../clear"
    import Audio from "../tools/Audio.svelte"
    import MediaControls from "../tools/MediaControls.svelte"
    import NextTimer from "../tools/NextTimer.svelte"
    import SomunTemporizador from "./SomunTemporizador.svelte"
    import SomunPorBaixo from "./SomunPorBaixo.svelte"
    import PreviewOutput from "./PreviewOutput.svelte"

    export let currentOutput: any = null
    export let currentBgOutput: any = null
    export let backgroundOutputId = ""
    export let timer: any = null

    $: audioClearedWithoutMics = !Object.values($playingAudio).filter((a: any) => !a.isMic).length && !$playingMetronome
    $: allCleared = isOutCleared(null, $outputs) && audioClearedWithoutMics

    // vídeo de fundo (imagem parada não precisa de controle)
    $: fundo = currentBgOutput?.out?.background || null
    $: fundoTipo = fundo ? fundo.type || getMediaType(getExtension(fundo.path || fundo.id || "")) : ""
    $: temVideo = !!fundo && (fundoTipo === "video" || fundoTipo === "player" || fundoTipo === "camera" || fundoTipo === "screen" || fundoTipo === "ndi")
    $: temAudio = !!Object.keys($playingAudio).length || !!$playingMetronome

    // somun tela (19/11, pedido dela): a linha do temporizador só aparece quando um está rodando, pausado
    // no meio, ou aparecendo no telão (também por cena). Terminou (00:00) e saiu do telão: some.
    $: temporizadorNoAr = temporizadorEmUso($activeTimers, [$outputs, $overlays, $timers])
    // 30/11 (ela): com o somun live fechado (ou não conectado), o "Indo para a live" some — antes aparecia
    // sempre, porque as saídas da transmissão existem mesmo sem ninguém recebendo.
    onMount(async () => {
        const lista = await requestMain(Main.PROJETO_LIVE_LIST)
        if (lista) projetoLiveObs.set(lista)
    })
    $: liveConectado = $projetoLiveObs.some((o) => o.status === "connected")
    $: temLive = liveConectado && (!!$outputs.pl_transmissao || !!$outputs.pl_transmissao_vertical)

    // somun tela (pedido 10): limpar por camada, Espera e Sair do ar
    $: camadas = camadasNoAr($outputs, $overlays)
    const BOTOES: { id: Camada; nome: string }[] = [
        { id: "letra", nome: "Letra" },
        { id: "imagem", nome: "Imagem" },
        { id: "sobreposicao", nome: "Sobreposição" },
        { id: "fundo", nome: "Fundo" }
    ]
    $: espera = esperaAtual($special, $activeProject)

    function abrirEspera() {
        popupData.set({ qual: esperaAtual() && $activeProject ? "culto" : "geral" })
        activePopup.set("somun_espera")
    }
    function apertarEspera() {
        if (!irParaEspera()) abrirEspera()
    }

    // segurar o "Sair do ar" (ou botão direito) mostra os 3 destinos
    let menuSaida = false
    let segurando: ReturnType<typeof setTimeout> | null = null
    let abriuSegurando = false
    function apertou() {
        abriuSegurando = false
        if ($foraDoAr) return
        segurando = setTimeout(() => {
            abriuSegurando = true
            menuSaida = true
        }, 600)
    }
    function soltou() {
        if (segurando) clearTimeout(segurando)
        segurando = null
    }
    function clicou() {
        if (abriuSegurando) return
        sairDoAr()
    }
    function irPara(d: DestinoSaida) {
        escolherDestino(d)
        menuSaida = false
        sairDoAr(d)
    }
    $: destinoAtual = destinoEscolhido($special)
</script>

<div class="somunDireita">
    <!-- pedido 10: emergência, sempre à vista e separado dos outros -->
    <div class="saida">
        <button class="sair" class:voltar={!!$foraDoAr} data-title={$foraDoAr ? "Volta o que estava no ar [B]" : "Esmaece tudo para: " + (DESTINOS.find((d) => d.id === destinoAtual)?.nome || "") + " [B] · Segurar: escolher"} on:pointerdown={apertou} on:pointerup={soltou} on:pointerleave={soltou} on:click={clicou} on:contextmenu|preventDefault={() => !$foraDoAr && (menuSaida = true)}>{$foraDoAr ? "Voltar" : "Sair do ar"}</button>
        {#if menuSaida}
            <div class="destinos" role="none" on:mouseleave={() => (menuSaida = false)}>
                {#each DESTINOS as d}
                    <button class:on={d.id === destinoAtual} on:click={() => irPara(d.id)}>{d.nome}</button>
                {/each}
            </div>
        {/if}
    </div>

    <div class="camadas">
        {#each BOTOES as b}
            <button class:aceso={camadas[b.id].on} disabled={$outLocked || !camadas[b.id].on} on:click={() => limparCamada(b.id)}>
                <span>{b.nome}</span>
                <small>{camadas[b.id].on ? camadas[b.id].nome || "no ar" : "nada"}</small>
            </button>
        {/each}
    </div>
    <div class="limpar">
        <button data-title={espera ? "Vai para: " + espera.nome + " [Shift+Esc] · Botão direito: escolher" : "Escolher a tela de espera"} disabled={$outLocked} on:click={apertarEspera} on:contextmenu|preventDefault={abrirEspera}>{espera ? "Espera" : "Espera · configurar"}</button>
        <button class="principal" disabled={$outLocked || allCleared} data-title="Limpa tudo do telão [Esc]" on:click={() => clearAll(true)}>Limpar tudo · Esc</button>
    </div>

    <!-- tela única (02/12): fundo e máscara que estão por baixo da letra -->
    <SomunPorBaixo />

    {#if temVideo}
        <div class="bloco">
            <MediaControls currentOutput={currentBgOutput} outputId={backgroundOutputId} />
        </div>
    {/if}
    {#if temAudio}
        <div class="bloco">
            <Audio />
        </div>
    {/if}
    {#if timer?.timer && !Object.keys($overlayTimers).length}
        <div class="bloco">
            <NextTimer {currentOutput} {timer} />
        </div>
    {/if}
    <!-- somun tela (19/11): controle do temporizador sempre à vista quando existe temporizador -->
    {#if temporizadorNoAr}
        <div class="bloco">
            <SomunTemporizador />
        </div>
    {/if}

    {#if temLive}
        <div class="live">
            <p class="titulo">Indo para a live</p>
            <div class="previas" role="none" data-title="Abre a janela Transmissão" on:click={() => activePopup.set("projeto_live_transmissao")}>
                {#if $outputs.pl_transmissao}
                    <div class="deitada"><PreviewOutput outputId="pl_transmissao" /></div>
                {/if}
                {#if $outputs.pl_transmissao_vertical}
                    <div class="empe"><PreviewOutput outputId="pl_transmissao_vertical" /></div>
                {/if}
            </div>
        </div>
    {/if}

    <ProjetoLiveAoVivo modo="embutido" />
</div>

<style>
    .somunDireita {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px;
    }
    .limpar {
        display: flex;
        gap: 8px;
    }
    .saida {
        position: relative;
    }
    .sair {
        width: 100%;
        height: 40px;
        border-radius: 8px;
        border: 1px solid #e5483b;
        background: none;
        color: #e5483b;
        font-family: inherit;
        font-size: 0.95em;
        font-weight: 600;
        cursor: pointer;
    }
    .sair:hover {
        background: rgb(229 72 59 / 0.12);
    }
    .sair.voltar {
        background: #e5483b;
        color: #ffffff;
    }
    .destinos {
        position: absolute;
        top: 44px;
        left: 0;
        right: 0;
        z-index: 20;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 6px;
        background: #232323;
        border: 1px solid #3a3a3a;
        border-radius: 8px;
    }
    .destinos button {
        text-align: left;
        padding: 8px 10px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: none;
        color: #f2f2f2;
        font: inherit;
        cursor: pointer;
    }
    .destinos button:hover {
        background: #2a2a2a;
    }
    .destinos button.on {
        border-color: #8c8c8c;
    }
    .camadas {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
    }
    .camadas button {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        padding: 7px 10px;
        border-radius: 7px;
        border: 1px solid #2a2a2a;
        background: #1c1c1c;
        color: #8c8c8c;
        font-family: inherit;
        font-size: 0.9em;
        cursor: pointer;
        min-width: 0;
    }
    .camadas button.aceso {
        border-color: #3a3a3a;
        background: #232323;
        color: #f2f2f2;
    }
    .camadas button.aceso:hover:not(:disabled) {
        border-color: #8c8c8c;
    }
    .camadas button:disabled {
        cursor: default;
    }
    .camadas small {
        font-size: 0.75em;
        color: #8c8c8c;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .limpar button {
        flex: 1;
        height: 34px;
        border-radius: 7px;
        border: 1px solid #3a3a3a;
        background-color: #1c1c1c;
        color: var(--text);
        font-family: inherit;
        font-size: 0.9em;
        cursor: pointer;
    }
    .limpar button:hover:not(:disabled) {
        background-color: #232323;
    }
    .limpar button.principal {
        background-color: #ffffff;
        border-color: #ffffff;
        color: #141414;
        font-weight: 600;
    }
    .limpar button:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .bloco {
        border: 1px solid #2a2a2a;
        border-radius: 7px;
        overflow: hidden;
    }
    .titulo {
        font-size: 0.75em;
        color: #8c8c8c;
        margin-bottom: 6px;
    }
    .previas {
        display: flex;
        gap: 8px;
        align-items: flex-end;
        cursor: pointer;
    }
    .deitada {
        flex: 1;
        min-width: 0;
        border: 1px solid #2a2a2a;
    }
    .empe {
        width: 22%;
        border: 1px solid #2a2a2a;
    }
</style>
