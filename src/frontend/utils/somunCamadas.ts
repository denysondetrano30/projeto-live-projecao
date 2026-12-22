// somun tela (pedido 10, 21/12): limpar por camada, "Espera" e o botão de emergência "Sair do ar".
//
// As 4 camadas (decisão técnica, conferida no código):
//  - Letra: o slide no ar quando é música ou Bíblia (tem texto).
//  - Imagem: o slide no ar quando é apresentação (PDF/PowerPoint) ou só imagem (sem texto), e a mídia que entrou
//    pela aba Mídia (imagem/vídeo para assistir, sem a marca de fundo).
//  - Sobreposição: as sobreposições ligadas (as travadas ficam, como no Limpar tudo).
//  - Fundo: o que entrou pela aba Fundos (plFundo) ou um fundo do somun.
// "Espera": limpa letra/imagem/sobreposição e põe a tela de espera (geral, ou a do culto aberto).
// "Sair do ar": guarda tudo, esmaece para o destino escolhido (Preto, Logo = espera geral, Evento = espera do
// culto) e o mesmo botão vira "Voltar", que devolve exatamente o que estava.

import { get, writable } from "svelte/store"
import { activeProject, outLocked, outputs, overlays, special } from "../stores"
import { clone } from "../components/helpers/array"
import { getAllActiveOutputs, setOutput } from "../components/helpers/output"
import { _show } from "../components/helpers/shows"
import { clearOverlays, clearSlide } from "../components/output/clear"
import { ehFundoNoAr, FUNDOS, meusFundos } from "./projetoLiveFundos"
import { fundosCriados } from "./projetoLiveFundosCriados"
import { porFundoSempre } from "./projetoLiveFundosAcoes"
import { idDoTelao } from "./projetoLivePadroes"

// ---------------------------------------------------------------- camadas

export type Camada = "letra" | "imagem" | "sobreposicao" | "fundo"
export type EstadoCamada = { on: boolean; nome: string }

function textoDoSlide(slide: any): boolean {
    return (slide?.items || []).some((item: any) => (item?.lines || []).some((l: any) => (l?.text || []).some((t: any) => String(t?.value || "").trim())))
}

// o slide no ar é de "Imagem" (apresentação ou slide sem texto)?
export function slideEhImagem(out: any): boolean {
    const s = out?.slide
    if (!s) return false
    if (s.type === "pdf" || s.type === "ppt") return true
    if (s.id === "temp") return false // Bíblia e textos avulsos
    try {
        const ref = _show(s.id).layouts([s.layout]).ref()[0] || []
        const slideId = ref[s.index ?? 0]?.id
        const slide = _show(s.id).get("slides")?.[slideId]
        if (!slide) return false
        return !textoDoSlide(slide)
    } catch {
        return false
    }
}

function nomeDoSlide(out: any): string {
    const s = out?.slide
    if (!s) return ""
    if (s.name) return s.name
    if (s.id === "temp") return "bíblia"
    try {
        return _show(s.id).get("name") || ""
    } catch {
        return ""
    }
}

function nomeDaMidia(bg: any): string {
    return (
        bg?.name ||
        String(bg?.path || bg?.id || "")
            .split(/[\\/]/)
            .pop()
            ?.replace(/\.[^.]+$/, "") ||
        ""
    )
}

export function camadasNoAr(todas: any = get(outputs), todasSobreposicoes: any = get(overlays)): Record<Camada, EstadoCamada> {
    const out = todas?.[idDoTelao()]?.out || {}
    const bg = out.background
    const temSlide = !!out.slide
    const imagemSlide = temSlide && slideEhImagem(out)
    const midia = !!bg && !ehFundoNoAr(bg)
    const sobre = (Array.isArray(out.overlays) ? out.overlays : []).filter((id: string) => !todasSobreposicoes?.[id]?.locked)

    return {
        letra: { on: temSlide && !imagemSlide, nome: temSlide && !imagemSlide ? nomeDoSlide(out) : "" },
        imagem: { on: imagemSlide || midia, nome: imagemSlide ? nomeDoSlide(out) : midia ? nomeDaMidia(bg) : "" },
        sobreposicao: {
            on: sobre.length > 0,
            nome: sobre
                .map((id: string) => todasSobreposicoes?.[id]?.name || "")
                .filter(Boolean)
                .join(", ")
        },
        fundo: { on: !!bg && ehFundoNoAr(bg), nome: bg && ehFundoNoAr(bg) ? nomeDaMidia(bg) || FUNDOS.find((f) => f.id === bg.id)?.nome || "" : "" }
    }
}

export function limparCamada(camada: Camada) {
    if (get(outLocked)) return
    const ativas = getAllActiveOutputs()
    if (camada === "letra") {
        if (ativas.some((o) => o.out?.slide && !slideEhImagem(o.out))) clearSlide()
    } else if (camada === "imagem") {
        if (ativas.some((o) => o.out?.slide && slideEhImagem(o.out))) clearSlide()
        ativas.forEach((o) => {
            const bg = o.out?.background
            if (bg && !ehFundoNoAr(bg)) setOutput("background", null, false, o.id)
        })
    } else if (camada === "sobreposicao") {
        clearOverlays()
    } else if (camada === "fundo") {
        ativas.forEach((o) => {
            const bg = o.out?.background
            if (bg && ehFundoNoAr(bg)) setOutput("background", null, false, o.id)
        })
    }
}

// ---------------------------------------------------------------- Espera

export type Espera = { path: string; nome: string }

export function esperaGeral(s: any = get(special)): Espera | null {
    return s?.somunEspera?.path ? s.somunEspera : null
}
export function esperaDoCulto(s: any = get(special), projeto: string | null = get(activeProject)): Espera | null {
    if (!projeto) return null
    const e = s?.somunEsperaCulto?.[projeto]
    return e?.path ? e : null
}
// a do culto aberto vale mais que a geral
export function esperaAtual(s: any = get(special), projeto: string | null = get(activeProject)): Espera | null {
    return esperaDoCulto(s, projeto) || esperaGeral(s)
}

export function definirEspera(qual: "geral" | "culto", espera: Espera | null) {
    const projeto = get(activeProject)
    special.update((a) => {
        if (qual === "geral") {
            if (espera) a.somunEspera = espera
            else delete a.somunEspera
        } else if (projeto) {
            const mapa = { ...(a.somunEsperaCulto || {}) }
            if (espera) mapa[projeto] = espera
            else delete mapa[projeto]
            a.somunEsperaCulto = mapa
        }
        return a
    })
}

// tudo que pode virar espera: os fundos do somun, os criados e os fundos dela
export function opcoesDeEspera(s: any = get(special)): Espera[] {
    return [...FUNDOS.map((f) => ({ path: f.id, nome: f.nome })), ...fundosCriados(s).map((f: any) => ({ path: f.id, nome: f.nome || "" })), ...meusFundos(s).map((f) => ({ path: f.path, nome: f.name }))]
}

function porNaTela(espera: Espera) {
    clearSlide(true)
    clearOverlays()
    porFundoSempre(espera.path, espera.nome)
}

// devolve false se não há espera configurada (o botão mostra "configurar")
export function irParaEspera(): boolean {
    if (get(outLocked)) return true
    const e = esperaAtual()
    if (!e) return false
    porNaTela(e)
    return true
}

// ---------------------------------------------------------------- Sair do ar

export type DestinoSaida = "preto" | "logo" | "evento"
export const DESTINOS: { id: DestinoSaida; nome: string }[] = [
    { id: "preto", nome: "Preto" },
    { id: "logo", nome: "Logo da igreja" },
    { id: "evento", nome: "Identidade do evento" }
]

export function destinoEscolhido(s: any = get(special)): DestinoSaida {
    const d = s?.somunSairDestino
    return d === "preto" || d === "evento" ? d : "logo"
}
export function escolherDestino(d: DestinoSaida) {
    special.update((a) => {
        a.somunSairDestino = d
        return a
    })
}

// o que estava no ar antes de sair (por saída); null = no ar normalmente
export const foraDoAr = writable<{ [outputId: string]: any } | null>(null)

export function sairDoAr(destino: DestinoSaida = destinoEscolhido()) {
    if (get(foraDoAr)) return voltarAoAr()
    const guardado: { [id: string]: any } = {}
    getAllActiveOutputs().forEach((o) => {
        guardado[o.id] = clone(o.out || {})
    })
    foraDoAr.set(guardado)

    // as transições do tela (esmaecer ~0,5 s) fazem a passagem; o travado (outLocked) não impede a emergência
    const espera = destino === "evento" ? esperaAtual() : destino === "logo" ? esperaGeral() : null
    clearSlide(true)
    clearOverlays()
    if (espera) porFundoSempre(espera.path, espera.nome)
    else getAllActiveOutputs().forEach((o) => setOutput("background", null, false, o.id))
}

export function voltarAoAr() {
    const guardado = get(foraDoAr)
    if (!guardado) return
    outputs.update((a) => {
        Object.entries(guardado).forEach(([id, out]) => {
            if (a[id]) a[id].out = out
        })
        return a
    })
    foraDoAr.set(null)
}
