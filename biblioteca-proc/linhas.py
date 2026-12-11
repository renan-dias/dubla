import json, sys
def linhas(pal):
    out=[]; cur=None
    for w in pal:
        t=w["w"].strip()
        if cur and (w["ini"]-cur["fim"]>0.3 or (cur["txt"][-1:] in ".?!" and w["ini"]-cur["fim"]>0.08)) : out.append(cur); cur=None
        if not cur: cur={"ini":w["ini"],"fim":w["fim"],"txt":t}
        else: cur["fim"]=w["fim"]; cur["txt"]+=" "+t
    if cur: out.append(cur)
    return out
for nome in sys.argv[1:]:
    L=linhas(json.load(open(f"out/{nome}/palavras.json")))
    json.dump(L,open(f"out/{nome}/linhas.json","w"),ensure_ascii=False)
    print("=====",nome)
    for i,l in enumerate(L): print(f"{i:2d} {l['ini']:6.2f}-{l['fim']:6.2f} {l['txt']}")
