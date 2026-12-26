<script lang="ts">
    // somun tela (pedido 14, aprovado 26/12): Palco por modelos. Escolher um cartão, ajustar Tamanho e Relógio,
    // "Usar este". "Editar livre (avançado)" abre o editor de sempre (nada some).
    import { stageShows } from "../../stores"
    import { updateSortedStageItems } from "../edit/scripts/itemHelpers"
    import { history } from "../helpers/history"
    import SomunEscolha from "../settings/somun/SomunEscolha.svelte"
    import { updateStageShow } from "./stage"
    import { montar, TAMANHOS, type Modelo } from "./somunPalco"

    export let stageId: string

    const MODELOS: { id: Modelo; nome: string }[] = [
        { id: "letra_proximo", nome: "Letra + próximo" },
        { id: "letra_grande", nome: "Letra grande" },
        { id: "relogio_contagem", nome: "Relógio + contagem" },
        { id: "esboco", nome: "Esboço do pastor" }
    ]

    $: atual = $stageShows[stageId]?.settings?.somunModelo || null
    let escolhido: Modelo = "letra_proximo"
    let tamanho = "A"
    let relogio = true
    let lido = ""
    $: if (stageId !== lido) ler()
    function ler() {
        lido = stageId
        const a = $stageShows[stageId]?.settings?.somunModelo
        escolhido = a?.modelo || "letra_proximo"
        tamanho = a?.tamanho || "A"
        relogio = a?.relogio ?? true
    }

    function usar() {
        const stage = $stageShows[stageId]
        if (!stage) return
        const itens = montar(escolhido, TAMANHOS[tamanho] || 1, relogio)
        history({ id: "UPDATE", newData: { data: itens, key: "items" }, oldData: { id: stageId }, location: { page: "stage", id: "stage_item_content" } })
        stageShows.update((a) => {
            if (!a[stageId]) return a
            a[stageId].settings = { ...(a[stageId].settings || {}), labels: false, somunModelo: { modelo: escolhido, tamanho, relogio, aplicado: true } } as any
            a[stageId].itemOrder = Object.keys(itens)
            a[stageId].modified = Date.now()
            return a
        })
        updateSortedStageItems()
        updateStageShow()
    }

    function editarLivre() {
        stageShows.update((a) => {
            if (!a[stageId]) return a
            const s: any = a[stageId].settings || {}
            a[stageId].settings = { ...s, somunModelo: { ...(s.somunModelo || { modelo: escolhido, tamanho, relogio }), livre: true } }
            return a
        })
    }

    $: emUso = atual && atual.aplicado !== false && atual.modelo === escolhido && atual.tamanho === tamanho && (atual.relogio ?? true) === relogio && Object.keys($stageShows[stageId]?.items || {}).length
</script>

<div class="palco">
    <div class="cartoes">
        {#each MODELOS as m}
            <button class="cartao" class:sel={escolhido === m.id} on:click={() => (escolhido = m.id)}>
                <div class="previa {m.id}">
                    {#if m.id === "letra_proximo"}
                        <div class="l1">Grande é o Senhor</div>
                        <div class="l2">e mui digno de louvor</div>
                    {:else if m.id === "letra_grande"}
                        <div class="l1 grande">Grande é o Senhor</div>
                    {:else if m.id === "relogio_contagem"}
                        <div class="rel">19:28</div>
                        <div class="cont">4:59</div>
                    {:else}
                        <div class="notas">
                            <span>1. A graça</span>
                            <span>2. A fé</span>
                            <span>3. O amor</span>
                        </div>
                    {/if}
                    {#if relogio && m.id !== "relogio_contagem"}<span class="relp">19:28</span>{/if}
                </div>
                <span class="nome">{m.nome}</span>
            </button>
        {/each}
    </div>

    <div class="ajustes">
        <SomunEscolha titulo="Tamanho" opcoes={Object.keys(TAMANHOS).map((t) => ({ value: t, label: t }))} value={tamanho} on:change={(e) => (tamanho = e.detail)} />
        <SomunEscolha
            titulo="Relógio"
            opcoes={[
                { value: "sim", label: "Mostrar" },
                { value: "nao", label: "Esconder" }
            ]}
            value={relogio ? "sim" : "nao"}
            on:change={(e) => (relogio = e.detail === "sim")}
        />
    </div>

    <div class="pe">
        <button class="livre" on:click={editarLivre}>▸ Editar livre (avançado)</button>
        <button class="usar" disabled={!!emUso} on:click={usar}>{emUso ? "Em uso" : "Usar este"}</button>
    </div>
</div>

<style>
    .palco {
        display: flex;
        flex-direction: column;
        gap: 18px;
        max-width: 980px;
        margin: 0 auto;
        padding: 30px;
        width: 100%;
        height: 100%;
        overflow-y: auto;
        justify-content: center;
    }
    .cartoes {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 14px;
    }
    .cartao {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px;
        border: 1px solid #2a2a2a;
        border-radius: 10px;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        cursor: pointer;
    }
    .cartao:hover {
        border-color: #3a3a3a;
    }
    .cartao.sel {
        border-color: #ffffff;
        box-shadow: 0 0 0 1px #ffffff;
    }
    .nome {
        font-size: 0.9em;
    }
    .previa {
        position: relative;
        aspect-ratio: 16 / 9;
        background: #000;
        border-radius: 6px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 6px;
        padding: 10px;
        font-weight: 700;
    }
    .l1 {
        font-size: 0.85em;
        color: #fff;
        text-align: center;
    }
    .l1.grande {
        font-size: 1.15em;
    }
    .l2 {
        font-size: 0.6em;
        color: #8c8c8c;
        text-align: center;
    }
    .rel {
        font-size: 0.9em;
        color: #a8a8a8;
    }
    .cont {
        font-size: 1.6em;
        color: #fff;
        font-feature-settings: "tnum" 1;
    }
    .notas {
        align-self: stretch;
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 0.62em;
        text-align: start;
        color: #f2f2f2;
        font-weight: 500;
    }
    .relp {
        position: absolute;
        top: 4px;
        right: 6px;
        font-size: 0.5em;
        color: #a8a8a8;
    }
    .ajustes {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
    }
    .pe {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    .livre {
        border: none;
        background: none;
        color: #a8a8a8;
        font-family: inherit;
        cursor: pointer;
    }
    .livre:hover {
        color: #f2f2f2;
    }
    .usar {
        padding: 10px 26px;
        border-radius: 8px;
        border: none;
        background: #ffffff;
        color: #000;
        font-family: inherit;
        font-weight: 700;
        cursor: pointer;
    }
    .usar:disabled {
        background: #232323;
        color: #8c8c8c;
        cursor: default;
    }
</style>
