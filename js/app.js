/* There Showcase: renders the catalogue from data/items.json and data/items/<id>/item.json. */
const DATA = 'data/';
const GROUPS = {
  buggy2:   { title: '2-Seater Buggy paint jobs', sub: 'Original liveries for the stock 2-Seater Buggy (Vehicle Painter kit). Textures only; There\'s geometry is never redistributed.' },
  buggy4:   { title: '4-Seater Buggy paint jobs', sub: 'Original liveries for the 4-Seater Buggy.' },
  furniture:{ title: 'Furniture', sub: 'Builder Kit furniture modelled and textured from scratch, with LODs and collision to There\'s budgets.' },
  other:    { title: 'Other items', sub: '' },
};
const STATUS_ORDER = ['approved', 'submitted', 'validated', 'detailed', 'concept'];
const STATUS_HELP = {
  concept: 'Design preview. Not yet ready to submit.',
  detailed: 'Fully painted. Final checks still running.',
  validated: 'Passes every automated check. Ready to submit.',
  submitted: 'Submitted to There for peer review.',
  approved: 'Approved by There and on sale in-world.',
};

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-GB');
const tbucks = n => n == null ? '' : `T$${fmt(n)}`;
const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const media = (id, f) => `${DATA}items/${encodeURIComponent(id)}/${f}`;

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}
async function loadAll() {
  const idx = await getJSON(DATA + 'items.json');
  const items = await Promise.all(idx.items.map(id => getJSON(`${DATA}items/${id}/item.json`)));
  return { idx, items };
}
function chips(it) {
  return `<span class="chip ${esc(it.kind)}">${esc(it.kind)}</span><span class="chip ${esc(it.status)}" title="${esc(STATUS_HELP[it.status] || '')}">${esc(it.status)}</span>`;
}
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1400);
}

/* ---------- Index ---------- */
async function renderIndex() {
  const { idx, items } = await loadAll();
  const kinds = { all: 'All', paint: 'Paint jobs', build: 'Builds' };
  const statuses = ['all', ...STATUS_ORDER.filter(s => items.some(i => i.status === s))];
  const params = new URLSearchParams(location.search);
  const state = { kind: params.get('kind') || 'all', status: params.get('status') || 'all' };

  $('#stats').innerHTML = [
    [items.length, 'items'],
    [items.filter(i => i.kind === 'paint').length, 'paint jobs'],
    [items.filter(i => i.kind === 'build').length, 'builds'],
    [items.filter(i => ['validated', 'submitted', 'approved'].includes(i.status)).length, 'ready or on sale'],
  ].filter(([n]) => n > 0).map(([n, l]) => `<span class="stat"><b>${n}</b>${n === 1 ? l.replace(/s$/, '').replace('paint jobs', 'paint job') : l}</span>`).join('');

  const seg = (name, opts, labels) => `<div class="seg" role="group" aria-label="${name}">${opts.map(o =>
    `<button data-f="${name}" data-v="${o}" aria-pressed="${state[name] === o}">${esc(labels ? labels[o] : (o === 'all' ? 'Any status' : o[0].toUpperCase() + o.slice(1)))}</button>`).join('')}</div>`;
  $('#toolbar').innerHTML = seg('kind', Object.keys(kinds), kinds) + seg('status', statuses) + `<span class="count" id="count"></span>`;
  $('#toolbar').addEventListener('click', e => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    state[b.dataset.f] = b.dataset.v;
    $('#toolbar').querySelectorAll(`button[data-f="${b.dataset.f}"]`).forEach(x => x.setAttribute('aria-pressed', x === b));
    const q = new URLSearchParams(); if (state.kind !== 'all') q.set('kind', state.kind); if (state.status !== 'all') q.set('status', state.status);
    history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
    draw();
  });

  function card(it) {
    const price = it.pricing?.for_sale ? ` · ${tbucks(it.pricing.suggested_price)}` : '';
    return `<a class="card" href="item.html?id=${encodeURIComponent(it.id)}">
      <div class="ph"><img loading="lazy" src="${media(it.id, it.media.hero)}" alt="${esc(it.title)}" width="1200" height="900"></div>
      <div class="bd"><h3>${esc(it.title)}</h3><p>${esc(it.summary)}</p>
      <div class="chips">${chips(it)}</div>
      <div class="note" style="margin:8px 0 0">${esc(it.kit.product_label)} · ${date(it.date)}${price}</div></div></a>`;
  }
  function draw() {
    const shown = items.filter(i => (state.kind === 'all' || i.kind === state.kind) && (state.status === 'all' || i.status === state.status))
      .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    $('#count').textContent = `${shown.length} of ${items.length}`;
    const byGroup = {};
    shown.forEach(i => (byGroup[i.group in GROUPS ? i.group : 'other'] ||= []).push(i));
    const html = Object.keys(GROUPS).filter(g => byGroup[g]).map(g => `<section class="group" id="${g}">
      <h2>${esc(GROUPS[g].title)} <small>${byGroup[g].length}</small></h2>${GROUPS[g].sub ? `<p class="sub">${esc(GROUPS[g].sub)}</p>` : ''}
      <div class="grid">${byGroup[g].map(card).join('')}</div></section>`).join('');
    $('#groups').innerHTML = html || '<div class="empty">Nothing matches those filters.</div>';
  }
  draw();
  $('#updated').textContent = idx.updated ? `Updated ${date(idx.updated)}` : '';
}

/* ---------- Turntable ---------- */
function turntable(host, it) {
  const tt = it.media.turntable, n = tt.count;
  const src = i => media(it.id, tt.pattern.replace('{i}', String(i).padStart(tt.pad || 2, '0')));
  host.innerHTML = `<div class="spin" tabindex="0" aria-label="${esc(it.title)}, 360 degree view. Drag or use arrow keys to turn.">
      <img alt="${esc(it.title)} turntable" src="${src(0)}"><div class="loading"><i></i></div></div>
    <div class="stagebar"><button type="button" aria-label="Pause">❚❚</button>
      <input type="range" min="0" max="${n - 1}" value="0" aria-label="Rotate"><span class="hint">Drag to spin</span></div>`;
  const spin = $('.spin', host), img = $('img', spin), bar = $('.loading i', spin), range = $('input', host), btn = $('button', host);
  const frames = []; let loaded = 0;
  for (let i = 0; i < n; i++) { const im = new Image(); im.onload = im.onerror = () => { bar.style.width = (++loaded / n * 100) + '%'; if (loaded === n) bar.parentNode.remove(); }; im.src = src(i); frames.push(im); }
  let pos = 0, vel = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, dragging = false, lastX = 0, lastT = 0;
  const show = () => { const i = ((Math.round(pos) % n) + n) % n; if (img.dataset.i != i) { img.src = frames[i].src; img.dataset.i = i; range.value = i; } };
  const setPlay = p => { playing = p; btn.textContent = p ? '❚❚' : '►'; btn.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
  setPlay(playing);
  btn.onclick = () => setPlay(!playing);
  range.oninput = () => { setPlay(false); vel = 0; pos = +range.value; show(); };
  spin.addEventListener('pointerdown', e => { dragging = true; setPlay(false); vel = 0; lastX = e.clientX; lastT = performance.now(); spin.setPointerCapture(e.pointerId); spin.classList.add('dragging'); });
  spin.addEventListener('pointermove', e => {
    if (!dragging) return; const now = performance.now(), dx = e.clientX - lastX, step = spin.clientWidth / (n * 1.4);
    pos -= dx / step; vel = -(dx / step) / Math.max(1, now - lastT) * 16; lastX = e.clientX; lastT = now; show();
  });
  const end = () => { dragging = false; spin.classList.remove('dragging'); };
  spin.addEventListener('pointerup', end); spin.addEventListener('pointercancel', end);
  spin.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setPlay(false); pos += e.key === 'ArrowRight' ? 1 : -1; show(); e.preventDefault(); } });
  let last = performance.now();
  (function tick(t) {
    const dt = Math.min(64, t - last); last = t;
    if (!dragging) { if (playing) pos += dt / 70; else if (Math.abs(vel) > .01) { pos += vel; vel *= .93; } show(); }
    requestAnimationFrame(tick);
  })(last);
}

/* ---------- Item ---------- */
function meter(label, used, max, unit = '') {
  const pct = max ? Math.min(100, used / max * 100) : 0;
  return `<div class="meter"><div class="lbl"><span>${esc(label)}</span><span>${fmt(used)}${unit} / ${fmt(max)}${unit}</span></div>
    <div class="bar"><i class="${pct > 95 ? 'hot' : ''}" style="width:${pct.toFixed(1)}%"></i></div></div>`;
}
function lightbox(src, cap, pixel) {
  let lb = $('.lb');
  if (!lb) {
    lb = document.createElement('div'); lb.className = 'lb'; lb.innerHTML = '<button class="x" aria-label="Close">×</button><img alt=""><div class="cap"></div>';
    lb.onclick = e => { if (e.target !== $('img', lb)) lb.classList.remove('on'); };
    addEventListener('keydown', e => e.key === 'Escape' && lb.classList.remove('on'));
    document.body.append(lb);
  }
  const im = $('img', lb); im.src = src; im.alt = cap; im.className = pixel ? 'px' : ''; $('.cap', lb).textContent = cap; lb.classList.add('on');
}

async function renderItem() {
  const id = new URLSearchParams(location.search).get('id');
  const main = $('#main');
  if (!id) { location.replace('./'); return; }
  let it;
  try { it = await getJSON(`${DATA}items/${encodeURIComponent(id)}/item.json`); }
  catch { main.innerHTML = '<div class="empty" style="margin-top:40px">That item isn\'t in the showcase. <a href="./">Back to all items</a>.</div>'; return; }
  document.title = `${it.title} · There Showcase`;
  document.querySelector('meta[name=description]').content = it.summary;

  const failing = it.checks.filter(c => c.result === 'fail');
  const notRun = it.checks.filter(c => c.result === 'not_run');
  let why = '';
  if (it.status === 'concept') why = failing.length ? `Concept until ${failing.map(c => c.name.replace(/_/g, ' ')).join(' and ')} pass${failing.length > 1 ? '' : 'es'}.`
    : notRun.length ? 'Flat colour concept. The detail pass and its checks haven\'t run yet.' : STATUS_HELP.concept;
  else why = STATUS_HELP[it.status] || '';

  const usedPx = (it.textures || []).reduce((s, t) => s + t.w * t.h, 0);
  const tb = it.texture_budget, g = it.geometry;
  const kit = it.kit;

  main.innerHTML = `
  <div class="crumbs"><a href="./">All items</a> / <a href="./#${esc(it.group)}">${esc((GROUPS[it.group] || GROUPS.other).title)}</a></div>
  <div class="itemhead"><h1>${esc(it.title)}</h1><div class="chips">${chips(it)}</div><p class="lede">${esc(it.summary)}</p></div>
  <div class="layout">
    <div>
      <div class="stage" id="stage"></div>
      <p class="note">${it.media.glb ? 'Live 3D model of LOD0 with its real textures. Drag to orbit, scroll to zoom.' :
        'Paint jobs are shown as a 360° turntable. There\'s buggy geometry isn\'t ours to redistribute, so there\'s no 3D download.'}</p>
    </div>
    <aside class="panel">
      <h3>Status</h3><div class="why">${esc(why)}</div>
      <div class="checks">${it.checks.map(c => `<div class="check ${esc(c.result)}"><span class="ic">${c.result === 'pass' ? '✓' : c.result === 'fail' ? '!' : '–'}</span>
        <div><b>${esc(c.name.replace(/_/g, ' '))}</b>${esc(c.detail || '')}</div></div>`).join('')}</div>
      <h3>Product</h3>
      <dl class="kv"><dt>Type</dt><dd>${esc(kit.product_label)} (${esc(kit.product_type)})</dd>
        <dt>Kit</dt><dd>${esc(kit.name)}</dd>${kit.base_model ? `<dt>Base model</dt><dd>${esc(kit.base_model)}</dd>` : ''}

        <dt>Updated</dt><dd>${date(it.date)}</dd>${it.commit ? `<dt>Build</dt><dd><code>${esc(it.commit)}</code></dd>` : ''}</dl>
      <h3>Budget</h3>
      ${meter('Texture pixels', usedPx, tb.max_px)}${meter('Texture files', (it.textures || []).length, tb.max_count)}
      ${g ? g.lods.map(l => meter(`${l.name} triangles`, l.tris, l.tris_budget)).join('') + (g.collision ? meter('Collision polys', g.collision.polys, g.collision.budget) : '') : ''}
    </aside>
  </div>
  ${it.media.gallery?.length ? `<section class="block"><h2>Close-ups</h2><div class="gallery">${it.media.gallery.map(x =>
    `<figure data-src="${media(it.id, x.src)}" data-cap="${esc(x.caption)}"><img loading="lazy" src="${media(it.id, x.src)}" alt="${esc(x.caption)}"><figcaption>${esc(x.caption)}</figcaption></figure>`).join('')}</div></section>` : ''}
  ${it.textures?.length ? `<section class="block"><h2>Textures</h2><div class="tex">${it.textures.map(t =>
    `<figure data-src="${media(it.id, t.file)}" data-cap="${esc(t.role)}: ${t.w}×${t.h}" data-px="1"><img loading="lazy" src="${media(it.id, t.file)}" alt="${esc(t.role)} texture">
      <figcaption><b>${esc(t.role)}</b><span>${esc(t.file)} · ${t.w}×${t.h} · ${esc(t.format)}</span></figcaption></figure>`).join('')}</div>
    <p class="note">Using ${fmt(usedPx)} of ${fmt(tb.max_px)} texture pixels across ${(it.textures || []).length} of ${tb.max_count} files.</p></section>` : ''}

  ${it.pricing ? (() => { const p = it.pricing, usd = n => '$' + (n / p.usd_rate).toFixed(2);
    return `<section class="block"><h2>Pricing</h2><div class="prices">
      <div class="pc big"><span>${p.for_sale ? 'Price' : 'Planned price'}</span><b>${tbucks(p.suggested_price)}</b><small>about ${usd(p.suggested_price)}</small></div>
      <div class="pc"><span>Wholesale per copy</span><b>${tbucks(p.wholesale)}</b><small>paid to There when a copy sells</small></div>
      <div class="pc"><span>Profit per sale</span><b>${tbucks(p.profit_per_sale)}</b><small>before the auction listing fee</small></div>
      <div class="pc"><span>Submission fee</span><b>${tbucks(p.submission_fee)}</b><small>one-off · first copy free · pays back after ${p.breakeven_sales} sales</small></div>
    </div><p class="note">${esc(p.basis)} ${p.for_sale ? '' : 'Not on sale yet: it has to pass every check before it\'s submitted.'}</p></section>`; })() : ''}
  ${it.rules?.length ? `<section class="block"><h2>There rules</h2><div class="rules">${it.rules.map(r => `<div class="check ${r.ok === true ? 'pass' : r.ok === false ? 'fail' : 'not_run'}"><span class="ic">${r.ok === true ? '✓' : r.ok === false ? '!' : '–'}</span><div>${esc(r.rule)}${r.ok == null ? ' <i>(checked at the detail pass)</i>' : ''}</div></div>`).join('')}</div>
    <p class="note">Checked against There's Submission and Peer Review Guidelines (March 2024).</p></section>` : ''}
  ${it.listing ? `<section class="block"><h2>Listing draft</h2><div class="listing"><b>${esc(it.listing.title)}</b><p>${esc(it.listing.description)}</p></div></section>` : ''}
  ${it.palette?.length ? `<section class="block"><h2>Palette</h2><div class="pal">${it.palette.map(c => `<button style="background:${esc(c)}" data-c="${esc(c)}" title="Copy ${esc(c)}">${esc(c)}</button>`).join('')}</div></section>` : ''}
  ${g ? `<section class="block"><h2>Geometry</h2><table class="t"><thead><tr><th>LOD</th><th>Vertices</th><th>Triangles</th><th>Switch distance</th></tr></thead><tbody>
    ${g.lods.map(l => `<tr><td>${esc(l.name)}</td><td>${l.verts} / ${l.verts_budget}</td><td>${l.tris} / ${l.tris_budget}</td><td>${l.distance} m</td></tr>`).join('')}</tbody></table>
    <p class="note">Collision ${g.collision.polys} / ${g.collision.budget} polys · model file ${g.model_kb} KB / ${g.model_kb_budget} KB.</p></section>` : ''}
  <section class="block"><h2>Sources and licences</h2>${it.assets?.length ? `<table class="t"><thead><tr><th>Asset</th><th>Source</th><th>Licence</th><th>Used for</th></tr></thead><tbody>
    ${it.assets.map(a => `<tr><td>${a.url ? `<a href="${esc(a.url)}" rel="noopener">${esc(a.file)}</a>` : esc(a.file)}</td><td>${esc(a.source)}</td><td>${esc(a.licence)}</td><td>${esc(a.use || '')}</td></tr>`).join('')}</tbody></table>`
    : '<p class="prose">All artwork is original. No third-party assets.</p>'}</section>
  ${it.notes ? `<section class="block"><h2>Notes</h2><p class="prose">${esc(it.notes)}</p></section>` : ''}
  ${(it.downloads?.length || it.media.glb) ? `<section class="block"><h2>Downloads</h2><div class="dl">
    ${it.media.glb ? `<a class="btn" href="${media(it.id, it.media.glb)}" download>3D model (GLB)</a>` : ''}
    ${(it.downloads || []).map(d => `<a class="btn ghost" href="${media(it.id, d.file)}" download>${esc(d.label)}</a>`).join('')}</div></section>` : ''}`;

  const stage = $('#stage');
  if (it.media.glb) {
    const s = document.createElement('script'); s.type = 'module'; s.src = 'vendor/model-viewer.min.js'; document.head.append(s);
    stage.innerHTML = `<model-viewer src="${media(it.id, it.media.glb)}" poster="${media(it.id, it.media.hero)}" alt="${esc(it.title)} 3D model"
      camera-controls auto-rotate auto-rotate-delay="800" rotation-per-second="20deg" shadow-intensity="0.8" exposure="1.05" interaction-prompt="none"
      camera-orbit="35deg 70deg auto" ar ar-modes="webxr scene-viewer quick-look"></model-viewer>`;
  } else turntable(stage, it);

  main.addEventListener('click', e => {
    const f = e.target.closest('figure[data-src]'); if (f) return lightbox(f.dataset.src, f.dataset.cap, !!f.dataset.px);
    const c = e.target.closest('button[data-c]'); if (c) navigator.clipboard?.writeText(c.dataset.c).then(() => toast(`Copied ${c.dataset.c}`));
  });
}

window.addEventListener('DOMContentLoaded', () => {
  const run = document.body.dataset.page === 'item' ? renderItem : renderIndex;
  run().catch(err => { console.error(err); $('#main').insertAdjacentHTML('beforeend', `<div class="empty">Couldn't load the showcase data.</div>`); });
});
