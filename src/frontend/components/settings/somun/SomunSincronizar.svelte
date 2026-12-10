<script lang="ts">
    // somun tela (10/12, decisões dela): sincronizar pela conta do somun — músicas, cultos, fundos e
    // configurações vão sozinhos (ao abrir, no salvamento automático e ao fechar; vale o mais recente);
    // vídeos e imagens vão pela pasta do Google Drive para computador.
    import { onMount } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { requestMain, sendMain } from "../../../IPC/main"
    import { activePopup, alertMessage, cloudSyncData, special, statusIndicator } from "../../../stores"
    import { ativarSyncSomun, syncWithCloud } from "../../../utils/cloudSync"
    import { plCultos } from "../../../utils/projetoLiveCultos"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialFolderPicker from "../../inputs/MaterialFolderPicker.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"

    $: ligado = $cloudSyncData.enabled === true && $cloudSyncData.id === "somun"
    $: temConta = !!$plCultos.account?.uid
    $: ultima = ($cloudSyncData as any).ultimaSync as number | undefined
    $: erro = ($cloudSyncData as any).ultimoErro as string | undefined

    let pastaMidias = ""
    onMount(async () => {
        if ($special.cloudSyncMediaFolder) pastaMidias = (await requestMain(Main.GET_MEDIA_FOLDER_PATH)) || ""
    })

    function hora(ms: number | undefined) {
        if (!ms) return ""
        const d = new Date(ms)
        return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    }

    async function midias(ligar: boolean) {
        special.update((a) => {
            if (ligar) a.cloudSyncMediaFolder = true
            else delete a.cloudSyncMediaFolder
            return a
        })
        if (ligar) {
            if (!pastaMidias) pastaMidias = (await requestMain(Main.GET_MEDIA_FOLDER_PATH)) || ""
            sendMain(Main.BUNDLE_MEDIA_FILES, { openFolder: false, outputPath: pastaMidias })
        }
    }

    function trocarPasta(e: any) {
        pastaMidias = e.detail || ""
        sendMain(Main.SET_MEDIA_FOLDER_PATH, pastaMidias)
        if (pastaMidias) sendMain(Main.BUNDLE_MEDIA_FILES, { outputPath: pastaMidias })
    }

    async function restaurar() {
        const acc = $plCultos.account
        if (!acc?.uid) return
        const result = await requestMain(Main.RESTORE_CLOUD_BACKUP, { id: "somun", churchId: acc.uid, teamId: acc.uid, refreshToken: acc.refreshToken })
        alertMessage.set(result?.success ? "Backup restaurado." : result?.error || "Falha ao restaurar.")
        activePopup.set("alert")
    }
</script>

<MaterialToggleSwitch label="Sincronizar pela conta do somun" checked={ligado} defaultValue={false} disabled={!temConta && !ligado} on:change={(e) => ativarSyncSomun(e.detail)} />
{#if !temConta}
    <p class="dica">Entre na conta do somun (Cultos) para ativar.</p>
{/if}

{#if ligado}
    <div class="linha">
        <MaterialButton variant="outlined" icon="cloud_sync" disabled={$statusIndicator === "syncing"} on:click={() => syncWithCloud()}>Sincronizar agora</MaterialButton>
        <span class="dica">{$statusIndicator === "syncing" ? "sincronizando…" : erro ? "falha: " + erro : ultima ? "última: " + hora(ultima) : ""}</span>
    </div>

    <MaterialToggleSwitch label="Vídeos e imagens pela pasta do Google Drive" checked={!!$special.cloudSyncMediaFolder} defaultValue={false} on:change={(e) => midias(e.detail)} />
    {#if $special.cloudSyncMediaFolder}
        <MaterialFolderPicker label="Pasta das mídias (dentro do Google Drive)" value={pastaMidias} on:change={trocarPasta} />
    {/if}

    <MaterialButton variant="outlined" icon="import" disabled={$statusIndicator === "syncing"} on:click={restaurar}>Restaurar backup da semana</MaterialButton>
{/if}

<style>
    .dica {
        opacity: 0.6;
        font-size: 0.85em;
        margin: 4px 0;
    }
    .linha {
        display: flex;
        align-items: center;
        gap: 10px;
    }
</style>
