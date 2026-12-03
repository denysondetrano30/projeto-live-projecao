<script lang="ts">
    import type { SettingsTabs } from "../../../types/Tabs"
    import { activePage, activeProfile, focusMode, profiles, settingsTab } from "../../stores"
    import { settingsTabs } from "../../values/tabs"
    import { clone } from "../helpers/array"
    import Icon from "../helpers/Icon.svelte"
    import T from "../helpers/T.svelte"
    import Button from "../inputs/Button.svelte"

    import { layoutClassico } from "../../utils/projetoLiveLayout"
    import { somunAbas, somunNomes } from "./somun/somunAbas"

    let activeTabs: SettingsTabs[] = []
    $: profile = $profiles[$activeProfile || ""]
    $: listaBase = $layoutClassico ? settingsTabs : somunAbas
    $: if (profile) activeTabs = clone(listaBase).filter((tabId) => profile.access.settings?.[tabId] !== "none")
    else activeTabs = clone(listaBase)

    function keydown(e: KeyboardEvent) {
        if (e.target?.closest?.(".edit") || e.ctrlKey || e.metaKey) return

        let nextTab = -1
        let currentTabIndex = activeTabs.findIndex((tab) => tab === $settingsTab)

        if (e.key === "ArrowDown") {
            e.preventDefault()

            nextTab = Math.min(activeTabs.length - 1, currentTabIndex + 1)

            if ($layoutClassico && (currentTabIndex + 1 >= activeTabs.length || $settingsTab === "profiles") && !activeTabs.includes("profiles")) {
                settingsTab.set("profiles")
                return
            }
        } else if (e.key === "ArrowUp") {
            e.preventDefault()

            nextTab = Math.max(0, currentTabIndex - 1)
        }

        if (nextTab < 0) return
        settingsTab.set(activeTabs[nextTab] || "profiles")
    }
</script>

<svelte:window on:keydown={keydown} />

{#if $focusMode}
    <Button on:click={() => activePage.set("show")} center dark>
        <Icon id="back" right />
        <T id="actions.back" />
    </Button>
{/if}

<div class="main" class:somunLista={!$layoutClassico}>
    {#each activeTabs as tab}
        <Button id="button" on:click={() => settingsTab.set(tab)} active={$settingsTab === tab} bold={false}>
            <Icon id={tab} right white={$settingsTab === tab} />
            <p style="margin: 5px;">{#if $layoutClassico}<T id="settings.{tab}" />{:else}{somunNomes[tab] || tab}{/if}</p>
        </Button>
    {/each}
</div>

<style>
    .main {
        display: flex;
        flex-direction: column;
        height: 100%;
        overflow: auto;
    }

    .main :global(#button) {
        padding: 0.3em 0.8em;
        width: 100%;
    }

    .main :global(button:nth-child(even)) {
        background-color: rgb(0 0 20 / 0.08);
    }

    .main :global(button.active) {
        background-color: var(--primary-darker);
    }

    /* somun tela (02/12): a lista com a cara das Configurações do live */
    .somunLista {
        gap: 4px;
        padding: 10px 8px;
        background-color: #1c1c1c;
    }
    .somunLista :global(#button) {
        padding: 0.45em 0.8em;
        border-radius: 6px;
        border: 1px solid transparent;
        background-color: transparent !important;
        color: #a8a8a8;
    }
    .somunLista :global(#button svg) {
        display: none;
    }
    .somunLista :global(#button:hover) {
        background-color: #232323 !important;
    }
    .somunLista :global(#button.active) {
        background-color: #232323 !important;
        border-color: #3a3a3a;
        color: #f2f2f2;
    }
</style>
