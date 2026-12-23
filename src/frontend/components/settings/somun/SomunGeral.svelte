<script lang="ts">
    // somun tela (30/11): a parte "Geral" das nossas Configurações — só o que o operador usa.
    import { activePopup, autoOutput, language, popupData, special, splitLines, timeFormat, transitionData } from "../../../stores"
    import { DESTINOS, destinoEscolhido, escolherDestino, esperaGeral } from "../../../utils/somunCamadas"
    import { getLanguageList, setLanguage } from "../../../utils/language"
    import Title from "../../input/Title.svelte"
    import MaterialDropdown from "../../inputs/MaterialDropdown.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"
    import SomunEscolha from "./SomunEscolha.svelte"

    // Letras (23/12): toda música nova (busca, Colar letra/cifra, Criar música, banco da igreja) quebra assim
    const linhas = [
        { value: "0", label: "Como vier" },
        { value: "1", label: "1 linha" },
        { value: "2", label: "2 linhas" },
        { value: "3", label: "3 linhas" },
        { value: "4", label: "4 linhas" }
    ]

    function updateSpecial(value: any, key: string, allowEmpty = false) {
        special.update((a) => {
            if (!allowEmpty && !value) delete a[key]
            else a[key] = value
            return a
        })
    }

    // Transição entre slides (a padrão; um estilo com transição própria continua valendo a dele).
    const transicoes = [
        { value: "corte", label: "Corte", sub: "na hora" },
        { value: "rapida", label: "Rápida", sub: "0,3 s" },
        { value: "suave", label: "Suave", sub: "0,5 s" },
        { value: "lenta", label: "Lenta", sub: "0,9 s" }
    ]
    const relogios = [
        { value: "24", label: "24 horas", sub: "19:30" },
        { value: "12", label: "12 horas", sub: "7:30 PM" }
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

    // pedido 10: a tela de Espera geral e para onde o "Sair do ar" vai
    $: espera = esperaGeral($special)
    const destinos = DESTINOS.map((d) => ({ value: d.id, label: d.id === "logo" ? "Logo" : d.id === "evento" ? "Evento" : d.nome }))
    function escolherEspera() {
        popupData.set({ qual: "geral" })
        activePopup.set("somun_espera")
    }
</script>

<MaterialDropdown label="settings.language" value={$language} options={getLanguageList()} on:change={(e) => setLanguage(e.detail)} flags />
<SomunEscolha titulo="Relógio" opcoes={relogios} value={$timeFormat === "12" ? "12" : "24"} dica="No retorno do palco e nos horários." on:change={(e) => timeFormat.set(e.detail)} />
<MaterialToggleSwitch label="Perguntar antes de fechar" title="Evita fechar o tela sem querer no meio do culto" checked={$special.showClosePopup || false} defaultValue={false} on:change={(e) => updateSpecial(e.detail, "showClosePopup")} />

<Title label="Durante o culto" icon="slide" />

<MaterialToggleSwitch label="No fim da música, a seta passa para o próximo item" title="Sem precisar clicar no roteiro" checked={$special.nextItemOnLastSlide !== false} defaultValue={true} on:change={(e) => updateSpecial(e.detail, "nextItemOnLastSlide", true)} />
<MaterialToggleSwitch label="Ligar o telão ao abrir" title="O telão já começa ligado quando o tela abre" checked={$autoOutput} defaultValue={false} on:change={(e) => autoOutput.set(e.detail)} />
<SomunEscolha titulo="Transição entre slides" opcoes={transicoes} value={transicaoAtual} dica="Transição entre slides" on:change={(e) => mudarTransicao(e.detail)} />

<Title label="Letras" icon="text" />

<SomunEscolha titulo="Linhas por slide" opcoes={linhas} value={String(Number($splitLines) || 0)} dica="Vale para as músicas novas" on:change={(e) => splitLines.set(Number(e.detail))} />

<Title label="Espera e Sair do ar" icon="slide" />

<div class="espera">
    <span>Espera (logo da igreja)</span>
    <button on:click={escolherEspera}>{espera ? espera.nome : "Escolher…"}</button>
</div>
<SomunEscolha titulo="Sair do ar vai para" opcoes={destinos} value={destinoEscolhido($special)} dica="Botão Sair do ar [B]" on:change={(e) => escolherDestino(e.detail)} />

<style>
    .espera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 0;
    }
    .espera button {
        padding: 7px 14px;
        border-radius: 7px;
        border: 1px solid #3a3a3a;
        background: #232323;
        color: #f2f2f2;
        font: inherit;
        cursor: pointer;
    }
    .espera button:hover {
        border-color: #8c8c8c;
    }
</style>
