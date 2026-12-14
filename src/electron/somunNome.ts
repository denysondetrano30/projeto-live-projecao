// somun tela (14/12, pedido dela): o programa deixa de se chamar "FreeShow" no Windows (nome do .exe,
// Gerenciador de Tarefas, firewall, barra de tarefas). Com o nome novo, o Electron passa a guardar as
// configurações em %APPDATA%\somun tela em vez de %APPDATA%\FreeShow; aqui a pasta antiga muda de nome
// para a nova antes de qualquer coisa ler as configurações (por isso é o primeiro import do index.ts),
// para ninguém perder músicas, cultos e ajustes. Se não der para mudar (pasta em uso), continua usando
// a antiga.

import { app } from "electron"
import { existsSync, readdirSync, renameSync, rmdirSync } from "fs"
import { basename, join } from "path"

try {
    const novo = app.getPath("userData")
    const antigo = join(app.getPath("appData"), "FreeShow")
    if (basename(novo) !== "FreeShow" && existsSync(antigo) && !existsSync(join(novo, "settings.json"))) {
        try {
            // o Electron pode já ter criado a pasta nova vazia
            if (existsSync(novo) && readdirSync(novo).length === 0) rmdirSync(novo)
            if (!existsSync(novo)) renameSync(antigo, novo)
            else app.setPath("userData", antigo)
        } catch (err) {
            console.warn("somun tela: não mudou a pasta de configurações, usando a antiga:", err)
            app.setPath("userData", antigo)
        }
    }
} catch (err) {
    console.warn("somun tela: pasta de configurações:", err)
}
