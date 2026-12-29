import fs from "fs"
import path from "path"
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import yazl from "yazl"

const h = vi.hoisted(() => {
    const fs = require("fs")
    return { raiz: fs.mkdtempSync(require("path").join(require("os").tmpdir(), "somun-vs-")) }
})
vi.mock("../utils/files", () => ({
    getDataFolderRoot: () => h.raiz,
    createFolder: (p: string) => {
        require("fs").mkdirSync(p, { recursive: true })
        return p
    }
}))
import { vsApagar, vsCarregar, vsFaxina, vsGravar, vsImportar, vsLer, vsProntas, vsSalvar } from "./vs"

const pasta = path.join(h.raiz, "VS Projeto Live")
const origem = path.join(h.raiz, "origem")
beforeEach(() => {
    fs.rmSync(pasta, { recursive: true, force: true })
    fs.mkdirSync(origem, { recursive: true })
})
afterAll(() => fs.rmSync(h.raiz, { recursive: true, force: true }))

const por = (nome: string, texto = nome) => {
    const p = path.join(origem, nome)
    fs.writeFileSync(p, texto)
    return p
}
async function zip(nome: string, itens: { [nome: string]: string }) {
    const z = new yazl.ZipFile()
    Object.entries(itens).forEach(([n, t]) => z.addBuffer(Buffer.from(t), n))
    z.end()
    const p = path.join(origem, nome)
    await new Promise((ok) => z.outputStream.pipe(fs.createWriteStream(p)).on("close", ok))
    return p
}

describe("VS no disco", () => {
    it("copia os arquivos de som em ordem e ignora o resto", async () => {
        const r = await vsImportar({ vsId: "v1", caminhos: [por("10 Baixo.wav"), por("2 Guia.mp3"), por("letra.txt")] })
        expect(r.ok && r.arquivos.map((a) => path.basename(a.nome))).toEqual(["2 Guia.mp3", "10 Baixo.wav"])
        if (r.ok) expect(fs.readFileSync(r.arquivos[0].arquivo, "utf8")).toBe("2 Guia.mp3")
        expect(fs.existsSync(path.join(origem, "2 Guia.mp3"))).toBe(true)
    })
    it("abre o zip, até com pastas, e não deixa nada sair da pasta do VS", async () => {
        const z = await zip("vs.zip", { "Rio/Click.wav": "c", "Rio/Bateria.wav": "b", "__MACOSX/Rio/._Click.wav": "x", "Rio/capa.jpg": "j" })
        const r = await vsImportar({ vsId: "v2", caminhos: [z] })
        expect(r.ok && r.arquivos.length).toBe(2)
        if (r.ok) r.arquivos.forEach((a) => expect(path.dirname(a.arquivo)).toBe(path.join(pasta, "v2")))
        const ruim = await vsImportar({ vsId: "v3", caminhos: [por("quebrado.zip", "nao sou zip")] })
        expect(ruim).toMatchObject({ ok: false, erro: "zip" })
        const vazio = await vsImportar({ vsId: "v3", caminhos: [await zip("vazio.zip", { "a.txt": "a" })] })
        expect(vazio).toMatchObject({ ok: false, erro: "sem_som" })
    })
    it("grava aos pedaços e lê o mesmo trecho de todas as faixas", async () => {
        fs.mkdirSync(path.join(pasta, "v"), { recursive: true })
        const som = Uint8Array.from({ length: 80 }, (_, i) => i)
        expect(await vsGravar({ vsId: "v", faixaId: "a", inicio: 0, bytes: som.slice(0, 48), fim: false })).toBe(true)
        expect(vsProntas({ vsId: "v", faixas: [{ id: "a", bytes: 80 }] })).toEqual([false])
        await vsGravar({ vsId: "v", faixaId: "a", inicio: 48, bytes: som.slice(48), fim: true })
        await vsGravar({ vsId: "v", faixaId: "b", inicio: 0, bytes: som.slice(0, 40), fim: true })
        expect(
            vsProntas({
                vsId: "v",
                faixas: [
                    { id: "a", bytes: 80 },
                    { id: "b", bytes: 80 }
                ]
            })
        ).toEqual([true, false])
        const faixas = [
            { id: "a", canais: 2 },
            { id: "b", canais: 1 },
            { id: "nao", canais: 1 }
        ]
        const [a, b, c] = await vsLer({ vsId: "v", faixas, quadro: 15, quadros: 5 })
        expect([...a!]).toEqual([...som.slice(60, 80)])
        expect([...b!]).toEqual([...som.slice(30, 40)])
        expect(c).toBe(null)
        expect((await vsLer({ vsId: "v", faixas, quadro: 18, quadros: 10 }))[0]!.length).toBe(8)
    })
    it("apaga só o que foi pedido, dentro da pasta dela", async () => {
        const r = await vsImportar({ vsId: "v", caminhos: [por("a.wav"), por("b.wav")] })
        if (!r.ok) throw new Error()
        await vsApagar({ vsId: "v", faixas: [r.arquivos[0].id] })
        expect(fs.readdirSync(path.join(pasta, "v"))).toEqual([path.basename(r.arquivos[1].arquivo)])
        await vsApagar({ vsId: "../origem" })
        expect(fs.existsSync(origem)).toBe(true)
        await expect(vsApagar({ vsId: "../.." })).rejects.toThrow()
        await vsApagar({ vsId: "v" })
        expect(fs.existsSync(path.join(pasta, "v"))).toBe(false)
    })
    it("a lista de VS volta mesmo se o arquivo estragar", () => {
        expect(vsCarregar()).toEqual({ vs: {} })
        vsSalvar({ vs: { a: 1 } })
        vsSalvar({ vs: { a: 2 } })
        expect(vsCarregar()).toEqual({ vs: { a: 2 } })
        fs.writeFileSync(path.join(pasta, "vs.json"), "{quebr")
        expect(vsCarregar()).toEqual({ vs: { a: 1 } })
    })
    it("a faxina tira só o som aberto parado; o original fica", async () => {
        fs.mkdirSync(path.join(pasta, "v"), { recursive: true })
        ;["a.wav", "a.pcm", "b.pcm", "c.pcm.part"].forEach((n) => fs.writeFileSync(path.join(pasta, "v", n), n))
        const velho = new Date(Date.now() - 60 * 86400000)
        ;["a.wav", "a.pcm"].forEach((n) => fs.utimesSync(path.join(pasta, "v", n), velho, velho))
        vsFaxina()
        expect(fs.readdirSync(path.join(pasta, "v")).sort()).toEqual(["a.wav", "b.pcm"])
    })
})
