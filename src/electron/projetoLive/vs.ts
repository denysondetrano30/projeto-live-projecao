// somun tela: VS (playback) — a parte do disco.
//
// Tudo fica em <pasta de dados do FreeShow>/VS Projeto Live/:
//   vs.json            o que cada música tem (faixas, volumes, para onde vai, marcas da letra)
//   <vs>/<faixa>.<ext> a cópia do arquivo original (o original pode ser apagado do lugar de onde veio)
//   <vs>/<faixa>.pcm   o som já aberto (48 kHz, 16 bits), lido aos pedaços na hora de tocar
//
// O .pcm existe para as faixas tocarem coladas uma na outra: na hora do culto o computador só lê pedaços
// iguais de cada faixa, sem abrir mp3. Ele é grande e pode ser refeito, então some se passar muito tempo
// sem uso; o original nunca é apagado sozinho.

import fs from "fs"
import path from "path"
import { pipeline } from "stream/promises"
import yauzl from "yauzl"
import { createFolder, getDataFolderRoot } from "../utils/files"

const PASTA = "VS Projeto Live"
const ESTADO = "vs.json"
const EXTENSOES = [".wav", ".mp3", ".m4a", ".aac", ".flac", ".ogg", ".opus"]
const DIAS_SEM_USO = 45

export type VsImportado = { ok: true; arquivos: { id: string; nome: string; arquivo: string }[] } | { ok: false; erro: "sem_som" | "zip" | "disco"; detalhe?: string }

function raiz() {
    return createFolder(path.join(getDataFolderRoot(), PASTA))
}

// só letras e números: o id vira nome de pasta e de arquivo
function limpo(id: string) {
    const ok = String(id || "").replace(/[^A-Za-z0-9_-]/g, "")
    if (!ok) throw new Error("id vazio")
    return ok
}
function pastaDo(vsId: string) {
    return path.join(raiz(), limpo(vsId))
}
function arquivoPcm(vsId: string, faixaId: string) {
    return path.join(pastaDo(vsId), limpo(faixaId) + ".pcm")
}

export function vsCarregar(): any {
    const arquivo = path.join(raiz(), ESTADO)
    for (const nome of [arquivo, arquivo + ".bak"]) {
        try {
            if (!fs.existsSync(nome)) continue
            const dados = JSON.parse(fs.readFileSync(nome, "utf8"))
            if (dados && typeof dados === "object" && dados.vs) return dados
        } catch (err) {
            console.error("somun VS: não deu para ler", nome, err)
        }
    }
    return { vs: {} }
}

export function vsSalvar(estado: any) {
    try {
        const arquivo = path.join(raiz(), ESTADO)
        const temp = arquivo + ".tmp"
        fs.writeFileSync(temp, JSON.stringify(estado, null, 1))
        // guarda o anterior: se a luz cair no meio, a lista de VS não se perde
        if (fs.existsSync(arquivo)) fs.copyFileSync(arquivo, arquivo + ".bak")
        fs.renameSync(temp, arquivo)
    } catch (err) {
        console.error("somun VS: não deu para salvar vs.json", err)
    }
}

const ehSom = (nome: string) => EXTENSOES.includes(path.extname(nome).toLowerCase()) && !path.basename(nome).startsWith("._") && !/(^|[\\/])__MACOSX[\\/]/.test(nome)

function abrirZip(zip: string, aoAchar: (nome: string, abrir: () => Promise<NodeJS.ReadableStream>) => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
        yauzl.open(zip, { lazyEntries: true }, (err, arquivo) => {
            if (err || !arquivo) return reject(err || new Error("zip"))
            const falhou = (e: unknown) => {
                arquivo.close()
                reject(e instanceof Error ? e : new Error(String(e)))
            }
            arquivo.on("error", falhou)
            arquivo.on("end", () => resolve())
            arquivo.on("entry", (item: yauzl.Entry) => {
                if (/\/$/.test(item.fileName) || !ehSom(item.fileName)) return arquivo.readEntry()
                const abrir = () => new Promise<NodeJS.ReadableStream>((ok, erro) => arquivo.openReadStream(item, (e, s) => (e || !s ? erro(e || new Error("zip")) : ok(s))))
                aoAchar(item.fileName, abrir).then(() => arquivo.readEntry(), falhou)
            })
            arquivo.readEntry()
        })
    })
}

// Copia para a pasta do VS os arquivos escolhidos (os que estão dentro de um .zip saem de lá).
export async function vsImportar(dados: { vsId: string; caminhos: string[] }): Promise<VsImportado> {
    const arquivos: { id: string; nome: string; arquivo: string }[] = []
    const marca = Date.now().toString(36)
    let etapa: "zip" | "disco" = "disco"
    try {
        const pasta = createFolder(pastaDo(dados.vsId))
        const novo = (nome: string) => {
            const id = `${marca}${arquivos.length}`
            const arquivo = path.join(pasta, id + path.extname(nome).toLowerCase())
            arquivos.push({ id, nome, arquivo })
            return arquivo
        }
        const caminhos = [...dados.caminhos].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }))
        for (const caminho of caminhos) {
            if (path.extname(caminho).toLowerCase() === ".zip") {
                etapa = "zip"
                await abrirZip(caminho, async (nome, abrir) => pipeline(await abrir(), fs.createWriteStream(novo(nome))))
                etapa = "disco"
            } else if (ehSom(caminho)) await fs.promises.copyFile(caminho, novo(caminho))
        }
    } catch (err) {
        await vsApagar({ vsId: dados.vsId, faixas: arquivos.map((a) => a.id) })
        const detalhe = String(err)
        return { ok: false, erro: /ENOSPC|EACCES|EPERM/.test(detalhe) ? "disco" : etapa, detalhe }
    }
    if (!arquivos.length) return { ok: false, erro: "sem_som" }
    return { ok: true, arquivos }
}

// Grava um pedaço do som aberto. O arquivo só vale com o nome final: se fechar no meio, não sobra meio VS.
export async function vsGravar(dados: { vsId: string; faixaId: string; inicio: number; bytes: Uint8Array; fim: boolean }): Promise<boolean> {
    const final = arquivoPcm(dados.vsId, dados.faixaId)
    const temp = final + ".part"
    try {
        const arquivo = await fs.promises.open(temp, dados.inicio === 0 ? "w" : "r+")
        try {
            await arquivo.write(dados.bytes, 0, dados.bytes.byteLength, dados.inicio)
        } finally {
            await arquivo.close()
        }
        if (dados.fim) await fs.promises.rename(temp, final)
        return true
    } catch (err) {
        console.error("somun VS: não deu para gravar", err)
        await fs.promises.rm(temp, { force: true }).catch(() => {})
        return false
    }
}

const abertos = new Map<string, fs.promises.FileHandle>()
async function aberto(arquivo: string) {
    const ja = abertos.get(arquivo)
    if (ja) return ja
    const novo = await fs.promises.open(arquivo, "r")
    const outro = abertos.get(arquivo)
    if (outro) {
        await novo.close()
        return outro
    }
    abertos.set(arquivo, novo)
    return novo
}
async function fechar(filtro: (arquivo: string) => boolean) {
    for (const [arquivo, h] of [...abertos.entries()]) {
        if (!filtro(arquivo)) continue
        abertos.delete(arquivo)
        await h.close().catch(() => {})
    }
}

// O mesmo pedaço de todas as faixas, de uma vez. Faixa mais curta que a música devolve o que tiver.
export async function vsLer(dados: { vsId: string; faixas: { id: string; canais: number }[]; quadro: number; quadros: number }): Promise<(Uint8Array | null)[]> {
    return Promise.all(
        dados.faixas.map(async (f) => {
            try {
                const arquivo = await aberto(arquivoPcm(dados.vsId, f.id))
                const bytes = new Uint8Array(dados.quadros * f.canais * 2)
                const { bytesRead } = await arquivo.read(bytes, 0, bytes.byteLength, dados.quadro * f.canais * 2)
                return bytesRead === bytes.byteLength ? bytes : bytes.slice(0, bytesRead)
            } catch (err) {
                console.error("somun VS: não deu para ler", f.id, err)
                return null
            }
        })
    )
}

// Quais faixas já estão abertas e inteiras (e marca que foram usadas agora).
export function vsProntas(dados: { vsId: string; faixas: { id: string; bytes: number }[] }): boolean[] {
    return dados.faixas.map((f) => {
        try {
            const arquivo = arquivoPcm(dados.vsId, f.id)
            if (fs.statSync(arquivo).size !== f.bytes) return false
            const agora = new Date()
            fs.utimesSync(arquivo, agora, agora)
            return true
        } catch {
            return false
        }
    })
}

// Sem "faixas": apaga o VS inteiro. Só dentro da pasta dos VS.
export async function vsApagar(dados: { vsId: string; faixas?: string[] }) {
    const pasta = pastaDo(dados.vsId)
    try {
        await fechar((a) => a.startsWith(pasta + path.sep))
        if (!dados.faixas) return fs.rmSync(pasta, { recursive: true, force: true })
        if (!fs.existsSync(pasta)) return
        const ids = dados.faixas.map(limpo)
        fs.readdirSync(pasta)
            .filter((nome) => ids.includes(nome.split(".")[0]))
            .forEach((nome) => fs.rmSync(path.join(pasta, nome), { force: true }))
    } catch (err) {
        console.error("somun VS: não deu para apagar", err)
    }
}

// Ao abrir o programa: tira o som aberto que não é usado há muito tempo (o original fica).
export function vsFaxina(agora = Date.now()) {
    try {
        const dentro = path.join(getDataFolderRoot(), PASTA)
        if (!fs.existsSync(dentro)) return
        for (const pasta of fs.readdirSync(dentro, { withFileTypes: true })) {
            if (!pasta.isDirectory()) continue
            const caminho = path.join(dentro, pasta.name)
            for (const nome of fs.readdirSync(caminho)) {
                const arquivo = path.join(caminho, nome)
                const parado = agora - fs.statSync(arquivo).mtimeMs > DIAS_SEM_USO * 86400000
                if (nome.endsWith(".pcm.part") || (nome.endsWith(".pcm") && parado)) fs.rmSync(arquivo, { force: true })
            }
        }
    } catch (err) {
        console.error("somun VS: faxina", err)
    }
}
