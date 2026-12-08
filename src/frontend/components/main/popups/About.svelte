<script lang="ts">
    import { onMount } from "svelte"
    import { activePopup, version } from "../../../stores"
    import Link from "../../inputs/Link.svelte"
    import { abrirRelatar } from "../../../utils/projetoLiveRelatar"
    import { carregarVersaoSomun, versaoSomun } from "../../../utils/somunVersao"
    import SomunLogo from "../SomunLogo.svelte"

    onMount(() => carregarVersaoSomun())
    function relatar() {
        activePopup.set(null)
        setTimeout(abrirRelatar, 50)
    }

    const assets: { name: string; url: string; title?: string }[] = [
        { name: "CMG Sans (Custom font)", url: "https://www.churchmotiongraphics.com/cmg-sans/" },
        { name: "Google Fonts (Icons)", url: "https://fonts.google.com/icons/" },
        { name: "Icons8 (Icons)", url: "https://icons8.com/" },
        { name: "Pixabay (Web Images)", url: "https://pixabay.com/" },
        { name: "Unsplash (Web Images)", url: "https://unsplash.com/" },
        { name: "Electron (Cross-platform desktop apps)", url: "https://www.electronjs.org/" },
        { name: "Svelte (DOM framework)", url: "https://svelte.dev/" },
        { name: "Rollup (Module bundler)", url: "https://rollupjs.org/" },
        { name: "Socket.io (LAN connections)", url: "https://socket.io/" },
        { name: "Express (Web framework)", url: "https://expressjs.com/" },
        { name: "NDI® SDK (IP-streaming)", url: "https://ndi.video/", title: "NDI® is a registered trademark of Vizrt NDI AB." },
        { name: "Blackmagic Design® (Local output)", url: "https://www.blackmagicdesign.com/", title: "Blackmagic Design is a registered trademark of Blackmagic Design Pty. Ltd." },
        { name: "CAPTION.Ninja (Live captions)", url: "https://caption.ninja/" },
        { name: "Google Translate (Localization)", url: "https://translate.google.com/" }
    ]
</script>

<!-- somun (08/12, decisão dela): "tela." + versão do somun + Relatar problema; os créditos do FreeShow ficam
     discretos embaixo (a licença GPL do FreeShow pede que o aviso continue no programa) -->
<div style="text-align: center;">
    <div class="logo">
        <SomunLogo tamanho={2.6} />
    </div>
    <p style="font-size: 0.85em;margin-top: 8px;opacity: 0.6;">{$versaoSomun} · somun. | somos um.</p>
</div>

<hr />

<div class="main">
    <div class="text">
        <div>
            • Encontrou um problema? <button class="relatar" on:click={relatar}>Relatar problema</button>
        </div>
    </div>

    <hr />

    <div>
        <h5>Feito com</h5>

        <div class="links">
            <span>• <Link url="https://github.com/ChurchApps/FreeShow">FreeShow</Link> (ChurchApps, Kristoffer Vassbø) — o somun tela é feito a partir dele, licença GPL-3.0</span>
            {#each assets as asset}
                <span data-title={asset.title}>• <Link url={asset.url}>{asset.name}</Link></span>
            {/each}
        </div>
    </div>

    <div style="text-align: center;font-size: 0.7em;opacity: 0.5;margin-top: 12px;">FreeShow v{$version} por baixo</div>
</div>

<style>
    .main {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .logo {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0px 10px;
        width: 100%;
        gap: 10px;
    }

    h5 {
        color: var(--text);
        text-transform: uppercase;
        font-size: 0.9em;
        margin-bottom: 5px;
    }

    hr {
        border: none;
        height: 2px;
        margin: 30px 0;
        background-color: var(--primary-lighter);
    }

    .links {
        display: flex;
        flex-direction: column;
        gap: 3px;

        font-size: 0.9em;
    }

    .relatar {
        font-family: inherit;
        font-size: inherit;
        color: var(--secondary);
        background: transparent;
        border: none;
        padding: 0;
        text-decoration: underline;
        cursor: pointer;
    }

    .links :global(a) {
        opacity: 0.9;
        text-decoration: none;
    }
</style>
