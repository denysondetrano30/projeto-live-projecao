// somun tela: a saída de som dividida (VS). Fica num arquivo só porque quem lê é o mapa de som do FreeShow
// (audioRoutingManager), que não deve depender do resto do VS.
import { writable } from "svelte/store"

// null = saída inteira (como sempre foi); 0 = igreja no lado esquerdo do cabo; 1 = no direito
export const ladoDaIgreja = writable<0 | 1 | null>(null)
