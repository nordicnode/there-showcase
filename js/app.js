/* There Showcase: renders the catalogue from data/items.json and data/items/<id>/item.json. */
const DATA = 'data/';
const GROUPS = {
  buggy2:   { title: '2-Seater Buggy paint jobs', sub: 'Original liveries for the classic 2-Seater Buggy.', scene: 'track' },
  buggy4:   { title: '4-Seater Buggy paint jobs', sub: 'Original liveries for the 4-Seater Buggy.', scene: 'track' },
  furniture:{ title: 'Furniture', sub: 'Builder Kit furniture, modelled and textured from scratch to There\'s budgets.', scene: 'deck' },
  other:    { title: 'Other items', sub: '', scene: 'island' },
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
const set = (s, html) => { const el = $(s); if (el) el.innerHTML = html; return el; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-GB');
const tbucks = n => n == null ? '' : `${fmt(n)} T$`;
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
function _chips(it) {
  return `<span class="chip ${esc(it.kind)}">${esc(it.kind)}</span><span class="chip ${esc(it.status)}" title="${esc(STATUS_HELP[it.status] || '')}">${esc(it.status)}</span>`;
}
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1400);
}

/* ---------- Index ---------- */
async function renderIndex() {
  const { idx, items } = await loadAll();
  const paints = items.filter(i => i.kind === 'paint').length, builds = items.length - paints;
  const ready = items.filter(i => ['validated', 'submitted', 'approved'].includes(i.status)).length;
  const facts = [[items.length, 'Designs'], [paints, 'Paint jobs'], [builds, 'Builds'], [ready, 'Ready to sell']].filter(([n], k) => k === 0 || n > 0);
  set('#facts', facts.map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join(''));
  const params = new URLSearchParams(location.search);
  const state = { kind: params.get('kind') || 'all', status: params.get('status') || 'all' };
  const statuses = ['all', ...STATUS_ORDER.filter(s => items.some(i => i.status === s))];
  const seg = (name, opts, label) => `<div class="seg" role="group" aria-label="${name}">${opts.map(o =>
    `<button data-f="${name}" data-v="${o}" aria-pressed="${state[name] === o}">${esc(label(o))}</button>`).join('')}</div>`;
  const tools = set('#tools', seg('kind', ['all', 'paint', 'build'], o => ({ all: 'All', paint: 'Paint jobs', build: 'Builds' })[o])
    + seg('status', statuses, o => o === 'all' ? 'Any status' : o[0].toUpperCase() + o.slice(1)));
  tools?.addEventListener('click', e => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    state[b.dataset.f] = b.dataset.v;
    tools.querySelectorAll(`button[data-f="${b.dataset.f}"]`).forEach(x => x.setAttribute('aria-pressed', x === b));
    const q = new URLSearchParams(); if (state.kind !== 'all') q.set('kind', state.kind); if (state.status !== 'all') q.set('status', state.status);
    history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
    draw();
  });
  const card = it => {
    const p = it.pricing;
    return `<a class="card" href="item.html?id=${encodeURIComponent(it.id)}">
      <div class="ph"><img loading="lazy" src="${media(it.id, it.media.hero)}" alt="${esc(it.title)}" width="1200" height="900"></div>
      <div class="bd"><div><h3>${esc(it.title)}</h3><div class="sub">${esc(it.kit.product_label)}</div>
        <span class="status ${esc(it.status)}">${esc(cap(it.status))}</span></div>
        ${p ? `<span class="price">${tbucks(p.suggested_price)}</span>` : ''}</div></a>`;
  };
  function draw() {
    const shown = items.filter(i => (state.kind === 'all' || i.kind === state.kind) && (state.status === 'all' || i.status === state.status))
      .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    set('#count', `${shown.length} of ${items.length}`);
    const by = {}; shown.forEach(i => (by[i.group in GROUPS ? i.group : 'other'] ||= []).push(i));
    set('#groups', Object.keys(GROUPS).filter(g => by[g]).map(g => `<section id="${g}">
      <div class="banner" style="background-image:url(img/${GROUPS[g].scene}.webp)"><div class="tag"><h2>${esc(GROUPS[g].title)} <span class="count">${by[g].length}</span></h2>
      ${GROUPS[g].sub ? `<p>${esc(GROUPS[g].sub)}</p>` : ''}</div></div>
      <div class="grid">${by[g].map(card).join('')}</div></section>`).join('') || '<div class="empty">Nothing matches those filters.</div>');
  }
  draw();
  set('#updated', idx.updated ? `Updated ${date(idx.updated)}` : '');
}
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- Turntable: canvas, cross-faded frames, slow auto-rotate ---------- */
function turntable(host, it) {
  const tt = it.media.turntable, n = tt.count;
  const src = i => media(it.id, tt.pattern.replace('{i}', String(i).padStart(tt.pad || 2, '0')));
  host.innerHTML = `<div class="spin" tabindex="0" role="img" aria-label="${esc(it.title)}, 360 degree view. Drag or use the arrow keys to turn it.">
    <canvas></canvas><div class="load"><i></i></div><span class="hint">Drag to rotate</span>
    <button class="play" type="button" aria-label="Pause rotation">❚❚</button></div>`;
  const spin = $('.spin', host), cv = $('canvas', spin), cx = cv.getContext('2d'), bar = $('.load i', spin), hint = $('.hint', spin), btn = $('.play', spin);
  const frames = new Array(n); let loaded = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SECS_PER_TURN = 24;                       // slow, calm rotation
  let pos = 0, vel = 0, auto = !reduce, dragging = false, lastX = 0, lastT = 0, idleAt = 0, dirty = true;
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(r.width * d); cv.height = Math.round(r.width * .75 * d); dirty = true; }
  new ResizeObserver(size).observe(cv); size();
  for (let i = 0; i < n; i++) {
    const im = new Image(); im.decoding = 'async';
    im.onload = im.onerror = () => { bar.style.width = (++loaded / n * 100) + '%'; if (loaded === n) bar.parentNode.remove(); dirty = true; };
    im.src = src(i); frames[i] = im;
  }
  const ok = im => im && im.complete && im.naturalWidth;
  function draw() {
    const p = ((pos % n) + n) % n, a = Math.floor(p), b = (a + 1) % n, f = p - a;
    const u = Math.min(1, Math.max(0, (f - 0.3) / 0.7)), t = u * u * (3 - 2 * u);   // short eased blend: less ghosting between views
    cx.clearRect(0, 0, cv.width, cv.height);
    if (ok(frames[a])) { cx.globalAlpha = 1; cx.drawImage(frames[a], 0, 0, cv.width, cv.height); }
    if (t > 0.001 && ok(frames[b])) { cx.globalAlpha = t; cx.drawImage(frames[b], 0, 0, cv.width, cv.height); }
    cx.globalAlpha = 1;
  }
  const setAuto = v => { auto = v; btn.textContent = v ? '❚❚' : '►'; btn.setAttribute('aria-label', v ? 'Pause rotation' : 'Play rotation'); };
  setAuto(auto);
  btn.addEventListener('click', e => { e.stopPropagation(); setAuto(!auto); idleAt = 0; });
  const touched = () => { hint.style.opacity = 0; };
  spin.addEventListener('pointerdown', e => { if (e.target === btn) return; dragging = true; vel = 0; lastX = e.clientX; lastT = performance.now(); spin.setPointerCapture(e.pointerId); spin.classList.add('dragging'); touched(); });
  spin.addEventListener('pointermove', e => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX, perFrame = spin.clientWidth / (n * 0.9);
    const d = -dx / perFrame; pos += d; vel = d / Math.max(8, now - lastT) * 16; lastX = e.clientX; lastT = now; dirty = true;
  });
  const end = () => { if (!dragging) return; dragging = false; spin.classList.remove('dragging'); idleAt = performance.now(); };
  spin.addEventListener('pointerup', end); spin.addEventListener('pointercancel', end);
  spin.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { vel += e.key === 'ArrowRight' ? .35 : -.35; idleAt = performance.now(); touched(); e.preventDefault(); } });
  let last = performance.now();
  (function tick(now) {
    const dt = Math.min(50, now - last); last = now;
    if (!dragging) {
      if (Math.abs(vel) > .002) { pos += vel; vel *= Math.pow(.92, dt / 16); dirty = true; }
      else if (auto && (!idleAt || now - idleAt > 2500)) { pos += dt / 1000 * n / SECS_PER_TURN; dirty = true; }
    }
    if (dirty) { draw(); dirty = false; }
    requestAnimationFrame(tick);
  })(last);
}


/* ---------- Angle viewer: a dozen good views, cross-faded, slow auto-advance ---------- */
function angleViewer(host, it) {
  const v = it.media.views, n = v.length, src = k => media(it.id, v[k].src);
  host.innerHTML = `<div class="views" tabindex="0" role="region" aria-label="${esc(it.title)} views. Use the arrow keys to change view.">
      <div class="frame"><img class="a" alt="" src="${src(0)}"><img class="b" alt="" src="${src(0)}">
        <button class="nav prev" type="button" aria-label="Previous view">‹</button><button class="nav next" type="button" aria-label="Next view">›</button>
        <button class="play" type="button" aria-label="Pause">❚❚</button><span class="label"></span></div>
      <div class="strip">${v.map((x, k) => `<button type="button" data-k="${k}" aria-label="${esc(x.label || 'View ' + (k + 1))}"><img loading="lazy" src="${src(k)}" alt=""></button>`).join('')}</div></div>`;
  const root = $('.views', host), A = $('img.a', root), B = $('img.b', root), label = $('.label', root), btn = $('.play', root), strip = $('.strip', root);
  v.forEach((_, k) => { const im = new Image(); im.src = src(k); });           // preload
  let cur = 0, front = A, back = B, timer = null, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(k) {
    k = (k + n) % n; if (k === cur && front.src.endsWith(v[k].src)) return;
    back.src = src(k); back.alt = v[k].label || `${it.title}, view ${k + 1}`;
    const swap = () => { back.classList.add('on'); front.classList.remove('on'); [front, back] = [back, front]; };
    back.decode ? back.decode().then(swap, swap) : swap();
    cur = k; label.textContent = v[k].label || ''; label.hidden = !v[k].label;
    strip.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', i === k));
    strip.children[k]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }
  const setAuto = a => { auto = a; btn.textContent = a ? '❚❚' : '►'; btn.setAttribute('aria-label', a ? 'Pause' : 'Play'); clearInterval(timer); if (a) timer = setInterval(() => show(cur + 1), 3200); };
  const user = k => { setAuto(false); show(k); };
  A.classList.add('on'); show(0); setAuto(auto);
  $('.prev', root).onclick = () => user(cur - 1); $('.next', root).onclick = () => user(cur + 1); btn.onclick = () => setAuto(!auto);
  strip.onclick = e => { const b = e.target.closest('button[data-k]'); if (b) user(+b.dataset.k); };
  root.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') user(cur - 1); if (e.key === 'ArrowRight') user(cur + 1); });
  let x0 = null; const fr = $('.frame', root);
  fr.addEventListener('pointerdown', e => { if (!e.target.closest('button')) x0 = e.clientX; });
  fr.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 40) user(cur + (e.clientX < x0 ? 1 : -1)); x0 = null; });
}

/* ---------- Item ---------- */
function meter(label, used, max) {
  const pct = max ? Math.min(100, used / max * 100) : 0;
  return `<div class="meter"><div class="lbl"><span>${esc(label)}</span><span>${fmt(used)} / ${fmt(max)}</span></div><div class="bar2"><i style="width:${pct.toFixed(1)}%"></i></div></div>`;
}
function lightbox(src, caption, pixel) {
  let lb = $('.lb');
  if (!lb) {
    lb = document.createElement('div'); lb.className = 'lb'; lb.innerHTML = '<button class="x" aria-label="Close">×</button><img alt=""><div class="cap"></div>';
    lb.onclick = e => { if (e.target !== $('img', lb)) lb.classList.remove('on'); };
    addEventListener('keydown', e => e.key === 'Escape' && lb.classList.remove('on'));
    document.body.append(lb);
  }
  const im = $('img', lb); im.src = src; im.alt = caption; im.className = pixel ? 'px' : ''; $('.cap', lb).textContent = caption; lb.classList.add('on');
}
const mark = r => r === 'pass' || r === true ? ['✓', 'ok'] : r === 'fail' || r === false ? ['✕', 'bad'] : ['–', 'na'];

async function renderItem() {
  const id = new URLSearchParams(location.search).get('id');
  const main = $('#main');
  if (!id) { location.replace('./'); return; }
  let it;
  try { it = await getJSON(`${DATA}items/${encodeURIComponent(id)}/item.json`); }
  catch { main.innerHTML = '<div class="empty" style="margin-top:40px">That design isn\'t in the showcase. <a href="./">See all designs</a>.</div>'; return; }
  document.title = `${it.title} · There Showcase`;
  document.querySelector('meta[name=description]').content = it.summary;
  const failing = it.checks.filter(c => c.result === 'fail'), notRun = it.checks.filter(c => c.result === 'not_run');
  const ready = ['validated', 'submitted', 'approved'].includes(it.status);
  const why = it.status === 'concept'
    ? (failing.length ? `Concept: waiting on ${failing.map(c => c.name.replace(/_/g, ' ')).join(' and ')}.` : notRun.length ? 'Concept: colour blocking only. Detail pass to come.' : STATUS_HELP.concept)
    : STATUS_HELP[it.status] || '';
  const p = it.pricing, kit = it.kit, g = it.geometry, tb = it.texture_budget;
  const usedPx = (it.textures || []).reduce((s, t) => s + t.w * t.h, 0);
  const usd = n => '$' + (n / p.usd_rate).toFixed(2);

  const tabs = [];
  tabs.push(['Overview', `
    ${it.media.gallery?.length ? `<h3>Close-ups</h3><div class="thumbs">${it.media.gallery.map(x => `<figure data-src="${media(it.id, x.src)}" data-cap="${esc(x.caption)}"><img loading="lazy" src="${media(it.id, x.src)}" alt="${esc(x.caption)}"><figcaption>${esc(x.caption)}</figcaption></figure>`).join('')}</div>` : ''}
    ${it.listing ? `<h3>Listing</h3><div class="listing"><b>${esc(it.listing.title)}</b><p>${esc(it.listing.description)}</p></div>` : ''}
    ${it.notes ? `<h3>Designer notes</h3><p>${esc(it.notes)}</p>` : ''}`]);
  if (it.textures?.length || it.palette?.length) tabs.push(['Textures', `<div class="cols"><div>
    ${it.textures?.length ? `<h3>Texture files</h3><div class="thumbs tex">${it.textures.map(t => `<figure data-src="${media(it.id, t.file)}" data-cap="${esc(t.role)} · ${t.w}×${t.h}" data-px="1"><img loading="lazy" src="${media(it.id, t.file)}" alt="${esc(t.role)}"><figcaption><b>${esc(t.role)}</b>${t.w}×${t.h} · ${esc(t.format)}</figcaption></figure>`).join('')}</div>` : '<p>No textures yet: this is a colour concept.</p>'}
    </div><div><h3>Budget</h3>${meter('Texture pixels', usedPx, tb.max_px)}${meter('Texture files', (it.textures || []).length, tb.max_count)}
    ${it.palette?.length ? `<h3>Palette</h3><div class="pal">${it.palette.map(c => `<button style="background:${esc(c)}" data-c="${esc(c)}" title="Copy ${esc(c)}" aria-label="Copy ${esc(c)}"></button>`).join('')}</div>` : ''}</div></div>`]);
  tabs.push(['Quality', `<div class="cols"><div><h3>Automated checks</h3><ul class="lst">${it.checks.map(c => { const [s, k] = mark(c.result); return `<li><span class="ic ${k}">${s}</span><div>${esc(cap(c.name.replace(/_/g, ' ')))}<small>${esc(c.detail || '')}</small></div></li>`; }).join('')}</ul></div>
    ${it.rules?.length ? `<div><h3>There submission rules</h3><ul class="lst">${it.rules.map(r => { const [s, k] = mark(r.ok); return `<li><span class="ic ${k}">${s}</span><div>${esc(r.rule)}${r.ok == null ? '<small>Checked in the detail pass</small>' : ''}</div></li>`; }).join('')}</ul>
      <p class="muted" style="margin-top:8px">Checked against There's Submission and Peer Review Guidelines (March 2024).</p></div>` : ''}</div>`]);
  if (p) tabs.push(['Pricing', `<div class="figs">
      <div class="fig"><span>Price</span><b>${tbucks(p.suggested_price)}</b><small>about ${usd(p.suggested_price)}</small></div>
      <div class="fig"><span>Wholesale</span><b>${tbucks(p.wholesale)}</b><small>per copy, paid to There</small></div>
      <div class="fig"><span>Profit per sale</span><b>${tbucks(p.profit_per_sale)}</b><small>before listing fee</small></div>
      <div class="fig"><span>Submission fee</span><b>${tbucks(p.submission_fee)}</b><small>one-off, repaid after ${p.breakeven_sales} sales</small></div></div>
    <p>${esc(p.basis)}</p>`]);
  tabs.push(['Technical', `<div class="cols"><div><h3>Product</h3><table class="t"><tbody>
      <tr><td>Product type</td><td class="n">${esc(kit.product_type)}</td></tr><tr><td>Kit</td><td class="n">${esc(kit.name)}${kit.zip ? ` (${esc(kit.zip)})` : ''}</td></tr>
      ${kit.base_model ? `<tr><td>Base model</td><td class="n">${esc(kit.base_model)}</td></tr>` : ''}
      ${it.textures?.length ? it.textures.map(t => `<tr><td>${esc(t.role)}</td><td class="n">${t.w}×${t.h} ${esc(t.format)}</td></tr>`).join('') : ''}
      ${it.commit ? `<tr><td>Build</td><td class="n">${esc(it.commit)}</td></tr>` : ''}</tbody></table>
      ${g ? `<h3>Geometry</h3><table class="t"><thead><tr><th>LOD</th><th class="n">Verts</th><th class="n">Tris</th><th class="n">Distance</th></tr></thead><tbody>
        ${g.lods.map(l => `<tr><td>${esc(l.name)}</td><td class="n">${l.verts} / ${l.verts_budget}</td><td class="n">${l.tris} / ${l.tris_budget}</td><td class="n">${l.distance} m</td></tr>`).join('')}
        <tr><td>Collision</td><td class="n" colspan="3">${g.collision.polys} / ${g.collision.budget} polys · ${g.model_kb} KB file</td></tr></tbody></table>` : ''}</div>
    <div><h3>Sources and licences</h3>${it.assets?.length ? `<table class="t"><tbody>${it.assets.map(a => `<tr><td>${a.url ? `<a href="${esc(a.url)}" rel="noopener">${esc(a.file)}</a>` : esc(a.file)}<br><span class="muted">${esc(a.use || '')}</span></td><td class="n">${esc(a.source)} · ${esc(a.licence)}</td></tr>`).join('')}</tbody></table>` : '<p>All artwork is original. No third-party assets.</p>'}
    ${(it.downloads?.length || it.media.glb) ? `<h3>Downloads</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${it.media.glb ? `<a class="pill" href="${media(it.id, it.media.glb)}" download>3D model (GLB)</a>` : ''}${(it.downloads || []).map(d => `<a class="pill ghost" href="${media(it.id, d.file)}" download>${esc(d.label)}</a>`).join('')}</div>` : ''}
    </div></div>`]);

  const scene = (GROUPS[it.group] || GROUPS.other).scene;
  document.body.style.setProperty('--scene', `url(../img/${scene}.webp)`);
  document.body.classList.add('scenic');
  main.innerHTML = `
  <div class="crumbs"><a href="./">All designs</a> › <a href="./#${esc(it.group)}">${esc((GROUPS[it.group] || GROUPS.other).title)}</a></div>
  <div class="item">
    <div class="stage" id="stage"></div>
    <aside class="spec">
      <div class="top"><div class="kind">${esc(kit.product_label)} · ${it.kind === 'paint' ? 'Paint job' : 'Build'}</div><h1>${esc(it.title)}</h1><p class="summary">${esc(it.summary)}</p></div>
      ${p ? `<div class="pricebox"><div><b>${tbucks(p.suggested_price)}</b><br><span>${ready ? `about ${usd(p.suggested_price)}` : 'Planned price · not on sale yet'}</span></div></div>` : ''}
      <dl><dt>Status</dt><dd><span class="status ${esc(it.status)}">${esc(cap(it.status))}</span></dd>
        <dt>Product</dt><dd>${esc(kit.product_label)}</dd><dt>Kit</dt><dd>${esc(kit.name)}</dd><dt>Updated</dt><dd>${date(it.date)}</dd></dl>
      <div class="notice ${ready ? 'ok' : ''}">${esc(why)}</div>
    </aside>
  </div>
  <div class="tabs"><div class="tablist" role="tablist">${tabs.map(([t], k) => `<button role="tab" id="tab${k}" aria-controls="panel${k}" aria-selected="${k === 0}">${t}</button>`).join('')}</div>
    ${tabs.map(([t, h], k) => `<div class="tabpanel" role="tabpanel" id="panel${k}" aria-labelledby="tab${k}" ${k ? 'hidden' : ''}>${h}</div>`).join('')}</div>`;

  $('.tablist').addEventListener('click', e => {
    const b = e.target.closest('[role=tab]'); if (!b) return;
    main.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === b));
    main.querySelectorAll('[role=tabpanel]').forEach(x => x.hidden = x.id !== b.getAttribute('aria-controls'));
  });
  const stage = $('#stage');
  if (it.media.glb) {
    const s = document.createElement('script'); s.type = 'module'; s.src = 'vendor/model-viewer.min.js'; document.head.append(s);
    stage.innerHTML = `<model-viewer src="${media(it.id, it.media.glb)}" poster="${media(it.id, it.media.hero)}" alt="${esc(it.title)} 3D model"
      camera-controls auto-rotate auto-rotate-delay="2500" rotation-per-second="15deg" shadow-intensity="0.8" exposure="1.05" interaction-prompt="none"
      camera-orbit="35deg 70deg auto"></model-viewer>`;
  } else if (it.media.views?.length) angleViewer(stage, it);
  else if (it.media.turntable) turntable(stage, it);
  main.addEventListener('click', e => {
    const f = e.target.closest('figure[data-src]'); if (f) return lightbox(f.dataset.src, f.dataset.cap, !!f.dataset.px);
    const c = e.target.closest('button[data-c]'); if (c) navigator.clipboard?.writeText(c.dataset.c).then(() => toast(`Copied ${c.dataset.c}`));
  });
}

window.addEventListener('DOMContentLoaded', () => {
  const run = document.body.dataset.page === 'item' ? renderItem : renderIndex;
  run().catch(err => { console.error(err); $('#main').insertAdjacentHTML('beforeend', `<div class="empty">Couldn't load the showcase data.</div>`); });
});
