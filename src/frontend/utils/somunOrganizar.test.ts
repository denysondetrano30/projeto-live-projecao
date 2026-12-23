import { describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ chamadas: [] as any[] }))
vi.mock("../components/helpers/history", () => ({ history: (o: any) => h.chamadas.push(o), historyAwait: (_ids: string[], o: any) => h.chamadas.push(o) }))
vi.mock("./somunEfeitos", () => ({ organizarEfeitos: () => {} }))
vi.mock("../stores", async () => {
    const { writable: w } = await import("svelte/store")
    return { activeShow: w(null), categories: w({}), loaded: w(true), overlayCategories: w({}), overlays: w({}), projects: w({}), projectTemplates: w({}), shows: w({}) }
})

import { activeShow, categories, overlayCategories, overlays, projects, shows } from "../stores"
import { apagarLeiturasSoltas, moverParaCancoes, sobreposicoesParaVisuais } from "./somunOrganizar"

describe("somunOrganizar", () => {
    it("move as músicas sem categoria para Canções (não mexe nas leituras)", () => {
        categories.set({ song: { name: "category.song", icon: "song" }, scripture: { name: "x", icon: "scripture", isArchive: true } } as any)
        shows.set({ a: { category: null }, b: { category: "sumiu" }, c: { category: "song" }, d: { category: "scripture" } } as any)
        h.chamadas.length = 0
        moverParaCancoes()
        expect(h.chamadas[0].newData.data).toEqual([
            { id: "a", show: { category: "song" } },
            { id: "b", show: { category: "song" } }
        ])
    })

    it("apaga só as leituras que não estão em nenhum roteiro nem abertas", () => {
        shows.set({ l1: { category: "scripture" }, l2: { category: "scripture" }, l3: { category: "scripture" }, m: { category: "song" } } as any)
        projects.set({ p: { shows: [{ id: "l1" }, { id: "m" }] } } as any)
        activeShow.set({ id: "l3" } as any)
        h.chamadas.length = 0
        apagarLeiturasSoltas()
        expect(h.chamadas[0].oldData.data).toEqual([{ id: "l2" }])
    })

    it("não apaga nada antes de os roteiros carregarem", () => {
        shows.set({ l1: { category: "scripture" } } as any)
        projects.set({} as any)
        h.chamadas.length = 0
        apagarLeiturasSoltas()
        expect(h.chamadas.length).toBe(0)
    })

    it("sobreposições soltas vão para Visuais", () => {
        overlayCategories.set({ v1: { name: "Visuais", icon: "star" }, av: { name: "Avisos" } } as any)
        overlays.set({ o1: { category: null }, o2: { category: "av" }, o3: { category: "sumiu" } } as any)
        sobreposicoesParaVisuais()
        let o: any
        overlays.subscribe((x) => (o = x))()
        expect([o.o1.category, o.o2.category, o.o3.category]).toEqual(["v1", "av", "v1"])
    })
})
