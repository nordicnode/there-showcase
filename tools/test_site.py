#!/usr/bin/env python3
"""Headless browser QA for the showcase. Serves the repo locally, loads every page,
and fails on console errors, failed requests, or a turntable that doesn't turn.
Usage: python3 tools/test_site.py [--shots DIR]   (needs: pip install playwright && playwright install chromium)"""
import json, os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
if shots: os.makedirs(shots, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Q, directory=ROOT)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{port}/'
ids = json.load(open(os.path.join(ROOT, 'data/items.json')))['items']
fails = []
def check(page, url, name, size):
    errs = []
    page.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
    page.on('pageerror', lambda e: errs.append('js: ' + str(e)))
    page.on('requestfailed', lambda r: 'fonts.g' not in r.url and errs.append('request failed: ' + r.url))
    page.on('response', lambda r: r.status >= 400 and errs.append(f'HTTP {r.status}: {r.url}'))
    page.goto(url, wait_until='networkidle')
    page.wait_for_timeout(600)
    if shots: page.screenshot(path=f'{shots}/{name}_{size}.png', full_page=True)
    return errs
with sync_playwright() as p:
    b = p.chromium.launch()
    for size, vp in (('desktop', dict(width=1366, height=900)), ('mobile', dict(width=390, height=844))):
        ctx = b.new_context(viewport=vp, device_scale_factor=1)
        pg = ctx.new_page(); e = check(pg, base, 'index', size)
        n = pg.locator('.card').count()
        if n != len(ids): e.append(f'index shows {n} cards, expected {len(ids)}')
        pg.locator('button[data-f=kind][data-v=build]').click()
        if pg.locator('.card').count() >= n and n > 1: e.append('kind filter did not filter')
        fails += [f'index ({size}): {x}' for x in e]
        for i in ids:
            pg = ctx.new_page(); e = check(pg, f'{base}item.html?id={i}', i, size)
            if pg.locator('.spin').count():
                pg.wait_for_function("!document.querySelector('.spin .load')", timeout=20000)
                pg.locator('.spin .play').click()
                pg.wait_for_timeout(300)
                snap = lambda: pg.evaluate("document.querySelector('.spin canvas').toDataURL('image/png').length + ':' + document.querySelector('.spin canvas').toDataURL('image/png').slice(-200)")
                a = snap()
                bx = pg.locator('.spin canvas').bounding_box()
                pg.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); pg.mouse.down()
                pg.mouse.move(bx['x'] + bx['width'] / 2 - 200, bx['y'] + bx['height'] / 2, steps=8); pg.mouse.up()
                pg.wait_for_timeout(300)
                if snap() == a: e.append('turntable did not turn on drag')
                if pg.evaluate("(() => { const c = document.querySelector('.spin canvas'); const d = c.getContext('2d').getImageData(c.width/2, c.height/2, 1, 1).data; return d[3]; })()") == 0:
                    e.append('turntable canvas is blank')
            elif pg.locator('.views').count():
                first = pg.locator('.views .strip button').count()
                if first < 8: e.append(f'only {first} views')
                pg.locator('.views .play').click()
                pg.locator('.views .strip button').nth(2).click(); pg.wait_for_timeout(900)
                if pg.locator('.views .strip button').nth(2).get_attribute('aria-current') != 'true': e.append('view strip did not switch view')
                if pg.evaluate("[...document.querySelectorAll('.views .frame img')].some(i => i.classList.contains('on') && i.naturalWidth > 0)") is False: e.append('view image did not load')
            elif pg.locator('model-viewer').count():
                pg.wait_for_function("document.querySelector('model-viewer').loaded === true", timeout=15000)
            else: e.append('no viewer on page')
            if 'isn\'t in the showcase' in pg.content(): e.append('item failed to load')
            fails += [f'{i} ({size}): {x}' for x in e]
            pg.close()
        ctx.close()
    b.close()
for f in fails: print('FAIL', f)
print(f'{len(ids)} items x 2 viewports, {len(fails)} failures')
sys.exit(1 if fails else 0)
