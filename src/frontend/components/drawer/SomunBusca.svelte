<script lang="ts">
    // somun tela — busca única (etapa 2 da tela única, 02/12). As abas Músicas, Bíblia e Mídia ficam
    // (decisão dela); enquanto digita, esta lista mostra o que a busca acha nas OUTRAS partes:
    // músicas, Bíblia e mídia. A aba aberta continua filtrando como antes (por isso o grupo dela não
    // aparece aqui). Reaproveita a pesquisa rápida do FreeShow (quicksearch).
    import { createEventDispatcher } from "svelte"
    import { fade } from "svelte/transition"
    import Icon from "../helpers/Icon.svelte"
    import { quicksearch, selectQuicksearchValue } from "../quicksearch/quicksearch"

    export let texto = ""
    export let abaAtiva = ""

    const dispatch = createEventDispatcher()

    let musicas: any[] = []
    let midias: any[] = []
    let vez = 0

    $: buscar(texto, abaAtiva)
    async function buscar(t: string, aba: string) {
        const minha = ++vez
        const valor = t.trim()
        if (valor.length < 2) {
            musicas = []
            midias = []
            return
        }
        const [m, d] = await Promise.all([aba === "shows" ? [] : quicksearch(valor, "shows"), aba === "media" || aba === "audio" ? [] : quicksearch(valor, "media")])
        if (minha !== vez) return
        musicas = m.slice(0, 5)
        midias = d.slice(0, 5)
    }

    $: temLetra = /[a-zà-ú]{2,}/i.test(texto)
    $: mostrarBiblia = temLetra && abaAtiva !== "scripture"
    $: vazio = !musicas.length && !midias.length && !mostrarBiblia

    function escolher(valor: any, noRoteiro = false) {
        selectQuicksearchValue(valor, noRoteiro)
        dispatch("fechar")
    }
</script>

{#if texto.trim().length >= 2 && !vazio}
    <div class="busca" transition:fade={{ duration: 80 }}>
        {#if musicas.length}
            <p class="grupo">Músicas</p>
            {#each musicas as m}
                <div class="linha">
                    <button class="item" data-title="Abre a música (não entra no roteiro)" on:click={() => escolher(m)}>
                        <Icon id="slide" size={0.9} white />
                        <span class="nome">{m.name}</span>
                        {#if m.description}<small>{@html m.description}</small>{/if}
                    </button>
                    <button class="roteiro" data-title="Põe no roteiro, depois do item atual" on:click={() => escolher(m, true)}>+ roteiro</button>
                </div>
            {/each}
        {/if}

        {#if mostrarBiblia}
            <p class="grupo">Bíblia</p>
            <button class="item" on:click={() => dispatch("biblia", texto)}>
                <Icon id="scripture" size={0.9} white />
                <span class="nome">Procurar “{texto.trim()}” na Bíblia</span>
            </button>
        {/if}

        {#if midias.length}
            <p class="grupo">Mídia</p>
            {#each midias as d}
                <button class="item" on:click={() => escolher(d)}>
                    <Icon id={d.icon || "image"} size={0.9} white />
                    <span class="nome">{d.name}</span>
                </button>
            {/each}
        {/if}
    </div>
{/if}

<style>
    .busca {
        position: absolute;
        top: 42px;
        inset-inline-end: 4px;
        width: 420px;
        max-height: 60vh;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        padding: 6px;
        border-radius: 8px;
        border: 1px solid #3a3a3a;
        background-color: #1c1c1c;
        box-shadow: 0 6px 20px rgb(0 0 0 / 0.5);
        z-index: 210;
    }
    .grupo {
        font-size: 0.72em;
        color: #8c8c8c;
        padding: 8px 8px 4px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    button {
        font-family: inherit;
        color: var(--text);
        background: transparent;
        border: none;
        cursor: pointer;
    }
    .linha {
        display: flex;
        align-items: center;
    }
    .item {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        padding: 7px 8px;
        border-radius: 5px;
        text-align: start;
        font-size: 0.9em;
    }
    .item:hover,
    .roteiro:hover {
        background-color: #2a2a2a;
    }
    .nome {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex-shrink: 0;
        max-width: 60%;
    }
    small {
        color: #8c8c8c;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 0.8em;
    }
    .roteiro {
        flex-shrink: 0;
        padding: 5px 9px;
        border-radius: 5px;
        border: 1px solid #3a3a3a;
        color: #a8a8a8;
        font-size: 0.8em;
    }
</style>
