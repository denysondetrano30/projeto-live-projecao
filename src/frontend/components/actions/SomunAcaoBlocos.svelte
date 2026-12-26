<script lang="ts">
    // somun tela (pedido 13, aprovado 26/12): janela de Ação em blocos ligados por setas.
    // QUANDO → FAZER → DEPOIS → + passo. Só a tela muda: os dados continuam os mesmos da ação de sempre
    // (customActivation, specificActivation, keypressActivate, triggers, actionValues).
    import { activePopup, groups, overlays, popupData, shows, timers, effects, audioPlaylists } from "../../stores"
    import { translateText } from "../../utils/language"
    import Icon from "../helpers/Icon.svelte"
    import { keysToID, moveToPos, sortByName } from "../helpers/array"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import MaterialDropdown from "../inputs/MaterialDropdown.svelte"
    import MaterialPopupButton from "../inputs/MaterialPopupButton.svelte"
    import MaterialTextInput from "../inputs/MaterialTextInput.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import CreateAction from "./CreateAction.svelte"
    import MidiValues from "./MidiValues.svelte"
    import { actionData } from "./actionData"
    import { runAction } from "./actions"
    import { customActionActivations } from "./customActivation"

    export let id: string
    export let action: any
    export let actionMidi: any
    export let existingShortcuts: string[] = []
    export let updateValue: (key: string, value: any) => void
    export let updateAction: (key: string, value: string) => void
    export let changeAction: (e: any, index?: number) => void

    // ---- QUANDO
    const QUANDO: { id: string; frase: string; icone: string }[] = [
        { id: "", frase: "só quando eu clicar", icone: "actions" },
        { id: "tecla", frase: "ao apertar a tecla", icone: "shortcut" },
        { id: "timer_start", frase: "a contagem começar", icone: "timer" },
        { id: "timer_end", frase: "a contagem terminar", icone: "timer" },
        { id: "video_start", frase: "um vídeo começar", icone: "video" },
        { id: "video_end", frase: "um vídeo terminar", icone: "video" },
        { id: "scripture_start", frase: "a Bíblia entrar", icone: "scripture" },
        { id: "group_start", frase: "um grupo da música começar", icone: "groups" },
        { id: "slide_cleared", frase: "a letra for limpa", icone: "slide" },
        { id: "background_cleared", frase: "o fundo for limpo", icone: "image" },
        { id: "startup", frase: "ao abrir o programa", icone: "startup" },
        { id: "midi_signal_received", frase: "sinal MIDI ou deck", icone: "companion" },
        { id: "audio_start", frase: "um áudio começar", icone: "music" },
        { id: "audio_end", frase: "um áudio terminar", icone: "music" },
        { id: "audio_playlist_ended", frase: "a playlist terminar", icone: "playlist" }
    ]
    function quandoInfo(q: string) {
        const fixo = QUANDO.find((a) => a.id === q)
        if (fixo) return fixo
        const outro = customActionActivations.find((a) => a.id === q)
        return { id: q, frase: outro ? translateText(outro.name).replace(/^Ativar\s+/i, "") : q, icone: outro?.icon || "trigger" }
    }
    $: opcoesQuando = [...QUANDO, ...customActionActivations.filter((a) => !QUANDO.find((q) => q.id === a.id)).map((a) => quandoInfo(a.id))].map((a) => ({ value: a.id, label: a.frase }))

    let escolheuTecla = false
    $: ativacao = action.customActivation || (action.startupEnabled ? "startup" : "") || ""
    $: quando = ativacao || (action.keypressActivate || escolheuTecla ? "tecla" : "")
    $: especifico = action.specificActivation?.includes(ativacao) ? action.specificActivation.split("__")[1] || "" : ""

    function mudarQuando(valor: string) {
        if (valor === "tecla") {
            escolheuTecla = true
            updateValue("customActivation", "")
            updateValue("enabled", true)
            return
        }
        escolheuTecla = false
        if (!valor) {
            updateValue("customActivation", "")
            updateValue("enabled", true)
            updateAction("keypressActivate", "")
            return
        }
        updateValue("customActivation", valor)
    }

    const ESPECIFICOS: { [id: string]: () => { value: string; label: string }[] } = {
        timer_start: () => sortByName(keysToID($timers)).map((a: any) => ({ value: a.id, label: a.name })),
        timer_end: () => sortByName(keysToID($timers)).map((a: any) => ({ value: a.id, label: a.name })),
        group_start: () => sortByName(keysToID($groups)).map((a: any) => ({ value: a.id, label: a.default ? translateText("groups." + a.name) : a.name }))
    }
    function nomeEspecifico(q: string, valor: string) {
        if (!ESPECIFICOS[q]) return ""
        if (!valor) return q === "group_start" ? "qualquer grupo" : "qualquer contagem"
        return ESPECIFICOS[q]().find((a) => a.value === valor)?.label || ""
    }

    // ---- passos
    const FRASES: { [id: string]: string } = {
        spotify_play: "tocar o Spotify",
        spotify_pause: "pausar o Spotify",
        spotify_fade_out: "esmaecer o Spotify",
        spotify_next: "próxima no Spotify",
        spotify_previous: "anterior no Spotify",
        start_playlist: "tocar a playlist",
        playlist_next: "próxima da playlist",
        pl_tocar_midia: "tocar mídia",
        clear_audio: "parar o áudio",
        change_volume: "mudar o volume",
        start_audio_effect: "tocar efeito sonoro",
        start_metronome: "ligar o metrônomo",
        clear_slide: "limpar a letra",
        pl_limpar_imagem: "limpar a imagem",
        clear_overlays: "limpar sobreposições",
        clear_overlay: "limpar uma sobreposição",
        clear_background: "limpar o fundo",
        clear_all: "limpar tudo",
        pl_espera: "ir para a Espera",
        pl_sair_do_ar: "sair do ar",
        id_start_timer: "começar a contagem",
        start_slide_timers: "começar a contagem do slide",
        pause_timers: "pausar a contagem",
        stop_timers: "parar a contagem",
        start_show: "projetar uma música",
        id_select_overlay: "mostrar sobreposição",
        id_start_effect: "mostrar efeito",
        start_camera: "mostrar câmera",
        start_screen: "mostrar tela do PC",
        next_slide: "próximo slide",
        previous_slide: "slide anterior",
        change_output_style: "mudar o estilo da saída",
        change_stage_output_layout: "mudar o layout do palco",
        start_microphone: "ligar o microfone",
        stop_microphone: "desligar o microfone",
        change_variable: "mudar variável",
        run_action: "rodar outra ação",
        wait: "esperar"
    }
    const CATEGORIAS: { id: string; nome: string; icone: string; ids: string[] }[] = [
        { id: "musica", nome: "Música", icone: "music", ids: ["spotify_play", "spotify_pause", "spotify_fade_out", "spotify_next", "start_playlist", "playlist_next", "pl_tocar_midia", "clear_audio", "change_volume", "start_audio_effect"] },
        { id: "limpar", nome: "Limpar", icone: "clear", ids: ["clear_slide", "pl_limpar_imagem", "clear_overlays", "clear_background", "clear_all", "pl_espera", "pl_sair_do_ar"] },
        { id: "contagem", nome: "Contagem", icone: "timer", ids: ["id_start_timer", "pause_timers", "stop_timers"] },
        { id: "projetar", nome: "Projetar", icone: "screen", ids: ["start_show", "pl_tocar_midia", "id_select_overlay", "start_camera", "start_screen", "next_slide", "previous_slide"] },
        { id: "mais", nome: "Mais", icone: "options", ids: [] }
    ]
    const NAS_CATEGORIAS = CATEGORIAS.flatMap((c) => c.ids)
    // o resto vai em "Mais" (sem as ações do OBS comum: o somun live é independente dele)
    const MAIS = ["wait", ...Object.keys(actionData).filter((a) => a !== "wait" && !NAS_CATEGORIAS.includes(a) && !a.startsWith("obs_"))]

    function idBase(a: string) {
        return (a || "").split(":")[0]
    }
    function frase(a: string) {
        const base = idBase(a)
        if (FRASES[base]) return FRASES[base]
        const d = actionData[base]
        if (!d) return base
        const t = translateText(d.name, null, d.replace || []) || base
        return t.charAt(0).toLowerCase() + t.slice(1)
    }
    // ícones mais claros que os da fábrica (o "X" parecia botão de remover)
    const ICONES: { [id: string]: string } = { spotify_fade_out: "volume", spotify_play: "music", clear_all: "clear", pl_espera: "time_in", pl_sair_do_ar: "hide" }
    function icone(a: string) {
        const base = idBase(a)
        return ICONES[base] || actionData[base]?.icon || "actions"
    }
    function detalhe(a: string, valor: any) {
        if (!valor || typeof valor !== "object") return ""
        const base = idBase(a)
        if (base === "wait" && valor.number) return valor.number + " s"
        if (valor.volume !== undefined) return valor.volume + "%"
        const vid = valor.id
        if (vid) return $shows[vid]?.name || $overlays[vid]?.name || $timers[vid]?.name || $effects[vid]?.name || $audioPlaylists[vid]?.name || ""
        if (valor.path)
            return (
                String(valor.name || valor.path)
                    .split(/[\\/]/)
                    .pop() || ""
            )
        return ""
    }
    function jaTem(a: string) {
        return !actionData[a]?.canAddMultiple && (action.triggers || []).some((t: string) => idBase(t) === a)
    }

    // ---- seleção e grade do "+ passo"
    let selecionado: number | "quando" | null = "quando"
    let grade: { indice: number; categoria: string } | null = null
    $: cat = CATEGORIAS.find((c) => c.id === grade?.categoria)

    function abrirGrade(indice = -1) {
        grade = { indice, categoria: "" }
    }
    function escolherPasso(a: string) {
        if (!grade) return
        const indice = grade.indice
        if (indice > -1) changeAction({ detail: { id: a } }, indice)
        else {
            changeAction({ detail: { id: a } })
            selecionado = (action.triggers?.length || 1) - 1
        }
        if (indice > -1) selecionado = indice
        grade = null
    }
    function remover(i: number) {
        changeAction({ detail: { id: "remove", index: i } }, i)
        selecionado = "quando"
    }

    // arrastar muda a ordem
    let arrastando = -1
    let sobre = -1
    function soltar(i: number) {
        if (arrastando < 0 || arrastando === i) return limparArraste()
        action.triggers = moveToPos(action.triggers, arrastando, i)
        action = action
        selecionado = i
        limparArraste()
    }
    function limparArraste() {
        arrastando = -1
        sobre = -1
    }

    // ---- receitas
    const RECEITAS: { nome: string; quando: string; passos: string[] }[] = [
        { nome: "Pré-culto", quando: "timer_start", passos: ["spotify_fade_out", "pl_espera"] },
        { nome: "No fim da contagem: limpar tudo", quando: "timer_end", passos: ["clear_all"] },
        { nome: "Vídeo entrou: esmaecer música", quando: "video_start", passos: ["spotify_fade_out"] },
        { nome: "Em branco", quando: "", passos: [] }
    ]
    let menuReceitas = false
    function usarReceita(r: (typeof RECEITAS)[number]) {
        menuReceitas = false
        escolheuTecla = false
        action.triggers = []
        action.actionValues = {}
        action = action
        updateValue("customActivation", r.quando)
        updateValue("specificActivation", "")
        updateValue("enabled", true)
        r.passos.forEach((p) => changeAction({ detail: { id: p } }))
        if (r.passos.length) updateValue("name", r.nome)
        selecionado = "quando"
    }

    // ---- pé
    let testou = false
    function testar() {
        runAction({ ...action, id }, { source: "action" })
        testou = true
        setTimeout(() => (testou = false), 1500)
    }
</script>

<div class="somunAcao">
    <div class="topo">
        <div class="nome"><MaterialTextInput label="midi.name" value={action.name} on:change={(e) => updateValue("name", e.detail)} autofocus={!action.name} /></div>
        <div class="receitas">
            <button class="receitasBotao" on:click={() => (menuReceitas = !menuReceitas)}>receitas ▾</button>
            {#if menuReceitas}
                <div class="receitasMenu" role="none" on:mouseleave={() => (menuReceitas = false)}>
                    {#each RECEITAS as r}
                        <button on:click={() => usarReceita(r)}>{r.nome}</button>
                    {/each}
                </div>
            {/if}
        </div>
    </div>

    <div class="fluxo">
        <button class="bloco quando" class:sel={selecionado === "quando"} on:click={() => (selecionado = "quando")}>
            <span class="rotulo">QUANDO</span>
            <Icon id={quandoInfo(quando).icone} size={1.3} white />
            <span class="frase">{quandoInfo(quando).frase}</span>
            {#if quando === "tecla" && action.keypressActivate}
                <span class="detalhe">{String(action.keypressActivate).toUpperCase()}</span>
            {:else if ESPECIFICOS[quando]}
                <span class="detalhe">{nomeEspecifico(quando, especifico)}</span>
            {/if}
        </button>

        {#each action.triggers || [] as passo, i (passo + i)}
            <span class="seta">→</span>
            <div class="bloco passo" class:sel={selecionado === i} class:sobre={sobre === i && arrastando !== i} draggable="true" role="button" tabindex="0" on:click={() => (selecionado = i)} on:keydown={(e) => e.key === "Enter" && (selecionado = i)} on:dragstart={() => (arrastando = i)} on:dragover|preventDefault={() => (sobre = i)} on:drop|preventDefault={() => soltar(i)} on:dragend={limparArraste}>
                <span class="rotulo">{i === 0 ? "FAZER" : "DEPOIS"}</span>
                <Icon id={icone(passo)} size={1.3} white />
                <span class="frase">{frase(passo)}</span>
                {#if detalhe(passo, action.actionValues?.[passo])}
                    <span class="detalhe">{detalhe(passo, action.actionValues?.[passo])}</span>
                {/if}
                <button class="remover" data-title="Remover" on:click|stopPropagation={() => remover(i)}>✕</button>
            </div>
        {/each}

        <span class="seta">→</span>
        <button class="bloco mais" class:sel={grade?.indice === -1} on:click={() => abrirGrade(-1)}>
            <Icon id="add" size={1.3} white />
            <span class="frase">passo</span>
        </button>
    </div>

    <div class="editor">
        {#if grade}
            {#if !grade.categoria}
                <div class="categorias">
                    {#each CATEGORIAS as c}
                        <button class="categoria" on:click={() => grade && (grade.categoria = c.id)}>
                            <Icon id={c.icone} size={1.6} white />
                            <span>{c.nome}</span>
                        </button>
                    {/each}
                </div>
            {:else}
                <div class="lista">
                    <button class="voltar" on:click={() => grade && (grade.categoria = "")}>‹ {cat?.nome}</button>
                    {#each cat?.id === "mais" ? MAIS : cat?.ids || [] as a}
                        <button class="opcao" disabled={jaTem(a)} on:click={() => escolherPasso(a)}>
                            <Icon id={icone(a)} white />
                            <span>{frase(a)}</span>
                        </button>
                    {/each}
                </div>
            {/if}
        {:else if selecionado === "quando"}
            <div class="campos">
                <MaterialDropdown label="Quando" options={opcoesQuando} value={quando} on:change={(e) => mudarQuando(e.detail)} />
                {#if ESPECIFICOS[quando]}
                    <MaterialDropdown label={quando === "group_start" ? "Grupo" : "Contagem"} options={[{ value: "", label: nomeEspecifico(quando, "") }, ...ESPECIFICOS[quando]()]} value={especifico} on:change={(e) => updateValue("specificActivation", `${quando}__${e.detail}`)} />
                {:else if quando === "midi_signal_received"}
                    <MidiValues value={action.midi || actionMidi} firstActionId={action.triggers?.[0]} on:change={(e) => updateValue("midi", e.detail)} simple />
                {:else if quando === "tecla"}
                    <MaterialPopupButton label="Tecla" disabled={!action.name} {id} name={typeof action.keypressActivate === "string" ? action.keypressActivate.toUpperCase() : ""} value={action.keypressActivate} icon="shortcut" popupId="assign_shortcut" data={{ ...$popupData, mode: "action", revert: $activePopup, existingShortcuts }} on:change={(e) => updateAction("keypressActivate", e?.detail || "")} allowEmpty />
                {/if}
                {#if ativacao || action.enabled === false}
                    <MaterialToggleSwitch label="settings.enabled" checked={action.enabled ?? true} defaultValue={true} on:change={(e) => updateValue("enabled", e.detail)} />
                {/if}
            </div>
        {:else if typeof selecionado === "number" && action.triggers?.[selecionado]}
            {#key action.triggers[selecionado] + selecionado}
                <CreateAction
                    mainId={id}
                    actionId={action.triggers[selecionado]}
                    existingActions={action.triggers}
                    actionValue={action.actionValues?.[action.triggers[selecionado]]}
                    actionNameIndex={selecionado + 1}
                    on:change={(e) => {
                        if (typeof selecionado !== "number") return
                        if (e.detail?.id === "remove") return remover(selecionado)
                        if (e.detail?.id === "move_up") {
                            changeAction(e, selecionado)
                            selecionado = Math.max(0, selecionado - 1)
                            return
                        }
                        changeAction(e, selecionado)
                    }}
                    on:choose={() => typeof selecionado === "number" && abrirGrade(selecionado)}
                    choosePopup
                />
            {/key}
        {/if}
    </div>

    <div class="pe">
        <MaterialToggleSwitch label="Botão no deck" checked={!action.semDeck} defaultValue={true} on:change={(e) => updateValue("semDeck", !e.detail)} />
        <span class="espaco" />
        <MaterialButton variant="outlined" icon="play" disabled={!action.triggers?.length} on:click={testar}>{testou ? "Testado" : "Testar agora"}</MaterialButton>
        <MaterialButton variant="contained" icon="check" on:click={() => activePopup.set(null)}>Salvar</MaterialButton>
    </div>
</div>

<style>
    .somunAcao {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }
    .topo {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .nome {
        flex: 1;
    }
    .receitas {
        position: relative;
    }
    .receitasBotao {
        border: 1px solid #3a3a3a;
        background: #1c1c1c;
        color: #a8a8a8;
        border-radius: 7px;
        padding: 8px 12px;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
    }
    .receitasBotao:hover {
        color: #f2f2f2;
    }
    .receitasMenu {
        position: absolute;
        right: 0;
        top: calc(100% + 4px);
        z-index: 10;
        display: flex;
        flex-direction: column;
        min-width: 260px;
        background: #232323;
        border: 1px solid #3a3a3a;
        border-radius: 8px;
        padding: 4px;
    }
    .receitasMenu button {
        text-align: start;
        border: none;
        background: none;
        color: #f2f2f2;
        padding: 8px 10px;
        border-radius: 5px;
        font-family: inherit;
        cursor: pointer;
    }
    .receitasMenu button:hover {
        background: #2a2a2a;
    }

    .fluxo {
        display: flex;
        flex-wrap: wrap;
        align-items: stretch;
        gap: 8px;
    }
    .seta {
        align-self: center;
        color: #8c8c8c;
        font-size: 1.2em;
    }
    .bloco {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        width: 140px;
        min-height: 104px;
        padding: 10px 8px;
        border-radius: 10px;
        border: 1px solid #3a3a3a;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        text-align: center;
        cursor: pointer;
    }
    .bloco.quando {
        border-color: #ffffff;
    }
    .bloco.sel {
        background: #2a2a2a;
        box-shadow: 0 0 0 2px #8c8c8c;
    }
    .bloco.quando.sel {
        box-shadow: 0 0 0 2px #ffffff;
    }
    .bloco.sobre {
        border-style: dashed;
        border-color: #ffffff;
    }
    .bloco.mais {
        border-style: dashed;
        color: #8c8c8c;
        min-height: 104px;
        width: 96px;
    }
    .rotulo {
        font-size: 0.62em;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #8c8c8c;
    }
    .frase {
        font-size: 0.85em;
        line-height: 1.2;
    }
    .detalhe {
        font-size: 0.72em;
        color: #a8a8a8;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .remover {
        position: absolute;
        top: 4px;
        right: 4px;
        border: none;
        background: none;
        color: #8c8c8c;
        cursor: pointer;
        font-size: 0.8em;
        padding: 2px 5px;
        border-radius: 4px;
        opacity: 0;
    }
    .bloco:hover .remover {
        opacity: 1;
    }
    .remover:hover {
        color: #f2f2f2;
        background: #3a3a3a;
    }

    .editor {
        min-height: 120px;
        padding: 12px;
        border: 1px solid #2a2a2a;
        border-radius: 10px;
        background: #161616;
    }
    .campos {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    .categorias {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 8px;
    }
    .categoria {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 16px 6px;
        border: 1px solid #3a3a3a;
        border-radius: 10px;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        cursor: pointer;
    }
    .categoria:hover {
        border-color: #8c8c8c;
    }
    .lista {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 6px;
        max-height: 40vh;
        overflow-y: auto;
    }
    .voltar {
        grid-column: 1 / -1;
        justify-self: start;
        border: none;
        background: none;
        color: #a8a8a8;
        font-family: inherit;
        cursor: pointer;
        padding: 2px 0 6px;
    }
    .opcao {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 12px;
        border: 1px solid #2a2a2a;
        border-radius: 8px;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        text-align: start;
        cursor: pointer;
    }
    .opcao:hover:not(:disabled) {
        border-color: #8c8c8c;
    }
    .opcao:disabled {
        opacity: 0.35;
        cursor: default;
    }

    .pe {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .espaco {
        flex: 1;
    }
</style>
