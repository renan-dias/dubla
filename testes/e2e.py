# Teste ponta a ponta: 2 jogadores, sala pública, cena da biblioteca, gravação com microfone falso, estreia, votação e pontos.
import sys, time, json, re
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
CENA = sys.argv[2] if len(sys.argv) > 2 else 'of-dragoes'
MODO = next((a.split('=')[1] for a in sys.argv if a.startswith('--modo=')), 'classico')
CAP = '/workspace/dub-jogo/capturas/'
erros = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
with sync_playwright() as p:
    args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=/workspace/dub-jogo/testes/fala-falsa.wav', '--autoplay-policy=no-user-gesture-required']
    br = p.chromium.launch(args=args, executable_path='/usr/bin/google-chrome', headless=True)
    def novo(nome, mobile=False):
        ctx = br.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1440, 'height': 900}, permissions=['microphone'], device_scale_factor=1)
        ctx.add_init_script("window.__pcs=[];const _P=window.RTCPeerConnection;window.RTCPeerConnection=function(...a){const p=new _P(...a);window.__pcs.push(p);return p};window.RTCPeerConnection.prototype=_P.prototype;")
        pg = ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and erros.append(f'[{nome}] {m.text}'))
        pg.on('response', lambda r: r.status >= 400 and erros.append(f'[{nome}] HTTP {r.status} {r.url}'))
        pg.on('pageerror', lambda e: erros.append(f'[{nome}] PAGEERROR {e}'))
        return pg
    A = novo('A'); B = novo('B', mobile=True)
    A.goto(BASE + '/'); A.wait_for_timeout(1500)
    if '--login' in sys.argv:
        log('login A:', A.evaluate("""async () => { const { authClient } = await import('/js/comum.js'); const a = await authClient(); const r = await a.signIn.email({ email: 'EMAIL_DA_CONTA_DE_TESTE', password: 'SENHA_DA_CONTA_DE_TESTE' }); return r.error ? 'erro' : 'ok'; }"""))
        A.reload(); A.wait_for_timeout(3000); log('topo A:', A.inner_text('#conta'))
    A.screenshot(path=CAP + '01-saguao.png')
    A.click('#btnCriar'); A.fill('#mNome', 'Ana Diretora'); A.fill('#mSala', 'Sessão de Teste'); A.check('#mPub'); A.click('#mOk')
    A.wait_for_url(re.compile(r'/sala\?c=')); cod = A.url.split('c=')[1]; log('sala', cod)
    A.wait_for_selector('[data-modo]'); A.wait_for_timeout(800)
    B.goto(BASE + '/'); B.wait_for_timeout(2500)
    assert cod in B.content(), 'sala pública não apareceu na lista'
    B.screenshot(path=CAP + '02-salas-publicas-celular.png')
    B.goto(BASE + '/sala?c=' + cod); B.wait_for_selector('#mNome'); B.fill('#mNome', 'Beto Voz'); B.click('#mOk')
    B.wait_for_selector('[data-modo]'); A.wait_for_timeout(2500)
    A.click('#vEntrar'); B.click('#vEntrar'); A.wait_for_timeout(9000)
    log('chamada A:', A.evaluate("window.__pcs.map(p=>p.connectionState)"), 'B:', B.evaluate("window.__pcs.map(p=>p.connectionState)"))
    A.screenshot(path=CAP + '04a-chamada-de-voz.png')
    A.click(f'[data-modo={MODO}]'); A.wait_for_timeout(600)
    A.click('#btnCena'); A.wait_for_selector(f'.cartaz[data-id={CENA}]'); A.wait_for_timeout(500); A.screenshot(path=CAP + '03-escolher-cena.png'); A.click(f'.cartaz[data-id={CENA}]')
    A.wait_for_timeout(1500); A.screenshot(path=CAP + '04-sala-saguao.png')
    A.click('#btnElenco'); A.wait_for_timeout(2500)
    jA = json.loads(A.evaluate(f"localStorage.getItem('dub_sala_{cod}')"))['jid']; jB = json.loads(B.evaluate(f"localStorage.getItem('dub_sala_{cod}')"))['jid']
    n = A.locator('[data-escalar]').count()
    for i in range(n):
        A.locator('[data-escalar]').nth(i).select_option(jA if i % 2 == 0 else jB); A.wait_for_timeout(1500)
    A.wait_for_timeout(1200); MODO == 'classico' and A.screenshot(path=CAP + '05-elenco.png'); B.screenshot(path=CAP + '05b-elenco-celular.png')
    A.click('#btnIniciar'); A.wait_for_selector('#bRec'); B.wait_for_selector('#bRec', timeout=15000); log('cabine aberta')
    def gravar_tudo(pg, nome):
        n = len(pg.query_selector_all('#lista .item-fala')); log(nome, 'tem', n, 'falas')
        for i in range(n):
            pg.wait_for_timeout(900); pg.click(f'#lista .item-fala[data-i="{i}"]'); pg.wait_for_timeout(400)
            pg.wait_for_function("!document.querySelector('#bRec').disabled", timeout=20000)
            if i == 0 and nome == 'A': pg.select_option('#selEf', 'radio')
            pg.click('#bRec'); pg.wait_for_timeout(1200)
            if i == 0: pg.screenshot(path=CAP + f'06-cabine-gravando-{nome}.png')
            pg.wait_for_function("document.querySelector('#estado').textContent.includes('salvo')", timeout=40000)
            log(nome, 'fala', i + 1, 'ok')
        pg.wait_for_timeout(500); pg.click('#bTake'); pg.wait_for_timeout(1500); pg.screenshot(path=CAP + f'07-cabine-ouvindo-{nome}.png')
        pg.wait_for_function("!document.querySelector('#bTake').disabled", timeout=20000)
    import threading
    gravar_tudo(A, 'A'); gravar_tudo(B, 'B')
    A.click('#bPronto'); B.click('#bPronto'); log('prontos')
    A.wait_for_selector('.cinema-sala', timeout=20000); B.wait_for_selector('.cinema-sala', timeout=20000)
    A.wait_for_timeout(4000); A.screenshot(path=CAP + '08-estreia-titulo.png')
    A.wait_for_timeout(6000); A.click('.barra-reacoes button[data-r=risada]'); B.click('.barra-reacoes button[data-r=aplauso]'); A.wait_for_timeout(600)
    A.screenshot(path=CAP + '09-estreia-cinema.png'); B.screenshot(path=CAP + '09b-estreia-celular.png')
    A.wait_for_selector('.alvo-voto', timeout=90000); B.wait_for_selector('.alvo-voto', timeout=20000); log('votação')
    A.click('.alvo-voto:not([style*=not-allowed])'); A.wait_for_timeout(500); A.screenshot(path=CAP + ('10-votacao.png' if MODO == 'classico' else f'10-votacao-{MODO}.png')); B.click('.alvo-voto:not([style*=not-allowed])')
    A.wait_for_selector('.podio', timeout=40000); A.wait_for_timeout(1500); A.screenshot(path=CAP + ('11-resultado.png' if MODO == 'classico' else f'11-resultado-{MODO}.png')); log('resultado ok')
    est = A.evaluate(f"fetch('/api/sala?c={cod}').then(r=>r.json())")
    log('placar', json.dumps(est['estado']['resultado']['placar'], ensure_ascii=False))
    niveis = A.evaluate("""async (g) => { const ctx = new AudioContext(); const out = []; for (const v of Object.values(g)) for (const t of Object.values(v)) { const ab = await ctx.decodeAudioData(await (await fetch(t.url)).arrayBuffer()); let m = 0; for (const x of ab.getChannelData(0)) m = Math.max(m, Math.abs(x)); out.push(+m.toFixed(3)); } return out; }""", est['estado']['gravacoes'])
    log('pico de cada take gravado:', niveis)
    if '--login' in sys.argv: log('perfil A depois:', A.evaluate("import('/js/comum.js').then(m=>m.api('/api/eu')).then(r=>[r.perfil.pontos,r.perfil.total,r.perfil.partidas,r.perfil.hoje])"))
    A.click('#bProx'); A.wait_for_selector('[data-modo]', timeout=15000); log('próxima rodada ok')
    br.close()
print('ERROS JS:', len(erros)); from collections import Counter
for e,c in Counter(re.sub(r'\?.*','',x)[:250] for x in erros).most_common(30): print(' ',c,'x',e)
