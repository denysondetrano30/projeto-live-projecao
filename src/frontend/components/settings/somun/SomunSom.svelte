<script lang="ts">
    // somun tela (30/11): "Som" simples — por onde sai o som dos vídeos e das músicas no computador.
    // Por baixo continua o mapa de som do FreeShow (audioRouting): trocar aqui troca a ligação do
    // canal "main" para a saída escolhida; o resto do mapa fica como está.
    import { onMount } from "svelte"
    import { AudioPlayer } from "../../../audio/audioPlayer"
    import { resetAudioRouting } from "../../../audio/routing/audioRoutingInit"
    import { audioRouting } from "../../../stores"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialDropdown from "../../inputs/MaterialDropdown.svelte"

    let saidas: { value: string; label: string }[] = [{ value: "speaker_default", label: "Padrão do Windows" }]
    onMount(async () => {
        const lista = (await AudioPlayer.getOutputs()) || []
        saidas = [{ value: "speaker_default", label: "Padrão do Windows" }, ...lista.map((s) => ({ value: `speaker_sub_${s.value}`, label: s.label }))]
    })

    $: atual = ($audioRouting?.connections || []).find((c) => c.from === "main" && (c.to === "speaker_default" || c.to.startsWith("speaker_sub_")))?.to || "speaker_default"

    function mudarSaida(alvo: string) {
        if (!alvo) return
        audioRouting.update((a) => {
            if (!a) return a
            const outras = (a.connections || []).filter((c) => !(c.from === "main" && (c.to === "speaker_default" || c.to.startsWith("speaker_sub_"))))
            return { ...a, connections: [...outras, { from: "main", to: alvo }] }
        })
    }
</script>

<MaterialDropdown label="Saída do som" value={atual} defaultValue="speaker_default" options={saidas} on:change={(e) => mudarSaida(e.detail)} />
<p class="dica">Por onde sai o som dos vídeos e das músicas neste computador (caixa de som, fone ou a mesa de som).</p>

<MaterialButton variant="outlined" icon="reset" style="margin-top: 20px;" on:click={resetAudioRouting}>Voltar o som ao padrão</MaterialButton>

<style>
    .dica {
        opacity: 0.6;
        font-size: 0.85em;
        padding: 6px 2px 0;
    }
</style>
