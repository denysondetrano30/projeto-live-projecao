// somun tela: a lista do culto para o programa Timbres (outro computador, no palco).
//
// O Timbres conversa com o tela pela rede local, pelo mesmo caminho do Deck do celular (porta do "remoto",
// ligada de fábrica): manda "API:somun_culto_lista" e recebe esta lista. Para tocar e parar o VS usa os
// mesmos comandos do Deck (somun_vs_*). Nenhum código do tela vai para o Timbres (o tela é GPL-3.0):
// os dois só trocam estas mensagens.
//
// "versao" muda quando o diretor publica outra versão e o operador abre: o Timbres mostra que chegou
// uma lista nova e só troca quando a pessoa aceitar.
import { get } from "svelte/store"
import { loadShows } from "../components/helpers/setShow"
import { activeProject, projects, showsCache } from "../stores"
import { plCultos, type PLItem } from "./projetoLiveCultos"
import { musicaNoAr, slidesDaMusica, vsCarregar, vsDaMusica } from "./somunVs"
import { duracaoDoVs, partesDoVs } from "./somunVsLogica"

export const FORMATO_LISTA = "somun-culto-lista-1"

export interface MusicaDaLista {
    id: string
    nome: string
    tom: string
    bpm: number
    partes: { nome: string; tempo?: number }[] // com VS marcado, "tempo" é o segundo em que a parte entra
    cifra: string // acordes em cima da letra, como veio do Diretor ("" quando não tem)
    temVs: boolean
    duracao: number // segundos do VS (0 sem VS)
}

export async function listaDoCulto() {
    await vsCarregar()
    const projetoId = get(activeProject) || ""
    const projeto: any = get(projects)[projetoId]
    if (!projeto) return { formato: FORMATO_LISTA, culto: "", cultoId: "", versao: 0, noAr: "", musicas: [] as MusicaDaLista[] }

    // o culto do Diretor que montou este projeto (se foi ele)
    let cultoId = ""
    let versao = 0
    let itens: PLItem[] = []
    for (const [id, c] of Object.entries(get(plCultos).cultos || {})) {
        const achou = Object.entries(c.projetos || {}).find(([, p]) => p === projetoId)
        if (!achou) continue
        cultoId = id
        versao = Number(achou[0]) || 0
        itens = c.versoes[versao]?.payload?.itens || []
        break
    }

    const doRoteiro = ((projeto.shows || []) as any[]).filter((s) => (s.type || "show") === "show")
    const musicas = doRoteiro.filter((s) => {
        const item = itens.find((i) => i.id === s.plItemId)
        return !item || item.tipo === "musica"
    })
    await loadShows(musicas.map((s) => s.id))

    const lista: MusicaDaLista[] = musicas.map((s) => {
        const item = itens.find((i) => i.id === s.plItemId)
        const vs = vsDaMusica(s.id)
        const slides = slidesDaMusica(s.id)
        const partesVs = vs ? partesDoVs(vs.marcas, slides) : []
        const partes = partesVs.length ? partesVs.map((p) => ({ nome: p.nome, tempo: Math.round(p.tempo * 100) / 100 })) : slides.filter((x) => x.parte).map((x) => ({ nome: x.parte }))
        return {
            id: s.id,
            nome: get(showsCache)[s.id]?.name || item?.titulo || "",
            tom: (item?.tom || vs?.tom || "").trim(),
            bpm: Math.round(Number(item?.bpm || vs?.bpm) || 0),
            partes,
            cifra: item?.cifra || "",
            temVs: !!vs,
            duracao: vs ? Math.round(duracaoDoVs(vs) * 10) / 10 : 0
        }
    })

    return { formato: FORMATO_LISTA, culto: projeto.name || "", cultoId, versao, noAr: musicaNoAr(), musicas: lista }
}
