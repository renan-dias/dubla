import sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture=/workspace/dub-jogo/testes/fala-falsa.wav','--autoplay-policy=no-user-gesture-required'])
    pg = br.new_context(permissions=['microphone']).new_page()
    pg.on('console', lambda m: print('console', m.type, m.text[:200]))
    pg.goto(BASE + '/camarim'); pg.wait_for_timeout(1000)
    r = pg.evaluate("""async () => {
      const out = {};
      const raw = await navigator.mediaDevices.getUserMedia({audio:true});
      const c0 = new AudioContext(); const an0 = c0.createAnalyser(); c0.createMediaStreamSource(raw).connect(an0);
      await new Promise(r=>setTimeout(r,1500)); const a=new Float32Array(2048); an0.getFloatTimeDomainData(a); out.bruto = Math.max(...a.map(Math.abs));
      const { Microfone, audioCtx } = await import('/js/mic.js');
      out.ctxState = audioCtx().state;
      const nivel = async (ia, ef) => { localStorage.setItem('dub_ruidoIA', ia?'1':'0'); const m = new Microfone(); await m.abrir(); m.setEfeito(ef); let mx=0; for (let i=0;i<20;i++){ await new Promise(r=>setTimeout(r,100)); mx=Math.max(mx,m.nivel()); } m.fechar(); return [mx, m.rnAtivo]; };
      out.semIA = await nivel(false,'natural'); out.comIA = await nivel(true,'natural'); out.radio = await nivel(false,'radio'); out.robo = await nivel(false,'robo'); out.esquilo = await nivel(false,'esquilo');
      { localStorage.setItem('dub_ruidoIA','1'); const m = new Microfone(); await m.abrir(); const rec = m.gravador(); const ch=[]; rec.ondataavailable=e=>ch.push(e.data); rec.start(); await new Promise(r=>setTimeout(r,3000)); await new Promise(r=>{rec.onstop=r; rec.stop();});
        const b = new Blob(ch); const ab = await audioCtx().decodeAudioData(await b.arrayBuffer()); const d = ab.getChannelData(0); let mx=0; for (const v of d) mx=Math.max(mx,Math.abs(v)); out.gravado = [b.size, ab.duration, mx, rec.mimeType]; }
      return out; }""")
    print(r); br.close()
