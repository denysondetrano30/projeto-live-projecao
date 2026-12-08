// somun tela (08/12, pedido dela; desenho aprovado "Gostei"): o TEXTO dos fundos criados (aba "Texto" do
// editor "Criar fundo"), modo 1 do estudo do altarloops: várias palavras enchendo a tela (Fileiras, Espiral,
// Maré, Tijolos) ou um título com efeito (Brilho, Néon, Contorno, Eco, Retícula 3D, Luz através). É desenhado
// num canvas 2D que vira textura do desenho do fundo e entra ANTES do acabamento (o vidro vale para o texto).
// Decisão dela (08/12): com letra de música/Bíblia por cima, o texto do fundo CONTINUA aparecendo.
// Mesmo código da página de desenho (projeto-live-central/marca/editor-fundos).
/* eslint-disable */
// @ts-nocheck

export const PAREDES = [
    { label: "Fileiras", thumb: "repeating-linear-gradient(0deg, #141414 0 7px, #6b5a3a 7px 10px)" },
    { label: "Espiral", thumb: "repeating-radial-gradient(circle at 50% 50%, #141414 0 5px, #6b5a3a 5px 7px)" },
    { label: "Maré", thumb: "repeating-linear-gradient(170deg, #141414 0 6px, #6b5a3a 6px 8px)" },
    { label: "Tijolos", thumb: "repeating-linear-gradient(90deg, #6b5a3a 0 14px, #141414 14px 17px) 0 0/34px 10px" }
]
export const TITULOS = [
    { label: "Brilho", thumb: "radial-gradient(50% 40% at 50% 50%, #ffc48a, #3a2408 60%, #141414)" },
    { label: "Néon", thumb: "radial-gradient(50% 30% at 50% 50%, transparent 40%, #ff5fa2 46%, transparent 54%), #141414" },
    { label: "Contorno", thumb: "linear-gradient(90deg, #141414 30%, #f2f2f2 50%, #141414 70%)" },
    { label: "Eco", thumb: "repeating-radial-gradient(ellipse at 50% 50%, #141414 0 6px, #8a7a5a 6px 7px)" },
    { label: "Retícula 3D", thumb: "radial-gradient(circle, #ffc48a 30%, #141414 36%) 0 0/6px 6px" },
    { label: "Luz através", thumb: "linear-gradient(135deg, #141414 20%, #F2B544 50%, #141414 80%)" }
]
export const FONTES_TEXTO = [
    { label: "Outfit", css: "Outfit", peso: "800" },
    { label: "Bebas", css: '"Bebas Neue"', peso: "400" },
    { label: "Serifada", css: '"Cormorant Garamond"', peso: "600" },
    { label: "Manuscrita", css: '"Great Vibes"', peso: "400" }
]
export const MISTURAS_TEXTO = ["Normal", "Clarear", "Somar", "Sobrepor"]
export const PALAVRAS_PADRAO = "Santo\nPríncipe da Paz\nRei dos Reis\nAlfa e Ômega\nEmanuel\nBom Pastor\nÁgua Viva\nRedentor\nRocha Eterna\nLuz do Mundo\nMaravilhoso Conselheiro"

var TAU = Math.PI * 2
function hashN(n) {
    var x = Math.sin(n * 127.1) * 43758.5453
    return x - Math.floor(x)
}
function pontos(cor) {
    var c = document.createElement("canvas")
    c.width = c.height = 6
    var g = c.getContext("2d")
    g.fillStyle = cor
    g.beginPath()
    g.arc(3, 3, 1.7, 0, TAU)
    g.fill()
    return c
}
// o brilho das paredes de palavras: um borrão da tela inteira, na cor de destaque, por trás das letras
// (o mesmo efeito da sombra do canvas, mas uma vez só em vez de uma vez por letra)
var borroes = new WeakMap()
function brilhar(g, W, H, raio, cor) {
    // feito num canvas 4x menor (o borrão fica igual e custa 16x menos) e esticado de volta
    var q = 4
    var w = Math.max(8, Math.round(W / q)),
        h = Math.max(8, Math.round(H / q))
    var b = borroes.get(g)
    if (!b) {
        b = document.createElement("canvas")
        borroes.set(g, b)
    }
    if (b.width !== w || b.height !== h) {
        b.width = w
        b.height = h
    }
    var bg = b.getContext("2d")
    bg.globalCompositeOperation = "source-over"
    bg.clearRect(0, 0, w, h)
    bg.filter = "blur(" + Math.max(0.5, raio / 2 / q) + "px)"
    bg.drawImage(g.canvas, 0, 0, w, h)
    bg.filter = "none"
    bg.globalCompositeOperation = "source-in"
    bg.fillStyle = cor
    bg.fillRect(0, 0, w, h)
    bg.globalCompositeOperation = "source-over"
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = "destination-over"
    g.drawImage(b, 0, 0, W, H)
    g.globalCompositeOperation = "source-over"
}
// os anéis da Espiral, desenhados parados (lado 0 = os que giram para trás, lado 1 = para frente);
// refeitos só quando o texto, a fonte, o tamanho ou a cor mudam
var espirais = new WeakMap()
function espiral(g, W, H, fs, passo, unidade, cor) {
    // a fonte pode chegar depois do primeiro desenho: quando ela chega, a chave muda e os anéis são refeitos
    var fonteOk = document.fonts && document.fonts.check ? document.fonts.check(g.font, "A") : true
    var chave = [W, H, g.font, fs, passo, unidade, cor, fonteOk].join("|")
    var e = espirais.get(g)
    if (e && e.chave === chave) return e
    var rMax = Math.hypot(W, H) / 2 + fs
    var meio = Math.ceil(rMax + fs)
    var cs = unidade.split("")
    var c = [0, 1].map(function () {
        var cv = document.createElement("canvas")
        cv.width = cv.height = meio * 2
        var x = cv.getContext("2d")
        x.font = g.font
        x.textBaseline = "middle"
        x.fillStyle = cor
        return cv
    })
    var anel = 0
    for (var r = fs * 2.2; r < rMax; r += passo, anel++) {
        var x = c[anel % 2].getContext("2d")
        var a = anel * 0.9,
            fim = a + TAU - 0.02,
            ci = 0
        while (a < fim) {
            var ch = cs[ci % cs.length]
            ci++
            var wch = largura(x, ch)
            var co = Math.cos(a),
                si = Math.sin(a)
            // girado a + 90°: (cos, sin) vira (-sin, cos)
            x.setTransform(-si, co, -co, -si, meio + co * r, meio + si * r)
            x.fillText(ch, -wch / 2, 0)
            a += wch / r
        }
    }
    e = { chave: chave, c: c, meio: meio }
    espirais.set(g, e)
    return e
}
// desenha o texto do modo 1 (paredes de palavras ou título) no canvas 2D; devolve false se não há texto
var larguras = {}
function largura(g, ch) {
    var chave = g.font + "|" + ch
    if (larguras[chave] === undefined) larguras[chave] = g.measureText(ch).width
    return larguras[chave]
}
export function desenharTexto(g, W, H, s, P) {
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, W, H)
    if (!s.txModo) return false
    var k = W / 828
    var fonte = FONTES_TEXTO[s.txFonte] || FONTES_TEXTO[0]
    var caps = function (t) {
        return s.txCaps ? t.toLocaleUpperCase("pt-BR") : t
    }
    var giro = 1 + Math.round((s.txVel / 100) * 3) // voltas inteiras por loop: fecha sem emenda
    var brilho = s.txBrilho / 100
    g.textBaseline = "middle"
    g.fillStyle = s.txCor
    g.strokeStyle = s.txCor
    g.shadowColor = s.txDest
    if (s.txModo === 1) {
        var palavras = String(s.txPal || "")
            .split("\n")
            .map(function (x) {
                return caps(x.trim())
            })
            .filter(Boolean)
        if (!palavras.length) return false
        var fs = (12 + (s.txTam / 100) * 30) * k
        var passo = fs * (1.15 + (1 - s.txDens / 100) * 1.6)
        g.font = fonte.peso + " " + fs + "px " + fonte.css
        // 08/12: sem sombra letra por letra (era o que deixava o programa lento); o brilho entra depois,
        // de uma vez só, na tela inteira (brilhar)
        g.shadowBlur = 0
        var unidade = palavras.join("  ·  ") + "  ·  "
        var largU = g.measureText(unidade).width
        var t = s.txParede
        if (t === 0 || t === 2) {
            var linhas = Math.ceil(H / passo) + 1
            for (var i = 0; i < linhas; i++) {
                var dir = i % 2 ? 1 : -1
                var desl = ((P / TAU) * giro * largU) % largU
                var x0 = dir > 0 ? -largU + desl : -desl
                var y = passo * (i + 0.5)
                if (t === 0) {
                    for (var x = x0 - (largU * (i % 3)) / 3; x < W; x += largU) g.fillText(unidade, x, y)
                } else {
                    var ps = unidade.split("")
                    var xx = x0
                    while (xx < W + largU) {
                        for (var c = 0; c < ps.length; c++) {
                            var w = largura(g, ps[c])
                            if (xx > -w && xx < W) g.fillText(ps[c], xx, y + Math.sin((xx / W) * TAU * 1.5 + P * 2 + i * 0.7) * passo * 0.35)
                            xx += w
                        }
                    }
                }
            }
        } else if (t === 1) {
            // 08/12: cada anel gira inteiro, então os anéis são desenhados uma vez só (os que giram para um lado
            // num canvas, os do outro lado em outro) e a cada quadro só os dois canvas giram. Desenhar ~1000
            // letras giradas por quadro deixava o programa muito lento.
            var cx = W / 2,
                cy = H / 2
            var esp = espiral(g, W, H, fs, passo, unidade, s.txCor)
            var rot = P * giro
            for (var lado = 0; lado < 2; lado++) {
                var ang = lado ? rot : -rot
                var co = Math.cos(ang),
                    si = Math.sin(ang)
                g.setTransform(co, si, -si, co, cx, cy)
                g.drawImage(esp.c[lado], -esp.meio, -esp.meio)
            }
            g.setTransform(1, 0, 0, 1, 0, 0)
        } else {
            var lw = largU / palavras.length
            var colunas = Math.ceil(W / lw) + 1,
                filas = Math.ceil(H / passo) + 1
            for (var fy = 0; fy < filas; fy++)
                for (var fx = 0; fx < colunas; fx++) {
                    var idx = (fx + fy * 3) % palavras.length
                    var al = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(P * giro + hashN(fx * 31 + fy * 7) * TAU))
                    g.globalAlpha = al
                    g.fillText(palavras[idx], fx * lw + ((fy % 2) * lw) / 2 - lw / 2, passo * (fy + 0.5))
                }
            g.globalAlpha = 1
        }
        if (brilho > 0) brilhar(g, W, H, brilho * 18 * k, s.txDest)
        return true
    }
    var titulo = caps(String(s.txTitulo || "").trim())
    if (!titulo) return false
    var fsT = (50 + (s.txTam / 100) * 150) * k
    g.font = fonte.peso + " " + fsT + "px " + fonte.css
    g.textAlign = "center"
    var cxT = W / 2,
        cyT = H / 2
    var pulso = 0.5 + 0.5 * Math.sin(P * giro)
    var tt = s.txTit
    if (tt === 0) {
        g.shadowBlur = (8 + brilho * 60 * (0.6 + 0.4 * pulso)) * k
        g.fillText(titulo, cxT, cyT)
    } else if (tt === 1) {
        var pisca = 0.85 + 0.15 * Math.sin(P * giro * 7) * Math.sin(P * 3)
        g.lineWidth = Math.max(1.5, fsT * 0.035)
        g.strokeStyle = s.txDest
        g.shadowBlur = (12 + brilho * 50) * k * pisca
        g.globalAlpha = pisca
        g.strokeText(titulo, cxT, cyT)
        g.shadowBlur = 4 * k
        g.lineWidth = Math.max(1, fsT * 0.012)
        g.strokeStyle = "#ffffff"
        g.strokeText(titulo, cxT, cyT)
        g.globalAlpha = 1
    } else if (tt === 2) {
        var largT = g.measureText(titulo).width
        var pos = ((P / TAU) * giro) % 1
        var grad = g.createLinearGradient(cxT - largT / 2, 0, cxT + largT / 2, 0)
        grad.addColorStop(0, s.txCor)
        grad.addColorStop(Math.max(0, pos - 0.08), s.txCor)
        grad.addColorStop(pos, s.txDest)
        grad.addColorStop(Math.min(1, pos + 0.08), s.txCor)
        grad.addColorStop(1, s.txCor)
        g.strokeStyle = grad
        g.lineWidth = Math.max(1, fsT * 0.02)
        g.shadowBlur = brilho * 20 * k
        g.strokeText(titulo, cxT, cyT)
    } else if (tt === 3) {
        for (var e = 5; e >= 0; e--) {
            var f = (e + (P / TAU) * giro) % 6
            g.save()
            g.translate(cxT, cyT)
            g.scale(1 + f * 0.09, 1 + f * 0.09)
            g.globalAlpha = Math.max(0, 1 - f / 6) * (e === 0 ? 1 : 0.55)
            g.shadowBlur = brilho * 20 * k
            g.fillText(titulo, 0, 0)
            g.restore()
        }
        g.globalAlpha = 1
    } else if (tt === 4) {
        var boia = Math.sin(P * giro) * fsT * 0.03
        var padrao = g.createPattern(pontos(s.txDest), "repeat")
        var prof = Math.round(fsT * 0.18)
        g.shadowBlur = 0
        for (var d = prof; d >= 1; d -= 2) {
            g.fillStyle = padrao
            g.fillText(titulo, cxT + d * 0.35, cyT + d + boia)
        }
        g.fillStyle = s.txCor
        g.shadowBlur = brilho * 25 * k
        g.fillText(titulo, cxT, cyT + boia)
    } else {
        g.fillStyle = "#ffffff"
        g.shadowBlur = brilho * 30 * k
        g.shadowColor = "#ffffff"
        g.fillText(titulo, cxT, cyT)
    }
    g.textAlign = "start"
    return true
}

// o canvas não pede as fontes sozinho: carrega as do texto (estão em public/global.css)
let fontesPedidas = false
export function carregarFontesDoTexto() {
    if (fontesPedidas || !document.fonts?.load) return
    fontesPedidas = true
    FONTES_TEXTO.forEach((f) => document.fonts.load(f.peso + " 40px " + f.css, "AÁÇ").catch(() => {}))
}
