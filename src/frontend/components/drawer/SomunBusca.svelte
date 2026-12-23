<script lang="ts">
    // somun tela — busca única (etapa 2 da tela única, 02/12). As abas Músicas, Bíblia e Mídia ficam
    // (decisão dela); enquanto digita, esta lista mostra o que a busca acha nas OUTRAS partes:
    // músicas, Bíblia e mídia. A aba aberta continua filtrando como antes (por isso o grupo dela não
    // aparece aqui). Reaproveita a pesquisa rápida do FreeShow (quicksearch).
    import { createEventDispatcher } from "svelte"
    import { fade } from "svelte/transition"
    import { get } from "svelte/store"
    import { Main } from "../../../types/IPC/Main"
    import type { LyricSearchResult } from "../../../types/Main"
    import { requestMain } from "../../IPC/main"
    import { convertText } from "../../converters/txt"
    import { activeProject, activeShow, categories, splitLines } from "../../stores"
    import { newToast } from "../../utils/common"
    import { plCifraShow } from "../../utils/projetoLiveCifra"
    import { history } from "../helpers/history"
    import { checkName } from "../helpers/show"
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
    // os botões "Colar letra" e "Colar cifra" ficam sempre no fim, então a lista sempre abre
    $: vazio = false

    // ---- somun (pedido 11, 23/12): músicas da internet na mesma caixa (nome ou trecho da letra)
    let internet: LyricSearchResult[] = []
    let procurando = false
    let espera: ReturnType<typeof setTimeout> | null = null
    let vezInternet = 0
    $: procurarNaInternet(texto)
    function procurarNaInternet(t: string) {
        if (espera) clearTimeout(espera)
        const valor = t.trim()
        const minha = ++vezInternet
        internet = []
        procurando = false
        if (valor.length < 3 || !temLetra) return
        procurando = true
        espera = setTimeout(async () => {
            const achadas = ((await requestMain(Main.SEARCH_LYRICS, { artist: "", title: valor }, undefined, 30000).catch(() => [])) || []) as LyricSearchResult[]
            if (minha !== vezInternet) return
            internet = achadas.slice(0, 6)
            procurando = false
        }, 600)
    }

    const PALAVRAS_PROIBIDAS = ["ZnVjaw==", "Yml0Y2g=", "bmlnZ2E="].map((p) => atob(p))
    let baixando = ""
    async function usarDaInternet(musica: LyricSearchResult) {
        if (baixando) return
        baixando = musica.key + musica.title
        const r: any = await requestMain(Main.GET_LYRICS, { song: musica }, undefined, 40000).catch(() => null)
        baixando = ""
        const letra = String(r?.lyrics || "").trim()
        if (!letra || PALAVRAS_PROIBIDAS.some((p) => letra.includes(p))) {
            newToast("Letra não encontrada. Use Colar letra.")
            return
        }
        // letra sem linha em branco entre as estrofes (vira um slide só): com "Como vier", quebra de 4 em 4
        const letraFinal = semEstrofes(letra) && !Number(get(splitLines)) ? emBlocos(letra, 4) : letra
        const meta = [`Title=${musica.title}`, musica.artist ? `Artist=${musica.artist}` : ""].filter(Boolean).join("\n")
        convertText({ name: musica.title, category: categoriaMusica(), text: `${meta}\n\n${letraFinal}`, origin: String(r?.source || musica.source).toLowerCase() })
        dispatch("fechar")
    }

    function semEstrofes(t: string) {
        return !/\n\s*\n/.test(t.trim()) && t.trim().split("\n").length > 6
    }
    function emBlocos(t: string, n: number) {
        const l = t.trim().split("\n")
        const blocos: string[] = []
        for (let i = 0; i < l.length; i += n) blocos.push(l.slice(i, i + n).join("\n"))
        return blocos.join("\n\n")
    }

    function categoriaMusica() {
        return get(categories).song ? "song" : null // sem Canções, o somunOrganizar cria e move
    }
    function nomeDigitado(conteudo: string) {
        const t = texto.trim()
        if (t && t.length <= 60) return t.charAt(0).toUpperCase() + t.slice(1)
        return (
            conteudo
                .split("\n")
                .find((l) => l.trim() && !/^\[.*\]$/.test(l.trim()))
                ?.trim() || "Música"
        )
    }
    async function lerAreaDeTransferencia() {
        try {
            return (await navigator.clipboard.readText()) || ""
        } catch {
            return ""
        }
    }
    // emergência: a letra copiada vira música na hora (estrofes separadas por linha em branco)
    async function colarLetra() {
        const conteudo = (await lerAreaDeTransferencia()).trim()
        if (!conteudo) {
            newToast("Copie a letra primeiro.")
            return
        }
        convertText({ name: nomeDigitado(conteudo), category: categoriaMusica(), text: semEstrofes(conteudo) && !Number(get(splitLines)) ? emBlocos(conteudo, 4) : conteudo })
        dispatch("fechar")
    }
    // cifra (acordes em cima da letra): a letra vai para o telão e os acordes para o retorno de palco
    async function colarCifra() {
        const conteudo = (await lerAreaDeTransferencia()).trim()
        if (!conteudo) {
            newToast("Copie a cifra primeiro.")
            return
        }
        const { id, show } = plCifraShow(nomeDigitado(conteudo), conteudo)
        show.name = checkName(show.name, id)
        if (categoriaMusica()) show.category = "song"
        const indice = get(activeShow)?.index === undefined ? undefined : get(activeShow)!.index! + 1
        history({ id: "UPDATE", newData: { data: show, remember: { project: get(activeProject), index: indice } }, oldData: { id }, location: { page: "show", id: "show" } })
        dispatch("fechar")
    }

    function escolher(valor: any, noRoteiro = false) {
        selectQuicksearchValue(valor, noRoteiro)
        dispatch("fechar")
    }
</script>

{#if texto.trim().length >= 2 && !vazio}
    <div class="busca" transition:fade={{ duration: 80 }}>
        {#if musicas.length}
            <p class="grupo">Músicas da igreja</p>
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

        {#if internet.length || procurando}
            <p class="grupo">Na internet</p>
            {#if procurando}
                <p class="procurando">Procurando…</p>
            {/if}
            {#each internet as m}
                <button class="item net" class:baixando={baixando === m.key + m.title} on:click={() => usarDaInternet(m)}>
                    {#if m.capa}
                        <img class="capa" src={m.capa} alt="" />
                    {:else}
                        <span class="capa"></span>
                    {/if}
                    <span class="textos">
                        <span class="nome-net">{m.title}</span>
                        <small>{m.artist}</small>
                    </span>
                    <span class="fonte">{m.source}</span>
                </button>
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

        <div class="colar">
            <button on:click={colarLetra}>Colar letra</button>
            <button on:click={colarCifra}>Colar cifra</button>
        </div>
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
    .procurando {
        font-size: 0.8em;
        color: #8c8c8c;
        padding: 4px 8px;
    }
    .net {
        gap: 10px;
    }
    .net.baixando {
        opacity: 0.5;
    }
    .capa {
        width: 34px;
        height: 34px;
        border-radius: 4px;
        flex-shrink: 0;
        object-fit: cover;
        background: #2a2a2a;
    }
    .textos {
        display: flex;
        flex-direction: column;
        min-width: 0;
        flex: 1;
    }
    .nome-net {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .fonte {
        font-size: 0.7em;
        color: #8c8c8c;
        flex-shrink: 0;
    }
    .colar {
        display: flex;
        gap: 8px;
        padding: 8px 2px 2px;
        margin-top: 6px;
        border-top: 1px solid #2a2a2a;
    }
    .colar button {
        flex: 1;
        padding: 8px;
        border-radius: 6px;
        border: 1px solid #3a3a3a;
        font-size: 0.85em;
    }
    .colar button:hover {
        background-color: #2a2a2a;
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
