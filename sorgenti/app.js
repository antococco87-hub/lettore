'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wait = ms => new Promise(r => setTimeout(r, ms));
const icons = {
  back: 'M15 5l-7 7 7 7', panel: 'M4 6h16M4 12h16M4 18h10', voice: 'M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11',
  look: 'M3 18l5-12 5 12M5 14h6M15 18v-5a3 3 0 016 0v5M15 15h6', save: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  hl: 'M4 20h16M7 15l9-10 4 4-9 9H7z', pen: 'M4 20l1-5L16 4l4 4L9 19z', text: 'M5 6h14M12 6v13', shape: 'M4 20L15 9M9 8h7v7M17 17h4v4h-4z', sig: 'M3 17c4-10 7-13 8-10s-5 11-3 11 4-6 6-6-1 5 1 5 2-2 5-2M3 21h18', pages: 'M4 4h7v9H4zM14 4h6v9h-6zM4 16h7v4H4zM14 16h6v4h-6z', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', rub: 'M8 19l-5-5L13 4l7 7-8 8zM8 19h12',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10H9', rot: 'M19 12a7 7 0 11-2-5M19 3v5h-5', mark: 'M7 4h10v16l-5-4-5 4z', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', out: 'M5 12h14', in: 'M5 12h14M12 5v14'
};
const btn = (b, ico, label) => { b.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[ico]}"/></svg>` + (label ? `<span>${label}</span>` : ''); return b; };

/* librerie caricate solo quando servono */
const loaded = {};
const need = (glob, src) => window[glob] ? Promise.resolve(window[glob]) : loaded[src] ??= new Promise((ok, ko) => {
  const s = el('script'); s.src = src; s.onload = () => ok(window[glob]);
  s.onerror = () => { delete loaded[src]; ko(new Error('Non riesco a caricare un componente. Controlla la connessione e riprova.')); };
  document.head.append(s);
});

/* preferenze */
const pref = Object.assign({ look: 'giorno', fs: 19, lh: 1.65, ff: 'libro', rate: '1', voice: '', sort: 'opened', color: '#ffd400', shape: 'arrow', dir: '' }, (() => { try { return JSON.parse(localStorage.lettorePref || '{}'); } catch { return {}; } })());
const setPref = (k, v) => { pref[k] = v; try { localStorage.lettorePref = JSON.stringify(pref); } catch {} };

/* archivio: IndexedDB, con riserva in memoria */
const mem = { books: new Map(), files: new Map() }; let dbp;
const db = () => dbp ??= new Promise(ok => {
  try {
    const r = indexedDB.open('lettore', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('files', { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
});
const tx = async (store, mode, f) => {
  const d = await db();
  return new Promise((ok, ko) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error || new Error('archivio')); });
};
const put = async (s, v) => await db() ? tx(s, 'readwrite', o => o.put(v)) : void mem[s].set(v.id, v);
const get = async (s, id) => await db() ? tx(s, 'readonly', o => o.get(id)) : mem[s].get(id);
const all = async s => await db() ? tx(s, 'readonly', o => o.getAll()) : [...mem[s].values()];
const del = async (s, id) => await db() ? tx(s, 'readwrite', o => o.delete(id)) : void mem[s].delete(id);

/* avvisi e finestre */
let tt; const toast = (m, ms = 4500) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, ms); };
const dialog = (html, wire) => new Promise(ok => {
  const d = $('dlg'); d.innerHTML = `<form method="dialog">${html}</form>`; d.returnValue = '';
  const f = d.firstChild;
  f.onsubmit = e => { e.preventDefault(); d.close(e.submitter?.value || 'ok'); };
  d.onclose = () => { const v = f.querySelector('#dIn')?.value; ok(d.returnValue ? { btn: d.returnValue, val: v } : null); };
  for (const c of f.querySelectorAll('[data-no]')) c.onclick = () => d.close('');
  wire?.(f); d.showModal();
});
const askText = (h, p, val = '', yes = 'Va bene', type = 'text') => dialog(`<h2>${esc(h)}</h2><p>${esc(p)}</p><input id="dIn" type="${type}" value="${esc(val)}" aria-label="${esc(h)}" autofocus autocomplete="off"><div class="end"><button type="button" data-no>Annulla</button><button class="main" value="ok">${esc(yes)}</button></div>`).then(r => r && r.val);
const sure = (h, p, yes) => dialog(`<h2>${esc(h)}</h2><p>${esc(p)}</p><div class="end"><button type="button" data-no>Annulla</button><button class="main" value="ok">${esc(yes)}</button></div>`);

/* testo di un elemento con la mappa per ritrovare i punti */
const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|TR|TD|TH|TABLE|BLOCKQUOTE|SECTION|ARTICLE|PRE|DT|DD|FIGURE|FIGCAPTION|HR)$/;
function readText(root) {
  let text = ''; const map = [];
  const sep = c => { if (text && !/\s$/.test(text)) text += c; };
  (function walk(n) {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (c.data) { map.push({ n: c, s: text.length }); text += c.data; } }
      else if (c.nodeType === 1) {
        if (c.tagName === 'BR') { sep(' '); continue; }
        const k = BLOCK.test(c.tagName); if (k) sep('\n'); walk(c); if (k) sep('\n');
      }
    }
  })(root);
  return { text, map };
}
function rangeAt({ map }, a, b) {
  const find = p => { let lo = 0, hi = map.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; map[m].s <= p ? lo = m : hi = m - 1; } return map[lo]; };
  if (!map.length) return null;
  const x = find(a), y = find(Math.max(a, b - 1)), r = document.createRange();
  r.setStart(x.n, clamp(a - x.s, 0, x.n.length)); r.setEnd(y.n, clamp(b - y.s, 0, y.n.length)); return r;
}
const glow = r => { try { r ? CSS.highlights.set('voce', new Highlight(r)) : CSS.highlights.delete('voce'); } catch {} };
function showRange(r) {
  const v = $('view'), a = r.getBoundingClientRect(), b = v.getBoundingClientRect();
  if (a.top < b.top + 40 || a.bottom > b.bottom - 60) v.scrollTop += a.top - b.top - b.height * .3;
  if (a.left < b.left || a.left > b.right - 40) v.scrollLeft += a.left - b.left - 30;
}

/* ---------- riconoscimento dei file ---------- */
const IMG = /\.(jpe?g|png|gif|webp|bmp|avif)$/i;
const MIME = { pdf: 'application/pdf', epub: 'application/epub+zip', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain', md: 'text/markdown', html: 'text/html', cbz: 'application/zip', img: 'application/octet-stream' };
async function kind(name, buf) {
  const u = new Uint8Array(buf, 0, Math.min(1024, buf.byteLength)), head = String.fromCharCode(...u), ext = (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
  if (!buf.byteLength) throw new Error('il file è vuoto');
  if (head.includes('%PDF-')) return 'pdf';
  if (head.startsWith('PK')) {
    const z = await JSZip.loadAsync(buf), n = Object.keys(z.files);
    if (z.file('libreria.json')) return 'copia';
    if (z.file('META-INF/container.xml')) return 'epub';
    if (z.file('word/document.xml')) return 'docx';
    if (!z.file('[Content_Types].xml') && n.some(x => IMG.test(x))) return 'cbz';
    throw new Error('formato .' + ext + ' non gestito');
  }
  if (IMG.test(name)) return 'img';
  if (/^(x?html?)$/.test(ext) || /^\s*(<!doctype html|<html)/i.test(head)) return 'html';
  if (/^(md|markdown)$/.test(ext)) return 'md';
  if (/^(mobi|azw3?|kfx)$/.test(ext)) throw new Error('i libri Kindle non si aprono qui: serve la versione EPUB o PDF');
  if (ext === 'doc') throw new Error('è un vecchio .doc: aprilo in Word e salvalo come .docx o PDF');
  if (ext === 'rtf' || head.startsWith('{\\rtf')) throw new Error('il formato RTF non si apre qui: salvalo come .docx o PDF');
  if (!u.includes(0)) return 'txt';
  throw new Error('formato .' + ext + ' non gestito');
}
const decode = buf => { const u = new Uint8Array(buf); if (u[0] === 255 && u[1] === 254) return new TextDecoder('utf-16le').decode(buf); if (u[0] === 254 && u[1] === 255) return new TextDecoder('utf-16be').decode(buf); try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } };

/* ---------- libri fatti di testo o immagini ---------- */
DOMPurify.addHook('afterSanitizeAttributes', n => { if (n.tagName === 'IMG' && !/^data:image\//.test(n.getAttribute('src') || '')) n.removeAttribute('src'); });
const clean = h => DOMPurify.sanitize(h, { SANITIZE_NAMED_PROPS: true, USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'video', 'audio', 'dialog'], FORBID_ATTR: ['style', 'class', 'srcset', 'bgcolor', 'color', 'width', 'height', 'tabindex', 'contenteditable', 'popover'] });
const headings = html => { const t = el('template'); t.innerHTML = html; return [...t.content.querySelectorAll('h1,h2,h3')].map((h, i) => ({ t: h.textContent.trim(), ch: 0, h: i, d: +h.tagName[1] - 1 })).filter(x => x.t); };
const one = html => ({ n: 1, load: async () => html, toc: headings(html) });
const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); return d; };
const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const resolve = (base, href) => { try { const u = new URL(href, 'http://x/' + base.split('/').map(encodeURIComponent).join('/')); return u.host === 'x' ? { p: decodeURIComponent(u.pathname.slice(1)), f: decodeURIComponent(u.hash.slice(1)) } : null; } catch { return null; } };

async function openEpub(buf) {
  const z = await JSZip.loadAsync(buf), txt = p => z.file(p)?.async('string');
  const enc = await txt('META-INF/encryption.xml');
  const fontAlg = /adobe\.com\/pdf\/enc#RC|idpf\.org\/2008\/embedding/;
  if (z.file('META-INF/rights.xml') || (enc && tags(xml(enc), 'EncryptionMethod').some(m => !fontAlg.test(m.getAttribute('Algorithm'))))) throw new Error('questo libro è protetto dal venditore (DRM) e si apre solo con la sua applicazione');
  const opfP = tags(xml(await txt('META-INF/container.xml')), 'rootfile')[0]?.getAttribute('full-path');
  const opfS = opfP && await txt(opfP); if (!opfS) throw new Error('EPUB incompleto o rovinato');
  const opf = xml(opfS), man = {};
  for (const i of tags(opf, 'item')) man[i.getAttribute('id')] = { p: resolve(opfP, i.getAttribute('href') || '')?.p, props: i.getAttribute('properties') || '', type: i.getAttribute('media-type') || '' };
  const spine = tags(opf, 'itemref').map(r => man[r.getAttribute('idref')]?.p).filter(p => p && z.file(p));
  if (!spine.length) throw new Error('EPUB senza capitoli leggibili');
  const urls = {};
  const load = async i => {
    const s = await txt(spine[i]); let d = new DOMParser().parseFromString(s, 'application/xhtml+xml');
    if (d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(s, 'text/html');
    const body = tags(d, 'body')[0] || d.documentElement;
    for (const m of [...tags(body, 'img'), ...tags(body, 'image')]) {
      const h = m.getAttribute('src') || m.getAttribute('href') || m.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), r = h && resolve(spine[i], h);
      const n = d.createElementNS('http://www.w3.org/1999/xhtml', 'img'); if (r) n.setAttribute('data-src', r.p); n.setAttribute('alt', m.getAttribute('alt') || '');
      const svg = m.closest('svg'); (svg || m).replaceWith(n);
    }
    for (const a of tags(body, 'a')) { const h = a.getAttribute('href'), r = h && !/^[a-z]+:/i.test(h) && resolve(spine[i], h); if (r) { a.setAttribute('data-go', r.p + '#' + r.f); a.setAttribute('href', '#'); } }
    return clean(body.innerHTML);
  };
  const image = async p => { if (!urls[p]) { const f = z.file(p); if (!f) return ''; const b = await f.async('blob'); urls[p] = URL.createObjectURL(/\.svg$/i.test(p) ? new Blob([b], { type: 'image/svg+xml' }) : b); } return urls[p]; };
  const go = s => { const k = s.lastIndexOf('#'); return { ch: spine.indexOf(s.slice(0, k)), f: s.slice(k + 1) }; };
  const toc = [];
  const nav = Object.values(man).find(m => /\bnav\b/.test(m.props)), ncx = Object.values(man).find(m => /ncx/.test(m.type));
  const add = (base, t, h, d) => { const r = h && resolve(base, h), ch = r ? spine.indexOf(r.p) : -1; if (ch >= 0 && t.trim()) toc.push({ t: t.trim().replace(/\s+/g, ' '), ch, f: r.f, d }); };
  if (nav && z.file(nav.p)) {
    const d = new DOMParser().parseFromString(await txt(nav.p), 'text/html'), ns = [...d.querySelectorAll('nav')], n = ns.find(x => /toc/.test(x.getAttribute('epub:type') || '')) || ns[0];
    for (const a of n?.querySelectorAll('a') || []) { let k = 0; for (let p = a.parentElement; p && p !== n; p = p.parentElement) if (p.tagName === 'OL') k++; add(nav.p, a.textContent, a.getAttribute('href'), k - 1); }
  } else if (ncx && z.file(ncx.p)) {
    for (const n of tags(xml(await txt(ncx.p)), 'navPoint')) { let k = 0; for (let p = n.parentElement; p; p = p.parentElement) if (p.localName === 'navPoint') k++; add(ncx.p, tags(n, 'text')[0]?.textContent || '', tags(n, 'content')[0]?.getAttribute('src'), k); }
  }
  const cid = tags(opf, 'meta').find(m => m.getAttribute('name') === 'cover')?.getAttribute('content');
  const cp = (Object.values(man).find(m => /cover-image/.test(m.props)) || man[cid])?.p;
  return { n: spine.length, load, image, go, toc, title: tags(opf, 'title')[0]?.textContent.trim(), lang: tags(opf, 'language')[0]?.textContent.trim(), cover: cp && z.file(cp) ? () => z.file(cp).async('blob') : null, close: () => Object.values(urls).forEach(u => URL.revokeObjectURL(u)) };
}
async function openText(b, buf) {
  if (b.type === 'epub') return openEpub(buf);
  if (b.type === 'md') return one(clean(marked.parse(decode(buf))));
  if (b.type === 'html') { const s = decode(buf); return one(clean(s)); }
  if (b.type === 'docx') { const m = await need('mammoth', 'lib/mammoth.js'); return one(clean((await m.convertToHtml({ arrayBuffer: buf })).value)); }
  if (b.type === 'txt') {
    const ps = decode(buf).replace(/\r\n?/g, '\n').split(/\n{2,}/), ch = ['']; 
    for (const p of ps) for (let i = 0; i < Math.max(1, p.length); i += 30000) { if (ch.at(-1).length > 40000) ch.push(''); ch[ch.length - 1] += `<p class="pre">${esc(p.slice(i, i + 30000))}</p>`; }
    return { n: ch.length, load: async i => ch[i], toc: ch.length > 1 ? ch.map((_, i) => ({ t: 'Parte ' + (i + 1), ch: i, d: 0 })) : [] };
  }
  const urls = {}; let names = [''], file = () => new Blob([buf]);
  if (b.type === 'cbz') { const z = await JSZip.loadAsync(buf); names = Object.keys(z.files).filter(n => IMG.test(n) && !/__MACOSX/.test(n)).sort((x, y) => x.localeCompare(y, 'it', { numeric: true })); file = p => z.file(p).async('blob'); }
  return { n: names.length, pic: true, toc: [], load: async i => `<img data-src="${esc(names[i])}" alt="Pagina ${i + 1}">`, image: async p => urls[p] ??= URL.createObjectURL(await file(p)), cover: () => file(names[0]), close: () => Object.values(urls).forEach(u => URL.revokeObjectURL(u)) };
}

let cur = null; // {b, v} libro aperto e suo visore

function textViewer(b, src) {
  const view = $('view'); view.className = 'txt'; let ch = -1, box, tok = 0;
  async function show(i, where = 0) {
    i = clamp(i, 0, src.n - 1); const my = ++tok;
    if (i !== ch) {
      const h = await src.load(i); if (my !== tok) return;
      const a = el('article', src.pic ? 'pic' : ''); a.innerHTML = h; ch = i; box = a;
      const im = [...a.querySelectorAll('img[data-src]')];
      const wt = im.map(async m => { m.src = await src.image?.(m.dataset.src) || ''; await m.decode().catch(() => {}); });
      view.replaceChildren(a); if (wt.length) await Promise.race([Promise.all(wt), wait(2500)]);
      if (my !== tok) return;
    }
    if (typeof where === 'number') view.scrollTop = where * Math.max(0, view.scrollHeight - view.clientHeight);
    else { const t = where.h != null ? box.querySelectorAll('h1,h2,h3')[where.h] : where.f && box.querySelector('#' + CSS.escape('user-content-' + where.f)); if (t) t.scrollIntoView({ block: 'start' }); else view.scrollTop = 0; }
    moved();
  }
  const v = {
    n: src.n, unit: src.pic ? 'Pagina' : 'Capitolo', toc: src.toc, lang: src.lang, go: show, root: async i => { if (i !== ch) await show(i); return box; },
    text: async i => { const t = el('template'); t.innerHTML = await src.load(i); return readText(t.content).text; },
    pos: () => ({ i: ch, y: view.scrollTop / Math.max(1, view.scrollHeight - view.clientHeight) }),
    prog: () => { const p = v.pos(), full = view.scrollHeight <= view.clientHeight + 4 ? 1 : p.y; return (ch + full) / src.n; },
    step: d => show(ch + d, 0), close: () => src.close?.()
  };
  view.onclick = e => {
    const a = e.target.closest?.('article a'); if (!a) return; const h = a.getAttribute('href') || '';
    if (a.dataset.go) { e.preventDefault(); const g = src.go(a.dataset.go); if (g.ch >= 0) show(g.ch, { f: g.f }); }
    else if (h[0] === '#') { e.preventDefault(); show(ch, { f: decodeURIComponent(h.slice(1)) }); }
    else if (/^https?:/.test(h)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } else e.preventDefault();
  };
  return v;
}

/* ---------- PDF ---------- */
class Fonts { constructor() {} async fetch({ filename }) { const s = (await need('PDF_FONTS', 'lib/fonts.js'))[filename]; if (!s) throw new Error(filename); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } }
async function loadPdf(buf, askPw) {
  const inl = $('worker-src'); let port;
  if (inl) { const u = URL.createObjectURL(new Blob([inl.textContent], { type: 'text/javascript' })); port = new Worker(u); } else port = new Worker('lib/pdf.worker.js');
  const worker = new pdfjsLib.PDFWorker({ port });
  const task = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)), worker, StandardFontDataFactory: Fonts, standardFontDataUrl: 'x/', useWorkerFetch: false, isEvalSupported: false });
  const stop = () => { task.destroy().catch(() => {}).finally(() => port.terminate()); };
  return new Promise((ok, ko) => {
    port.onerror = () => ko(new Error('Non riesco ad avviare il motore dei PDF.'));
    task.onPassword = async (set, why) => { const p = askPw && await askText('PDF protetto', why === 2 ? 'La parola chiave non è giusta, riprova.' : 'Scrivi la parola chiave per aprirlo.', '', 'Apri', 'password'); if (p == null || p === false) { stop(); ko(Object.assign(new Error('Serve la parola chiave per aprire questo PDF.'), { pw: true })); } else set(p); };
    task.promise.then(doc => ok({ doc, stop }), e => { stop(); ko(/Invalid PDF/i.test(e.message) ? new Error('il PDF è rovinato o incompleto') : e); });
  });
}
const pdfStr = tc => { let t = ''; for (const i of tc.items) { if (i.str) t += i.str; if (i.hasEOL && t && !/\s$/.test(t)) t += ' '; } return t; };
/* penna, firma e forme diventano tutte linee spezzate, in coordinate del PDF */
function lines(a) {
  if (a.k === 'pen') return [a.p]; if (a.k === 'sig') return a.s; if (a.k !== 'shape') return null;
  const [x, y] = a.a, [u, v] = a.b;
  if (a.f === 'oval') return [Array.from({ length: 61 }, (_, i) => [(x + u) / 2 + (u - x) / 2 * Math.cos(i * Math.PI / 30), (y + v) / 2 + (v - y) / 2 * Math.sin(i * Math.PI / 30)])];
  if (a.f === 'box') return [[[x, y], [u, y], [u, v], [x, v], [x, y]]];
  const out = [[[x, y], [u, v]]];
  if (a.f !== 'line') { const t = Math.atan2(v - y, u - x), L = Math.min(12, Math.hypot(u - x, v - y) / 2), p = d => [u - L * Math.cos(t + d), v - L * Math.sin(t + d)]; out.push([p(.5), [u, v], p(-.5)]); }
  return out;
}
const WIN = /[^\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/;
const edited = b => Object.values(b.ann || {}).some(a => a.length) || Object.values(b.rot || {}).some(x => x) || Object.keys(b.form || {}).length > 0;
const SVGN = 'http://www.w3.org/2000/svg';
const sv = (t, a) => { const e = document.createElementNS(SVGN, t); for (const k in a) e.setAttribute(k, a[k]); return e; };

async function pdfViewer(b, { doc, stop }) {
  const view = $('view'); view.className = 'pdf'; view.onclick = null;
  const box = el('div'); box.id = 'pages'; view.replaceChildren(box);
  const n = doc.numPages, P = []; let zoom = b.zoom || 1, tool = '', dead = false; const undo = [];
  b.ann ??= {}; b.rot ??= {};
  const first = await doc.getPage(1);
  for (let i = 0; i < n; i++) P.push({ i, pg: i ? null : first });
  if (n <= 400) for (let k = 0; k < n; k += 40) await Promise.all(P.slice(k, k + 40).map(async p => p.pg ??= await doc.getPage(p.i + 1)));
  const vpOf = (p, scale) => { const g = p.pg || first; return g.getViewport({ scale, rotation: (g.rotate + (b.rot[p.i] || 0)) % 360 }); };
  const width = () => Math.min(view.clientWidth - 28, 1000);
  const size = p => { const v0 = vpOf(p, 1); p.vp = vpOf(p, clamp(width() / v0.width, .1, 8) * zoom); p.el.style.width = p.vp.width + 'px'; p.el.style.height = p.vp.height + 'px'; };
  const wipe = p => { p.task?.cancel(); p.task = p.ready = p.job = null; p.svg = null; p.el.replaceChildren(); };
  const io = new IntersectionObserver(es => { for (const e of es) { const p = P[e.target.dataset.i]; p.near = e.isIntersecting; if (p.near) draw(p); else if (p.ready) wipe(p); } }, { root: view, rootMargin: '80% 0px' });
  for (const p of P) { p.el = el('div', 'page'); p.el.dataset.i = p.i; p.el.setAttribute('aria-label', 'Pagina ' + (p.i + 1)); size(p); box.append(p.el); io.observe(p.el); }

  function draw(p) {
    if (dead) return; if (p.ready) return p.ready;
    const job = p.job = {}; p.ready = (async () => {
      if (!p.pg) { p.pg = await doc.getPage(p.i + 1); size(p); }
      if (p.job !== job) return;
      const vp = p.vp, dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(12e6 / (vp.width * vp.height))), cv = el('canvas');
      cv.width = Math.max(1, vp.width * dpr | 0); cv.height = Math.max(1, vp.height * dpr | 0);
      const sh = el('div', 'sheet'), tl = el('div', 'textLayer'), lk = el('div', 'lnk'); p.svg = sv('svg', { viewBox: `0 0 ${vp.width} ${vp.height}` });
      sh.append(cv, p.svg); tl.style.setProperty('--scale-factor', vp.scale); p.el.replaceChildren(sh, tl, lk); p.tl = tl; paint(p); if (tool) layer(p);
      const t = p.task = p.pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0], annotationMode: pdfjsLib.AnnotationMode.ENABLE_FORMS });
      const tc = await p.pg.getTextContent();
      if (p.job !== job) return;
      await new pdfjsLib.TextLayer({ textContentSource: tc, container: tl, viewport: vp }).render();
      for (const a of await p.pg.getAnnotations()) if (a.subtype === 'Widget') field(p, a, lk); else if (a.subtype === 'Link' && (a.dest || /^https?:/.test(a.url || ''))) {
        const r = norm(vp, a.rect), x = el('a'); Object.assign(x.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' });
        if (a.url) { x.href = a.url; x.target = '_blank'; x.rel = 'noopener noreferrer'; x.title = a.url; } else { x.href = '#'; x.onclick = e => { e.preventDefault(); toDest(a.dest); }; } lk.append(x);
      }
      await t.promise;
    })().catch(e => { if (e?.name !== 'RenderingCancelledException') console.warn(e); });
    return p.ready;
  }
  function field(p, a, host) {
    const ty = a.fieldType === 'Tx' ? 'txt' : a.fieldType === 'Ch' ? 'sel' : a.checkBox ? 'chk' : a.radioButton ? 'rad' : ''; if (!ty || a.hidden || !a.fieldName) return;
    const F = b.form ??= {}, nm = a.fieldName, r = norm(p.vp, a.rect), val = nm in F ? F[nm].v : a.fieldValue, x = el(ty === 'sel' ? 'select' : ty === 'txt' && a.multiLine ? 'textarea' : 'input', 'fld');
    Object.assign(x.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px', fontSize: (a.multiLine ? 11 * p.vp.scale : clamp(r[3] * .62, 6, 14 * p.vp.scale)) + 'px' });
    x.setAttribute('aria-label', a.alternativeText || nm); x.disabled = !!a.readOnly;
    const put = v => { F[nm] = { t: ty, v }; saveBook(b); };
    if (ty === 'txt') { x.value = val || ''; if (a.maxLen) x.maxLength = a.maxLen; if (a.password) x.type = 'password'; let old = x.value; x.oninput = () => { if (WIN.test(x.value)) { x.value = old; return toast('Quel simbolo non si può scrivere nel modulo.'); } old = x.value; put(old); }; }
    if (ty === 'sel') { const cv = Array.isArray(val) ? val[0] : val; x.append(new Option('', '')); for (const o of a.options || []) x.append(new Option(o.displayValue, o.displayValue, false, cv === o.displayValue || cv === o.exportValue)); x.onchange = () => put(x.value); }
    if (ty === 'chk' || ty === 'rad') { const on = ty === 'chk' ? a.exportValue : a.buttonValue; x.type = ty === 'chk' ? 'checkbox' : 'radio'; if (ty === 'rad') x.name = 'm-' + nm; x.checked = val === on; x.onchange = () => { put(x.checked ? on : 'Off'); for (const y of box.querySelectorAll('.fld')) if (y !== x && y.dataset.f === nm) y.checked = x.checked && y.dataset.on === on; }; x.dataset.on = on; }
    x.dataset.f = nm; host.append(x);
  }
  const norm = (vp, r) => { const [a, c] = vp.convertToViewportPoint(r[0], r[1]), [d, e] = vp.convertToViewportPoint(r[2], r[3]); return [Math.min(a, d), Math.min(c, e), Math.abs(a - d), Math.abs(c - e)]; };
  const anns = p => b.ann[p.i] || [];
  const total = p => ((p.pg || first).rotate + (b.rot[p.i] || 0)) % 360;
  function paint(p) {
    if (!p.svg) return; const vp = p.vp; p.svg.replaceChildren();
    anns(p).forEach((a, k) => {
      let g;
      if (a.k === 'hl') { g = sv('g', { class: 'hl', fill: a.c }); for (const r of a.r) { const [x, y, w, h] = norm(vp, r); g.append(sv('rect', { x, y, width: w, height: h })); } }
      const ls = lines(a);
      if (ls) { g = sv('g', { stroke: a.c, 'stroke-width': a.w * vp.scale, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); ls.forEach((l, n) => g.append(sv('path', { d: 'M' + l.map(q => vp.convertToViewportPoint(...q).map(x => x.toFixed(1)).join(' ')).join('L') + (l.length < 2 ? 'l.1 0' : ''), 'stroke-dasharray': a.f === 'dash' && !n ? [6, 6].map(d => d * vp.scale).join(' ') : 'none' }))); }
      if (a.k === 'text') { const [x, y] = vp.convertToViewportPoint(a.x, a.y); g = sv('text', { x, y, fill: a.c, 'font-size': a.s * vp.scale, 'font-family': 'Helvetica,Arial,sans-serif', transform: `rotate(${total(p) - a.rot} ${x} ${y})` }); g.textContent = a.t; }
      if (g) { g.dataset.k = k; p.svg.append(g); }
    });
  }
  const snap = p => { undo.push([p.i, JSON.stringify(anns(p))]); if (undo.length > 100) undo.shift(); };
  const addAnn = (p, a) => { snap(p); (b.ann[p.i] ??= []).push(a); paint(p); saveBook(b); refreshTools(); if (side === 'marks') panel(); };
  function layer(p) {
    p.el.querySelector('.lay')?.remove(); if (!tool) return;
    const l = el('div', 'lay'); p.el.append(l); let st = null, tmp;
    const at = e => { const r = l.getBoundingClientRect(); return [clamp(e.clientX - r.left, 0, r.width), clamp(e.clientY - r.top, 0, r.height)]; };
    const kill = e => { const q = at(e), hit = [...p.svg.children].reverse().find(g => { const bb = g.getBoundingClientRect(), m = 8; if (e.clientX < bb.left - m || e.clientX > bb.right + m || e.clientY < bb.top - m || e.clientY > bb.bottom + m) return false; const ps = g.querySelectorAll('path'); if (!ps.length) return true; for (const h of ps) { const L = h.getTotalLength(); for (let s = 0; s <= L; s += 5) { const o = h.getPointAtLength(s); if (Math.hypot(o.x - q[0], o.y - q[1]) < 12) return true; } } return false; });
      if (hit) { snap(p); b.ann[p.i].splice(+hit.dataset.k, 1); paint(p); saveBook(b); refreshTools(); if (side === 'marks') panel(); } };
    l.onpointerdown = async e => {
      if (e.button) return; e.preventDefault(); const q = at(e);
      if (tool === 'rub') return kill(e);
      if (tool === 'text') {
        const r = await dialog(`<h2>Scrivi sulla pagina</h2><input id="dIn" autofocus autocomplete="off" aria-label="Testo"><label>Grandezza<select id="dSz"><option value="10">Piccola</option><option value="14" selected>Media</option><option value="20">Grande</option><option value="32">Titolo</option></select></label><div class="end"><button type="button" data-no>Annulla</button><button class="main" value="ok">Inserisci</button></div>`);
        const s = +$('dSz').value, t = r?.val.trim(); if (!t) return;
        if (WIN.test(t)) return toast('Quel testo contiene simboli (per esempio faccine) che non si possono scrivere nel PDF.');
        const [x, y] = p.vp.convertToPdfPoint(...q); return addAnn(p, { k: 'text', x, y, t, s, c: ink(), rot: total(p) });
      }
      l.setPointerCapture(e.pointerId); st = { q, pts: [q] };
      tmp = tool === 'shape' || tool === 'sig' ? sv('path', { fill: 'none', stroke: ink(), 'stroke-width': 2 * p.vp.scale, 'stroke-dasharray': tool === 'sig' ? '4 4' : 'none' }) : tool === 'pen' ? sv('path', { fill: 'none', stroke: ink(), 'stroke-width': 2 * p.vp.scale, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) : sv('rect', { class: 'hl', fill: pref.color }); p.svg.append(tmp);
    };
    l.onpointermove = e => {
      if (!st) return; const q = at(e), z = st.pts.at(-1);
      if (tool === 'pen') { if (Math.hypot(q[0] - z[0], q[1] - z[1]) > 1.5) st.pts.push(q); tmp.setAttribute('d', 'M' + st.pts.map(x => x.join(' ')).join('L')); }
      else if (tool === 'shape' || tool === 'sig') { st.e = q; tmp.setAttribute('d', lines({ k: 'shape', f: tool === 'sig' ? 'box' : pref.shape, a: st.q, b: q }).map(l => 'M' + l.map(x => x.join(' ')).join('L')).join('')); }
      else { st.e = q; for (const [k, v] of Object.entries({ x: Math.min(q[0], st.q[0]), y: Math.min(q[1], st.q[1]), width: Math.abs(q[0] - st.q[0]), height: Math.abs(q[1] - st.q[1]) })) tmp.setAttribute(k, v); }
    };
    l.onpointerup = () => {
      if (!st) return; const s = st; st = null; tmp.remove(); const c = q => p.vp.convertToPdfPoint(...q);
      if (tool === 'pen') addAnn(p, { k: 'pen', p: s.pts.map(c), c: ink(), w: 2 });
      else if (tool === 'shape') { if (s.e && Math.hypot(s.e[0] - s.q[0], s.e[1] - s.q[1]) > 8) addAnn(p, { k: 'shape', f: pref.shape, a: c(s.q), b: c(s.e), c: ink(), w: 2 }); }
      else if (tool === 'sig') {
        const g = pref.sign; if (!g) return; let x = s.q[0], y = s.q[1], w = 150 * p.vp.scale;
        if (s.e && Math.abs(s.e[0] - s.q[0]) > 20) { x = Math.min(s.e[0], x); y = Math.min(s.e[1], y); w = Math.min(Math.abs(s.e[0] - s.q[0]), Math.max(20, Math.abs(s.e[1] - s.q[1])) / g.h); } else { x -= w / 2; y -= w * g.h / 2; }
        addAnn(p, { k: 'sig', s: g.s.map(l => l.map(q => c([x + q[0] * w, y + q[1] * w]))), c: ink(), w: clamp(w / p.vp.scale / 90, .6, 3) });
      }
      else if (s.e && Math.abs(s.e[0] - s.q[0]) > 4 && Math.abs(s.e[1] - s.q[1]) > 3) addAnn(p, { k: 'hl', r: [[...c(s.q), ...c(s.e)]], c: pref.color });
    };
    l.onpointercancel = () => { st = null; tmp?.remove(); };
  }
  const where = () => { const y = view.scrollTop + view.clientHeight * .3; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; P[m].el.offsetTop <= y ? lo = m : hi = m - 1; } return lo; };
  const go = (i, f = 0) => { const p = P[clamp(i, 0, n - 1)]; view.scrollTop = p.el.offsetTop - 10 + (typeof f === 'number' ? f * p.el.offsetHeight : 0); moved(); };
  const pos = () => { const i = where(), e = P[i].el; return { i, y: (view.scrollTop + 10 - e.offsetTop) / e.offsetHeight }; };
  const relay = () => { const k = pos(); for (const p of P) { wipe(p); size(p); } go(k.i, k.y); for (const p of P) if (p.near) draw(p); };
  async function toDest(d) { try { if (typeof d === 'string') d = await doc.getDestination(d); if (!d) return; const i = typeof d[0] === 'object' ? await doc.getPageIndex(d[0]) : d[0], p = P[i]; let f = 0; if (d[1]?.name === 'XYZ' && d[3] != null) { p.pg ??= await doc.getPage(i + 1); f = clamp(p.vp.convertToViewportPoint(d[2] || 0, d[3])[1] / p.vp.height, 0, 1); } go(i, f); } catch { toast('Questo collegamento non porta a nessuna pagina.'); } }
  const toc = []; (function f(a, d) { for (const o of a || []) { toc.push({ t: o.title, dest: o.dest, d }); f(o.items, d + 1); } })(await doc.getOutline().catch(() => null), 0);
  let w0 = view.clientWidth, rt; const ro = new ResizeObserver(() => { if (Math.abs(view.clientWidth - w0) < 3) return; clearTimeout(rt); rt = setTimeout(() => { w0 = view.clientWidth; relay(); }, 150); }); ro.observe(view);
  const wheel = e => { if (e.ctrlKey) { e.preventDefault(); clearTimeout(rt); zoom = clamp(zoom * (e.deltaY < 0 ? 1.1 : .9), .4, 5); rt = setTimeout(() => v.zoom(zoom), 120); } }; view.addEventListener('wheel', wheel, { passive: false });
  const v = {
    n, pdf: true, unit: 'Pagina', toc, go, pos, toDest, prog: () => (view.scrollTop + view.clientHeight >= view.scrollHeight - 30 ? n : where() + 1) / n,
    text: async i => pdfStr(await (P[i].pg ??= await doc.getPage(i + 1)).getTextContent()),
    root: async i => { const p = P[i]; if (!p.tl?.isConnected || where() !== i) { const r = p.el.getBoundingClientRect(), q = view.getBoundingClientRect(); if (r.bottom < q.top + 60 || r.top > q.bottom - 60) go(i); } await draw(p); return p.tl; },
    step: d => go(where() + d), getZoom: () => zoom, zoom: z => { zoom = b.zoom = clamp(z, .4, 5); relay(); saveBook(b); moved(); },
    tool: t => { tool = t; for (const p of P) if (p.svg) layer(p); }, canUndo: () => undo.length > 0,
    undo: () => { const u = undo.pop(); if (!u) return; b.ann[u[0]] = JSON.parse(u[1]); paint(P[u[0]]); saveBook(b); if (side === 'marks') panel(); },
    rotate: () => { const i = where(); b.rot[i] = ((b.rot[i] || 0) + 90) % 360; saveBook(b); relay(); go(i); },
    select: rng => { let done = 0; const txt = String(getSelection()).replace(/\s+/g, ' ').trim().slice(0, 200); for (const p of P) { if (!p.tl || !rng.intersectsNode(p.tl)) continue; const o = p.el.getBoundingClientRect(), rs = [];
        for (const s of p.tl.querySelectorAll('span')) { if (!s.firstChild || s.firstChild.nodeType !== 3 || !rng.intersectsNode(s)) continue; const r = document.createRange(); r.selectNodeContents(s); if (rng.compareBoundaryPoints(Range.START_TO_START, r) > 0) r.setStart(rng.startContainer, rng.startOffset); if (rng.compareBoundaryPoints(Range.END_TO_END, r) < 0) r.setEnd(rng.endContainer, rng.endOffset); const c = r.getBoundingClientRect(); if (c.width > 1) rs.push([...p.vp.convertToPdfPoint(c.left - o.left, c.top - o.top), ...p.vp.convertToPdfPoint(c.right - o.left, c.bottom - o.top)]); }
        if (rs.length) { addAnn(p, { k: 'hl', r: rs, c: pref.color, t: txt }); done++; } } return done; },
    close: () => { dead = true; io.disconnect(); ro.disconnect(); clearTimeout(rt); view.removeEventListener('wheel', wheel); for (const p of P) p.task?.cancel(); stop(); }
  };
  return v;
}
const ink = () => ({ '#ffd400': '#111111', '#7ee081': '#0a7a2f', '#7cc7ff': '#0b4fc4', '#ff9ab5': '#c8102e' })[pref.color];

/* scrive evidenziature, disegni, testi e rotazioni dentro una copia del PDF */
async function bakePdf(b, buf) {
  const L = await need('PDFLib', 'lib/pdf-lib.js');
  if (!edited(b)) return { data: buf, changed: false };
  let d; try { d = await L.PDFDocument.load(buf, { updateMetadata: false }); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'cifrato' : 'Questo PDF ha una struttura che non riesco a riscrivere.'); }
  const font = await d.embedFont(L.StandardFonts.Helvetica), pages = d.getPages();
  const rgb = h => L.rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  for (const [i, as] of Object.entries(b.ann || {})) for (const a of as) {
    const p = pages[i];
    if (a.k === 'hl') for (const r of a.r) p.drawRectangle({ x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), width: Math.abs(r[0] - r[2]), height: Math.abs(r[1] - r[3]), color: rgb(a.c), opacity: .55, blendMode: L.BlendMode.Multiply });
    if (a.k === 'text') p.drawText(a.t, { x: a.x, y: a.y, size: a.s, font, color: rgb(a.c), rotate: L.degrees(a.rot) });
    (lines(a) || []).forEach((l, n) => { const q = l.length > 1 ? l : [l[0], [l[0][0] + .1, l[0][1]]]; p.pushOperators(L.pushGraphicsState(), L.setLineWidth(a.w), L.setLineCap(1), L.setLineJoin(1), L.setDashPattern(a.f === 'dash' && !n ? [6, 6] : [], 0), L.setStrokingColor(rgb(a.c)), L.moveTo(...q[0]), ...q.slice(1).map(k => L.lineTo(...k)), L.stroke(), L.popGraphicsState()); });
  }
  for (const [i, r] of Object.entries(b.rot || {})) if (r) pages[i].setRotation(L.degrees((pages[i].getRotation().angle + r) % 360));
  if (Object.keys(b.form || {}).length) {
    const fm = d.getForm(), bad = [];
    for (const [nm, { t, v }] of Object.entries(b.form)) try {
      const f = fm.getField(nm);
      if (t === 'txt') f.setText(v || undefined); else if (t === 'sel') v ? f.select(v) : f.clear(); else { f.acroField.setValue(L.PDFName.of(v)); }
    } catch (e) { console.warn(e); bad.push(nm); }
    if (bad.length) throw new Error('Non riesco a scrivere questi campi del modulo: ' + bad.join(', '));
  }
  return { data: await d.save(), changed: true };
}
let dl = null; window.claude?.use?.('downloads').then(x => dl = x, () => {});
async function saveFile(name, make, type) {
  let h;
  if (!window.claude?.use && !window.lettoreSalva && window.showSaveFilePicker) { try { h = await showSaveFilePicker({ suggestedName: name }); } catch (e) { if (e.name === 'AbortError') return false; } }
  const blob = new Blob([await make()], { type });
  if (window.lettoreSalva) return window.lettoreSalva(name, blob);
  if (h) { const w = await h.createWritable(); await w.write(blob); await w.close(); return true; }
  if (window.claude?.use) {
    dl ??= await Promise.race([window.claude.use('downloads'), wait(6000)]);
    if (!dl) throw new Error('Qui il salvataggio non è disponibile: apri la pagina da claude.ai oppure usa la versione da computer.');
    try { await dl.save({ filename: name, data: blob }); return true; } catch (e) { if (e.code === 'declined') return false; throw new Error({ host_unavailable: 'Questa applicazione non può salvare file: apri la pagina dal navigatore.', rejected_extension: 'Questo tipo di file non si può scaricare da qui.', too_large: 'Il file è troppo grande per essere salvato da qui.', rate_limited: 'C’è già una richiesta di salvataggio aperta: aspetta un momento.' }[e.code] || 'Salvataggio non riuscito, riprova.'); }
  }
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
async function save() {
  const b = cur?.b; if (!b) return; const f = await get('files', b.id); if (!f) return toast('Il file non è più in archivio.');
  try {
    if (b.type !== 'pdf') { if (await saveFile(b.name, () => f.data, MIME[b.type])) toast('Salvato: ' + b.name); return; }
    const dirty = edited(b), base = b.name.replace(/\.pdf$/i, '');
    if (!dirty) { if (await saveFile(base + '.pdf', () => f.data, MIME.pdf)) toast('Salvato: ' + base + '.pdf'); return; }
    const r = await dialog('<h2>Salva il PDF</h2><p>Puoi salvare una copia con dentro evidenziature, disegni, testi e campi compilati, oppure il file com’era in origine.</p><div class="end"><button value="orig">Originale</button><button class="main" value="ann">Con le mie modifiche</button></div>');
    if (!r) return; const mod = r.btn === 'ann', nm = base + (mod ? ' - modificato.pdf' : '.pdf');
    // prima si prepara il file: se è protetto non si crea un file vuoto
    const out = mod ? (await bakePdf(b, f.data)).data : f.data;
    if (await saveFile(nm, () => out, MIME.pdf)) toast('Salvato: ' + nm);
  } catch (e) { toast(e.message === 'cifrato' ? 'Questo PDF è protetto: posso mostrarlo ma non riscriverlo. Le tue modifiche restano nella libreria; puoi salvare l’originale.' : e.message, 8000); }
}

/* ---------- libreria ---------- */
let books = [];
const TINT = ['#6d1526', '#1f4e6b', '#8a4b08', '#4a2f6b', '#2d3a45', '#9c2f4d'];
const saveBook = b => (b.mod = Date.now(), put('books', b).catch(() => toast('Lo spazio del navigatore è pieno: togli qualche libro dalla libreria.')));
async function backup() {
  const mb = books.reduce((a, b) => a + b.size, 0) / 1048576;
  const r = await dialog(`<h2>Copia di sicurezza</h2><p>Salva in un solo file tutti i ${books.length} libri con segnalibri, evidenziature e cartelle (circa ${mb.toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB). Per riaverli qui o su un altro dispositivo, scegli «Carica una copia».</p><div class="end"><button value="load">Carica una copia</button><button class="main" value="save" ${books.length ? '' : 'disabled'}>Salva la copia</button></div>`);
  if (r?.btn === 'load') return $('file').click(); if (!r) return;
  try {
    const d = new Date(), nm = `Libreria lettore ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.zip`;
    const ok = await saveFile(nm, async () => { toast('Preparo la copia…', 120000); const z = new JSZip(), have = []; for (const b of books) { const f = await get('files', b.id); if (!f) continue; z.file('libri/' + b.id, f.data); have.push(b); } z.file('libreria.json', JSON.stringify({ versione: 1, libri: have })); return z.generateAsync({ type: 'blob' }); }, 'application/zip');
    ok ? toast('Copia salvata: ' + nm) : $('toast').hidden = true;
  } catch (e) { toast(e instanceof RangeError ? 'La libreria è troppo grande per una sola copia.' : e.message, 8000); }
}
async function restore(buf) {
  const z = await JSZip.loadAsync(buf); let L; try { L = JSON.parse(await z.file('libreria.json').async('string')).libri; } catch {} if (!Array.isArray(L)) throw new Error('la copia di sicurezza è rovinata');
  let add = 0, upd = 0, same = 0, bad = 0;
  for (const m of L) {
    const f = m && z.file('libri/' + m.id); if (!f || !MIME[m.type] || typeof m.id !== 'string' || typeof m.title !== 'string' || typeof m.name !== 'string') { bad++; continue; }
    const n = { ...m, size: +m.size || 0, marks: Array.isArray(m.marks) ? m.marks : [], cover: /^data:image\//.test(m.cover || '') ? m.cover : '' }, old = books.find(b => b.id === n.id) || books.find(b => b.name === n.name && b.size === n.size);
    if (old && (old.mod || 0) >= (n.mod || 0)) { same++; continue; }
    if (old) { n.id = old.id; await put('books', n); books[books.indexOf(old)] = n; upd++; }
    else { try { await put('files', { id: n.id, data: await f.async('arraybuffer') }); await put('books', n); } catch { await del('files', n.id).catch(() => {}); throw new Error(`spazio finito dopo ${add} libri caricati`); } books.push(n); add++; }
  }
  return `Copia caricata. Aggiunti: ${add}. Aggiornati: ${upd}. Già presenti: ${same}.` + (bad ? ` Non leggibili: ${bad}.` : '');
}
async function removeBook(b) {
  if (!await sure('Cancellare questo libro?', `«${b.title}» sparisce dalla libreria con i suoi segnalibri e le sue evidenziature. Il file originale che hai sul dispositivo non viene toccato.`, 'Cancella')) return;
  try { await del('books', b.id); await del('files', b.id); books = books.filter(y => y !== b); shelf(); toast('Cancellato: ' + b.title, 3000); } catch { toast('Non sono riuscito a cancellare il libro, riprova.'); }
}
function shelf() {
  const q = $('q').value.toLowerCase(), k = pref.sort, s = $('shelf'); s.replaceChildren();
  const dirs = [...new Set(books.map(b => b.dir).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it')); if (pref.dir && !dirs.includes(pref.dir)) setPref('dir', '');
  $('dirs').hidden = !dirs.length; $('dirs').replaceChildren(...['', ...dirs].map(d => { const x = el('button', '', d || 'Tutti'); x.setAttribute('aria-pressed', pref.dir === d); x.onclick = () => { setPref('dir', d); shelf(); }; return x; }));
  const l = books.filter(b => (!pref.dir || b.dir === pref.dir) && b.title.toLowerCase().includes(q)).sort((a, b) => k === 'title' ? a.title.localeCompare(b.title, 'it', { numeric: true }) : (b[k] || 0) - (a[k] || 0) || b.added - a.added);
  for (const b of l) {
    const c = el('div', 'b'), o = el('button', 'open'), cv = el('div', 'cov'), pc = Math.round((b.prog || 0) * 100);
    if (b.cover) { const m = el('img'); m.alt = ''; m.src = b.cover; cv.append(m); } else { cv.style.background = TINT[[...b.title].reduce((a, x) => a + x.charCodeAt(0), 0) % TINT.length]; cv.append(el('b', '', b.title)); }
    cv.append(el('i', '', { img: 'Immagine', docx: 'Word', txt: 'Testo', html: 'Web', md: 'Testo' }[b.type] || b.type.toUpperCase()));
    const br = el('div', 'bar'), fill = el('s'); fill.style.width = pc + '%'; br.append(fill);
    o.append(cv, el('h2', '', b.title), br); o.setAttribute('aria-label', 'Leggi ' + b.title); o.onclick = () => openBook(b.id);
    const r = el('div', 'row'), m = el('button', '', 'Modifica'), x = btn(el('button', 'bin'), 'bin', 'Cancella'); m.setAttribute('aria-label', 'Modifica ' + b.title); x.setAttribute('aria-label', 'Cancella ' + b.title); x.onclick = () => removeBook(b); r.append(m, x);
    m.onclick = async () => {
      const x = await dialog(`<h2>Modifica</h2><label>Titolo<input id="dIn" value="${esc(b.title)}" autocomplete="off"></label><label>Cartella<input id="dDir" list="dDirs" value="${esc(b.dir || '')}" placeholder="Nessuna" autocomplete="off"></label><datalist id="dDirs">${[...new Set(['Lavoro', 'Sport', 'Personale', ...books.map(y => y.dir).filter(Boolean)])].map(y => `<option value="${esc(y)}">`).join('')}</datalist><p>${esc(b.name)}, ${(b.size / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB</p><div class="end"><button value="del" formnovalidate>Cancella</button><button class="main" value="ok">Salva</button></div>`);
      if (x?.btn === 'del') await removeBook(b);
      else if (x?.val.trim()) { b.title = x.val.trim(); b.dir = $('dDir').value.trim(); await saveBook(b); shelf(); }
    };
    c.append(o, el('div', 'st', pc ? pc + '% letto' : 'Da iniziare'), r); s.append(c);
  }
  if (!l.length) { const p = el('p', '', books.length ? 'Nessun titolo corrisponde alla ricerca.' : 'La libreria è vuota. Tocca «Apri un file» per aggiungere il primo libro.'); p.id = 'none'; s.append(p); }
}
async function thumb(blob) {
  const u = URL.createObjectURL(blob); try { const m = new Image(); m.src = u; await m.decode(); const c = el('canvas'), k = Math.min(1, 360 / m.naturalWidth); c.width = m.naturalWidth * k; c.height = Math.min(m.naturalHeight * k, 700); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, m.naturalHeight * k); return c.toDataURL('image/jpeg', .8); } catch { return ''; } finally { URL.revokeObjectURL(u); }
}
async function addFile(f, auto) {
  const buf = await f.arrayBuffer(), type = await kind(f.name, buf);
  if (type === 'copia') return { msg: await restore(buf) };
  const same = books.find(b => b.name === f.name && b.size === buf.byteLength); if (same) return same;
  const b = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: f.name, title: f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '), type, size: buf.byteLength, added: Date.now(), opened: 0, prog: 0, marks: [], dir: pref.dir || '' };
  if (type === 'pdf') {
    try { const { doc, stop } = await loadPdf(buf, false), pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 360 / v0.width }), c = el('canvas'); c.width = 360; c.height = Math.min(vp.height, 700); await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; b.cover = c.toDataURL('image/jpeg', .8); stop(); } catch (e) { if (!e.pw) throw e; }
  } else if (type !== 'txt' && type !== 'md' && type !== 'html' && type !== 'docx') {
    const s = await openText(b, buf); if (s.title) b.title = s.title; const c = await s.cover?.(); if (c) b.cover = await thumb(c); s.close?.();
  }
  try { await put('files', { id: b.id, data: buf }); await put('books', b); } catch { await del('files', b.id).catch(() => {}); throw new Error('non c’è spazio a sufficienza nel navigatore'); }
  books.push(b); if (!auto) navigator.storage?.persist?.().catch(() => {}); return b;
}
async function addFiles(fs) {
  fs = [...fs]; if (!fs.length) return; const bad = [], msg = []; let last;
  for (const [i, f] of fs.entries()) { toast(`Aggiungo ${i + 1} di ${fs.length}: ${f.name}`, 60000); try { last = await addFile(f); if (last.msg) { msg.push(last.msg); last = null; } shelf(); } catch (e) { bad.push(f.name + ': ' + e.message); shelf(); } }
  $('toast').hidden = true; if (bad.length || msg.length) toast([...msg, ...bad].join('\n'), 10000);
  if (fs.length === 1 && last) openBook(last.id);
}

/* ---------- lettura ---------- */
let side = '', opening = 0;
async function openBook(id) {
  const b = books.find(x => x.id === id); if (!b) return; const my = ++opening; closeBook();
  $('lib').hidden = true; $('read').hidden = false; $('title').textContent = b.title; $('view').replaceChildren(); $('busy').textContent = 'Apro il libro…'; $('busy').hidden = false; $('tools').hidden = b.type !== 'pdf'; look();
  try {
    const f = await get('files', id); if (!f) throw new Error('Il file non è più in archivio: aggiungilo di nuovo.');
    const v = b.type === 'pdf' ? await pdfViewer(b, await loadPdf(f.data, true)) : textViewer(b, await openText(b, f.data));
    if (my !== opening) return v.close();
    cur = { b, v }; b.opened = Date.now(); foot(); refreshTools(); const p = b.pos || { i: 0, y: 0 }; await v.go(p.i, p.y); $('busy').hidden = true; saveBook(b); $('view').focus({ preventScroll: true }); if (side) panel();
  } catch (e) { if (my === opening) { library(); toast(e.message, 9000); } }
}
function closeBook() { if (!cur) return; hush(); keep(); cur.v.close(); cur = null; tool(''); $('view').replaceChildren(); $('sel').hidden = true; }
function library() { opening++; closeBook(); $('busy').hidden = true; $('read').hidden = true; $('lib').hidden = false; shelf(); }
const keep = () => { if (!cur) return; cur.b.pos = cur.v.pos(); cur.b.prog = cur.v.prog(); saveBook(cur.b); };
let kt; function moved() { if (!cur) return; const i = cur.v.pos().i; if (document.activeElement !== $('num')) $('num').value = i + 1; $('fPrev').disabled = i <= 0; $('fNext').disabled = i >= cur.v.n - 1; $('pct').textContent = Math.round(cur.v.prog() * 100) + '%'; bookmarkState(); clearTimeout(kt); kt = setTimeout(keep, 500); }
$('view').addEventListener('scroll', () => { moved(); $('sel').hidden = true; }, { passive: true });

function foot() {
  const v = cur.v, f = $('foot'); f.replaceChildren(); const mk = (id, ic, lab, fn, show) => { const x = btn(el('button'), ic, show ? lab : ''); x.id = id; x.setAttribute('aria-label', lab); x.onclick = fn; return x; };
  const n = el('input'); n.id = 'num'; n.inputMode = 'numeric'; n.setAttribute('aria-label', v.unit); n.onchange = () => { const k = parseInt(n.value); if (k) v.go(k - 1, 0); n.blur(); moved(); };
  const pc = el('span'); pc.id = 'pct'; pc.style.cssText = 'min-width:3em;text-align:right';
  f.append(mk('fPrev', 'prev', v.unit + ' precedente', () => v.step(-1)), n, el('span', '', 'di ' + v.n), mk('fNext', 'next', v.unit + ' successiv' + (v.unit === 'Pagina' ? 'a' : 'o'), () => v.step(1)), mk('fMark', 'mark', 'Segnalibro', bookmark, true));
  if (v.pdf) f.append(mk('fOut', 'out', 'Rimpicciolisci', () => v.zoom(v.getZoom() / 1.2)), mk('fIn', 'in', 'Ingrandisci', () => v.zoom(v.getZoom() * 1.2)));
  f.append(pc);
}
/* strumenti sul PDF */
let tnow = ''; const COL = { '#ffd400': 'Giallo', '#7ee081': 'Verde', '#7cc7ff': 'Azzurro', '#ff9ab5': 'Rosso' };
for (const [k, l] of [['hl', 'Evidenzia'], ['pen', 'Disegna'], ['text', 'Scrivi'], ['shape', 'Forme'], ['sig', 'Firma'], ['rub', 'Gomma']]) { const x = btn(el('button'), k, l); x.dataset.tool = k; x.onclick = async () => { if (k === 'sig' && tnow !== k && !pref.sign && !await signDialog()) return; tool(tnow === k ? '' : k); if (tnow === 'sig') toast('Tocca dove vuoi la firma, oppure trascina per decidere la grandezza.'); }; $('tools').append(x);
  if (k === 'shape') { const q = el('select'); q.id = 'shp'; q.setAttribute('aria-label', 'Tipo di forma'); for (const [v, t] of [['arrow', 'Freccia'], ['dash', 'Freccia tratteggiata'], ['line', 'Linea'], ['oval', 'Cerchio'], ['box', 'Riquadro']]) q.append(new Option(t, v)); q.value = pref.shape; q.onchange = () => setPref('shape', q.value); $('tools').append(q); }
  if (k === 'sig') { const q = el('button', '', 'Rifai la firma'); q.id = 'resign'; q.onclick = signDialog; $('tools').append(q); } }
{ const c = el('div'); c.id = 'cols'; for (const k in COL) { const x = el('button', 'sw'); x.style.background = k; x.dataset.c = k; x.setAttribute('aria-label', COL[k]); x.title = COL[k]; x.onclick = () => { setPref('color', k); refreshTools(); }; c.append(x); } $('tools').append(c);
  for (const [k, l, f] of [['undo', 'Annulla', () => { cur.v.undo(); refreshTools(); }], ['rot', 'Ruota pagina', () => cur.v.rotate()], ['pages', 'Gestisci pagine', () => managePages()]]) { const x = btn(el('button'), k, l); x.id = 't-' + k; x.onclick = f; $('tools').append(x); } }
function tool(t) { tnow = t; cur?.v.tool?.(t); refreshTools(); }
function refreshTools() { for (const x of document.querySelectorAll('[data-tool]')) x.setAttribute('aria-pressed', x.dataset.tool === tnow); for (const x of document.querySelectorAll('.sw')) x.setAttribute('aria-pressed', x.dataset.c === pref.color); $('t-undo').disabled = !cur?.v.canUndo?.(); $('shp').hidden = tnow !== 'shape'; $('resign').hidden = tnow !== 'sig'; }

async function signDialog() {
  const S = []; let ln = null;
  const res = await dialog('<h2>La tua firma</h2><p>Firma nel riquadro con il dito o con il mouse. Resta solo su questo dispositivo ed è un segno grafico: non vale come firma digitale.</p><canvas id="sg" width="780" height="320"></canvas><div class="end"><button type="button" data-no>Annulla</button><button type="button" id="sgC">Ricomincia</button><button class="main" value="ok">Usa questa firma</button></div>', () => {
    const c = $('sg'), x = c.getContext('2d'); x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#111';
    const at = e => { const q = c.getBoundingClientRect(); return [(e.clientX - q.left) * c.width / q.width, (e.clientY - q.top) * c.height / q.height]; };
    c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); S.push(ln = [at(e)]); };
    c.onpointermove = e => { if (!ln) return; const q = at(e), z = ln.at(-1); if (Math.hypot(q[0] - z[0], q[1] - z[1]) < 3) return; ln.push(q); x.beginPath(); x.moveTo(...z); x.lineTo(...q); x.stroke(); };
    c.onpointerup = c.onpointercancel = () => ln = null; $('sgC').onclick = () => { S.length = 0; x.clearRect(0, 0, c.width, c.height); };
  });
  if (!res) return false; const all = S.flat(); if (all.length < 5) { toast('La firma è vuota.'); return false; }
  const X = all.map(q => q[0]), Y = all.map(q => q[1]), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(20, Math.max(...X) - x0);
  setPref('sign', { s: S.map(l => l.map(q => [(q[0] - x0) / w, (q[1] - y0) / w])), h: Math.max(.05, (Math.max(...Y) - y0) / w) }); return true;
}

/* ---------- unire, dividere e riordinare le pagine ---------- */
async function managePages() {
  if (!cur) return; const b = cur.b, box = $('pg'), grid = $('pgGrid'), src = []; let list = [], sel = new Set(), closed = false; tool('');
  const add = async (data, name) => {
    const L = await need('PDFLib', 'lib/pdf-lib.js'); let d; try { d = await L.PDFDocument.load(data, { updateMetadata: false }); } catch (e) { throw new Error(name + (/encrypt/i.test(e.message) ? ' è protetto: le sue pagine non si possono copiare.' : ' ha una struttura che non riesco a leggere.')); }
    const v = await loadPdf(data, false); if (closed) return v.stop(); src.push({ d, v, name }); for (let i = 0; i < v.doc.numPages; i++) list.push({ s: src.length - 1, i, r: 0 });
  };
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); shot(e.target.o); } }, { root: grid, rootMargin: '300px' });
  async function shot(o) { try { const g = await src[o.s].v.doc.getPage(o.i + 1), v0 = g.getViewport({ scale: 1 }), vp = g.getViewport({ scale: 220 / Math.max(v0.width, v0.height) }), c = el('canvas'); c.width = vp.width; c.height = vp.height; await g.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; o.cv = c; o.el?.firstChild.replaceChildren(c); turn(o); } catch (e) { console.warn(e); } }
  const turn = o => { if (o.cv) o.cv.style.transform = `rotate(${o.r}deg)`; };
  const draw = () => {
    grid.replaceChildren(...list.map((o, n) => { if (!o.el) { const e = o.el = el('button', 'pp'); e.o = o; e.append(el('span', 'th'), el('span')); e.onclick = () => { sel.has(o) ? sel.delete(o) : sel.add(o); draw(); }; } o.el.lastChild.textContent = n + 1; o.el.setAttribute('aria-pressed', sel.has(o)); o.el.setAttribute('aria-label', 'Pagina ' + (n + 1)); if (!o.cv) io.observe(o.el); return o.el; }));
    $('pgN').textContent = sel.size ? (sel.size === 1 ? '1 pagina scelta' : sel.size + ' pagine scelte') : 'Tocca le pagine per sceglierle'; for (const x of box.querySelectorAll('[data-sel]')) x.disabled = !sel.size; $('pgAll').textContent = sel.size === list.length ? 'Nessuna' : 'Tutte'; $('pgOk').textContent = 'Crea con ' + (sel.size ? 'le scelte' : 'tutte'); $('pgOk').disabled = !list.length;
  };
  const close = () => { closed = true; io.disconnect(); src.forEach(x => x.v.stop()); grid.replaceChildren(); box.hidden = true; };
  const move = to => { const m = list.filter(o => sel.has(o)), rest = list.filter(o => !sel.has(o)); rest.splice(clamp(to, 0, rest.length), 0, ...m); list = rest; draw(); [...sel][0]?.el.scrollIntoView({ block: 'nearest' }); };
  const firstSel = () => list.findIndex(o => sel.has(o));
  $('pgX').onclick = async () => { if (!touched || await sure('Chiudere senza creare il PDF?', 'Lo spostamento delle pagine va perso. Il PDF di partenza resta com’è.', 'Chiudi')) close(); };
  let touched = false; const act = (id, f) => $(id).onclick = async () => { try { if (await f() !== false) touched = true; } catch (e) { toast(e.message, 8000); } };
  act('pgAll', () => { sel = new Set(sel.size === list.length ? [] : list); draw(); return false; });
  act('pgL', () => move(firstSel() - 1)); act('pgR', () => move(firstSel() + 1));
  act('pgTo', async () => { const n = parseInt(await askText('Sposta le pagine', `In quale posizione vanno messe? Da 1 a ${list.length}.`, '', 'Sposta')); if (!n) return false; move(n - 1); });
  act('pgRot', () => { for (const o of sel) { o.r = (o.r + 90) % 360; turn(o); } });
  act('pgDel', () => { list = list.filter(o => !sel.has(o)); sel.clear(); draw(); });
  act('pgAdd', async () => {
    const lib = books.filter(x => x.type === 'pdf'), q = await dialog(`<h2>Aggiungi un altro PDF</h2><label>Dalla libreria<select id="dIn">${lib.map(x => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select></label><div class="end"><button value="dev">Dal dispositivo</button><button class="main" value="ok">Aggiungi</button></div>`);
    if (!q) return false;
    if (q.btn === 'dev') { const f = await new Promise(ok => { const i = el('input'); i.type = 'file'; i.id = 'pgFile'; i.accept = '.pdf,application/pdf'; i.hidden = true; box.querySelector('#pgFile')?.remove(); box.append(i); i.onchange = () => ok(i.files[0]); i.oncancel = () => ok(null); i.click(); }); if (!f) return false; const d = await f.arrayBuffer(); if (await kind(f.name, d) !== 'pdf') throw new Error(f.name + ' non è un PDF.'); await add(d, f.name); }
    else { const x = books.find(y => y.id === q.val), f = await get('files', x.id); await add((await bakeOr(x, f.data)), x.title); }
    draw(); toast('Le pagine sono state aggiunte in fondo.');
  });
  act('pgOk', async () => {
    const use = sel.size ? list.filter(o => sel.has(o)) : list, t = await askText('Crea un nuovo PDF', `Avrà ${use.length === 1 ? '1 pagina' : use.length + ' pagine'} e finirà in libreria. L’originale resta com’è; l’indice dei capitoli non viene copiato.`, b.title + ' - pagine', 'Crea'); if (!t?.trim()) return false;
    toast('Creo il PDF…', 60000); const L = PDFLib, out = await L.PDFDocument.create(), done = new Map();
    for (const k of new Set(use.map(o => o.s))) { const os = use.filter(o => o.s === k); try { src[k].d.getForm().flatten(); } catch {} (await out.copyPages(src[k].d, os.map(o => o.i))).forEach((p, n) => done.set(os[n], p)); }
    for (const o of use) { const p = done.get(o); if (o.r) p.setRotation(L.degrees((p.getRotation().angle + o.r) % 360)); out.addPage(p); }
    let nm = t.trim().replace(/[\\/:*?"<>|]/g, '-'), base = nm, n = 2; while (books.some(x => x.name === nm + '.pdf')) nm = `${base} (${n++})`;
    const nb = await addFile(new File([await out.save()], nm + '.pdf')); if (b.dir) { nb.dir = b.dir; saveBook(nb); } close(); toast('Creato: ' + nm); openBook(nb.id);
  });
  $('pgTitle').textContent = b.title; box.hidden = false; grid.textContent = 'Preparo le pagine…'; for (const x of box.querySelectorAll('[data-sel],#pgOk,#pgAdd,#pgAll')) x.disabled = true;
  try { const f = await get('files', b.id); await add(await bakeOr(b, f.data), b.title); if (!closed) { $('pgAdd').disabled = $('pgAll').disabled = false; draw(); } } catch (e) { close(); toast(e.message, 8000); }
}
const bakeOr = async (b, data) => { try { const o = (await bakePdf(b, data)).data; return o instanceof ArrayBuffer ? o : o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength); } catch (e) { throw new Error(e.message === 'cifrato' ? `«${b.title}» è protetto: le sue pagine non si possono copiare.` : e.message); } };

/* segnalibri */
const markHere = () => { const p = cur.v.pos(); return cur.b.marks.findIndex(m => m.i === p.i && (cur.v.pdf || Math.abs(m.y - p.y) < .02)); };
const bookmarkState = () => { const f = $('fMark'); if (f) { const on = markHere() >= 0; f.setAttribute('aria-pressed', on); f.querySelector('path').style.fill = on ? 'var(--sun)' : 'none'; } };
function bookmark() { const k = markHere(), p = cur.v.pos(); if (k >= 0) cur.b.marks.splice(k, 1); else cur.b.marks.push({ i: p.i, y: p.y, at: Date.now() }); saveBook(cur.b); bookmarkState(); toast(k >= 0 ? 'Segnalibro tolto.' : 'Segnalibro messo: lo trovi in «Segni».', 2500); if (side === 'marks') panel(); }

/* pannello laterale */
let ftok = 0, fq = '';
function panel() {
  const L = $('list'); $('side').hidden = !side; $('bPanel').setAttribute('aria-pressed', !!side); ftok++; if (!side || !cur) return;
  for (const t of $('tabs').children) t.setAttribute('aria-selected', t.dataset.t === side); L.replaceChildren();
  const { b, v } = cur, item = (t, s, fn, d = 0) => { const x = el('button', 'go', t); x.style.paddingLeft = 10 + d * 16 + 'px'; if (s) x.append(el('small', '', s)); x.onclick = () => { if (innerWidth <= 760) { side = ''; panel(); } fn(); }; return x; };
  if (side === 'idx') { for (const o of v.toc) L.append(item(o.t, '', () => v.pdf ? v.toDest(o.dest) : v.go(o.ch, o), o.d)); if (!v.toc.length) L.append(el('p', '', 'Questo file non ha un indice. Usa il numero in basso per saltare a un punto.')); }
  if (side === 'marks') {
    const rows = b.marks.map(m => ({ i: m.i, y: m.y, t: 'Segnalibro', del: () => b.marks.splice(b.marks.indexOf(m), 1) }));
    for (const [i, as] of Object.entries(b.ann || {})) for (const a of as) rows.push({ i: +i, y: 0, t: { hl: a.t ? `«${a.t}»` : 'Evidenziatura', pen: 'Disegno', shape: 'Forma', sig: 'Firma', text: a.t }[a.k] });
    rows.sort((x, y) => x.i - y.i); for (const r of rows) { const d = el('div', 'mk'); d.append(item(r.t, v.unit + ' ' + (r.i + 1), () => v.go(r.i, r.y))); if (r.del) { const x = el('button', 'x', 'Togli'); x.onclick = () => { r.del(); saveBook(b); bookmarkState(); panel(); }; d.append(x); } L.append(d); }
    if (!rows.length) L.append(el('p', '', 'Qui trovi i segnalibri' + (v.pdf ? ', le evidenziature e gli appunti' : '') + '.'));
  }
  if (side === 'find') {
    const f = el('form'); f.id = 'find'; const q = el('input'); q.id = 'fq'; q.type = 'search'; q.value = fq; q.placeholder = 'Parola o frase'; q.setAttribute('aria-label', 'Cerca nel libro'); const go = el('button', 'main', 'Cerca'); f.append(q, go); const st = el('p'), out = el('div'); L.append(f, st, out); q.focus();
    f.onsubmit = async e => {
      e.preventDefault(); fq = q.value.trim(); if (!fq) return; const my = ++ftok; out.replaceChildren(); let n = 0, chars = 0; const re = new RegExp(fq.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi');
      for (let i = 0; i < v.n && n < 300; i++) {
        const t = await v.text(i); if (my !== ftok || !cur) return; chars += t.trim().length; if (i % 10 === 0) { st.textContent = `Cerco… ${i + 1} di ${v.n}`; await wait(0); if (my !== ftok) return; }
        for (const m of t.matchAll(re)) { if (++n > 300) break; const x = item('', v.unit + ' ' + (i + 1), async () => { const r = await v.root(i), rg = r && rangeAt(readText(r), m.index, m.index + m[0].length); if (rg) { glow(rg); showRange(rg); } }); x.prepend(t.slice(Math.max(0, m.index - 40), m.index), el('mark', '', m[0]), t.slice(m.index + m[0].length, m.index + m[0].length + 60)); out.append(x); }
      }
      st.textContent = !chars ? 'Questo file è fatto di sole immagini: non c’è testo in cui cercare.' : n > 300 ? 'Mostro i primi 300 risultati.' : n === 1 ? 'Trovato 1 risultato.' : n ? `Trovati ${n} risultati.` : 'Nessun risultato.';
    };
  }
}

/* aspetto */
const FF = { libro: 'var(--book)', semplice: 'var(--ui)' };
function look() { const v = $('view'); v.dataset.look = pref.look; v.style.setProperty('--fs', pref.fs + 'px'); v.style.setProperty('--lh', pref.lh); v.style.setProperty('--ff', FF[pref.ff]); }
const lookDialog = () => dialog(`<h2>Aspetto</h2><label>Pagina<select id="aL"><option value="giorno">Giorno</option><option value="sera">Sera</option><option value="notte">Notte</option></select></label>${cur.v.pdf ? '' : '<label>Grandezza del testo<input id="aF" type="range" min="14" max="34"></label><label>Spazio tra le righe<input id="aH" type="range" min="1.2" max="2.2" step=".05"></label><label>Carattere<select id="aC"><option value="libro">Da libro</option><option value="semplice">Semplice</option></select></label>'}<div class="end"><button class="main" value="ok">Fatto</button></div>`, () => { for (const [i, k] of [['aL', 'look'], ['aF', 'fs'], ['aH', 'lh'], ['aC', 'ff']]) { const x = $(i); if (x) { x.value = pref[k]; x.oninput = () => { const y = cur.v.pos(); setPref(k, x.value); look(); if (!cur.v.pdf) cur.v.go(y.i, y.y); }; } } });

/* ---------- lettura ad alta voce ---------- */
const syn = window.speechSynthesis; let say = null; // {tok,i,list,k,on}
const pieces = t => {
  const out = []; let from = 0;
  for (const m of t.matchAll(/[.!?…]+["”»')\]]*(?=\s|$)|\n/g)) { out.push({ s: from, e: m.index + m[0].length }); from = m.index + m[0].length; }
  if (from < t.length) out.push({ s: from, e: t.length });
  const r = []; for (let { s, e } of out) { while (e - s > 240) { let c = t.lastIndexOf(', ', s + 240); if (c < s + 80) c = t.lastIndexOf(' ', s + 240); if (c <= s) c = s + 240; r.push({ s, e: c + 1 }); s = c + 1; } r.push({ s, e }); } return r.filter(x => /[\p{L}\p{N}]/u.test(t.slice(x.s, x.e))); };
function voices() {
  const s = $('vName'), l = syn?.getVoices() || [], lang = (cur?.v.lang || 'it').slice(0, 2).toLowerCase(), old = pref.voice; s.replaceChildren();
  l.sort((a, b) => (b.lang.toLowerCase().startsWith(lang) - a.lang.toLowerCase().startsWith(lang)) || (b.lang.startsWith('it') - a.lang.startsWith('it')) || ((b.localService !== false) - (a.localService !== false)) || a.lang.localeCompare(b.lang)).forEach(v => { const o = el('option', '', `${v.name} (${v.lang})${v.localService === false ? ', solo con internet' : ''}`); o.value = v.voiceURI; s.append(o); });
  const ok = l.find(v => v.voiceURI === old); if (ok && ok.lang.toLowerCase().startsWith(lang) && (navigator.onLine || ok.localService !== false)) s.value = old; else if (l[0]) s.value = l[0].voiceURI; s.hidden = !l.length;
}
async function startVoice(from) {
  if (!syn || !window.SpeechSynthesisUtterance) return toast('Questo navigatore non ha la lettura ad alta voce.');
  hush(); const v = cur.v, p = v.pos(); say = { tok: {}, i: from?.i ?? p.i, k: 0, on: true, t0: Date.now() }; voices(); $('voice').hidden = false; $('bVoice').setAttribute('aria-pressed', true);
  try { const w = new SpeechSynthesisUtterance(' '); w.volume = 0; syn.speak(w); } catch {} // sblocca la voce su iPhone
  await unit(from?.at ?? null);
}
async function unit(at) {
  const s = say; if (!s) return; const v = cur.v; let any = false;
  for (; s.i < v.n; s.i++) {
    const t = await v.text(s.i); if (say !== s) return; s.t = t; s.list = pieces(t);
    if (s.list.length) { any = true; break; } at = 0;
  }
  if (!any) { const ends = s.said; hush(); return toast(ends ? 'Il libro è finito.' : 'Qui non c’è testo da leggere: probabilmente è una scansione fatta di immagini.', 6000); }
  const root = await v.root(s.i); if (say !== s) return; s.map = readText(root);
  if (at === null) { const top = $('view').getBoundingClientRect().top; s.k = Math.max(0, s.list.findIndex(x => { const r = rangeAt(s.map, x.s, x.e); return r && r.getBoundingClientRect().bottom > top + 10; })); }
  else s.k = Math.max(0, s.list.findIndex(x => x.e > at));
  speak();
}
async function speak() {
  const s = say; if (!s) return; const my = s.tok = {}; syn.cancel(); clearTimeout(s.w);
  if (s.k >= s.list.length) { s.i++; return unit(0); }
  const x = s.list[s.k]; const root = await cur.v.root(s.i); if (say !== s || s.tok !== my) return; s.map = readText(root); const r = rangeAt(s.map, x.s, x.e); if (r) { glow(r); showRange(r); }
  $('vPlay').textContent = s.on ? 'Pausa' : 'Riprendi'; if (!s.on) return;
  const u = s.u = new SpeechSynthesisUtterance(s.t.slice(x.s, x.e).replace(/(\p{L})-\s+(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ')), vo = syn.getVoices().find(q => q.voiceURI === $('vName').value);
  if (vo) { u.voice = vo; u.lang = vo.lang; } else u.lang = cur.v.lang || 'it-IT'; u.rate = +pref.rate;
  u.onstart = () => clearTimeout(s.w);
  u.onend = () => { if (say === s && s.tok === my) { s.said = true; const lim = +$('vOff').value; if (lim && Date.now() - s.t0 > lim * 60000) { keep(); hush(); return toast('Tempo scaduto: la lettura si è fermata qui.', 8000); } s.k++; speak(); } };
  u.onerror = e => { if (say === s && s.tok === my && !/cancel|interrupt/.test(e.error)) { hush(); toast('La voce non è partita. Controlla che sul dispositivo sia installata una voce italiana.', 8000); } };
  s.w = setTimeout(() => { if (say === s && s.tok === my) { hush(); toast('La voce non risponde. Controlla che sul dispositivo sia installata una voce italiana.', 8000); } }, 8000);
  await wait(30); if (say === s && s.tok === my) syn.speak(u);
}
function hush() { if (say) clearTimeout(say.w); say = null; syn?.cancel(); glow(null); $('voice').hidden = true; $('bVoice').setAttribute('aria-pressed', false); }
if (syn) syn.onvoiceschanged = () => { if (say) voices(); };
$('vPlay').onclick = () => { if (!say) return; say.on = !say.on; speak(); };
$('vNext').onclick = () => { if (say?.list) { say.k++; speak(); } };
$('vPrev').onclick = () => { if (say?.list) { say.k = Math.max(0, say.k - 1); speak(); } };
$('vStop').onclick = hush; $('vOff').onchange = () => { if (say) say.t0 = Date.now(); }; $('vRate').value = pref.rate; $('vRate').onchange = e => { setPref('rate', e.target.value); if (say?.list) speak(); }; $('vName').onchange = e => { setPref('voice', e.target.value); if (say?.list) speak(); };

/* testo selezionato */
let st; document.addEventListener('selectionchange', () => { clearTimeout(st); st = setTimeout(() => {
  const s = getSelection(), S = $('sel'); if (!cur || !s.rangeCount || s.isCollapsed || !String(s).trim() || !$('view').contains(s.anchorNode)) return void (S.hidden = true);
  const r = s.getRangeAt(0).getBoundingClientRect(); S.hidden = false; $('sHl').hidden = !cur.v.pdf; S.style.left = clamp(r.left, 8, Math.max(8, innerWidth - S.offsetWidth - 8)) + 'px'; S.style.top = clamp(r.bottom + 10, 60, innerHeight - 110) + 'px'; }, 250); });
$('sel').onpointerdown = e => e.preventDefault();
$('sHl').onclick = () => { if (cur.v.select(getSelection().getRangeAt(0))) getSelection().removeAllRanges(); };
$('sCopy').onclick = () => navigator.clipboard.writeText(String(getSelection())).then(() => toast('Copiato.', 2000), () => toast('Copia non riuscita.'));
$('sSay').onclick = async () => { const r = getSelection().getRangeAt(0), host = r.startContainer.parentElement, pg = host.closest('.page'), i = pg ? +pg.dataset.i : cur.v.pos().i, m = readText(await cur.v.root(i)), e = m.map.find(x => x.n === r.startContainer); getSelection().removeAllRanges(); startVoice({ i, at: e ? e.s + r.startOffset : 0 }); };

/* comandi */
btn($('back'), 'back', 'Libreria'); btn($('bPanel'), 'panel', 'Indice'); btn($('bVoice'), 'voice', 'Ascolta'); btn($('bLook'), 'look', 'Aspetto'); btn($('bSave'), 'save', 'Salva');
$('back').onclick = library; $('bSave').onclick = save; $('bLook').onclick = () => cur && lookDialog(); $('bVoice').onclick = () => say ? hush() : cur && startVoice(); $('bPanel').onclick = () => { side = side ? '' : 'idx'; panel(); };
for (const t of $('tabs').children) t.onclick = () => { side = t.dataset.t; panel(); };
$('pick').onclick = () => $('file').click(); $('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
$('bak').onclick = backup; $('q').oninput = shelf; $('sort').value = pref.sort; $('sort').onchange = e => { setPref('sort', e.target.value); shelf(); };
let dn = 0; const hasF = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragenter', e => { if (hasF(e)) { dn++; $('drop').hidden = false; } }); addEventListener('dragleave', e => { if (hasF(e) && --dn <= 0) { dn = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); dn = 0; $('drop').hidden = true; if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
addEventListener('keydown', e => {
  if (!cur || $('dlg').open || !$('pg').hidden) return; const m = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (m && k === 'f') { e.preventDefault(); side = 'find'; panel(); } else if (m && k === 's') { e.preventDefault(); save(); }
  else if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  else if (m && k === 'z' && cur.v.undo) { e.preventDefault(); cur.v.undo(); refreshTools(); } else if (e.key === 'ArrowRight') cur.v.step(1); else if (e.key === 'ArrowLeft') cur.v.step(-1); else if (e.key === 'Escape') tool('');
});
addEventListener('pagehide', () => { keep(); syn?.cancel(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

const GUIDE = `# Guida rapida

Questo libretto è già in libreria per farti provare il lettore. Quando non ti serve più, tocca «Cancella» sotto la copertina.

## Aggiungere libri e documenti

Tocca **Apri un file** e scegli uno o più file, oppure trascinali sulla pagina. Vanno bene i PDF, i libri EPUB, i documenti Word .docx, i testi, le pagine web salvate, i fumetti CBZ e le immagini.

Se trovi un PDF su internet, prima scaricalo e poi aprilo da qui. I libri comprati con la protezione del venditore e quelli per Kindle non si aprono.

## Aprire un file da fuori

Vale per il lettore installato. Con l'applicazione Android tocca il file, poi **Apri con** e scegli Il mio lettore. Con la versione installata da Chrome tocca **Condividi** e scegli Lettore. Sul computer, con Chrome o Edge, usa **Apri con**.

## Leggere

Il lettore ricorda dove sei arrivato. In basso cambi pagina e metti un segnalibro. In alto trovi l'indice, la ricerca, l'aspetto giorno, sera e notte e il salvataggio.

## Farsi leggere il testo

Tocca **Ascolta** e la voce comincia dal punto che vedi, con la frase colorata. Puoi anche selezionare una parola e scegliere «Ascolta da qui». Le voci sono quelle installate sul tuo dispositivo.

## Scrivere sui PDF

Con un PDF aperto puoi evidenziare, disegnare, scrivere, mettere frecce e cerchi, firmare e cancellare con la gomma. Se il PDF è un modulo, tocca i campi e compilali. Con lo strumento acceso il dito disegna; toccalo di nuovo per tornare a scorrere. Alla fine tocca **Salva** e scegli «Con le mie modifiche».

## Unire e dividere i PDF

Apri un PDF e tocca **Gestisci pagine**. Puoi spostare, ruotare o togliere pagine e aggiungere quelle di un altro PDF. Nasce sempre un PDF nuovo: l'originale resta com'è.

## Cartelle

Tocca **Modifica** sotto un libro e scrivi il nome della cartella.

## Dove stanno i libri

I file restano dentro il navigatore di questo dispositivo e non passano da un dispositivo all'altro. Se cancelli i dati del navigatore spariscono, quindi conserva sempre gli originali e fai ogni tanto una **Copia di sicurezza** dalla libreria.
`;
(async () => {
  try { books = await all('books'); } catch {}
  let seen; try { seen = localStorage.lettoreGuida; } catch {}
  if (!books.length && !seen) { try { await addFile(new File([GUIDE], 'Guida rapida.md'), true); localStorage.lettoreGuida = 1; } catch {} }
  shelf(); if (!await db()) toast('Il navigatore non permette di conservare i file: la libreria si svuoterà alla chiusura.', 9000);
  // file arrivati da «Condividi» (telefono) o da «Apri con» (computer), solo nella versione installata
  try {
    if (/^http/.test(location.protocol) && await caches.has('ricevuti')) {
      const c = await caches.open('ricevuti'), fs = [];
      for (const k of await c.keys()) { const a = await c.match(k); fs.push(new File([await a.blob()], decodeURIComponent(a.headers.get('x-nome')))); }
      await caches.delete('ricevuti'); if (fs.length) await addFiles(fs);
    }
  } catch (e) { console.warn(e); toast('Non sono riuscito ad aprire il file ricevuto: aprilo da «Apri un file».', 8000); }
  window.launchQueue?.setConsumer(async l => { if (l.files?.length) try { await addFiles(await Promise.all(l.files.map(h => h.getFile()))); } catch { toast('Non sono riuscito ad aprire il file: aprilo da «Apri un file».', 8000); } });
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ id: cur?.b.id })); if (hot?.ready) hot.ready(d => d?.id && openBook(d.id)); else if (hot?.data?.id) openBook(hot.data.id);
})();
}
