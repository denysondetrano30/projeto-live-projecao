<script lang="ts">
    // Projeto Live (somun Telão, 19/11): nome da música e as partes dela (Verso, Refrão, Ponte…) em
    // botõezinhos em cima dos slides. Substitui a aba "Grupos" da direita.
    // Clique: pula até a parte (rola e marca o 1º slide dela; não põe no telão — decisão de 19/11).
    // Botão direito no botãozinho: "Pôr esta parte no arranjo" (o que o clique da aba Grupos fazia).
    import { fade } from "svelte/transition"
    import { activePopup, autoOpenedTimeline, popupData, selected, shows, showsCache, special } from "../../stores"
    import { removeTemplatesFromShow } from "../helpers/show"
    import { _show } from "../helpers/shows"
    import { deixarPronto, pararVs, tocarVs, vsAbrindo, vsCarregado, vsCarregar, vsDaMusica, vsEstado, vsTocando } from "../../utils/somunVs"
    import { relogio } from "../../utils/somunVsLogica"

    export let showId: string

    // VS (playback) da música aberta
    vsCarregar()
    $: vs = $vsCarregado && show && show.reference?.type !== "scripture" ? vsDaMusica(showId, $vsEstado) : null
    $: vsToca = !!vs && $vsTocando?.vsId === vs.id
    let conferido = ""
    $: if (vs && conferido !== vs.id) {
        // abre as faixas ao escolher a música, para tocar na hora quando ela pedir
        conferido = vs.id
        deixarPronto(vs)
    }
    function abrirVs() {
        popupData.set({ showId })
        activePopup.set("somun_vs")
    }

    $: show = $showsCache[showId]
    $: ref = show ? _show(showId).layouts("active").ref()[0] || [] : []
    $: partes = listarPartes(ref, show)

    function listarPartes(lista: any[], s: any) {
        const vistos = new Set<string>()
        const out: { id: string; nome: string; cor: string; indice: number }[] = []
        lista.forEach((r: any, i: number) => {
            if (!r || r.type === "child") return
            const slide = s?.slides?.[r.id]
            if (!slide || slide.group === "." || vistos.has(r.id)) return
            vistos.add(r.id)
            out.push({ id: r.id, nome: slide.group || "—", cor: slide.color || "", indice: i })
        })
        // nomes repetidos ganham número, como nos slides ("Verso 1", "Verso 2")
        const total: { [nome: string]: number } = {}
        out.forEach((p) => (total[p.nome] = (total[p.nome] || 0) + 1))
        const visto: { [nome: string]: number } = {}
        out.forEach((p) => {
            if (total[p.nome] < 2) return
            visto[p.nome] = (visto[p.nome] || 0) + 1
            p.nome = p.nome + " " + visto[p.nome]
        })
        return out
    }

    function pular(indice: number) {
        selected.set({ id: "slide", data: [{ index: indice, showId }] })
        const slides = document.querySelectorAll(".center .grid > .main")
        const alvo = slides[indice] as HTMLElement | undefined
        alvo?.scrollIntoView({ behavior: "smooth", block: "center" })
    }

    function abrirExtras(aba: string) {
        maisAberto = false
        popupData.set({ aba })
        activePopup.set("pl_show_extras")
    }

    // tela única (02/12): a barra antiga de cima (ShowHeader) saiu; as opções dela vêm para o ⋯
    let maisAberto = false
    function alternarLinhaDoTempo() {
        maisAberto = false
        special.update((a) => ({ ...a, timelineActive: !a.timelineActive }))
        autoOpenedTimeline.set(false)
    }
    function alternarTrava() {
        maisAberto = false
        const travar = !show?.locked
        showsCache.update((a) => {
            if (!a[showId]) return a
            a[showId].locked = travar
            removeTemplatesFromShow(showId)
            return a
        })
        shows.update((a) => {
            if (!a[showId]) return a
            if (travar) a[showId].locked = true
            else delete a[showId].locked
            return a
        })
    }
    function fecharFora(e: MouseEvent) {
        if (!(e.target as HTMLElement).closest(".maisPartes")) maisAberto = false
    }
</script>

<svelte:window on:mousedown={fecharFora} />

{#if show}
    <div class="partes">
        <span class="nome" data-title={show.name}>{show.name}</span>
        <div class="lista">
            <!-- somun tela (01/12): no show da Bíblia não aparecem os botõezinhos de cada versículo -->
            {#each show.reference?.type === "scripture" ? [] : partes as parte (parte.id)}
                <button id={parte.id} class="parte context #pl_parte" style={parte.cor ? `border-color: ${parte.cor}66;` : ""} data-title="Ir para “{parte.nome}”<br>Botão direito: pôr no arranjo" on:click={() => pular(parte.indice)}>
                    {#if parte.cor}<i style="background-color: {parte.cor};" />{/if}
                    {parte.nome}
                </button>
            {/each}
        </div>
        {#if show.reference?.type !== "scripture"}
            <!-- mousedown sem foco: a barra de espaço passa o slide e não pode "clicar" no Parar -->
            <div class="vs" class:tem={!!vs}>
                {#if vs}
                    <button class="tocarVs" class:toca={vsToca} disabled={$vsAbrindo?.vsId === vs.id} on:mousedown|preventDefault on:click={() => (vsToca ? pararVs() : tocarVs(showId))}>
                        {#if $vsAbrindo?.vsId === vs.id}Abrindo…{:else if vsToca}<i class="quadrado" />Parar <b>{relogio($vsTocando?.posicao || 0)}</b>{:else}<i class="seta" />Tocar VS{/if}
                    </button>
                {/if}
                <button class="extras" data-title={vs ? "Faixas, volumes e letra do VS" : "Pôr o playback desta música"} on:mousedown|preventDefault on:click={abrirVs}>{vs ? "Faixas" : "+ VS"}</button>
            </div>
        {/if}
        <div class="maisPartes">
            <button class="extras" data-title="Arranjos, anotações, linha do tempo e travar" on:click={() => (maisAberto = !maisAberto)}>⋯</button>
            {#if maisAberto}
                <div class="menu" transition:fade={{ duration: 80 }}>
                    <button on:click={() => abrirExtras("arranjos")}>Arranjos, anotações e metadados…</button>
                    <button on:click={alternarLinhaDoTempo}
                        >Linha do tempo{#if $special.timelineActive}<b>✓</b>{/if}</button
                    >
                    <button on:click={alternarTrava}
                        >Travar alterações{#if show.locked}<b>✓</b>{/if}</button
                    >
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .partes {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px 8px;
        border-bottom: 1px solid #2a2a2a;
        background-color: var(--primary-darker);
        position: sticky;
        top: 0;
        z-index: 5;
    }
    .nome {
        font-weight: 600;
        font-size: 1.05em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 30%;
    }
    .lista {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        flex: 1;
    }
    button {
        font-family: inherit;
        color: var(--text);
        cursor: pointer;
    }
    .parte {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid #3a3a3a;
        background-color: #1c1c1c;
        font-size: 0.85em;
    }
    .parte:hover {
        background-color: #2a2a2a;
    }
    .parte i {
        width: 7px;
        height: 7px;
        border-radius: 50%;
    }
    .extras {
        border: 1px solid #2a2a2a;
        background: transparent;
        border-radius: 6px;
        padding: 0 10px;
        height: 26px;
        font-size: 1.1em;
    }
    .extras:hover {
        background-color: #232323;
    }
    .vs {
        display: flex;
        gap: 6px;
    }
    .vs .extras {
        font-size: 0.85em;
    }
    .tocarVs {
        display: flex;
        align-items: center;
        gap: 7px;
        height: 26px;
        padding: 0 12px;
        border: 1px solid #3a3a3a;
        border-radius: 6px;
        background-color: #232323;
        font-size: 0.85em;
        font-weight: 600;
        white-space: nowrap;
    }
    .tocarVs.toca {
        background-color: #f2f2f2;
        color: #141414;
    }
    .tocarVs b {
        min-width: 32px;
        font-variant-numeric: tabular-nums;
    }
    .seta {
        border-left: 9px solid currentcolor;
        border-top: 5.5px solid transparent;
        border-bottom: 5.5px solid transparent;
    }
    .quadrado {
        width: 9px;
        height: 9px;
        background-color: currentcolor;
    }
    .maisPartes {
        position: relative;
    }
    .menu {
        position: absolute;
        top: 32px;
        inset-inline-end: 0;
        min-width: 240px;
        display: flex;
        flex-direction: column;
        padding: 6px;
        border-radius: 8px;
        border: 1px solid #3a3a3a;
        background-color: #1c1c1c;
        box-shadow: 0 6px 20px rgb(0 0 0 / 0.5);
        z-index: 60;
    }
    .menu button {
        display: flex;
        justify-content: space-between;
        text-align: start;
        padding: 7px 8px;
        border: none;
        border-radius: 5px;
        background: transparent;
        font-size: 0.9em;
    }
    .menu button:hover {
        background-color: #2a2a2a;
    }
</style>
