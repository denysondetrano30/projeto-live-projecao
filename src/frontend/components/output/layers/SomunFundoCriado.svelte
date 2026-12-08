<script lang="ts">
    // somun tela (07/12): um fundo CRIADO no editor "Criar fundo", desenhado ao vivo (WebGL). A receita vem de
    // media[<id>].plCriado e os ajustes do painel "Fundo" de media[<id>].plFundo; os dois chegam pelo store
    // media, então mudam no telão na hora. Ver utils/projetoLiveFundosCriados.ts.
    import { createEventDispatcher, onDestroy, onMount } from "svelte"
    import { media } from "../../../stores"
    import { cfgDe, criarDesenho } from "../../../utils/projetoLiveFundosCriados"
    import type { Desenho } from "../../../utils/projetoLiveFundosCriados"

    export let id: string

    const dispatch = createEventDispatcher()

    $: cfg = cfgDe(id, $media)
    $: ajustes = ($media as any)?.[id]?.plFundo || {}

    let quadro: HTMLDivElement
    let c: HTMLCanvasElement
    let desenho: Desenho | null = null
    let pedido = 0
    let ultimo = 0

    // o lado maior desenhado com 1280px (igual aos outros fundos do somun); o canvas segue a forma da tela
    function medir() {
        if (!quadro || !c) return
        const w = quadro.clientWidth || 1920
        const h = quadro.clientHeight || 1080
        // 08/12: no máximo 1280px, mas nunca maior que o que aparece de verdade (as prévias pequenas, como a
        // do TELÃO e os cartões da aba Fundos, desenhavam em 1280px à toa e deixavam o programa lento)
        // (a prévia usa zoom/escala do CSS: o tamanho que aparece vem do getBoundingClientRect)
        const r = quadro.getBoundingClientRect()
        const visto = Math.min(Math.max(w, h), Math.max(r.width, r.height) || Math.max(w, h))
        const k = Math.min(1280, visto * (window.devicePixelRatio || 1)) / Math.max(w, h)
        const nw = Math.max(16, Math.round(w * k))
        const nh = Math.max(16, Math.round(h * k))
        if (c.width !== nw || c.height !== nh) {
            c.width = nw
            c.height = nh
        }
    }

    function desenhar(agora: number) {
        pedido = requestAnimationFrame(desenhar)
        const dt = ultimo ? Math.min(0.1, (agora - ultimo) / 1000) : 1 / 60
        ultimo = agora
        desenho?.quadro(cfg, dt, agora, ajustes)
    }

    let observador: ResizeObserver | null = null
    onMount(() => {
        medir()
        desenho = criarDesenho(c)
        observador = new ResizeObserver(medir)
        observador.observe(quadro)
        pedido = requestAnimationFrame(desenhar)
        dispatch("loaded")
    })
    onDestroy(() => {
        cancelAnimationFrame(pedido)
        observador?.disconnect()
        desenho?.destruir()
    })
</script>

<div class="fundo" bind:this={quadro}>
    <canvas bind:this={c} width="1280" height="720" />
</div>

<style>
    .fundo {
        position: absolute;
        inset: 0;
        background: #0b0b0b;
        overflow: hidden;
    }
    canvas {
        display: block;
        width: 100%;
        height: 100%;
    }
</style>
