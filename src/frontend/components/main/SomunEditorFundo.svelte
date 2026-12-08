<script lang="ts">
    // somun tela (07/12, pedido dela): a janela "Criar fundo". Monta um fundo livremente (Forma, Acabamento, Cor,
    // Movimento), vê ao vivo e salva: o fundo vai para a aba Fundos. Abre por "+ Criar fundo" na aba Fundos e,
    // num fundo salvo, por botão direito › Editar. Desenho aprovado por ela em 07/12 (ver
    // utils/projetoLiveFundosCriados.ts).
    import { onDestroy, onMount } from "svelte"
    import { get } from "svelte/store"
    import { media, outputs, special, styles, templates } from "../../stores"
    import { visualDaLetraNoTelao } from "../../utils/projetoLivePadroes"
    import { ACABAMENTOS, CFG_INICIO, FORMAS, PALETAS_EDITOR, cfgDe, criarDesenho, editorFundo, fundosCriados, nomeAutomatico, salvarCriado } from "../../utils/projetoLiveFundosCriados"
    import type { CfgCriado, Desenho } from "../../utils/projetoLiveFundosCriados"
    import { FONTES_TEXTO, MISTURAS_TEXTO, PAREDES, TITULOS } from "../../utils/projetoLiveFundosTexto"

    const editandoId: string | null = get(editorFundo)?.id || null
    let cfg: CfgCriado = editandoId ? cfgDe(editandoId, get(media)) : { ...CFG_INICIO }
    let nome = editandoId ? fundosCriados(get(special)).find((f) => f.id === editandoId)?.nome || "" : ""
    let aba = 0
    let letra = true

    const ABAS = ["Forma", "Acabamento", "Cor", "Movimento", "Texto"]
    const DICAS = ["A forma da luz. Escolha uma e ajuste embaixo.", "Como se a luz fosse vista através de um vidro ou de uma textura.", "Uma paleta num toque, ou as cores na mão.", "Quanto e como se mexe. Em qualquer velocidade o loop fecha sem emenda.", "Palavras que se mexem junto com o fundo: várias enchendo a tela, ou um título grande. Ficam mesmo com letra por cima."]
    type Barra = { k: keyof CfgCriado; label: string }
    const BARRAS: Barra[][] = [
        [
            { k: "bri", label: "Brilho" },
            { k: "det", label: "Detalhe" }
        ],
        [{ k: "grao", label: "Grão" }],
        [{ k: "mix", label: "Mistura das duas cores" }],
        [
            { k: "vel", label: "Velocidade" },
            { k: "tam", label: "Tamanho" },
            { k: "dir", label: "Direção" }
        ]
    ]
    // a aba Texto muda as barras conforme o modo
    function barrasDe(a: number, c: CfgCriado): Barra[] {
        if (a < 4) return BARRAS[a]
        if (!c.txModo) return []
        const base: Barra[] = [
            { k: "txVel", label: "Velocidade do texto" },
            { k: "txTam", label: "Tamanho" }
        ]
        if (c.txModo === 1) base.push({ k: "txDens", label: "Densidade" })
        return [...base, { k: "txBrilho", label: "Brilho" }, { k: "txOpac", label: "Opacidade" }]
    }
    // ao escolher o modo, a opacidade e a mistura começam no que fica bom para ele
    function modoTexto(i: number) {
        if (i === 2) cfg = { ...cfg, txModo: 2, txOpac: 90, txMist: 0 }
        else if (i === 1) cfg = { ...cfg, txModo: 1, txOpac: 45, txMist: 1 }
        else cfg = { ...cfg, txModo: 0 }
    }
    function textoCampo(k: "txPal" | "txTitulo" | "txCor" | "txDest", e: Event) {
        cfg = { ...cfg, [k]: (e.currentTarget as HTMLInputElement | HTMLTextAreaElement).value }
    }
    function textoDe(k: keyof CfgCriado, c: CfgCriado) {
        if (k === "vel") return "loop de " + Math.round(40 - (c.vel / 100) * 34) + " s"
        if (k === "dir") return Math.round(c.dir * 3.6) + "°"
        if (k === "txVel") return 1 + Math.round((c.txVel / 100) * 3) + "x por loop"
        return c[k] + "%"
    }
    function mudar(k: keyof CfgCriado, v: any) {
        cfg = { ...cfg, [k]: v }
    }
    function numero(e: Event) {
        return Number((e.currentTarget as HTMLInputElement).value)
    }
    function cor(k: "c1" | "c2" | "bg", e: Event) {
        cfg = { ...cfg, [k]: (e.currentTarget as HTMLInputElement).value, pal: -1 }
    }

    function fechar() {
        editorFundo.set(null)
    }
    function salvar() {
        salvarCriado(editandoId, nome, cfg)
        fechar()
    }
    function comecarDeNovo() {
        cfg = { ...CFG_INICIO }
        aba = 0
    }

    // 08/12 (pedido dela): a letra de exemplo usa o visual das músicas no telão (fonte, tamanho, cor, lugar,
    // caixa); a prévia é o telão 1920x1080 diminuído
    $: visualLetra = visualDaLetraNoTelao([$templates, $styles, $outputs])
    let larguraPrevia = 0
    $: escalaLetra = larguraPrevia / 1920

    // a prévia ao vivo
    let canvas: HTMLCanvasElement
    let desenho: Desenho | null = null
    let pedido = 0
    let ultimo = 0
    function quadro(agora: number) {
        pedido = requestAnimationFrame(quadro)
        const dt = ultimo ? Math.min(0.1, (agora - ultimo) / 1000) : 1 / 60
        ultimo = agora
        desenho?.quadro(cfg, dt, agora)
    }
    onMount(() => {
        // 08/12: desenha no tamanho que aparece (até 1280px), não sempre em 1280px
        const r = canvas.getBoundingClientRect()
        if (r.width > 0) {
            canvas.width = Math.max(320, Math.min(1280, Math.round(r.width * (window.devicePixelRatio || 1))))
            canvas.height = Math.round((canvas.width * 9) / 16)
        }
        desenho = criarDesenho(canvas)
        pedido = requestAnimationFrame(quadro)
    })
    onDestroy(() => {
        cancelAnimationFrame(pedido)
        desenho?.destruir()
    })

    function tecla(e: KeyboardEvent) {
        if (e.key === "Escape") {
            e.stopPropagation()
            fechar()
        }
    }
</script>

<svelte:window on:keydown|capture={tecla} />

<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="fundo-tela" on:mousedown|self={fechar}>
    <div class="janela" role="dialog" aria-label="Criar fundo">
        <div class="topo">
            <div class="icone">tela<span>.</span></div>
            <h1>{editandoId ? "Editar fundo" : "Criar fundo"}</h1>
            <div class="espaco" />
            <button class="fechar" aria-label="Fechar" title="Fechar (Esc)" on:click={fechar}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
            </button>
        </div>

        <div class="corpo">
            <div class="esquerda">
                <div class="previa" bind:clientWidth={larguraPrevia}>
                    <canvas bind:this={canvas} width="1280" height="720" />
                    {#if letra && visualLetra}
                        <div class="telao" style="transform: scale({escalaLetra});">
                            <div class="caixa-letra" style={visualLetra.caixa}>
                                <div class="alinha" style={visualLetra.alinha}>
                                    <div class="linhas">
                                        {#each ["Grande é o Senhor", "e mui digno de louvor"] as l}
                                            <div class="quebra" style={visualLetra.linha}><span style="font-size: 100px;{visualLetra.letra}">{l}</span></div>
                                        {/each}
                                    </div>
                                </div>
                            </div>
                        </div>
                    {:else if letra}
                        <div class="letra">Grande é o Senhor<br />e mui digno de louvor</div>
                    {/if}
                    <div class="resumo">{nomeAutomatico(cfg)}</div>
                </div>
                <div class="linha">
                    <button class="botao-letra" on:click={() => (letra = !letra)}>
                        <span class="caixa" class:marcada={letra} />Mostrar letra por cima
                    </button>
                    <span class="dica-baixo">Sempre em loop, sem emenda. O que você mexe aparece na hora.</span>
                </div>
            </div>

            <div class="painel">
                <div class="abas" role="tablist">
                    {#each ABAS as rotulo, i}
                        <button role="tab" aria-selected={aba === i} class:ativa={aba === i} on:click={() => (aba = i)}>{rotulo}</button>
                    {/each}
                </div>

                <div class="conteudo">
                    <p class="dica">{DICAS[aba]}</p>

                    {#if aba === 0 || aba === 1}
                        <div class="grade">
                            {#each aba === 0 ? FORMAS : ACABAMENTOS as item, i}
                                <button class="tile" class:ativo={(aba === 0 ? cfg.forma : cfg.acab) === i} aria-pressed={(aba === 0 ? cfg.forma : cfg.acab) === i} on:click={() => mudar(aba === 0 ? "forma" : "acab", i)}>
                                    <span class="mini" style="background: {item.thumb};" />
                                    <span>{item.label}</span>
                                </button>
                            {/each}
                        </div>
                    {/if}

                    {#if aba === 2}
                        <div class="paletas">
                            {#each PALETAS_EDITOR as p, i}
                                <button class="paleta" class:ativo={cfg.pal === i} aria-pressed={cfg.pal === i} on:click={() => (cfg = { ...cfg, pal: i, c1: p.c1, c2: p.c2, bg: p.bg })}>
                                    <span class="bola" style="background: linear-gradient(135deg, {p.c1}, {p.c2});" />{p.label}
                                </button>
                            {/each}
                        </div>
                        <div class="cores">
                            <label>Cor 1<input type="color" value={cfg.c1} on:input={(e) => cor("c1", e)} /></label>
                            <label>Cor 2<input type="color" value={cfg.c2} on:input={(e) => cor("c2", e)} /></label>
                            <label>Fundo<input type="color" value={cfg.bg} on:input={(e) => cor("bg", e)} /></label>
                        </div>
                    {/if}

                    {#if aba === 4}
                        <div class="modos">
                            {#each ["Sem texto", "Palavras", "Título"] as rotulo, i}
                                <button class:ativo={cfg.txModo === i} aria-pressed={cfg.txModo === i} on:click={() => modoTexto(i)}>{rotulo}</button>
                            {/each}
                        </div>
                        {#if cfg.txModo === 1}
                            <label class="campo"
                                >Palavras (uma por linha; elas se repetem enchendo a tela)
                                <textarea rows="5" value={cfg.txPal} on:input={(e) => textoCampo("txPal", e)} />
                            </label>
                        {:else if cfg.txModo === 2}
                            <label class="campo"
                                >Título
                                <input type="text" value={cfg.txTitulo} on:input={(e) => textoCampo("txTitulo", e)} />
                            </label>
                        {/if}
                        {#if cfg.txModo}
                            <div class="grade">
                                {#each cfg.txModo === 1 ? PAREDES : TITULOS as item, i}
                                    <button class="tile" class:ativo={(cfg.txModo === 1 ? cfg.txParede : cfg.txTit) === i} aria-pressed={(cfg.txModo === 1 ? cfg.txParede : cfg.txTit) === i} on:click={() => mudar(cfg.txModo === 1 ? "txParede" : "txTit", i)}>
                                        <span class="mini" style="background: {item.thumb};" />
                                        <span>{item.label}</span>
                                    </button>
                                {/each}
                            </div>
                            <div class="fontes">
                                {#each FONTES_TEXTO as f, i}
                                    <button class:ativo={cfg.txFonte === i} aria-pressed={cfg.txFonte === i} style="font-family: {f.css};" on:click={() => mudar("txFonte", i)}>{f.label}</button>
                                {/each}
                                <button class:ativo={cfg.txCaps} aria-pressed={cfg.txCaps} on:click={() => mudar("txCaps", !cfg.txCaps)}>AA maiúsculas</button>
                            </div>
                            <div class="campo">
                                Como o texto se mistura com o fundo
                                <div class="modos">
                                    {#each MISTURAS_TEXTO as rotulo, i}
                                        <button class:ativo={cfg.txMist === i} aria-pressed={cfg.txMist === i} on:click={() => mudar("txMist", i)}>{rotulo}</button>
                                    {/each}
                                </div>
                            </div>
                            <div class="cores">
                                <label>Texto<input type="color" value={cfg.txCor} on:input={(e) => textoCampo("txCor", e)} /></label>
                                <label>Destaque<input type="color" value={cfg.txDest} on:input={(e) => textoCampo("txDest", e)} /></label>
                            </div>
                        {/if}
                    {/if}

                    {#each barrasDe(aba, cfg) as b (b.k)}
                        <label class="barra">
                            <span class="rotulo"><span>{b.label}</span><span class="valor">{textoDe(b.k, cfg)}</span></span>
                            <input type="range" min="0" max="100" value={cfg[b.k]} on:input={(e) => mudar(b.k, numero(e))} />
                        </label>
                    {/each}
                </div>

                <div class="rodape">
                    <label class="nome"
                        >Nome do fundo
                        <input type="text" bind:value={nome} placeholder={nomeAutomatico(cfg)} />
                    </label>
                    <div class="botoes">
                        <button class="salvar" on:click={salvar}>{editandoId ? "Salvar alterações" : "Salvar em Seus fundos"}</button>
                        <button class="secundario" on:click={comecarDeNovo}>Começar de novo</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<style>
    .fundo-tela {
        position: fixed;
        inset: 0;
        z-index: 6000;
        background: rgb(0 0 0 / 0.6);
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Outfit, system-ui, sans-serif;
    }
    .janela {
        width: min(1180px, 94vw);
        height: min(720px, 92vh);
        display: flex;
        flex-direction: column;
        background: #141414;
        color: #f2f2f2;
        border: 1px solid #2a2a2a;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
    }
    .topo {
        height: 52px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 16px 0 20px;
        border-bottom: 1px solid #2a2a2a;
        background: #1c1c1c;
    }
    .icone {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        background: #232323;
        border: 1px solid #3a3a3a;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: 10px;
    }
    .icone span {
        color: #e5483b;
    }
    h1 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
    }
    .espaco {
        flex: 1;
    }
    .fechar {
        width: 36px;
        height: 36px;
        border: none;
        background: transparent;
        color: #a8a8a8;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
    }
    .fechar:hover {
        color: #f2f2f2;
        background: #2a2a2a;
    }
    .corpo {
        flex: 1;
        display: flex;
        gap: 20px;
        padding: 20px;
        min-height: 0;
    }
    .esquerda {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        justify-content: center;
    }
    .previa {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        max-height: calc(100% - 50px);
        border-radius: 12px;
        overflow: hidden;
        background: #000;
        border: 1px solid #2a2a2a;
    }
    .previa canvas {
        display: block;
        width: 100%;
        height: 100%;
    }
    .telao {
        position: absolute;
        left: 0;
        top: 0;
        width: 1920px;
        height: 1080px;
        transform-origin: 0 0;
        pointer-events: none;
    }
    .caixa-letra {
        position: absolute;
        overflow: hidden;
    }
    .alinha {
        height: 100%;
        display: flex;
        text-align: center;
        align-items: center;
        justify-content: center;
    }
    .linhas {
        width: 100%;
        display: flex;
        flex-direction: column;
        text-align: center;
        justify-content: center;
    }
    .quebra {
        width: 100%;
        font-size: 0;
        overflow-wrap: break-word;
    }
    .letra {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        font-size: clamp(18px, 3.2vw, 38px);
        font-weight: 600;
        line-height: 1.25;
        color: #fff;
        text-shadow: 0 2px 12px rgb(0 0 0 / 0.5);
        pointer-events: none;
    }
    .resumo {
        position: absolute;
        left: 14px;
        top: 12px;
        font-size: 11px;
        letter-spacing: 1px;
        text-transform: uppercase;
        color: rgb(255 255 255 / 0.75);
    }
    .linha {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }
    .botao-letra {
        height: 36px;
        padding: 0 14px;
        border-radius: 8px;
        border: 1px solid #3a3a3a;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 13px;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
    }
    .caixa {
        width: 14px;
        height: 14px;
        border-radius: 4px;
        border: 1px solid #8c8c8c;
    }
    .caixa.marcada {
        background: #f2f2f2;
    }
    .dica-baixo {
        font-size: 13px;
        color: #8c8c8c;
    }
    .painel {
        width: 360px;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        background: #1c1c1c;
        border: 1px solid #2a2a2a;
        border-radius: 12px;
        overflow: hidden;
    }
    .abas {
        display: flex;
        border-bottom: 1px solid #2a2a2a;
    }
    .abas button {
        flex: 1;
        height: 46px;
        border: none;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: #8c8c8c;
        font-family: inherit;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
    }
    .abas button.ativa {
        color: #fff;
        border-bottom-color: #f2f2f2;
    }
    .conteudo {
        flex: 1;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        overflow-y: auto;
    }
    .dica {
        margin: 0;
        font-size: 13px;
        color: #a8a8a8;
    }
    .grade {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }
    .tile {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 6px;
        border-radius: 10px;
        background: #232323;
        border: 1px solid #3a3a3a;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 12px;
        text-align: start;
        cursor: pointer;
    }
    .tile.ativo,
    .paleta.ativo {
        border-color: #f2f2f2;
    }
    .tile .mini {
        display: block;
        height: 44px;
        border-radius: 6px;
    }
    .modos {
        display: flex;
        gap: 6px;
    }
    .modos button,
    .fontes button {
        flex: 1;
        height: 34px;
        padding: 0 10px;
        border-radius: 8px;
        background: #232323;
        border: 1px solid #3a3a3a;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
    }
    .modos button.ativo {
        background: #f2f2f2;
        color: #141414;
    }
    .fontes {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
    .fontes button {
        flex: 0 0 auto;
        font-size: 15px;
    }
    .fontes button.ativo {
        border-color: #f2f2f2;
    }
    .campo {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
        color: #a8a8a8;
    }
    .campo textarea,
    .campo input {
        border-radius: 8px;
        border: 1px solid #3a3a3a;
        background: #141414;
        color: #f2f2f2;
        padding: 8px 10px;
        font-family: inherit;
        font-size: 13px;
        resize: vertical;
    }
    .paletas {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }
    .paleta {
        height: 34px;
        padding: 0 12px 0 6px;
        border-radius: 17px;
        background: #232323;
        border: 1px solid #3a3a3a;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
    }
    .bola {
        width: 22px;
        height: 22px;
        border-radius: 11px;
    }
    .cores {
        display: flex;
        gap: 16px;
    }
    .cores label {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
        color: #a8a8a8;
    }
    .cores input {
        width: 44px;
        height: 32px;
        border: 1px solid #3a3a3a;
        border-radius: 8px;
        background: #1c1c1c;
        padding: 2px;
        cursor: pointer;
    }
    .barra {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 13px;
    }
    .rotulo {
        display: flex;
        justify-content: space-between;
    }
    .valor {
        color: #8c8c8c;
    }
    .barra input {
        width: 100%;
        accent-color: #f2f2f2;
        margin: 0;
    }
    .rodape {
        padding: 14px 16px;
        border-top: 1px solid #2a2a2a;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .nome {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
        color: #a8a8a8;
    }
    .nome input {
        height: 38px;
        border-radius: 8px;
        border: 1px solid #3a3a3a;
        background: #141414;
        color: #f2f2f2;
        padding: 0 12px;
        font-family: inherit;
        font-size: 14px;
    }
    .botoes {
        display: flex;
        gap: 10px;
    }
    .salvar {
        flex: 1;
        height: 44px;
        border-radius: 10px;
        border: none;
        background: #fff;
        color: #141414;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
    }
    .secundario {
        height: 44px;
        padding: 0 16px;
        border-radius: 10px;
        border: 1px solid #3a3a3a;
        background: transparent;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 14px;
        cursor: pointer;
    }
    button:focus-visible,
    input:focus-visible {
        outline: 2px solid #f2f2f2;
        outline-offset: 2px;
    }
</style>
