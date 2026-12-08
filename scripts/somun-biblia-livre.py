import json, re, sys
src, dst = sys.argv[1], sys.argv[2]
LIVROS = [("GEN","Gênesis","Gn"),("EXO","Êxodo","Êx"),("LEV","Levítico","Lv"),("NUM","Números","Nm"),("DEU","Deuteronômio","Dt"),
("JOS","Josué","Js"),("JDG","Juízes","Jz"),("RUT","Rute","Rt"),("1SA","1 Samuel","1Sm"),("2SA","2 Samuel","2Sm"),("1KI","1 Reis","1Rs"),
("2KI","2 Reis","2Rs"),("1CH","1 Crônicas","1Cr"),("2CH","2 Crônicas","2Cr"),("EZR","Esdras","Ed"),("NEH","Neemias","Ne"),("EST","Ester","Et"),
("JOB","Jó","Jó"),("PSA","Salmos","Sl"),("PRO","Provérbios","Pv"),("ECC","Eclesiastes","Ec"),("SOL","Cânticos","Ct"),("ISA","Isaías","Is"),
("JER","Jeremias","Jr"),("LAM","Lamentações","Lm"),("EZE","Ezequiel","Ez"),("DAN","Daniel","Dn"),("HOS","Oseias","Os"),("JOE","Joel","Jl"),
("AMO","Amós","Am"),("OBA","Obadias","Ob"),("JON","Jonas","Jn"),("MIC","Miqueias","Mq"),("NAH","Naum","Na"),("HAB","Habacuque","Hc"),
("ZEP","Sofonias","Sf"),("HAG","Ageu","Ag"),("ZEC","Zacarias","Zc"),("MAL","Malaquias","Ml"),("MAT","Mateus","Mt"),("MAR","Marcos","Mc"),
("LUK","Lucas","Lc"),("JOH","João","Jo"),("ACT","Atos","At"),("ROM","Romanos","Rm"),("1CO","1 Coríntios","1Co"),("2CO","2 Coríntios","2Co"),
("GAL","Gálatas","Gl"),("EPH","Efésios","Ef"),("PHI","Filipenses","Fp"),("COL","Colossenses","Cl"),("1TH","1 Tessalonicenses","1Ts"),
("2TH","2 Tessalonicenses","2Ts"),("1TI","1 Timóteo","1Tm"),("2TI","2 Timóteo","2Tm"),("TIT","Tito","Tt"),("PHM","Filemom","Fm"),
("HEB","Hebreus","Hb"),("JAM","Tiago","Tg"),("1PE","1 Pedro","1Pe"),("2PE","2 Pedro","2Pe"),("1JO","1 João","1Jo"),("2JO","2 João","2Jo"),
("3JO","3 João","3Jo"),("JUD","Judas","Jd"),("REV","Apocalipse","Ap")]
idx = {c: i for i, (c, _, _) in enumerate(LIVROS)}
books = [{"number": i + 1, "name": n, "abbreviation": a, "chapters": []} for i, (_, n, a) in enumerate(LIVROS)]

def limpar(t):
    # palavras que a tradução acrescenta vêm entre colchetes: tira os colchetes, fica a palavra
    t = t.replace("[", "").replace("]", "")
    t = re.sub(r"\s+([.,;:!?)])", r"\1", t)
    t = re.sub(r"([(])\s+", r"\1", t)
    return re.sub(r"\s{2,}", " ", t).strip()

n = 0
for linha in open(src, encoding="utf-8-sig"):
    linha = linha.rstrip("\n")
    if not linha.strip():
        continue
    m = re.match(r"^(\w{3}) (\d+):(\d+) (.*)$", linha)
    if not m:
        raise SystemExit("linha estranha: " + linha[:80])
    cod, cap, ver, txt = m.group(1), int(m.group(2)), int(m.group(3)), limpar(m.group(4))
    b = books[idx[cod]]
    if not b["chapters"] or b["chapters"][-1]["number"] != cap:
        b["chapters"].append({"number": cap, "verses": []})
    b["chapters"][-1]["verses"].append({"number": ver, "text": txt})
    n += 1

copyright = ("Bíblia Livre — Copyright © 2018 Diego Santos, Mario Sérgio e Marco Teles "
             "(http://sites.google.com/site/biblialivre/). Licença Creative Commons Atribuição 3.0 Brasil "
             "(http://creativecommons.org/licenses/by/3.0/br/). Texto obtido em eBible.org; no somun os colchetes "
             "das palavras acrescentadas e os espaços antes da pontuação foram tirados.")
bible = {"name": "Bíblia Livre", "metadata": {"title": "Bíblia Livre", "copyright": copyright}, "copyright": copyright, "books": books}
json.dump(["pl_biblia_livre", bible], open(dst, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("versiculos", n, "livros", sum(1 for b in books if b["chapters"]))
