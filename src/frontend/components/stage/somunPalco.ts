// somun tela (pedido 14): os modelos prontos do Palco (usados na escolha de modelos e no assistente de Saídas).
import { uid } from "uid"

export type Modelo = "letra_proximo" | "letra_grande" | "relogio_contagem" | "esboco"
export const TAMANHOS: { [id: string]: number } = { A: 1, "A+": 1.3, "A++": 1.6 }

function caixa(l: number, t: number, w: number, h: number, extra = "") {
    return `left:${l}px;top:${t}px;width:${w}px;height:${h}px;${extra}`
}
function texto(tamanhoPx: number, cor = "#FFFFFF") {
    return `font-size:${Math.round(tamanhoPx)}px;color:${cor};`
}

export function montar(modelo: Modelo, m: number, comRelogio: boolean) {
    const itens: { [id: string]: any } = {}
    const add = (item: any) => (itens[uid(5)] = { align: "", enabled: true, ...item })
    const topo = comRelogio ? 130 : 40
    const relogioPequeno = () => add({ type: "clock", clock: {}, style: caixa(1500, 20, 400, 100, texto(80, "#A8A8A8")) })

    if (modelo === "letra_proximo") {
        add({ type: "slide_text", slideOffset: 0, textFit: "shrinkToFit", style: caixa(40, topo, 1840, 680 - topo, texto(90 * m)) })
        add({ type: "slide_text", slideOffset: 1, textFit: "shrinkToFit", style: caixa(40, 720, 1840, 320, texto(60 * m, "#8C8C8C")) })
        if (comRelogio) relogioPequeno()
    } else if (modelo === "letra_grande") {
        add({ type: "slide_text", slideOffset: 0, textFit: "shrinkToFit", style: caixa(40, topo, 1840, 1040 - topo, texto(120 * m)) })
        if (comRelogio) relogioPequeno()
    } else if (modelo === "relogio_contagem") {
        if (comRelogio) {
            add({ type: "clock", clock: {}, style: caixa(60, 60, 1800, 400, texto(240 * m, "#A8A8A8")) })
            add({ type: "timer", timer: {}, style: caixa(60, 500, 1800, 520, texto(320 * m)) })
        } else add({ type: "timer", timer: {}, style: caixa(60, 60, 1800, 960, texto(420 * m)) })
    } else {
        add({ type: "slide_notes", textFit: "shrinkToFit", style: caixa(60, topo, 1800, 1040 - topo, texto(64 * m) + "text-align:left;") })
        if (comRelogio) relogioPequeno()
    }
    return itens
}
