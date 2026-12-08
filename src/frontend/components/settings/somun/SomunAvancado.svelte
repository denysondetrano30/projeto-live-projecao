<script lang="ts">
    // somun tela (30/11): "Avançado" — o que vem do FreeShow e quase ninguém usa, num lugar só
    // (escolha dela): atalhos, grupos da música, desempenho, sincronizar pelo Drive, perfis de
    // acesso, layout clássico (até sair) e apagar tudo.
    import { onMount } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { requestMain, sendMain } from "../../../IPC/main"
    import { activePopup, alertMessage, dictionary, groups, settingsTab, special } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { isGroupHidden } from "../../../utils/profile"
    import { definirLayoutClassico, layoutClassico } from "../../../utils/projetoLiveLayout"
    import { sortByName } from "../../helpers/array"
    import Title from "../../input/Title.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialDropdown from "../../inputs/MaterialDropdown.svelte"
    import MaterialPopupButton from "../../inputs/MaterialPopupButton.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"
    import Files from "../tabs/Files.svelte"

    function updateSpecial(value: any, key: string) {
        special.update((a) => {
            if (!value) delete a[key]
            else a[key] = value
            return a
        })
    }

    // grupos da música (o mesmo texto colorido do Geral antigo)
    $: groupsString = updateGroups($groups, $dictionary)
    function updateGroups(groups: any, _updater: any) {
        const groupsList: { label: string; color: string }[] = []
        Object.entries(groups).forEach(([id, a]: [string, any]) => {
            if (isGroupHidden(id)) return
            groupsList.push({ label: a.default ? translateText(`groups.${a.name}`) || a.name : a.name, color: a.color })
        })
        const strings: string[] = []
        sortByName(groupsList, "label").forEach((a) => {
            if (a.label) strings.push(`<span style="color: ${a.color};">${a.label}</span>`)
        })
        return strings.join(`<span style="opacity: 0.4;"> | </span>`)
    }

    // desempenho (igual à aba "Outro" antiga; vale depois de abrir de novo)
    let disableHardwareAcceleration = false
    let graphicsDevice = ""
    let graphicsDeviceOptions: { value: string; label: string }[] = []
    let graphicsDeviceSupported = false
    onMount(() => {
        requestMain(Main.GET_STORE_VALUE, { file: "config", key: "disableHardwareAcceleration" }, (value) => {
            disableHardwareAcceleration = !!value
        })
        requestMain(Main.GET_STORE_VALUE, { file: "config", key: "graphicsDevice" }, (value) => {
            graphicsDevice = value || ""
        })
        requestMain(Main.GET_GRAPHICS_DEVICES, undefined, (devices) => {
            graphicsDeviceOptions = [{ value: "", label: "Automático" }, ...(devices || []).map((d) => ({ value: d.value, label: d.label || translateText(d.value === "high-performance" ? "settings.gpu_high_performance" : "settings.gpu_low_power") }))]
            graphicsDeviceSupported = (devices || []).length > 0
        })
    })
    function avisarReabrir() {
        alertMessage.set("Vale na próxima vez que o tela abrir.")
        activePopup.set("alert")
    }
    function toggleHardwareAcceleration(e: any) {
        disableHardwareAcceleration = e.detail
        sendMain(Main.SET_STORE_VALUE, { file: "config", key: "disableHardwareAcceleration", value: disableHardwareAcceleration })
        avisarReabrir()
    }
    function changeGraphicsDevice(e: any) {
        graphicsDevice = e.detail || ""
        sendMain(Main.SET_STORE_VALUE, { file: "config", key: "graphicsDevice", value: graphicsDevice || null })
        avisarReabrir()
    }
</script>

<Title label="Atalhos de teclado" icon="keyboard" />
<MaterialToggleSwitch label="Números do teclado vão direto para o slide" title="1, 2, 3... levam para aquele slide" checked={$special.numberKeys} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "numberKeys")} />
<MaterialToggleSwitch label="Primeira letra pula para a parte" title="R vai para o Refrão, V para o Verso..." checked={$special.autoLetterShortcut} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "autoLetterShortcut")} />

<Title label="Músicas" icon="groups" />
<MaterialPopupButton label="Partes da música (nomes e cores)" name={groupsString} value={groupsString ? "." : ""} popupId="manage_groups" icon="groups" />

<Title label="Desempenho" icon="settings" />
<MaterialToggleSwitch label="Desligar a aceleração da placa de vídeo" title="Ajuda quando o telão pisca ou fica preto; vale ao abrir de novo" checked={disableHardwareAcceleration} defaultValue={false} on:change={toggleHardwareAcceleration} />
{#if graphicsDeviceSupported}
    <MaterialDropdown label="Placa de vídeo" value={graphicsDevice} defaultValue="" options={graphicsDeviceOptions} on:change={changeGraphicsDevice} />
{/if}

<Title label="Sincronizar (conta ChurchApps, por enquanto)" icon="cloud" />
<p class="dica">Deixa as músicas e os cultos iguais em mais de um computador.</p>
<Files parte="nuvem" />

<Title label="Perfis de acesso" icon="profiles" />
<MaterialButton variant="outlined" icon="profiles" style="width: 100%;" on:click={() => settingsTab.set("profiles")}>Abrir os perfis de acesso (senha para o voluntário só operar)</MaterialButton>

<Title label="Layout clássico" icon="info" />
<MaterialToggleSwitch label="Layout clássico (temporário)" title="Volta as cores e a tela antigas (temporário)" checked={$layoutClassico} defaultValue={false} on:change={(e) => definirLayoutClassico(e.detail)} />

<Title label="Apagar tudo" icon="reset" />
<MaterialButton icon="reset" style="width: 100%;padding: 12px;" on:click={() => activePopup.set("reset_all")} white red>Apagar tudo e voltar o tela ao zero</MaterialButton>

<style>
    .dica {
        opacity: 0.6;
        font-size: 0.85em;
        padding: 0 2px 8px;
    }
</style>
