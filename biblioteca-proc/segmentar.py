import json, sys, numpy as np, soundfile as sf
def vad(x, sr, sens=0.35, pausa=0.4):
    hop=int(sr*0.02); win=hop*2; n=(len(x)-win)//hop
    en=np.array([10*np.log10(np.mean(x[i*hop:i*hop+win]**2)+1e-10) for i in range(n)])
    o=np.sort(en); piso=o[int(n*.15)]; topo=o[int(n*.97)]; lim=piso+max(6,(topo-piso)*sens); lb=lim-4
    on=False; segs=[]; ini=None
    for i,e in enumerate(en):
        if not on and e>lim: on=True; ini=i
        elif on and e<lb: on=False; segs.append([ini*hop/sr-.08,i*hop/sr+.12])
    if on: segs.append([ini*hop/sr, n*hop/sr])
    u=[]
    for s in segs:
        if u and s[0]-u[-1][1]<pausa: u[-1][1]=s[1]
        else: u.append(s)
    return [s for s in u if s[1]-s[0]>=.35]
if __name__=="__main__":
 for nome in sys.argv[1:]:
    x,sr=sf.read(f"out/{nome}/voz16.wav",dtype="float32")
    segs=vad(x,sr); pal=json.load(open(f"out/{nome}/palavras.json"))
    print("=====",nome,len(segs),"segs", len(pal),"palavras")
    for a,b in segs:
        t=" ".join(w["w"].strip() for w in pal if a-.15<=(w["ini"]+w["fim"])/2<=b+.15)
        print(f"  {a:6.2f}-{b:6.2f} ({b-a:4.1f}) {t}")
    print("  palavras fora:", " ".join(f'{w["w"].strip()}@{w["ini"]:.1f}' for w in pal if not any(a-.15<=(w["ini"]+w["fim"])/2<=b+.15 for a,b in segs)))
