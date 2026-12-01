// somun tela (30/11): nomes sem "OBS" (regra dela). Renomeia, ao abrir, as saídas e os estilos que
// ficaram salvos com o nome antigo. Chamado pelo topo (SomunTop) quando as saídas carregam.
import { get } from "svelte/store"
import { outputs, styles } from "../stores"

const SAIDAS: { [id: string]: [string, string] } = {
    pl_transmissao: ["Transmissão (OBS)", "Transmissão"],
    pl_transmissao_vertical: ["Transmissão vertical (OBS)", "Transmissão vertical"]
}
const ESTILOS: { [id: string]: [string, string] } = {
    pl_transmissao_estilo: ["Transmissão (OBS)", "Transmissão"],
    pl_vertical: ["Vertical (OBS)", "Vertical"]
}

export function renomearSemObs() {
    const outs: any = get(outputs) || {}
    if (Object.entries(SAIDAS).some(([id, [velho]]) => outs[id]?.name === velho)) {
        outputs.update((a: any) => {
            Object.entries(SAIDAS).forEach(([id, [velho, novo]]) => {
                if (a[id]?.name === velho) a[id].name = novo
            })
            return a
        })
    }
    const sts: any = get(styles) || {}
    if (Object.entries(ESTILOS).some(([id, [velho]]) => sts[id]?.name === velho)) {
        styles.update((a: any) => {
            Object.entries(ESTILOS).forEach(([id, [velho, novo]]) => {
                if (a[id]?.name === velho) a[id].name = novo
            })
            return a
        })
    }
}
