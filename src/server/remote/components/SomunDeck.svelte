<script lang="ts">
    // somun tela (pedido 12, 22/12): o "Deck do operador" no celular.
    // Em pé, de cima para baixo: topo (deck. + Sair do ar) → no ar + próximo → músicas do roteiro → grupos →
    // setas → limpar por camada + Espera/Limpar tudo → ações. Deitado (ou tablet): as mesmas peças em duas colunas.
    // Usa os mesmos botões do tela (pedido 10) pelas ações somun_* da API.
    import { afterUpdate, onDestroy, onMount, tick } from "svelte"
    import { GetLayout, nextSlide } from "../util/output"
    import { send } from "../util/socket"
    import { actions, activeShow, outData, outLayout, outShow, outSlide, projects, runningActions, shows, somunEstado, somunProjeto, somunRecado, somunVs, somunVsQuais } from "../util/stores"
    import SomunDeckVs from "./SomunDeckVs.svelte"
    import Slide from "./show/Slide.svelte"

    const CAMADAS = [
        { id: "letra", nome: "Letra" },
        { id: "imagem", nome: "Imagem" },
        { id: "sobreposicao", nome: "Sobreposição" },
        { id: "fundo", nome: "Fundo" }
    ]
    // pedido 10 (26/12, aprovado): ícone + nome pequeno; aceso + bolinha com algo no ar
    const ICONES: { [id: string]: string[] } = {
        letra: ["M6 4h12", "M12 4v16"],
        imagem: ["M15 8h.01", "M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z", "M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5", "M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"],
        sobreposicao: ["M12 4l-8 4l8 4l8 -4l-8 -4", "M4 12l8 4l8 -4", "M4 16l8 4l8 -4"],
        fundo: ["M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612z", "M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2"]
    }

    onMount(() => {
        send("GET_FUNCTIONS")
        send("API:somun_estado")
    })

    // ---- no ar / próximo
    $: layoutNoAr = $outShow ? GetLayout($outShow, $outLayout) : []
    $: numNoAr = $outSlide ?? -1
    $: numProximo = layoutNoAr.length && numNoAr >= 0 ? nextSlide(layoutNoAr, numNoAr) : null

    function grupoDe(show: any, layout: any[], index: number): string {
        let i = index
        while (i > 0 && layout[i]?.parent) i--
        return show?.slides?.[layout[i]?.id]?.group || ""
    }
    $: grupoNoAr = $outShow && numNoAr >= 0 ? grupoDe($outShow, layoutNoAr, numNoAr) : ""
    $: linhaNoAr = $outShow && numNoAr >= 0 ? [$outShow.name, grupoNoAr, `${numNoAr + 1} de ${layoutNoAr.length}`].filter(Boolean).join(" · ") : ""

    // ---- músicas do roteiro (só as músicas do culto aberto no tela, na ordem)
    $: projeto = $projects.find((p: any) => p.id === $somunProjeto) || null
    $: nomes = Object.fromEntries(($shows || []).map((s: any) => [s.id, s.name]))
    $: musicas = ((projeto?.shows || []) as any[]).filter((item) => (item?.type || "show") === "show" && nomes[item.id] !== undefined)
    $: idAtual = $outShow?.id || ""
    $: indiceAtual = musicas.findIndex((m) => m.id === idAtual)
    $: idAberta = $activeShow?.id || ""

    function abrirMusica(id: string) {
        send("SHOW", id)
    }

    let lista: HTMLElement | undefined
    let ultimaRolada = ""
    afterUpdate(async () => {
        if (!lista || ultimaRolada === idAtual) return
        ultimaRolada = idAtual
        await tick()
        const el = lista.querySelector(".atual") as HTMLElement | null
        if (el) lista.scrollTo({ top: el.offsetTop - lista.offsetTop, behavior: "smooth" })
    })

    // ---- VS (desenho 20): o que toca; se nada toca, o da música aberta no deck
    $: idVs = ($somunVs.tocando && $somunVs.showId) || showGrupos?.id || ""
    let pedidoVs = ""
    $: if (idVs !== pedidoVs) {
        pedidoVs = idVs
        pedirVs()
    }
    function pedirVs() {
        send("API:somun_vs_estado", pedidoVs ? { id: pedidoVs } : {})
    }
    $: idsMusicas = musicas.map((m) => m.id).join(",")
    $: if (idsMusicas !== undefined) send("API:somun_vs_quais", { ids: idsMusicas ? idsMusicas.split(",") : [] })

    // o tempo anda no celular entre uma resposta e outra
    let agora = Date.now()
    let quadro = 0
    function andar() {
        agora = Date.now()
        quadro = requestAnimationFrame(andar)
    }
    let vezes = 0
    const relogio = setInterval(() => {
        vezes++
        send("API:somun_recado")
        if ($somunVs.tocando || vezes % 4 === 0) pedirVs()
    }, 1000)
    onMount(() => (quadro = requestAnimationFrame(andar)))
    onDestroy(() => {
        clearInterval(relogio)
        cancelAnimationFrame(quadro)
    })

    $: vs = $somunVs.tem ? $somunVs : null
    $: posicaoVs = vs ? Math.min(vs.duracao || 0, (vs.posicao || 0) + (vs.tocando ? Math.max(0, agora - (vs.recebido || agora)) / 1000 : 0)) : 0
    $: partesVs = vs && vs.showId === showGrupos?.id ? vs.partes || [] : []
    $: parteVs = vs?.tocando ? partesVs.filter((p: any) => p.tempo <= posicaoVs + 0.05).length - 1 : -1
    $: outraVs = vs && showGrupos && vs.showId !== showGrupos.id ? nomes[vs.showId] || vs.nome || "" : ""

    function tocarOuParar() {
        if (!vs) return
        if (vs.tocando) send("API:somun_vs_parar")
        else send("API:somun_vs_tocar", { id: vs.showId })
        setTimeout(pedirVs, 300)
    }
    function mostrarRecado() {
        send("API:somun_recado_mostrar")
        somunRecado.set({})
        pedirEstado()
    }
    function irParaParte(p: any) {
        if (!vs) return
        send("API:somun_vs_ir_para", { id: vs.showId, tempo: p.tempo })
        setTimeout(pedirVs, 300)
    }

    // ---- faixas: volume e para onde vai
    let faixasAbertas = false
    $: if (!vs) faixasAbertas = false
    let confirmar = ""
    function mudarFaixa(f: any, mudar: { volume?: number; destino?: string }) {
        if (!vs) return
        somunVs.update((a) => ({ ...a, faixas: (a.faixas || []).map((x: any) => (x.id === f.id ? { ...x, ...mudar } : x)) }))
        send("API:somun_vs_faixa", { id: vs.showId, faixa: f.id, ...mudar })
    }
    function destino(f: any, para: "igreja" | "fones", certeza = false) {
        if (para === "igreja" && f.destino !== "igreja" && f.confirmar && !certeza) {
            confirmar = f.id
            return
        }
        confirmar = ""
        mudarFaixa(f, { destino: para })
    }
    let esperaVolume: ReturnType<typeof setTimeout> | null = null
    function volume(f: any, valor: number, final = false) {
        f.volume = valor
        if (esperaVolume) clearTimeout(esperaVolume)
        if (final) return mudarFaixa(f, { volume: valor })
        esperaVolume = setTimeout(() => mudarFaixa(f, { volume: valor }), 120)
    }

    // ---- grupos da música aberta no deck (ou da que está no ar)
    $: showGrupos = $activeShow || $outShow
    $: layoutGrupos = showGrupos ? GetLayout(showGrupos, showGrupos.settings?.activeLayout) : []
    $: grupos = layoutGrupos
        .map((ls: any, index: number) => ({ index, ls, slide: showGrupos?.slides?.[ls.id] }))
        .filter((g: any) => !g.ls.parent && g.slide && g.slide.group !== null)
        .map((g: any) => ({ index: g.index, nome: g.slide.group || "—", cor: g.slide.color || "" }))
    $: mesmoNoAr = !!showGrupos && showGrupos.id === $outShow?.id
    $: grupoAtual = mesmoNoAr && numNoAr >= 0 ? (grupos.filter((g) => g.index <= numNoAr).pop()?.index ?? -1) : -1

    function irParaGrupo(index: number) {
        if (!showGrupos) return
        send("API:index_select_slide", { showId: showGrupos.id, layoutId: showGrupos.settings?.activeLayout, index })
        pedirEstado()
    }

    // ---- setas
    function seta(qual: "next_slide" | "previous_slide") {
        send("API:" + qual)
        send("ACTIVE_SHOW", $activeShow?.id || "")
    }

    // ---- limpar, Espera, Sair do ar
    function pedirEstado() {
        setTimeout(() => send("API:somun_estado"), 250)
    }
    function limpar(camada: string) {
        send("API:somun_limpar_camada", { camada })
        pedirEstado()
    }
    function espera() {
        send("API:somun_espera")
        pedirEstado()
    }
    function limparTudo() {
        send("API:clear_all")
        pedirEstado()
    }
    function sairOuVoltar() {
        send("API:somun_sair_do_ar")
        pedirEstado()
    }
    $: if ($outData) pedirEstado()

    // ---- ações (as criadas no tela)
    $: listaAcoes = Object.entries($actions || {})
        .map(([id, a]: [string, any]) => ({ id, nome: a?.name || "", semDeck: !!a?.semDeck }))
        .filter((a) => a.nome && !a.semDeck)
        .sort((a, b) => a.nome.localeCompare(b.nome))
    function rodar(id: string) {
        send("API:run_action", { id })
        pedirEstado()
    }
    let avisoAcao = false

    // teclado (passador de slides ou teclado ligado ao celular)
    function teclado(e: KeyboardEvent) {
        if ((e.target as HTMLElement)?.closest("textarea, input, select")) return
        if ([" ", "ArrowRight", "PageDown", "ArrowLeft", "PageUp"].includes(e.key)) e.preventDefault()
        if ([" ", "ArrowRight", "PageDown"].includes(e.key)) seta("next_slide")
        else if (["ArrowLeft", "PageUp"].includes(e.key)) seta("previous_slide")
    }
</script>

<svelte:window on:keydown={teclado} />

<div class="deck">
    <div class="topo">
        <div class="marca"><b>deck</b><span class="ponto">.</span><span class="app">TELA</span></div>
        <button class="sair" class:fora={$somunEstado.foraDoAr} on:click={sairOuVoltar}>{$somunEstado.foraDoAr ? "Voltar" : "Sair do ar"}</button>
    </div>

    {#if $somunRecado.nome}
        <!-- a banda avisou, pelo Timbres, para onde vai -->
        <div class="recado">
            <div class="recadoTexto">
                <span
                    >A banda vai para{#if $somunRecado.id !== showGrupos?.id}&nbsp;· {$somunRecado.musica}{/if}</span
                >
                <b>{$somunRecado.nome}</b>
            </div>
            {#if $somunRecado.botao}
                <button on:click={mostrarRecado}>{$somunRecado.botao}</button>
            {:else}
                <span>A letra vai sozinha</span>
            {/if}
        </div>
    {/if}

    {#if faixasAbertas && vs}
        <div class="faixasTela">
            <SomunDeckVs tocando={vs.tocando} posicao={posicaoVs} duracao={vs.duracao} outra={outraVs} aberto on:tocar={tocarOuParar} on:faixas={() => (faixasAbertas = false)} />
            {#each vs.faixas || [] as f (f.id)}
                <div class="faixa">
                    <div class="faixaTopo">
                        <span class="faixaNome">{f.nome}</span>
                        <div class="para">
                            <button class:on={f.destino === "fones"} on:click={() => destino(f, "fones")}>Fones</button>
                            <button class:on={f.destino === "igreja"} on:click={() => destino(f, "igreja")}>Igreja</button>
                        </div>
                    </div>
                    {#if confirmar === f.id}
                        <div class="confirma">
                            <span>A igreja vai ouvir: {f.nome}. Mandar mesmo?</span>
                            <div class="para">
                                <button on:click={() => (confirmar = "")}>Não</button>
                                <button class="on" on:click={() => destino(f, "igreja", true)}>Mandar</button>
                            </div>
                        </div>
                    {/if}
                    <div class="faixaVol">
                        <input type="range" min="0" max="100" step="1" value={f.volume} on:input={(e) => volume(f, Number(e.currentTarget.value))} on:change={(e) => volume(f, Number(e.currentTarget.value), true)} />
                        <span class="num">{f.volume}</span>
                    </div>
                </div>
            {/each}
        </div>
    {:else}
    <div class="colunas">
        <div class="col">
            <div class="telas">
                <div class="tela">
                    <div class="rotulo noar">no ar</div>
                    <div class="mini borda-ar">
                        {#if $outShow && numNoAr >= 0}
                            <Slide outSlide={numNoAr} preview />
                        {/if}
                    </div>
                </div>
                <div class="tela">
                    <div class="rotulo">próximo</div>
                    <div class="mini">
                        {#if $outShow && numProximo !== null}
                            <Slide outSlide={numProximo} preview />
                        {/if}
                    </div>
                </div>
            </div>
            <div class="linha">{linhaNoAr}</div>

            {#if vs}
                <SomunDeckVs tocando={vs.tocando} posicao={posicaoVs} duracao={vs.duracao} outra={outraVs} aberto={false} on:tocar={tocarOuParar} on:faixas={() => (faixasAbertas = true)} />
            {/if}

            {#if musicas.length}
                <div class="secao">Músicas do roteiro</div>
                <div class="musicas" bind:this={lista}>
                    {#each musicas as m, i}
                        <button class="musica" class:atual={m.id === idAtual} class:aberta={m.id === idAberta && m.id !== idAtual} class:tocada={indiceAtual > -1 && i < indiceAtual} on:click={() => abrirMusica(m.id)}>
                            <span class="nome">{nomes[m.id] || ""}</span>
                            {#if $somunVsQuais.includes(m.id)}<span class="tag">VS</span>{/if}
                            {#if m.id === idAtual}
                                <span class="info">{i + 1} de {musicas.length}</span>
                            {:else if indiceAtual > -1 && i < indiceAtual}
                                <span class="info">tocada</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            {/if}

            {#if partesVs.length}
                <div class="grupos">
                    {#each partesVs as p, i}
                        <button class="grupo" class:atual={i === parteVs} on:click={() => irParaParte(p)}>{p.nome}</button>
                    {/each}
                </div>
            {:else if grupos.length}
                <div class="grupos">
                    {#each grupos as g}
                        <button class="grupo" class:atual={g.index === grupoAtual} style={g.cor ? `--cor: ${g.cor}` : ""} on:click={() => irParaGrupo(g.index)}>{g.nome}</button>
                    {/each}
                </div>
            {/if}

            <div class="setas">
                <button class="seta volta" on:click={() => seta("previous_slide")} aria-label="Anterior">‹</button>
                <button class="seta vai" on:click={() => seta("next_slide")} aria-label="Próximo">›</button>
            </div>
        </div>

        <div class="col">
            <div class="secao">Limpar</div>
            <div class="camadas">
                {#each CAMADAS as c}
                    <button class="camada" class:on={$somunEstado.camadas?.[c.id]} disabled={!$somunEstado.camadas?.[c.id]} title={$somunEstado.nomes?.[c.id] || ""} on:click={() => limpar(c.id)}>
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                            {#each ICONES[c.id] as d}<path {d} />{/each}
                        </svg>
                        <small>{c.nome}</small>
                        {#if $somunEstado.camadas?.[c.id]}<i class="bolinha" />{/if}
                    </button>
                {/each}
            </div>
            <div class="dupla">
                <button class="cinza" disabled={!$somunEstado.espera} on:click={espera}>Espera</button>
                <button class="branco" on:click={limparTudo}>Limpar tudo</button>
            </div>

            <div class="secao">Ações</div>
            <div class="acoes">
                {#each listaAcoes as a}
                    <button class="acao" class:rodando={$runningActions?.includes(a.id)} on:click={() => rodar(a.id)}>{a.nome}</button>
                {/each}
                <button class="acao mais" on:click={() => (avisoAcao = !avisoAcao)}>+ ação</button>
            </div>
            {#if avisoAcao}
                <div class="aviso">Crie a ação no tela.</div>
            {/if}
        </div>
    </div>
    {/if}
</div>

<style>
    .deck {
        --preto: #141414;
        --painel: #1c1c1c;
        --painel2: #232323;
        --linha: #2a2a2a;
        --linha2: #3a3a3a;
        --texto: #f2f2f2;
        --cinza: #8c8c8c;
        --vermelho: #e5483b;
        position: fixed;
        inset: 0;
        overflow-y: auto;
        background: var(--preto);
        color: var(--texto);
        font-family:
            "Outfit",
            -apple-system,
            BlinkMacSystemFont,
            "Segoe UI",
            Roboto,
            sans-serif;
        padding: 12px 14px calc(18px + env(safe-area-inset-bottom));
        -webkit-tap-highlight-color: transparent;
    }
    button {
        font-family: inherit;
        color: var(--texto);
        background: var(--painel2);
        border: 1px solid var(--linha2);
        border-radius: 10px;
        cursor: pointer;
        touch-action: manipulation;
    }
    button:active {
        filter: brightness(1.3);
    }
    button:disabled {
        opacity: 0.35;
        cursor: default;
    }

    .topo {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
    }
    .marca {
        font-size: 1.5em;
        display: flex;
        align-items: baseline;
    }
    .marca b {
        font-weight: 800;
    }
    .ponto {
        color: var(--vermelho);
        font-weight: 800;
    }
    .app {
        margin-left: 8px;
        font-size: 0.45em;
        letter-spacing: 0.15em;
        color: var(--cinza);
        font-weight: 600;
    }
    .sair {
        background: transparent;
        border: 2px solid var(--vermelho);
        color: var(--vermelho);
        font-weight: 700;
        padding: 9px 16px;
        font-size: 1em;
    }
    .sair.fora {
        background: var(--vermelho);
        color: #fff;
    }

    .recado {
        position: sticky;
        top: 0;
        z-index: 5;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
        padding: 10px 10px 10px 16px;
        border-radius: 12px;
        background: #f2f2f2;
        color: #141414;
    }
    .recadoTexto {
        display: flex;
        flex-direction: column;
        min-width: 0;
        line-height: 1.2;
    }
    .recado span {
        font-size: 0.8em;
        color: #4a4a4a;
    }
    .recado b {
        font-size: 1.35em;
        font-weight: 700;
    }
    .recado button {
        background: #141414;
        border-color: #141414;
        color: #f2f2f2;
        font-size: 1em;
        font-weight: 600;
        min-height: 52px;
        padding: 0 14px;
    }

    .colunas {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }
    .col {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
    }

    .telas {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 8px;
    }
    .tela {
        min-width: 0;
    }
    .rotulo {
        font-size: 0.75em;
        color: var(--cinza);
        margin-bottom: 4px;
    }
    .rotulo.noar {
        color: var(--vermelho);
        font-weight: 600;
    }
    .rotulo.noar::before {
        content: "● ";
    }
    .mini {
        position: relative;
        aspect-ratio: 16 / 9;
        background: #000;
        border: 1px solid var(--linha2);
        border-radius: 6px;
        overflow: hidden;
        display: flex;
    }
    .mini.borda-ar {
        border: 2px solid var(--vermelho);
    }
    .mini :global(.main) {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
    }
    .linha {
        font-size: 0.85em;
        color: #a8a8a8;
        min-height: 1.2em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .secao {
        font-size: 0.75em;
        color: var(--cinza);
        margin-top: 4px;
    }
    .musicas {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-height: 140px;
        overflow-y: auto;
    }
    .musica {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        text-align: left;
        padding: 10px 12px;
        min-height: 44px;
        font-size: 0.95em;
        background: var(--painel);
        border-color: var(--linha);
        border-left: 3px solid transparent;
        flex-shrink: 0;
    }
    .musica .nome {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .musica .info {
        font-size: 0.8em;
        color: var(--cinza);
        flex-shrink: 0;
    }
    .musica.atual {
        border-left-color: var(--vermelho);
        background: var(--painel2);
        font-weight: 600;
    }
    .musica.aberta {
        border-left-color: #fff;
    }
    .musica.tocada {
        opacity: 0.45;
    }

    .grupos {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 2px;
    }
    .grupo {
        flex-shrink: 0;
        padding: 10px 14px;
        min-height: 44px;
        font-size: 0.9em;
        border-bottom: 3px solid var(--cor, var(--linha2));
    }
    .grupo.atual {
        background: #fff;
        color: #000;
        font-weight: 700;
    }

    .setas {
        display: grid;
        grid-template-columns: 1fr 1.6fr;
        gap: 8px;
    }
    .seta {
        height: 84px;
        font-size: 2.6em;
        line-height: 1;
    }
    .seta.volta {
        color: var(--cinza);
    }
    .seta.vai {
        background: #fff;
        color: #000;
        border-color: #fff;
        font-weight: 700;
    }

    .camadas {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
    }
    .camada {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        padding: 4px 2px;
        min-height: 48px;
        min-width: 0;
        color: #5a5a5a;
    }
    .camada small {
        font-size: 0.68em;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .camada.on {
        border-color: #3a3a3a;
        color: #fff;
    }
    .bolinha {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--vermelho);
    }
    .camada.on:disabled {
        opacity: 1;
    }
    .dupla {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
    }
    .dupla button {
        min-height: 52px;
        font-size: 1em;
        font-weight: 600;
    }
    .branco {
        background: #fff;
        color: #000;
        border-color: #fff;
    }

    .acoes {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
    }
    .acao {
        min-height: 56px;
        padding: 8px 6px;
        font-size: 0.85em;
        line-height: 1.15;
    }
    .acao.rodando {
        border-color: var(--vermelho);
    }
    .acao.mais {
        background: transparent;
        border-style: dashed;
        color: var(--cinza);
    }
    .aviso {
        font-size: 0.85em;
        color: var(--cinza);
    }

    .musica .tag {
        font-size: 0.75em;
        color: var(--cinza);
        letter-spacing: 0.05em;
        margin-left: auto;
        flex-shrink: 0;
    }
    .musica .tag + .info {
        margin-left: 8px;
    }

    .faixasTela {
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 640px;
        margin: 0 auto;
    }
    .faixa {
        background: var(--painel);
        border: 1px solid var(--linha);
        border-radius: 14px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
    .faixaTopo {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
    }
    .faixaNome {
        font-size: 1.15em;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .para {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
    }
    .para button {
        min-height: 40px;
        padding: 0 16px;
        font-size: 0.95em;
        background: transparent;
    }
    .para button.on {
        background: #fff;
        color: #000;
        border-color: #fff;
        font-weight: 600;
    }
    .confirma {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 0.85em;
        color: #a8a8a8;
        flex-wrap: wrap;
    }
    .faixaVol {
        display: flex;
        align-items: center;
        gap: 14px;
    }
    .faixaVol input {
        flex: 1;
        min-width: 0;
        accent-color: #f2f2f2;
        height: 28px;
    }
    .faixaVol .num {
        width: 2.2em;
        text-align: right;
        font-size: 1.1em;
        font-variant-numeric: tabular-nums;
    }

    /* deitado ou tablet: duas colunas */
    @media (orientation: landscape) and (min-width: 600px) {
        .colunas {
            display: grid;
            grid-template-columns: 1.15fr 1fr;
            gap: 18px;
            align-items: start;
        }
        .musicas {
            max-height: 100px;
        }
        .musica {
            min-height: 40px;
            padding: 8px 12px;
        }
        .seta {
            height: 64px;
        }
    }
</style>
