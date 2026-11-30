<script lang="ts">
    import { resetAudioRouting } from "../../audio/routing/audioRoutingInit"
    import { dictionary, settingsTab } from "../../stores"
    import { translateText } from "../../utils/language"
    import Icon from "../helpers/Icon.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import Tip from "../main/Tip.svelte"
    import SmartSettings from "../../ai/components/settings/SmartSettings.svelte"
    import AudioRouting from "./tabs/AudioRouting.svelte"
    import Connection from "./tabs/Connection.svelte"
    import Files from "./tabs/Files.svelte"
    import FilesButtons from "./tabs/FilesButtons.svelte"
    import General from "./tabs/General.svelte"
    import Other from "./tabs/Other.svelte"
    import OtherButtons from "./tabs/OtherButtons.svelte"
    import Outputs from "./tabs/Outputs.svelte"
    import OutputsGeneral from "./tabs/OutputsGeneral.svelte"
    import OutputsTabs from "./tabs/OutputsTabs.svelte"
    import Profiles from "./tabs/Profiles.svelte"
    import ProfilesButtons from "./tabs/ProfilesButtons.svelte"
    import ProfilesTabs from "./tabs/ProfilesTabs.svelte"
    import Styles from "./tabs/Styles.svelte"
    import StylesButtons from "./tabs/StylesButtons.svelte"
    import StylesTabs from "./tabs/StylesTabs.svelte"
    import Theme from "./tabs/Theme.svelte"
    import ThemeButtons from "./tabs/ThemeButtons.svelte"
    import ThemeTabs from "./tabs/ThemeTabs.svelte"

    import { layoutClassico } from "../../utils/projetoLiveLayout"
    import SomunAvancado from "./somun/SomunAvancado.svelte"
    import SomunGeral from "./somun/SomunGeral.svelte"
    import SomunSom from "./somun/SomunSom.svelte"
    import { somunAbas, somunNomes } from "./somun/somunAbas"
    import { special } from "../../stores"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"

    $: tabId = $settingsTab
    // somun tela (30/11): as nossas Configurações (Geral, Telas, Som, Conexões, Arquivos e cópias, Avançado).
    $: somun = !$layoutClassico
    $: if (somun && tabId && !somunAbas.includes(tabId) && tabId !== "profiles") settingsTab.set("general")
    $: titulo = somun ? somunNomes[tabId] || "" : translateText(`settings.${tabId}`, $dictionary)
    function esconderCursor(valor: boolean) {
        special.update((a) => {
            if (!valor) delete a.hideCursor
            else a.hideCursor = valor
            return a
        })
    }

    let scrolled = false
    $: if (tabId === null) scrolled = false
    function scroll(e) {
        scrolled = e.target.scrollTop > 0
    }

    const hints = {
        display_settings: "settings.outputs_hint",
        styles: "settings.styles_hint",
        audio: "settings.audio_hint",
        profiles: "profile.profiles_hint",
        ai: "ai.hint<br><br>ai.privacy_details"
    }

    let showGlobalOutputOptions = false
</script>

<main>
    <div class="title" style={scrolled ? "box-shadow: 2px 2px 4px 5px rgb(0 0 0 / 0.1);" : ""}>
        <h2>
            {#if somun && tabId === "profiles"}
                <MaterialButton title="Voltar" icon="back" on:click={() => settingsTab.set("other")} />
            {/if}
            {titulo}
        </h2>

        <div style="display: flex;align-items: center;gap: 8px;">
            {#if hints[tabId] && !somun}
                <Tip type="info" value={translateText(hints[tabId])} style="opacity: 0.7;" hiddenText white />
            {/if}

            {#if tabId === "styles"}
                <StylesButtons />
            {:else if tabId === "audio" && !somun}
                <MaterialButton title="actions.reset" icon="reset" on:click={resetAudioRouting} />
            {:else if tabId === "profiles"}
                <ProfilesButtons />
            {:else if tabId === "theme"}
                <ThemeButtons />
            {:else if tabId === "display_settings" && !somun}
                <MaterialButton title="create_show.more_options" on:click={() => (showGlobalOutputOptions = !showGlobalOutputOptions)}>
                    <Icon id="options" white={!showGlobalOutputOptions} />
                </MaterialButton>
            {/if}
        </div>
    </div>

    <div class="scroll" style={tabId === "audio" && !somun ? "--padding: 20px;" : ""} on:scroll={scroll}>
        {#if somun && tabId === "general"}
            <SomunGeral />
        {:else if somun && tabId === "display_settings"}
            <MaterialToggleSwitch label="Esconder a seta do mouse no telão" checked={$special.hideCursor} defaultValue={false} on:change={(e) => esconderCursor(e.detail)} />
            <Outputs />
        {:else if somun && tabId === "audio"}
            <SomunSom />
        {:else if somun && tabId === "connection"}
            <Connection somun />
        {:else if somun && tabId === "files"}
            <Files parte="arquivos" />
        {:else if somun && tabId === "other"}
            <SomunAvancado />
        {:else if tabId === "general"}
            <General />
        {:else if tabId === "display_settings"}
            {#if showGlobalOutputOptions}
                <OutputsGeneral />
            {:else}
                <Outputs />
            {/if}
        {:else if tabId === "styles"}
            <Styles />
        {:else if tabId === "audio"}
            <AudioRouting />
        {:else if tabId === "connection"}
            <Connection />
        {:else if tabId === "files"}
            <Files />
        {:else if tabId === "profiles"}
            <Profiles />
        {:else if tabId === "theme"}
            <Theme />
        {:else if tabId === "ai"}
            <SmartSettings />
        {:else if tabId === "other"}
            <Other />
        {/if}
    </div>

    <div class="tabs">
        {#if tabId === "display_settings"}
            {#if !showGlobalOutputOptions}
                <OutputsTabs />
            {/if}
        {:else if tabId === "styles"}
            <StylesTabs />
        {:else if tabId === "files"}
            <FilesButtons />
        {:else if tabId === "profiles"}
            <ProfilesTabs />
        {:else if tabId === "theme"}
            <ThemeTabs />
        {:else if tabId === "other" && !somun}
            <OtherButtons />
        {/if}
    </div>
</main>

<style>
    main {
        display: flex;
        flex-direction: column;
        height: 100%;

        position: relative;

        --padding: 150px;
    }

    .title {
        display: flex;
        align-items: center;
        justify-content: space-between;

        padding: 15px var(--padding);
        border-bottom: 1px solid var(--primary-lighter);

        transition: 0.2s box-shadow ease;
    }

    h2 {
        font-size: 1.6em;
        color: var(--text);

        overflow: visible;
        margin-right: 20px;
    }

    .scroll {
        position: relative;

        overflow-y: auto;
        /* overflow-x: hidden; */
        height: 100%;
        padding: 20px var(--padding);
    }

    .tabs {
        z-index: 1;
    }

    @media (max-width: 1300px) {
        main {
            --padding: 100px;
        }
    }
    @media (max-width: 1100px) {
        main {
            --padding: 50px;
        }
    }
    @media (max-width: 800px) {
        main {
            --padding: 20px;
        }
    }
</style>
