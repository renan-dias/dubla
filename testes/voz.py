import sys, re
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture=/workspace/dub-jogo/testes/fala-falsa.wav','--autoplay-policy=no-user-gesture-required'])
    pgs = []
    for nome in 'AB':
        ctx = br.new_context(permissions=['microphone'])
        ctx.add_init_script("window.__pcs=[];const _P=window.RTCPeerConnection;window.RTCPeerConnection=function(...a){const p=new _P(...a);window.__pcs.push(p);p.addEventListener('icecandidate',e=>e.candidate&&console.log('cand',e.candidate.candidate.slice(0,80)));return p};window.RTCPeerConnection.prototype=_P.prototype;")
        pg = ctx.new_page(); pg.on('console', lambda m, n=nome: m.type in ('warning','error','log') and print(n, m.type, m.text[:160])); pgs.append(pg)
    A, B = pgs
    A.goto(BASE + '/'); A.wait_for_timeout(1500); A.click('#btnCriar'); A.fill('#mNome', 'Ana'); A.click('#mOk'); A.wait_for_url(re.compile(r'/sala\?c=')); cod = A.url.split('c=')[1]
    B.goto(BASE + '/sala?c=' + cod); B.wait_for_selector('#mNome'); B.fill('#mNome', 'Beto'); B.click('#mOk'); B.wait_for_selector('[data-modo]'); A.wait_for_timeout(2000)
    A.click('#vEntrar'); B.click('#vEntrar')
    for i in range(10):
        A.wait_for_timeout(2000)
        print(i, 'A', A.evaluate("window.__pcs.map(p=>[p.connectionState,p.signalingState,p.iceConnectionState])"), 'B', B.evaluate("window.__pcs.map(p=>[p.connectionState,p.signalingState,p.iceConnectionState])"))
    br.close()
