import { get } from "svelte/store"
import { getFirstActiveOutput, getFirstOutput, getOutputResolution } from "../components/helpers/output"
import { OutputHelper } from "../components/helpers/OutputHelper"
import { clearAll, clearSlide } from "../components/output/clear"
import { activeProject, outputs, paintCache, projects, serverData, special } from "../stores"
import { _show } from "../components/helpers/shows"
import { idDoTelao } from "./projetoLivePadroes"
import { draw, drawSettings, drawTool } from "./../stores"

let justCleared: NodeJS.Timeout | null = null
export const receiveCONTROLLER = {
    ACTION: ({ data }) => {
        const actions = {
            next: () => OutputHelper.advanceOutputs("next"),
            previous: () => OutputHelper.advanceOutputs("previous"),
            clear: () => {
                if (justCleared) {
                    clearTimeout(justCleared)
                    justCleared = null
                    clearAll()
                    return
                }

                clearSlide()
                justCleared = setTimeout(() => (justCleared = null), 2000)
            },
            clear_painting: () => clearPainting()
        }

        if (actions[data.id]) actions[data.id]()

        if (data.id !== "clear" && justCleared) {
            clearTimeout(justCleared)
            justCleared = null
        }
    },
    FOCUS: ({ data }) => {
        if (!data.offset) {
            draw.set(null)
            if (data.tool !== undefined) drawTool.set(data.tool || "focus")
            return
        }

        const outputId = getFirstActiveOutput()?.id || ""
        const resolution = getOutputResolution(outputId, get(outputs), true)
        data.offset.x *= resolution.width
        data.offset.y *= resolution.height

        const tool = data.tool || "focus"
        const settings = get(drawSettings)[tool]
        if (settings) {
            data.offset.x -= settings.size / 2
            data.offset.y -= settings.size / 2
        }

        draw.set(data.offset)
        drawTool.set(tool)

        if (tool === "paint") paintCache.set([{ x: 0, y: 0, size: 0, color: "#ffffff" }])
    },
    GET_OUTPUT_ID: () => {
        // somun: o deck do pastor mostra o Telão
        return { channel: "GET_OUTPUT_ID", data: idDoTelao() || get(serverData)?.output_stream?.outputId || getFirstOutput()?.id }
    },

    // somun (pedido 12): o deck do pastor pede o slide no ar e o próximo (texto) e se é a Mensagem
    SOMUN_SLIDES: (msg: any) => ({ id: msg.id, channel: "SOMUN_SLIDES", data: slidesDoPastor() }),
    // o esboço da pregação, colado no tablet e guardado no tela por culto
    SOMUN_ESBOCO: (msg: any) => {
        const projeto = get(activeProject) || ""
        if (msg.data && typeof msg.data.texto === "string") {
            special.update((a) => {
                a.somunEsboco = { ...(a.somunEsboco || {}), [projeto]: { texto: msg.data.texto, marcas: msg.data.marcas || [] } }
                return a
            })
        }
        return { id: msg.id, channel: "SOMUN_ESBOCO", data: { projeto, ...(get(special).somunEsboco?.[projeto] || { texto: "", marcas: [] }) } }
    }
}

function textoDe(itens: any[] = []): string {
    return itens
        .map((item) =>
            (item?.lines || [])
                .map((l: any) =>
                    (l?.text || [])
                        .map((t: any) => t?.value || "")
                        .join("")
                        .trim()
                )
                .filter(Boolean)
                .join("\n")
        )
        .filter(Boolean)
        .join("\n")
}

function slidesDoPastor() {
    const out = get(outputs)[idDoTelao()]?.out?.slide || getFirstActiveOutput()?.out?.slide
    const projeto = get(activeProject) || ""
    const vazio = { projeto, noAr: null, proximo: null, nome: "", mensagem: false }
    if (!out) return vazio

    // Bíblia e textos avulsos
    if (out.id === "temp") return { ...vazio, nome: "Bíblia", noAr: { texto: textoDe(out.tempItems), grupo: "", n: 1, total: 1 } }
    // PDF/PowerPoint: só a página
    if (out.type === "pdf" || out.type === "ppt") {
        const total = out.pages || 0
        const n = (out.page ?? out.index ?? 0) + 1
        return { ...vazio, nome: out.name || "", mensagem: ehMensagem(out.id), noAr: { texto: "", grupo: "", n, total }, proximo: total && n < total ? { texto: `página ${n + 1}`, grupo: "" } : null }
    }

    try {
        const ref: any[] = _show(out.id).layouts([out.layout]).ref()[0] || []
        const slides = _show(out.id).get("slides") || {}
        const grupo = (i: number) => {
            const r = ref[i]
            const pai = r?.type === "child" ? r.parent?.id : r?.id
            return slides[pai]?.group || ""
        }
        const i = out.index ?? 0
        let j = i + 1
        while (j < ref.length && ref[j]?.data?.disabled) j++
        return {
            ...vazio,
            nome: _show(out.id).get("name") || "",
            mensagem: ehMensagem(out.id),
            noAr: { texto: textoDe(slides[ref[i]?.id]?.items), grupo: grupo(i), n: i + 1, total: ref.length },
            proximo: j < ref.length ? { texto: textoDe(slides[ref[j]?.id]?.items), grupo: grupo(j) } : null
        }
    } catch {
        return vazio
    }
}

// a Mensagem: o item no ar se chama "Mensagem/Pregação/Palavra", ou está depois de uma seção com esse nome
const NOMES_MENSAGEM = /mensagem|prega[cç][aã]o|palavra|serm[aã]o/i
function ehMensagem(id: string): boolean {
    const itens: any[] = get(projects)[get(activeProject) || ""]?.shows || []
    const i = itens.findIndex((a) => a?.id === id)
    if (i < 0) return false
    const nomeItem = itens[i]?.name || (itens[i]?.type ? "" : _show(id).get("name")) || ""
    if (NOMES_MENSAGEM.test(nomeItem)) return true
    for (let k = i - 1; k >= 0; k--) if (itens[k]?.type === "section") return NOMES_MENSAGEM.test(itens[k]?.name || "")
    return false
}

function clearPainting() {
    paintCache.set([])

    drawSettings.update((a) => {
        if (!a.paint) a.paint = { color: "#ffffff", size: 10, threed: false, dots: false, hold: true }
        a.paint.clear = true
        return a
    })
    setTimeout(() => {
        drawSettings.update((a) => {
            delete a.paint.clear
            return a
        })
    }, 50)
}

// export async function sendBackgroundToController(outputId: string, updater = get(outputs)) {
//     let currentOutput = updater[outputId]?.out
//     let path = currentOutput?.background?.path || ""

//     if (!path) {
//         send(CONTROLLER, ["BACKGROUND"], { path: "" })
//         return
//     }

//     let base64path = await getBase64Path(path)

//     let bg = clone({ path: base64path, mediaStyle: get(media)[path] || {} })

//     send(CONTROLLER, ["BACKGROUND"], bg)
//     return
// }
