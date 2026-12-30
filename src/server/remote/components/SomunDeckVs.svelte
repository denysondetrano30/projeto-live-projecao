<script lang="ts">
    // somun tela: o cartão do VS no Deck (desenho 20). Parar/Tocar, tempo, barra e o botão "Faixas".
    import { createEventDispatcher } from "svelte"

    export let tocando = false
    export let posicao = 0
    export let duracao = 0
    export let aberto = false // faixas abertas
    export let outra = "" // nome da música quando o VS que toca é de outra música

    const dispatch = createEventDispatcher()

    function tempo(s: number) {
        const t = Math.max(0, Math.floor(s || 0))
        return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0")
    }
    $: parte = duracao > 0 ? Math.min(1, Math.max(0, posicao / duracao)) : 0
</script>

<div class="vs">
    {#if outra}<div class="outra">{outra}</div>{/if}
    <div class="fila">
        <button class="toca" class:parar={tocando} on:click={() => dispatch("tocar")}>
            {#if tocando}
                <i class="quadrado" />Parar
            {:else}
                <svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 4v16l13 -8z" fill="currentColor" /></svg>Tocar
            {/if}
        </button>
        <div class="tempo">
            <b>{tempo(posicao)}</b>
            <span>de {tempo(duracao)}</span>
        </div>
        <button class="faixas" class:aberto on:click={() => dispatch("faixas")}>
            Faixas
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d={aberto ? "M6 15l6 -6l6 6" : "M6 9l6 6l6 -6"} /></svg>
        </button>
    </div>
    <div class="barra"><i style="width: {parte * 100}%" /></div>
</div>

<style>
    .vs {
        border: 1px solid #3a3a3a;
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: #1c1c1c;
    }
    .outra {
        font-size: 0.8em;
        color: #8c8c8c;
        margin-bottom: -4px;
    }
    .fila {
        display: flex;
        align-items: center;
        gap: 12px;
    }
    button {
        font-family: inherit;
        border-radius: 10px;
        cursor: pointer;
        touch-action: manipulation;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 52px;
        font-size: 1.05em;
    }
    button:active {
        filter: brightness(1.2);
    }
    .toca {
        background: #fff;
        color: #000;
        border: 1px solid #fff;
        font-weight: 600;
        padding: 0 18px;
        min-width: 116px;
    }
    .quadrado {
        width: 14px;
        height: 14px;
        background: #000;
        border-radius: 2px;
    }
    .tempo {
        display: flex;
        flex-direction: column;
        line-height: 1.1;
        flex: 1;
        min-width: 0;
    }
    .tempo b {
        font-size: 1.35em;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }
    .tempo span {
        font-size: 0.8em;
        color: #8c8c8c;
    }
    .faixas {
        background: #232323;
        color: #f2f2f2;
        border: 1px solid #3a3a3a;
        padding: 0 14px;
    }
    .faixas.aberto {
        border-color: #8c8c8c;
    }
    .barra {
        height: 6px;
        border-radius: 3px;
        background: #2a2a2a;
        overflow: hidden;
    }
    .barra i {
        display: block;
        height: 100%;
        background: #f2f2f2;
        border-radius: 3px;
    }
</style>
