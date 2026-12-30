// somun tela: o tocador do VS (playback).
//
// Por que não usa o tocador de áudio que já existe: ele abre um tocador por arquivo, e eles não começam nem
// andam juntos na mesma amostra; com 6 faixas o Click sairia do lugar. Aqui todas as faixas de um mesmo
// segundo viram UM som de vários canais, então não têm como se separar.
//
// Por que tem um AudioContext só dele: o mapa de som do FreeShow desliga e religa tudo quando um vídeo entra
// ou uma saída muda. Num caminho separado isso não chega na música que a banda está seguindo.
//
// Caminho:  pedaços de 1 s (disco) -> voz (fade) -> faixas (volume) -> igreja | fones -> saída
//   saída dividida: igreja em mono de um lado do cabo, fones do outro
//   saída inteira:  igreja nos dois lados; o que é dos fones não toca em lugar nenhum

import { ganho, VS_MAX_CANAIS, VS_TAXA, type VsDestino, type VsFaixa } from "../utils/somunVsLogica"

const PEDACO = VS_TAXA // 1 segundo
const ADIANTE = 4 // segundos já entregues ao som: o programa pode travar 3 s sem a música falhar
const RAMPA = 0.03

export interface VsSaida {
    dividida: boolean
    trocarLados: boolean // fones no lado esquerdo do cabo
    aparelho: string // "" = o padrão do computador
}
export type VsLeitor = (sons: { id: string; canais: number }[], quadro: number, quadros: number) => Promise<(Uint8Array | null | undefined)[] | undefined>

interface NoFaixa {
    volume: GainNode
    igreja: GainNode
    fones: GainNode
}
interface Voz {
    entrada: GainNode
    fontes: Set<AudioBufferSourceNode>
    inicio: number // quadro da música em que começou
    quando: number // hora do som (ctx.currentTime) desse quadro
    proximo: number // próximo pedaço a pedir
    pedindo: boolean
    morta: boolean
    minimo: number // segundo da música abaixo do qual não se diz que está (ver pularEm)
}
// o próximo trecho, já marcado para entrar numa hora certa
interface Pulo {
    voz: Voz
    entra: number // hora do som em que um sai e o outro entra
    teto: number // até lá, a posição não passa do fim da parte
    aoPular: () => void
}
interface Mesa {
    sons: { id: string; canais: number }[]
    canais: number
    quadros: number
    ler: VsLeitor
    divisor: ChannelSplitterNode
    faixas: Map<string, NoFaixa>
    voz: Voz | null
    pulo: Pulo | null
}

const espera = (s: number) => new Promise((ok) => setTimeout(ok, s * 1000))

export class VsMotor {
    private ctx: AudioContext | null = null
    private igreja!: GainNode
    private fones!: GainNode
    private saidaNos: AudioNode[] = []
    private saida: VsSaida = { dividida: true, trocarLados: false, aparelho: "" }
    private aparelhoAtual = ""
    private mesa: Mesa | null = null
    private bomba: ReturnType<typeof setInterval> | null = null
    private pedido = 0
    private pedidoPulo = 0

    aoAcabar: () => void = () => {}
    falhas = 0 // pedaços que não chegaram a tempo (para o registro técnico e para os testes)

    get tocando() {
        return !!this.mesa?.voz
    }

    // o contexto só nasce no primeiro uso: quem nunca usa VS não abre outra saída de som
    contexto(): AudioContext {
        if (this.ctx) return this.ctx
        const ctx = new AudioContext({ sampleRate: VS_TAXA, latencyHint: "playback" })
        this.ctx = ctx
        this.igreja = this.no(2)
        this.fones = this.no(1)
        this.ligarSaida()
        return ctx
    }

    private no(canais: number, valor = 1): GainNode {
        const g = this.ctx!.createGain()
        g.channelCount = canais
        g.channelCountMode = "explicit"
        g.channelInterpretation = "speakers"
        g.gain.value = valor
        return g
    }

    private ligarSaida() {
        const ctx = this.ctx
        if (!ctx) return
        const novos: AudioNode[] = []
        this.igreja.disconnect()
        this.fones.disconnect()
        this.saidaNos.forEach((n) => n.disconnect())
        if (this.saida.dividida) {
            const mono = this.no(1) // junta esquerda e direita (metade de cada, sem estourar)
            const lados = ctx.createChannelMerger(2)
            this.igreja.connect(mono)
            mono.connect(lados, 0, this.saida.trocarLados ? 1 : 0)
            this.fones.connect(lados, 0, this.saida.trocarLados ? 0 : 1)
            lados.connect(ctx.destination)
            novos.push(mono, lados)
        } else this.igreja.connect(ctx.destination)
        this.saidaNos = novos

        if (this.aparelhoAtual !== this.saida.aparelho && "setSinkId" in ctx) {
            this.aparelhoAtual = this.saida.aparelho
            ;(ctx as any).setSinkId(this.saida.aparelho).catch((err: unknown) => console.warn("somun VS: saída de som não abriu", err))
        }
    }

    ajustarSaida(saida: VsSaida) {
        const mudou = saida.dividida !== this.saida.dividida || saida.trocarLados !== this.saida.trocarLados || saida.aparelho !== this.saida.aparelho
        this.saida = { ...saida }
        if (mudou) this.ligarSaida()
    }

    // ------------------------------------------------------------- mesa (faixas)

    private montar(faixas: VsFaixa[], ler: VsLeitor): Mesa {
        const ctx = this.contexto()
        const sons: Mesa["sons"] = []
        const comeca = new Map<string, number>()
        let canais = 0
        faixas.forEach((f) => {
            if (comeca.has(f.som) || canais + f.canais > VS_MAX_CANAIS) return
            comeca.set(f.som, canais)
            canais += f.canais
            sons.push({ id: f.som, canais: f.canais })
        })

        const divisor = ctx.createChannelSplitter(Math.max(1, canais))
        const nos = new Map<string, NoFaixa>()
        faixas.forEach((f) => {
            const canal = comeca.get(f.som)
            if (canal === undefined) return
            const estereo = f.canais === 2 && f.lado === undefined
            const volume = this.no(estereo ? 2 : 1, f.calada ? 0 : ganho(f.volume))
            if (estereo) {
                const junta = ctx.createChannelMerger(2)
                divisor.connect(junta, canal, 0)
                divisor.connect(junta, canal + 1, 1)
                junta.connect(volume)
            } else divisor.connect(volume, canal + (f.lado || 0))
            const igreja = this.no(2, f.destino === "igreja" ? 1 : 0)
            const fones = this.no(1, f.destino === "fones" ? 1 : 0)
            volume.connect(igreja).connect(this.igreja)
            volume.connect(fones).connect(this.fones)
            nos.set(f.id, { volume, igreja, fones })
        })
        return { sons, canais, quadros: Math.max(0, ...faixas.map((f) => f.quadros)), ler, divisor, faixas: nos, voz: null, pulo: null }
    }

    private rampa(param: AudioParam, valor: number, segundos = RAMPA) {
        const agora = this.ctx!.currentTime
        param.cancelScheduledValues(agora)
        param.setValueAtTime(param.value, agora)
        param.linearRampToValueAtTime(valor, agora + segundos)
    }

    // volume, calar e para onde vai, com a música tocando
    ajustarFaixa(f: { id: string; volume: number; calada?: boolean; destino: VsDestino }) {
        const no = this.mesa?.faixas.get(f.id)
        if (!no) return
        this.rampa(no.volume.gain, f.calada ? 0 : ganho(f.volume))
        this.rampa(no.igreja.gain, f.destino === "igreja" ? 1 : 0)
        this.rampa(no.fones.gain, f.destino === "fones" ? 1 : 0)
    }

    // ------------------------------------------------------------- tocar

    // Começa a tocar de um ponto. O que estava tocando some em "sumir" segundos.
    // false = não deu (ou outro pedido chegou depois deste).
    async tocar(faixas: VsFaixa[], ler: VsLeitor, de = 0, sumir = 2): Promise<boolean> {
        const meu = ++this.pedido
        const mesa = this.montar(faixas, ler)
        const voz = await this.preparar(mesa, de)
        if (!voz || meu !== this.pedido) {
            this.desmontar(mesa)
            return false
        }
        const antiga = this.mesa
        this.mesa = mesa
        this.soltar(mesa, voz)
        if (antiga) this.apagar(antiga, sumir)
        return true
    }

    // Pula para outro ponto da mesma música (as faixas e os volumes ficam).
    async irPara(segundos: number): Promise<boolean> {
        const mesa = this.mesa
        if (!mesa) return false
        const meu = ++this.pedido
        const voz = await this.preparar(mesa, segundos)
        if (!voz || meu !== this.pedido || this.mesa !== mesa) return false
        this.cancelarPulo()
        if (mesa.voz) this.matar(mesa.voz, RAMPA)
        this.soltar(mesa, voz)
        return true
    }

    // Quando a música chegar em "fim", continua em "para", sem parar: os dois trechos ficam marcados no próprio
    // som, em cima de uma amostra, então a tela ou a rede podem atrasar que a batida não sai do lugar.
    // "marca" é o ponto que o operador marcou (o corte pode cair um pouco antes, para acertar a batida).
    async pularEm(fim: number, para: number, marca: { fim: number; para: number }, aoPular: () => void): Promise<boolean> {
        this.cancelarPulo()
        const mesa = this.mesa
        const antes = mesa?.voz
        if (!mesa || !antes) return false
        const meu = ++this.pedidoPulo
        const voz = await this.preparar(mesa, para)
        if (!voz || meu !== this.pedidoPulo || this.mesa !== mesa || mesa.voz !== antes) return false
        const ctx = this.ctx!
        voz.quando = antes.quando + (Math.round(fim * VS_TAXA) - antes.inicio) / VS_TAXA
        voz.minimo = marca.para
        // pedido em cima da hora: entra um pouco depois, já no ponto em que a música deveria estar
        const entra = Math.max(voz.quando, ctx.currentTime + 0.03)
        const sai = antes.entrada.gain
        sai.setValueAtTime(1, entra)
        sai.linearRampToValueAtTime(0, entra + 0.01)
        voz.entrada.gain.value = 0
        voz.entrada.gain.setValueAtTime(0, entra)
        voz.entrada.gain.linearRampToValueAtTime(1, entra + 0.01)
        voz.entrada.connect(mesa.divisor)
        mesa.pulo = { voz, entra, teto: marca.fim - 0.02, aoPular }
        this.marcar(voz, voz.primeiro, 0)
        this.bombear()
        return true
    }

    cancelarPulo() {
        this.pedidoPulo++
        const mesa = this.mesa
        const pulo = mesa?.pulo
        if (!mesa || !pulo) return
        if (this.ctx!.currentTime >= pulo.entra) return this.trocar(mesa, pulo) // já pulou
        mesa.pulo = null
        this.matar(pulo.voz, 0)
        const sai = mesa.voz!.entrada.gain
        sai.cancelScheduledValues(this.ctx!.currentTime)
        sai.setValueAtTime(1, this.ctx!.currentTime)
    }

    private trocar(mesa: Mesa, pulo: Pulo) {
        const antes = mesa.voz
        mesa.voz = pulo.voz
        mesa.pulo = null
        if (antes) this.matar(antes, 0)
        pulo.aoPular()
    }

    parar(sumir = 0.5) {
        this.pedido++
        const mesa = this.mesa
        this.mesa = null
        if (mesa) this.apagar(mesa, sumir)
        this.pararBomba()
    }

    private async preparar(mesa: Mesa, segundos: number): Promise<(Voz & { primeiro: AudioBuffer }) | null> {
        const ctx = this.contexto()
        const inicio = Math.min(Math.max(0, Math.round(segundos * VS_TAXA)), Math.max(0, mesa.quadros - 1))
        if (!mesa.quadros) return null
        if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), espera(1)])
        const primeiro = await this.pedaco(mesa, inicio)
        if (!primeiro) return null
        const entrada = ctx.createGain()
        entrada.channelCount = mesa.canais
        entrada.channelCountMode = "explicit"
        entrada.channelInterpretation = "discrete"
        return { entrada, fontes: new Set(), inicio, quando: 0, proximo: 1, pedindo: false, morta: false, minimo: inicio / VS_TAXA, primeiro }
    }

    private soltar(mesa: Mesa, voz: Voz & { primeiro: AudioBuffer }) {
        const ctx = this.ctx!
        voz.quando = Math.ceil((ctx.currentTime + 0.05) * VS_TAXA) / VS_TAXA // sempre em cima de uma amostra
        if (voz.inicio > 0) {
            // no meio da música: entra em 10 ms, para não estalar
            voz.entrada.gain.setValueAtTime(0, voz.quando)
            voz.entrada.gain.linearRampToValueAtTime(1, voz.quando + 0.01)
        }
        voz.entrada.connect(mesa.divisor)
        mesa.voz = voz
        this.marcar(voz, voz.primeiro, 0)
        if (!this.bomba) this.bomba = setInterval(() => this.bombear(), 100)
        this.bombear()
    }

    private marcar(voz: Voz, som: AudioBuffer, n: number) {
        const ctx = this.ctx!
        const quando = voz.quando + (n * PEDACO) / VS_TAXA
        const atraso = ctx.currentTime + 0.005 - quando
        if (atraso > 0) this.falhas++
        if (atraso >= som.duration) return // chegou tarde demais: pula, mas a música continua no tempo certo
        const fonte = ctx.createBufferSource()
        fonte.buffer = som
        fonte.channelInterpretation = "discrete"
        fonte.connect(voz.entrada)
        fonte.onended = () => {
            fonte.disconnect()
            voz.fontes.delete(fonte)
        }
        voz.fontes.add(fonte)
        if (atraso > 0) fonte.start(quando + atraso, atraso)
        else fonte.start(quando)
    }

    private async pedaco(mesa: Mesa, quadro: number): Promise<AudioBuffer | null> {
        const quadros = Math.min(PEDACO, mesa.quadros - quadro)
        if (quadros <= 0) return null
        const partes = await mesa.ler(mesa.sons, quadro, quadros).catch(() => undefined)
        if (!partes || !partes.some(Boolean)) return null
        const som = this.ctx!.createBuffer(mesa.canais, quadros, VS_TAXA)
        let canal = 0
        mesa.sons.forEach((s, i) => {
            const bytes = partes[i]
            if (bytes?.byteLength) {
                const n = Math.floor(bytes.byteLength / 2)
                const pcm = bytes.byteOffset % 2 ? new Int16Array(bytes.slice(0, n * 2).buffer) : new Int16Array(bytes.buffer, bytes.byteOffset, n)
                for (let c = 0; c < s.canais; c++) {
                    const para = som.getChannelData(canal + c)
                    for (let q = 0, de = c; de < n && q < quadros; q++, de += s.canais) para[q] = pcm[de] / 32768
                }
            }
            canal += s.canais
        })
        return som
    }

    private async bombear() {
        const mesa = this.mesa
        const ctx = this.ctx
        if (!mesa?.voz || !ctx) return
        if (mesa.pulo) {
            if (ctx.currentTime - this.caminho() >= mesa.pulo.entra) this.trocar(mesa, mesa.pulo)
            else this.encher(mesa, mesa.pulo.voz)
        } else if (this.posicaoDoSom() * VS_TAXA >= mesa.quadros) {
            this.parar(0)
            this.aoAcabar()
            return
        }
        await this.encher(mesa, mesa.voz)
    }

    // entrega ao som os próximos segundos de um trecho
    private async encher(mesa: Mesa, voz: Voz) {
        const ctx = this.ctx!
        if (voz.pedindo) return
        voz.pedindo = true
        try {
            while (!voz.morta && voz.quando + (voz.proximo * PEDACO) / VS_TAXA < ctx.currentTime + ADIANTE) {
                const n = voz.proximo
                const quadro = voz.inicio + n * PEDACO
                if (quadro >= mesa.quadros) break
                const som = await this.pedaco(mesa, quadro)
                if (voz.morta) break
                voz.proximo = n + 1
                if (som) this.marcar(voz, som, n)
                else this.falhas++
            }
        } finally {
            voz.pedindo = false
        }
    }

    private pararBomba() {
        if (this.bomba) clearInterval(this.bomba)
        this.bomba = null
    }

    private matar(voz: Voz, segundos: number) {
        voz.morta = true
        const agora = this.ctx!.currentTime
        this.rampa(voz.entrada.gain, 0, Math.max(0.005, segundos))
        voz.fontes.forEach((f) => {
            try {
                f.stop(agora + Math.max(0.005, segundos) + 0.01)
            } catch {
                // ainda não tinha começado
            }
        })
        setTimeout(() => voz.entrada.disconnect(), segundos * 1000 + 200)
    }

    private apagar(mesa: Mesa, segundos: number) {
        // quem some ainda precisa de som até o fim do fade: já tem ADIANTE segundos entregues
        if (mesa.pulo) this.matar(mesa.pulo.voz, Math.min(segundos, ADIANTE - 1.5))
        if (mesa.voz) this.matar(mesa.voz, Math.min(segundos, ADIANTE - 1.5))
        mesa.pulo = null
        mesa.voz = null
        setTimeout(() => this.desmontar(mesa), segundos * 1000 + 400)
    }

    private desmontar(mesa: Mesa) {
        mesa.divisor.disconnect()
        mesa.faixas.forEach((n) => [n.volume, n.igreja, n.fones].forEach((x) => x.disconnect()))
        mesa.faixas.clear()
    }

    // ------------------------------------------------------------- onde está

    private posicaoDoSom(): number {
        const voz = this.mesa?.voz
        if (!voz || !this.ctx) return 0
        return voz.inicio / VS_TAXA + Math.max(0, this.ctx.currentTime - voz.quando)
    }

    // o que está saindo na caixa AGORA (desconta o caminho até a caixa): é o que vale para a letra
    posicao(): number {
        const voz = this.mesa?.voz
        if (!voz || !this.ctx) return 0
        const agora = this.ctx.currentTime - this.caminho()
        const pulo = this.mesa!.pulo
        const qual = pulo && agora >= pulo.entra ? pulo.voz : voz
        const posicao = Math.max(qual.minimo, qual.inicio / VS_TAXA + agora - qual.quando)
        return pulo && qual === voz ? Math.min(posicao, pulo.teto) : posicao
    }

    // quanto o som demora do programa até a caixa
    private caminho(): number {
        return Math.min(0.5, this.ctx!.outputLatency || this.ctx!.baseLatency || 0)
    }
}
