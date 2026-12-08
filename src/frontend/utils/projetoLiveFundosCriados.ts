// somun tela (07/12, pedido dela): fundos CRIADOS no editor "Criar fundo" (inspirado no altarloops.com/studio,
// feito do nosso jeito). Um fundo criado = uma receita (forma + acabamento + cores + movimento), desenhada por
// código (WebGL) no telão, sem arquivo. A lista fica em special.plCriados ({ id, nome }) e a receita em
// media[<id>].plCriado (o store media já vai para as saídas). O id começa com "somun:criado:", então o resto
// do somun (painel "Fundo", porFundo, ehFundoSomun) trata como fundo do somun.
// Desenho aprovado por ela em 07/12: https://claude.ai/artifact/QDEM75soxYrnoDucJSkM3s (fonte em
// projeto-live-central/marca/editor-fundos). Raios e Névoa = os mesmos dos fundos do tela (SomunFundo.svelte).

import { get, writable } from "svelte/store"
import { media, special } from "../stores"
import { carregarFontesDoTexto, desenharTexto, PALAVRAS_PADRAO } from "./projetoLiveFundosTexto"

export const PREFIXO_CRIADO = "somun:criado:"

export interface CfgCriado {
    forma: number
    acab: number
    pal: number // -1 = cores próprias
    c1: string
    c2: string
    bg: string
    mix: number // 0-100
    bri: number
    det: number
    grao: number
    vel: number
    tam: number
    dir: number
    // texto (08/12): 0 = sem texto, 1 = palavras, 2 = título (ver projetoLiveFundosTexto.ts)
    txModo: number
    txPal: string
    txTitulo: string
    txParede: number
    txTit: number
    txFonte: number
    txCaps: boolean
    txVel: number
    txTam: number
    txDens: number
    txBrilho: number
    txOpac: number
    txMist: number
    txCor: string
    txDest: string
}

export const CFG_INICIO: CfgCriado = {
    forma: 0,
    acab: 0,
    pal: 0,
    c1: "#F2B544",
    c2: "#FF7A2F",
    bg: "#0B0906",
    mix: 50,
    bri: 70,
    det: 50,
    grao: 15,
    vel: 40,
    tam: 50,
    dir: 0,
    txModo: 0,
    txPal: PALAVRAS_PADRAO,
    txTitulo: "Jesus",
    txParede: 1,
    txTit: 0,
    txFonte: 1,
    txCaps: true,
    txVel: 30,
    txTam: 50,
    txDens: 50,
    txBrilho: 40,
    txOpac: 45,
    txMist: 1,
    txCor: "#ECE5DA",
    txDest: "#FFC48A"
}

export const FORMAS: { label: string; thumb: string }[] = [
    {
        label: "Brilho embaixo",
        thumb: "radial-gradient(120% 60% at 50% 110%, #F2B544, #3a2408 55%, #0b0906 80%)"
    },
    {
        label: "Feixes",
        thumb: "conic-gradient(from 160deg at 50% -10%, #0b0906, #F2B544 6%, #0b0906 12%, #FF7A2F 20%, #0b0906 28%, #F2B544 36%, #0b0906 44%)"
    },
    {
        label: "Nuvem",
        thumb: "radial-gradient(60% 70% at 30% 40%, #6b4a1c, transparent), radial-gradient(60% 70% at 75% 65%, #8a4a1c, #0b0906)"
    },
    {
        label: "Seda",
        thumb: "repeating-linear-gradient(170deg, #0b0906 0 6px, #F2B544 9px, #0b0906 14px)"
    },
    {
        label: "Barras de luz",
        thumb: "repeating-linear-gradient(90deg, #0b0906 0 8px, #F2B544 11px, #0b0906 14px)"
    },
    {
        label: "Halo",
        thumb: "radial-gradient(circle at 50% 50%, #0b0906 22%, #F2B544 28%, #3a2408 36%, #0b0906 60%)"
    },
    { label: "Raios", thumb: "linear-gradient(0deg, #7a5a22, #0b0906 85%)" },
    {
        label: "Névoa",
        thumb: "radial-gradient(70% 30% at 30% 35%, #8a6a3a, transparent), radial-gradient(80% 35% at 70% 65%, #6b4a2a, transparent), linear-gradient(#2a2010, #120d06)"
    }
]

export const ACABAMENTOS: { label: string; thumb: string }[] = [
    { label: "Limpo", thumb: "linear-gradient(135deg, #3a2408, #F2B544)" },
    {
        label: "Vidro canelado",
        thumb: "repeating-linear-gradient(90deg, #6b4a1c 0 3px, #F2B544 5px, #3a2408 7px)"
    },
    { label: "Vidro fosco", thumb: "linear-gradient(135deg, #5a4630, #b99a5c)" },
    {
        label: "Retícula",
        thumb: "radial-gradient(circle, #F2B544 35%, #0b0906 40%) 0 0/8px 8px"
    },
    {
        label: "Linhas",
        thumb: "repeating-linear-gradient(0deg, #0b0906 0 2px, #F2B544 2px 4px)"
    },
    {
        label: "Pixels",
        thumb: "conic-gradient(#F2B544 25%, #6b4a1c 0 50%, #3a2408 0 75%, #b97a2c 0) 0 0/12px 12px"
    }
]

export const PALETAS_EDITOR: {
    label: string
    c1: string
    c2: string
    bg: string
}[] = [
    { label: "Dourado", c1: "#F2B544", c2: "#FF7A2F", bg: "#0B0906" },
    { label: "Noite", c1: "#3B6CFF", c2: "#8E5BFF", bg: "#05060C" },
    { label: "Brasa", c1: "#FF5A1F", c2: "#FFC34A", bg: "#0C0503" },
    { label: "Aurora", c1: "#2EE6A8", c2: "#3B82F6", bg: "#030A0A" },
    { label: "Rosa", c1: "#FF5FA2", c2: "#FFB36B", bg: "#0D0508" },
    { label: "Gelo", c1: "#BFE9FF", c2: "#6FA8FF", bg: "#04070C" },
    { label: "Natal", c1: "#E23B3B", c2: "#2FA36B", bg: "#070505" }
]

// o editor aberto (null = fechado); id = o fundo criado que está sendo editado (null = novo)
export const editorFundo = writable<{ id: string | null } | null>(null)

export type FundoCriado = { id: string; nome: string }

export function ehCriado(id: string | undefined) {
    return !!id && id.startsWith(PREFIXO_CRIADO)
}

export function fundosCriados(s: any = get(special)): FundoCriado[] {
    return Array.isArray(s?.plCriados) ? s.plCriados : []
}

export function cfgDe(id: string, todos: any = get(media)): CfgCriado {
    return { ...CFG_INICIO, ...(todos?.[id]?.plCriado || {}) }
}

export function nomeAutomatico(c: CfgCriado) {
    const p = c.pal >= 0 ? PALETAS_EDITOR[c.pal]?.label : "cores próprias"
    const texto = c.txModo === 1 ? "palavras" : c.txModo === 2 ? c.txTitulo?.trim() || "título" : ""
    return [FORMAS[c.forma]?.label, c.acab ? ACABAMENTOS[c.acab]?.label : "", p, texto].filter(Boolean).join(" · ")
}

// salva (novo ou por cima); ao salvar por cima, os ajustes do painel "Fundo" voltam ao que foi salvo
export function salvarCriado(id: string | null, nome: string, cfg: CfgCriado): string {
    const novoId = id || PREFIXO_CRIADO + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const nomeFinal = nome.trim() || nomeAutomatico(cfg)
    media.update((a) => {
        const atual: any = { ...(a[novoId] || {}) }
        delete atual.plFundo
        a[novoId] = { ...atual, plCriado: { ...cfg } } as any
        return a
    })
    special.update((a) => {
        const lista: FundoCriado[] = fundosCriados(a).slice()
        const i = lista.findIndex((f) => f.id === novoId)
        if (i >= 0) lista[i] = { id: novoId, nome: nomeFinal }
        else lista.push({ id: novoId, nome: nomeFinal })
        a.plCriados = lista
        return a
    })
    return novoId
}

export function tirarCriado(id: string) {
    special.update((a) => {
        a.plCriados = fundosCriados(a).filter((f) => f.id !== id)
        return a
    })
}

// ---------------------------------------------------------------- desenho (WebGL)

const VS = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"
const FS = [
    "precision highp float;",
    "uniform vec2 R;uniform float P,T,TT,MIX,SC,DIR,BRI,DET,GR,TXON,TXOP;uniform int F,A,TXM,TXMASK;uniform vec3 C1,C2,BG;uniform sampler2D TX;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}",
    "vec2 lp(float r){return r*vec2(cos(P),sin(P));}",
    "vec3 scene(vec2 uv){",
    " vec2 q=(uv-.5)*vec2(R.x/R.y,1.);float c=cos(DIR),s=sin(DIR);q=mat2(c,-s,s,c)*q;q/=SC;",
    " float L=0.,g=.5;",
    " if(F==0){float w=.06*sin(q.x*3.+P)+.04*sin(q.x*7.-2.*P);float d=q.y+.38+w;L=exp(-max(d,0.)*mix(9.,3.,DET))*(d<0.?1.:1.);L=min(L,1.)*(1.-smoothstep(.0,.3,-d)*.35);g=.5+.5*sin(q.x*2.+P);}",
    " else if(F==1){vec2 o=q-vec2(0.,.65);float a=atan(o.x,-o.y);float r=pow(.5+.5*sin(a*mix(8.,22.,DET)+2.*sin(P+a*3.)),3.);float fo=exp(-length(o)*1.4);L=r*fo*1.3+.25*fo;g=clamp(.5-q.y,0.,1.);}",
    " else if(F==2){float f=fbm(q*mix(1.5,4.,DET)+lp(.6));float f2=fbm(q*2.+vec2(f*1.5)+lp(.4));L=smoothstep(.25,.85,f2);g=f;}",
    " else if(F==3){float sv=q.y+.15*sin(q.x*2.+P)+.1*sin(q.x*3.7-P+q.y*2.);float fo=.5+.5*sin(sv*mix(6.,16.,DET));L=pow(fo,3.)*(1.-min(abs(q.y)*.9,1.));g=.5+.5*sin(q.x+P);}",
    " else if(F==4){float x=q.x*mix(6.,16.,DET);float id=floor(x);float fx=fract(x);float b=exp(-pow((fx-.5)*4.,2.));float br=.35+.65*(.5+.5*sin(P+h(vec2(id,3.))*6.2832));L=b*br*exp(-abs(q.y)*1.6);g=h(vec2(id,1.));}",
    " else if(F==5){float r=length(q);float ring=exp(-pow((r-.28-.03*sin(P))*mix(14.,40.,DET),2.));float an=atan(q.y,q.x);L=ring*(.75+.25*sin(an*3.+P))+exp(-r*3.)*.35;g=.5+.5*sin(an+P);}",
    " if(F==6){float y=(q.y*SC+.5)/SC;float a=.3*clamp(1.-y/mix(.45,1.4,DET),0.,1.)*(.8+.2*sin(P));return BG+mix(C1,C2,MIX)*.8*a*BRI*1.3;}",
    " if(F==7){float as=R.x/R.y;float yt=clamp(.5-q.y,0.,1.);vec3 cl=mix(C1*.4,mix(C1,C2,MIX)*.2,yt)*.8+BG*.5;float k2=mix(1.35,.65,DET);for(int k=0;k<7;k++){float fk=float(k);float cx=(mod(TT*(.04+fk*.012)*.5+fk*.22,1.6)-.8)*as;float cy=.5-(.25+.1*fk+.07*sin(TT*.5+fk));float rx=as*(.34+.07*fk)*k2;float ry=(.1+.03*fk)*k2;float d=length(vec2((q.x-cx)/rx,(q.y-cy)/ry));vec3 cn=mix(C1,C2,fk/6.*MIX);cl+=min(cn*1.5+.15,1.)*.16*BRI*.9*max(1.-d,0.);}return cl;}",
    " float t=MIX<.5?g*MIX*2.:mix(g,1.,(MIX-.5)*2.);",
    " return BG+BRI*L*mix(C1,C2,clamp(t,0.,1.));",
    "}",
    "vec3 comp(vec2 uv){vec3 c=scene(uv);if(TXON<.5)return c;vec4 t=texture2D(TX,clamp(uv,0.,1.));float a=clamp(t.a*TXOP,0.,1.);",
    " if(TXMASK==1){return mix(BG+(c-BG)*.06,c*1.9+(C1*.12),clamp(t.a*TXOP,0.,1.));}",
    " vec3 tc=t.a>0.001?t.rgb/t.a:vec3(0.);",
    " if(TXM==1)return 1.-(1.-c)*(1.-tc*a);",
    " if(TXM==2)return c+tc*a;",
    " if(TXM==3){vec3 o=mix(2.*c*tc,1.-2.*(1.-c)*(1.-tc),step(.5,c));return mix(c,o,a);}",
    " return mix(c,tc,a);",
    "}",
    "void main(){",
    " vec2 fc=gl_FragCoord.xy;vec2 uv=fc/R;vec3 col;",
    " if(A==1){float fx=fract(uv.x*36.);uv.x+=(fx-.5)*.045;col=comp(uv)*(.82+.3*sin(fx*3.1416));}",
    " else if(A==2){col=vec3(0.);for(int i=0;i<4;i++){vec2 j=(vec2(h(fc+float(i)*7.1),h(fc+float(i)*3.3+9.))-.5)*.035;col+=comp(uv+j);}col/=4.;}",
    " else if(A==3){float cs=9.*max(R.x,R.y)/1280.;vec2 cc=(floor(fc/cs)+.5)*cs;vec3 sc=comp(cc/R);float lu=dot(sc-BG,vec3(.3,.59,.11));float rad=clamp(sqrt(max(lu,0.))*.75,0.,.72);float d=length(fc-cc)/cs;col=BG+(sc-BG)*1.6*smoothstep(rad,rad-.12,d);}",
    " else if(A==4){col=comp(uv)*mix(.45,1.1,step(.5,fract(fc.y/(4.*max(R.x,R.y)/1280.))));}",
    " else if(A==5){float bs=R.y/54.;col=comp((floor(fc/bs)+.5)*bs/R);}",
    " else {col=comp(uv);}",
    " vec2 v=uv-.5;col*=1.-dot(v,v)*.5;",
    " col+=(h(fc+fract(T*7.)*113.)-.5)*GR*.22;",
    " gl_FragColor=vec4(clamp(col,0.,1.),1.);",
    "}"
].join("\n")

function hexRgb(hx: string): [number, number, number] {
    const v = parseInt(/^#?([0-9a-f]{6})$/i.exec(hx || "")?.[1] || "000000", 16)
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
}

// os números que o desenho usa num quadro; "ajustes" = o painel "Fundo" do telão (velocidade e intensidade
// em %, que multiplicam o que foi salvo; cores, mistura e grão por cima do que foi salvo)
export type AjustesDesenho = {
    velocidade?: number
    intensidade?: number
    cor1?: string
    cor2?: string
    mistura?: number
    grao?: number
}

export interface Desenho {
    quadro: (cfg: CfgCriado, dt: number, agora: number, ajustes?: AjustesDesenho) => void
    destruir: () => void
}

export function criarDesenho(cv: HTMLCanvasElement, opcoes: WebGLContextAttributes = {}): Desenho | null {
    const gl = cv.getContext("webgl", {
        antialias: false,
        ...opcoes
    }) as WebGLRenderingContext | null
    if (!gl) return null
    const sh = (t: number, src: string) => {
        const s = gl.createShader(t)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error("[somun] fundo criado:", gl.getShaderInfoLog(s))
        return s
    }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS))
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS))
    gl.linkProgram(pr)
    gl.useProgram(pr)
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, "a")
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    // o texto (canvas 2D -> textura), do tamanho do desenho
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    const txc = document.createElement("canvas")
    const txg = txc.getContext("2d")
    carregarFontesDoTexto()
    const U: { [k: string]: WebGLUniformLocation | null } = {}
    ;["R", "P", "T", "TT", "TX", "TXON", "TXOP", "TXM", "TXMASK", "MIX", "SC", "DIR", "BRI", "DET", "GR", "F", "A", "C1", "C2", "BG"].forEach((k) => (U[k] = gl.getUniformLocation(pr, k)))

    let fase = Math.random() * Math.PI * 2
    let tt = Math.random() * 50
    let ultimoTexto = -1e9
    let cfgTexto: CfgCriado | null = null
    let textoVisivel = false
    return {
        quadro(c, dt, agora, aj = {}) {
            const ritmo = (aj.velocidade ?? 100) / 100
            const loop = 40 - (c.vel / 100) * 34
            fase = (fase + (dt * 2 * Math.PI * ritmo) / loop) % (2 * Math.PI)
            tt += 0.36 * dt * ritmo * (0.25 + (c.vel / 100) * 2.25)
            gl.viewport(0, 0, cv.width, cv.height)
            gl.uniform2f(U.R, cv.width, cv.height)
            gl.uniform1f(U.P, fase)
            gl.uniform1f(U.T, agora / 1000)
            gl.uniform1f(U.TT, tt)
            gl.uniform1f(U.MIX, (aj.mistura ?? c.mix) / 100)
            gl.uniform1f(U.SC, 0.5 + (c.tam / 100) * 1.2)
            gl.uniform1f(U.DIR, (c.dir / 100) * 2 * Math.PI)
            gl.uniform1f(U.BRI, (0.3 + (c.bri / 100) * 1.5) * ((aj.intensidade ?? 100) / 100))
            gl.uniform1f(U.DET, c.det / 100)
            gl.uniform1f(U.GR, (aj.grao ?? c.grao) / 100)
            gl.uniform1i(U.F, c.forma)
            gl.uniform1i(U.A, c.acab)
            gl.uniform3fv(U.C1, hexRgb(aj.cor1 || c.c1))
            gl.uniform3fv(U.C2, hexRgb(aj.cor2 || c.c2))
            gl.uniform3fv(U.BG, hexRgb(c.bg))
            // 08/12: o texto é a parte cara (canvas 2D); nas telas pequenas (prévias) ele é redesenhado
            // no máximo 30 vezes por segundo, e a textura só sobe quando o texto foi redesenhado
            let temTexto = false
            if (txg && c.txModo) {
                if (txc.width !== cv.width || txc.height !== cv.height) {
                    txc.width = cv.width
                    txc.height = cv.height
                    ultimoTexto = -1e9
                }
                const intervalo = cv.width < 800 ? 33 : 0
                if (agora - ultimoTexto >= intervalo || c !== cfgTexto) {
                    ultimoTexto = agora
                    cfgTexto = c
                    textoVisivel = desenharTexto(txg, txc.width, txc.height, c, fase)
                    if (textoVisivel) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, txc)
                }
                temTexto = textoVisivel
            }
            gl.uniform1i(U.TX, 0)
            gl.uniform1f(U.TXON, temTexto ? 1 : 0)
            gl.uniform1f(U.TXOP, 0.15 + (c.txOpac / 100) * 0.85)
            gl.uniform1i(U.TXM, c.txMist)
            gl.uniform1i(U.TXMASK, c.txModo === 2 && c.txTit === 5 ? 1 : 0)
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        },
        destruir() {
            gl.getExtension("WEBGL_lose_context")?.loseContext()
        }
    }
}

// miniatura (um quadro parado) para a aba Fundos: um só canvas para todas, sem gastar um WebGL por cartão
let canvasMini: HTMLCanvasElement | null = null
let desenhoMini: Desenho | null = null
export function miniaturaCriado(cfg: CfgCriado): string {
    if (!canvasMini) {
        canvasMini = document.createElement("canvas")
        canvasMini.width = 320
        canvasMini.height = 180
        desenhoMini = criarDesenho(canvasMini, { preserveDrawingBuffer: true })
    }
    if (!desenhoMini) return ""
    desenhoMini.quadro({ ...cfg, grao: 0 }, 0, 1000)
    return canvasMini.toDataURL("image/jpeg", 0.8)
}
