<script lang="ts">
    // somun tela (02/12): escolha curta em botões lado a lado, com a cara das Configurações do live
    // (o escolhido branco com letra preta; segunda linha opcional em cada botão).
    import { createEventDispatcher } from "svelte"

    export let titulo = ""
    export let opcoes: { value: string; label: string; sub?: string }[] = []
    export let value = ""
    export let dica = ""

    const dispatch = createEventDispatcher()
</script>

<div class="escolha">
    {#if titulo}<p class="titulo">{titulo}</p>{/if}
    <div class="botoes">
        {#each opcoes as o}
            <button class:escolhido={o.value === value} on:click={() => o.value !== value && dispatch("change", o.value)}>
                <span>{o.label}</span>
                {#if o.sub}<small>{o.sub}</small>{/if}
            </button>
        {/each}
    </div>
    {#if dica}<p class="dica">{dica}</p>{/if}
</div>

<style>
    .escolha {
        padding: 14px 0;
        border-bottom: 1px solid #2a2a2a;
    }
    .titulo {
        color: #8c8c8c;
        font-size: 0.78em;
        letter-spacing: 1px;
        text-transform: uppercase;
        margin-bottom: 10px;
    }
    .botoes {
        display: flex;
    }
    button {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        padding: 6px 8px;
        font-family: inherit;
        font-size: 0.92em;
        color: #f2f2f2;
        background-color: #232323;
        border: 1px solid #3a3a3a;
        border-radius: 0;
        cursor: pointer;
    }
    button + button {
        border-inline-start: none;
    }
    button:first-child {
        border-start-start-radius: 6px;
        border-end-start-radius: 6px;
    }
    button:last-child {
        border-start-end-radius: 6px;
        border-end-end-radius: 6px;
    }
    button:hover:not(.escolhido) {
        background-color: #2a2a2a;
    }
    button.escolhido {
        background-color: #ffffff;
        color: #141414;
        cursor: default;
    }
    small {
        font-size: 0.85em;
        opacity: 0.8;
    }
    .dica {
        color: #8c8c8c;
        font-size: 0.85em;
        margin-top: 8px;
        line-height: 1.35;
    }
</style>
