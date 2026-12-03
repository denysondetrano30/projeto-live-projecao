// somun tela — Configurações com Cancelar e Salvar, igual ao live (decisão dela, 02/12).
// Os ajustes continuam mudando na hora (é assim que o FreeShow funciona por baixo); ao abrir as
// Configurações guardamos uma foto dos ajustes, e o Cancelar volta para a foto. O Salvar só aceita.
// Sair das Configurações com mudança sem salvar mostra um aviso no topo (SomunTop) com Desfazer e Salvar.

import { get, writable, type Writable } from "svelte/store"
import { clone } from "../components/helpers/array"
import { audioRouting, autoOutput, autosave, cloudSyncData, disabledServers, driveData, groups, language, maxConnections, outputs, ports, profiles, serverData, special, styles, timeFormat, transitionData } from "../stores"
import { setLanguage } from "./language"

// lojas que as nossas Configurações mexem
const LOJAS: { [nome: string]: Writable<any> } = {
    audioRouting,
    autoOutput,
    autosave,
    cloudSyncData,
    disabledServers,
    driveData,
    groups,
    maxConnections,
    outputs,
    ports,
    profiles,
    serverData,
    special,
    styles,
    timeFormat,
    transitionData
}

let foto: { [nome: string]: any } | null = null

// saiu das Configurações sem Salvar nem Cancelar: o aviso do topo (SomunTop) pergunta
export const configPendente = writable(false)
let idiomaDaFoto = ""

// o que está no telão agora (out) e o estado de transmissão não são "ajuste": ficam fora da comparação
function semAoVivo(nome: string, valor: any) {
    if (nome !== "outputs" || !valor) return valor
    const copia = clone(valor)
    Object.values(copia).forEach((o: any) => {
        delete o.out
        if (o.webrtcData) delete o.webrtcData.streaming
        if (o.rtmpData) delete o.rtmpData.streaming
    })
    return copia
}

export function configIniciar() {
    // voltou às Configurações com mudança pendente: continua da mesma foto
    if (get(configPendente) && foto) {
        configPendente.set(false)
        return
    }
    configPendente.set(false)
    foto = {}
    Object.entries(LOJAS).forEach(([nome, loja]) => (foto![nome] = clone(get(loja))))
    idiomaDaFoto = get(language)
}

export function configMudou() {
    if (!foto) return false
    if (get(language) !== idiomaDaFoto) return true
    return Object.entries(LOJAS).some(([nome, loja]) => JSON.stringify(semAoVivo(nome, get(loja))) !== JSON.stringify(semAoVivo(nome, foto![nome])))
}

export function configSalvar() {
    foto = null
    configPendente.set(false)
}

export function configSaiu() {
    if (configMudou()) configPendente.set(true)
    else configSalvar()
}

export function configCancelar() {
    if (!foto) return
    const antes = foto
    foto = null
    configPendente.set(false)

    Object.entries(LOJAS).forEach(([nome, loja]) => {
        const agora = get(loja)
        if (JSON.stringify(semAoVivo(nome, agora)) === JSON.stringify(semAoVivo(nome, antes[nome]))) return

        if (nome === "outputs") {
            // volta os ajustes das telas, mas o que está no ar agora continua no ar
            const volta = clone(antes.outputs || {})
            Object.entries(volta).forEach(([id, o]: [string, any]) => {
                if (agora?.[id]?.out) o.out = agora[id].out
            })
            loja.set(volta)
            return
        }
        loja.set(clone(antes[nome]))
    })

    if (get(language) !== idiomaDaFoto) setLanguage(idiomaDaFoto)
}
