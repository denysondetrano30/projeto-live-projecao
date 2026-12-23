import { describe, expect, it, vi } from "vitest"
import { writable } from "svelte/store"

const h = vi.hoisted(() => ({ chamadas: [] as any[] }))
vi.mock("../components/helpers/history", () => ({ history: (obj: any) => h.chamadas.push(obj) }))
vi.mock("../stores", async () => {
    const { writable: w } = await import("svelte/store")
    return { showsCache: w({}), activeShow: w(null), splitLines: w(0) }
})
vi.mock("../components/helpers/array", () => ({ clone: (o: any) => JSON.parse(JSON.stringify(o)) }))

import { showsCache } from "../stores"
import { dividirMusica } from "./somunDividir"
const chamadas = h.chamadas
void writable

const linha = (t: string, chords?: any[]) => ({ align: "", text: [{ value: t, style: "" }], ...(chords ? { chords } : {}) })
function musica() {
    return {
        name: "Teste",
        settings: { activeLayout: "L" },
        layouts: { L: { name: "", notes: "", slides: [{ id: "v", children: { c1: { disabled: true } } }, { id: "r" }] } },
        slides: {
            v: { group: "Verso", color: "#f00", settings: {}, notes: "", children: ["c1"], items: [{ style: "", lines: [linha("a1", [{ id: "x", pos: 0, key: "G" }]), linha("a2"), linha("a3")] }] },
            c1: { group: null, color: null, settings: {}, notes: "", items: [{ style: "", lines: [linha("a4"), linha(""), linha("a5")] }] },
            r: { group: "Refrão", color: "#0f0", settings: {}, notes: "", items: [{ style: "", lines: [linha("b1"), linha("b2")] }] }
        },
        media: {},
        meta: {}
    } as any
}

describe("dividirMusica", () => {
    it("redivide cada parte de N em N, mantendo nome, cor e acordes", () => {
        showsCache.set({ s1: musica() } as any)
        chamadas.length = 0
        expect(dividirMusica("s1", 2)).toBe(true)
        const show = chamadas[0].newData.data[0].show
        const v = show.slides.v
        expect(v.group).toBe("Verso")
        expect(v.items[0].lines.map((l: any) => l.text[0].value)).toEqual(["a1", "a2"])
        expect(v.items[0].lines[0].chords[0].key).toBe("G")
        expect(v.children.length).toBe(2)
        expect(show.slides.c1).toBeUndefined()
        const filhos = v.children.map((id: string) => show.slides[id].items[0].lines.map((l: any) => l.text[0].value))
        expect(filhos).toEqual([["a3", "a4"], ["a5"]])
        expect(show.slides[v.children[0]].group).toBe(null)
        expect(show.layouts.L.slides[0].children).toBeUndefined()
        // o refrão já tinha 2 linhas: fica igual
        expect(show.slides.r.children).toBeUndefined()
    })

    it("não mexe quando já está dividida", () => {
        showsCache.set({ s1: musica() } as any)
        chamadas.length = 0
        dividirMusica("s1", 2)
        const show = chamadas[0].newData.data[0].show
        showsCache.set({ s1: show } as any)
        chamadas.length = 0
        expect(dividirMusica("s1", 2)).toBe(false)
        expect(chamadas.length).toBe(0)
    })
})
