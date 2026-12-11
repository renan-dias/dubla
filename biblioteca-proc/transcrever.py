import sys, json, subprocess
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=8)
for nome, lim in [("tos",800),("ed",700),("cosmos",750),("sintel",900),("superman",650),("hgf",1500),("notld",1500)]:
    src = [f for f in __import__('glob').glob(f"../biblioteca-src/{nome}.*")][0]
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",src,"-t",str(lim),"-ac","1","-ar","16000",f"{nome}.wav"],check=True)
    import soundfile as sf; a,_sr=sf.read(f"{nome}.wav",dtype="float32"); segs,_ = m.transcribe(a, language="en", vad_filter=True)
    out=[{"ini":round(s.start,2),"fim":round(s.end,2),"txt":s.text.strip()} for s in segs]
    json.dump(out, open(f"{nome}.json","w"), ensure_ascii=False, indent=0)
    print(nome, len(out), flush=True)
