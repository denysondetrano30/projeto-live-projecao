// somun (08/12): a versão que aparece para ela é o número do instalador do somun (ex.: "versão 283"), não a
// versão do FreeShow por baixo. Sem instalador (modo de desenvolvimento): "versão de teste".
import { writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { requestMain } from "../IPC/main"

export const versaoSomun = writable("")
let pedida = false
export function carregarVersaoSomun() {
    if (pedida) return
    pedida = true
    requestMain(Main.PROJETO_LIVE_UPDATE_STATE, undefined, (estado: any) => {
        versaoSomun.set(estado?.instalada ? "versão " + estado.instalada : "versão de teste")
    })
}
