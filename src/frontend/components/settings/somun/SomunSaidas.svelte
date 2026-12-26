<script lang="ts">
    // somun tela (pedido 14, aprovado 26/12): Saídas por assistente de 3 passos.
    // (1) quantas telas; (2) qual é o telão (número grande em cada tela); (3) retorno do palco.
    // Só mexe na janela do Telão e no retorno: NDI, "Telão pela rede", "Transmissão" e junção ficam como estão.
    import { onMount } from "svelte"
    import { OUTPUT } from "../../../../types/Channels"
    import { Main } from "../../../../types/IPC/Main"
    import { requestMain } from "../../../IPC/main"
    import { activePopup, disabledServers, outputs, popupData, stageShows } from "../../../stores"
    import { send } from "../../../utils/request"
    import { keysToID, sortByName } from "../../helpers/array"
    import { enableStageOutput, toggleOutputs } from "../../helpers/output"
    import { montar } from "../../stage/somunPalco"
    import { updateStageShow } from "../../stage/stage"
    import { EMPTY_STAGE } from "../../../values/empty"
    import { uid } from "uid"
    import { clone } from "../../helpers/array"

    export let avancado: () => void

    let telas: any[] = []
    onMount(async () => {
        const displays = ((await requestMain(Main.GET_DISPLAYS)) || []) as any[]
        telas = displays.sort((a, b) => a.bounds.x - b.bounds.x).sort((a, b) => (b.internal ? 1 : 0) - (a.internal ? 1 : 0))
        quantas = Math.max(1, telas.length)
    })

    let passo = 1
    let quantas = 1
    let telao: any = null
    let retorno: "tv" | "rede" | "nao" | "" = ""
    let retornoTela: any = null
    let pronto = false

    function mostrarNumeros() {
        if (telas.length) send(OUTPUT, ["IDENTIFY_SCREENS"], telas)
    }
    function irPara(p: number) {
        passo = p
        if (p === 2 || (p === 3 && retorno === "tv")) mostrarNumeros()
    }
    function seguir1() {
        if (quantas <= 1 || telas.length <= 1) {
            telao = null
            irPara(3)
        } else irPara(2)
    }
    $: outrasTelas = telas.filter((t) => t.id !== telao?.id && !t.internal)
    function nomeTela(t: any) {
        const i = telas.indexOf(t) + 1
        return t.internal ? `${i} · computador` : `${i}`
    }

    // ---- aplicar
    function idTelao() {
        const lista = sortByName(keysToID($outputs)) as any[]
        return (lista.find((o) => !o.stageOutput && !o.invisible && !String(o.id).startsWith("pl_transmissao")) || {}).id || ""
    }
    function porNaTela(id: string, tela: any) {
        const b = tela.bounds
        outputs.update((a) => {
            if (!a[id]) return a
            a[id].bounds = { x: b.x, y: b.y, width: b.width, height: b.height }
            a[id].screen = tela.id.toString()
            a[id].enabled = true
            return a
        })
        setTimeout(() => {
            toggleOutputs([id], { state: true })
            send(OUTPUT, ["UPDATE_BOUNDS"], { id, ...$outputs[id] })
        }, 100)
    }
    function palcoId() {
        const existente = sortByName(keysToID($stageShows))[0] as any
        if (existente) return existente.id
        const id = uid()
        stageShows.update((a) => {
            a[id] = { ...clone(EMPTY_STAGE), name: "Retorno", items: montar("letra_proximo", 1, true), settings: { ...clone(EMPTY_STAGE.settings), somunModelo: { modelo: "letra_proximo", tamanho: "A", relogio: true } } } as any
            return a
        })
        updateStageShow()
        return id
    }
    async function terminar() {
        if (telao) {
            const id = idTelao()
            if (id) porNaTela(id, telao)
        }
        if (retorno === "tv" && retornoTela) {
            const existente = (keysToID($outputs) as any[]).find((o) => o.stageOutput)
            if (existente) porNaTela(existente.id, retornoTela)
            else {
                const b = retornoTela.bounds
                const novo = enableStageOutput({ stageOutput: palcoId(), name: "Retorno", bounds: { x: b.x, y: b.y, width: b.width, height: b.height }, screen: retornoTela.id.toString() })
                setTimeout(() => send(OUTPUT, ["UPDATE_BOUNDS"], { id: novo, ...$outputs[novo] }), 300)
            }
        } else if (retorno === "rede") {
            palcoId()
            disabledServers.update((a) => {
                a.stage = false
                return a
            })
            const ip = ((await requestMain(Main.IP)) || ["localhost"])[0]
            popupData.set({ ip, id: "stage" })
            activePopup.set("connect")
        }
        pronto = true
    }
    function recomecar() {
        pronto = false
        telao = null
        retorno = ""
        retornoTela = null
        irPara(1)
    }
</script>

<div class="assistente">
    {#if pronto}
        <p class="pergunta">Pronto</p>
        <ul class="resumo">
            <li>Telão: {telao ? "tela " + nomeTela(telao) : "sem mudança"}</li>
            <li>Retorno do palco: {retorno === "tv" && retornoTela ? "tela " + nomeTela(retornoTela) : retorno === "rede" ? "pela rede" : "não tenho"}</li>
        </ul>
        <div class="pe">
            <button class="link" on:click={avancado}>▸ Configuração avançada</button>
            <button class="secundario" on:click={recomecar}>Refazer</button>
        </div>
    {:else}
        <div class="passos">
            {#each [1, 2, 3] as p}<span class:on={passo >= p}>{p}</span>{/each}
        </div>

        {#if passo === 1}
            <p class="pergunta">Quantas telas há?</p>
            <p class="dica">Contando o monitor do computador. Encontrei {telas.length}.</p>
            <div class="opcoes">
                {#each [1, 2, 3, 4] as n}
                    <button class="opcao" class:sel={quantas === n} on:click={() => (quantas = n)}>{n}</button>
                {/each}
            </div>
            {#if quantas > telas.length}<p class="aviso">Ligue as outras telas: só encontrei {telas.length}.</p>{/if}
            <div class="pe">
                <button class="link" on:click={avancado}>▸ Configuração avançada</button>
                <button class="principal" on:click={seguir1}>Próximo</button>
            </div>
        {:else if passo === 2}
            <p class="pergunta">Qual é o telão?</p>
            <p class="dica">Um número grande apareceu em cada tela. Toque no número do telão.</p>
            <div class="opcoes">
                {#each telas as t}
                    <button class="opcao" class:sel={telao?.id === t.id} on:click={() => (telao = t)}>{nomeTela(t)}</button>
                {/each}
            </div>
            <div class="pe">
                <button class="link" on:click={mostrarNumeros}>Mostrar os números de novo</button>
                <span class="espaco" />
                <button class="secundario" on:click={() => irPara(1)}>Voltar</button>
                <button class="principal" disabled={!telao} on:click={() => irPara(3)}>Próximo</button>
            </div>
        {:else}
            <p class="pergunta">E o retorno do palco?</p>
            <div class="opcoes tres">
                {#if outrasTelas.length}
                    <button
                        class="opcao"
                        class:sel={retorno === "tv"}
                        on:click={() => {
                            retorno = "tv"
                            mostrarNumeros()
                        }}>Outra TV</button
                    >
                {/if}
                <button class="opcao" class:sel={retorno === "rede"} on:click={() => (retorno = "rede")}>Pela rede · TV box</button>
                <button class="opcao" class:sel={retorno === "nao"} on:click={() => (retorno = "nao")}>Não tenho</button>
            </div>
            {#if retorno === "tv"}
                <p class="dica">Qual tela é o retorno?</p>
                <div class="opcoes">
                    {#each outrasTelas as t}
                        <button class="opcao" class:sel={retornoTela?.id === t.id} on:click={() => (retornoTela = t)}>{nomeTela(t)}</button>
                    {/each}
                </div>
            {/if}
            <div class="pe">
                <span class="espaco" />
                <button class="secundario" on:click={() => irPara(telas.length > 1 && quantas > 1 ? 2 : 1)}>Voltar</button>
                <button class="principal" disabled={!retorno || (retorno === "tv" && !retornoTela)} on:click={terminar}>Pronto</button>
            </div>
        {/if}
    {/if}
</div>

<style>
    .assistente {
        display: flex;
        flex-direction: column;
        gap: 14px;
        max-width: 640px;
        padding: 10px 0 20px;
    }
    .pergunta {
        font-size: 1.35em;
        font-weight: 600;
        color: #f2f2f2;
        margin: 6px 0 0;
    }
    .dica {
        color: #8c8c8c;
        font-size: 0.9em;
    }
    .aviso {
        color: #e5483b;
        font-size: 0.85em;
    }
    .passos {
        display: flex;
        gap: 6px;
    }
    .passos span {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        border: 1px solid #3a3a3a;
        color: #8c8c8c;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.8em;
    }
    .passos span.on {
        background: #ffffff;
        color: #000;
        border-color: #ffffff;
    }
    .opcoes {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }
    .opcao {
        min-width: 90px;
        padding: 18px 20px;
        border: 1px solid #3a3a3a;
        border-radius: 10px;
        background: #1c1c1c;
        color: #f2f2f2;
        font-family: inherit;
        font-size: 1.1em;
        cursor: pointer;
    }
    .opcao:hover {
        border-color: #8c8c8c;
    }
    .opcao.sel {
        background: #ffffff;
        color: #000;
        border-color: #ffffff;
        font-weight: 700;
    }
    .pe {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 8px;
    }
    .espaco {
        flex: 1;
    }
    .pe .link:first-child {
        margin-inline-end: auto;
    }
    .link {
        border: none;
        background: none;
        color: #a8a8a8;
        font-family: inherit;
        cursor: pointer;
        padding: 4px 0;
    }
    .link:hover {
        color: #f2f2f2;
    }
    .principal,
    .secundario {
        padding: 9px 22px;
        border-radius: 8px;
        font-family: inherit;
        cursor: pointer;
    }
    .principal {
        border: none;
        background: #ffffff;
        color: #000;
        font-weight: 700;
    }
    .principal:disabled {
        background: #232323;
        color: #8c8c8c;
        cursor: default;
    }
    .secundario {
        border: 1px solid #3a3a3a;
        background: #1c1c1c;
        color: #f2f2f2;
    }
    .resumo {
        color: #a8a8a8;
        padding-inline-start: 18px;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
</style>
