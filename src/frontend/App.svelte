<script lang="ts">
    import MainLayout from "./MainLayout.svelte"
    import MainOutput from "./MainOutput.svelte"
    import MediaSource from "./components/output/layers/MediaSource.svelte"
    import ContextMenu from "./components/context/ContextMenu.svelte"
    import Pdf from "./components/export/Pdf.svelte"
    import Guide from "./components/guide/Guide.svelte"
    import SomunAbertura from "./components/main/SomunAbertura.svelte"
    import { getContrast } from "./components/helpers/color"
    import { getBlending } from "./components/helpers/output"
    import { checkTimers, startEventTimer, startTimer } from "./components/helpers/timerTick"
    import Loader from "./components/main/Loader.svelte"
    import ProgressPanel from "./components/main/ProgressPanel.svelte"
    import MenuBar from "./components/main/MenuBar.svelte"
    import Popup from "./components/main/Popup.svelte"
    import SomunEditorFundo from "./components/main/SomunEditorFundo.svelte"
    import { editorFundo } from "./utils/projetoLiveFundosCriados"
    import ProfileSelector from "./components/main/ProfileSelector.svelte"
    import Recorder from "./components/main/Recorder.svelte"
    import StatusIndicator from "./components/main/StatusIndicator.svelte"
    import Toast from "./components/main/Toast.svelte"
    import ProjetoLiveAoVivo from "./components/main/ProjetoLiveAoVivo.svelte"
    import { layoutClassico } from "./utils/projetoLiveLayout"
    import { activePage, somunAbertura } from "./stores"
    import TooltipManager from "./components/main/TooltipManager.svelte"
    import QuickSearch from "./components/quicksearch/QuickSearch.svelte"
    import Center from "./components/system/Center.svelte"
    import { activeProfile, activeTimers, closeAd, currentWindow, disabledServers, events, language, loaded, localeDirection, os, outputDisplay, outputs, profiles, theme, themes, timers } from "./stores"
    import { focusArea, logerror, mainClick, toggleRemoteStream } from "./utils/common"
    import { keydown } from "./utils/shortcuts"
    import { startup } from "./utils/startup"

    startup()

    $: isWindows = !$currentWindow && $os.platform === "win32"

    ///// UPDATERS /////

    // countdown timer tick
    $: if ($activeTimers.length) startTimer()
    $: if (Object.keys($timers).length) checkTimers()

    // check for show event
    $: if (Object.keys($events).length) startEventTimer()

    // stream to OutputShow
    $: if (($loaded && $disabledServers.output_stream !== "") || !$outputDisplay) setTimeout(toggleRemoteStream, 1000)

    // close youtube ad
    $: if ($closeAd) setTimeout(() => closeAd.set(false), 10)

    // edge blending
    let blending = ""
    $: if ($currentWindow === "output" && Object.values($outputs)[0]?.blending) blending = getBlending()

    // set language direction
    $: document.documentElement.setAttribute("dir", $localeDirection)
    $: document.documentElement.setAttribute("lang", $language)

    $: contrastColor = getContrast($themes[$theme]?.colors?.secondary || "")
    $: secondaryContrast = `--secondary-text: ${contrastColor === "#000000" ? "#131313" : "#f0f0ff"};`
    // somun (08/12, decisão dela): sem o menu Arquivo/Editar/Visualizar/Ajuda; minimizar/maximizar/fechar
    // ficam na barra de cima (SomunTop). O menu só volta no layout clássico.
    $: comMenu = isWindows && $layoutClassico
    $: globalStyle = `${comMenu ? "height: calc(100% - 25px);" : ""}${secondaryContrast}${blending}`

    let ready = false
    $: if ($loaded) hasLoaded()
    function hasLoaded() {
        setTimeout(() => {
            // prevent brief flash
            ready = true
        }, 51)
    }
</script>

<svelte:window on:keydown={keydown} on:mousedown={focusArea} on:click={mainClick} on:error={logerror} on:unhandledrejection={logerror} />

{#if $currentWindow === "pdf"}
    <Pdf />
{:else}
    <!-- "isWindows" is only set in main window -->
    {#if comMenu}
        <MenuBar />
    {/if}

    <main style={globalStyle} class:closeAd={$closeAd} class:background={$currentWindow === "output" || $currentWindow === "media"}>
        <ContextMenu />
        <TooltipManager />

        {#if $currentWindow === "output"}
            <MainOutput />
        {:else if $currentWindow === "media"}
            <MediaSource />
        {:else if $loaded}
            <Popup />
            {#if $editorFundo}
                <SomunEditorFundo />
            {/if}
            <QuickSearch />
            <Toast />
            <ProjetoLiveAoVivo modo={$layoutClassico || $activePage !== "show" ? "flutuante" : "oculto"} />
            <StatusIndicator />
            <Recorder />
            <Guide />
            {#if $somunAbertura}
                <SomunAbertura />
            {/if}
            <ProgressPanel />

            <MainLayout />

            {#if ready && Object.keys($profiles).filter((a) => a !== "admin").length && $activeProfile === null}
                <ProfileSelector />
            {/if}
        {:else}
            <Center>
                <Loader size={2} />
            </Center>
        {/if}
    </main>
{/if}

<style>
    main {
        height: 100%;
    }
    main:not(.background) {
        background-color: var(--primary);
        /* background: linear-gradient(130deg, var(--primary) 0%, rgb(42, 44, 62) 100%); */
    }

    .closeAd {
        height: 1px;
    }
</style>
