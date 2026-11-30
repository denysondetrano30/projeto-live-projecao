// somun tela (30/11): as partes das nossas Configurações (decididas por ela). Usam os ids antigos do
// FreeShow para que quem abre "Saídas" (ex.: o aviso de telão sem monitor) caia em "Telas".
import type { SettingsTabs } from "../../../../types/Tabs"

export const somunAbas: SettingsTabs[] = ["general", "display_settings", "audio", "connection", "files", "other"]

export const somunNomes: { [key: string]: string } = {
    general: "Geral",
    display_settings: "Telas",
    audio: "Som",
    connection: "Conexões",
    files: "Arquivos e cópias",
    other: "Avançado",
    profiles: "Perfis de acesso"
}
