<script lang="ts">
    // somun tela (pedido 10, 21/12): escolher a tela de "Espera" — a geral (logo da igreja) e a deste culto
    // (identidade do evento). Vale um fundo do somun, um fundo criado ou um vídeo/imagem dela.
    import { onDestroy } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { ToMain } from "../../../../types/IPC/ToMain"
    import { destroyMain, receiveToMain, sendMain } from "../../../IPC/main"
    import { activeProject, popupData, projects, special } from "../../../stores"
    import { adicionarMeusFundos } from "../../../utils/projetoLiveFundos"
    import { definirEspera, esperaDoCulto, esperaGeral, opcoesDeEspera, type Espera } from "../../../utils/somunCamadas"
    import { mediaExtensions } from "../../../values/extensions"

    let qual: "geral" | "culto" = $popupData?.qual === "culto" && $activeProject ? "culto" : "geral"
    $: nomeCulto = $activeProject ? $projects[$activeProject]?.name || "este culto" : ""
    $: opcoes = opcoesDeEspera($special)
    $: atual = qual === "geral" ? esperaGeral($special) : esperaDoCulto($special, $activeProject)

    function escolher(e: Espera | null) {
        definirEspera(qual, e)
    }

    const PICK_ID = "somun_espera_arquivo"
    const ouvinte = receiveToMain(ToMain.OPEN_FILE2, (data: any) => {
        if (data?.id !== PICK_ID || data?.channel !== "MEDIA" || !data.files?.length) return
        const path = typeof data.files[0] === "string" ? data.files[0] : data.files[0]?.path
        if (!path) return
        adicionarMeusFundos([path])
        const nome =
            String(path)
                .split(/[\\/]/)
                .pop()
                ?.replace(/\.[^.]+$/, "") || path
        escolher({ path, nome })
    })
    onDestroy(() => destroyMain(ouvinte))
    function arquivo() {
        sendMain(Main.OPEN_FILE, { channel: "MEDIA", id: PICK_ID, filter: { name: "Vídeos e imagens", extensions: mediaExtensions }, multiple: false } as any)
    }
</script>

<div class="espera">
    {#if $activeProject}
        <div class="seg">
            <button class:on={qual === "geral"} on:click={() => (qual = "geral")}>Geral</button>
            <button class:on={qual === "culto"} on:click={() => (qual = "culto")}>{nomeCulto}</button>
        </div>
    {/if}

    <p class="titulo">{qual === "geral" ? "Logo da igreja" : "Identidade do evento"}</p>
    <div class="lista">
        {#if qual === "culto"}
            <button class="item" class:on={!atual} on:click={() => escolher(null)}>Igual à geral</button>
        {/if}
        {#each opcoes as o (o.path)}
            <button class="item" class:on={atual?.path === o.path} on:click={() => escolher(o)}>{o.nome || o.path}</button>
        {/each}
        <button class="item mais" on:click={arquivo}>+ Escolher arquivo…</button>
    </div>
</div>

<style>
    .espera {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 380px;
    }
    .seg {
        display: flex;
        border: 1px solid #3a3a3a;
        border-radius: 9px;
        overflow: hidden;
    }
    .seg button {
        flex: 1;
        padding: 7px 10px;
        background: none;
        border: none;
        color: #f2f2f2;
        font: inherit;
        cursor: pointer;
    }
    .seg button + button {
        border-left: 1px solid #3a3a3a;
    }
    .seg button.on {
        background: #ffffff;
        color: #141414;
    }
    .titulo {
        color: #8c8c8c;
        font-size: 0.8em;
        font-weight: 600;
        margin-top: 4px;
    }
    .lista {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 50vh;
        overflow-y: auto;
    }
    .item {
        text-align: left;
        padding: 9px 11px;
        background: #232323;
        border: 1px solid #232323;
        border-radius: 8px;
        color: #f2f2f2;
        font: inherit;
        cursor: pointer;
    }
    .item:hover {
        border-color: #3a3a3a;
    }
    .item.on {
        border-color: #ffffff;
    }
    .item.mais {
        color: #8c8c8c;
        background: none;
        border: 1px dashed #3a3a3a;
    }
</style>
