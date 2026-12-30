#!/usr/bin/env python3
"""Validate the showcase data before publishing. Exit code 1 on any error.
Usage: python3 tools/validate_data.py   (run from the repo root; needs Pillow)"""
import json, os, re, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data')
KINDS = {'paint', 'build'}
STATUSES = {'concept', 'detailed', 'validated', 'submitted', 'approved'}
GROUPS = {'buggy2', 'buggy4', 'furniture', 'other'}
RESULTS = {'pass', 'fail', 'not_run'}
errors, warns = [], []
def image_quality(path):
    """Object fill (share of frame width) and native detail (mean loss on a half-res round trip, object pixels only).
    Upscaled or blurry renders score low on detail."""
    import numpy as np
    im = Image.open(path).convert('RGB'); a = np.asarray(im, float)
    # Backdrop per row from the outer 6% columns on each side, so a lit floor or a gradient backdrop isn't counted as the model
    w = a.shape[1]; k = max(8, int(w * .06))
    bg = np.median(np.concatenate([a[:, :k], a[:, -k:]], axis=1), axis=1, keepdims=True)
    mask = np.abs(a - bg).sum(2) > 36
    if not mask.any(): return 0.0, 0.0
    xs = np.nonzero(mask)[1]; fill = (xs.max() - xs.min()) / a.shape[1]
    g = im.convert('L'); ga = np.asarray(g, float)
    d = np.asarray(g.resize((g.width // 2, g.height // 2), Image.LANCZOS).resize(g.size, Image.LANCZOS), float)
    return float(fill), float(np.abs(ga - d)[mask].mean())

MIN_DETAIL = 1.2   # calibrated against upscaled renders (0.4-0.6); a native supersampled render scores well above
MIN_FILL = 0.6

def err(i, m): errors.append(f'{i}: {m}')
def warn(i, m): warns.append(f'{i}: {m}')
def need(i, obj, keys, where=''):
    for k in keys:
        if k not in obj or obj[k] in (None, ''): err(i, f'missing {where}{k}')

idx = json.load(open(os.path.join(D, 'items.json')))
ids = idx.get('items', [])
if len(ids) != len(set(ids)): err('items.json', 'duplicate ids')
on_disk = {d for d in os.listdir(os.path.join(D, 'items')) if os.path.isdir(os.path.join(D, 'items', d))}
for extra in on_disk - set(ids): warn(extra, 'folder exists but is not listed in data/items.json')
for i in ids:
    base = os.path.join(D, 'items', i)
    f = os.path.join(base, 'item.json')
    if not re.fullmatch(r'[a-z0-9_]+', i): err(i, 'id must be lowercase letters, digits and _')
    if not os.path.exists(f): err(i, 'item.json missing'); continue
    try: it = json.load(open(f))
    except Exception as e: err(i, f'item.json is not valid JSON: {e}'); continue
    need(i, it, ['id', 'title', 'kind', 'status', 'date', 'group', 'summary', 'kit', 'media', 'texture_budget', 'checks'])
    if it.get('id') != i: err(i, 'id does not match folder name')
    if it.get('kind') not in KINDS: err(i, f'kind must be one of {sorted(KINDS)}')
    if it.get('status') not in STATUSES: err(i, f'status must be one of {sorted(STATUSES)}')
    if it.get('group') not in GROUPS: err(i, f'group must be one of {sorted(GROUPS)}')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(it.get('date', ''))): err(i, 'date must be YYYY-MM-DD')
    need(i, it.get('kit', {}), ['name', 'product_type', 'product_label'], 'kit.')
    if it.get('kind') == 'paint' and not it.get('kit', {}).get('base_model'): err(i, 'paint items need kit.base_model')
    m = it.get('media', {})
    def exists(rel, what):
        p = os.path.join(base, rel)
        if not os.path.isfile(p): err(i, f'{what} file not found: {rel}'); return None
        return p
    h = exists(m.get('hero', ''), 'hero')
    if h:
        w, hh = Image.open(h).size
        if (w, hh) != (1200, 900): err(i, f'hero must be 1200x900 (is {w}x{hh})')
    tt = m.get('turntable')
    vw = m.get('views') or []
    if not tt and not vw and not m.get('glb'): err(i, 'needs media.views (8 to 16 angles) or media.glb')
    if vw:
        if not 8 <= len(vw) <= 16: err(i, f'views: use 8 to 16 angles (has {len(vw)})')
        for x in vw:
            p = exists(x.get('src', ''), 'view')
            if p and Image.open(p).size != (1200, 900): err(i, f"view {x.get('src')} must be 1200x900 (is {Image.open(p).size})")
            elif p:
                fill, det = image_quality(p)
                gate = err if it.get('status') != 'concept' else warn
                if det < MIN_DETAIL: gate(i, f"view {x.get('src')} looks soft or upscaled (detail {det:.2f} < {MIN_DETAIL}); render at 2x and downsample")
                if fill < MIN_FILL and 'close' not in (x.get('label') or '').lower() and 'top' not in (x.get('label') or '').lower():
                    gate(i, f"view {x.get('src')}: model fills only {fill:.0%} of the width (min {MIN_FILL:.0%})")
    if tt:
        n = tt.get('count', 0)
        if n < 36: err(i, f'turntable needs at least 24 frames (has {n}); 120 recommended')
        sizes = set()
        for k in range(n):
            p = exists(tt['pattern'].replace('{i}', str(k).zfill(tt.get('pad', 2))), f'turntable frame {k}')
            if p: sizes.add(Image.open(p).size)
        if len(sizes) > 1: err(i, f'turntable frames differ in size: {sizes}')
        if sizes and min(s[0] for s in sizes) < 800: warn(i, 'turntable frames under 800 px wide look soft; render 960x720')
    if m.get('glb'): exists(m['glb'], 'glb')
    for g in m.get('gallery', []): exists(g.get('src', ''), 'gallery'); need(i, g, ['caption'], 'gallery.')
    px = 0
    for t in it.get('textures', []):
        need(i, t, ['file', 'w', 'h', 'format', 'role'], 'textures.')
        p = exists(t.get('file', ''), 'texture')
        if p:
            real = Image.open(p).size
            if real != (t.get('w'), t.get('h')): err(i, f"texture {t['file']} is {real[0]}x{real[1]}, item.json says {t.get('w')}x{t.get('h')}")
            px += real[0] * real[1]
    tb = it.get('texture_budget', {})
    if px > tb.get('max_px', 0): err(i, f'texture pixels {px} exceed budget {tb.get("max_px")}')
    if len(it.get('textures', [])) > tb.get('max_count', 0): err(i, 'too many texture files')
    for c in it.get('checks', []):
        need(i, c, ['name', 'result'], 'checks.')
        if c.get('result') not in RESULTS: err(i, f"check {c.get('name')}: result must be one of {sorted(RESULTS)}")
    if it.get('kind') == 'paint':
        names = {c.get('name'): c.get('result') for c in it.get('checks', [])}
        for req in ('stock_residue', 'seam_continuity'):
            if req not in names: err(i, f'paint items must report the {req} check')
        if it.get('status') != 'concept':
            if it.get('paint_method') != 'bake_v1': err(i, 'paint items past concept must be made with the seam-safe bake pipeline (paint_method: "bake_v1")')
            bad = [n for n in ('stock_residue', 'seam_continuity') if names.get(n) != 'pass']
            if bad: err(i, f'paint items past concept need {bad} passing')
    if it.get('status') in ('validated', 'submitted', 'approved'):
        bad = [c['name'] for c in it.get('checks', []) if c.get('result') != 'pass']
        if bad: err(i, f'status {it["status"]} needs every check passing; not passing: {bad}')
        if not it.get('checks'): err(i, f'status {it["status"]} needs checks')
    if it.get('kind') == 'build':
        g = it.get('geometry')
        if not g: err(i, 'build items need geometry')
        else:
            for l in g.get('lods', []):
                if l['tris'] > l['tris_budget'] or l['verts'] > l['verts_budget']: err(i, f"{l['name']} over budget")
    for a in it.get('assets', []):
        need(i, a, ['file', 'source', 'licence'], 'assets.')
        lic = str(a.get('licence', '')).upper()
        if not (lic == 'CC0' or lic.startswith('CC-BY') or lic.startswith('CC BY')) or any(x in lic for x in ('NC', 'ND')):
            err(i, f"asset {a.get('file')}: licence {a.get('licence')} is not allowed (CC0 or CC-BY only)")
for w in warns: print('warning:', w)
for e in errors: print('ERROR:', e)
print(f'{len(ids)} items, {len(errors)} errors, {len(warns)} warnings')
sys.exit(1 if errors else 0)
