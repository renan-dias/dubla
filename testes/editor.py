import sys, time, re
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
IA = '--ia' in sys.argv
CAP = '/workspace/dub-jogo/capturas/'
erros = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page()
    pg.on('console', lambda m: (m.type == 'error' and 'Failed to load' not in m.text and erros.append(m.text)) or (('separ' in m.text.lower() or 'ort' in m.text.lower()) and print('  console:', m.text[:200])))
    pg.on('pageerror', lambda e: erros.append('PAGEERROR ' + str(e)))
    pg.on('response', lambda r: r.status >= 400 and 'get-session' not in r.url and erros.append(f'HTTP {r.status} {r.url[:150]}'))
    pg.goto(BASE + '/editor'); pg.wait_for_timeout(1500); pg.screenshot(path=CAP + '12-editor-inicio.png')
    pg.set_input_files('#arq', '/workspace/dub-jogo/testes/cena-teste.mp4')
    pg.wait_for_selector('#bRap', timeout=20000); pg.wait_for_timeout(3000); log('vídeo aberto')
    if IA:
        t0 = time.time(); pg.click('#bIA')
        pg.wait_for_function("/Pronto em|Separação pronta|falhou/.test(document.body.innerText)", timeout=900000, polling=3000)
        log('IA terminou em', round(time.time() - t0), 's:', pg.inner_text('#pSep')[:300])
    else:
        pg.click('#bRap'); pg.wait_for_function("/Pronto em|Separação pronta/.test(document.querySelector('#pSep').innerText)", timeout=60000); log('rápida:', pg.inner_text('#pSep')[:200])
    pg.wait_for_timeout(500); pg.screenshot(path=CAP + ('13-editor-separacao-ia.png' if IA else '13-editor-separacao.png'))
    pg.click('#bAuto'); pg.wait_for_timeout(6000); log('auto feito:', pg.inner_text('#persLista').replace(chr(10),' | '))
    pg.screenshot(path=CAP + '14-editor-auto-marcacao.png')
    pg.fill('#titulo', 'Teste automático do editor')
    pg.click('#bSalvar'); pg.wait_for_function("/Salva!/.test(document.querySelector('#salvoMsg').textContent)", timeout=180000); log('salvo:', pg.inner_text('#salvoMsg'))
    pg.screenshot(path=CAP + '15-editor-salvo.png')
    br.close()
print('ERROS:', len(erros)); [print(' ', e[:300]) for e in erros[:20]]
