// somun tela: VS (playback) — só as regras, sem som, sem disco e sem tela, para poder testar.
//
// Um VS é da MÚSICA, não do arquivo do culto: cada culto do Diretor cria a música de novo, então a ligação é
// pelo id da música e, se não achar, pelo nome (sem acento, sem maiúscula).

export type VsDestino = "igreja" | "fones"

export interface VsFaixa {
    id: string
    som: string // qual som aberto (.pcm) ela toca; duas faixas podem vir do mesmo, uma de cada lado
    lado?: 0 | 1 // só o lado esquerdo (0) ou o direito (1) do arquivo
    nome: string
    arquivo: string // cópia do original, dentro da pasta do VS
    canais: 1 | 2 // do arquivo aberto
    quadros: number // tamanho em amostras (48 kHz)
    destino: VsDestino
    volume: number // 0 a 100
    calada?: boolean
    picos: number[] // desenho do som: maior valor (0 a 100) a cada PICO_SEGUNDOS
}

// "aqui entra este slide". O texto confere se a música ainda é a mesma (o arranjo pode ter mudado).
export interface VsMarca {
    tempo: number
    slide: number
    texto: string
}

export interface Vs {
    id: string
    nome: string
    musicas: string[] // ids das músicas ligadas
    faixas: VsFaixa[]
    marcas: VsMarca[]
    acompanha: boolean // a letra troca sozinha
    tom?: string
    bpm?: number
    origem?: string // id do arquivo no Drive quando veio do Diretor (não baixa de novo o mesmo)
}

export interface VsSlide {
    indice: number
    parte: string // nome do grupo; vazio quando continua a parte anterior
    texto: string
}

export const VS_TAXA = 48000
export const PICO_SEGUNDOS = 0.5
export const VS_MAX_CANAIS = 32
export const VS_EXTENSOES = ["wav", "mp3", "m4a", "aac", "flac", "ogg", "opus", "zip"]

export function semAcento(texto: string): string {
    return (texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim()
}

// ------------------------------------------------------------- nomes das faixas

const DOS_FONES = /(^|[^a-z])(click|clique|clic|metronomo|metronome|metro|guia|guide|cue|cues|count|contagem)([^a-z]|$)/

export function vaiParaOsFones(nome: string): boolean {
    return DOS_FONES.test(semAcento(nome))
}

const NOMES: [RegExp, string][] = [
    [/^(click|clique|clic|metronomo|metronome|metro)( track)?$/, "Click"],
    [/^(guia|guide|cue|cues)( track)?$/, "Guia"],
    [/^(bateria|drums?)$/, "Bateria"],
    [/^(baixo|bass)$/, "Baixo"],
    [/^(vozes|vocals?|bgvs?|backing( vocals?)?)$/, "Vozes"],
    [/^(guitarras?|electric guitar|eg|guitars?)$/, "Guitarra"],
    [/^(violao|acoustic( guitar)?|ag)$/, "Violão"],
    [/^(teclados?|keys|piano)$/, "Teclado"],
    [/^(percussao|perc|percussion)$/, "Percussão"],
    [/^(cordas|strings)$/, "Cordas"]
]

// "03 - CLICK_rio de paz.wav" -> "Click": tira a numeração e o que se repete em todos os arquivos.
export function nomesDasFaixas(arquivos: string[]): string[] {
    const limpos = arquivos.map((a) => {
        const nome = (a.split(/[\\/]/).pop() || a).replace(/\.[^.]+$/, "")
        return nome
            .replace(/[_]+/g, " ")
            .replace(/^\s*\d{1,3}\s*[-.)]?\s+/, "")
            .replace(/\s+/g, " ")
            .trim()
    })

    const comum = (lista: string[], doFim: boolean) => {
        if (lista.length < 2) return 0
        const palavras = lista.map((n) => (doFim ? n.split(" ").reverse() : n.split(" ")))
        let quantas = 0
        while (palavras.every((p) => p.length > quantas + 1 && semAcento(p[quantas]) === semAcento(palavras[0][quantas]))) quantas++
        return quantas
    }
    const inicio = comum(limpos, false)
    const semInicio = limpos.map((n) => n.split(" ").slice(inicio).join(" "))
    const fim = comum(semInicio, true)

    const usados: { [nome: string]: number } = {}
    return semInicio.map((n) => {
        const partes = n.split(" ")
        const curto =
            partes
                .slice(0, partes.length - fim)
                .join(" ")
                .replace(/^[\s\-–.]+|[\s\-–.]+$/g, "") || n
        const conhecido = NOMES.find(([jeito]) => jeito.test(semAcento(curto)))
        const nome = conhecido ? conhecido[1] : curto.charAt(0).toUpperCase() + curto.slice(1)
        usados[nome] = (usados[nome] || 0) + 1
        return usados[nome] > 1 ? `${nome} ${usados[nome]}` : nome
    })
}

// Click e Guia primeiro; o resto na ordem dos arquivos.
export function ordemDasFaixas<T extends { nome: string }>(faixas: T[]): T[] {
    const peso = (f: T) => (f.nome.startsWith("Click") ? 0 : f.nome.startsWith("Guia") ? 1 : vaiParaOsFones(f.nome) ? 2 : 3)
    return faixas
        .map((f, i) => ({ f, i }))
        .sort((a, b) => peso(a.f) - peso(b.f) || a.i - b.i)
        .map((x) => x.f)
}

// "Playback" pronto em que um lado é o Click e o outro a música: vira duas faixas do mesmo arquivo.
export function separarLados(faixas: VsFaixa[], id: string, novoId: string): VsFaixa[] {
    return faixas.flatMap((f) => {
        if (f.id !== id || f.canais !== 2 || f.lado !== undefined) return [f]
        return [
            { ...f, nome: "Lado esquerdo", lado: 0 as const },
            { ...f, id: novoId, nome: "Lado direito", lado: 1 as const }
        ]
    })
}

// ------------------------------------------------------------- de quem é o VS

export function acharVs(todos: { [id: string]: Vs }, showId: string, nome: string): Vs | null {
    const lista = Object.values(todos || {})
    const pelaMusica = lista.find((v) => v.musicas.includes(showId))
    if (pelaMusica) return pelaMusica
    const procurado = soLetras(nome)
    if (!procurado) return null
    const igual = lista.find((v) => soLetras(v.nome) === procurado)
    if (igual) return igual
    // a mesma música num culto novo chega como "Rio de paz 2" (o tela não repete nomes)
    const semNumero = procurado.replace(/ \d{1,2}$/, "")
    return (semNumero !== procurado && lista.find((v) => soLetras(v.nome) === semNumero)) || null
}

// o nome sem pontuação: ao virar arquivo o tela tira ":" "?" "/" do nome da música
function soLetras(nome: string) {
    return semAcento(nome.replace(/[^\p{L}\p{N}]+/gu, " "))
}

// Nome para guardar no VS: se a música é a cópia "Rio de paz 2" de outra que existe, vale o nome sem o número.
export function nomeDaMusica(nome: string, outros: string[]): string {
    const base = nome.replace(/\s+\d{1,2}$/, "")
    return base && base !== nome && outros.some((o) => soLetras(o) === soLetras(base)) ? base : nome
}

// ------------------------------------------------------------- tempo

export function duracaoDoVs(vs: Vs): number {
    return Math.max(0, ...vs.faixas.map((f) => f.quadros)) / VS_TAXA
}

export function relogio(segundos: number): string {
    const s = Math.max(0, Math.floor(segundos + 0.0001))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

// volume 0 a 100 -> ganho. Curva de mesa: 100 = o som original, 50 = bem mais baixo, 0 = nada.
export function ganho(volume: number): number {
    const v = Math.min(100, Math.max(0, Number(volume) || 0)) / 100
    return v * v
}

// ------------------------------------------------------------- marcas (a letra acompanha)

export function porMarca(marcas: VsMarca[], nova: VsMarca): VsMarca[] {
    // o mesmo slide de novo troca o lugar; as marcas ficam na ordem do tempo
    return [...marcas.filter((m) => m.slide !== nova.slide && Math.abs(m.tempo - nova.tempo) > 0.05), nova].sort((a, b) => a.tempo - b.tempo)
}

// o próximo slide a marcar: o que vem depois da última marca antes deste ponto da música
export function proximoSlide(marcas: VsMarca[], slides: VsSlide[], tempo: number): VsSlide | null {
    const antes = marcas.filter((m) => m.tempo < tempo)
    const ultimo = antes.length ? antes[antes.length - 1].slide : -1
    return slides.find((s) => s.indice > ultimo) || null
}

// que marca vale neste ponto da música (-1 = nenhuma ainda)
export function marcaEm(marcas: VsMarca[], tempo: number): number {
    let achou = -1
    for (let i = 0; i < marcas.length && marcas[i].tempo <= tempo + 0.001; i++) achou = i
    return achou
}

// O slide de uma marca na música de agora. Se a letra mudou de lugar, procura o mesmo texto mais perto;
// se não existe mais, null (melhor não trocar do que mostrar a letra errada).
export function slideDaMarca(marca: VsMarca, slides: VsSlide[]): number | null {
    const mesmo = slides.find((s) => s.indice === marca.slide)
    if (mesmo && semAcento(mesmo.texto) === semAcento(marca.texto)) return mesmo.indice
    const iguais = slides.filter((s) => semAcento(s.texto) === semAcento(marca.texto))
    if (!iguais.length || !semAcento(marca.texto)) return null
    return iguais.sort((a, b) => Math.abs(a.indice - marca.slide) - Math.abs(b.indice - marca.slide))[0].indice
}

export interface VsParte {
    nome: string
    tempo: number
    slide: number
}

// As partes que aparecem na linha do som: cada marca que começa um grupo da letra.
export function partesDoVs(marcas: VsMarca[], slides: VsSlide[]): VsParte[] {
    const partes: VsParte[] = []
    marcas.forEach((m) => {
        const slide = slideDaMarca(m, slides)
        const s = slide === null ? null : slides.find((x) => x.indice === slide)
        if (s?.parte) partes.push({ nome: s.parte, tempo: m.tempo, slide: s.indice })
    })
    return partes
}

export function parteEm(partes: VsParte[], tempo: number): number {
    let achou = -1
    for (let i = 0; i < partes.length && partes[i].tempo <= tempo + 0.001; i++) achou = i
    return achou
}

// O desenho do som, só com o que a igreja ouve (o Click deixaria tudo igual).
export function desenhoDoSom(vs: Vs, barras: number): number[] {
    const faixas = vs.faixas.filter((f) => f.destino === "igreja")
    const usar = faixas.length ? faixas : vs.faixas
    const tamanho = Math.max(1, ...usar.map((f) => f.picos.length))
    const soma = Array.from({ length: tamanho }, (_, i) => Math.sqrt(usar.reduce((t, f) => t + (f.picos[i] || 0) ** 2, 0)))
    const saida = Array.from({ length: barras }, (_, b) => {
        const de = Math.floor((b * tamanho) / barras)
        const ate = Math.max(de + 1, Math.floor(((b + 1) * tamanho) / barras))
        return Math.max(0, ...soma.slice(de, ate))
    })
    const maior = Math.max(...saida, 1)
    return saida.map((v) => v / maior)
}

// ------------------------------------------------------------- pular no fim da parte ("pra onde vamos")

// Onde a parte que está neste ponto acaba: onde começa a seguinte, ou o fim da música.
export function fimDaParte(partes: VsParte[], posicao: number, duracao: number): number {
    return partes[parteEm(partes, posicao) + 1]?.tempo ?? duracao
}

// Uma janela do Click em volta de uma marca, em maiores valores de 1 ms (0 a 1).
export const PULO_JANELA = { antes: 1, depois: 1.5 }
const FOLGA = 250 // ms que a mão pode ter errado ao marcar

export function contorno(pcm: Int16Array, canais: number, lado: number, antesDoComeco = 0): Float32Array {
    const passo = VS_TAXA / 1000
    const saida = new Float32Array(Math.round((PULO_JANELA.antes + PULO_JANELA.depois) * 1000))
    for (let q = 0, i = lado; i < pcm.length; q++, i += canais) {
        const ms = Math.floor((q + antesDoComeco) / passo)
        if (ms >= saida.length) break
        const v = Math.abs(pcm[i]) / 32768
        if (v > saida[ms]) saida[ms] = v
    }
    return saida
}

// As marcas são feitas de ouvido e não caem na batida. Aqui o pulo é acertado para o Click seguir reto:
// procura quanto o ponto de chegada precisa andar para as batidas dos dois lados coincidirem, e corta logo
// antes de uma batida. Sem Click, usa o BPM; sem nada, vai de marca a marca.
export function acertarPulo(fim: number, para: number, duracao: number, clicks: { fim: Float32Array; para: Float32Array } | null, bpm = 0): { fim: number; para: number } {
    let anda = 0
    let corta = 0
    const achado = clicks ? baterClicks(clicks.fim, clicks.para) : null
    if (achado !== null) {
        anda = achado / 1000
        corta = antesDaBatida(clicks!.fim) / 1000
    } else if (bpm > 0) {
        const batida = 60 / bpm
        const sobra = fim - para - Math.round((fim - para) / batida) * batida
        if (Math.abs(sobra) <= FOLGA / 1000) anda = sobra
    }
    corta = Math.max(corta, -(para + anda)) // não dá para chegar antes do começo
    corta = Math.min(corta, duracao - fim) // nem sair depois do fim
    if (para + anda + corta < 0) return { fim, para }
    return { fim: fim + corta, para: para + anda + corta }
}

function baterClicks(a: Float32Array, b: Float32Array): number | null {
    let melhor = 0
    let onde = 0
    for (let l = -FOLGA; l <= FOLGA; l++) {
        let ab = 0
        let aa = 0
        let bb = 0
        for (let i = FOLGA; i < a.length - FOLGA; i++) {
            const x = a[i]
            const y = b[i + l]
            ab += x * y
            aa += x * x
            bb += y * y
        }
        const nota = aa && bb ? (ab / Math.sqrt(aa * bb)) * (1 - Math.abs(l) / 5000) : 0
        if (nota > melhor) {
            melhor = nota
            onde = l
        }
    }
    return melhor > 0.6 ? onde : null
}

// quantos ms andar para cortar 10 ms antes da batida mais perto da marca
function antesDaBatida(a: Float32Array): number {
    const marca = PULO_JANELA.antes * 1000
    const forte = 0.3 * a.reduce((m, v) => Math.max(m, v), 0)
    let perto: number | null = null
    let calado = 0
    for (let i = marca - 2 * FOLGA; i <= marca + FOLGA; i++) {
        if (a[i] < forte) calado++
        else {
            if (calado >= 20 && (perto === null || Math.abs(i - marca) < Math.abs(perto - marca))) perto = i
            calado = 0
        }
    }
    return perto === null || Math.abs(perto - marca) > FOLGA ? 0 : perto - marca - 10
}

// "o Refrão", "a Ponte": para o botão do operador
export function comArtigo(parte: string): string {
    const nome = semAcento(parte)
    if (/^(ponte|intro|introducao|estrofe|parte|tag|volta|ministracao|bridge)\b/.test(nome)) return `a ${parte}`
    if (/^(verso|refrao|pre|coro|final|fim|solo|interludio|instrumental|outro)\b/.test(nome)) return `o ${parte}`
    return parte
}
