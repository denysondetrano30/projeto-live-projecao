<script lang="ts">
    // somun tela (pedido 12, 22/12): o "Deck do pastor".
    // Celular: só o passador (slide no ar + setas grandes).
    // Tablet deitado: à esquerda o esboço (colado no próprio tablet, guardado no tela por culto, separado dos slides);
    // à direita relógio, tempo de pregação (desde o 1º slide da Mensagem; com o combinado), no ar + próximo e setas.
    import { onDestroy, onMount } from "svelte"
    import { io } from "socket.io-client"

    const socket = io()
    const enviar = (channel: string, data: any = null) => socket.emit("CONTROLLER", { channel, data })

    let outputId = ""
    let frame = ""
    let proporcao = 16 / 9
    let frameRecebido = true
    type Slide = { texto: string; grupo: string; n?: number; total?: number }
    let dados: { projeto: string; noAr: Slide | null; proximo: Slide | null; nome: string; mensagem: boolean } = { projeto: "", noAr: null, proximo: null, nome: "", mensagem: false }

    socket.on("connect", () => {
        enviar("GET_OUTPUT_ID")
        enviar("SOMUN_ESBOCO")
    })
    socket.on("CONTROLLER", (msg: any) => {
        if (msg.channel === "OUTPUT_FRAME") {
            frame = msg.data?.frame || ""
            if (msg.data?.width && msg.data?.height) proporcao = msg.data.width / msg.data.height
            frameRecebido = true
        } else if (msg.channel === "GET_OUTPUT_ID") outputId = msg.data || ""
        else if (msg.channel === "SOMUN_SLIDES" && msg.data) receberSlides(msg.data)
        else if (msg.channel === "SOMUN_ESBOCO" && msg.data) receberEsboco(msg.data)
    })

    let relogio = ""
    let agora = Date.now()
    const timers: any[] = []
    onMount(() => {
        timers.push(
            setInterval(() => enviar("SOMUN_SLIDES"), 700),
            setInterval(() => {
                if (!outputId || !frameRecebido) return
                frameRecebido = false
                enviar("OUTPUT_FRAME", { outputId })
                setTimeout(() => (frameRecebido = true), 4000)
            }, 1000),
            setInterval(tique, 1000)
        )
        tique()
    })
    onDestroy(() => timers.forEach(clearInterval))
    function tique() {
        agora = Date.now()
        relogio = new Date(agora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    }

    function seta(id: "next" | "previous") {
        enviar("ACTION", { id })
        setTimeout(() => enviar("SOMUN_SLIDES"), 150)
    }
    function teclado(e: KeyboardEvent) {
        if ((e.target as HTMLElement)?.closest("textarea, input, select")) return
        if ([" ", "ArrowRight", "PageDown", "ArrowLeft", "PageUp"].includes(e.key)) e.preventDefault()
        if ([" ", "ArrowRight", "PageDown"].includes(e.key)) seta("next")
        else if (["ArrowLeft", "PageUp"].includes(e.key)) seta("previous")
    }

    $: linha = dados.noAr ? [dados.nome, dados.noAr.grupo, dados.noAr.total ? `${dados.noAr.n} de ${dados.noAr.total}` : ""].filter(Boolean).join(" · ") : ""

    // ---- tempo de pregação
    let inicio = 0
    let combinado = Number(localStorage.getItem("somunCombinado") ?? 40)
    let menuTempo = false
    function chaveInicio() {
        return "somunInicio_" + (dados.projeto || "") + "_" + new Date().toDateString()
    }
    function receberSlides(d: any) {
        const mudouProjeto = d.projeto !== dados.projeto
        dados = d
        if (mudouProjeto) {
            inicio = Number(localStorage.getItem(chaveInicio()) || 0)
            enviar("SOMUN_ESBOCO")
        }
        if (d.mensagem && !inicio) comecar()
    }
    function comecar() {
        inicio = Date.now()
        localStorage.setItem(chaveInicio(), String(inicio))
        menuTempo = false
    }
    function zerar() {
        inicio = 0
        localStorage.removeItem(chaveInicio())
        menuTempo = false
    }
    function mudarCombinado(delta: number) {
        combinado = Math.max(0, combinado + delta)
        localStorage.setItem("somunCombinado", String(combinado))
    }
    function mmss(ms: number) {
        const s = Math.max(0, Math.floor(ms / 1000))
        const h = Math.floor(s / 3600)
        const m = Math.floor((s % 3600) / 60)
        const ss = String(s % 60).padStart(2, "0")
        return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`
    }
    $: decorrido = inicio ? agora - inicio : 0
    $: passou = !!inicio && combinado > 0 && decorrido > combinado * 60000

    // ---- esboço
    let esboco = ""
    let marcas: number[] = []
    let editando = false
    let rascunho = ""
    let letra = Number(localStorage.getItem("somunLetra") || 22)
    function receberEsboco(d: any) {
        if (editando) return
        esboco = d.texto || ""
        marcas = Array.isArray(d.marcas) ? d.marcas : []
    }
    $: paragrafos = esboco.split(/\n/)
    function guardar() {
        enviar("SOMUN_ESBOCO", { texto: esboco, marcas })
    }
    function editar() {
        rascunho = esboco
        editando = true
    }
    function pronto() {
        if (rascunho !== esboco) marcas = []
        esboco = rascunho
        editando = false
        guardar()
    }
    async function colar() {
        try {
            const texto = await navigator.clipboard.readText()
            if (texto) {
                rascunho = texto
                editando = true
                return
            }
        } catch {
            // sem acesso à área de transferência: abre a caixa para colar à mão
        }
        editar()
    }
    function marcar(i: number) {
        if (!paragrafos[i]?.trim()) return
        marcas = marcas.includes(i) ? marcas.filter((m) => m !== i) : [...marcas, i]
        guardar()
    }
    function tamanho(delta: number) {
        letra = Math.min(48, Math.max(14, letra + delta))
        localStorage.setItem("somunLetra", String(letra))
    }
</script>

<svelte:window on:keydown={teclado} />

<div class="pastor">
    <section class="esboco">
        <div class="barra">
            <span class="titulo">Esboço</span>
            {#if editando}
                <button class="branco" on:click={pronto}>Pronto</button>
            {:else}
                <button on:click={() => tamanho(-2)} aria-label="Diminuir letra">A−</button>
                <button on:click={() => tamanho(2)} aria-label="Aumentar letra">A+</button>
                {#if esboco}<button on:click={editar}>Editar</button>{/if}
            {/if}
        </div>
        {#if editando}
            <textarea bind:value={rascunho} style="font-size: {letra}px" placeholder="Cole o esboço aqui"></textarea>
        {:else if esboco}
            <div class="texto" style="font-size: {letra}px">
                {#each paragrafos as p, i}
                    <!-- svelte-ignore a11y-click-events-have-key-events -->
                    <p class:marcado={marcas.includes(i)} class:vazio={!p.trim()} on:click={() => marcar(i)}>{p || " "}</p>
                {/each}
            </div>
        {:else}
            <div class="vazio-esboco">
                <button class="branco grande" on:click={colar}>Colar esboço</button>
            </div>
        {/if}
    </section>

    <section class="passador">
        <div class="topo">
            <div class="marca"><b>deck</b><span class="ponto">.</span><span class="app">PASTOR</span></div>
            <div class="relogio">{relogio}</div>
        </div>

        <div class="tempo" class:passou>
            <button class="tempo-botao" on:click={() => (menuTempo = !menuTempo)}>
                <span class="rotulo">pregação</span>
                <span class="valor">{inicio ? mmss(decorrido) : "—"}</span>
                {#if combinado > 0}<span class="combinado">/ {combinado} min</span>{/if}
            </button>
            {#if menuTempo}
                <div class="menu-tempo">
                    <button on:click={comecar}>{inicio ? "Recomeçar" : "Começar agora"}</button>
                    {#if inicio}<button on:click={zerar}>Zerar</button>{/if}
                    <div class="combinar">
                        <button on:click={() => mudarCombinado(-5)}>−</button>
                        <span>{combinado ? `${combinado} min` : "sem combinado"}</span>
                        <button on:click={() => mudarCombinado(5)}>+</button>
                    </div>
                </div>
            {/if}
        </div>

        <div class="telas">
            <div class="tela">
                <div class="rotulo noar">no ar</div>
                <div class="mini borda-ar" style="aspect-ratio: {proporcao}">
                    {#if frame}
                        <img src={frame} alt="" />
                    {:else if dados.noAr?.texto}
                        <div class="texto-slide">{dados.noAr.texto}</div>
                    {/if}
                </div>
            </div>
            <div class="tela proximo-tela">
                <div class="rotulo">próximo</div>
                <div class="mini" style="aspect-ratio: {proporcao}">
                    {#if dados.proximo}
                        <div class="texto-slide">{dados.proximo.texto || dados.proximo.grupo || ""}</div>
                    {/if}
                </div>
            </div>
        </div>
        <div class="linha">{linha}</div>

        <div class="setas">
            <button class="seta volta" on:click={() => seta("previous")} aria-label="Anterior">‹</button>
            <button class="seta vai" on:click={() => seta("next")} aria-label="Próximo">›</button>
        </div>
    </section>
</div>

<style>
    :global(*) {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        user-select: none;
    }
    :global(html),
    :global(body) {
        height: 100%;
        background: #141414;
    }
    .pastor {
        --preto: #141414;
        --painel: #1c1c1c;
        --painel2: #232323;
        --linha2: #3a3a3a;
        --texto: #f2f2f2;
        --cinza: #8c8c8c;
        --vermelho: #e5483b;
        position: fixed;
        inset: 0;
        display: flex;
        background: var(--preto);
        color: var(--texto);
        font-family:
            "Outfit",
            -apple-system,
            BlinkMacSystemFont,
            "Segoe UI",
            Roboto,
            sans-serif;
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
        font-size: 15px;
        padding: 8px 12px;
    }
    button:active {
        filter: brightness(1.3);
    }
    .branco {
        background: #fff;
        color: #000;
        border-color: #fff;
        font-weight: 600;
    }

    /* ---- celular (ela, 22/12): o esboço em cima e os controles menores embaixo, sem a prévia do Telão */
    .tempo,
    .proximo-tela,
    .relogio,
    .pastor .topo,
    .pastor .telas {
        display: none;
    }
    .pastor {
        flex-direction: column;
    }
    .esboco {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        padding: 12px 14px 8px;
        gap: 10px;
    }
    .passador {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px 14px calc(12px + env(safe-area-inset-bottom));
        border-top: 1px solid #2a2a2a;
        min-width: 0;
    }
    .passador .setas {
        flex: none;
        min-height: 0;
        height: 68px;
    }
    .passador .seta {
        font-size: 44px;
    }
    .topo {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .marca {
        font-size: 24px;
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
        font-size: 11px;
        letter-spacing: 0.15em;
        color: var(--cinza);
        font-weight: 600;
    }
    .telas {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
    }
    .rotulo {
        font-size: 12px;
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
        width: 100%;
        background: #000;
        border: 1px solid var(--linha2);
        border-radius: 8px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .mini.borda-ar {
        border: 2px solid var(--vermelho);
    }
    .mini img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }
    .texto-slide {
        padding: 8px 12px;
        text-align: center;
        white-space: pre-line;
        font-size: 15px;
        line-height: 1.3;
        overflow: hidden;
        max-height: 100%;
    }
    .linha {
        font-size: 14px;
        color: #a8a8a8;
        min-height: 1.2em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .setas {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 1.6fr;
        gap: 10px;
        min-height: 120px;
    }
    .seta {
        font-size: 88px;
        line-height: 1;
        border-radius: 14px;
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

    /* ---- tablet deitado: esboço + passador completo */
    @media (orientation: landscape) and (min-width: 900px) {
        .pastor {
            flex-direction: row;
        }
        .pastor .topo {
            display: flex;
        }
        .pastor .telas {
            display: grid;
        }
        .passador {
            border-top: none;
            gap: 12px;
            padding: 14px 14px calc(16px + env(safe-area-inset-bottom));
        }
        .passador .setas {
            flex: 1;
            height: auto;
            min-height: 120px;
        }
        .esboco {
            display: flex;
            flex-direction: column;
            flex: 1.35;
            min-width: 0;
            border-right: 1px solid #2a2a2a;
            padding: 14px 18px 18px;
            gap: 10px;
        }
        .tempo,
        .proximo-tela {
            display: block;
        }
        .relogio {
            display: block;
            font-size: 34px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
        }
        .passador {
            flex: 1;
            max-width: 460px;
        }
        .telas {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        }
        .texto-slide {
            font-size: 12px;
        }
        .passador .seta {
            font-size: 54px;
        }
    }

    .barra {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .titulo {
        flex: 1;
        font-size: 14px;
        color: var(--cinza);
    }
    .texto {
        flex: 1;
        overflow-y: auto;
        line-height: 1.45;
        user-select: text;
        padding-right: 6px;
    }
    .texto p {
        padding: 2px 6px;
        border-radius: 6px;
        white-space: pre-wrap;
    }
    .texto p.vazio {
        min-height: 0.8em;
    }
    .texto p.marcado {
        background: #f2f2f2;
        color: #141414;
    }
    textarea {
        flex: 1;
        resize: none;
        background: var(--painel);
        color: var(--texto);
        border: 1px solid var(--linha2);
        border-radius: 10px;
        padding: 12px;
        font-family: inherit;
        line-height: 1.45;
        user-select: text;
        outline: none;
    }
    .vazio-esboco {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .grande {
        font-size: 20px;
        padding: 16px 28px;
    }

    .tempo {
        position: relative;
    }
    .tempo-botao {
        width: 100%;
        display: flex;
        align-items: baseline;
        gap: 10px;
        background: var(--painel);
        padding: 10px 14px;
        text-align: left;
    }
    .tempo-botao .rotulo {
        margin: 0;
        font-size: 13px;
    }
    .tempo-botao .valor {
        font-size: 30px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }
    .tempo-botao .combinado {
        color: var(--cinza);
        font-size: 15px;
    }
    .tempo.passou .valor {
        color: var(--vermelho);
    }
    .menu-tempo {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
    }
    .combinar {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 15px;
    }
    .combinar button {
        width: 40px;
    }
</style>
