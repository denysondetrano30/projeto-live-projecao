// somun tela: o que o programa Timbres (outro computador, no palco) precisa saber.
//
// Ele pergunta "somun_palco" pela API da rede umas 3 vezes por segundo e recebe o culto aberto, as músicas com a
// cifra, o que está no telão e o aviso de para onde a banda vai. Para o VS ele usa os mesmos comandos do Deck
// (somun_vs_*). Nenhum código do tela vai para o Timbres (o tela é GPL-3.0): os dois só trocam mensagens.
//
// "versao" muda quando muda qualquer coisa das músicas: ele avisa que chegou lista nova e só troca se ela aceitar.
import { get } from "svelte/store"
import { loadShows } from "../components/helpers/setShow"
import { _show } from "../components/helpers/shows"
import { activeProject, projects, shows, showsCache } from "../stores"
import { plCultos, type PLItem } from "./projetoLiveCultos"
import { noTelao, slidesDaMusica, vamosPara, vsCarregar, vsDaMusica, vsEstado } from "./somunVs"
import { nomeDaMusica } from "./somunVsLogica"

interface Linha {
    texto: string
    acordes: { onde: number; nome: string }[]
}
export interface MusicaDoPalco {
    id: string
    nome: string
    tom: string
    bpm: number
    vs: boolean
    partes: { nome: string; slide: number; linhas: Linha[] }[]
}

function linhasDoSlide(slide: any): Linha[] {
    const linhas: Linha[] = (slide?.items || []).flatMap((item: any) =>
        (item?.lines || []).map((l: any) => {
            const inteiro: string = (l.text || []).map((t: any) => t?.value || "").join("")
            const texto = inteiro.replace(/<[^>]*>/g, "").replace(/&nbsp;|\u00a0/g, " ")
            return { texto, acordes: (l.chords || []).map((c: any) => ({ onde: Math.max(0, Number(c.pos) || 0), nome: String(c.key || "") })).sort((a: any, b: any) => a.onde - b.onde) }
        })
    )
    return linhas.filter((l) => l.texto.trim() || l.acordes.length)
}

function partesDaMusica(showId: string): MusicaDoPalco["partes"] {
    const ref: any[] = _show(showId).layouts("active").ref()[0] || []
    const partes: MusicaDoPalco["partes"] = []
    slidesDaMusica(showId).forEach((s) => {
        const linhas = linhasDoSlide(get(showsCache)[showId]?.slides?.[ref[s.indice]?.id])
        if (s.parte || !partes.length) partes.push({ nome: s.parte, slide: s.indice, linhas })
        else partes[partes.length - 1].linhas.push(...linhas)
    })
    return partes
}

function doCulto(projetoId: string): { id: string; itens: PLItem[] } {
    for (const [id, c] of Object.entries(get(plCultos).cultos || {})) {
        const achou = Object.entries(c.projetos || {}).find(([, p]) => p === projetoId)
        if (achou) return { id, itens: c.versoes[Number(achou[0])]?.payload?.itens || [] }
    }
    return { id: projetoId, itens: [] } // montado à mão no tela
}

interface Culto {
    id: string
    nome: string
    versao: string
    musicas: MusicaDoPalco[]
}
async function montar(): Promise<Culto> {
    const projetoId = get(activeProject) || ""
    const projeto: any = get(projects)[projetoId]
    if (!projeto) return { id: "", nome: "", versao: "", musicas: [] }
    const { id, itens } = doCulto(projetoId)
    const doRoteiro = ((projeto.shows || []) as any[]).filter((s) => (s.type || "show") === "show" && get(shows)[s.id])
    await loadShows(doRoteiro.map((s) => s.id))
    mudou = false // abrir as letras também avisa mudança; daqui para baixo é tudo de uma vez
    const nomes = Object.values(get(shows)).map((s) => s.name || "")

    const musicas = doRoteiro.flatMap((s): MusicaDoPalco[] => {
        const show = get(showsCache)[s.id]
        const item = itens.find((i) => i.id === s.plItemId)
        // do Diretor, vale o que ele disse que é; no roteiro feito à mão, avisos e apresentações ficam de fora
        const musica = item ? item.tipo === "musica" : show?.category !== "presentation" && show?.reference?.type !== "scripture"
        if (!show || !musica) return []
        const vs = vsDaMusica(s.id)
        return [
            {
                id: s.id,
                nome: item?.titulo?.trim() || nomeDaMusica(show.name, nomes),
                tom: (item?.tom || vs?.tom || "").trim(),
                bpm: Math.round(Number(item?.bpm || vs?.bpm) || 0),
                vs: !!vs?.faixas.length,
                partes: partesDaMusica(s.id)
            }
        ]
    })
    return { id, nome: projeto.name || "", versao: resumo(JSON.stringify([projeto.name, musicas])), musicas }
}

// um número curto que muda quando o texto muda
function resumo(texto: string): string {
    let a = 5381
    let b = 52711
    for (let i = 0; i < texto.length; i++) {
        const c = texto.charCodeAt(i)
        a = (a * 33) ^ c
        b = (b * 31) ^ c
    }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

// montar a lista lê todas as letras: só de novo quando algo mudou
let guardado: Promise<Culto> | null = null
let mudou = false
let vigiando = false
function culto(): Promise<Culto> {
    if (!vigiando) {
        vigiando = true
        ;[activeProject, projects, shows, showsCache, plCultos, vsEstado].forEach((s: any) => s.subscribe(() => ((guardado = null), (mudou = true))))
    }
    if (!guardado) {
        const meu = montar()
        guardado = meu
        meu.then(
            () => {
                if (!mudou) guardado = meu
            },
            () => (guardado = null)
        )
    }
    return guardado
}

export async function estadoDoPalco(d: { versao?: string }) {
    await vsCarregar()
    const { musicas, ...c } = await culto()
    const v = get(vamosPara)
    return {
        ...c,
        ...(d?.versao && d.versao === c.versao ? {} : { musicas }),
        noAr: noTelao(),
        vamosPara: v && !v.pulou ? { id: v.id, slide: v.slide, ...(v.tempo === undefined ? {} : { tempo: v.tempo }) } : null
    }
}
