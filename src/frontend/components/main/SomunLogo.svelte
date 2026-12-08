<script lang="ts">
    // somun (08/12): a marca do tela — "tela" em Outfit 800 + o ponto vermelho (#E5483B), como no ícone.
    // tamanho em em (o "tela" grande da tela inicial, do "Sobre" e dos perfis).
    export let tamanho = 4
</script>

<div class="logo" style="font-size: {tamanho}em;" aria-label="tela.">
    <b>tela</b><i />
</div>

<style>
    .logo {
        display: inline-flex;
        align-items: baseline;
        font-family: "Outfit", sans-serif;
        line-height: 1;
        user-select: none;
    }
    b {
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.03em;
    }
    i {
        width: 0.2em;
        height: 0.2em;
        border-radius: 50%;
        background-color: #e5483b;
        margin-inline-start: 0.05em;
    }
</style>
