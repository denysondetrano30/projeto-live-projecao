// somun tela (10/12, decisão dela): sincronização pela CONTA DO SOMUN (Firebase da igreja), no lugar da
// ChurchApps. O motor de sincronização do FreeShow (syncManager.ts) junta tudo num .zip (músicas, cultos,
// fundos, configurações) e decide o que vale (o mais recente). Aqui só guardamos e buscamos esse .zip.
//
// No Firestore (plano grátis, sem Storage): coleção "telaSync", tudo com owner = uid da conta.
//   telaSync/<uid>__<arquivo>            { owner, md5, tamanho, partes, em }   (arquivo = current | previous)
//   telaSync/<uid>__<arquivo>__<md5>__<i> { owner, dados (bytes, até 700 KB) }
// As partes levam o md5 no nome: quem lê no meio de um envio continua lendo as partes antigas inteiras.
// Vídeos e imagens NÃO vão por aqui: vão pela pasta do Google Drive (pasta de mídias da sincronização).

import { app } from "electron"
import crypto from "crypto"
import fs from "fs"
import path from "path"
import { PL_FIREBASE, plFirebaseToken } from "../projetoLive/firebase"

const PARTE = 700 * 1024
const POR_ENVIO = 8

let conta: { uid: string; refreshToken: string } | null = null
export function setSomunSyncAccount(uid: string, refreshToken: string) {
    if (uid && refreshToken) conta = { uid, refreshToken }
}

function base() {
    return `projects/${PL_FIREBASE.projectId}/databases/(default)/documents/telaSync/`
}
function url(docPath: string) {
    return `https://firestore.googleapis.com/v1/${base()}${docPath}`
}

async function token(): Promise<string | null> {
    if (!conta) return null
    const auth = await plFirebaseToken(conta.refreshToken)
    return auth.ok ? auth.token : null
}

async function pedir(method: string, endereco: string, tk: string, body?: any) {
    const response = await fetch(endereco, {
        method,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + tk },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(60000)
    })
    const answer: any = await response.json().catch(() => ({}))
    return { status: response.status, answer }
}

type Meta = { md5: string; tamanho: number; partes: number; em: number }

function lerMeta(fields: any): Meta | null {
    if (!fields?.md5?.stringValue) return null
    return {
        md5: fields.md5.stringValue,
        tamanho: Number(fields.tamanho?.integerValue || 0),
        partes: Number(fields.partes?.integerValue || 0),
        em: Number(fields.em?.integerValue || 0)
    }
}

class SomunSyncManager {
    async hasValidConnection() {
        return !!(await token())
    }

    async getTeams(): Promise<{ id: string; churchId: string; name: string }[]> {
        if (!conta) return []
        return [{ id: conta.uid, churchId: conta.uid, name: "conta do somun" }]
    }

    private async meta(uid: string, arquivo: string, tk: string): Promise<Meta | null> {
        const { status, answer } = await pedir("GET", url(`${uid}__${arquivo}`), tk)
        if (status !== 200) return null
        return lerMeta(answer.fields)
    }

    async existingData(_churchId: string, teamId: string) {
        const tk = await token()
        if (!tk) return false
        return !!(await this.meta(teamId, "current", tk))
    }

    private cachePath(uid: string, arquivo: string) {
        return path.join(app.getPath("userData"), "cloud-cache", `somun-${uid}-${arquivo}.zip`)
    }

    // Baixa o .zip para outputFolderPath (ou usa a cópia guardada, se não mudou). null = ainda não existe.
    async getData(_churchId: string, teamId: string, outputFolderPath: string, fileName = "current.zip"): Promise<string | null> {
        const arquivo = fileName.replace(/\.zip$/, "")
        const tk = await token()
        if (!tk) throw new Error("Conta do somun indisponível")
        const meta = await this.meta(teamId, arquivo, tk)
        if (!meta) return null

        const cache = this.cachePath(teamId, arquivo)
        if (fs.existsSync(cache)) {
            const atual = crypto.createHash("md5").update(await fs.promises.readFile(cache)).digest("hex")
            if (atual === meta.md5) return cache
        }

        const pedacos: Buffer[] = []
        for (let i = 0; i < meta.partes; i++) {
            const { status, answer } = await pedir("GET", url(`${teamId}__${arquivo}__${meta.md5}__${i}`), tk)
            if (status !== 200 || !answer.fields?.dados?.bytesValue) throw new Error("Parte da sincronização faltando")
            pedacos.push(Buffer.from(answer.fields.dados.bytesValue, "base64"))
        }
        const tudo = Buffer.concat(pedacos)
        if (crypto.createHash("md5").update(tudo).digest("hex") !== meta.md5) throw new Error("Sincronização incompleta")

        fs.mkdirSync(outputFolderPath, { recursive: true })
        const destino = path.join(outputFolderPath, fileName)
        await fs.promises.writeFile(destino, tudo)
        fs.mkdirSync(path.dirname(cache), { recursive: true })
        await fs.promises.copyFile(destino, cache)
        return destino
    }

    async uploadData(teamId: string, filePath: string, fileName = "current.zip"): Promise<boolean> {
        try {
            const arquivo = fileName.replace(/\.zip$/, "")
            const tk = await token()
            if (!tk || !conta) return false
            const tudo = await fs.promises.readFile(filePath)
            const md5 = crypto.createHash("md5").update(tudo).digest("hex")
            const antes = await this.meta(teamId, arquivo, tk)
            if (antes?.md5 === md5) return true

            const partes: Buffer[] = []
            for (let i = 0; i < tudo.length; i += PARTE) partes.push(tudo.subarray(i, i + PARTE))
            if (!partes.length) partes.push(Buffer.alloc(0))

            const commit = `https://firestore.googleapis.com/v1/projects/${PL_FIREBASE.projectId}/databases/(default)/documents:commit`
            // 1) as partes novas
            for (let i = 0; i < partes.length; i += POR_ENVIO) {
                const writes = partes.slice(i, i + POR_ENVIO).map((parte, j) => ({
                    update: {
                        name: base() + `${teamId}__${arquivo}__${md5}__${i + j}`,
                        fields: { owner: { stringValue: conta!.uid }, dados: { bytesValue: parte.toString("base64") } }
                    }
                }))
                const { status } = await pedir("POST", commit, tk, { writes })
                if (status !== 200) return false
            }
            // 2) a ficha aponta para elas
            const meta = {
                update: {
                    name: base() + `${teamId}__${arquivo}`,
                    fields: {
                        owner: { stringValue: conta.uid },
                        md5: { stringValue: md5 },
                        tamanho: { integerValue: String(tudo.length) },
                        partes: { integerValue: String(partes.length) },
                        em: { integerValue: String(Date.now()) }
                    }
                }
            }
            const { status } = await pedir("POST", commit, tk, { writes: [meta] })
            if (status !== 200) return false
            // 3) as partes velhas saem
            if (antes && antes.md5 !== md5) {
                const deletes = Array.from({ length: antes.partes }, (_, i) => ({ delete: base() + `${teamId}__${arquivo}__${antes.md5}__${i}` }))
                for (let i = 0; i < deletes.length; i += 100) await pedir("POST", commit, tk, { writes: deletes.slice(i, i + 100) }).catch(() => null)
            }

            const cache = this.cachePath(teamId, arquivo)
            fs.mkdirSync(path.dirname(cache), { recursive: true })
            await fs.promises.copyFile(filePath, cache)
            return true
        } catch (err) {
            console.error("somun: falha ao enviar a sincronização:", err)
            return false
        }
    }

    async getBackup(churchId: string, teamId: string, outputFolderPath: string): Promise<string | null> {
        return await this.getData(churchId, teamId, outputFolderPath, "previous.zip")
    }

    async getBackupModified(_churchId: string, teamId: string): Promise<number> {
        const tk = await token()
        if (!tk) return 0
        return (await this.meta(teamId, "previous", tk))?.em || 0
    }

    async uploadBackup(teamId: string, filePath: string): Promise<boolean> {
        return await this.uploadData(teamId, filePath, "previous.zip")
    }
}

let manager: SomunSyncManager | null = null
export function getSomunSyncManager() {
    if (!manager) manager = new SomunSyncManager()
    return manager
}
