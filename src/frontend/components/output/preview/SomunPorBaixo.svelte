<script lang="ts">
    // somun tela — painel "por baixo da letra" (etapa 3 da tela única, 02/12), embaixo do Telão.
    // Fundo: miniatura + nome + X; nos fundos por código também Cor 1, Cor 2 e Brilho (= intensidade).
    // Máscara: nome da ativa + ligada/desligada. Decisão dela: só aparece com algo no ar.
    // O painel completo do fundo continua na aba Fundos (SomunPainelFundo).
    import { media, outputs, styles } from "../../../stores"
    import { ajustesDe, fundoNoTelao, mudarAjuste } from "../../../utils/projetoLiveFundos"
    import { idDoTelao } from "../../../utils/projetoLivePadroes"
    import { ativarMascara, telasDeMascara } from "../../drawer/mascaras/mascaras"
    import { encodeFilePath, loadThumbnail, mediaSize } from "../../helpers/media"
    import { clearBackground } from "../clear"

    // --- fundo ---
    $: fundo = fundoNoTelao($outputs)
    $: a = fundo ? ajustesDe(fundo.id, $media) : null
    $: ehSomun = fundo?.tipo === "somun"

    let miniatura = ""
    let miniaturaDe = ""
    $: if (fundo && !ehSomun && fundo.id !== miniaturaDe) carregarMiniatura(fundo.id)
    async function carregarMiniatura(caminho: string) {
        miniaturaDe = caminho
        miniatura = ""
        const t = await loadThumbnail(caminho, mediaSize.small)
        if (miniaturaDe === caminho) miniatura = t || ""
    }

    function muda(chave: "cor1" | "cor2" | "intensidade", valor: any) {
        if (fundo) mudarAjuste(fundo.id, chave, valor)
    }

    // --- máscara: telas com máscara ligada; a que foi desligada aqui continua na lista para religar ---
    let desligadas: { [tela: string]: string } = {}
    $: telas = telasDeMascara($outputs, $styles)
        .map((t) => {
            const ativa = t.o.mascaraAtiva || ""
            const id = ativa || desligadas[t.id] || ""
            const m = (t.o.mascaras || []).find((k: any) => k.id === id)
            return m ? { tela: t.id, nomeTela: t.nome, id, nome: m.nome, ligada: !!ativa } : null
        })
        .filter((t) => t !== null) as { tela: string; nomeTela: string; id: string; nome: string; ligada: boolean }[]
    $: variasTelas = telas.length > 1

    function alternarMascara(t: { tela: string; id: string; ligada: boolean }) {
        if (t.ligada) {
            desligadas = { ...desligadas, [t.tela]: t.id }
            ativarMascara(t.tela, "")
        } else {
            ativarMascara(t.tela, t.id)
            const { [t.tela]: _, ...resto } = desligadas
            desligadas = resto
        }
    }
</script>

{#if (fundo && a) || telas.length}
    <div class="porBaixo">
        {#if fundo && a}
            <div class="linha">
                <div class="mini" style={ehSomun ? `background: linear-gradient(135deg, ${a.cor1}, ${a.cor2});` : ""}>
                    {#if !ehSomun && miniatura}<img src={encodeFilePath(miniatura)} alt="" draggable="false" />{/if}
                </div>
                <div class="texto">
                    <small>Fundo</small>
                    <span class="nome" data-title={fundo.nome}>{fundo.nome}</span>
                </div>
                <button class="x" data-title="Tirar o fundo do telão" on:click={() => clearBackground(idDoTelao())}>✕</button>
            </div>
            {#if ehSomun}
                <div class="ajustes">
                    <label data-title="Cor 1"><input type="color" value={a.cor1} on:input={(e) => muda("cor1", e.currentTarget.value)} /></label>
                    <label data-title="Cor 2"><input type="color" value={a.cor2} on:input={(e) => muda("cor2", e.currentTarget.value)} /></label>
                    <label class="brilho">
                        <span>Brilho</span>
                        <input type="range" min="10" max="160" step="5" value={a.intensidade} on:input={(e) => muda("intensidade", Number(e.currentTarget.value))} />
                    </label>
                </div>
            {/if}
        {/if}

        {#each telas as t (t.tela)}
            <div class="linha">
                <div class="texto">
                    <small>Máscara{variasTelas ? ` · ${t.nomeTela}` : ""}</small>
                    <span class="nome" data-title={t.nome}>{t.nome}</span>
                </div>
                <button class="chave" class:ligada={t.ligada} data-title={t.ligada ? "Desligar a máscara (telão inteiro)" : "Ligar a máscara de novo"} on:click={() => alternarMascara(t)}>
                    {t.ligada ? "Ligada" : "Desligada"}
                </button>
            </div>
        {/each}
    </div>
{/if}

<style>
    .porBaixo {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: 8px;
        border: 1px solid #2a2a2a;
        background-color: #1c1c1c;
    }
    .linha {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }
    .mini {
        width: 54px;
        height: 30px;
        flex-shrink: 0;
        border-radius: 4px;
        overflow: hidden;
        background-color: #232323;
        border: 1px solid #3a3a3a;
    }
    .mini img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
    .texto {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
    }
    small {
        font-size: 0.72em;
        color: #8c8c8c;
        text-transform: uppercase;
        letter-spacing: 0.4px;
    }
    .nome {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 0.92em;
    }
    button {
        font-family: inherit;
        color: var(--text);
        background: transparent;
        cursor: pointer;
        border-radius: 6px;
        border: 1px solid #3a3a3a;
    }
    .x {
        width: 30px;
        height: 28px;
        flex-shrink: 0;
    }
    .x:hover {
        background-color: #2a2a2a;
    }
    .chave {
        flex-shrink: 0;
        padding: 4px 12px;
        font-size: 0.85em;
        color: #a8a8a8;
    }
    .chave.ligada {
        background-color: #f2f2f2;
        border-color: #f2f2f2;
        color: #141414;
    }
    .ajustes {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .ajustes input[type="color"] {
        width: 30px;
        height: 26px;
        padding: 0;
        border: 1px solid #3a3a3a;
        border-radius: 5px;
        background: none;
        cursor: pointer;
    }
    .brilho {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.82em;
        color: #a8a8a8;
    }
    .brilho input {
        flex: 1;
        accent-color: #f2f2f2;
    }
</style>
