// somun tela (08/12, decisão dela): Bíblia em português de padrão.
// A **Bíblia Livre** (Almeida 1819 atualizada; © 2018 Diego Santos, Mario Sérgio e Marco Teles; licença Creative
// Commons Atribuição 3.0 Brasil, obtida em eBible.org) vem dentro do app (public/somun/biblia-livre.fsb, sem
// internet; convertida por scripts/somun-biblia-livre.py) e vira a Bíblia escolhida. A **Nova Bíblia Viva aberta** (Biblica Open, CC BY-SA 4.0) entra como
// segunda opção, pela internet (API.Bible). As versões das igrejas (ARA, ARC, NVI, NAA...) têm dono e não vêm de
// fábrica; cada igreja importa a sua. Roda uma vez por instalação (special.plBibliaPadrao): se ela tirar a
// Bíblia Livre depois, ela não volta sozinha.

import { get } from "svelte/store"
import { scriptures, special } from "../stores"
import { setActiveScripture } from "../converters/bible"

export const ID_BIBLIA_LIVRE = "pl_biblia_livre"
export const NOVA_BIBLIA_VIVA = {
    name: "Nova Bíblia Viva (aberta)",
    api: true,
    id: "941380703fcb500c-01",
    copyright: "Biblica® Open Nova Bíblia Viva™ Copyright © 2007, 2010 by Biblica, Inc. Licença Creative Commons Atribuição-CompartilhaIgual 4.0."
}

export function garantirBibliaEmPortugues() {
    if (get(special)?.plBibliaPadrao) return

    // o arquivo é copiado de dentro do app para a pasta de Bíblias na primeira vez que for aberto
    // (electron/IPC/responsesMain.ts, loadScripture); aqui só entra na lista
    if (!get(scriptures)[ID_BIBLIA_LIVRE]) {
        scriptures.update((a) => {
            a[ID_BIBLIA_LIVRE] = { name: "Bíblia Livre", id: ID_BIBLIA_LIVRE } as any
            return a
        })
    }

    if (!Object.values(get(scriptures)).some((s: any) => s?.api && s?.id === NOVA_BIBLIA_VIVA.id)) {
        scriptures.update((a) => {
            a.pl_nova_biblia_viva = { ...NOVA_BIBLIA_VIVA } as any
            return a
        })
    }

    setActiveScripture(ID_BIBLIA_LIVRE)
    special.update((a) => {
        a.plBibliaPadrao = true
        return a
    })
    console.info("[somun] Bíblia Livre pronta e escolhida como padrão")
}
