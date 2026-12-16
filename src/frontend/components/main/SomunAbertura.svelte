<script lang="ts">
    // somun (16/12, desenho aprovado por ela: https://claude.ai/artifact/3hiaw5sPYrBGsh47tzg7UJ): a abertura do tela
    // na primeira vez, no lugar da tela de boas-vindas do FreeShow. Três telas + login da conta da igreja; depois
    // a apresentação das janelas (Guide, com os passos do somun).
    import { onMount } from "svelte"
    import { Main } from "../../../types/IPC/Main"
    import { requestMain, sendMain } from "../../IPC/main"
    import { activePopup, dataPath, guideActive, somunAbertura, special } from "../../stores"
    import { aplicarTemaSomun } from "../../utils/projetoLiveLayout"
    import { createData } from "../../utils/createData"
    import { plCultos, plCultosLoad, plSignIn } from "../../utils/projetoLiveCultos"
    import SomunLogo from "./SomunLogo.svelte"

    const frases = ["Escolha a letra. Clique no slide.", "O roteiro do culto chega pronto do Diretor.", "Telão, transmissão e retorno: cada um com a sua tela."]
    let pagina = 0
    let email = ""
    let senha = ""
    let aviso = ""
    let entrando = false

    onMount(() => {
        if (!$dataPath) sendMain(Main.DATA_PATH)
        if ($activePopup === "initialize") activePopup.set(null)
        if ($somunAbertura === "novo") aplicarTemaSomun()
        plCultosLoad()
    })

    function irPara(i: number) {
        if (i >= 3 && $plCultos.account) return terminar()
        pagina = Math.min(i, 3)
    }

    async function entrar() {
        if (!email.trim() || !senha) {
            aviso = "Preencha o e-mail e a senha."
            return
        }
        entrando = true
        aviso = ""
        const r = await plSignIn(email.trim(), senha)
        entrando = false
        senha = ""
        if (r.ok) terminar()
        else aviso = r.message || "Falha ao entrar"
    }

    // o que o "Começar" do FreeShow fazia (pasta padrão), e a apresentação das janelas
    function terminar() {
        if ($somunAbertura === "novo") {
            requestMain(Main.GET_PATHS, undefined, (a) => (a ? createData(a) : null))
            sendMain(Main.REFRESH_SHOWS)
        }
        special.update((s) => ({ ...s, somunAberturaVista: true }))
        somunAbertura.set(false)
        setTimeout(() => guideActive.set(true), 1200)
    }
</script>

<div class="fundo">
    <div class="janela">
        {#if pagina < 3}
            <div class="topo">
                <SomunLogo tamanho={1.8} />
                <button class="leve" on:click={() => irPara(3)}>Pular</button>
            </div>
            <div class="arte">
                {#if pagina === 0}
                    <div class="linha">
                        <div class="slides"><b class="on">Grande é o Senhor</b><b>e mui digno de louvor</b><b>na cidade do nosso Deus</b></div>
                        <div class="tela vermelha"><span>Telão</span><p>Grande é o Senhor</p></div>
                    </div>
                {:else if pagina === 1}
                    <div class="lista"><div>Abertura <em>19:00</em></div><div>Louvor · 3 músicas <em>19:05</em></div><div>Palavra <em>19:35</em></div></div>
                {:else}
                    <div class="linha">
                        <div class="tela pequena vermelha"><span>Telão</span></div>
                        <div class="tela pequena branca"><span>Transmissão</span></div>
                        <div class="tela pequena cinza"><span>Retorno</span></div>
                    </div>
                {/if}
            </div>
            <h2>{frases[pagina]}</h2>
            <div class="pe">
                <div class="pontos">{#each [0, 1, 2] as i}<b class:on={i === pagina} />{/each}</div>
                <button class="principal" on:click={() => irPara(pagina + 1)}>{pagina === 2 ? "Começar" : "Próximo"}</button>
            </div>
        {:else}
            <form class="login" on:submit|preventDefault={entrar}>
                <SomunLogo tamanho={2.8} />
                <!-- svelte-ignore a11y-autofocus -->
                <input type="email" placeholder="E-mail da igreja" bind:value={email} autofocus />
                <input type="password" placeholder="Senha" bind:value={senha} />
                <button class="principal" type="submit" disabled={entrando}>{entrando ? "Entrando…" : "Entrar"}</button>
                {#if aviso}<p class="aviso">{aviso}</p>{/if}
                <button class="leve" type="button" on:click={terminar}>Agora não</button>
            </form>
        {/if}
    </div>
</div>

<style>
    .fundo {
        position: fixed;
        inset: 0;
        z-index: 5000;
        background: rgba(0, 0, 0, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: "Outfit", sans-serif;
        color: #f2f2f2;
    }
    .janela {
        width: 760px;
        max-width: 94vw;
        height: 480px;
        max-height: 92vh;
        background: #141414;
        border: 1px solid #3a3a3a;
        border-radius: 12px;
        padding: 20px 28px 22px;
        display: flex;
        flex-direction: column;
    }
    .topo,
    .pe {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .arte {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    h2 {
        font-size: 26px;
        font-weight: 600;
        margin: 0 0 14px;
    }
    button {
        font-family: inherit;
        cursor: pointer;
    }
    .leve {
        background: none;
        border: none;
        color: #a8a8a8;
        font-size: 14px;
    }
    .leve:hover {
        color: #f2f2f2;
    }
    .principal {
        background: #fff;
        color: #141414;
        border: none;
        border-radius: 8px;
        font-weight: 600;
        font-size: 14px;
        padding: 10px 22px;
    }
    .principal:disabled {
        opacity: 0.6;
    }
    .pontos {
        display: flex;
        gap: 6px;
    }
    .pontos b {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #3a3a3a;
    }
    .pontos b.on {
        background: #fff;
    }
    .linha {
        display: flex;
        align-items: center;
        gap: 18px;
    }
    .slides {
        display: flex;
        flex-direction: column;
        gap: 7px;
        width: 200px;
    }
    .slides b {
        font-weight: 400;
        font-size: 13px;
        background: #1c1c1c;
        border: 1px solid #2a2a2a;
        border-radius: 6px;
        padding: 8px 10px;
        color: #a8a8a8;
    }
    .slides b.on {
        border-color: #e5483b;
        color: #f2f2f2;
    }
    .tela {
        width: 200px;
        aspect-ratio: 16/9;
        border-radius: 6px;
        background: linear-gradient(135deg, #2c2c2c, #1f1f1f);
        position: relative;
        border: 2px solid #3a3a3a;
    }
    .tela.pequena {
        width: 140px;
    }
    .tela.vermelha {
        border-color: #e5483b;
    }
    .tela.branca {
        border-color: #fff;
    }
    .tela span {
        position: absolute;
        top: -22px;
        left: 0;
        font-size: 13px;
        color: #a8a8a8;
    }
    .tela.vermelha span {
        color: #e5483b;
    }
    .tela p {
        position: absolute;
        inset: 0;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
        font-size: 14px;
    }
    .lista {
        display: flex;
        flex-direction: column;
        gap: 9px;
        width: 290px;
    }
    .lista div {
        display: flex;
        justify-content: space-between;
        background: #1c1c1c;
        border: 1px solid #2a2a2a;
        border-radius: 8px;
        padding: 9px 14px;
        font-size: 14px;
    }
    .lista em {
        font-style: normal;
        color: #8c8c8c;
        font-size: 13px;
    }
    .login {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }
    .login input,
    .login .principal {
        width: 280px;
    }
    .login input {
        background: #1c1c1c;
        color: #f2f2f2;
        border: 1px solid #3a3a3a;
        border-radius: 8px;
        padding: 9px 12px;
        font-size: 14px;
        font-family: inherit;
    }
    .aviso {
        color: #e5483b;
        margin: 0;
        font-size: 14px;
    }
</style>
