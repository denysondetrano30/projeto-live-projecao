// somun tela (23/12, escolha dela): nenhum efeito de fábrica fica.
// - Os 4 que passavam por cima do slide (Spotlights, Rain, Fireworks, Bubbles): ela pediu para tirar.
// - Deep, Love, Life e Cosmic viraram fundos nossos (aba Fundos, projetoLiveFundos.ts, estilo "malha").
// Os efeitos que ela mesma criar não são tocados. Roda uma vez só (special.somunEfeitos).

import { get } from "svelte/store"
import { deletedDefaults, effects, special } from "../stores"
import { getDefaultEffects } from "./createData"

const VERSAO = 2

export function organizarEfeitos() {
    if (get(special)?.somunEfeitos === VERSAO) return
    const sair = Object.keys(getDefaultEffects())

    effects.update((a: any) => {
        sair.forEach((id) => delete a[id])
        return a
    })
    deletedDefaults.update((a: any) => {
        a.effects = [...new Set<string>([...(a.effects || []), ...sair])]
        return a
    })
    special.update((a: any) => ({ ...a, somunEfeitos: VERSAO }))
}
