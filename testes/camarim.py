import sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
CAP = '/workspace/dub-jogo/capturas/'
erros = []
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture=/workspace/dub-jogo/testes/fala-falsa.wav'])
    pg = br.new_context(permissions=['microphone'], viewport={'width':1366,'height':900}).new_page()
    pg.on('pageerror', lambda e: erros.append(str(e))); pg.on('response', lambda r: r.status >= 400 and erros.append(f'{r.status} {r.url[:120]}'))
    pg.goto(BASE + '/camarim'); pg.wait_for_timeout(1500)
    print('login:', pg.evaluate("""async () => { const { authClient } = await import('/js/comum.js'); const a = await authClient(); const r = await a.signIn.email({ email: 'EMAIL_DA_CONTA_DE_TESTE', password: 'SENHA_DA_CONTA_DE_TESTE' }); return r.error ? (r.error.message || JSON.stringify(r.error)) : 'ok'; }"""))
    pg.reload(); pg.wait_for_timeout(4000)
    print('topo:', pg.inner_text('#conta'))
    pg.screenshot(path=CAP + '16-camarim-antes.png', full_page=True)
    if pg.query_selector('[data-comprar=telefone]'):
        pg.click('[data-comprar=telefone]'); pg.wait_for_timeout(2500)
        print('depois:', pg.inner_text('#perfil')[:200].replace('\n', ' | '))
        print('esquilo:', pg.inner_text('[data-comprar=esquilo]'))
        pg.click('[data-e=telefone]'); pg.wait_for_timeout(800)
        pg.screenshot(path=CAP + '17-camarim-efeito-liberado.png', full_page=True)
    br.close()
print('erros:', erros)
