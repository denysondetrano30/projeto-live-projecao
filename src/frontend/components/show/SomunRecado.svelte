<script lang="ts">
    // somun tela (desenho 25): a banda avisou, pelo Timbres, para onde vai.
    import { fade } from "svelte/transition"
    import { activeShow, outLocked, outputs, showsCache } from "../../stores"
    import { foraDoAr } from "../../utils/somunCamadas"
    import { mostrarDaBanda, recadoDaBanda, vamosPara, vsTocando } from "../../utils/somunVs"
    import { relogio } from "../../utils/somunVsLogica"

    // os outros entram só para refazer a conta quando mudam
    const ler = (..._mudou: any[]) => recadoDaBanda()
    $: recado = ler($vamosPara, $vsTocando, $outputs, $foraDoAr, $showsCache)
</script>

{#if recado}
    <div class="recado" transition:fade={{ duration: 100 }}>
        <div class="texto">
            <span
                >A banda vai para{#if recado.id !== $activeShow?.id}&nbsp;· {recado.musica}{/if}</span
            >
            <b>{recado.nome}</b>
        </div>
        {#if recado.botao}
            <!-- sem foco: a barra de espaço passa o slide e não pode "clicar" aqui -->
            <button disabled={$outLocked} data-title={$outLocked ? "O telão está travado" : ""} on:mousedown|preventDefault on:click={mostrarDaBanda}>{recado.botao}</button>
        {:else}
            <span class="sozinha">A letra vai sozinha, em {relogio(Math.ceil(recado.falta))}</span>
        {/if}
    </div>
{/if}

<style>
    .recado {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin: 10px 14px 4px;
        padding: 12px 14px 12px 24px;
        border-radius: 12px;
        background-color: #f2f2f2;
        color: #141414;
        flex-shrink: 0;
    }
    .texto {
        display: flex;
        flex-direction: column;
        min-width: 0;
        line-height: 1.2;
    }
    span {
        font-size: 0.9em;
        color: #4a4a4a;
    }
    b {
        font-size: 1.7em;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    button {
        font-family: inherit;
        font-size: 1.15em;
        font-weight: 600;
        padding: 14px 22px;
        border: none;
        border-radius: 9px;
        background-color: #141414;
        color: #f2f2f2;
        white-space: nowrap;
        cursor: pointer;
    }
    button:hover {
        background-color: #2a2a2a;
    }
    button:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .sozinha {
        font-size: 1em;
        padding-inline-end: 10px;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }
</style>
