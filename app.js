/* US-GRID: interaktive USA-Karte. Kein Framework, keine externen Dienste. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const S = window.STAATEN, C = window.STAEDTE, P = window.PARKS, R = window.INTERSTATES, U = window.UMRISSE;
const nf = new Intl.NumberFormat('de-DE');
const nf1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const F = { tinte:'#2b2d3a', rot:'#c4503f', blau:'#44648c', wasser:'#f5efe2', hell:'#ebe2cf' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const zahl = n => n >= 1e6 ? nf1.format(n / 1e6) + ' Mio.' : nf.format(n >= 1e3 ? Math.round(n / 100) * 100 : n);
const sById = new Map(S.map(s => [s.id, s])), rById = new Map(R.map(r => [r.id, r]));
const einzig = s => s.nr > 0;                       // echter Bundesstaat (nicht D.C. oder Außengebiet)
C.forEach((c, i) => { c.i = i; c.key = c.staat + ':' + c.name; });
P.forEach((p, i) => { p.i = i; });

/* ---------- Speicher ---------- */
const lade = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const sichere = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } };
const besucht = Object.assign({ staat:{}, stadt:{}, park:{}, route:{} }, lade('usgrid.besucht', {}));
const ebenen = Object.assign({ interstates:true, parks:true, staedte:true, schilder:true }, lade('usgrid.ebenen', {}));
const keyOf = (art, o) => art === 'stadt' ? o.key : art === 'park' ? o.code : o.id;
const war = (art, o) => !!besucht[art][keyOf(art, o)];

/* ---------- Projektion: flächentreue Kegelprojektion je Region ---------- */
const RAD = Math.PI / 180;
function kegel(lon0, a, b) {
  const s0 = Math.sin(a * RAD), n = (s0 + Math.sin(b * RAD)) / 2, c = 1 + s0 * (2 * n - s0), r0 = Math.sqrt(c) / n;
  return (lat, lon) => {
    let l = lon - lon0; if (l > 180) l -= 360; if (l < -180) l += 360;
    const r = Math.sqrt(c - 2 * n * Math.sin(lat * RAD)) / n, t = l * RAD * n;
    return [r * Math.sin(t), r * Math.cos(t) - r0];
  };
}
const REG = {
  haupt: { p: kegel(-96, 29.5, 45.5) },
  AK: { p: kegel(-154, 55, 65), name:'Alaska' },
  HI: { p: kegel(-157, 8, 18), name:'Hawaii' },
  PR: { p: kegel(-66, 17.5, 18.6), name:'Puerto Rico und Jungferninseln' },
  AS: { p: kegel(-170.2, -14.6, -14), name:'Amerikanisch-Samoa' }
};
const regVon = id => id === 'AK' || id === 'HI' || id === 'AS' ? id : id === 'PR' || id === 'VI' ? 'PR' : 'haupt';

function dekodiere(s, f = 1e4) {                              // kodierte Linie -> [lat, lon]
  const o = []; let i = 0, a = 0, b = 0;
  const z = () => { let r = 0, h = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << h; h += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { a += z(); b += z(); o.push([a / f, b / f]); }
  return o;
}
const boegen = U.a.map(a => { let x = 0, y = 0; return a.map(d => { x += d[0]; y += d[1]; return [y * U.s[1] + U.t[1], x * U.s[0] + U.t[0]]; }); });
const flaechen = U.g.map(g => ({
  id: g.id, reg: regVon(g.id),
  ringe: g.p.flatMap(poly => poly.map(r => { const o = []; for (const k of r) { const b = k < 0 ? boegen[~k].slice().reverse() : boegen[k]; o.push(...(o.length ? b.slice(1) : b)); } return o; }))
    // winzige, weit entfernte Inseln würden die kleinen Kartenfenster sprengen
    .filter(r => g.id === 'AS' ? r[0][0] < -13.9 && r[0][1] < -168.5 : g.id === 'HI' ? r[0][1] > -161 : g.id === 'PR' ? r[0][1] > -67.4 : true)
}));
const linien = R.map(r => ({ r, reg: regVon(r.staaten[0]), teile: r.geo.map(s => dekodiere(s)) }));

/* ---------- Weltlayout: Hochformat stapelt Alaska & Co. unter die Karte ---------- */
let W = null, hoch = null;
const LABELPOS = { FL:[28.1,-81.7], LA:[31,-92.6], MI:[43.5,-84.8], ID:[43.6,-114.6], CA:[36.9,-119.9], MD:[39.42,-76.8], OK:[35.4,-97.3], TX:[31.4,-99.2], NY:[42.9,-75.4], WV:[38.7,-80.8], VA:[37.5,-78.6], MA:[42.35,-72], NJ:[40.1,-74.6], DE:[38.9,-75.45], CT:[41.6,-72.7], NH:[43.7,-71.6], VT:[44.1,-72.7], AK:[65,-153], HI:[19.55,-155.5], MN:[46.2,-94.6], WA:[47.4,-120.2], KY:[37.4,-85.3], NE:[41.5,-99.8], TN:[35.8,-86.4], RI:[41.6,-71.55], DC:[38.9,-77.03], PR:[18.22,-66.4], VI:[18.05,-64.8], AS:[-14.33,-170.4], WI:[44.6,-89.9], NC:[35.5,-79.2], IL:[40,-89.2], MS:[32.7,-89.7], SC:[33.9,-80.9] };

const duenn = (L, tol) => {                          // Punkte weglassen, die man in der Übersicht nicht sieht
  const o = [L[0]]; for (let i = 1; i < L.length - 1; i++) { const a = o[o.length - 1]; if (Math.hypot(L[i][0] - a[0], L[i][1] - a[1]) > tol) o.push(L[i]); } o.push(L[L.length - 1]); return o;
};
const gebiete = P.map(p => { const g = window.PARKGEBIETE[p.code]; return { p, reg: regVon(p.staaten[0]), m: g ? g.m : [p.lat, p.lon], ringe: g ? g.r.map(s => dekodiere(s, 1e5)) : [] }; });
const bb = L => L.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]);

function baueWelt() {
  const h = innerHeight > innerWidth * 1.05;
  if (h === hoch) return false;
  hoch = h;
  const box = k => bb(flaechen.filter(f => f.reg === k).flatMap(f => f.ringe.flat().map(q => REG[k].p(q[0], q[1]))));
  const rahmen = h
    ? { AK: [0, 700, 600, 480], HI: [630, 700, 370, 250], PR: [630, 980, 370, 90], AS: [630, 1100, 370, 80] }
    : { AK: [-420, 0, 370, 280], HI: [-420, 310, 370, 160], PR: [-420, 500, 370, 62], AS: [-420, 592, 370, 50] };
  for (const k in REG) {
    const g = REG[k], b = g.box || (g.box = box(k));
    if (k === 'haupt') { g.k = 1000 / (b[2] - b[0]); g.x = -b[0] * g.k; g.y = -b[1] * g.k; }
    else { const [x, y, w, H] = rahmen[k], pad = 12; g.rahmen = rahmen[k]; g.k = Math.min((w - 2 * pad) / (b[2] - b[0]), (H - 2 * pad) / (b[3] - b[1])); g.x = x + w / 2 - (b[0] + b[2]) / 2 * g.k; g.y = y + H / 2 - (b[1] + b[3]) / 2 * g.k; }
  }
  const pro = (reg, lat, lon) => { const g = REG[reg], q = g.p(lat, lon); return [q[0] * g.k + g.x, q[1] * g.k + g.y]; };
  const zug = (p, L) => { L.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); };
  const form = (reg, geo) => {
    const ringe = geo.map(r => r.map(q => pro(reg, q[0], q[1]))), pfad = new Path2D(), grob = new Path2D();
    ringe.forEach(r => { zug(pfad, r); pfad.closePath(); const d = duenn(r, 1.6); if (d.length > 3) { zug(grob, d); grob.closePath(); } });
    return { ringe, pfad, grob, box: bb(ringe.flat()) };
  };
  W = { pro, staat: new Map(), route: new Map(), park: new Map() };
  for (const f of flaechen) {
    const o = form(f.reg, f.ringe);
    o.gr = o.ringe.reduce((a, r) => { const b = bb(r), A = (b[2] - b[0]) * (b[3] - b[1]); return A > a.A ? { A, b } : a; }, { A: -1 }).b;
    o.lp = LABELPOS[f.id] ? pro(f.reg, ...LABELPOS[f.id]) : [(o.gr[0] + o.gr[2]) / 2, (o.gr[1] + o.gr[3]) / 2];
    W.staat.set(f.id, o);
  }
  for (const g of gebiete) {
    g.p.xy = pro(g.reg, g.m[0], g.m[1]);
    const o = g.ringe.length ? form(g.reg, g.ringe) : { ringe: [], pfad: new Path2D(), grob: new Path2D(), box: [...g.p.xy, ...g.p.xy] };
    o.p = g.p; o.mass = Math.max(o.box[2] - o.box[0], o.box[3] - o.box[1]);
    o.gr = o.ringe.length ? bb(o.ringe[0]) : o.box; W.park.set(g.p.code, o);
  }
  W.netzStr = new Path2D();
  for (const l of linien) {
    const teile = l.teile.map(t => t.map(q => pro(l.reg, q[0], q[1]))), pfad = new Path2D();
    teile.forEach(t => { zug(pfad, t); zug(W.netzStr, duenn(t, 1.6)); });
    const laenge = t => t.reduce((s, q, i) => i ? s + Math.hypot(q[0] - t[i - 1][0], q[1] - t[i - 1][1]) : 0, 0);
    W.route.set(l.r.id, { r: l.r, teile, pfad, box: bb(teile.flat()), stuecke: teile.map(t => { const cum = [0]; for (let i = 1; i < t.length; i++) cum.push(cum[i - 1] + Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1])); return { t, cum, len: laenge(t) }; }).sort((a, b) => b.len - a.len) });
  }
  C.forEach(c => { c.xy = pro(regVon(c.staat), c.lat, c.lon); });
  W.box = h ? [0, 0, 1004, 1184] : [-420, 0, 1004, 646];
  layoutKey = '';
  return true;
}
const aufStueck = (w, t) => { const z = t * w.len; let i = 1; while (i < w.cum.length - 1 && w.cum[i] < z) i++; const a = w.t[i - 1], b = w.t[i], d = w.cum[i] - w.cum[i - 1] || 1, f = (z - w.cum[i - 1]) / d; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };

/* ---------- Ansicht ---------- */
const cv = $('#karte'), cx = cv.getContext('2d'), sv = $('#signal'), sx = sv.getContext('2d'), ZMAX = 400;
let dpr = 1, B = 0, H = 0, V = { k: 1, x: 0, y: 0 }, fit = 1, flug = null, schmutz = true, layoutKey = '', etiketten = [];
let auswahl = null;                                  // { art, o }
let ort = null;                                      // eigener Standort { xy }
const breit = () => B >= 700;

function raender() {                                 // freier Bereich zwischen Bedienelementen und Fenster
  const f = $('#fenster'), d = $('#dock'), o = { l: 12, r: 14, o: $('#kopf').offsetTop + $('#kopf').offsetHeight + 8, u: H - d.offsetTop + 12 };
  if (!f.hidden && !f.classList.contains('gross')) { if (breit()) o.r = B - f.offsetLeft + 16; else o.u = H - f.offsetTop + 14; }
  if (breit()) o.l = 74;
  return o;
}
function ziel(box, maxK, luft = 0.06) {
  const r = raender(), w = Math.max(60, B - r.l - r.r), h = Math.max(60, H - r.o - r.u);
  const bw = Math.max(box[2] - box[0], 0.001), bh = Math.max(box[3] - box[1], 0.001);
  const k = Math.min(maxK, w / bw / (1 + luft * 2), h / bh / (1 + luft * 2));
  return { k, x: r.l + w / 2 - (box[0] + box[2]) / 2 * k, y: r.o + h / 2 - (box[1] + box[3]) / 2 * k };
}
const stufe = k => Math.max(fit * .8, Math.min(fit * ZMAX, k));
const grenzen = () => { V.k = stufe(V.k); const b = W.box, mx = B / 2, my = H / 2; V.x = Math.min(mx - b[0] * V.k, Math.max(mx - b[2] * V.k, V.x)); V.y = Math.min(my - b[1] * V.k, Math.max(H * .15 - b[3] * V.k, V.y)); };
function fliege(z, dauer = 600) {
  schwung = null;
  if (ruhig.matches || !dauer) { V = z; grenzen(); flug = null; schmutz = true; return; }
  flug = { a: { ...V }, z, t0: performance.now(), dauer }; schmutz = true;
}
const alles = d => fliege(ziel(W.box, 1e9, 0.01), d);
function zoome(f, px = B / 2, py = H / 2) { flug = null; const k0 = V.k; V.k = stufe(V.k * f); const q = V.k / k0; V.x = px - (px - V.x) * q; V.y = py - (py - V.y) * q; grenzen(); schmutz = true; }

function groesse() {
  const b = cv.getBoundingClientRect(), alt = B;
  B = b.width; H = b.height; dpr = Math.min(3, devicePixelRatio || 1);
  for (const c of [cv, sv]) { c.width = Math.round(B * dpr); c.height = Math.round(H * dpr); }
  symbole.clear();
  const neu = baueWelt(), g = ziel(W.box, 1e9, 0.01);
  fit = Math.max(.05, Math.min((B - 26) / (W.box[2] - W.box[0]), (H - 150) / (W.box[3] - W.box[1])));
  if (neu || !alt) { V = g; if (auswahl) zeigeAufKarte(auswahl, 0); } else grenzen();
  schmutz = true;
}

/* ---------- Symbole (vorgerendert) ---------- */
const symbole = new Map();
function symbol(key, w, h, malen) {
  let s = symbole.get(key);
  if (!s) { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineJoin = 'miter'; malen(x, w, h); s = { c, w, h }; symbole.set(key, s); }
  return s;
}
const kurz = r => r.schild.replace('-', '');
function schildForm(x, w, h) { x.beginPath(); x.moveTo(w * .14, h * .03); x.quadraticCurveTo(w * .32, h * .13, w * .5, h * .03); x.quadraticCurveTo(w * .68, h * .13, w * .86, h * .03); x.bezierCurveTo(w * 1.1, h * .42, w * .95, h * .78, w * .5, h * .98); x.bezierCurveTo(w * .05, h * .78, w * -.1, h * .42, w * .14, h * .03); x.closePath(); }
function schildSym(r, an) {
  const t = kurz(r), w = t.length > 2 ? 30 : 25, h = 24;
  return symbol('S' + t + an, w + 6, h + 6, x => {
    x.translate(3, 3); schildForm(x, w, h); x.fillStyle = F.blau; x.fill();
    x.save(); x.clip(); x.fillStyle = F.rot; x.fillRect(0, 0, w, h * .28); x.restore();
    x.strokeStyle = F.tinte; x.lineWidth = an ? 4 : 2.4; schildForm(x, w, h); x.stroke();
    x.fillStyle = '#fff'; x.font = '900 ' + (t.length > 2 ? 11 : 13) + 'px Overpass'; x.textAlign = 'center'; x.fillText(t, w / 2, h * .75);
  });
}
const sterne = (x, cx0, cy0, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; x.lineTo(cx0 + q * Math.cos(a), cy0 + q * Math.sin(a)); } x.closePath(); };
const parkSym = (da, g) => symbol('P' + da + g, g + 6, g + 6, x => { if (g < 5) { x.fillStyle = da ? F.rot : F.blau; x.fillRect(3, 3, g, g); return; } x.fillStyle = F.tinte; x.fillRect(1, 1, g + 4, g + 4); x.fillStyle = da ? F.rot : F.blau; x.fillRect(3, 3, g, g); });
const stadtSym = (cap, da) => symbol('C' + cap + da, 20, 20, x => {
  if (cap) sterne(x, 10, 10.4, 8); else { x.beginPath(); x.arc(10, 10, 4, 0, 7); }
  x.strokeStyle = '#fff'; x.lineWidth = 3.4; x.stroke(); x.fillStyle = da ? F.rot : F.tinte; x.fill();
});

/* ---------- Beschriftung mit Kollisionsprüfung ---------- */
const MAJOR = new Set([5, 10, 15, 25, 35, 40, 75, 80, 90, 95]);     // Schilder in der Gesamtansicht
const UEBERSICHT = ['New York City', 'Los Angeles', 'Chicago', 'Seattle', 'Miami', 'Denver', 'Houston', 'San Francisco', 'Atlanta', 'Honolulu', 'Anchorage'];
const STADTRANG = C.slice().sort((a, b) => b.einwohner - a.einwohner);
const klein = z => z < 1.9 ? 8 : 4.5;                 // Parks unter dieser Größe (px) erscheinen als Quadrat
function layout() {
  const z = V.k / fit, sel = auswahl ? auswahl.art + keyOf(auswahl.art, auswahl.o) : '';
  const key = [Math.round(Math.log2(V.k) * 5), sel, JSON.stringify(ebenen), JSON.stringify(besucht), hoch, B, sel && flug ? 1 : 0].join('|');
  if (key === layoutKey) return; layoutKey = key;
  etiketten = []; const k = V.k, gitter = new Map(), G = 64;
  const zellen = (x, y, w, h, f) => { for (let i = Math.floor(x / G); i <= Math.floor((x + w) / G); i++) for (let j = Math.floor(y / G); j <= Math.floor((y + h) / G); j++) f(i + ',' + j); };
  const blockiere = (x, y, w, h) => zellen(x, y, w, h, q => { gitter.has(q) || gitter.set(q, []); gitter.get(q).push([x, y, x + w, y + h]); });
  const frei = (x, y, w, h, nur) => { let ok = true; zellen(x, y, w, h, q => { if (ok) for (const b of gitter.get(q) || []) if (x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]) { ok = false; break; } }); if (ok && !nur) blockiere(x, y, w, h); return ok; };
  const rand = (lx, w) => z > 1.35 || (lx > W.box[0] * k - 9 && lx + w < W.box[2] * k + 9);
  const breite = (t, font) => { cx.font = font; return cx.measureText(t).width; };
  const sel_s = auswahl && auswahl.art === 'staat' ? auswahl.o.id : null, sel_r = auswahl && auswahl.art === 'route' ? auswahl.o : null, sel_p = auswahl && auswahl.art === 'park' ? auswahl.o : null;
  const unten = [], oben = [];

  // Städte: die der Auswahl zuerst, als Schild mit Rahmen
  const cs = ebenen.staedte ? STADTRANG.filter(c => auswahl && auswahl.o === c || (sel_s ? c.staat === sel_s || (z > 3 && c.einwohner > 3e5) : z > 2.1 && (c.einwohner > 2e5 || c.hauptstadt) || z > 3.2 && c.einwohner > 6e4 || z > 5 || UEBERSICHT.includes(c.name) || (sel_r && sel_r.staedte.includes(c.i)))) : [];
  const wichtig = c => (auswahl && auswahl.o === c ? 4 : 0) + (c.staat === sel_s ? 2 : 0) + (sel_r && sel_r.staedte.includes(c.i) ? 1 : 0);
  cs.sort((a, b) => wichtig(b) - wichtig(a) || (z < 2.1 ? (UEBERSICHT.indexOf(a.name) + 1 || 99) - (UEBERSICHT.indexOf(b.name) + 1 || 99) : 0));
  const eng = sel_s && cs.filter(c => c.staat === sel_s).length > 4, vx = (flug ? flug.z : V).x;
  const imBild = (lx, w) => !sel_s || !flug && z > 1 && lx + w + vx < 0 || (lx + vx > 6 && lx + w + vx < B - 9);
  const stadtText = c => {
    const w1 = wichtig(c), kasten = w1 > 1, x = c.xy[0] * k, y = c.xy[1] * k, pad = kasten ? eng ? 4 : 6 : 0;
    for (const fs of kasten ? eng ? [12.5, 11] : [15, 13, 12] : [z < 2.1 ? 12 : c.einwohner > 5e5 ? 15 : 13]) {
      const font = (kasten || c.einwohner > 5e5 ? '900 ' : '600 ') + fs + 'px Overpass', w = breite(c.name, font) + pad * 2, m = fs * .35, hh = kasten ? fs + (eng ? 5 : 8) : fs;
      const a = kasten ? eng ? 9 : 12 : 10, o = kasten ? eng ? 8 : 11 : 6;
      for (const [dx, dy, al] of [[a, m, 'left'], [-a, m, 'right'], [0, -a - 1, 'center'], [0, fs + a - 3, 'center'], [a - 3, -o, 'left'], [3 - a, -o, 'right'], [a - 3, fs + o - 2, 'left'], [3 - a, fs + o - 2, 'right'], [a, -fs - 12, 'left'], [-a, -fs - 12, 'right'], [a, fs * 2 + 14, 'left'], [-a, fs * 2 + 14, 'right'], [26, m, 'left'], [-26, m, 'right'], [0, -fs * 2 - 14, 'center'], [0, fs * 3 + 14, 'center'], [30, -fs * 2 - 10, 'left'], [-30, -fs * 2 - 10, 'right'], [30, fs * 3 + 8, 'left'], [-30, fs * 3 + 8, 'right']].slice(0, kasten ? 20 : z < 2.1 ? 4 : 8)) {
        const lx = al === 'left' ? x + dx : al === 'right' ? x + dx - w : x - w / 2, ty = y + dy - fs * .8 - (hh - fs) / 2;
        if (rand(lx, w) && (!kasten || imBild(lx, w)) && frei(lx - 1, ty, w + 2, hh)) { oben.push({ t: kasten ? 'kasten' : 'text', s: c.name, xy: c.xy, lx: lx - x + pad, dy, w, hh, ty: ty - y, font, fern: Math.abs(dy) > 21 || Math.abs(dx) > 20, pad }); return true; }
      }
    }
  };
  const punkt = c => { blockiere(c.xy[0] * k - 6, c.xy[1] * k - 6, 12, 12); oben.push({ t: 'stadt', o: c, xy: c.xy }); };
  const zuerst = cs.filter(c => wichtig(c) > 1), danach = cs.filter(c => wichtig(c) <= 1);
  zuerst.forEach(punkt); zuerst.forEach(stadtText);

  // Parks: Name in das Gebiet, wenn er passt, sonst daneben
  const parkText = p => {
    const w = W.park.get(p.code), an = p === sel_p, inSel = sel_s && p.staaten.includes(sel_s), bw = (w.gr[2] - w.gr[0]) * k, bh = (w.gr[3] - w.gr[1]) * k;
    const fs = an ? 15 : 13, font = '900 ' + fs + 'px Overpass', tw = breite(p.name, font), x = p.xy[0] * k, y = p.xy[1] * k;
    if (tw < bw * .72 && bh > 44 && frei(x - tw / 2, y - fs * .6, tw, fs * 1.2)) return oben.push({ t: 'innen', s: p.name, xy: p.xy, dy: fs * .36, font });
    if (!an && !inSel && z < 3.4) return;
    const r = w.mass * k < klein(z) ? 9 : 0, u = w.box[3] * k - y, o = w.box[1] * k - y, re = w.box[2] * k - x, li = w.box[0] * k - x;
    for (const [dx, dy, al] of [[0, Math.max(u, r) + fs, 'center'], [0, Math.min(o, -r) - 5, 'center'], [Math.max(re, r) + 5, fs * .35, 'left'], [Math.min(li, -r) - 5, fs * .35, 'right']]) {
      const lx = al === 'left' ? x + dx : al === 'right' ? x + dx - tw : x - tw / 2;
      if (rand(lx, tw) && frei(lx - 1, y + dy - fs * .8, tw + 2, fs)) return oben.push({ t: 'text', s: p.name, xy: p.xy, lx: lx - x, dy, font, f: F.blau });
    }
  };
  const quadrate = () => { for (const [, w] of W.park) if (w.mass * k < klein(z)) { const g = z < 1.6 ? 4 : z < 4 ? 8 : 11, x = w.p.xy[0] * k, y = w.p.xy[1] * k; blockiere(x - g / 2, y - g / 2, g, g); unten.push({ t: 'park', o: w.p, xy: w.p.xy, g }); } };
  if (ebenen.parks && sel_p) parkText(sel_p);
  if (z < 2.1) danach.forEach(c => { if (frei(c.xy[0] * k - 6, c.xy[1] * k - 6, 12, 12, true) && stadtText(c)) punkt(c); });       // Übersicht: nur Städte, deren Name passt
  if (ebenen.parks) quadrate();
  if (z >= 2.1) { danach.forEach(punkt); danach.forEach(stadtText); }
  if (ebenen.parks) for (const p of P) if (p !== sel_p) parkText(p);

  // Interstate-Schilder
  if (ebenen.interstates && ebenen.schilder) {
    const li = R.filter(r => r === sel_r || (sel_s && r.staaten.includes(sel_s)) || z > 1.9 || MAJOR.has(r.nr) && /^\d+$/.test(r.schild));
    li.sort((a, b) => (b === sel_r) - (a === sel_r) || (a.nr % 5 > 0) - (b.nr % 5 > 0) || b.km - a.km);
    for (const r of li) for (const [si, st] of W.route.get(r.id).stuecke.entries()) {
      const len = st.len * k, n = z < 1.9 ? 1 : Math.max(1, Math.min(60, Math.round(len / 190))), s0 = schildSym(r, r === sel_r), q = z < 1.9 && r !== sel_r ? .72 : 1, sw = s0.w * q, sh = s0.h * q;
      if ((si > 0 || z < 1.9 && !sel_s) && len < 40 && !(r === sel_r && si === 0)) continue;
      for (let i = 0; i < n; i++) for (const v of [0, .12, -.12, .22, -.22, .32, -.32, .42, -.42]) {
        const xy = aufStueck(st, (i + .5 + v) / n), x = xy[0] * k, y = xy[1] * k;
        if (frei(x - sw / 2, y - sh / 2, sw, sh)) { unten.push({ t: 'schild', o: r, xy, w: sw, h: sh }); break; }
      }
    }
  }
  // Staatennamen
  for (const s of S) {
    const w = W.staat.get(s.id); if (!w) continue; const bw = (w.gr[2] - w.gr[0]) * k, x = w.lp[0] * k, y = w.lp[1] * k;
    let t = s.id, fs = z < 1.9 ? 11 : Math.min(24, Math.max(12, bw * .16)), font = '900 ' + fs + 'px Overpass', tw = breite(t, font);
    if (z > 1.9) { const w2 = breite(s.name, font); if (w2 < bw * .85) { t = s.name; tw = w2; } }
    if (tw > bw * .95 && z < 6) continue;
    for (const o of [0, fs * 1.2, -fs * 1.2, fs * 2.2, -fs * 2.2]) if (Math.abs(o) < (w.gr[3] - w.gr[1]) * k * .4 && frei(x - tw / 2, y + o - fs * .5, tw, fs)) { etiketten.push({ t: 'staat', s: t, xy: w.lp, dy: o + fs * .36, font }); break; }
  }
  etiketten.push(...unten, ...oben);
}

/* ---------- Zeichnen ---------- */
const sicht = (b, m = 0) => b[2] * V.k + V.x > -m && b[0] * V.k + V.x < B + m && b[3] * V.k + V.y > -m && b[1] * V.k + V.y < H + m;
const stadtMalen = (x, e, ex, ey) => {
  if (auswahl && auswahl.o === e.o) { x.fillStyle = F.tinte; x.fillRect(ex - 14, ey - 14, 28, 28); x.fillStyle = F.rot; x.fillRect(ex - 11, ey - 11, 22, 22); }
  const s = stadtSym(!!e.o.hauptstadt, war('stadt', e.o)); x.drawImage(s.c, ex - 10, ey - 10, 20, 20);
};
const textMalen = (x, e, ex, ey) => {
  x.font = e.font; x.textAlign = 'left'; x.lineJoin = 'round';
  if (e.t === 'kasten') { const l = ex + e.lx - e.pad, o = ey + e.ty; if (e.fern) { x.strokeStyle = F.tinte; x.lineWidth = 2; x.beginPath(); x.moveTo(ex, ey); x.lineTo(Math.max(l + 6, Math.min(l + e.w - 6, ex)), o + e.hh / 2); x.stroke(); }
    x.fillStyle = F.tinte; x.fillRect(l + 2, o + 2, e.w, e.hh); x.fillStyle = '#fff'; x.fillRect(l, o, e.w, e.hh); x.strokeStyle = F.tinte; x.lineWidth = 2; x.strokeRect(l, o, e.w, e.hh); }
  else { x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeText(e.s, ex + e.lx, ey + e.dy); }
  x.fillStyle = e.f || F.tinte; x.fillText(e.s, ex + e.lx, ey + e.dy);
};
function zeichne() {
  layout();
  const { k, x, y } = V, z = k / fit, px = 1 / k, a = auswahl, fein = k > .9, form = s => fein ? s.pfad : s.grob;
  const welt = (dx = 0, dy = 0) => cx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (x + dx), dpr * (y + dy)), schirm = () => cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = F.wasser; cx.fillRect(0, 0, cv.width, cv.height);
  // Kartenfenster für Alaska, Hawaii und die Außengebiete
  schirm();
  for (const n in REG) { const r = REG[n].rahmen; if (!r) continue; const l = r[0] * k + x, o = r[1] * k + y, w = r[2] * k, h = r[3] * k; cx.fillStyle = F.tinte; cx.fillRect(l + 4, o + 4, w, h); cx.fillStyle = F.hell; cx.fillRect(l, o, w, h); cx.strokeStyle = F.tinte; cx.lineWidth = 3; cx.strokeRect(l, o, w, h); }
  // Staaten: harter Schatten, dicke Außenkante, dünne Innengrenzen
  const sel = a && a.art === 'staat' ? a.o.id : null, rs = a && a.art === 'route' ? new Set(a.o.staaten) : null, da = [...W.staat].filter(([, s]) => sicht(s.box, 14)), sch = z < 2 ? 4 : 3;
  cx.lineJoin = 'round'; cx.lineCap = 'round';
  welt(sch, sch); cx.fillStyle = F.tinte; for (const [id, s] of da) if (id !== 'AS' || fein) cx.fill(form(s), 'evenodd');
  welt(); cx.strokeStyle = F.tinte; cx.lineWidth = (z < 2 ? 3 : 2.4) * px; for (const [, s] of da) cx.stroke(form(s));
  const farbe = id => war('staat', sById.get(id)) ? '#efcdc3' : sel && id !== sel || rs && !rs.has(id) ? '#ece4d4' : '#fff';
  for (const [id, s] of da) { cx.fillStyle = farbe(id); cx.fill(form(s), 'evenodd'); }
  cx.lineWidth = Math.min(1.5, 1 + z * .08) * px; for (const [, s] of da) cx.stroke(form(s));
  if (sel) { const s = W.staat.get(sel), v = s.ringe.length > 12; welt(v ? 4 : 8, v ? 4 : 8); cx.fillStyle = F.tinte; cx.fill(s.pfad, 'evenodd'); welt(); cx.fillStyle = farbe(sel); cx.fill(s.pfad, 'evenodd'); cx.lineWidth = (v ? 1.8 : 4) * px; cx.stroke(s.pfad); }
  // Nationalparks mit ihrem Gebiet, der gewählte Park liegt über den Straßen
  let oberst = null;
  if (ebenen.parks) {
    const sp = a && a.art === 'park' ? a.o.code : null; cx.strokeStyle = F.tinte; cx.lineWidth = Math.min(2.6, 1 + z * .12) * px;
    for (const [c, g] of W.park) if (c !== sp && g.mass * k > 3 && sicht(g.box, 4)) { cx.fillStyle = war('park', g.p) ? F.rot : sp ? '#aebccd' : F.blau; const f = fein ? g.pfad : g.grob; cx.fill(f, 'evenodd'); cx.stroke(f); }
    if (sp) oberst = () => { const g = W.park.get(sp), v = g.ringe.length > 8; welt(v ? 2 : 6, v ? 2 : 6); cx.fillStyle = F.tinte; cx.fill(g.pfad, 'evenodd'); welt(); cx.fillStyle = war('park', g.p) ? F.rot : F.blau; cx.fill(g.pfad, 'evenodd'); cx.strokeStyle = F.tinte; cx.lineWidth = (v ? 1.3 : 3) * px; cx.stroke(g.pfad); };
  }
  // Staatennamen unter die Straßen
  schirm(); cx.textAlign = 'center';
  for (const e of etiketten) if (e.t === 'staat') { cx.font = e.font; cx.fillStyle = z < 1.9 ? '#79746a' : '#b8b1a3'; cx.fillText(e.s, e.xy[0] * k + x, e.xy[1] * k + y + e.dy); }
  // Interstates: rote Linie mit schwarzer Kante
  if (ebenen.interstates) {
    welt(); const L = fein ? [...W.route.values()].filter(w => sicht(w.box, 12)).map(w => w.pfad) : [W.netzStr], kern = Math.min(6, 1.5 + z * .32), alle = () => { for (const q of L) cx.stroke(q); };
    if (!rs) { cx.strokeStyle = F.tinte; cx.lineWidth = (kern + Math.min(4, 1.5 + z * .3)) * px; alle(); }
    cx.strokeStyle = rs ? '#bfb7a7' : F.rot; cx.lineWidth = (rs ? kern * .8 : kern) * px; alle();
  }
  if (oberst) oberst();
  // Symbole und Namen
  schirm();
  for (const e of etiketten) {
    if (e.t === 'staat') continue; const ex = e.xy[0] * k + x, ey = e.xy[1] * k + y; if (ex < -160 || ex > B + 160 || ey < -60 || ey > H + 60) continue;
    if (e.t === 'schild') { if (rs && a.o !== e.o) continue; const s = schildSym(e.o, !!rs); cx.drawImage(s.c, ex - e.w / 2, ey - e.h / 2, e.w, e.h); }
    else if (e.t === 'park') { const an = a && a.o === e.o, s = parkSym(war('park', e.o), an ? 14 : e.g); cx.drawImage(s.c, ex - s.w / 2, ey - s.h / 2, s.w, s.h); }
    else if (e.t === 'stadt') stadtMalen(cx, e, ex, ey);
    else if (e.t === 'innen') { cx.font = e.font; cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.fillText(e.s, ex, ey + e.dy); }
    else textMalen(cx, e, ex, ey);
  }
  if (ort) { const ex = ort.xy[0] * k + x, ey = ort.xy[1] * k + y; cx.fillStyle = F.tinte; cx.fillRect(ex - 11, ey - 11, 26, 26); cx.fillStyle = '#fff'; cx.fillRect(ex - 11, ey - 11, 22, 22); cx.strokeStyle = F.tinte; cx.lineWidth = 3; cx.strokeRect(ex - 11, ey - 11, 22, 22); cx.fillStyle = F.rot; cx.fillRect(ex - 5, ey - 5, 10, 10); }
}
// Gewählte Interstate: breite Fahrbahn mit laufendem Mittelstreifen
let signalLeer = true;
function signal(t) {
  const an = auswahl && auswahl.art === 'route'; if (!an && signalLeer) return;
  sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, sv.width, sv.height); signalLeer = !an; if (!an) return;
  const w = W.route.get(auswahl.o.id), { k, x, y } = V, px = 1 / k; sx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y); sx.lineJoin = 'round'; sx.lineCap = 'round';
  sx.setLineDash([]); sx.strokeStyle = F.tinte; sx.lineWidth = 12 * px; sx.stroke(w.pfad); sx.strokeStyle = F.rot; sx.lineWidth = 7 * px; sx.stroke(w.pfad);
  sx.lineCap = 'butt'; sx.strokeStyle = '#fff'; sx.lineWidth = 2 * px; sx.setLineDash([10 * px, 12 * px]); if (!ruhig.matches) sx.lineDashOffset = -(t / 26 % 22) * px; sx.stroke(w.pfad); sx.setLineDash([]);
  sx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const orte = new Set(auswahl.o.staedte.map(i => C[i] && C[i].xy));     // Städte an der Strecke über die Linie legen
  for (const e of etiketten) if (orte.has(e.xy)) (e.t === 'stadt' ? stadtMalen : textMalen)(sx, e, e.xy[0] * k + x, e.xy[1] * k + y);
  for (const e of etiketten) if (e.t === 'schild' && e.o === auswahl.o) { const s = schildSym(e.o, true); sx.drawImage(s.c, e.xy[0] * k + x - s.w / 2, e.xy[1] * k + y - s.h / 2, s.w, s.h); }
}

let schwung = null, t0 = 0, sig = 0;
function takt(t) {
  requestAnimationFrame(takt); const dt = Math.min(50, t - t0); t0 = t;
  if (flug) { const p = Math.min(1, (t - flug.t0) / flug.dauer), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, { a, z } = flug;
    const k = a.k * Math.pow(z.k / a.k, e), q = Math.abs(z.k - a.k) < 1e-6 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / z.k);
    const mx = B / 2, my = H / 2, ax = (mx - a.x) / a.k, ay = (my - a.y) / a.k, zx = (mx - z.x) / z.k, zy = (my - z.y) / z.k;
    V.k = k; V.x = mx - (ax + (zx - ax) * q) * k; V.y = my - (ay + (zy - ay) * q) * k; if (p === 1) { V = { ...z }; flug = null; } schmutz = true; }
  else if (schwung) { V.x += schwung.x * dt; V.y += schwung.y * dt; const f = Math.pow(.995, dt); schwung.x *= f; schwung.y *= f; if (Math.hypot(schwung.x, schwung.y) < .02) schwung = null; grenzen(); schmutz = true; }
  const neu = schmutz; if (schmutz) { schmutz = false; zeichne(); }
  if (neu || t - sig > 33) { sig = t; signal(t); }
}

/* ---------- Gesten ---------- */
const finger = new Map(); let geste = null;
const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); finger.set(e.pointerId, pos(e)); flug = schwung = null; const q = [...finger.values()];
  geste = { weg: finger.size > 1 ? 99 : 0, von: q[0].slice(), n: finger.size, v: [] }; });
cv.addEventListener('pointermove', e => {
  if (!finger.has(e.pointerId)) return; const alt = finger.get(e.pointerId), neu = pos(e), vor = [...finger.values()].slice(0, 2).map(p => p.slice()); finger.set(e.pointerId, neu); const q = [...finger.values()].slice(0, 2);
  if (q.length === 1) { geste.weg = Math.max(geste.weg, Math.hypot(neu[0] - geste.von[0], neu[1] - geste.von[1])); if (geste.weg < 7) return; V.x += neu[0] - alt[0]; V.y += neu[1] - alt[1]; geste.v.push([performance.now(), neu[0], neu[1]]); if (geste.v.length > 6) geste.v.shift(); }
  else { geste.weg = 99; const d0 = Math.hypot(vor[0][0] - vor[1][0], vor[0][1] - vor[1][1]) || 1, d1 = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) || 1, m0 = [(vor[0][0] + vor[1][0]) / 2, (vor[0][1] + vor[1][1]) / 2], m1 = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
    const f = stufe(V.k * d1 / d0) / V.k; V.k *= f; V.x = m1[0] - (m0[0] - V.x) * f; V.y = m1[1] - (m0[1] - V.y) * f; }
  grenzen(); schmutz = true;
});
const losgelassen = e => { if (!finger.has(e.pointerId)) return; const p = finger.get(e.pointerId); finger.delete(e.pointerId); if (!geste) return;
  if (e.type === 'pointerup' && finger.size === 0 && geste.weg < 7) tippe(p[0], p[1]);
  else if (finger.size === 0 && geste.n === 1 && geste.v.length > 2 && !ruhig.matches) { const a = geste.v[0], b = geste.v[geste.v.length - 1], dt = b[0] - a[0]; if (dt > 0 && performance.now() - b[0] < 60) schwung = { x: (b[1] - a[1]) / dt, y: (b[2] - a[2]) / dt }; }
  if (finger.size === 1) geste = { weg: 99, von: [...finger.values()][0].slice(), n: 1, v: [] }; };
cv.addEventListener('pointerup', losgelassen); cv.addEventListener('pointercancel', losgelassen);
cv.addEventListener('wheel', e => { e.preventDefault(); schwung = null; const [x, y] = pos(e); zoome(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), x, y); }, { passive: false });
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault());
cv.addEventListener('keydown', e => { const s = 70, m = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key]; if (m) { flug = null; V.x += m[0]; V.y += m[1]; grenzen(); schmutz = true; e.preventDefault(); } else if (e.key === '+') zoome(1.5); else if (e.key === '-') zoome(1 / 1.5); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#fenster').hidden) schliesse(); });

const imRing = (s, wx, wy) => { if (wx < s.box[0] || wx > s.box[2] || wy < s.box[1] || wy > s.box[3]) return false; let d = false; for (const r of s.ringe) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > wy) !== (r[j][1] > wy) && wx < (r[j][0] - r[i][0]) * (wy - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const imStaat = (wx, wy) => { for (const [id, s] of W.staat) if (imRing(s, wx, wy)) return sById.get(id); return null; };
const abstandRoute = (w, x, y, max) => { if (x < w.box[0] - max || x > w.box[2] + max || y < w.box[1] - max || y > w.box[3] + max) return 1e9; let m = 1e9; for (const t of w.teile) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, f = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0, d = Math.hypot(a[0] + f * dx - x, a[1] + f * dy - y); if (d < m) m = d; } return m; };
function tippe(px, py) {
  const wx = (px - V.x) / V.k, wy = (py - V.y) / V.k, z = V.k / fit, tr = [], nah = z < 2 ? 13 : 20;
  for (const e of etiketten) { const dx = e.xy[0] * V.k + V.x - px, dy = e.xy[1] * V.k + V.y - py, d = Math.hypot(dx, dy);
    if (e.t === 'stadt' && d < nah) tr.push([d, 'stadt', e.o]); else if (e.t === 'park' && d < nah) tr.push([d - 2, 'park', e.o]); else if (e.t === 'schild' && Math.abs(dx) < nah && Math.abs(dy) < nah - 2) tr.push([d - 3, 'route', e.o]); }
  if (ebenen.parks) for (const [, g] of W.park) if (g.mass * V.k > 6 && imRing(g, wx, wy) && !tr.some(t => t[2] === g.p)) tr.push([9, 'park', g.p]);
  if (ebenen.interstates) { const max = z < 2 ? 5 : 11; for (const [, w] of W.route) { const d = abstandRoute(w, wx, wy, max / V.k) * V.k; if (d < max && !tr.some(t => t[2] === w.r)) tr.push([d + (z < 2 ? 100 : 12), 'route', w.r]); } }
  tr.sort((a, b) => a[0] - b[0]); const st = imStaat(wx, wy); if (st) tr.push([99, 'staat', st]);
  if (!tr.length) { if (!$('#fenster').hidden) schliesse(); return; }
  const auch = tr.slice(1, 7).map(t => ({ art: t[1], o: t[2] })); verlauf = []; oeffne(tr[0][1], tr[0][2], { auch });
}

/* ---------- Popup-Fenster ---------- */
let verlauf = [], jetzt = null, fokusVor = null;
const HAKEN = '<svg class="ok" viewBox="0 0 24 24" aria-label="besucht"><path d="M4 12.500l5.5 5.500L20 6.5"/></svg>';
const schildSvg = r => { const t = kurz(r); return `<svg class="schild" viewBox="0 0 36 34" aria-hidden="true"><path d="M6 2.500c4 2.8 8 2.8 12 0 4 2.8 8 2.8 12 0 7 12 4 22-12 29.500C2 24.5-1 14.5 6 2.500z" fill="#44648c"/><path d="M6 2.500c4 2.8 8 2.8 12 0 4 2.8 8 2.8 12 0 1.8 3 2.9 5.5 3.2 8.500H2.800C3.1 8 4.2 5.5 6 2.500z" fill="#c4503f"/><path d="M6 2.500c4 2.8 8 2.8 12 0 4 2.8 8 2.8 12 0 7 12 4 22-12 29.500C2 24.5-1 14.5 6 2.500z" fill="none" stroke="#2b2d3a" stroke-width="2.6"/><text x="18" y="24.5"${t.length > 2 ? ' style="font-size:12px"' : ''}>${esc(t)}</text></svg>`; };
const umriss = (o, klasse) => { const b = o.box, w = b[2] - b[0] || 1, h = b[3] - b[1] || 1, f = 40 / Math.max(w, h), dx = 24 - (b[0] + b[2]) / 2 * f, dy = 24 - (b[1] + b[3]) / 2 * f;
  const d = o.ringe.map(r => duenn(r, .9 / f)).filter(r => r.length > 3).map(r => 'M' + r.map(q => (q[0] * f + dx).toFixed(1) + ' ' + (q[1] * f + dy).toFixed(1)).join('L') + 'z').join('');
  return `<span class="umriss ${klasse}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d}"/></svg></span>`; };
const stadtSvg = c => `<span class="sym"><svg viewBox="0 0 24 24" aria-hidden="true">${c.hauptstadt ? '<path d="M12 1l3 7.700h8l-6.4 5 2.4 8.1-7-4.8-7 4.8 2.4-8.100L1 8.700h8z"/>' : '<circle cx="12" cy="12" r="6"/>'}</svg></span>`;
const ref = (art, o) => `data-art="${art}" data-key="${esc(keyOf(art, o))}"`;
const finde = (art, k) => art === 'staat' ? sById.get(k) : art === 'route' ? rById.get(k) : art === 'park' ? P.find(p => p.code === k) : C.find(c => c.key === k);
const titelVon = (art, o) => o.name;
const strecke = r => r.nach ? `${r.von} – ${r.nach}` : r.von;
const chip = (art, o, t) => `<button class="chip" ${ref(art, o)}>${art === 'route' ? schildSvg(o) : ''}${esc(t || o.name)}</button>`;
const zeile = (art, o) => {
  const sy = art === 'route' ? schildSvg(o) : art === 'park' ? umriss(W.park.get(o.code), 'blau') : art === 'stadt' ? stadtSvg(o) : umriss(W.staat.get(o.id), '');
  const u = art === 'route' ? strecke(o) : art === 'park' ? o.staaten.map(s => sById.get(s).name).join(', ') : art === 'stadt' ? (o.hauptstadt && o.staat !== 'DC' ? 'Hauptstadt, ' : '') + zahl(o.einwohner) + ' Einwohner' : einzig(o) ? 'Hauptstadt ' + o.hauptstadt : 'Bundesdistrikt oder Außengebiet';
  return `<li><button class="zeile" ${ref(art, o)}>${sy}<span><b>${esc(titelVon(art, o))}</b><small>${esc(u)}</small></span>${war(art, o) ? HAKEN : ''}</button></li>`;
};
const liste = (art, L) => `<ul class="zeilen">${L.map(o => zeile(art, o)).join('')}</ul>`;
const fakt = (t, d) => `<div><dt>${t}</dt><dd>${esc(d)}</dd></div>`;
const apple = o => `<a class="tat" target="_blank" rel="noopener" href="https://maps.apple.com/?q=${encodeURIComponent(o.voll || o.name)}&ll=${o.lat},${o.lon}">In Apple Karten öffnen</a>`;
const merken = (art, o) => { const an = war(art, o); return `<button class="tat" data-merk="${art}" data-key="${esc(keyOf(art, o))}" aria-pressed="${an}">${art === 'route' ? (an ? 'Gefahren' : 'Als gefahren markieren') : (an ? 'Besucht' : 'Als besucht markieren')}</button>`; };

const inhalt = {
  staat(s) {
    const cs = C.filter(c => c.staat === s.id).sort((a, b) => b.einwohner - a.einwohner), ps = P.filter(p => p.staaten.includes(s.id));
    const rs = R.filter(r => r.staaten.includes(s.id)).sort((a, b) => a.nr - b.nr);
    return `<p>${esc(s.text)}</p><dl class="fakten">${s.id === 'DC' ? '' : fakt('Hauptstadt', s.hauptstadt)}${fakt('Einwohner (2020)', zahl(s.einwohner))}${fakt('Fläche', nf.format(s.km2) + ' km²')}${einzig(s) ? fakt('Beitritt', `${s.jahr}, als ${s.nr}. Staat`) : fakt(s.id === 'DC' ? 'Gegründet' : 'US-Gebiet seit', s.jahr)}${fakt('Beiname', s.spitzname)}</dl>
      <h3>${cs.length > 1 ? cs.length + ' Städte' : 'Stadt'}</h3>${liste('stadt', cs)}
      ${ps.length ? `<h3>${ps.length > 1 ? ps.length + ' Nationalparks' : 'Nationalpark'}</h3>${liste('park', ps)}` : '<h3>Nationalparks</h3><p class="klein">Hier gibt es keinen Nationalpark.</p>'}
      ${rs.length ? `<h3>${rs.length > 1 ? rs.length + ' große Interstates' : 'Große Interstate'}</h3><div class="reihe">${rs.map(r => chip('route', r, titelVon('route', r))).join('')}</div>` : ''}
      <div class="taten">${merken('staat', s)}</div>`;
  },
  stadt(c) {
    const s = sById.get(c.staat), rs = (c.interstates || []).map(i => rById.get(i)).filter(Boolean);
    const nah = P.map(p => [kmPark(c, p), p]).filter(x => x[0] < 250).sort((a, b) => a[0] - b[0]).slice(0, 3);
    return `<p>${esc(c.text)}</p><dl class="fakten">${fakt('Staat', s.name)}${fakt('Einwohner (2020)', zahl(c.einwohner))}</dl>
      ${rs.length ? `<h3>Große Interstates an der Stadt</h3><div class="reihe">${rs.map(r => chip('route', r)).join('')}</div>` : ''}
      ${nah.length ? `<h3>Nationalparks in der Nähe</h3><div class="reihe">${nah.map(([d, p]) => chip('park', p, d ? `${p.name}, ${d} km` : p.name + ', direkt hier')).join('')}</div><p class="klein">Luftlinie bis zur Parkgrenze.</p>` : ''}
      <div class="taten">${chipStaat(s)}${merken('stadt', c)}${apple({ ...c, voll: c.name + ', ' + c.staat })}</div>`;
  },
  park(p) {
    const r = p.interstate && rById.get(p.interstate[0]);
    return `<p>${esc(p.text)}</p><dl class="fakten">${fakt('Nationalpark seit', p.jahr)}${fakt('Fläche', (p.km2 < 100 ? nf1.format(p.km2) : nf.format(Math.round(p.km2))) + ' km²')}${fakt(p.code === 'chir' ? 'Gäste 2025 (als Monument)' : 'Gäste 2025', zahl(p.besucher))}${fakt(p.staaten.length > 1 ? 'Staaten' : 'Staat', p.staaten.map(s => sById.get(s).name).join(', '))}</dl>
      ${p.code === 'neri' ? '<p class="klein">Der Umriss auf der Karte zeigt Park und angrenzendes Schutzgebiet zusammen, rund 285 km².</p>' : ''}
      ${r ? `<h3>Nächste große Interstate</h3><div class="reihe">${chip('route', r, `${r.name}, ${p.interstate[1] < 5 ? 'direkt am Park' : 'etwa ' + p.interstate[1] + ' km Luftlinie'}`)}</div>` : ''}
      <div class="taten">${merken('park', p)}${p.staaten.map(s => chipStaat(sById.get(s))).join('')}<a class="tat" target="_blank" rel="noopener" href="https://www.nps.gov/${p.code}/">Website des Parks</a>${apple({ ...p, voll: p.name + ' National Park' })}</div>`;
  },
  route(r) {
    const cs = r.staedte.map(i => C[i]).filter(Boolean), ps = r.parks.map(i => P[i]).filter(Boolean);
    const typ = /^H/.test(r.schild) ? 'Hawaii' : r.nr % 2 ? 'Nord–Süd' : 'Ost–West';
    const extra = r.abschnitte ? `Noch nicht durchgehend gebaut: derzeit ${r.abschnitte} getrennte Abschnitte.` : r.id === 'tx.i035' ? 'Teilt sich bei Dallas und bei Minneapolis jeweils in I-35E und I-35W.' : '';
    return `<p>${r.nach ? `Von <b>${esc(r.von)}</b> nach <b>${esc(r.nach)}</b>.` : `Im ${esc(r.von)}.`} ${extra}</p>
      <dl class="fakten">${fakt('Länge', `ca. ${nf.format(r.km)} km`)}${fakt('In Meilen', `ca. ${nf.format(Math.round(r.km / 1.609344))} mi`)}${fakt('Richtung', typ)}</dl>
      <h3>${r.staaten.length > 1 ? `Führt durch ${r.staaten.length} Staaten` : 'Liegt in'}</h3><div class="reihe">${r.staaten.map(s => chip('staat', sById.get(s))).join('')}</div>
      ${cs.length ? `<h3>Städte an der Strecke</h3><div class="reihe">${cs.map(c => chip('stadt', c)).join('')}</div>` : ''}
      ${ps.length ? `<h3>Nationalparks nahe der Strecke</h3><div class="reihe">${ps.map(p => chip('park', p)).join('')}</div>` : ''}
      <div class="taten">${merken('route', r)}</div>`;
  },
  ort(o) {
    const cs = C.map(c => [km(o, c), c]).sort((a, b) => a[0] - b[0]).slice(0, 3), ps = P.map(p => [km(o, p) > 2500 ? km(o, p) : kmPark(o, p), p]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    return `<p>${o.staat ? `Du bist gerade in <b>${esc(o.staat.name)}</b>.` : 'Du bist gerade nicht in den USA.'} Dein Standort bleibt auf diesem Gerät.</p>
      ${o.staat ? `<div class="taten">${chipStaat(o.staat)}</div>` : ''}<h3>Nächste Städte auf der Karte</h3><div class="reihe">${cs.map(([d, c]) => chip('stadt', c, `${c.name}, ${nf.format(d)} km`)).join('')}</div>
      <h3>Nächste Nationalparks</h3><div class="reihe">${ps.map(([d, p]) => chip('park', p, `${p.name}, ${nf.format(d)} km`)).join('')}</div><p class="klein">Luftlinie bis zur Parkgrenze.</p>`;
  }
};
const chipStaat = s => `<button class="tat" ${ref('staat', s)}>${esc(s.name)} zeigen</button>`;
const kmPark = (a, p) => { const g = W.park.get(p.code), q = gebiete[p.i]; if (a.xy && imRing(g, a.xy[0], a.xy[1])) return 0; let m = 1e9; const f = Math.cos(a.lat * RAD); for (const r of q.ringe) for (const [la, lo] of r) { const d = (la - a.lat) ** 2 + ((lo - a.lon) * f) ** 2; if (d < m) m = d; } return m < 1e9 ? Math.round(Math.sqrt(m) * 111.2) : km(a, p); };
function km(a, b) { const f = RAD, h = Math.sin((b.lat - a.lat) * f / 2) ** 2 + Math.cos(a.lat * f) * Math.cos(b.lat * f) * Math.sin((b.lon - a.lon) * f / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(h))); }

function fenster(titel, html, opt = {}) {
  const f = $('#fenster'), war_zu = f.hidden; if (war_zu) fokusVor = document.activeElement;
  f.hidden = false; f.dataset.art = opt.art || 'liste'; f.classList.toggle('gross', !!opt.gross); f.style.bottom = '';
  $('#f-titel').textContent = titel; $('#f-inhalt').innerHTML = html; $('#f-inhalt').scrollTop = 0; $('#f-zurueck').hidden = !verlauf.length;
  const fi = $('#f-filter'); fi.hidden = !opt.filter; if (opt.filter) fi.innerHTML = opt.filter; else fi.innerHTML = '';
  if (war_zu || opt.gross) { f.classList.remove('neu'); void f.offsetWidth; f.classList.add('neu'); }
  $('#hinweis').hidden = true;
  document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-current', b.dataset.liste === opt.liste));
  if (!opt.fokus) $('#f-titel').focus({ preventScroll: true });
}
function oeffne(art, o, { auch } = {}) {
  auswahl = art === 'ort' ? null : { art, o }; jetzt = { typ: 'karte', art, o };
  const a = auch && auch.length ? `<div class="auch"><p class="klein">Auch an dieser Stelle:</p><div class="reihe">${auch.map(x => chip(x.art, x.o, titelVon(x.art, x.o))).join('')}</div></div>` : '';
  if (auch) jetzt.auch = auch;
  fenster(art === 'ort' ? 'Dein Standort' : titelVon(art, o), a + inhalt[art](o), { art });
  zeigeAufKarte({ art, o }); schmutz = true;
}
function zeigeAufKarte({ art, o }, d) {
  let box, max = fit * ZMAX;
  if (art === 'staat') { const w = W.staat.get(o.id); box = ['AK', 'HI', 'AS', 'VI', 'PR'].includes(o.id) ? w.box : w.gr; if (o.id === 'MI') box = w.box; max = fit * 40; }
  else if (art === 'route') { box = W.route.get(o.id).box; max = fit * 26; }
  else if (art === 'park') { box = W.park.get(o.code).box; max = fit * 380; }
  else { const [x, y] = o.xy; box = [x, y, x, y]; max = Math.min(Math.max(V.k, fit * 6), fit * 14); }
  fliege(ziel(box, max, o.id === 'AK' ? .15 : art === 'staat' && C.filter(c => c.staat === o.id).length > 4 ? .15 : { staat: .09, park: .3 }[art] || .1), d);
}
function schliesse() { $('#fenster').hidden = true; auswahl = null; jetzt = null; verlauf = []; schmutz = true; document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-current', 'false')); if (fokusVor && fokusVor.isConnected && fokusVor !== document.body) fokusVor.focus({ preventScroll: true }); }
function zurueck() { const v = verlauf.pop(); if (!v) return schliesse(); if (v.typ === 'liste') zeigeListe(v.name, v); else oeffne(v.art, v.o, { auch: v.auch }); if (v.scroll) $('#f-inhalt').scrollTop = v.scroll; }

/* ---------- Listen ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[ʻ’'`.]/g, '').replace(/–/g, '-');
const alpha = (a, b) => a.name.localeCompare(b.name, 'de');
const routenSuche = (r, q) => { const n = norm(r.name), k = q.replace(/^i ?-? ?/, ''); return n.startsWith(q) || (/^\d+$/.test(k) ? String(r.nr).startsWith(k) : norm(r.name + ' ' + strecke(r) + ' ' + r.staaten.map(s => sById.get(s).name).join(' ')).includes(q)); };
function treffer(name, q) {
  q = norm(q.trim());
  if (name === 'staaten') { const f = s => !q || norm(s.name + ' ' + s.id + ' ' + s.hauptstadt + ' ' + s.spitzname).includes(q), L = S.filter(f).sort(alpha), a = L.filter(einzig), b = L.filter(s => !einzig(s)); return (a.length ? liste('staat', a) : '') + (b.length ? `<h3>Hauptstadtdistrikt und Außengebiete</h3>${liste('staat', b)}` : ''); }
  if (name === 'parks') { const L = P.filter(p => !q || norm(p.name + ' ' + p.staaten.map(s => sById.get(s).name + ' ' + s).join(' ')).includes(q)).sort(alpha); return L.length ? liste('park', L) : ''; }
  if (name === 'interstates') {
    const rang = r => /^H/.test(r.schild) ? 1 : 0, L = R.filter(r => !q || routenSuche(r, q)).sort((a, b) => rang(a) - rang(b) || a.nr - b.nr || b.km - a.km);
    return (!q ? '<p class="klein" style="margin-bottom:12px">Gerade Nummern führen von Ost nach West, ungerade von Nord nach Süd. Gezeigt werden die großen Fernrouten, deren Nummern auf 0 oder 5 enden, dazu die I-94.</p>' : '') + (L.length ? liste('route', L) : ''); }
  if (!q) return `<p class="klein">Suche nach Staaten, Städten, Nationalparks oder Interstate-Nummern, zum Beispiel „Moab“, „Yellowstone“ oder „I-70“.</p>`;
  const beg = (o, t) => norm(t).startsWith(q) ? 0 : 1, sort = L => L.sort((a, b) => beg(a, a.name) - beg(b, b.name) || alpha(a, b));
  const s = sort(S.filter(x => norm(x.name).includes(q) || norm(x.id) === q)), c = sort(C.filter(x => norm(x.name).includes(q))), p = sort(P.filter(x => norm(x.name).includes(q))), r = /\d/.test(q) ? R.filter(x => routenSuche(x, q)).sort((a, b) => a.nr - b.nr || b.km - a.km).slice(0, 30) : [];
  return [['Staaten', 'staat', s], ['Städte', 'stadt', c], ['Nationalparks', 'park', p], ['Interstates', 'route', r]].filter(x => x[2].length).map(x => `<h3>${x[0]}</h3>${liste(x[1], x[2])}`).join('');
}
const feld = (ph, w) => `<input type="search" id="q" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" aria-label="${ph}" value="${esc(w || '')}">`;
const LEER = '<p>Nichts gefunden. Prüfe die Schreibweise oder versuche einen kürzeren Begriff.</p>';
function zeigeListe(name, alt = {}) {
  auswahl = null; schmutz = true; jetzt = { typ: 'liste', name, q: alt.q || '' };
  if (name === 'logbuch') return fenster('Logbuch', logbuch(), { gross: true, liste: name });
  if (name === 'legende') return fenster('Karte', legende(), { gross: true });
  const T = { suche: ['Suche', 'Ort, Park oder Interstate'], staaten: ['50 Staaten', 'Staat suchen'], interstates: [R.length + ' große Interstates', 'Nummer, Stadt oder Staat'], parks: [P.length + ' Nationalparks', 'Park oder Staat suchen'] }[name];
  fenster(T[0], treffer(name, jetzt.q) || LEER, { gross: true, liste: name, filter: feld(T[1], jetzt.q), fokus: name === 'suche' });
  if (name === 'suche' && !alt.typ) $('#q').focus({ preventScroll: true });
}
function logbuch() {
  const b = (t, n, g) => `<div class="balken"><div><span>${t}</span><span>${n} von ${g}</span></div><progress max="${g}" value="${n}" aria-label="${t}"></progress></div>`;
  const ss = S.filter(s => einzig(s) && war('staat', s)), sa = S.filter(s => war('staat', s)), cs = C.filter(c => war('stadt', c)), ps = P.filter(p => war('park', p)), rs = R.filter(r => war('route', r));
  const leer = !(sa.length + cs.length + ps.length + rs.length);
  return b('Staaten', ss.length, 50) + b('Städte', cs.length, C.length) + b('Nationalparks', ps.length, P.length) + b('Interstates', rs.length, R.length)
    + (leer ? '<p>Noch nichts eingetragen. Öffne einen Staat, eine Stadt, einen Park oder eine Interstate und tippe auf „Als besucht markieren“. Besuchte Orte färben sich auf der Karte rot.</p>' : '')
    + [['Staaten', 'staat', sa.sort(alpha)], ['Nationalparks', 'park', ps.sort(alpha)], ['Städte', 'stadt', cs.sort(alpha)], ['Interstates', 'route', rs]].filter(x => x[2].length).map(x => `<h3>${x[0]}</h3>${liste(x[1], x[2])}`).join('')
    + '<p class="klein" style="margin-top:18px">Die Einträge werden nur auf diesem Gerät gespeichert.</p>';
}
function legende() {
  const alsApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const e = (k, sy, t) => `<button class="schalter" role="switch" data-ebene="${k}" aria-checked="${ebenen[k]}">${sy}<span>${t}</span><i aria-hidden="true"></i></button>`;
  return `<p class="klein">Tippe auf einen Eintrag, um ihn ein- oder auszublenden.</p>`
    + e('interstates', '<span class="sym"><svg viewBox="0 0 26 26"><path d="M0 13h26" stroke="#2b2d3a" stroke-width="9"/><path d="M0 13h26" stroke="#c4503f" stroke-width="4.5"/></svg></span>', 'Interstates') + e('schilder', schildSvg({ schild: '70' }), 'Straßenschilder') + e('parks', '<span class="sym"><svg viewBox="0 0 26 26"><path d="M4 8l8-5 10 4 1 11-9 5-10-4z" fill="#44648c" stroke="#2b2d3a" stroke-width="2.6"/></svg></span>', 'Nationalparks mit Gebiet') + e('staedte', stadtSvg({ hauptstadt: 1 }), 'Städte (Stern: Hauptstadt des Staates)')
    + (alsApp ? '' : '<h3>Auf dem iPhone installieren</h3><p>Öffne diese Seite in Safari, tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Danach startet die Karte wie eine App und funktioniert auch ohne Internet.</p>')
    + `<h3>Quellen</h3><ul class="quellen"><li>Staatsgrenzen: US Census Bureau, 1:500.000, vereinfacht</li><li>Interstates: <a href="https://travelmapping.net" target="_blank" rel="noopener">TravelMapping</a>, Koordinaten © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-Mitwirkende</a></li><li>Parkgrenzen: National Park Service, vereinfacht. In Alaska ohne die angrenzenden „Preserves“.</li><li>Einwohner: Zensus 2020</li><li>Parkdaten: National Park Service, zusammengestellt von worldstats.io, Stand Dezember 2026</li></ul><p class="klein">Gezeigt werden die großen Interstates mit Nummern auf 0 oder 5, dazu die I-94. Sehr kleine Parks erscheinen in der Übersicht als blauer Punkt. Straßen und Grenzen sind vereinfacht und nicht zur Navigation geeignet.</p>`;
}

/* ---------- Bedienung ---------- */
const merkeVerlauf = () => { if (jetzt) { verlauf.push({ ...jetzt, scroll: $('#f-inhalt').scrollTop }); if (verlauf.length > 30) verlauf.shift(); } };
$('#fenster').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.art) { const o = finde(d.art, d.key); if (o) { merkeVerlauf(); oeffne(d.art, o); } }
  else if (d.merk) { const m = besucht[d.merk], o = finde(d.merk, d.key); if (m[d.key]) delete m[d.key]; else m[d.key] = 1; sichere('usgrid.besucht', besucht); b.outerHTML = merken(d.merk, o); schmutz = true; const n = $('#f-inhalt [data-merk]'); n && n.focus({ preventScroll: true }); }
  else if (d.ebene) { ebenen[d.ebene] = !ebenen[d.ebene]; b.setAttribute('aria-checked', ebenen[d.ebene]); sichere('usgrid.ebenen', ebenen); schmutz = true; }
});
$('#fenster').addEventListener('input', e => { if (e.target.id === 'q') { jetzt.q = e.target.value; $('#f-inhalt').innerHTML = treffer(jetzt.name, jetzt.q) || LEER; $('#f-inhalt').scrollTop = 0; } });
$('#fenster').addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') e.target.blur(); });
$('#f-inhalt').addEventListener('touchstart', () => { if (document.activeElement && document.activeElement.id === 'q') document.activeElement.blur(); }, { passive: true });
$('#f-zu').onclick = schliesse; $('#f-zurueck').onclick = zurueck;
$('#dock').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const n = b.dataset.liste; if (jetzt && jetzt.typ === 'liste' && jetzt.name === n) return schliesse(); verlauf = []; zeigeListe(n); });
$('#b-legende').onclick = () => { if (jetzt && jetzt.name === 'legende') return schliesse(); verlauf = []; zeigeListe('legende'); };
$('#b-plus').onclick = () => { const r = stufe(V.k * 1.8) / V.k; fliege({ k: V.k * r, x: B / 2 - (B / 2 - V.x) * r, y: H / 2 - (H / 2 - V.y) * r }, 250); };
$('#b-minus').onclick = () => { const r = stufe(V.k / 1.8) / V.k; fliege({ k: V.k * r, x: B / 2 - (B / 2 - V.x) * r, y: H / 2 - (H / 2 - V.y) * r }, 250); };
$('#b-alles').onclick = () => { schliesse(); alles(); };
let hinweisUhr; function hinweis(t, ms = 5000) { if (!$('#fenster').hidden) return; const h = $('#hinweis'); h.textContent = t; h.hidden = false; clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => { h.hidden = true; }, ms); }
$('#b-ort').onclick = () => {
  if (!navigator.geolocation) return schliesse(), hinweis('Dieses Gerät gibt keinen Standort weiter.');
  schliesse(); hinweis('Standort wird gesucht …', 15000);
  navigator.geolocation.getCurrentPosition(p => {
    const lat = p.coords.latitude, lon = p.coords.longitude;
    const reg = lat > 51 && (lon < -129 || lon > 170) ? 'AK' : lat > 18 && lat < 23 && lon < -154 && lon > -161 ? 'HI' : lat > 17 && lat < 19 && lon > -68 && lon < -64 ? 'PR' : lat < -13.9 && lat > -14.7 && lon < -168 && lon > -171.5 ? 'AS' : lat > 23 && lat < 51 && lon > -130 && lon < -62 ? 'haupt' : null;
    const o = { lat, lon }; $('#hinweis').hidden = true;
    if (reg) { o.xy = W.pro(reg, lat, lon); o.staat = imStaat(o.xy[0], o.xy[1]); ort = { lat, lon, reg, xy: o.xy }; } else { ort = null; o.xy = [W.box[2] / 2, 300]; }
    verlauf = []; oeffne('ort', o); if (!reg) alles();
  }, f => hinweis(f.code === 1 ? 'Standort nicht freigegeben. Erlaube ihn in den iPhone-Einstellungen unter Datenschutz, Ortungsdienste.' : 'Standort nicht gefunden. Versuche es im Freien noch einmal.', 7000), { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
};
// Fenster an der Titelleiste nach oben ziehen (größer) oder nach unten (schließen)
{ let y0 = null; const l = $('#leiste'), f = $('#fenster');
  l.addEventListener('pointerdown', e => { if (e.target.closest('button') || B >= 700) return; y0 = e.clientY; l.setPointerCapture(e.pointerId); });
  l.addEventListener('pointermove', e => { if (y0 !== null) f.style.transform = `translateY(${Math.max(-24, e.clientY - y0)}px)`; });
  const ende = e => { if (y0 === null) return; const d = e.clientY - y0; y0 = null; f.style.transform = ''; if (e.type !== 'pointerup') return; if (d > 70) { if (f.classList.contains('gross') && jetzt && jetzt.typ === 'karte') { f.classList.remove('gross'); zeigeAufKarte(jetzt); } else schliesse(); } else if (d < -30) f.classList.add('gross'); };
  l.addEventListener('pointerup', ende); l.addEventListener('pointercancel', ende); }
// Bildschirmtastatur: Liste endet über der Tastatur
if (window.visualViewport) { const f = $('#fenster'), an = () => { const t = innerHeight - visualViewport.height - visualViewport.offsetTop; f.style.bottom = t > 120 && f.classList.contains('gross') ? t + 8 + 'px' : ''; if (t > 120) scrollTo(0, 0); }; visualViewport.addEventListener('resize', an); visualViewport.addEventListener('scroll', an); }

let gr; const neuGroesse = () => { clearTimeout(gr); gr = setTimeout(() => { groesse(); if (ort) ort.xy = W.pro(ort.reg, ort.lat, ort.lon); }, 60); };
addEventListener('resize', neuGroesse); addEventListener('orientationchange', neuGroesse);
document.addEventListener('visibilitychange', () => { schmutz = true; });

groesse(); requestAnimationFrame(takt);
if (document.fonts) Promise.all(['600 16px Overpass', '900 16px Overpass'].map(f => document.fonts.load(f))).then(() => { symbole.clear(); layoutKey = ''; schmutz = true; }).catch(() => {});
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
setTimeout(() => hinweis('Tippe auf einen Staat, eine Interstate oder einen Park.', 6000), 500);
})();
