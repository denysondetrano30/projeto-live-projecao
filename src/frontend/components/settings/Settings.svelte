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
    import SomunSaidas from "./somun/SomunSaidas.svelte"
    let saidasAvancado = false
    import { special } from "../../stores"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import { onDestroy, onMount } from "svelte"
    import { activePage } from "../../stores"
    import { configCancelar, configIniciar, configSaiu, configSalvar } from "../../utils/somunConfig"

    // somun tela (02/12, decisão dela): Cancelar e Salvar no pé, igual ao live. Sair sem salvar pergunta.
    onMount(() => {
        if (!$layoutClassico) configIniciar()
    })
    onDestroy(() => {
        if (!$layoutClassico) configSaiu()
    })
    function salvar() {
        configSalvar()
        activePage.set("show")
    }
    function cancelar() {
        configCancelar()
        activePage.set("show")
    }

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

<main class:somunCfg={somun}>
    {#if !somun || tabId === "profiles"}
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
    {/if}

    <div class="scroll" style={tabId === "audio" && !somun ? "--padding: 20px;" : ""} on:scroll={scroll}>
        {#if somun && tabId === "general"}
            <SomunGeral />
        {:else if somun && tabId === "display_settings" && !saidasAvancado}
            <SomunSaidas avancado={() => (saidasAvancado = true)} />
        {:else if somun && tabId === "display_settings"}
            <button class="somunVoltarAssistente" on:click={() => (saidasAvancado = false)}>‹ Assistente</button>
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
            {#if !showGlobalOutputOptions && !(somun && !saidasAvancado)}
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

    {#if somun}
        <div class="pe">
            <button class="cancelar" on:click={cancelar}>Cancelar</button>
            <button class="salvar" on:click={salvar}>Salvar</button>
        </div>
    {/if}
</main>

<style>
    .somunVoltarAssistente {
        align-self: flex-start;
        border: none;
        background: none;
        color: #a8a8a8;
        font-family: inherit;
        cursor: pointer;
        padding: 4px 0 10px;
    }
    .somunVoltarAssistente:hover {
        color: #f2f2f2;
    }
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

    /* somun tela (02/12): a cara das Configurações do live */
    .somunCfg {
        background-color: #1c1c1c;
        --padding: 60px;
    }
    .somunCfg .scroll {
        padding-top: 18px;
    }
    .somunCfg :global(h3) {
        color: #8c8c8c;
        font-size: 0.78em;
        font-weight: 500;
        letter-spacing: 1px;
        margin-top: 24px;
        margin-bottom: 4px;
    }
    .somunCfg :global(h3 svg) {
        display: none;
    }
    .somunCfg :global(.togglefield) {
        border-bottom-color: #2a2a2a;
        padding-inline: 0;
    }
    .somunCfg :global(.togglefield .label-text) {
        font-size: 0.95rem;
    }
    .somunCfg :global(.togglefield .background),
    .somunCfg :global(.togglefield .underline) {
        display: none;
    }
    .pe {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 12px var(--padding);
        border-top: 1px solid #2a2a2a;
        background-color: #1c1c1c;
    }
    .pe button {
        font-family: inherit;
        font-size: 0.92em;
        padding: 7px 16px;
        border-radius: 6px;
        cursor: pointer;
    }
    .cancelar {
        color: #f2f2f2;
        background-color: #232323;
        border: 1px solid #3a3a3a;
    }
    .cancelar:hover {
        background-color: #2a2a2a;
    }
    .salvar {
        color: #141414;
        background-color: #ffffff;
        border: none;
        font-weight: 600;
    }
    .salvar:hover {
        background-color: #e6e6e6;
    }

    @media (max-width: 1300px) {
        main:not(.somunCfg) {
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
