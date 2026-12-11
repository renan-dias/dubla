import json, subprocess, sys, os, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
CLIPES = {
 "armadilha": ("ed.mp4", 428, 493),
 "vem-te-pegar": ("notld.mp4", 326, 388),
 "redacao": ("hgf.mp4", 155, 191),
 "termino-espaco": ("tos.mp4", 20, 58),
 "vendedor": ("cosmos.ogv", 139, 202),
 "dragoes": ("sintel.mp4", 114, 141),
 "homem-de-aco": ("superman.ogv", 38, 80),
 "coelho": ("bbb.ogv", 62, 118),
}
os.makedirs("out", exist_ok=True)
m = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=8)
sel = sys.argv[1:] or list(CLIPES)
for nome in sel:
    src, a, b = CLIPES[nome]; d = f"out/{nome}"; os.makedirs(d, exist_ok=True)
    run = lambda *c: subprocess.run(list(c), check=True)
    run("ffmpeg","-y","-loglevel","error","-ss",str(a),"-to",str(b),"-i",f"../biblioteca-src/{src}","-vf","scale=-2:480","-c:v","libx264","-preset","medium","-crf","26","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-ac","2","-movflags","+faststart",f"{d}/video.mp4")
    run("ffmpeg","-y","-loglevel","error","-ss","3","-i",f"{d}/video.mp4","-frames:v","1","-vf","scale=480:-2","-q:v","5",f"{d}/thumb.jpg")
    run("ffmpeg","-y","-loglevel","error","-i",f"{d}/video.mp4","-ar","44100","-ac","2",f"{d}/mix.wav")
    run(sys.executable,"-m","demucs","--two-stems","vocals","-n","htdemucs","-o",f"{d}/sep",f"{d}/mix.wav")
    voc=f"{d}/sep/htdemucs/mix/vocals.wav"; inst=f"{d}/sep/htdemucs/mix/no_vocals.wav"
    run("ffmpeg","-y","-loglevel","error","-i",inst,"-c:a","aac","-b:a","112k",f"{d}/fundo.m4a")
    run("ffmpeg","-y","-loglevel","error","-i",voc,"-ac","1","-c:a","aac","-b:a","64k",f"{d}/voz.m4a")
    # transcrição com tempo por palavra sobre a voz isolada
    run("ffmpeg","-y","-loglevel","error","-i",voc,"-ac","1","-ar","16000",f"{d}/voz16.wav")
    au,_ = sf.read(f"{d}/voz16.wav", dtype="float32")
    segs,_ = m.transcribe(au, language="en", word_timestamps=True, vad_filter=False)
    palavras=[{"ini":w.start,"fim":w.end,"w":w.word} for s in segs for w in s.words]
    json.dump(palavras, open(f"{d}/palavras.json","w"), ensure_ascii=False)
    print(nome, "ok", len(palavras), flush=True)
