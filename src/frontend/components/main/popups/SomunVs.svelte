<script lang="ts">
    // somun tela: VS (playback) da música — faixas, para onde vai cada uma e onde a letra entra.
    // Desenho 19, aprovado por ela em 29/12. O que toca e o que é guardado está em utils/somunVs.ts.
    import { onDestroy, onMount } from "svelte"
    import { Main } from "../../../../types/IPC/Main"
    import { ToMain } from "../../../../types/IPC/ToMain"
    import { destroyMain, receiveToMain, sendMain } from "../../../IPC/main"
    import { activeShow, popupData, showsCache } from "../../../stores"
    import { deixarPronto, irParaNoVs, marcarAqui, mudarFaixa, mudarSaida, mudarVs, pararVs, porVs, slidesDaMusica, tirarVs, tocarVs, vsAbrindo, vsAviso, vsCarregar, vsDaMusica, vsEstado, vsTocando } from "../../../utils/somunVs"
    import { desenhoDoSom, duracaoDoVs, parteEm, partesDoVs, proximoSlide, relogio, separarLados, vaiParaOsFones, VS_EXTENSOES, type VsDestino, type VsFaixa } from "../../../utils/somunVsLogica"
    import { uid } from "uid"

    const showId: string = $popupData?.showId || $activeShow?.id || ""
    $: nome = $showsCache[showId]?.name || ""
    $: vs = vsDaMusica(showId, $vsEstado)
    $: duracao = vs ? duracaoDoVs(vs) : 0
    $: toca = !!vs && $vsTocando?.vsId === vs.id
    $: outraTocando = $vsTocando && !toca ? $vsTocando.nome : ""
    $: posicao = toca ? $vsTocando?.posicao || 0 : 0

    onMount(async () => {
        vsAviso.set("")
        await vsCarregar()
        const atual = vsDaMusica(showId)
        if (atual) deixarPronto(atual)
    })

    // --- pôr os arquivos ---
    const PICK_ID = "somun_vs_arquivos"
    const ouvinte = receiveToMain(ToMain.OPEN_FILE2, (data: any) => {
        if (data?.id !== PICK_ID || !data.files?.length) return
        porVs(showId, data.files.map((f: any) => (typeof f === "string" ? f : f?.path)).filter(Boolean))
    })
    onDestroy(() => destroyMain(ouvinte))
    function escolher() {
        maisAberto = false
        sendMain(Main.OPEN_FILE, { channel: "MEDIA", id: PICK_ID, title: "Faixas do VS", filter: { name: "Som ou .zip", extensions: VS_EXTENSOES }, multiple: true })
    }
    let emCima = false
    function soltar(e: DragEvent) {
        emCima = false
        const caminhos = [...(e.dataTransfer?.files || [])].map((f) => (window as any).api.showFilePath(f)).filter(Boolean)
        if (caminhos.length) porVs(showId, caminhos)
    }

    // --- a letra ---
    $: slides = $showsCache[showId] ? slidesDaMusica(showId) : []
    $: temLetra = slides.some((s) => s.texto)
    $: partes = vs ? partesDoVs(vs.marcas, slides) : []
    $: parteAtual = toca ? parteEm(partes, posicao) : -1
    $: proximo = vs && toca ? proximoSlide(vs.marcas, slides, posicao) : null
    $: nomeDoProximo = proximo ? proximo.parte || `“${proximo.texto.slice(0, 24)}${proximo.texto.length > 24 ? "…" : ""}”` : ""
    function limparMarcas() {
        if (vs) mudarVs(vs.id, (a) => (a.marcas = []))
    }

    const BARRAS = 220
    $: desenho = vs ? desenhoDoSom(vs, BARRAS) : []
    let trilho: HTMLElement
    function clicarNoSom(e: MouseEvent) {
        if (outraTocando) return
        const caixa = trilho.getBoundingClientRect()
        irParaNoVs(showId, Math.min(0.999, Math.max(0, (e.clientX - caixa.left) / caixa.width)) * duracao)
    }

    // --- faixas ---
    let confirmar = "" // faixa que ela quer mandar para a igreja e parece Click ou Guia
    let menu = ""
    let renomeando = ""
    function mandar(f: VsFaixa, destino: VsDestino, certeza = false) {
        if (!vs || f.destino === destino) return
        if (destino === "igreja" && !certeza && vaiParaOsFones(f.nome)) {
            confirmar = f.id
            return
        }
        confirmar = ""
        mudarFaixa(vs.id, f.id, { destino })
    }
    function volume(f: VsFaixa, e: any) {
        if (vs) mudarFaixa(vs.id, f.id, { volume: Number(e.target.value) })
    }
    function renomear(f: VsFaixa, e: any) {
        const novo = e.target.value.trim()
        if (vs && novo) mudarFaixa(vs.id, f.id, { nome: novo })
        renomeando = ""
    }
    function separar(f: VsFaixa) {
        menu = ""
        if (vs) mudarVs(vs.id, (a) => (a.faixas = separarLados(a.faixas, f.id, uid(8))))
    }
    const foco = (no: HTMLInputElement) => {
        no.focus()
        no.select()
    }

    // --- o resto ---
    let maisAberto = false
    let tirando = false
    let mudandoSaida = false
    $: dividida = $vsEstado.saida.dividida
    $: ladoIgreja = $vsEstado.saida.trocarLados ? "direito" : "esquerdo"
    $: ladoFones = $vsEstado.saida.trocarLados ? "esquerdo" : "direito"
    $: temFones = !!vs?.faixas.some((f) => f.destino === "fones")

    function fecharMenus(e: MouseEvent) {
        if (!(e.target as HTMLElement).closest(".comMenu")) {
            menu = ""
            maisAberto = false
            tirando = false
        }
    }
</script>

<svelte:window on:mousedown={fecharMenus} />

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="janela" class:emCima on:dragover|preventDefault|stopPropagation={() => (emCima = true)} on:dragleave={() => (emCima = false)} on:drop|preventDefault|stopPropagation={soltar}>
    {#if $vsAviso}<p class="aviso">{$vsAviso}</p>{/if}

    {#if $vsAbrindo}
        <div class="meio">
            <h3>{$vsAbrindo.total ? `Abrindo o som: ${Math.min($vsAbrindo.feitas + 1, $vsAbrindo.total)} de ${$vsAbrindo.total}` : "Copiando os arquivos…"}</h3>
            <div class="progresso"><i style="width: {$vsAbrindo.total ? ($vsAbrindo.feitas / $vsAbrindo.total) * 100 : 0}%;" /></div>
            <p>Só na primeira vez. Depois a música toca na hora, sem internet.</p>
        </div>
    {:else if !vs}
        <div class="meio vazio">
            <h3>{nome}</h3>
            <p>Escolha as faixas do VS, uma música pronta ou um .zip. Também dá para arrastar os arquivos até aqui.</p>
            <button class="b claro" on:click={escolher}>Escolher arquivos</button>
        </div>
    {:else}
        <div class="topo">
            <div class="nome">
                <h3>{nome}</h3>
                <small>{[vs.tom, vs.bpm ? `${vs.bpm} BPM` : "", relogio(duracao), vs.faixas.length > 1 ? `${vs.faixas.length} faixas` : "1 faixa", vs.origem ? "veio do Diretor" : ""].filter(Boolean).join(" · ")}</small>
            </div>
            {#if outraTocando}
                <small>{outraTocando} está tocando. Pare antes de ouvir esta.</small>
            {/if}
            <button class="b claro ouvir" disabled={!!outraTocando} on:mousedown|preventDefault on:click={() => (toca ? pararVs() : tocarVs(showId))}>
                <i class={toca ? "quadrado" : "seta"} />{toca ? `Parar ${relogio(posicao)}` : "Ouvir"}
            </button>
            <div class="comMenu">
                <button class="b" aria-label="Mais opções do VS" on:click={() => (maisAberto = !maisAberto)}>⋯</button>
                {#if maisAberto}
                    <div class="menu">
                        <button disabled={toca} on:click={escolher}>Trocar o VS…</button>
                        {#if tirando}
                            <button
                                class="perigo"
                                on:click={() => {
                                    maisAberto = tirando = false
                                    if (vs) tirarVs(vs.id)
                                }}>Tirar mesmo? As faixas e as marcas somem</button
                            >
                        {:else}
                            <button on:click={() => (tirando = true)}>Tirar o VS desta música</button>
                        {/if}
                    </div>
                {/if}
            </div>
        </div>

        <div class="painel">
            <div class="linha">
                <div class="nome">
                    <b>A letra acompanha o VS</b>
                    <small>
                        {#if !temLetra}Esta música não tem letra no tela.
                        {:else if !vs.marcas.length}Aperte Ouvir e, quando cada slide entrar, aperte "Começa aqui". Depois a letra troca sozinha.
                        {:else if toca && !proximo}Todos os slides estão marcados.
                        {:else}Para acertar um ponto, ouça de novo aquele trecho e aperte "Começa aqui".{/if}
                    </small>
                </div>
                {#if temLetra}
                    {#if vs.marcas.length}<button class="b fino" on:click={limparMarcas}>Limpar marcas</button>{/if}
                    <button class="b" class:claro={toca && proximo} disabled={!toca || !proximo} on:mousedown|preventDefault on:click={() => vs && proximo && marcarAqui(vs.id, proximo)}>Começa aqui{nomeDoProximo ? `: ${nomeDoProximo}` : ""}</button>
                    <button class="liga" class:on={vs.acompanha} role="switch" aria-checked={vs.acompanha} aria-label="A letra acompanha o VS" on:click={() => vs && mudarVs(vs.id, (a) => (a.acompanha = !a.acompanha))}><i /></button>
                {/if}
            </div>
            <!-- svelte-ignore a11y-click-events-have-key-events -->
            <div class="som" bind:this={trilho} on:click={clicarNoSom}>
                <div class="partes">
                    {#each partes as p, i}
                        <span class:agora={i === parteAtual} style="left: {(p.tempo / duracao) * 100}%; max-width: {(((partes[i + 1]?.tempo || duracao) - p.tempo) / duracao) * 100}%;">{p.nome}</span>
                    {/each}
                </div>
                <svg viewBox="0 0 {BARRAS} 60" preserveAspectRatio="none">
                    {#each desenho as v, i}
                        <rect x={i + 0.2} y={30 - Math.max(1, v * 29)} width="0.6" height={Math.max(2, v * 58)} fill={toca && i / BARRAS < posicao / duracao ? "#f2f2f2" : "#5a5a5a"} />
                    {/each}
                </svg>
                {#each vs.marcas as m}<i class="marca" style="left: {(m.tempo / duracao) * 100}%;" />{/each}
                {#if toca}<i class="agulha" style="left: {(posicao / duracao) * 100}%;" />{/if}
            </div>
        </div>

        <div class="painel faixas">
            {#each vs.faixas as f (f.id)}
                <div class="faixa" class:calada={f.calada}>
                    {#if renomeando === f.id}
                        <input class="nomeFaixa" value={f.nome} use:foco on:blur={(e) => renomear(f, e)} on:keydown|stopPropagation={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                    {:else}
                        <b
                            >{f.nome}{#if f.calada}<small>calada</small>{/if}</b
                        >
                    {/if}
                    {#if confirmar === f.id}
                        <div class="certeza">
                            <span>A igreja vai ouvir: {f.nome}. Mandar mesmo?</span>
                            <button class="b fino" on:click={() => (confirmar = "")}>Não</button>
                            <button class="b fino claro" on:click={() => mandar(f, "igreja", true)}>Mandar para a igreja</button>
                        </div>
                    {:else}
                        <div class="destino">
                            <button class:on={f.destino === "fones"} on:click={() => mandar(f, "fones")}>Fones</button>
                            <button class:on={f.destino === "igreja"} on:click={() => mandar(f, "igreja")}>Igreja</button>
                        </div>
                        <input type="range" min="0" max="100" value={f.volume} style="--v: {f.volume}%;" aria-label="Volume: {f.nome}" on:input={(e) => volume(f, e)} />
                        <span class="numero">{f.volume}</span>
                    {/if}
                    <div class="comMenu">
                        <button class="pontos" aria-label="Mais opções: {f.nome}" on:click={() => (menu = menu === f.id ? "" : f.id)}>⋯</button>
                        {#if menu === f.id}
                            <div class="menu">
                                <button
                                    on:click={() => {
                                        menu = ""
                                        if (vs) mudarFaixa(vs.id, f.id, { calada: !f.calada })
                                    }}>{f.calada ? "Voltar o som" : "Calar"}</button
                                >
                                <button
                                    on:click={() => {
                                        menu = ""
                                        renomeando = f.id
                                    }}>Mudar o nome</button
                                >
                                {#if f.canais === 2 && f.lado === undefined}
                                    <button disabled={toca} on:click={() => separar(f)}>Separar os dois lados<small>Quando o Click está de um lado e a música do outro</small></button>
                                {/if}
                            </div>
                        {/if}
                    </div>
                </div>
            {/each}
        </div>

        <div class="painel saida">
            <div class="linha">
                <b>Saída do som</b>
                <span class="nome">
                    {#if dividida}Lado {ladoIgreja}: igreja, junto com o som dos vídeos · Lado {ladoFones}: fones da banda
                    {:else}Igreja nos dois lados.{#if temFones}&nbsp;<em>As faixas dos fones não saem em lugar nenhum.</em>{/if}{/if}
                </span>
                <button class="b" on:click={() => (mudandoSaida = !mudandoSaida)}>{mudandoSaida ? "Pronto" : "Mudar"}</button>
            </div>
            {#if mudandoSaida}
                <div class="opcoes">
                    <button class="b" class:claro={!dividida} on:click={() => mudarSaida({ dividida: false })}>Igreja nos dois lados</button>
                    <button class="b" class:claro={dividida} on:click={() => mudarSaida({ dividida: true })}>Um lado igreja, outro fones</button>
                    {#if dividida}<button class="b" on:click={() => mudarSaida({ trocarLados: !$vsEstado.saida.trocarLados })}>Trocar os lados</button>{/if}
                    <small>Para dividir, use um cabo com um plugue de fone de um lado e dois plugues na mesa. Cada um entra num canal.</small>
                </div>
            {/if}
        </div>
    {/if}
</div>

<style>
    .janela {
        width: min(1120px, calc(100vw - 90px));
        display: flex;
        flex-direction: column;
        gap: 12px;
        color: #f2f2f2;
        font-size: 0.85em;
    }
    .emCima {
        outline: 2px dashed #a8a8a8;
        outline-offset: 8px;
        border-radius: 6px;
    }
    h3 {
        font-size: 1.35em;
        font-weight: 600;
        color: #f2f2f2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    small {
        color: #a8a8a8;
        font-size: 0.86em;
        font-weight: 400;
    }
    button,
    input {
        font: inherit;
        color: inherit;
    }
    button {
        cursor: pointer;
    }
    button:disabled {
        cursor: default;
        opacity: 0.45;
    }
    button:focus-visible,
    input:focus-visible {
        outline: 2px solid #f2f2f2;
        outline-offset: 2px;
    }
    .aviso {
        padding: 10px 14px;
        border: 1px solid #a8a8a8;
        border-radius: 9px;
        background: #232323;
        white-space: normal;
    }
    .meio {
        min-height: 300px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        text-align: center;
    }
    .meio p {
        max-width: 460px;
        color: #a8a8a8;
        white-space: normal;
    }
    .vazio {
        border: 1px dashed #3a3a3a;
        border-radius: 11px;
    }
    .progresso {
        width: 320px;
        height: 8px;
        border-radius: 4px;
        background: #3a3a3a;
        overflow: hidden;
    }
    .progresso i {
        display: block;
        height: 100%;
        background: #f2f2f2;
        transition: width 0.2s;
    }
    .topo,
    .linha {
        display: flex;
        align-items: center;
        gap: 12px;
    }
    .nome {
        flex: 1;
        min-width: 0;
        white-space: normal;
    }
    .linha .nome small {
        display: block;
        margin-top: 2px;
        white-space: normal;
    }
    .b {
        min-height: 40px;
        padding: 0 16px;
        display: flex;
        align-items: center;
        gap: 9px;
        white-space: nowrap;
        border: 1px solid #3a3a3a;
        border-radius: 9px;
        background: #232323;
        font-weight: 500;
        flex: none;
    }
    .b.fino {
        min-height: 34px;
        padding: 0 12px;
        font-size: 0.92em;
    }
    .b:not(:disabled):hover {
        border-color: #a8a8a8;
    }
    .b.claro {
        background: #f2f2f2;
        color: #141414;
        border-color: #f2f2f2;
        font-weight: 600;
    }
    .ouvir {
        min-width: 128px;
        justify-content: center;
        font-variant-numeric: tabular-nums;
    }
    .seta {
        border-left: 10px solid currentcolor;
        border-top: 6px solid transparent;
        border-bottom: 6px solid transparent;
    }
    .quadrado {
        width: 11px;
        height: 11px;
        background: currentcolor;
    }
    .painel {
        border: 1px solid #2a2a2a;
        border-radius: 11px;
        background: #1c1c1c;
        padding: 12px 16px;
    }
    .liga {
        width: 50px;
        height: 28px;
        border-radius: 14px;
        border: none;
        background: #3a3a3a;
        position: relative;
        flex: none;
    }
    .liga i {
        position: absolute;
        left: 3px;
        top: 3px;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: #f2f2f2;
        transition: transform 0.12s;
    }
    .liga.on {
        background: #f2f2f2;
    }
    .liga.on i {
        transform: translateX(22px);
        background: #141414;
    }
    .som {
        position: relative;
        margin-top: 10px;
        cursor: pointer;
    }
    .partes {
        position: relative;
        height: 22px;
        overflow: hidden;
    }
    .partes span {
        position: absolute;
        top: 0;
        padding-left: 7px;
        color: #a8a8a8;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .partes .agora {
        color: #f2f2f2;
        font-weight: 600;
    }
    .som svg {
        display: block;
        width: 100%;
        height: 60px;
    }
    .marca,
    .agulha {
        position: absolute;
        top: 2px;
        bottom: 0;
        width: 1px;
        background: #8c8c8c;
        pointer-events: none;
    }
    .agulha {
        width: 2px;
        background: #e5483b;
    }
    .faixas {
        padding: 0;
    }
    .faixa {
        min-height: 52px;
        display: grid;
        grid-template-columns: minmax(120px, 210px) 176px 1fr 34px 36px;
        gap: 18px;
        align-items: center;
        padding: 0 10px 0 16px;
    }
    .faixa + .faixa {
        border-top: 1px solid #2a2a2a;
    }
    .faixa > b {
        font-size: 1.1em;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .faixa > b small {
        margin-left: 8px;
    }
    .calada input[type="range"],
    .calada .numero {
        opacity: 0.35;
    }
    .nomeFaixa {
        width: 100%;
        padding: 6px 9px;
        border: 1px solid #a8a8a8;
        border-radius: 7px;
        background: #141414;
    }
    .certeza {
        grid-column: 2 / 5;
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .certeza span {
        flex: 1;
        white-space: normal;
    }
    .destino {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
    }
    .destino button {
        height: 36px;
        border: 1px solid #3a3a3a;
        border-radius: 8px;
        background: none;
        font-weight: 500;
    }
    .destino .on {
        background: #f2f2f2;
        color: #141414;
    }
    .numero {
        text-align: right;
        font-size: 1.1em;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
    }
    input[type="range"] {
        appearance: none;
        width: 100%;
        height: 28px;
        background: none;
        cursor: pointer;
    }
    input[type="range"]::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(to right, #a8a8a8 var(--v), #3a3a3a var(--v));
    }
    input[type="range"]::-webkit-slider-thumb {
        appearance: none;
        width: 18px;
        height: 18px;
        margin-top: -6px;
        border-radius: 50%;
        background: #f2f2f2;
    }
    .comMenu {
        position: relative;
    }
    .pontos {
        width: 36px;
        height: 36px;
        border: none;
        border-radius: 8px;
        background: none;
        color: #a8a8a8;
        font-size: 1.2em;
    }
    .pontos:hover {
        background: #2a2a2a;
    }
    .menu {
        position: absolute;
        right: 0;
        top: calc(100% + 4px);
        z-index: 20;
        width: max-content;
        max-width: 300px;
        display: flex;
        flex-direction: column;
        padding: 6px;
        border: 1px solid #3a3a3a;
        border-radius: 9px;
        background: #232323;
        box-shadow: 0 6px 20px rgb(0 0 0 / 0.5);
    }
    .faixa:nth-last-child(-n + 2):not(:first-child) .menu {
        top: auto;
        bottom: calc(100% + 4px);
    }
    .menu button {
        padding: 9px 11px;
        border: none;
        border-radius: 6px;
        background: none;
        text-align: start;
        white-space: normal;
    }
    .menu button:not(:disabled):hover {
        background: #3a3a3a;
    }
    .menu small {
        display: block;
    }
    .menu .perigo {
        color: #ff8a80;
    }
    .saida em {
        font-style: normal;
        font-weight: 600;
        color: #f2f2f2;
    }
    .saida .nome {
        color: #a8a8a8;
    }
    .opcoes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
    }
    .opcoes small {
        flex-basis: 100%;
        white-space: normal;
    }
</style>
