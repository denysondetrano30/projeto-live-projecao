import axios from "axios"
import { net } from "electron"
import type { LyricSearchResult } from "../../types/Main"

const lyricsSearchCache: Map<string, LyricSearchResult[]> = new Map()
export class LyricSearch {
    // somun tela (pedido 11, 22/12): uma caixa só, aceitando título OU trecho da letra.
    // Antes esperava TODAS as fontes (Genius/Ultimate Guitar sem limite de tempo): uma lenta segurava a lista
    // inteira, e o Letras (que acha título e trecho) vinha por último. Agora cada fonte tem 8 s, os resultados
    // iguais se juntam (o "ONE Sounds" = "ONE-Sounds") e a lista vem ordenada pelo que combina com o digitado.
    static search = async (artist: string, title: string): Promise<LyricSearchResult[]> => {
        const query = [title, artist].filter(Boolean).join(" ").trim()
        const cacheKey = query.toLowerCase()
        if (lyricsSearchCache.has(cacheKey)) return lyricsSearchCache.get(cacheKey)!

        const buscas: Promise<LyricSearchResult[]>[] = [comLimite(LyricSearch.searchLetrasAproximado(query)), comLimite(LyricSearch.searchLrclib(query)), comLimite(LyricSearch.searchApple(query)), comLimite(LyricSearch.searchGenius(artist, title)), comLimite(LyricSearch.searchUltimateGuitar(artist, title))]
        if (pareceIngles(query)) buscas.push(comLimite(LyricSearch.searchHymnary(title)))
        const results = (await Promise.all(buscas)).flat()

        // junta os iguais: mesmo nome e artista parecido ("ONE Sounds" = "ONE-Sounds", "X & Y" = "X");
        // fica a primeira fonte da lista. Depois ordena.
        const trecho = palavras(query).length >= 5
        const lista: (LyricSearchResult & { pontos: number })[] = []
        const posicao: { [fonte: string]: number } = {}
        results.forEach((r) => {
            if (!r?.title) return
            // quem só procura pelo nome (Apple, Genius, Ultimate Guitar) precisa ter alguma palavra do digitado
            if (!["Letras", "LRCLIB"].includes(r.source)) {
                const nomes = new Set([...palavras(r.title), ...palavras(r.artist)])
                if (!palavras(query).some((w) => nomes.has(w))) return
            }
            const n = (posicao[r.source] = (posicao[r.source] ?? -1) + 1)
            let pontos = pontuar(query, r) - n * 0.05
            // por trecho, quem acha pela letra é o Letras: a ordem dele manda
            if (trecho) pontos = r.source === "Letras" ? 3 - n * 0.1 : pontos - 1
            const titulo = normalizar(r.title.replace(/\(.*?\)/g, ""))
            const igual = lista.find((x) => normalizar(x.title.replace(/\(.*?\)/g, "")) === titulo && artistasParecidos(x.artist, r.artist))
            if (!igual) lista.push({ ...r, pontos })
            else {
                if (pontos > igual.pontos) igual.pontos = pontos
                if (!igual.capa && r.capa) igual.capa = r.capa
            }
        })
        const vistos = { values: () => lista }
        const joinedResults = [...vistos.values()]
            .sort((a, b) => b.pontos - a.pontos)
            .slice(0, 15)
            .map(({ pontos: _p, ...r }) => r as LyricSearchResult)

        // capa (Apple) para as primeiras que vieram sem
        await Promise.all(
            joinedResults.slice(0, 6).map(async (r) => {
                if (r.capa) return
                const achada = await comLimite(LyricSearch.searchApple(`${r.title.replace(/\(.*?\)/g, "")} ${r.artist}`), 4000)
                const capa = achada.find((a: LyricSearchResult) => normalizar(a.title.replace(/\(.*?\)/g, "")) === normalizar(r.title.replace(/\(.*?\)/g, "")))?.capa
                if (capa) r.capa = capa
            })
        )

        if (joinedResults.length) lyricsSearchCache.set(cacheKey, joinedResults)
        return joinedResults
    }

    // a letra da música escolhida: LRCLIB (exata e depois busca) → a própria fonte → Letras → Genius
    static async getWithSource(song: LyricSearchResult): Promise<{ lyrics: string; source: string }> {
        const tentativas: [string, () => Promise<string>][] = [
            ["LRCLIB", () => LyricSearch.getLrclib(song)],
            [song.source, () => LyricSearch.get(song)],
            ["Letras", () => LyricSearch.getLetrasPorNome(song)],
            ["Genius", () => LyricSearch.getGenius({ ...song, source: "Genius", key: "" })]
        ]
        const feitas = new Set<string>()
        for (const [fonte, pegar] of tentativas) {
            if (feitas.has(fonte) || fonte === "Apple") continue
            feitas.add(fonte)
            const lyrics = ((await comLimite(pegar(), 10000, "")) || "").trim()
            if (lyrics) return { lyrics, source: fonte }
        }
        return { lyrics: "", source: song.source }
    }

    static get(song: LyricSearchResult) {
        if (song.source === "Genius") return LyricSearch.getGenius(song)
        else if (song.source === "Hymnary") return LyricSearch.getHymnary(song)
        else if (song.source === "Letras") return LyricSearch.getLetras(song)
        else if (song.source === "Ultimate Guitar") return LyricSearch.getUltimateGuitar(song)
        else if (song.source === "LRCLIB") return LyricSearch.getLrclib(song)
        return Promise.resolve("")
    }

    // LRCLIB (letras abertas; tem muita música gospel brasileira)
    private static searchLrclib = async (query: string) => {
        try {
            const response = await axios.get("https://lrclib.net/api/search", { params: { q: query }, timeout: 8000, headers: { "User-Agent": "somun tela" } })
            const list = Array.isArray(response.data) ? response.data : []
            return list
                .filter((a: any) => a?.plainLyrics && !a.instrumental)
                .slice(0, 5)
                .map((a: any) => ({ source: "LRCLIB", key: String(a.id), artist: a.artistName || "", title: a.trackName || "", originalQuery: query }) as LyricSearchResult)
        } catch (err) {
            console.error(err)
            return []
        }
    }

    private static getLrclib = async (song: LyricSearchResult) => {
        const headers = { "User-Agent": "somun tela" }
        try {
            if (song.source === "LRCLIB" && song.key) {
                const r = await axios.get(`https://lrclib.net/api/get/${encodeURIComponent(song.key)}`, { timeout: 8000, headers })
                if (r.data?.plainLyrics) return String(r.data.plainLyrics)
            }
        } catch {
            // segue para a busca pelo nome
        }
        try {
            const r = await axios.get("https://lrclib.net/api/search", { params: { track_name: song.title, artist_name: song.artist || undefined }, timeout: 8000, headers })
            const list = Array.isArray(r.data) ? r.data : []
            const alvo = normalizar(song.title.replace(/\(.*?\)/g, ""))
            const achada = list.find((a: any) => a?.plainLyrics && normalizar(String(a.trackName || "").replace(/\(.*?\)/g, "")) === alvo) || list.find((a: any) => a?.plainLyrics)
            return achada ? String(achada.plainLyrics) : ""
        } catch (err) {
            console.error(err)
            return ""
        }
    }

    // Apple (iTunes Search): acha a música pelo título; a letra vem das outras fontes
    private static searchApple = async (query: string) => {
        try {
            const response = await axios.get("https://itunes.apple.com/search", { params: { term: query, entity: "song", country: "br", limit: 6 }, timeout: 8000 })
            const list = Array.isArray(response.data?.results) ? response.data.results : []
            return list.map((a: any) => ({ source: "Apple", key: String(a.trackId || ""), artist: a.artistName || "", title: a.trackName || "", originalQuery: query, capa: a.artworkUrl100 || a.artworkUrl60 || "" }) as LyricSearchResult)
        } catch (err) {
            console.error(err)
            return []
        }
    }

    // Letras com erro de digitação ("a esoreita de ti"): sem resultado, tenta a busca aproximada
    private static searchLetrasAproximado = async (query: string) => {
        const exata = await LyricSearch.searchLetras(query)
        if (exata.length) return exata
        const aproximada = palavras(query)
            .map((w) => (w.length >= 4 ? `${w}~` : w))
            .join(" ")
        if (aproximada === normalizar(query)) return []
        return (await LyricSearch.searchLetras(aproximada)).map((r: LyricSearchResult) => ({ ...r, originalQuery: query }))
    }

    // Letras pelo nome (quando a música veio de outra fonte)
    private static getLetrasPorNome = async (song: LyricSearchResult) => {
        const achadas = await LyricSearch.searchLetras(`${song.title} ${song.artist}`.trim())
        const alvo = normalizar(song.title.replace(/\(.*?\)/g, ""))
        const achada = achadas.find((a: LyricSearchResult) => normalizar(a.title) === alvo)
        return achada ? LyricSearch.getLetras(achada) : ""
    }

    // GENIUS
    private static getGeniusClient = () => {
        const Genius = require("genius-lyrics")
        const client = new Genius.Client()
        if (client.request?.get) {
            client.request.get = async (route: string) => {
                const url = route.startsWith("http") ? route : `https://genius.com${route}`
                const res = await net.fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" } })
                return res.text()
            }
        }
        return client
    }

    private static searchGenius = async (artist: string, title: string) => {
        try {
            const client = this.getGeniusClient()
            const query = artist ? `${title} ${artist}` : title
            const songs = await client.songs.search(query)
            if (songs.length > 3) songs.splice(3, songs.length - 3)
            return songs.map((song: any) => LyricSearch.convertGenuisToResult(song, query))
        } catch (err) {
            console.error(err)
            return []
        }
    }

    // Would greatly prefer to just load via url or id, but the api fails often with these methods (malformed json)
    private static getGenius = async (song: LyricSearchResult) => {
        try {
            const client = this.getGeniusClient()
            const searchedSongs = await client.songs.search(song.originalQuery || `${song.title} ${song.artist}`.trim())
            let result = ""
            for (const searchedSong of searchedSongs) {
                if (searchedSong.id.toString() === song.key || searchedSong.title.toLowerCase() === song.title.toLowerCase()) {
                    result = await searchedSong.lyrics()
                    // remove extra song info
                    result = result.replace(/^[\s\S]*(?:\d*\s*Contributors?|Read More|Lyrics)\s*/i, "").trim()
                    break
                }
            }
            return result
        } catch (err) {
            console.error(err)
            return ""
        }
    }

    private static convertGenuisToResult = (geniusResult: any, originalQuery: string) => {
        return {
            source: "Genius",
            key: geniusResult.id.toString(),
            artist: geniusResult.artist.name,
            title: geniusResult.title,
            originalQuery
        } as LyricSearchResult
    }

    // HYMNARY
    private static searchHymnary = async (title: string) => {
        try {
            const url = `https://hymnary.org/search?qu=%20tuneTitle%3A${encodeURIComponent(title)}%20media%3Atext%20in%3Atexts&export=csv`
            const response = await axios.get(url, { timeout: 10000 })
            const csv = await response.data
            if (typeof csv !== "string") return []
            const songs = LyricSearch.csvToArray(csv, ",")
            if (songs.length > 0) songs.splice(0, 1)
            for (let i = songs.length - 1; i >= 0; i--) if (songs[i].length < 7) songs.splice(i, 1)
            if (songs.length > 3) songs.splice(3, songs.length - 3)
            return songs.map((song: any) => LyricSearch.convertHymnaryToResult(song, title))
        } catch (err) {
            console.error(err)
            return []
        }
    }

    private static getHymnary = async (song: LyricSearchResult) => {
        try {
            const url = `https://hymnary.org/text/${song.key}`
            const response = await axios.get(url, { timeout: 10000 })
            const html = await response.data
            if (typeof html !== "string") return ""
            return this.getLyricFromHtml(html, /<div property=['"]text['"]>([\s\S]*?)<\/div>/g)
        } catch (err) {
            console.error(err)
            return ""
        }
    }

    private static convertHymnaryToResult = (hymnaryResult: any, originalQuery: string) => {
        return {
            source: "Hymnary",
            key: hymnaryResult[4],
            artist: hymnaryResult[6],
            title: hymnaryResult[0],
            originalQuery
        } as LyricSearchResult
    }

    // Letras
    private static searchLetras = async (title: string) => {
        try {
            const url = `https://solr.sscdn.co/letras/m1/?q=${encodeURIComponent(title)}`
            const response = await axios.get(url, { timeout: 10000 })
            const data = response.data
            if (typeof data !== "string") return []
            const json = JSON.parse(data.replace("LetrasSug(", "").slice(0, -2))
            const songs = json.response.docs.filter((a: any) => a.id.startsWith("mus"))
            return songs.map((song: any) => LyricSearch.convertLetrasToResult(song, title))
        } catch (err) {
            console.error(err)
            return []
        }
    }

    private static convertLetrasToResult = (letrasResult: any, originalQuery: string) => {
        return {
            source: "Letras",
            key: `${letrasResult.dns}/${letrasResult.url}`,
            artist: letrasResult.art,
            title: letrasResult.txt,
            originalQuery
        } as LyricSearchResult
    }

    private static getLetras = async (song: LyricSearchResult) => {
        try {
            const url = `https://www.letras.mus.br/${song.key.replace(/\/$/, "")}/`
            const response = await axios.get(url, { timeout: 10000, headers: LyricSearch.ugHeaders })
            const html = await response.data
            if (typeof html !== "string") return ""
            return this.getLyricFromHtml(html, /<div class=["']lyric-original[^"']*["'][^>]*>([\s\S]*?)<\/div>/g)
        } catch (err) {
            console.error(err)
            return ""
        }
    }

    private static getLyricFromHtml = (songHtml: string, regex: RegExp) => {
        let result = ""
        const match = regex.exec(songHtml)
        if (match) {
            result = match[0]
            result = result.replace(/<br\s*\/?>/gi, "\n")
            result = result.replaceAll("\n\n", "\n").replaceAll("\n\r\n", "\n")
            result = result.replaceAll("</p>", "\n\n")
            result = result.replaceAll("\n\n\n", "\n\n").replaceAll("\n\r\n\n", "\n\n")
            result = result.replace(/<[^>]*>?/gm, "")
            result = result.replaceAll("&#39;", "'")

            const lines = result.split("\n")
            const newLines: string[] = []
            lines.pop() // remove source
            lines.forEach((line) => {
                const contents = line.replace(/^\d+\s+/gm, "").trim() // remove leading numbers
                newLines.push(contents)
            })
            result = newLines.join("\n").trim()
        }
        return result
    }

    // ULTIMATE GUITAR
    private static ugHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    }

    private static parseUGStore = (html: string) => {
        const match = html.match(/class=['"]js-store['"][^>]*data-content=['"]([^'"]+)['"]/)
        if (!match) return null
        try {
            return JSON.parse(
                match[1]
                    .replace(/&quot;/g, '"')
                    .replace(/&#039;/g, "'")
                    .replace(/&amp;/g, "&")
            )
        } catch {
            return null
        }
    }

    private static ugFetch = async (url: string) => {
        const response = await net.fetch(url, { headers: LyricSearch.ugHeaders })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.text()
    }

    private static searchUltimateGuitar = async (artist: string, title: string) => {
        try {
            const query = artist ? `${title} ${artist}` : title
            const url = `https://www.ultimate-guitar.com/search.php?title=${encodeURIComponent(title)}&type=300`
            const html = await LyricSearch.ugFetch(url)
            const store = LyricSearch.parseUGStore(html)
            let results: any[] = store?.store?.page?.data?.results
            if (!Array.isArray(results)) return []

            results = results.filter((r: any) => r.type?.toLowerCase() !== "pro" && r.marketing_type === undefined)
            if (artist) {
                const artistRegex = new RegExp(artist, "gi")
                results = results.filter((r: any) => r.artist_name && artistRegex.test(r.artist_name))
            }

            return results.slice(0, 3).map((song: any) => LyricSearch.convertUltimateGuitarToResult(song, query))
        } catch (err) {
            console.error("Ultimate Guitar search error:", err)
            return []
        }
    }

    private static getUltimateGuitar = async (song: LyricSearchResult) => {
        try {
            const html = await LyricSearch.ugFetch(song.key)
            const store = LyricSearch.parseUGStore(html)
            const content: string = store?.store?.page?.data?.tab_view?.wiki_tab?.content
            if (content) return LyricSearch.decodeHtmlEntities(content.replace(/(\[\/ch\]|\[\/tab\]|\[tab\]|\[ch\])/gi, "").replace(/^[ \t]+/gm, ""))
            return ""
        } catch (err) {
            console.error(err)
            return ""
        }
    }

    private static convertUltimateGuitarToResult = (ultimateGuitarResult: any, originalQuery: string) => {
        return {
            source: "Ultimate Guitar",
            key: ultimateGuitarResult.tab_url || ultimateGuitarResult.url || "",
            artist: ultimateGuitarResult.artist_name || ultimateGuitarResult.artist || "",
            title: ultimateGuitarResult.song_name || ultimateGuitarResult.title || "",
            originalQuery
        } as LyricSearchResult
    }

    private static decodeHtmlEntities(text: string) {
        const namedEntities: Record<string, string> = {
            amp: "&",
            apos: "'",
            nbsp: " ",
            quot: '"',
            lt: "<",
            gt: ">",
            lsquo: "'",
            rsquo: "'",
            ldquo: '"',
            rdquo: '"',
            hellip: "...",
            ndash: "-",
            mdash: "-"
        }

        return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (_, entity: string) => {
            if (entity[0] === "#") {
                const codePoint = entity[1].toLowerCase() === "x" ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10)
                return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : _
            }

            return namedEntities[entity.toLowerCase()] || _
        })
    }

    // ref: http://stackoverflow.com/a/1293163/2343
    // This will parse a delimited string into an array of
    // arrays. The default delimiter is the comma, but this
    // can be overriden in the second argument.
    static csvToArray(strData: string, strDelimiter: string) {
        strDelimiter = strDelimiter || ","

        const objPattern = new RegExp("(\\" + strDelimiter + "|\\r?\\n|\\r|^)" + '(?:"([^"]*(?:""[^"]*)*)"|' + '([^"\\' + strDelimiter + "\\r\\n]*))", "gi")

        const arrData: string[][] = [[]]
        let arrMatches: RegExpExecArray | null = null
        while ((arrMatches = objPattern.exec(strData))) {
            const strMatchedDelimiter = arrMatches[1]
            if (strMatchedDelimiter.length && strMatchedDelimiter !== strDelimiter) {
                arrData.push([])
            }

            let strMatchedValue: string
            if (arrMatches[2]) strMatchedValue = arrMatches[2].replace(new RegExp('""', "g"), '"')
            else strMatchedValue = arrMatches[3]

            arrData[arrData.length - 1].push(strMatchedValue)
        }
        return arrData
    }
}

// ---------------------------------------------------------------- somun: ajudas da busca

function comLimite<T>(p: Promise<T>, ms = 8000, vazio: any = []): Promise<T> {
    return Promise.race([p.catch(() => vazio as T), new Promise<T>((resolve) => setTimeout(() => resolve(vazio as T), ms))])
}

// "ONE Sounds" = "ONE-Sounds"; sem acento, pontuação nem caixa
export function normalizar(texto: string) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
}

function palavras(texto: string) {
    return normalizar(texto).split(" ").filter(Boolean)
}

// quanto o resultado combina com o digitado (0 a ~2)
export function pontuar(query: string, r: { title: string; artist: string; source?: string }) {
    const q = normalizar(query)
    const t = normalizar(r.title.replace(/\(.*?\)/g, ""))
    const a = normalizar(r.artist)
    if (!q || !t) return 0
    let pontos = 0
    if (q === t || q === `${t} ${a}` || q === `${a} ${t}`) pontos += 1.5
    else if (q.includes(t) || t.includes(q)) pontos += 1
    const qp = palavras(query)
    const tp = new Set([...palavras(r.title), ...palavras(r.artist)])
    if (qp.length) pontos += qp.filter((w) => tp.has(w)).length / qp.length
    // o Letras também acha pelo trecho da letra: o que ele devolve conta mesmo sem combinar no nome
    if (r.source === "Letras") pontos += 0.6
    if (r.source === "LRCLIB") pontos += 0.3
    return pontos
}

export function artistasParecidos(a: string, b: string) {
    const pa = palavras(a).filter((w) => w.length >= 3)
    const pb = new Set(palavras(b).filter((w) => w.length >= 3))
    if (!pa.length || !pb.size) return true
    return pa.some((w) => pb.has(w))
}

const PALAVRAS_PT = ["de", "que", "eu", "tu", "meu", "teu", "minha", "tua", "nao", "senhor", "deus", "pai", "em", "com", "para", "pra", "voce", "nos", "seu", "sua", "da", "do", "e", "o", "a"]
export function pareceIngles(query: string) {
    if (/[áàâãéêíóôõúç]/i.test(query)) return false
    return !palavras(query).some((w) => PALAVRAS_PT.includes(w))
}
