import { describe, expect, it } from "vitest"
import { acertarPulo, acharVs, comArtigo, contorno, desenhoDoSom, duracaoDoVs, fimDaParte, ganho, marcaEm, nomeDaMusica, nomesDasFaixas, ordemDasFaixas, parteEm, partesDoVs, porMarca, proximoSlide, PULO_JANELA, relogio, separarLados, slideDaMarca, type Vs, type VsSlide, vaiParaOsFones, VS_TAXA } from "./somunVsLogica"

const slides: VsSlide[] = [
    { indice: 0, parte: "Verso", texto: "Primeira linha" },
    { indice: 1, parte: "", texto: "Segunda linha" },
    { indice: 2, parte: "Refrão", texto: "Vem como um rio" },
    { indice: 3, parte: "Verso", texto: "Primeira linha" }
]
const faixa = (nome: string, extra: any = {}) => ({ id: nome, som: nome, nome, arquivo: "", canais: 1 as const, quadros: 48000, destino: "igreja" as const, volume: 80, picos: [], ...extra })
const vs = (extra: Partial<Vs> = {}): Vs => ({ id: "v", nome: "Rio de paz", musicas: ["a"], faixas: [], marcas: [], acompanha: true, ...extra })

describe("VS: nomes das faixas", () => {
    it("tira a numeração, o nome da música e a extensão", () => {
        expect(nomesDasFaixas(["C:\\x\\01 - Rio de Paz - CLICK.wav", "C:\\x\\02 - Rio de Paz - Guide.wav", "C:\\x\\03 - Rio de Paz - Drums.wav", "C:\\x\\04 - Rio de Paz - Pad quente.wav"])).toEqual(["Click", "Guia", "Bateria", "Pad quente"])
        expect(nomesDasFaixas(["Click_72bpm.mp3", "Baixo_72bpm.mp3", "BGV_72bpm.mp3"])).toEqual(["Click", "Baixo", "Vozes"])
    })
    it("nomes iguais ganham número e uma faixa só fica com o nome dela", () => {
        expect(nomesDasFaixas(["a/EG.wav", "b/Guitarra.wav"])).toEqual(["Guitarra", "Guitarra 2"])
        expect(nomesDasFaixas(["/x/Rio de paz playback.mp3"])).toEqual(["Rio de paz playback"])
        expect(nomesDasFaixas(["/x/2.wav", "/x/3.wav"])).toEqual(["2", "3"])
    })
    it("sabe o que é dos fones, sem confundir com outras palavras", () => {
        ;["Click", "CLICK TRACK", "Guia", "guide vocal", "Metrônomo", "Cues", "01_click"].forEach((n) => expect(vaiParaOsFones(n)).toBe(true))
        ;["Guitarra", "Bateria", "Rescue", "Accounts", "Vozes", "Guiar"].forEach((n) => expect(vaiParaOsFones(n)).toBe(false))
    })
    it("põe o Click e a Guia primeiro", () => {
        expect(ordemDasFaixas([{ nome: "Baixo" }, { nome: "Guia" }, { nome: "Bateria" }, { nome: "Click" }]).map((f) => f.nome)).toEqual(["Click", "Guia", "Baixo", "Bateria"])
    })
})

describe("VS: playback com Click de um lado", () => {
    it("vira duas faixas do mesmo arquivo, uma vez só", () => {
        const f = [faixa("Playback", { canais: 2 }), faixa("Baixo")]
        const duas = separarLados(f, "Playback", "novo")
        expect(duas.map((x) => [x.id, x.som, x.lado, x.nome])).toEqual([
            ["Playback", "Playback", 0, "Lado esquerdo"],
            ["novo", "Playback", 1, "Lado direito"],
            ["Baixo", "Baixo", undefined, "Baixo"]
        ])
        expect(separarLados(duas, "novo", "outro")).toEqual(duas)
        expect(separarLados(f, "Baixo", "novo")).toEqual(f)
    })
})

describe("VS: de quem é", () => {
    it("acha pela música e, num culto novo, pelo nome", () => {
        const todos = { v: vs(), w: vs({ id: "w", nome: "Tua graça", musicas: ["b"] }) }
        expect(acharVs(todos, "a", "outro nome")?.id).toBe("v")
        expect(acharVs(todos, "nova", "RIO DE  PAZ")?.id).toBe("v")
        expect(acharVs(todos, "nova", "tua graca")?.id).toBe("w")
        expect(acharVs(todos, "nova", "Outra")).toBe(null)
        expect(acharVs(todos, "nova", "")).toBe(null)
        // o tela não repete nomes: a mesma música chega como "Rio de paz 2" no culto seguinte
        expect(acharVs(todos, "nova", "Rio de paz 2")?.id).toBe("v")
        expect(acharVs(todos, "nova", "Rio de paz ao vivo")).toBe(null)
        const hinos = { h: vs({ id: "h", nome: "Hino 12", musicas: [] }) }
        expect(acharVs(hinos, "nova", "Hino 15")).toBe(null)
        expect(acharVs(hinos, "nova", "Hino 12 2")?.id).toBe("h")
        expect(acharVs({ q: vs({ id: "q", nome: "Quem é? (ao vivo)", musicas: [] }) }, "nova", "Quem é (ao vivo)")?.id).toBe("q")
    })
    it("guarda o nome sem o número da cópia", () => {
        expect(nomeDaMusica("Rio de paz 2", ["Rio de paz", "Rio de paz 2"])).toBe("Rio de paz")
        expect(nomeDaMusica("Hino 12", ["Hino 12", "Hino 15"])).toBe("Hino 12")
    })
})

describe("VS: marcas da letra", () => {
    it("marca slide por slide, na ordem", () => {
        let m = porMarca([], { tempo: 10, slide: 0, texto: "Primeira linha" })
        expect(proximoSlide(m, slides, 12)?.indice).toBe(1)
        m = porMarca(m, { tempo: 20, slide: 2, texto: "Vem como um rio" })
        m = porMarca(m, { tempo: 15, slide: 1, texto: "Segunda linha" })
        expect(m.map((x) => x.slide)).toEqual([0, 1, 2])
        m = porMarca(m, { tempo: 21, slide: 2, texto: "Vem como um rio" })
        expect(m.length).toBe(3)
        expect([5, 10, 14.9, 15, 99].map((t) => marcaEm(m, t))).toEqual([-1, 0, 0, 1, 2])
        expect(proximoSlide(m, slides, 5)?.indice).toBe(0)
    })
    it("se a letra mudou de lugar procura o mesmo texto; se sumiu, não troca", () => {
        expect(slideDaMarca({ tempo: 0, slide: 2, texto: "Vem como um rio" }, slides)).toBe(2)
        expect(slideDaMarca({ tempo: 0, slide: 0, texto: "vem como um RIO" }, slides)).toBe(2)
        expect(slideDaMarca({ tempo: 0, slide: 2, texto: "Primeira linha" }, slides.slice(0, 3))).toBe(0)
        expect(slideDaMarca({ tempo: 0, slide: 2, texto: "Não existe" }, slides)).toBe(null)
        expect(slideDaMarca({ tempo: 0, slide: 9, texto: "" }, slides)).toBe(null)
    })
    it("as partes são só o começo de cada grupo", () => {
        const m = [0, 1, 2, 3].map((i) => ({ tempo: i * 10, slide: i, texto: slides[i].texto }))
        const p = partesDoVs(m, slides)
        expect(p.map((x) => [x.nome, x.tempo])).toEqual([
            ["Verso", 0],
            ["Refrão", 20],
            ["Verso", 30]
        ])
        expect(parteEm(p, 25)).toBe(1)
    })
})

describe("VS: números", () => {
    it("tempo, volume e duração", () => {
        expect([0, 9.99, 102, 298].map(relogio)).toEqual(["0:00", "0:09", "1:42", "4:58"])
        expect([ganho(0), ganho(100), ganho(150), ganho(-3)]).toEqual([0, 1, 1, 0])
        expect(duracaoDoVs(vs({ faixas: [faixa("a"), faixa("b", { quadros: 96000 })] }))).toBe(2)
        expect(duracaoDoVs(vs())).toBe(0)
    })
    it("o desenho do som não conta o Click", () => {
        const v = vs({ faixas: [faixa("Click", { destino: "fones", picos: [100, 100, 100, 100] }), faixa("Baixo", { picos: [0, 50, 100, 0] })] })
        expect(desenhoDoSom(v, 4)).toEqual([0, 0.5, 1, 0])
        expect(desenhoDoSom(v, 2)).toEqual([0.5, 1])
        expect(desenhoDoSom(vs(), 3)).toEqual([0, 0, 0])
    })
})

// Click de mentira: um toque curto a cada batida, com o primeiro de cada 4 mais forte
function click(segundos: number, bpm: number, primeira = 0): Int16Array {
    const pcm = new Int16Array(segundos * VS_TAXA)
    const batida = (60 / bpm) * VS_TAXA
    for (let n = 0; primeira * VS_TAXA + n * batida < pcm.length; n++) {
        const em = Math.round(primeira * VS_TAXA + n * batida)
        for (let i = 0; i < 1200 && em + i < pcm.length; i++) pcm[em + i] = Math.round(Math.sin(i * 0.2) * Math.exp(-i / 300) * (n % 4 ? 14000 : 28000))
    }
    return pcm
}
function volta(pcm: Int16Array, segundo: number) {
    const de = Math.round((segundo - PULO_JANELA.antes) * VS_TAXA)
    const ate = de + Math.round((PULO_JANELA.antes + PULO_JANELA.depois) * VS_TAXA)
    return contorno(pcm.subarray(Math.max(0, de), ate), 1, 0, Math.max(0, -de))
}

describe("VS: pular no fim da parte", () => {
    const partes = [
        { nome: "Verso", tempo: 5, slide: 0 },
        { nome: "Refrão", tempo: 20, slide: 2 }
    ]
    it("a parte acaba onde começa a seguinte; a última, no fim da música", () => {
        expect([1, 5, 19.9, 20, 39].map((t) => fimDaParte(partes, t, 40))).toEqual([5, 20, 20, 40, 40])
        expect(fimDaParte([], 3, 40)).toBe(40)
    })
    it("com o Click, a batida segue reta mesmo com as marcas fora do lugar", () => {
        for (const bpm of [66, 72.3, 120, 148]) {
            const compasso = 240 / bpm
            const pcm = click(60, bpm, 0.37)
            const inicioA = 0.37 + 4 * compasso
            const inicioB = 0.37 + 12 * compasso
            for (const [erroA, erroB] of [
                [0.12, -0.1],
                [-0.15, 0.06],
                [0, 0]
            ]) {
                const fim = inicioB + erroB
                const para = inicioA + erroA
                const p = acertarPulo(fim, para, 60, { fim: volta(pcm, fim), para: volta(pcm, para) }, 0)
                expect(Math.abs(p.fim - p.para - 8 * compasso)).toBeLessThan(0.0015)
                // corta logo antes de uma batida, nunca em cima dela
                const batida = 60 / bpm
                const fase = (((p.fim - 0.37) % batida) + batida) % batida
                expect(batida - fase).toBeGreaterThan(0.005)
                expect(batida - fase).toBeLessThan(0.015)
            }
        }
    })
    it("do fim da música para o começo não sai da música", () => {
        const pcm = click(16, 120)
        const p = acertarPulo(16, 0, 16, { fim: volta(pcm, 16), para: volta(pcm, 0) }, 120)
        expect(p.para).toBeGreaterThanOrEqual(0)
        expect(p.fim).toBeLessThanOrEqual(16)
        expect(Math.abs(p.fim - p.para - 16)).toBeLessThan(0.002)
    })
    it("sem Click usa o BPM; sem nada, vai de marca a marca", () => {
        const p = acertarPulo(20.1, 5, 40, null, 120)
        expect(p.fim).toBe(20.1)
        expect(p.para).toBeCloseTo(5.1, 6)
        expect(acertarPulo(20.1, 5, 40, null)).toEqual({ fim: 20.1, para: 5 })
        const mudo = new Float32Array(2500)
        expect(acertarPulo(20.1, 5, 40, { fim: mudo, para: mudo })).toEqual({ fim: 20.1, para: 5 })
        // batida longe demais das marcas: o BPM deve estar errado
        expect(acertarPulo(20.4, 5, 40, null, 60)).toEqual({ fim: 20.4, para: 5 })
    })
    it("o botão do operador fala português", () => {
        expect(["Refrão", "Ponte", "Pré-refrão", "Intro", "Vamp"].map(comArtigo)).toEqual(["o Refrão", "a Ponte", "o Pré-refrão", "a Intro", "Vamp"])
    })
})
