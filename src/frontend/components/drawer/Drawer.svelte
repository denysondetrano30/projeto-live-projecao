<script lang="ts">
    import { onDestroy } from "svelte"
    import type { DrawerTabIds } from "../../../types/Tabs"
    import { activeDrawerTab, activeEdit, activePage, activePopup, activeProject, activeShow, activeTriggerFunction, dictionary, drawer, drawerOpenedInEdit, drawerTabsData, focusMode, labelsDisabled, mediaOptions, os, previousShow, projects, quickTextCache, scriptureSettings, selected, showsCache } from "../../stores"
    import { DEFAULT_DRAWER_HEIGHT, DEFAULT_WIDTH, MENU_BAR_HEIGHT } from "../../utils/common"
    import { startResizing, stopResizing } from "../../utils/cursor"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import { getNormalizedKey, shouldOpenReplace } from "../../utils/shortcuts"
    import { isTypingTarget } from "../../utils/shortcutsHelper"
    import { drawerTabs } from "../../values/tabs"
    import { layoutClassico } from "../../utils/projetoLiveLayout"
    import Content from "../drawer/Content.svelte"
    import Navigation from "../drawer/Navigation.svelte"
    import { keysToID } from "../helpers/array"
    import { history } from "../helpers/history"
    import Icon from "../helpers/Icon.svelte"
    import { selectTextOnFocus } from "../helpers/inputActions"
    import { setOutput } from "../helpers/output"
    import { loadShows } from "../helpers/setShow"
    import { getLayoutRef } from "../helpers/show"
    import { updateOut } from "../helpers/showActions"
    import T from "../helpers/T.svelte"
    import Button from "../inputs/Button.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Resizeable from "../system/Resizeable.svelte"
    import Info from "./info/Info.svelte"
    import SomunBusca from "./SomunBusca.svelte"

    const minHeight = 40
    const topHeight = 40
    let maxHeight = window.innerHeight - topHeight - ($os.platform === "win32" ? MENU_BAR_HEIGHT - 0.3 : 0)
    $: height = $drawer.height

    let move = false
    let mouse: null | { x: number; y: number; offsetY: number } = null
    function mousedown(e: any) {
        if (e.target.closest(".search")) return

        startResizing("ns-resize")

        maxHeight = window.innerHeight - topHeight - ($os.platform === "win32" ? MENU_BAR_HEIGHT - 0.3 : 0)
        mouse = {
            x: e.clientX,
            y: e.clientY,
            offsetY: window.innerHeight - height - e.clientY
        }
    }

    // open drawer if autoclosed
    $: if ($activePage === "show" && $drawer.autoclosed) setTimeout(() => drawer.set({ height: $drawer.stored ?? DEFAULT_DRAWER_HEIGHT, stored: null }), 100)

    let animFrame: number | null = null
    function mousemove(e: any) {
        if (!mouse) return

        if ($selected?.id || $selected?.data?.length) selected.set({ id: null, data: [] })

        if (animFrame) return
        animFrame = requestAnimationFrame(() => {
            animFrame = null
            if (!mouse) return

            const newHeight = getHeight(window.innerHeight - e.clientY - mouse.offsetY)
            if (newHeight !== $drawer.height) {
                drawer.set({ height: newHeight, stored: null })

                const isClosed = newHeight <= minHeight
                if (isClosed) drawerOpenedInEdit.set(false)
                else if ($activePage === "edit") drawerOpenedInEdit.set(true)
            }
        })
    }

    function getHeight(height: number) {
        if (height < minHeight * 2) return minHeight
        if (height > maxHeight) return maxHeight
        move = true
        return height
    }

    $: storeHeight = $drawer.stored
    function click(e: any) {
        if ((height > minHeight && e?.target?.closest("button")) || move || e?.target instanceof HTMLInputElement) {
            move = false
            return
        }

        if (height > minHeight) {
            // close drawer
            if (e === null || e?.target.classList.contains("top") || e?.target?.closest("#" + $activeDrawerTab)) closeDrawer()
            drawerOpenedInEdit.set(false)
            return
        }

        // open drawer
        drawer.set({ height: storeHeight === null || storeHeight < DEFAULT_DRAWER_HEIGHT ? DEFAULT_DRAWER_HEIGHT : storeHeight, stored: null })
        if ($activePage === "edit") drawerOpenedInEdit.set(true)

        // if drawer is closed when searching, set category to "all"
        if (e === null && ["shows", "overlays", "templates", "media", "audio"].includes($activeDrawerTab)) {
            if ($activeDrawerTab === "media") mediaOptions.update((a) => ({ ...a, view: "all" }))
            drawerTabsData.update((a) => {
                a[$activeDrawerTab].activeSubTab = "all"
                return a
            })
        }
    }

    function closeDrawer() {
        drawer.set({ height: minHeight, stored: height })
        drawerOpenedInEdit.set(false)
    }

    function mouseup(e: any) {
        if (!e.target.closest("input") && !e.target.closest(".contextMenu") && !searchValue.length) searchActive = false

        if (animFrame) {
            cancelAnimationFrame(animFrame)
            animFrame = null
        }
        if (mouse) {
            stopResizing()
            mouse = null
        }
        if (!e.target.closest(".top")) move = false
    }

    onDestroy(() => {
        if (animFrame) cancelAnimationFrame(animFrame)
        if (mouse) stopResizing()
    })

    $: activeTab = $activeDrawerTab
    function openDrawerTab(tab: { id: string; name: string; icon: string }) {
        const newId = tab.id as DrawerTabIds
        if ($activeDrawerTab === newId) return

        // open visually immediately
        activeTab = newId

        // allow click event first
        setTimeout(() => {
            activeDrawerTab.set(newId)

            // remove focus for search function to work
            setTimeout(() => (document.activeElement as any)?.blur(), 10)
        }, 10)
    }

    let searchValue = ""
    $: if ($activeDrawerTab) searchValue = ""
    // single space normalization for search input
    const removeWhitespace = (v: string) => v.trim().replace(/\s+/g, " ")
    $: searchValue = removeWhitespace(searchValue) + (searchValue.endsWith(" ") ? " " : "")
    function search() {
        if (storeHeight === null && $drawer.height > minHeight) return

        click(null)
        // if ($activeDrawerTab === "shows") {
        // }
    }

    let firstMatch: null | any = null
    let searchElem: HTMLInputElement | undefined
    async function keydown(e: KeyboardEvent) {
        if (e.shiftKey || e.altKey) return

        const ctrlKey = e.ctrlKey || e.metaKey ? getNormalizedKey(e) : ""

        if (ctrlKey === "f") {
            if ($activePopup === "show" || shouldOpenReplace()) return
            focusSearch()

            // auto change to "Shows" tab, when closed on a "Media" tab, as commonly people don't change back after adding backgrounds
            // (not really needed as we have Quick search)
            const isClosed = $drawer.height <= minHeight
            const mediaTab = ["media", "audio"].includes($activeDrawerTab)
            if (isClosed && mediaTab) {
                activeDrawerTab.set("shows")
                drawerTabsData.update((a) => {
                    a.shows.activeSubTab = "all"
                    return a
                })
            }
        } else if (ctrlKey === "d" && !isTypingTarget(document.activeElement)) {
            if (!$selected?.id && !$activeEdit.items.length) click(null)
        } else if (e.key === "Enter") {
            if (document.activeElement !== searchElem || !searchValue.trim().length || !firstMatch || $focusMode) return
            if ($activeDrawerTab !== "shows") return

            let match = $activeShow?.data?.searchInput === true ? { id: $activeShow.id } : firstMatch

            // create from search
            if (match === "SEARCH_CREATE") {
                const name = searchValue.trim()
                quickTextCache.set({ name: name[0]?.toUpperCase() + name.slice(1), text: "", fromSearch: true })
                activePopup.set("show")
                return
            }

            if (!$activeProject) {
                // open the show
                activeShow.set({ id: match.id, type: "show" })
                return
            }

            // play
            if (e.ctrlKey || e.metaKey) {
                const showId = match.id
                await loadShows([showId])
                if (!$showsCache[showId]) return

                let layoutRef = getLayoutRef(showId)
                let firstEnabledIndex = layoutRef.findIndex((a) => !a.data.disabled)
                if (firstEnabledIndex === -1) return

                updateOut("active", firstEnabledIndex, layoutRef)
                setOutput("slide", { id: showId, layout: $showsCache[showId].settings.activeLayout, index: firstEnabledIndex })
                return
            }

            searchElem.select()
            let newIndex = ($activeShow?.index ?? $projects[$activeProject]?.shows?.length - 1) + 1
            if ($activePage === "show") history({ id: "UPDATE", newData: { key: "shows", index: newIndex, data: { id: match.id } }, oldData: { id: $activeProject }, location: { page: "show", id: "project_ref" } })
            activeShow.set({ ...match, index: newIndex })
            searchValue = ""
        }
    }

    function searchKeydown(e: KeyboardEvent) {
        if (e.key === "Escape") {
            buscaAberta = false
            searchActive = false
            searchValue = ""
        }
    }

    $: if ($activeShow?.type === undefined || $activeShow?.type === "show") previousShow.set(JSON.stringify($activeShow))

    $: tabs = keysToID(drawerTabs)

    let searchActive = false
    $: if (searchActive) {
        setTimeout(() => {
            searchElem?.focus()
        }, 10)
    }
    $: if ($activeTriggerFunction === "drawer_search") focusSearch()
    function focusSearch() {
        searchActive = false
        setTimeout(() => (searchActive = true))
    }

    const hiddenInFocusMode = ["templates", "calendar"]

    // Projeto Live (somun): abas na própria barra, sem menu suspenso (27/11, pedido dela): Músicas, Bíblia,
    // Mídia (com Áudio), Sobreposições, Temporizadores, Ações, Cenas e Máscaras. Projetores abre pelo "⋯".
    // Fora de vista no somun (decisão dela, sem religar; o código continua): Modelos, Calendário,
    // Variáveis e Interações. Os modelos continuam funcionando por baixo (Bíblia e músicas usam).
    const plMais: { id: string; aba: string; sub?: string; nome: string; icone: string }[] = [
        { id: "overlays", aba: "overlays", nome: "Sobreposições", icone: "overlays" },
        { id: "timer", aba: "functions", sub: "timer", nome: "Temporizadores", icone: "timer" },
        { id: "scenes", aba: "functions", sub: "scenes", nome: "Cenas", icone: "scene" }
    ]
    function plAbrir(id: string) {
        const tab = tabs.find((t) => t.id === id)
        if (tab) openDrawerTab(tab)
    }
    function plAbrirMais(item: { aba: string; sub?: string }) {
        if (item.sub) {
            drawerTabsData.update((a) => {
                if (!a[item.aba]) a[item.aba] = { enabled: true, activeSubTab: item.sub || null }
                else a[item.aba].activeSubTab = item.sub!
                return a
            })
        }
        plAbrir(item.aba)
    }
    function plMaisVisivel(item: { aba: string; sub?: string }) {
        if (!plVisivel(item.aba)) return false
        if (item.sub === "timer") return getAccess("timers").global !== "none"
        if (item.sub) return getAccess(item.sub).global !== "none"
        return true
    }
    function plVisivel(id: string) {
        return $drawerTabsData[id]?.enabled !== false && getAccess(id).global !== "none" && (!$focusMode || !hiddenInFocusMode.includes(id))
    }
    $: plSubFuncoes = $drawerTabsData.functions?.activeSubTab || ""
    $: plMaisAtivo = activeTab === "overlays" ? plMais[0] : activeTab === "functions" ? plMais.find((m) => m.sub === plSubFuncoes) || null : null
    $: plExtraAtivo = activeTab === "projectors" ? tabs.find((t) => t.id === activeTab) : null
    // tela única (02/12): Ações saiu da fileira e abre pelo ⋯ de cima
    $: plAcoesAtivo = activeTab === "functions" && plSubFuncoes === "actions"

    // busca única (02/12): lista com o que a busca acha nas outras partes
    let buscaAberta = false
    function fecharBuscaFora(e: MouseEvent) {
        const alvo = e.target as HTMLElement
        if (!alvo.closest(".busca") && !alvo.closest(".drawer_search")) buscaAberta = false
    }
    function buscarNaBiblia(texto: string) {
        buscaAberta = false
        plAbrir("scripture")
        setTimeout(() => {
            searchValue = texto
            searchElem?.focus()
        }, 80)
    }
</script>

<svelte:window on:mouseup={mouseup} on:mousemove={mousemove} on:keydown={keydown} on:mousedown={fecharBuscaFora} />

<!-- <Resizeable id="drawer" side="bottom" minWidth={50}> -->
<section class="drawer" style="height: {height}px">
    <div
        class="top context #drawer_top"
        on:mousedown={mousedown}
        on:click={click}
        on:keydown={() => {
            // does not work and prevents search input keys
            // if (e.key === "Enter" || e.key === " ") {
            //     e.preventDefault()
            //     click(e)
            // }
        }}
    >
        <!-- role="button"
        tabindex="0" -->
        {#if !$layoutClassico}
            <span class="tabs plTabs">
                {#if plVisivel("shows")}
                    <button class="plAba" class:ativa={activeTab === "shows"} data-title="Músicas [Ctrl+1]" on:click={() => plAbrir("shows")} on:dblclick={closeDrawer}>Músicas</button>
                {/if}
                {#if plVisivel("scripture")}
                    <button class="plAba" class:ativa={activeTab === "scripture"} data-title="Bíblia" on:click={() => plAbrir("scripture")} on:dblclick={closeDrawer}>Bíblia</button>
                {/if}
                {#if plVisivel("media") || plVisivel("audio")}
                    <button class="plAba" class:ativa={activeTab === "media" || activeTab === "audio"} data-title="Mídia e áudio" on:click={() => plAbrir(activeTab === "audio" ? "audio" : "media")} on:dblclick={closeDrawer}>Mídia</button>
                    {#if activeTab === "media" || activeTab === "audio"}
                        <span class="plSub">
                            <button class:ativa={activeTab === "media"} on:click={() => plAbrir("media")}>Imagens e vídeos</button>
                            <button class:ativa={activeTab === "audio"} on:click={() => plAbrir("audio")}>Áudio</button>
                        </span>
                    {/if}
                {/if}
                {#if plVisivel("fundos")}
                    <button class="plAba" class:ativa={activeTab === "fundos"} data-title="Fundos: repetem atrás da letra" on:click={() => plAbrir("fundos")} on:dblclick={closeDrawer}>Fundos</button>
                {/if}
                {#each plMais as item}
                    {#if plMaisVisivel(item)}
                        <button class="plAba" class:ativa={plMaisAtivo?.id === item.id} data-title={item.nome} on:click={() => plAbrirMais(item)} on:dblclick={closeDrawer}>{item.nome}</button>
                    {/if}
                {/each}
                {#if plVisivel("masks")}
                    <button class="plAba" class:ativa={activeTab === "masks"} data-title="Máscaras" on:click={() => plAbrir("masks")} on:dblclick={closeDrawer}>Máscaras</button>
                {/if}
                {#if plAcoesAtivo}
                    <button class="plAba ativa" data-title="Aberto pelo ⋯ de cima" on:click={() => plAbrir("shows")}>Ações ×</button>
                {/if}
                {#if plExtraAtivo}
                    <button class="plAba ativa" data-title="Aberto pelo ⋯ de cima" on:click={() => plAbrir("shows")}><T id={plExtraAtivo.name} /> ×</button>
                {/if}
            </span>
        {:else}
        <span class="tabs">
            {#each tabs as tab, i}
                {#if $drawerTabsData[tab.id]?.enabled !== false && getAccess(tab.id).global !== "none" && (!$focusMode || !hiddenInFocusMode.includes(tab.id))}
                    <!-- overflow: unset; -->
                    <MaterialButton id={tab.id} style="border-radius: 0;border-bottom: 2px solid var(--primary);padding: 0.2em 0.8em;" class="context #drawer_top" title="<b>{tab.name.split('.')[0]}.{tab.name.split('.')[1]}</b>{tab.title ? `\n${tab.title}` : ''} [Ctrl+{i + 1}]" isActive={activeTab === tab.id} on:click={() => openDrawerTab(tab)} on:dblclick={closeDrawer}>
                        <Icon id={tab.icon} size={1.3} white={activeTab === tab.id} />
                        {#if !$labelsDisabled && !$focusMode}
                            <span><T id={tab.name} /></span>
                        {/if}
                    </MaterialButton>
                {/if}
            {/each}
        </span>
        {/if}

        <input
            bind:this={searchElem}
            class:hidden={$layoutClassico && !searchActive && !searchValue.length}
            class:plBusca={!$layoutClassico}
            class="search edit drawer_search"
            type="text"
            placeholder={$layoutClassico ? translateText("main.search...", $dictionary) : "procurar música, versículo, vídeo…"}
            bind:value={searchValue}
            on:input={() => {
                buscaAberta = true
                search()
            }}
            on:focus={() => (buscaAberta = true)}
            on:keydown={searchKeydown}
            use:selectTextOnFocus
        />
        {#if $layoutClassico && !searchActive && !searchValue.length}
            <Button class="search" style="border-bottom: 2px solid var(--secondary);" on:click={() => (searchActive = true)} title={translateText("tabs.search_tip [Ctrl+F]")} bold={false}>
                <Icon id="search" size={1.4} white right={!$labelsDisabled && !$focusMode} />
                {#if !$labelsDisabled && !$focusMode}<p style="opacity: 0.8;font-size: 1.1em;"><T id="main.search" /></p>{/if}
            </Button>
        {:else if $layoutClassico || searchValue.length}
            {#if $activeDrawerTab === "scripture"}
                <div class="clearSearch autocomplete">
                    <Icon id="autofill" white />
                </div>
                <div class="clearSearch options" on:mousedown|stopPropagation on:mouseup|stopPropagation>
                    <Button style="height: 100%;" title={translateText("edit.options")} on:click={() => activePopup.set("drawer_search_options")}>
                        <Icon id="options" white={!$scriptureSettings.enterSwapped} />
                    </Button>
                </div>
            {/if}
            <div class="clearSearch">
                <Button
                    style="height: 100%;"
                    title={translateText("clear.search")}
                    on:click={() => {
                        searchValue = ""
                        searchElem?.focus()
                    }}
                >
                    <Icon id="clear" white />
                </Button>
            </div>
        {/if}
    </div>

    {#if !$layoutClassico && buscaAberta}
        <SomunBusca texto={searchValue} abaAtiva={$activeDrawerTab} on:fechar={() => (buscaAberta = false)} on:biblia={(e) => buscarNaBiblia(e.detail)} />
    {/if}

    <div class="content">
        {#if $activeDrawerTab !== "fundos"}
            <Resizeable id="leftPanelDrawer">
                <Navigation id={$activeDrawerTab} />
            </Resizeable>
        {/if}
        <Content id={$activeDrawerTab} bind:searchValue bind:firstMatch />
        <Resizeable id="rightPanelDrawer" let:width side="right">
            <div class="right" class:row={width > DEFAULT_WIDTH * 1.8}>
                <Info id={$activeDrawerTab} />
            </div>
        </Resizeable>
    </div>
</section>

<style>
    section {
        position: relative;
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100px;
        z-index: 20;

        background-color: var(--primary);

        /* box-shadow: 0 -2px 14px rgb(0 0 0 / 0.12); */
    }

    .top .tabs.plTabs {
        overflow: hidden;
    }
    .plTabs {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 0 8px;
        flex: 1;
    }
    .plTabs button {
        font-family: inherit;
        color: var(--text);
        background: transparent;
        border: 1px solid transparent;
        cursor: pointer;
    }
    .plAba {
        height: 30px;
        padding: 0 14px;
        border-radius: 7px;
        font-size: 0.95em;
    }
    .plAba:hover {
        background-color: #232323;
    }
    .plAba.ativa {
        border-color: #3a3a3a !important;
        background-color: #232323;
    }
    .plSub {
        display: flex;
        gap: 2px;
        margin: 0 6px 0 -2px;
        padding: 2px;
        border-radius: 7px;
        border: 1px solid #2a2a2a;
    }
    .plSub button {
        padding: 2px 10px;
        border-radius: 5px;
        font-size: 0.82em;
        color: #a8a8a8;
    }
    .plSub button.ativa {
        background-color: #2a2a2a;
        color: var(--text);
    }
    .plAba {
        white-space: nowrap;
        flex-shrink: 0;
    }
    /* Tela pequena: as abas encolhem em vez de voltar para dentro de um menu. */
    @media (max-width: 1280px) {
        .plAba {
            padding: 0 9px;
            font-size: 0.85em;
        }
    }
    @media (max-width: 1050px) {
        .plAba {
            padding: 0 6px;
            font-size: 0.78em;
        }
        .plSub button {
            padding: 2px 6px;
        }
    }

    .top {
        position: relative;
        height: 40px;
        display: flex;
        justify-content: space-between;
        padding-top: 4px;

        box-shadow: 0 -1.8px 8px rgb(0 0 0 / 0.2);
        z-index: 1;
    }
    .top::after {
        content: "";
        background-color: var(--primary-lighter);
        position: absolute;
        top: 0;
        width: 100%;
        height: 4px;
        cursor: ns-resize;
    }

    .top .tabs {
        display: flex;
        overflow-x: auto;
        overflow-y: hidden;
    }

    .search {
        background-color: rgb(0 0 0 / 0.2);
        color: var(--text);
        font-size: inherit;
        font-family: inherit;
        width: var(--navigation-width);
        min-width: var(--navigation-width);
        /* width: 50%; */
        padding: 0 8px;
        padding-right: 40px;
        border: none;
        border-radius: 4px;
        border-inline-start: 4px solid var(--primary-darker);
    }
    .search:active,
    .search:focus {
        outline: 2px solid var(--secondary);
        outline-offset: -2px;
    }
    .search.plBusca {
        width: 340px;
        min-width: 220px;
        margin: 3px 6px 3px 0;
        padding-inline-start: 12px;
        border: 1px solid #3a3a3a;
        border-radius: 7px;
        background-color: #1c1c1c;
    }
    .search::placeholder {
        color: inherit;
        opacity: 0.4;
    }

    .clearSearch {
        position: absolute;
        right: 0;
        height: calc(100% - 4px);
        z-index: 1;
    }
    .clearSearch.options {
        right: 40px;
    }
    .clearSearch.autocomplete {
        right: 90px;
        display: flex;
        align-items: center;
        opacity: 0.2;
        pointer-events: none;
    }

    .hidden {
        display: none;
    }

    .content {
        display: flex;
        height: calc(100% - 40px);
        justify-content: space-between;
    }

    .right {
        display: contents;
    }
    .right.row :global(.scroll.split) {
        flex-direction: row-reverse;
    }
    .right.row :global(.scroll.split .border) {
        border-inline-end: 2px solid var(--primary-lighter);
        overflow-y: auto;
    }
    /* scripture preview */
    .right.row :global(.scroll.split .zoomed) {
        flex: 1;
    }

    @media screen and (max-width: 750px) {
        .tabs span {
            display: none;
        }
    }
</style>
