// somun tela (23/12): "Linhas por slide" (Configurações › Geral) e "Dividir em N linhas" no botão direito da música.
//
// O ajuste é o splitLines do FreeShow (já guardado e já usado ao criar música por texto, busca, Colar letra,
// Colar cifra e banco da igreja). Redividir uma música que já entrou: cada parte (Verso, Refrão…) junta as linhas
// dela e dos filhos e volta a quebrar de N em N — a 1ª fatia fica na parte (nome, cor) e as outras viram filhos.
// As linhas são as mesmas (com os acordes de cada uma); slide com mais de uma caixa de texto fica como está.

import { get } from "svelte/store"
import type { Line, Show, Slide } from "../../types/Show"
import { history } from "../components/helpers/history"
import { clone } from "../components/helpers/array"
import { activeShow, showsCache, splitLines } from "../stores"
import { uid } from "uid"

export function linhasPorSlide(): number {
    return Number(get(splitLines)) || 0
}

function temTexto(linha: Line) {
    return (linha?.text || []).some((t) => String(t?.value || "").trim())
}

function caixaDeTexto(slide: Slide | undefined): number {
    const indices = (slide?.items || []).map((item, i) => (Array.isArray(item?.lines) ? i : -1)).filter((i) => i > -1)
    return indices.length === 1 ? indices[0] : -1
}

export function dividirMusica(showId = get(activeShow)?.id || "", n = linhasPorSlide()): boolean {
    const original = get(showsCache)[showId]
    if (!original || !n) return false
    const show: Show = clone(original)
    const slides = show.slides || {}
    let mudou = false

    Object.entries(original.slides || {}).forEach(([id, pai]) => {
        if (!pai || pai.group === null) return // filho: vem junto com o pai
        const filhos = pai.children || []
        const k = caixaDeTexto(pai)
        if (k < 0 || filhos.some((f) => caixaDeTexto(original.slides[f]) < 0)) return

        const linhas: Line[] = [pai, ...filhos.map((f) => original.slides[f])].flatMap((s, i) => {
            const idx = i === 0 ? k : caixaDeTexto(s)
            return ((s?.items?.[idx]?.lines || []) as Line[]).filter(temTexto)
        })
        if (!linhas.length) return

        const fatias: Line[][] = []
        for (let i = 0; i < linhas.length; i += n) fatias.push(linhas.slice(i, i + n))
        // já está assim?
        const atuais = [pai, ...filhos.map((f) => original.slides[f])].map((s, i) => ((s?.items?.[i === 0 ? k : caixaDeTexto(s)]?.lines || []) as Line[]).filter(temTexto).length)
        if (atuais.length === fatias.length && atuais.every((t, i) => t === fatias[i].length)) return

        mudou = true
        filhos.forEach((f) => delete slides[f])
        const novoPai = slides[id]
        novoPai.items[k] = { ...novoPai.items[k], lines: clone(fatias[0]) }
        const novosFilhos: string[] = []
        fatias.slice(1).forEach((fatia) => {
            const filhoId = uid()
            const base = clone(pai)
            base.items = base.items.map((item, i) => (i === k ? { ...item, lines: clone(fatia) } : item))
            const filho: Slide = { ...base, group: null, color: null } as Slide
            delete filho.globalGroup
            delete filho.children
            slides[filhoId] = filho
            novosFilhos.push(filhoId)
        })
        if (novosFilhos.length) novoPai.children = novosFilhos
        else delete novoPai.children

        // os ajustes antigos dos filhos no arranjo (desativado, fundo…) eram de outros slides
        Object.values(show.layouts || {}).forEach((layout) => {
            ;(layout?.slides || []).forEach((ls: any) => {
                if (ls?.id === id) delete ls.children
            })
        })
    })

    if (!mudou) return false
    history({ id: "SHOWS", newData: { data: [{ id: showId, show }], replace: true } })
    return true
}
