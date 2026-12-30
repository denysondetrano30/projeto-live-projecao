// somun tela: VS (playback) — junta as peças: a lista guardada no disco, as faixas, o tocador e a letra.
//
//   somunVsLogica.ts          regras (testadas)
//   audio/somunVsMotor.ts     o som
//   electron/projetoLive/vs.ts o disco
//
// Regras decididas com ela (29/12):
//  - passar de música não começa o VS sozinho; quando acaba, para e fica na mesma música;
//  - tocar outra música com um VS tocando: o que tocava some em 2 s;
//  - o Click e a Guia só saem nos fones; mandar para a igreja pede confirmação (na tela);
//  - "Sair do ar", "Limpar" e trocar de slide não param a música: só Parar (ou outra música) para.

import { get, writable } from "svelte/store"
import { uid } from "uid"
import { Main } from "../../types/IPC/Main"
import { VsMotor } from "../audio/somunVsMotor"
import { ladoDaIgreja } from "../audio/somunVsSaida"
import { selectSlideByIndex } from "../components/actions/apiHelper"
import { getSlideText } from "../components/edit/scripts/textStyle"
import { encodeFilePath } from "../components/helpers/media"
import { loadShows } from "../components/helpers/setShow"
import { _show } from "../components/helpers/shows"
import { requestMain, sendMain } from "../IPC/main"
import { activeShow, audioRouting, outLocked, outputs, shows, showsCache } from "../stores"
import { idDoTelao } from "./projetoLivePadroes"
import { foraDoAr } from "./somunCamadas"
import { acertarPulo, acharVs, comArtigo, contorno, duracaoDoVs, fimDaParte, marcaEm, nomeDaMusica, nomesDasFaixas, ordemDasFaixas, parteEm, partesDoVs, PICO_SEGUNDOS, PULO_JANELA, porMarca, slideDaMarca, vaiParaOsFones, VS_TAXA, type Vs, type VsDestino, type VsFaixa, type VsSlide } from "./somunVsLogica"

export interface VsEstado {
    vs: { [id: string]: Vs }
    saida: { dividida: boolean; trocarLados: boolean }
}

export const vsEstado = writable<VsEstado>({ vs: {}, saida: { dividida: false, trocarLados: false } })
export const vsCarregado = writable(false)

// o que está tocando agora (null = nada)
export interface VsTocando {
    vsId: string
    showId: string
    nome: string
    posicao: number
    duracao: number
}
export const vsTocando = writable<VsTocando | null>(null)

// abrindo as faixas de um VS (a primeira vez demora alguns segundos)
export const vsAbrindo = writable<{ vsId: string; feitas: number; total: number } | null>(null)
export const vsAviso = writable("")

const motor = new VsMotor()

// ------------------------------------------------------------- guardar

let carregando: Promise<void> | null = null
export function vsCarregar(): Promise<void> {
    if (!carregando) carregando = carregar()
    return carregando
}
async function carregar() {
    const dados = await requestMain(Main.SOMUN_VS_CARREGAR)
    if (dados?.vs) vsEstado.set({ vs: dados.vs, saida: { dividida: !!dados.saida?.dividida, trocarLados: !!dados.saida?.trocarLados } })
    vsCarregado.set(true)
    audioRouting.subscribe(aplicarSaida)
    vsEstado.subscribe(aplicarSaida)
    outputs.subscribe(vigiarTelao)
}

let salvarDepois: ReturnType<typeof setTimeout> | null = null
function salvar() {
    if (!get(vsCarregado)) return // nunca grava por cima antes de ler
    if (salvarDepois) clearTimeout(salvarDepois)
    salvarDepois = setTimeout(() => {
        salvarDepois = null
        sendMain(Main.SOMUN_VS_SALVAR, { estado: get(vsEstado) })
    }, 300)
}

export function mudarVs(id: string, mudar: (vs: Vs) => void) {
    vsEstado.update((a) => {
        if (a.vs[id]) mudar(a.vs[id])
        return a
    })
    salvar()
}

export function vsDaMusica(showId: string, estado: VsEstado = get(vsEstado)): Vs | null {
    if (!showId) return null
    return acharVs(estado.vs, showId, get(shows)[showId]?.name || get(showsCache)[showId]?.name || "")
}

// ------------------------------------------------------------- por onde sai

function aparelhoDoSom(): string {
    const para = (get(audioRouting)?.connections || []).find((c) => c.from === "main" && c.to.startsWith("speaker_sub_"))?.to || ""
    return para.replace("speaker_sub_", "")
}

function aplicarSaida() {
    const { dividida, trocarLados } = get(vsEstado).saida
    motor.ajustarSaida({ dividida, trocarLados, aparelho: aparelhoDoSom() })
    const lado = dividida ? (trocarLados ? 1 : 0) : null
    if (get(ladoDaIgreja) !== lado) ladoDaIgreja.set(lado)
}

export function mudarSaida(mudar: Partial<VsEstado["saida"]>) {
    vsEstado.update((a) => ({ ...a, saida: { ...a.saida, ...mudar } }))
    salvar()
}

// ------------------------------------------------------------- pôr as faixas

const ERROS = {
    sem_som: "Não achei nenhum arquivo de som aí. Vale wav, mp3, m4a, flac, ogg ou um .zip com eles.",
    zip: "Não consegui abrir o .zip. Tente abrir no Windows e pôr as faixas de dentro dele.",
    disco: "Sem espaço ou sem permissão na pasta do programa."
}

// Põe (ou troca) o VS de uma música. As marcas da letra continuam se o novo tiver o mesmo tamanho.
export async function porVs(showId: string, caminhos: string[]): Promise<boolean> {
    if (!caminhos.length || get(vsAbrindo)) return false
    await vsCarregar()
    vsAviso.set("")
    const antigo = vsDaMusica(showId)
    if (antigo && get(vsTocando)?.vsId === antigo.id) {
        vsAviso.set("Pare o VS antes de trocar.")
        return false
    }

    const nomeAtual = get(shows)[showId]?.name || get(showsCache)[showId]?.name || "Música"
    const outros = Object.entries(get(shows))
        .filter(([id]) => id !== showId)
        .map(([, s]) => s?.name || "")
    const vsId = antigo?.id || uid(12)
    vsAbrindo.set({ vsId, feitas: 0, total: 0 })
    try {
        const r = await requestMain(Main.SOMUN_VS_IMPORTAR, { vsId, caminhos }, undefined, 30 * 60 * 1000)
        if (!r?.ok) {
            vsAviso.set(r ? ERROS[r.erro] : ERROS.disco)
            return false
        }

        const nomes = nomesDasFaixas(r.arquivos.map((a) => a.nome))
        const faixas: VsFaixa[] = []
        const ruins: string[] = []
        vsAbrindo.set({ vsId, feitas: 0, total: r.arquivos.length })
        for (let i = 0; i < r.arquivos.length; i++) {
            const a = r.arquivos[i]
            const aberta = await abrirSom(vsId, a.id, a.arquivo)
            if (aberta) faixas.push({ id: a.id, som: a.id, nome: nomes[i], arquivo: a.arquivo, destino: vaiParaOsFones(a.nome.split(/[\\/]/).pop() || "") && r.arquivos.length > 1 ? "fones" : "igreja", volume: 80, ...aberta })
            else ruins.push(nomes[i])
            vsAbrindo.set({ vsId, feitas: i + 1, total: r.arquivos.length })
        }
        if (ruins.length) sendMain(Main.SOMUN_VS_APAGAR, { vsId, faixas: r.arquivos.filter((a) => !faixas.some((f) => f.som === a.id)).map((a) => a.id) })
        if (!faixas.length) {
            vsAviso.set("Não consegui abrir o som. O arquivo pode estar quebrado ou protegido.")
            return false
        }
        if (ruins.length) vsAviso.set(`Não consegui abrir: ${ruins.join(", ")}. As outras faixas entraram.`)

        const novo: Vs = { id: vsId, nome: antigo?.nome || nomeDaMusica(nomeAtual, outros), musicas: [...new Set([...(antigo?.musicas || []), showId])], faixas: ordemDasFaixas(faixas), marcas: [], acompanha: true, tom: antigo?.tom, bpm: antigo?.bpm, origem: antigo?.origem }
        if (antigo && Math.abs(duracaoDoVs(antigo) - duracaoDoVs(novo)) < 1.5) {
            novo.marcas = antigo.marcas
            novo.acompanha = antigo.acompanha
        }
        vsEstado.update((a) => ({ ...a, vs: { ...a.vs, [vsId]: novo } }))
        salvar()
        if (antigo) sendMain(Main.SOMUN_VS_APAGAR, { vsId, faixas: [...new Set(antigo.faixas.map((f) => f.som))] })
        return true
    } finally {
        vsAbrindo.set(null)
    }
}

// O que veio do Diretor numa versão aberta: troca o VS só se o link mudou (ou a música ainda não tem),
// e guarda tom e BPM. Com o VS daquela música tocando, deixa como está.
export async function vsDoDiretor(showId: string, d: { tom?: string; bpm?: number; arquivo?: string; origem?: string }) {
    await vsCarregar()
    let vs = vsDaMusica(showId)
    if (d.arquivo && d.origem && vs?.origem !== d.origem && !(vs && get(vsTocando)?.vsId === vs.id)) {
        for (let i = 0; i < 600 && get(vsAbrindo); i++) await new Promise((r) => setTimeout(r, 500))
        if (await porVs(showId, [d.arquivo])) {
            vs = vsDaMusica(showId)
            if (vs) mudarVs(vs.id, (v) => (v.origem = d.origem))
        }
    }
    if (!vs) return
    const tom = (d.tom || "").trim()
    const bpm = Math.round(Number(d.bpm) || 0)
    if ((tom && tom !== vs.tom) || (bpm > 0 && bpm !== vs.bpm))
        mudarVs(vs.id, (v) => {
            if (tom) v.tom = tom
            if (bpm > 0) v.bpm = bpm
        })
}

const PARTE_BYTES = 4 * 1024 * 1024

// Abre um arquivo de som e guarda em 48 kHz, 16 bits. Uma faixa de cada vez, para não encher a memória.
async function abrirSom(vsId: string, somId: string, arquivo: string): Promise<{ canais: 1 | 2; quadros: number; picos: number[] } | null> {
    let som: AudioBuffer
    try {
        const resposta = await fetch(encodeFilePath(arquivo))
        som = await new OfflineAudioContext(2, 1, VS_TAXA).decodeAudioData(await resposta.arrayBuffer())
    } catch (err) {
        console.warn("somun VS: não abriu", arquivo, err)
        return null
    }
    const quadros = som.length
    if (!quadros) return null
    const e = som.getChannelData(0)
    const d = som.numberOfChannels > 1 ? som.getChannelData(1) : e
    let canais: 1 | 2 = 1
    if (d !== e) {
        for (let i = 0; i < quadros; i++) {
            if (Math.abs(e[i] - d[i]) > 0.0005) {
                canais = 2
                break
            }
        }
    }

    const passo = PICO_SEGUNDOS * VS_TAXA
    const picos: number[] = []
    const porParte = Math.floor(PARTE_BYTES / (canais * 2))
    for (let q = 0; q < quadros; q += porParte) {
        const n = Math.min(porParte, quadros - q)
        const pcm = new Int16Array(n * canais)
        for (let i = 0; i < n; i++) {
            const a = e[q + i]
            const b = d[q + i]
            const p = Math.floor((q + i) / passo)
            const forte = Math.max(Math.abs(a), Math.abs(b))
            if (!(picos[p] >= forte)) picos[p] = forte
            pcm[i * canais] = Math.max(-32768, Math.min(32767, Math.round(a * 32768)))
            if (canais === 2) pcm[i * 2 + 1] = Math.max(-32768, Math.min(32767, Math.round(b * 32768)))
        }
        const ok = await requestMain(Main.SOMUN_VS_GRAVAR, { vsId, faixaId: somId, inicio: q * canais * 2, bytes: new Uint8Array(pcm.buffer), fim: q + n >= quadros }, undefined, 120000)
        if (!ok) return null
    }
    return { canais, quadros, picos: picos.map((p) => Math.round(Math.min(1, p) * 100)) }
}

// O som aberto pode ter saído na faxina (45 dias sem uso): abre de novo a partir do original.
const abrindoAgora = new Map<string, Promise<boolean>>()
export function deixarPronto(vs: Vs): Promise<boolean> {
    const ja = abrindoAgora.get(vs.id)
    if (ja) return ja
    const p = conferir(vs).finally(() => abrindoAgora.delete(vs.id))
    abrindoAgora.set(vs.id, p)
    return p
}
async function conferir(vs: Vs): Promise<boolean> {
    const sons = [...new Map(vs.faixas.map((f) => [f.som, f])).values()]
    const prontas = (await requestMain(Main.SOMUN_VS_PRONTAS, { vsId: vs.id, faixas: sons.map((f) => ({ id: f.som, bytes: f.quadros * f.canais * 2 })) })) || []
    const faltam = sons.filter((_, i) => !prontas[i])
    if (!faltam.length) return true
    let ok = true
    for (let i = 0; i < faltam.length; i++) {
        vsAbrindo.set({ vsId: vs.id, feitas: i, total: faltam.length })
        const aberta = await abrirSom(vs.id, faltam[i].som, faltam[i].arquivo)
        if (!aberta) ok = false
    }
    vsAbrindo.set(null)
    if (!ok) vsAviso.set(`Faltam arquivos no VS de "${vs.nome}". Ponha o VS de novo.`)
    return ok
}

export function tirarVs(vsId: string) {
    if (get(vsTocando)?.vsId === vsId) pararVs()
    vsEstado.update((a) => {
        delete a.vs[vsId]
        return a
    })
    salvar()
    // o som some em meio segundo; só depois apaga os arquivos
    setTimeout(() => sendMain(Main.SOMUN_VS_APAGAR, { vsId }), 1500)
}

export function mudarFaixa(vsId: string, faixaId: string, mudar: Partial<Pick<VsFaixa, "nome" | "volume" | "calada" | "destino">>) {
    mudarVs(vsId, (vs) => {
        vs.faixas = vs.faixas.map((f) => (f.id === faixaId ? { ...f, ...mudar } : f))
        const f = vs.faixas.find((x) => x.id === faixaId)
        if (f && get(vsTocando)?.vsId === vsId) motor.ajustarFaixa(f)
    })
}

// ------------------------------------------------------------- a letra

const leitorDeTexto = new DOMParser()
function textoPuro(html: string) {
    return (leitorDeTexto.parseFromString(html.replace(/<br\s*\/?>/gi, " "), "text/html").documentElement.textContent || "").replace(/\s+/g, " ").trim()
}

// Os slides da música, na ordem do arranjo aberto.
export function slidesDaMusica(showId: string): VsSlide[] {
    const ref = _show(showId).layouts("active").ref()[0] || []
    const slides = get(showsCache)[showId]?.slides || {}
    const total: { [nome: string]: string[] } = {}
    ref.forEach((r: any) => {
        const grupo = r.type === "parent" ? slides[r.id]?.group : ""
        if (grupo && grupo !== ".") total[grupo] = [...new Set([...(total[grupo] || []), r.id as string])]
    })
    return ref
        .map((r: any, indice: number) => {
            const slide = slides[r.id]
            const grupo = r.type === "parent" && slide?.group && slide.group !== "." ? slide.group : ""
            const parte = grupo && total[grupo].length > 1 ? `${grupo} ${total[grupo].indexOf(r.id) + 1}` : grupo
            return { indice, parte, texto: slide ? textoPuro(getSlideText(slide)) : "", fora: !!r.data?.disabled }
        })
        .filter((s: any) => !s.fora)
        .map(({ indice, parte, texto }: any) => ({ indice, parte, texto }))
}

export function musicaNoAr(): string {
    return get(outputs)[idDoTelao()]?.out?.slide?.id || ""
}

let noArAoComecar = "" // o que já estava no telão quando o VS começou: pode sair
let ultimaMarca = -1

function acompanhar(vs: Vs, showId: string, posicao: number) {
    const marca = marcaEm(vs.marcas, posicao)
    if (marca === ultimaMarca) return
    ultimaMarca = marca
    if (marca < 0 || !vs.acompanha) return
    porNoTelao(vs, showId, marca)
}

function porNoTelao(vs: Vs, showId: string, marca: number) {
    if (get(outLocked) || get(foraDoAr)) return
    // o operador pôs outra coisa no telão (Bíblia, aviso): quem manda é ele
    const noAr = musicaNoAr()
    if (noAr && noAr !== showId && noAr !== noArAoComecar) return
    const slide = slideDaMarca(vs.marcas[marca], slidesDaMusica(showId))
    if (slide === null) return
    noArAoComecar = showId
    selectSlideByIndex({ showId, index: slide } as any)
}

// ------------------------------------------------------------- tocar

let relogio: ReturnType<typeof setInterval> | null = null
function ligarRelogio() {
    if (relogio) return
    relogio = setInterval(() => {
        const agora = get(vsTocando)
        if (!agora) return
        const posicao = motor.posicao()
        const vs = get(vsEstado).vs[agora.vsId]
        if (vs) acompanhar(vs, agora.showId, posicao)
        vsTocando.set({ ...agora, posicao })
    }, 60)
}
function desligar() {
    if (relogio) clearInterval(relogio)
    relogio = null
    ultimaMarca = -1
    vsTocando.set(null)
    if (get(vamosPara)?.tempo !== undefined) vamosPara.set(null)
}
motor.aoAcabar = desligar

const leitor = (vsId: string) => async (sons: { id: string; canais: number }[], quadro: number, quadros: number) => await requestMain(Main.SOMUN_VS_LER, { vsId, faixas: sons, quadro, quadros })

let pedido = 0
export async function tocarVs(showId: string, de = 0): Promise<boolean> {
    const meu = ++pedido
    await vsCarregar()
    await loadShows([showId])
    const vs = vsDaMusica(showId)
    if (!vs?.faixas.length) return false
    vsAviso.set("")
    if (!(await deixarPronto(vs)) || meu !== pedido) return false

    const ok = await motor.tocar(vs.faixas, leitor(vs.id), de)
    if (!ok) {
        if (meu === pedido) vsAviso.set("Não consegui tocar o VS.")
        return false
    }
    if (get(vamosPara)?.tempo !== undefined) vamosPara.set(null)
    noArAoComecar = musicaNoAr()
    ultimaMarca = -1
    vsTocando.set({ vsId: vs.id, showId, nome: vs.nome, posicao: de, duracao: duracaoDoVs(vs) })
    ligarRelogio()
    return true
}

export function pararVs() {
    pedido++
    motor.parar()
    desligar()
}

// Vai para um ponto da música: a letra vai junto. Parado, começa a tocar dali.
export async function irParaNoVs(showId: string, segundos: number) {
    const agora = get(vsTocando)
    const vs = vsDaMusica(showId)
    if (!vs) return
    if (agora?.vsId !== vs.id) {
        await tocarVs(showId, segundos)
        return
    }
    if (await motor.irPara(segundos)) {
        if (get(vamosPara)?.tempo !== undefined) vamosPara.set(null)
        ultimaMarca = -1
        noArAoComecar = agora.showId
    }
}

// ------------------------------------------------------------- "pra onde vamos"

// A banda avisa, pelo Timbres, para onde vai. Com o VS tocando ("tempo"), a música vai sozinha para lá quando a
// parte de agora acabar. Sem VS é só um recado para o operador.
export interface VamosPara {
    id: string
    slide: number
    tempo?: number
    mostrado?: boolean // o operador já pôs a parte no telão, mas a música ainda vai pular
    pulou?: boolean // a música já foi, mas a letra não acompanha: falta o operador mostrar
}
export const vamosPara = writable<VamosPara | null>(null)

let recado = 0
export async function marcarVamosPara(d: { id?: string; slide?: number; tempo?: number }) {
    const meu = ++recado
    motor.cancelarPulo()
    vamosPara.set(null)
    const id = d?.id || ""
    const slide = Number(d?.slide)
    if (!id || typeof d.slide !== "number" || !get(shows)[id]) return
    await vsCarregar()
    await loadShows([id])
    if (meu !== recado || !slidesDaMusica(id).some((s) => s.indice === slide)) return
    if (typeof d.tempo !== "number") return vamosPara.set({ id, slide })

    const vs = vsDaMusica(id)
    const agora = get(vsTocando)
    if (!vs || agora?.vsId !== vs.id) return // parou enquanto o pedido vinha
    const duracao = duracaoDoVs(vs)
    const para = Math.min(Math.max(0, d.tempo), duracao)
    const fim = fimDaParte(partesDoVs(vs.marcas, slidesDaMusica(agora.showId)), motor.posicao(), duracao)
    vamosPara.set({ id, slide, tempo: d.tempo })

    const certo = acertarPulo(fim, para, duracao, await clicksEmVolta(vs, fim, para), vs.bpm)
    if (meu !== recado) return
    const ok = await motor.pularEm(certo.fim, certo.para, { fim, para }, () => {
        ultimaMarca = -1
        noArAoComecar = agora.showId
        vamosPara.update((v) => (v && !v.mostrado && !vs.acompanha ? { ...v, pulou: true } : null))
    })
    if (!ok && meu === recado) vamosPara.set(null)
}

// O Click nos dois lugares do pulo, para acertar a batida. null = este VS não tem Click.
async function clicksEmVolta(vs: Vs, fim: number, para: number) {
    const click = vs.faixas.find((f) => f.nome.startsWith("Click"))
    if (!click) return null
    const ler = leitor(vs.id)
    const perto = async (segundo: number) => {
        const de = Math.round((segundo - PULO_JANELA.antes) * VS_TAXA)
        const quadro = Math.max(0, de)
        const quadros = Math.min(click.quadros, de + Math.round((PULO_JANELA.antes + PULO_JANELA.depois) * VS_TAXA)) - quadro
        const bytes = quadros > 0 ? (await ler([{ id: click.som, canais: click.canais }], quadro, quadros))?.[0] : null
        if (!bytes?.byteLength) return null
        return contorno(new Int16Array(bytes.slice(0, bytes.byteLength & ~1).buffer), click.canais, click.lado || 0, quadro - de)
    }
    const [a, b] = await Promise.all([perto(fim), perto(para)]).catch(() => [null, null])
    return a && b ? { fim: a, para: b } : null
}

// O que o operador lê (no Tela e no Deck).
export function recadoDaBanda(v: VamosPara | null = get(vamosPara)) {
    if (!v || v.mostrado || !get(showsCache)[v.id]) return null
    const slides = slidesDaMusica(v.id)
    const parte = slides.find((s) => s.indice === v.slide)?.parte || "outro ponto"
    const vs = get(vsTocando) ? vsDaMusica(v.id) : null
    const agora = get(vsTocando)
    const toca = v.tempo !== undefined && !v.pulou && !!vs && vs.id === agora?.vsId
    // já passou por ela? com o VS vale a música; sem VS, o slide que está no telão
    const partes = toca ? partesDoVs(vs.marcas, slides) : []
    const ate = toca ? (partes[parteEm(partes, agora.posicao)]?.slide ?? -1) : noTelao()?.id === v.id ? noTelao()!.slide : -1
    const deNovo = slides.some((s) => s.parte === parte && s.indice <= ate)
    return {
        musica: get(shows)[v.id]?.name || "",
        id: v.id,
        slide: v.slide,
        nome: deNovo ? `${parte} de novo` : parte,
        // a letra vai sozinha: nada para o operador fazer
        botao: toca && vs.acompanha ? "" : `Mostrar ${comArtigo(parte)}`,
        falta: toca ? Math.max(0, fimDaParte(partes, agora.posicao, agora.duracao) - agora.posicao) : -1
    }
}

export function mostrarDaBanda() {
    const v = get(vamosPara)
    if (!v || get(outLocked)) return
    selectSlideByIndex({ showId: v.id, index: v.slide } as any)
    jaMostrou(v)
}
const jaMostrou = (v: VamosPara) => vamosPara.set(v.tempo !== undefined && !v.pulou ? { ...v, mostrado: true } : null)

export function noTelao(): { id: string; slide: number } | null {
    const slide: any = get(foraDoAr) ? null : get(outputs)[idDoTelao()]?.out?.slide
    return slide?.id && get(shows)[slide.id] && typeof slide.index === "number" ? { id: slide.id, slide: slide.index } : null
}

// o operador já foi para a parte, ou para outra música: o recado sai sozinho
let telaoAntes = ""
function vigiarTelao() {
    const t = noTelao()
    const agora = t ? `${t.id} ${t.slide}` : ""
    if (agora === telaoAntes) return
    telaoAntes = agora
    const v = get(vamosPara)
    if (!t || !v || v.mostrado) return
    if (t.id === v.id && t.slide === v.slide) jaMostrou(v)
    else if (t.id !== v.id && (v.tempo === undefined || v.pulou)) vamosPara.set(null)
}

// Marca onde o próximo slide entra. A mão chega sempre um pouquinho depois do ouvido.
const REFLEXO = 0.2
export function marcarAqui(vsId: string, slide: VsSlide) {
    const agora = get(vsTocando)
    if (agora?.vsId !== vsId) return
    const tempo = Math.max(0, motor.posicao() - REFLEXO)
    mudarVs(vsId, (vs) => (vs.marcas = porMarca(vs.marcas, { tempo, slide: slide.indice, texto: slide.texto })))
}

// ------------------------------------------------------------- comandos de fora (Deck do celular, Timbres)

function musicaDoComando(id?: string): string {
    if (id) return id
    const noAr = musicaNoAr()
    if (noAr && vsDaMusica(noAr)) return noAr
    return get(activeShow)?.id || ""
}

export async function estadoDoVs(id?: string) {
    await vsCarregar()
    const agora = get(vsTocando)
    const showId = id || agora?.showId || musicaDoComando()
    const vs = vsDaMusica(showId)
    if (!vs) return { tem: false, tocando: false }
    await loadShows([showId])
    const partes = partesDoVs(vs.marcas, slidesDaMusica(showId))
    const tocando = agora?.vsId === vs.id
    const posicao = tocando ? agora.posicao : 0
    return {
        tem: true,
        tocando,
        showId,
        nome: vs.nome,
        tom: vs.tom || "",
        bpm: vs.bpm || 0,
        posicao,
        duracao: duracaoDoVs(vs),
        partes,
        parte: tocando ? parteEm(partes, posicao) : -1,
        dividida: get(vsEstado).saida.dividida,
        faixas: vs.faixas.map((f) => ({ id: f.id, nome: f.nome, volume: f.volume, calada: !!f.calada, destino: f.destino, confirmar: vaiParaOsFones(f.nome) }))
    }
}

export const comandosDoVs = {
    somun_vs_estado: (d: { id?: string }) => estadoDoVs(d.id),
    somun_vs_tocar: (d: { id?: string }) => tocarVs(musicaDoComando(d.id)),
    // das músicas pedidas, quais têm VS (a lista do Deck marca "VS")
    somun_vs_quais: async (d: { ids?: string[] }) => {
        await vsCarregar()
        return (Array.isArray(d?.ids) ? d.ids : []).filter((id) => typeof id === "string" && !!vsDaMusica(id))
    },
    somun_vs_parar: () => pararVs(),
    somun_vs_ir_para: (d: { id?: string; tempo: number }) => irParaNoVs(d.id || get(vsTocando)?.showId || musicaDoComando(), Number(d.tempo) || 0),
    somun_vamos_para: (d: { id?: string; slide?: number; tempo?: number }) => marcarVamosPara(d),
    somun_recado: () => recadoDaBanda() || {},
    somun_recado_mostrar: () => mostrarDaBanda(),
    somun_vs_faixa: (d: { id?: string; faixa: string; volume?: number; calada?: boolean; destino?: VsDestino }) => {
        const vs = vsDaMusica(d.id || get(vsTocando)?.showId || musicaDoComando())
        if (!vs) return
        const mudar: Partial<VsFaixa> = {}
        if (typeof d.volume === "number") mudar.volume = Math.min(100, Math.max(0, Math.round(d.volume)))
        if (typeof d.calada === "boolean") mudar.calada = d.calada
        if (d.destino === "igreja" || d.destino === "fones") mudar.destino = d.destino
        mudarFaixa(vs.id, d.faixa, mudar)
    }
}
