// somun tela (23/12, decisões dela): organização das categorias de Músicas.
// - Música sem categoria ("Sem etiqueta") vai para Canções, as antigas e as novas.
// - Leitura da Bíblia posta no roteiro vira um show escondido (categoria "scripture"); ela não quer guardá-las:
//   quando não está em nenhum roteiro, é apagada.

import { get } from "svelte/store"
import { history, historyAwait } from "../components/helpers/history"
import { activeShow, categories, loaded, overlayCategories, overlays, projects, projectTemplates, shows } from "../stores"
import { organizarEfeitos } from "./somunEfeitos"

let ligado = false
let timerCategoria: any = null
let timerLeituras: any = null

function idCancoes(): string {
    const cats: any = get(categories) || {}
    if (cats.song && !cats.song.isArchive) return "song"
    const outra = Object.entries(cats).find(([id, c]: any) => id !== "scripture" && !c.isArchive && c.icon === "song")
    if (outra) return outra[0]
    categories.update((a: any) => {
        a.song = { name: "category.song", icon: "song", default: true }
        return a
    })
    return "song"
}

function semCategoria(): string[] {
    const cats: any = get(categories) || {}
    return Object.entries(get(shows) || {})
        .filter(([, s]: any) => s && !s.private && s.category !== "scripture" && (!s.category || !cats[s.category]))
        .map(([id]) => id)
}

export function moverParaCancoes() {
    if (!get(loaded)) return
    const ids = semCategoria()
    if (!ids.length) return
    const destino = idCancoes()
    historyAwait(ids, { id: "SHOWS", newData: { replace: true, data: ids.map((id) => ({ id, show: { category: destino } })) }, location: { page: "drawer" } })
}

export function apagarLeiturasSoltas() {
    // proteção: só depois de os roteiros e as músicas terem carregado (nunca apagar uma leitura em uso)
    if (!get(loaded) || !Object.keys(get(projects) || {}).length || !Object.keys(get(shows) || {}).length) return
    const usados = new Set<string>()
    for (const lista of [get(projects), get(projectTemplates)]) {
        Object.values(lista || {}).forEach((p: any) => (p?.shows || []).forEach((item: any) => item?.id && usados.add(item.id)))
    }
    const aberto = get(activeShow)?.id
    const soltas = Object.entries(get(shows) || {})
        .filter(([id, s]: any) => s?.category === "scripture" && !s.locked && !usados.has(id) && id !== aberto)
        .map(([id]) => ({ id }))
    if (soltas.length) history({ id: "SHOWS", oldData: { data: soltas }, location: { page: "drawer" } })
}

// Sobreposições sem categoria vão para Visuais (cria se não tiver)
export function sobreposicoesParaVisuais() {
    if (!get(loaded)) return
    const cats: any = get(overlayCategories) || {}
    const soltas = Object.entries(get(overlays) || {}).filter(([, o]: any) => o && (!o.category || !cats[o.category]))
    if (!soltas.length) return
    let destino = Object.keys(cats).find((id) => !cats[id].isArchive && String(cats[id].name || "").toLowerCase() === "visuais")
    if (!destino) {
        destino = "visuais"
        overlayCategories.update((a: any) => ({ ...a, visuais: { name: "Visuais", icon: "star" } }))
    }
    overlays.update((a: any) => {
        soltas.forEach(([id]) => (a[id] = { ...a[id], category: destino }))
        return a
    })
}

export function somunOrganizarStart() {
    if (ligado) return
    ligado = true

    loaded.subscribe((ok) => ok && setTimeout(organizarEfeitos, 1000))
    overlays.subscribe(() => setTimeout(sobreposicoesParaVisuais, 1500))
    shows.subscribe(() => {
        clearTimeout(timerCategoria)
        timerCategoria = setTimeout(moverParaCancoes, 1500)
    })
    const verLeituras = () => {
        clearTimeout(timerLeituras)
        timerLeituras = setTimeout(apagarLeiturasSoltas, 4000)
    }
    projects.subscribe(verLeituras)
    projectTemplates.subscribe(verLeituras)
}
