// somun (08/12, decisão dela): a pasta dos dados sai de Documentos\FreeShow e vira Documentos\somun tela.
// Roda uma vez, ao abrir, antes de qualquer arquivo de dados ser lido:
//  1. guarda uma cópia dos arquivos de configuração (pequenos: .json e .show) em
//     "somun tela\Antes da mudança de pasta", como segurança;
//  2. RENOMEIA a pasta (instantâneo e sem ocupar o dobro do disco — ela pode ter vídeos e gravações);
//  3. troca, dentro dos arquivos de dados (.json e .show, na pasta nova e na AppData), o caminho antigo
//     pelo novo, para as mídias que estão dentro da pasta continuarem achadas.
// Se algo falhar (um arquivo preso por outro programa, por exemplo), não muda nada e tenta na próxima vez.
// Pasta escolhida por ela em outro lugar (não chamada "FreeShow") não é tocada.

import fs from "fs"
import path from "path"

export const NOME_PASTA = "somun tela"
const NOME_ANTIGO = "FreeShow"
const COPIA = "Antes da mudança de pasta"
const TEXTO = [".json", ".show"]
const MAX = 200 * 1024 * 1024

function arquivosDeTexto(pasta: string, fora: string[] = []): string[] {
    const lista: string[] = []
    const andar = (p: string) => {
        let itens: fs.Dirent[] = []
        try {
            itens = fs.readdirSync(p, { withFileTypes: true })
        } catch {
            return
        }
        for (const it of itens) {
            const f = path.join(p, it.name)
            if (it.isDirectory()) {
                if (!fora.includes(it.name)) andar(f)
            } else if (TEXTO.includes(path.extname(it.name).toLowerCase())) lista.push(f)
        }
    }
    andar(pasta)
    return lista
}

// a barra invertida, sem escrever ela no código (evita confusão de escape)
const BARRA = String.fromCharCode(92)

// troca todas as vezes que "a" aparece (sem ligar para maiúsculas), só quando o caminho termina ali:
// seguido de barra, barra invertida ou aspas (assim "FreeShowX" não é tocado)
function trocarTodos(texto: string, a: string, n: string) {
    const baixo = texto.toLowerCase()
    const procura = a.toLowerCase()
    let saida = ""
    let de = 0
    let i = baixo.indexOf(procura)
    while (i >= 0) {
        const depois = texto[i + a.length]
        if (depois === BARRA || depois === "/" || depois === '"') {
            saida += texto.slice(de, i) + n
            de = i + a.length
        }
        i = baixo.indexOf(procura, i + a.length)
    }
    return saida + texto.slice(de)
}

// troca o caminho antigo pelo novo nos jeitos em que ele aparece num JSON: com a barra invertida dobrada
// (C:\Users\...) e com barra normal (C:/Users/...)
function trocarCaminhos(arquivo: string, antigo: string, novo: string) {
    try {
        if (fs.statSync(arquivo).size > MAX) return
        const texto = fs.readFileSync(arquivo, "utf8")
        const formas: [string, string][] = [
            [antigo.split(BARRA).join(BARRA + BARRA), novo.split(BARRA).join(BARRA + BARRA)],
            [antigo.split(BARRA).join("/"), novo.split(BARRA).join("/")]
        ]
        let saida = texto
        for (const [a, n] of formas) saida = trocarTodos(saida, a, n)
        if (saida !== texto) fs.writeFileSync(arquivo, saida, "utf8")
    } catch (err) {
        console.warn("[somun] pasta: não deu para corrigir", arquivo, err)
    }
}

export function moverPastaParaSomunTela(config: any, documentos: string, appData: string) {
    try {
        if (!documentos || config.get("plPastaSomun")) return
        const escolhida: string = config.get("dataPath") || ""
        const antigo = escolhida || path.join(documentos, NOME_ANTIGO)
        if (path.basename(antigo).toLowerCase() !== NOME_ANTIGO.toLowerCase()) {
            config.set("plPastaSomun", true)
            return
        }
        const novo = path.join(path.dirname(antigo), NOME_PASTA)
        if (!fs.existsSync(antigo)) {
            // instalação nova: nada para mudar
            if (escolhida) config.set("dataPath", novo)
            config.set("plPastaSomun", true)
            return
        }
        if (fs.existsSync(novo) && fs.readdirSync(novo).length) {
            console.warn("[somun] pasta: já existe", novo, "— a pasta antiga fica onde está")
            return
        }

        // 1. cópia de segurança dos arquivos de texto (fora os backups, que já são cópias)
        const copia = path.join(antigo, COPIA)
        const textos = arquivosDeTexto(antigo, ["Backups", COPIA])
        for (const f of textos) {
            const destino = path.join(copia, path.relative(antigo, f))
            fs.mkdirSync(path.dirname(destino), { recursive: true })
            fs.copyFileSync(f, destino)
        }
        const daAppData = arquivosDeTexto(appData).filter((f) => path.dirname(f) === appData)
        for (const f of daAppData) {
            const destino = path.join(copia, "AppData", path.basename(f))
            fs.mkdirSync(path.dirname(destino), { recursive: true })
            fs.copyFileSync(f, destino)
        }

        // 2. renomeia (se falhar, nada mudou)
        if (fs.existsSync(novo)) fs.rmdirSync(novo)
        fs.renameSync(antigo, novo)

        // 3. corrige os caminhos
        for (const f of arquivosDeTexto(novo, [COPIA])) trocarCaminhos(f, antigo, novo)
        for (const f of daAppData) trocarCaminhos(f, antigo, novo)

        config.set("dataPath", novo)
        config.set("plPastaSomun", true)
        console.info("[somun] pasta dos dados:", antigo, "->", novo)
    } catch (err) {
        console.error("[somun] pasta: não deu para mudar agora (tenta de novo na próxima vez)", err)
    }
}
