// somun tela (23/12, decisões dela): a música ambiente (Spotify ou o que o Windows estiver tocando) se cuida sozinha.
// - Entrou o louvor (o 1º slide de uma música no Telão): esmaece e pausa.
// - Entrou qualquer outra fonte com som no tela (vídeo com som, YouTube, áudio, metrônomo): pausa na hora.
// - Nunca volta sozinha: o operador dá play.
// Só age na passagem (quando a coisa entra), então dar play de novo durante o louvor não é desfeito.

import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { requestMain } from "../IPC/main"
import { _show } from "../components/helpers/shows"
import { fadePause, spotifyIsFading } from "../components/output/preview/SpotifyManager"
import { outputs, playingAudio, playingMetronome, playingVideos } from "../stores"
import { slideEhImagem } from "./somunCamadas"
import { idDoTelao } from "./projetoLivePadroes"

let ligado = false
let louvorAntes = ""
let somAntes = false

// o slide no Telão é de uma música (louvor)? Bíblia, apresentação e slide só de imagem não contam.
function louvorNoAr(todas: any): string {
    const s = todas?.[idDoTelao()]?.out?.slide
    if (!s?.id || s.id === "temp" || s.type === "pdf" || s.type === "ppt") return ""
    try {
        const categoria = _show(s.id).get("category") || ""
        if (categoria && categoria !== "song") return ""
    } catch {
        return ""
    }
    if (slideEhImagem({ slide: s })) return ""
    return s.id
}

function outraFonteComSom(): boolean {
    if (Object.keys(get(playingAudio) || {}).length) return true
    if (get(playingMetronome)) return true
    return (get(playingVideos) || []).some((v: any) => v?.isOnline || (v?.audio && !v.audio.muted && !v.audio.paused))
}

async function tocando(): Promise<boolean> {
    const estado: any = await requestMain(Main.SPOTIFY_GET_STATE).catch(() => null)
    return !!estado?.isPlaying
}

async function pausar(esmaecer: boolean) {
    if (get(spotifyIsFading) || !(await tocando())) return
    if (esmaecer) await fadePause()
    else await requestMain(Main.SPOTIFY_COMMAND, { command: "pause" } as any)
}

export function somunAmbienteStart() {
    if (ligado) return
    ligado = true

    outputs.subscribe((todas) => {
        const agora = louvorNoAr(todas)
        // entrou uma música nova no Telão
        if (agora && agora !== louvorAntes) pausar(true)
        louvorAntes = agora
    })

    const verSom = () => {
        const agora = outraFonteComSom()
        if (agora && !somAntes) pausar(false)
        somAntes = agora
    }
    playingAudio.subscribe(verSom)
    playingMetronome.subscribe(verSom)
    playingVideos.subscribe(() => setTimeout(verSom, 300))
}
