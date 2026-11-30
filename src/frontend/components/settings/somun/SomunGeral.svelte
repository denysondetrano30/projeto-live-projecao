<script lang="ts">
    // somun tela (30/11): a parte "Geral" das nossas Configurações — só o que o operador usa.
    import { autoOutput, language, special, timeFormat, transitionData } from "../../../stores"
    import { getLanguageList, setLanguage } from "../../../utils/language"
    import Title from "../../input/Title.svelte"
    import MaterialDropdown from "../../inputs/MaterialDropdown.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"

    function updateSpecial(value: any, key: string, allowEmpty = false) {
        special.update((a) => {
            if (!allowEmpty && !value) delete a[key]
            else a[key] = value
            return a
        })
    }

    // Transição entre slides (a padrão; um estilo com transição própria continua valendo a dele).
    const transicoes = [
        { value: "corte", label: "Corte seco" },
        { value: "rapida", label: "Suave rápida (0,3 s)" },
        { value: "suave", label: "Suave (0,5 s)" },
        { value: "lenta", label: "Suave lenta (0,9 s)" }
    ]
    $: transicaoAtual = escolhaDa($transitionData?.text)
    function escolhaDa(t: any) {
        if (!t || t.type === "none" || !t.duration) return "corte"
        if (t.duration <= 350) return "rapida"
        if (t.duration >= 800) return "lenta"
        return "suave"
    }
    function mudarTransicao(valor: string) {
        transitionData.update((a) => {
            const texto = { ...(a.text || {}), easing: a.text?.easing || "sine" }
            if (valor === "corte") Object.assign(texto, { type: "none", duration: 0 })
            else Object.assign(texto, { type: "fade", duration: valor === "rapida" ? 300 : valor === "lenta" ? 900 : 500 })
            return { ...a, text: texto as any }
        })
    }
</script>

<MaterialDropdown label="settings.language" value={$language} options={getLanguageList()} on:change={(e) => setLanguage(e.detail)} flags />
<MaterialToggleSwitch label="Relógio de 24 horas" title="No retorno do palco e nos horários" checked={$timeFormat === "24"} defaultValue={true} on:change={(e) => timeFormat.set(e.detail ? "24" : "12")} />
<MaterialToggleSwitch label="Perguntar antes de fechar" title="Evita fechar o tela sem querer no meio do culto" checked={$special.showClosePopup || false} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "showClosePopup")} />

<Title label="Durante o culto" icon="slide" />

<MaterialToggleSwitch label="No fim da música, a seta passa para o próximo item" title="Sem precisar clicar no roteiro" checked={$special.nextItemOnLastSlide !== false} defaultValue={true} on:change={(e) => updateSpecial(e.detail, "nextItemOnLastSlide", true)} />
<MaterialToggleSwitch label="Ligar o telão ao abrir" title="O telão já começa ligado quando o tela abre" checked={$autoOutput} defaultValue={false} on:change={(e) => autoOutput.set(e.detail)} />
<MaterialDropdown label="Transição entre slides" value={transicaoAtual} defaultValue="suave" options={transicoes} on:change={(e) => mudarTransicao(e.detail)} />
