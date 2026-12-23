// somun tela (23/12, escolha dela): dos 23 efeitos de fábrica ficam 12.
// - 4 passam por cima do slide (fundo transparente): continuam em Sobreposições › Efeitos.
// - 8 são fundos animados: saem de Sobreposições e aparecem na aba Fundos.
// Os outros 11 de fábrica são removidos (uma vez só; os que ela criar não são tocados).

import { get } from "svelte/store"
import { deletedDefaults, effects, special } from "../stores"
import { getDefaultEffects } from "./createData"

export const EFEITOS_POR_CIMA = ["spotlights", "rain", "fireworks", "bubbles"]
export const EFEITOS_FUNDO = ["ocean", "gradient_horizon", "gradient_ember", "gradient_bright", "gradient_calm", "gradient_cosmic", "gradient_joy", "gradient_lilac"]
const VERSAO = 1

export function organizarEfeitos() {
    if (get(special)?.somunEfeitos === VERSAO) return
    const fabrica: any = getDefaultEffects()
    const manter = [...EFEITOS_POR_CIMA, ...EFEITOS_FUNDO]
    const sair = Object.keys(fabrica).filter((id) => !manter.includes(id))

    effects.update((a: any) => {
        sair.forEach((id) => delete a[id])
        manter.forEach((id) => {
            if (!a[id] && fabrica[id]) a[id] = fabrica[id]
        })
        return a
    })
    deletedDefaults.update((a: any) => {
        const lista = new Set<string>([...(a.effects || []), ...sair])
        manter.forEach((id) => lista.delete(id))
        a.effects = [...lista]
        return a
    })
    special.update((a: any) => ({ ...a, somunEfeitos: VERSAO }))
}
