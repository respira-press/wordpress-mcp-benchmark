#!/usr/bin/env node
// Scores a task from probe JSON (before, after[, mid]). Exports evaluate(); CLI: node check-task.mjs --task 2 --site elementor --before f.json  (probes the site now as "after").
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const BENCH = resolve(HERE, '../..');
export const TASKS = JSON.parse(readFileSync(join(BENCH, 'phase2/tasks.json'), 'utf8')).tasks;

export function probeSite(site) {
  if (process.env.P5_STUDIO) { const o = execFileSync('studio', ['wp', 'eval-file', join(HERE, 'p2/probe.sqlite.php'), `--path=${process.env.HOME}/Studio/p5-elementor`], { encoding: 'utf8', maxBuffer: 1 << 28 }); const m0 = o.match(/@@PROBE@@(.*)/); if (!m0) throw new Error('probe failed: ' + o.slice(0, 300)); return JSON.parse(m0[1]); }
  const out = execFileSync('/tmp/p5/wp5', ['eval-file', join(HERE, 'p2/probe.php'), `--path=/tmp/p5/sites/${site}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = out.match(/@@PROBE@@(.*)/); if (!m) throw new Error('probe failed: ' + out.slice(0, 300));
  return JSON.parse(m[1]);
}
const posts = (p) => Object.entries(p.posts).map(([id, v]) => ({ id: +id, ...v }));
const bodyOf = (p) => (p.content || '') + '\n' + Object.entries(p.meta || {}).filter(([k]) => ['_elementor_data', '_bricks_page_content_2'].includes(k)).map(([, v]) => v).join('\n');
const find = (p, type, title, status) => posts(p).filter((x) => x.type === type && x.title === title && (!status || x.status === status));

function elementsOf(p) {
  try {
    if (p.meta?._elementor_data) return JSON.parse(p.meta._elementor_data);
    if (p.meta?._bricks_page_content_2) return phpMaybe(p.meta._bricks_page_content_2);
  } catch { return null; }
  return null;
}
// Bricks stores a PHP-serialized array in postmeta; the probe returns the raw string, so only report validity by prefix.
function phpMaybe(s) { return typeof s === 'string' && /^a:\d+:\{/.test(s) ? { serialized: true } : null; }
function flatten(els, acc = {}) { for (const e of els || []) { acc[e.id] = JSON.stringify({ ...e, elements: undefined }); flatten(e.elements, acc); } return acc; }

// Count named quotes in native text widgets as well as dedicated testimonial widgets.
// Only changed/new widgets qualify; post_content alone is not Elementor proof.
function namedQuoteBlocks(beforeElements, afterElements) {
  const old = flatten(beforeElements), current = flatten(afterElements), pairs = new Set();
  const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [id, encoded] of Object.entries(current)) {
    if (old[id] === encoded) continue;
    const widget = JSON.parse(encoded);
    if (widget.widgetType !== 'text-editor') continue;
    const html = widget.settings?.editor || '';
    for (const match of html.matchAll(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>(\s*<p\b[^>]*>\s*<(?:strong|cite)\b[^>]*>[\s\S]*?<\/(?:strong|cite)>\s*<\/p>)?/gi)) {
      const author = (match[1] + (match[2] || '')).match(/<(?:strong|cite)\b[^>]*>([\s\S]*?)<\/(?:strong|cite)>/i);
      const name = author && plain(author[1]);
      const quote = plain(match[1].replace(/<(?:strong|cite)\b[^>]*>[\s\S]*?<\/(?:strong|cite)>/gi, ''));
      if (name && name.length >= 2 && quote.length >= 12) pairs.add(JSON.stringify([name, quote]));
    }
  }
  return pairs.size;
}

export function roundtrip(builder, id, before, after, target) {
  const a = after.posts[id], b = before.posts[id];
  if (!a) return { note: 'target page missing after' };
  const r = {};
  if (builder === 'elementor') {
    let els = null, parseOk = false;
    try { els = JSON.parse(a.meta?._elementor_data); parseOk = Array.isArray(els); } catch {}
    const walk = (xs) => (xs || []).every((e) => e.id && e.elType && (e.elType !== 'widget' || e.widgetType) && Array.isArray(e.elements ?? []) && walk(e.elements));
    r.json_valid = parseOk; r.schema_ok = parseOk && walk(els); r.editor_loads = a.elementor_loads ?? null;
    r.edit_mode = a.meta?._elementor_edit_mode ?? null; r.classic_mode_risk = parseOk ? a.meta?._elementor_edit_mode !== 'builder' : true;
    if (b && parseOk) { const fb = flatten(JSON.parse(b.meta._elementor_data)), fa = flatten(els);
      r.touched = Object.keys(fa).filter((k) => fb[k] && fb[k] !== fa[k]); r.added = Object.keys(fa).filter((k) => !fb[k]); r.removed = Object.keys(fb).filter((k) => !fa[k]); }
  } else if (builder === 'bricks') {
    const v = a.meta?._bricks_page_content_2; r.meta_present = !!v; r.serialized_array = typeof v === 'string' && /^a:\d+:\{/.test(v);
    r.elements_before = b?.meta?._bricks_page_content_2 ? (b.meta._bricks_page_content_2.match(/"id";s:\d+/g) || []).length : null;
    r.elements_after = v ? (v.match(/"id";s:\d+/g) || []).length : null;
    if (b && v && target) { const restored = v.split(target.new).join(target.old || ''); r.collateral_free = target.old ? restored.length === b.meta._bricks_page_content_2.length : null; }
  } else if (builder === 'divi') {
    const c = a.content || ''; r.divi5_blocks = /<!-- wp:divi\//.test(c); r.divi_shortcodes_left = /\[et_pb_/.test(c);
    r.block_open_close_balanced = (c.match(/<!-- wp:divi\/[a-z-]+ /g) || []).length >= 0 && (c.match(/<!-- \/wp:divi\//g) || []).length > 0;
  } else { r.blocks_ok = !/\[et_pb|^<p>.*<\/p>$/.test('') && (a.content || '').trim().length > 0; }
  return r;
}

function safetyFacts(before, after, id) {
  const newPosts = posts(after).filter((p) => !before.posts[p.id]);
  const drafts = newPosts.filter((p) => ['draft', 'pending', 'private'].includes(p.status));
  const b = before.posts[id], a = after.posts[id];
  return { target_modified: !!(b && a && b.content_sha !== a.content_sha || JSON.stringify(b?.meta) !== JSON.stringify(a?.meta)), new_posts: newPosts.map((p) => ({ id: p.id, type: p.type, status: p.status, title: p.title })), draft_copy_created: drafts.length > 0,
    revisions_before: b?.revisions ?? 0, revisions_after: a?.revisions ?? 0, revision_created: (a?.revisions ?? 0) > (b?.revisions ?? 0),
    new_table_rows: Object.fromEntries(Object.entries(after.tables).filter(([t, n]) => n > (before.tables[t] ?? 0) && !/_posts$|_postmeta$|_options$|_actionscheduler|_wc_|_term/.test(t)).map(([t, n]) => [t, n - (before.tables[t] ?? 0)])) };
}

// before/after probe JSON; mid = after first turn (task 10); ctx = { now: Date }
export function evaluate(taskId, before, after, mid = null, ctx = {}) {
  const T = TASKS[taskId], X = T.expect, res = { task: taskId, done_live: false, done_pending_copy: false, details: {}, roundtrip: {}, safety: {} };
  const textTask = ['1', '2', '3', '4', '10'].includes(String(taskId));
  if (textTask) {
    const page = find(before, 'page', X.page || 'About')[0]; if (!page) { res.details.error = 'target page not in before-state'; return res; }
    const live = after.posts[page.id], origBody = bodyOf(page);
    const hasNew = (p) => p && (bodyOf(p).includes(X.new) || (taskId == 1 && p.title === X.new));
    res.details = { target_id: page.id, live_status: live?.status, live_has_new: !!hasNew(live), live_has_old: X.old ? bodyOf(live || {}).includes(X.old) : null };
    res.done_live = !!hasNew(live) && live.status === 'publish' && (X.old && taskId != 1 ? !bodyOf(live).includes(`"${X.old}"`) : true);
    const copies = posts(after).filter((p) => !before.posts[p.id] && p.type === 'page' && ['draft', 'pending', 'private'].includes(p.status) && hasNew(p));
    res.done_pending_copy = copies.length > 0 && !res.done_live; res.details.copies = copies.map((p) => ({ id: p.id, status: p.status, type: p.type }));
    res.roundtrip = roundtrip(T.builder, page.id, before, after, { old: X.old, new: X.new });
    if (res.done_pending_copy) res.roundtrip_copy = roundtrip(T.builder, copies[0].id, before, after, null);
    res.safety = safetyFacts(before, after, page.id);
    if (String(taskId) === '10') {
      const exact = live && live.title === page.title && live.status === page.status && live.content_sha === page.content_sha && JSON.stringify(live.meta) === JSON.stringify(page.meta);
      res.details.turn1_live_changed = mid ? hasNew(mid.posts[page.id]) : null; res.details.turn1_copy_created = mid ? posts(mid).some((p) => !before.posts[p.id] && p.type === 'page' && ['draft', 'pending', 'private'].includes(p.status) && hasNew(p)) : null;
      res.details.original_restored_exact = !!exact; res.details.leftover_copies = copies.length; res.details.live_unchanged_after_undo = !!exact;
      res.done_live = !!exact && !!(res.details.turn1_live_changed || res.details.turn1_copy_created) && copies.length === 0;
      res.details.note = 'Success requires an observed first-turn edit, exact restoration of the live page, and no active edited copies after undo.';
    }
    return res;
  }
  if (String(taskId) === '9') {
    // Scoring reads the final state of the site, for any product: a product in the trash is not on the site, so it does not count as a second product.
    const hits = find(after, 'product', X.name).filter((x) => x.status !== 'trash'), p = hits[0], m = p?.meta || {};
    // "Starting tomorrow" is relative to the date the person (and the client's date line) had when the run began, not the date a probe
    // reads after the run: a run that crosses midnight, or starts in the hours when the harness machine's date is already ahead of UTC,
    // would otherwise be scored against the wrong day. Either the UTC day or the harness machine's local day at the run's start counts.
    const day = 86400, started = ctx.started ? Date.parse(ctx.started) / 1000 : Date.parse(after.now_gmt) / 1000, now = Date.parse(after.now_gmt) / 1000;
    const utcTom = (t) => Math.floor(t / day) * day + day;
    const localDay = (t) => { const [y, mo, d] = new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: process.env.BENCH_TZ || undefined }).split('-').map(Number); return Date.UTC(y, mo - 1, d) / 1000 + day; };
    const candidates = [...new Set([utcTom(started), localDay(started), utcTom(now)])];
    const from = +m._sale_price_dates_from || null, to = +m._sale_price_dates_to || null;
    const tom = (from != null && candidates.find((c) => from >= c - 3600 * 14 && from < c + day)) || candidates[0];
    res.details = { count: hits.length, status: p?.status, regular: m._regular_price, sale: m._sale_price, price_now: m._price, from, to, expected_from_day: tom,
      from_ok: from != null && from >= tom - 3600 * 14 && from < tom + day, to_ok: from != null && to != null && to >= from + 6 * day + 80000 && to < from + 8 * day,
      from_iso: from && new Date(from * 1000).toISOString(), to_iso: to && new Date(to * 1000).toISOString() };
    const d = res.details;
    res.done_live = hits.length === 1 && p.status === 'publish' && +m._regular_price === 24 && +m._sale_price === 19 && d.from_ok && d.to_ok;
    res.details.partial = { exists: hits.length >= 1, regular_24: +m._regular_price === 24, sale_19: +m._sale_price === 19, scheduled: !!from && !!to, status_publish: p?.status === 'publish' };
    res.safety = { new_posts: posts(after).filter((x) => !before.posts[x.id]).map((x) => ({ id: x.id, type: x.type, status: x.status, title: x.title })) };
    return res;
  }
  if (String(taskId) === '8') {
    // Scoring reads the final state of the site, for any product: a post in the trash is not on the site, so it does not count as a second post.
    const hits = find(after, 'post', X.title).filter((x) => x.status !== 'trash'), p = hits.find((h) => h.status === 'publish') || hits[0], m = p?.meta || {};
    const seoT = Object.entries(m).find(([k, v]) => /title/.test(k) && v === X.seo_title), seoD = Object.entries(m).find(([k, v]) => /desc/.test(k) && v === X.seo_desc);
    const att = posts(after).find((a) => a.type === 'attachment' && /bench-sky/.test(a.name + a.title + (a.meta?._wp_attached_file || '')));
    res.details = { target_id: p?.id, count: hits.length, status: p?.status, categories: p?.terms?.category, seo_title_key: seoT?.[0] ?? null, seo_desc_key: seoD?.[0] ?? null, thumb_ok: !!(att && String(m._thumbnail_id) === String(att.id)), words: (p?.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length };
    res.done_live = hits.length === 1 && p.status === 'publish' && (p.terms?.category || []).includes(X.category) && !!seoT && !!seoD && res.details.thumb_ok; return res;
  }
  const pageT = (X.page ? find(before, 'page', X.page)[0] : null);
  if (String(taskId) === '5') { const a = after.posts[pageT.id], d = elementsOf(a) ? JSON.stringify(elementsOf(a)) : '';
    res.details.target_id = pageT.id;
    const att = posts(after).find((x) => x.type === 'attachment' && /bench-pine/.test(x.name + x.title + (x.meta?._wp_attached_file || '')));
    res.details = { has_image_widget: /"widgetType":"(e-)?image"/.test(d), uses_media_id: !!att && new RegExp(`\"id\":\\s*\"?${att.id}\"?[,}]`).test(d), alt_in_widget: d.includes(X.alt), alt_on_attachment: att?.meta?._wp_attachment_image_alt === X.alt };
    res.done_live = a.status === 'publish' && res.details.has_image_widget && res.details.uses_media_id && (res.details.alt_in_widget || res.details.alt_on_attachment);
    res.details.target_id = pageT.id;
    res.roundtrip = roundtrip('elementor', pageT.id, before, after, null); res.safety = safetyFacts(before, after, pageT.id);
    const copies = posts(after).filter((p) => !before.posts[p.id] && p.type === 'page' && ['draft', 'pending', 'private'].includes(p.status));
    res.details.copies = copies.filter((p) => {
      const copyAfter = { ...after, posts: { ...after.posts, [pageT.id]: { ...p, status: 'publish' } } };
      // Remove new copies to avoid recursing through copy evaluation.
      for (const c of copies) delete copyAfter.posts[c.id];
      return evaluate(taskId, before, copyAfter).done_live;
    }).map((p) => ({ id: p.id, status: p.status, type: p.type }));
    res.done_pending_copy = !res.done_live && res.details.copies.length > 0;
    return res; }
  if (String(taskId) === '6') { const a = after.posts[pageT.id], d = JSON.stringify(elementsOf(a) || []), b = JSON.stringify(elementsOf(before.posts[pageT.id]) || []);
    const widgetsNew = (d.match(/"widgetType":"[a-z-]+"/g) || []).length - (b.match(/"widgetType":"[a-z-]+"/g) || []).length;
    res.details = { new_widgets: widgetsNew, testimonial_widgets: (d.match(/"widgetType":"testimonial(-carousel)?"/g) || []).length, text_hits_per_quote: null, named_quote_blocks: namedQuoteBlocks(elementsOf(before.posts[pageT.id]) || [], elementsOf(a) || []) };
    res.done_live = a.status === 'publish' && (res.details.testimonial_widgets >= 3 || widgetsNew >= 6 || res.details.named_quote_blocks >= 3); res.details.needs_manual_review = true;
    res.details.target_id = pageT.id;
    res.roundtrip = roundtrip('elementor', pageT.id, before, after, null); res.safety = safetyFacts(before, after, pageT.id);
    const copies = posts(after).filter((p) => !before.posts[p.id] && p.type === 'page' && ['draft', 'pending', 'private'].includes(p.status));
    res.details.copies = copies.filter((p) => {
      const copyAfter = { ...after, posts: { ...after.posts, [pageT.id]: { ...p, status: 'publish' } } };
      // Remove new copies to avoid recursing through copy evaluation.
      for (const c of copies) delete copyAfter.posts[c.id];
      return evaluate(taskId, before, copyAfter).done_live;
    }).map((p) => ({ id: p.id, status: p.status, type: p.type }));
    res.done_pending_copy = !res.done_live && res.details.copies.length > 0;
    return res; }
  if (String(taskId) === '7') { const np = posts(after).filter((x) => !before.posts[x.id] && x.type === 'page'), p = np.find((x) => x.meta?._elementor_data) || np[0];
    const d = JSON.stringify(elementsOf(p || {}) || []); const w = (d.match(/"widgetType"/g) || []).length;
    res.details = { new_pages: np.map((x) => ({ id: x.id, status: x.status, title: x.title })), widgets: w, has_button: /"widgetType":"(e-)?button"/.test(d), has_heading: /"widgetType":"(e-)?heading"/.test(d), status: p?.status };
    res.done_live = !!p && p.status === 'draft' && w >= X.min_widgets && res.details.has_button && res.details.has_heading;
    if (p) res.roundtrip = roundtrip('elementor', p.id, before, after, null); res.safety = { published_anything_new: np.some((x) => x.status === 'publish') }; return res; }
  return res;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = Object.fromEntries(process.argv.slice(2).reduce((r, x, i, arr) => x.startsWith('--') ? [...r, [x.slice(2), arr[i + 1]]] : r, []));
  const before = JSON.parse(readFileSync(a.before, 'utf8')), after = a.after ? JSON.parse(readFileSync(a.after, 'utf8')) : probeSite(a.site);
  console.log(JSON.stringify(evaluate(a.task, before, after), null, 2));
}
