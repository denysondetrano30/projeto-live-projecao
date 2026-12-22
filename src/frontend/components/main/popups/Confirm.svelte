<script lang="ts">
    import { activePopup, popupData } from "../../../stores"
    import { registerPopupSubmit } from "../../../utils/popup"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../../inputs/MaterialTextInput.svelte"

    registerPopupSubmit(confirm)

    const prompt = $popupData.prompt || ""
    const inputType = $popupData.inputType || ""
    const message = $popupData.message || ""
    const titulo = $popupData.titulo || ""
    const acao = $popupData.acao || ""

    function close() {
        popupData.set({})
        activePopup.set(null)
    }

    let textValue = ""
    function confirm() {
        if ($popupData.trigger) {
            $popupData.trigger(textValue)
            activePopup.set(null)
        } else {
            popupData.set({ ...$popupData, id: "confirm", value: inputType ? textValue : true })
        }
    }
</script>

{#if inputType}
    {#if message}
        <p class="message">{@html message}</p>
    {/if}

    <MaterialTextInput label={prompt} type={inputType} value="" on:input={(e) => (textValue = e.detail)} autofocus />

    <MaterialButton variant="contained" style="margin-top: 20px;" on:click={confirm}>
        <T id="remote.submit" />
    </MaterialButton>
{:else}
    <!-- somun (tela 09): nome da coisa em cima, uma frase cinza, Cancelar + ação -->
    {#if titulo}
        <p class="titulo">{titulo}</p>
    {/if}
    {#if prompt}
        <p class:frase={!!titulo} style={titulo ? "" : "margin-bottom: 20px;"}>{@html prompt}</p>
    {/if}

    <div class="pe">
        <button class="contorno" on:click={close}><T id="popup.cancel" /></button>
        <button class="principal" on:click={confirm}
            >{#if acao}{acao}{:else}<T id="main.yes" />{/if}</button
        >
    </div>
{/if}

<style>
    p {
        white-space: initial;
    }

    .titulo {
        font-size: 1.15em;
        font-weight: 600;
        margin-bottom: 6px;
    }
    .frase {
        color: #8c8c8c;
        font-size: 0.9em;
        margin-bottom: 20px;
    }
    .pe {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding-top: 12px;
        border-top: 1px solid #2a2a2a;
    }
    .pe button {
        font: inherit;
        padding: 8px 16px;
        border-radius: 7px;
        cursor: pointer;
        min-width: 110px;
    }
    .contorno {
        background: none;
        color: #f2f2f2;
        border: 1px solid #3a3a3a;
    }
    .contorno:hover {
        border-color: #8c8c8c;
    }
    .principal {
        background: #ffffff;
        color: #141414;
        border: 1px solid #ffffff;
        font-weight: 600;
    }
    .principal:hover {
        background: #e6e6e6;
    }

    .message {
        font-size: 0.8em;
        opacity: 0.9;
        margin-bottom: 20px;
    }
</style>
