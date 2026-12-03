// Camins de ferro: the railway network of Catalonia year by year, coloured by the company that owned each section.
// Data: window.BASE (outline, projection; base.js) and window.RAIL (companies, stations, sections, events; data.js).
(function () {
  'use strict';
  var B = window.BASE, R = window.RAIL;
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (id) { return document.getElementById(id); };
  var svg = $('map'), slider = $('slider');
  var MIN = 1848, TODAY = 2026;
  var MAX = Math.max(TODAY, (window.RAIL.sections || []).reduce(function (m, s) { return s.planned ? Math.max(m, s.opened) : m; }, TODAY));

  // ---------- projection ----------
  var proj = function (lat, lon) { return [(lon - B.proj.lon0) * B.proj.k * B.proj.c, (B.proj.lat1 - lat) * B.proj.k]; };

  // ---------- companies: colours ----------
  // known companies get a fixed colour; the rest take the next colour of a palette
  var FIXED = { renfe: '#6b2d84', fgc: '#f26722', mza: '#c8102e', norte: '#1f8a4c', tbf: '#1f5fbf', efe: '#7a6a58', feve: '#9a8f2a', cgfc: '#0f7d6e', fsb: '#3d57a8', fcc: '#4aa3df', adif: '#0b6e99', gif: '#e8a33d', 'tp-ferro': '#8c4fb5', lfp: '#7d3c98' };
  var PALETTE = ['#d98b00', '#8c4fb5', '#c2417a', '#5b7a1a', '#b5583a', '#9b6b2f', '#e0b100', '#6d6f8a', '#a6762b', '#7d3c98', '#b0306a', '#8a9a2a', '#d4704a', '#2f9e5a'];
  var comp = {}, pi = 0;
  (R.companies || []).forEach(function (c) {
    var k = c.id.toLowerCase();
    c.color = FIXED[k] || (/renfe/.test(k) ? FIXED.renfe : /fgc|generalitat/.test(k) ? FIXED.fgc : /mza/.test(k) ? FIXED.mza : /norte/.test(k) ? FIXED.norte : PALETTE[pi++ % PALETTE.length]);
    comp[c.id] = c;
  });
  var stn = {};
  (R.stations || []).forEach(function (s) { s.geo = proj(s.lat, s.lon); s.xy = s.geo; stn[s.id] = s; });
  // the network diagram (schema.js): the only view
  var SCH = window.makeSchema(B, R, proj);
  var mode = 'esquema';

  // colour by company (who owned it that year), by gauge or by electrification
  var GAUGES = {
    iberian: { name: 'Ample ibèric', note: '1.668 mm · la xarxa principal', color: '#d1495b', text: 'ample ibèric (1.668 mm)' },
    standard: { name: 'Ample internacional', note: '1.435 mm · alta velocitat, FGC del Vallès', color: '#2e86ab', text: 'ample internacional (1.435 mm)' },
    metre: { name: 'Via mètrica', note: '1.000 mm · FGC Llobregat–Anoia, carrilets', color: '#e09f3e', text: 'via mètrica (1.000 mm)' },
    narrow: { name: 'Via estreta de 750 mm', note: 'carrilets de Girona i del Berguedà', color: '#4f9d69', text: 'via estreta de 750 mm' }
  };
  var ELEC = {
    yes: { name: 'Electrificada', note: 'trens elèctrics', color: '#1f7ae0' },
    no: { name: 'Sense electrificar', note: 'vapor, després dièsel', color: '#9a6a44' }
  };
  var DIFF = {
    new: { name: 'Obert', color: '#2f9e44' },
    gone: { name: 'Tancat', color: '#e03131' },
    same: { name: 'Sense canvis', color: '#8d939c' }
  };
  var diffWin = 10;
  try { var dw = +localStorage.getItem('rail-diff-win'); if (dw === 1 || dw === 10 || dw === 25) diffWin = dw; } catch (err) {}
  var gaugeAt = function (sec, y) { return sec.gaugeBefore && y < sec.gaugeBefore.until ? sec.gaugeBefore.gauge : sec.gauge; };
  var colorBy = 'comp';
  try { var cb = localStorage.getItem('rail-color-by'); if (cb === 'gauge' || cb === 'elec' || cb === 'diff') colorBy = cb; } catch (err) {}
  var catAt = function (sec, y) {
    if (colorBy === 'gauge') return gaugeAt(sec, y);
    if (colorBy === 'elec') return sec.electrified != null && y >= sec.electrified ? 'yes' : 'no';
    return ownerAt(sec, y);
  };
  var catInfo = function (k) {
    if (colorBy === 'gauge') return GAUGES[k] || { name: k, color: '#888' };
    if (colorBy === 'elec') return ELEC[k];
    if (colorBy === 'diff') {
      var span = diffWin === 1 ? 'el ' + year : 'entre ' + (year - diffWin + 1) + ' i ' + year;
      return { name: DIFF[k].name, note: k === 'same' ? 'obert abans i encara obert' : span, color: DIFF[k].color };
    }
    var c = comp[k] || { name: k, color: '#888' };
    return { name: c.short || c.name, note: c.short && c.short !== c.name ? c.name : '', color: c.color };
  };
  var ownerAt = function (sec, y) {
    for (var i = 0; i < sec.owners.length; i++) {
      var o = sec.owners[i];
      if (y >= o.from && (o.to == null || y < o.to)) return o.company;
    }
    return sec.owners.length ? sec.owners[sec.owners.length - 1].company : null;
  };
  var hav = function (a, b) {
    var r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 12742 * Math.asin(Math.sqrt(h));
  };

  // ---------- map layers ----------
  var el = function (name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  var world = el('g', {}, svg);
  var landEl = el('path', { class: 'land' }, world);
  var seaEl = el('path', { class: 'sea' }, world);
  var borderEl = el('path', { class: 'border' }, world);
  var gSec = el('g', {}, world), gHit = el('g', {}, world), gStn = el('g', {}, world), gLbl = el('g', {}, world);

  var sections = (R.sections || []).filter(function (s) { return s.stations.every(function (id) { return stn[id]; }); });
  sections.forEach(function (s) {
    s.km = 0;
    for (var i = 1; i < s.stations.length; i++) s.km += hav(stn[s.stations[i - 1]], stn[s.stations[i]]);
    s.el = el('path', { class: 'sec' }, gSec);
    s.hit = el('path', { class: 'hit' }, gHit);
    s.hit.addEventListener('mouseenter', function (e) { hover(s, e); });
    s.hit.addEventListener('mousemove', function (e) { hover(s, e); });
    s.hit.addEventListener('mouseleave', function () { $('tip').hidden = true; });
    s.hit.addEventListener('click', function (e) { e.stopPropagation(); select(s); });
  });

  // ---------- today's Rodalies lines (an optional layer) ----------
  // Each line runs from station to station along the drawn sections that are open today on Iberian gauge (the track
  // Rodalies trains use): between the stations listed in rodalies.js the shortest way through that network is taken.
  var services = (function () {
    var at = function (pl, p) { // distance along the polyline of its point nearest to p
      var best = 0, bd = Infinity, acc = 0;
      for (var i = 1; i < pl.length; i++) {
        var a = pl[i - 1], b = pl[i], vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy), L2 = L * L || 1e-9;
        var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
        var d = Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
        if (d < bd - 1e-9) { bd = d; best = acc + t * L; }
        acc += L;
      }
      return best;
    };
    var slice = function (pl, t0, t1) { // the piece of the polyline between two distances along it
      var out = [], acc = 0, lo = Math.min(t0, t1), hi = Math.max(t0, t1);
      var pt = function (i, t) { var a = pl[i - 1], b = pl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]; };
      for (var i = 1; i < pl.length; i++) {
        var L = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
        if (acc + L >= lo && acc <= hi) {
          if (!out.length) out.push(pt(i, Math.max(0, lo - acc)));
          if (acc + L <= hi) out.push(pl[i].slice()); else { out.push(pt(i, hi - acc)); break; }
        }
        acc += L;
      }
      return t0 > t1 ? out.reverse() : out;
    };
    var adj = {};
    sections.forEach(function (s) {
      var open = s.opened <= TODAY && (s.closed == null || TODAY < s.closed) && !s.planned;
      if (!open || gaugeAt(s, TODAY) !== 'iberian' || !SCH.order[s.id] || !SCH.paths[s.id]) return;
      var pl = SCH.paths[s.id], ids = SCH.order[s.id].filter(function (id) { return SCH.pos[id] && stn[id]; });
      var ts = ids.map(function (id) { return at(pl, SCH.pos[id]); });
      for (var k = 1; k < ids.length; k++) {
        var a = ids[k - 1], b = ids[k], km = hav(stn[a], stn[b]), geo = slice(pl, ts[k - 1], ts[k]);
        (adj[a] = adj[a] || []).push({ to: b, w: km + 0.01, km: km, pts: geo });
        (adj[b] = adj[b] || []).push({ to: a, w: km + 0.01, km: km, pts: geo.slice().reverse() });
      }
    });
    var path = function (from, to) { // Dijkstra
      var dist = {}, prev = {}, done = {}, q = [from];
      dist[from] = 0;
      while (q.length) {
        q.sort(function (x, y) { return dist[x] - dist[y]; });
        var u = q.shift();
        if (done[u]) continue;
        done[u] = 1;
        if (u === to) break;
        (adj[u] || []).forEach(function (e) {
          var nd = dist[u] + e.w;
          if (dist[e.to] == null || nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = { from: u, e: e }; q.push(e.to); }
        });
      }
      if (dist[to] == null) return null;
      var steps = [];
      for (var v = to; v !== from; v = prev[v].from) steps.unshift(prev[v]);
      return steps;
    };
    var out = [];
    (window.RODALIES || []).forEach(function (line) {
      line.km = 0; line.stops = {}; line.ends = {};
      line.routes.forEach(function (via, r) {
        var pts = [], push = function () { if (pts.length > 1) out.push({ id: line.id + ':' + r + ':' + out.length, line: line, cat: line.id, pts: pts }); pts = []; };
        line.ends[via[0]] = 1; line.ends[via[via.length - 1]] = 1;
        for (var k = 1; k < via.length; k++) {
          var st = path(via[k - 1], via[k]);
          if (!st) { push(); continue; }
          st.forEach(function (x) {
            line.stops[x.from] = 1; line.stops[x.e.to] = 1; line.km += x.e.km;
            x.e.pts.forEach(function (p) { var l = pts[pts.length - 1]; if (!l || Math.abs(l[0] - p[0]) > 1e-6 || Math.abs(l[1] - p[1]) > 1e-6) pts.push(p); });
          });
        }
        push();
      });
    });
    out.forEach(function (s) {
      s.el = el('path', { class: 'sec svc', stroke: s.line.color }, gSec);
      s.el.style.strokeLinejoin = 'miter';
      s.el.style.display = 'none';
      s.hit = el('path', { class: 'hit', d: 'M' + s.pts.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L') }, gHit);
      s.hit.style.display = 'none';
      s.hit.addEventListener('mouseenter', function (e) { hoverSvc(s.line, e); });
      s.hit.addEventListener('mousemove', function (e) { hoverSvc(s.line, e); });
      s.hit.addEventListener('mouseleave', function () { $('tip').hidden = true; });
      s.hit.addEventListener('click', function (e) { e.stopPropagation(); });
    });
    return out;
  })();
  var rodOn = false;

  // station importance: how many sections end there over the whole history
  var deg = {};
  sections.forEach(function (s) {
    s.stations.forEach(function (id, i) { deg[id] = (deg[id] || 0) + (i === 0 || i === s.stations.length - 1 ? 2 : 1); });
    (s.halts || []).forEach(function (id) { if (stn[id] && !(id in deg)) deg[id] = 0; });
  });
  var MOBILE = window.matchMedia('(max-width: 820px)');
  var L1 = ['barcelona-franca', 'lleida', 'girona', 'tarragona', 'reus', 'manresa', 'vic', 'figueres', 'tortosa', 'ripoll', 'puigcerda', 'igualada', 'olot', 'la-pobla-de-segur', 'portbou', 'mora-la-nova', 'cervera', 'palamos'];
  var L2 = ['mataro', 'sabadell', 'terrassa', 'granollers', 'vilanova', 'valls', 'vilafranca', 'martorell', 'berga', 'balaguer', 'sant-feliu-de-guixols', 'banyoles', 'blanes', 'macanet-massanes', 'sant-vicenc-de-calders', 'montblanc', 'salou', 'la-cava', 'amposta', 'sant-joan-de-les-abadesses', 'guardiola-de-bergueda', 'caldes-de-montbui', 'suria', 'mollerussa', 'tarrega', 'flix', 'ulldecona', 'la-tor-de-querol', 'sarria', 'sant-cugat', 'barcelona-nord', 'barcelona-sants', 'placa-catalunya', 'magoria', 'placa-espanya', 'clot', 'gracia', 'sant-andreu-arenal'];
  var LEVEL = {};
  L1.forEach(function (id) { LEVEL[id] = 1; });
  L2.forEach(function (id) { LEVEL[id] = 2; });
  var SHORT = { 'barcelona-franca': 'Barcelona' }; // at the scale of the whole country, one Barcelona
  var stnEls = {};
  Object.keys(deg).forEach(function (id) {
    var s = stn[id];
    var lv = LEVEL[id] || (deg[id] ? 3 : 4), big = lv === 1; // 4: today's stations along a line
    stnEls[id] = {
      lv: lv,
      dot: el('circle', { class: 'stn' + (lv === 4 ? ' halt' : '') }, gStn),
      lbl: el('text', { class: 'lbl' + (big ? ' big' : '') }, gLbl),
      big: big,
    };
    stnEls[id].lbl.textContent = s.name;
  });

  // ---------- view: pan and zoom (viewBox) ----------
  // room below for the timeline bar that floats over the bottom of the map
  var home, vb;
  // draw everything for the current mode: station positions, line paths, the outline and the home view
  function layout() {
    Object.keys(stn).forEach(function (id) { var s = stn[id]; s.xy = mode === 'esquema' && SCH.pos[id] ? SCH.pos[id] : s.geo; });
    sections.forEach(function (s) {
      var pts = mode === 'esquema' && SCH.paths[s.id] ? SCH.paths[s.id] : s.stations.map(function (id) { return stn[id].geo; });
      s.pts = pts;
      var len = 0;
      for (var j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      s.hit.setAttribute('d', toD(pts));
      s.el.style.setProperty('--len', len.toFixed(0));
      s.el.style.strokeLinejoin = mode === 'esquema' ? 'miter' : 'round';
    });
    Object.keys(stnEls).forEach(function (id) { stnEls[id].dot.setAttribute('cx', stn[id].xy[0]); stnEls[id].dot.setAttribute('cy', stn[id].xy[1]); });
    seaEl.setAttribute('d', SCH.sea);
    landEl.setAttribute('d', SCH.land);
    borderEl.setAttribute('d', SCH.border);
    var bx = mode === 'esquema' ? SCH.box : { x: 0, y: 0, w: B.w, h: B.h };
    // room below for the timeline bar that floats over the bottom of the map
    home = { x: bx.x - 10, y: bx.y - 10, w: bx.w + 20, h: bx.h + 20 + bx.h * 0.14 };
    vb = Object.assign({}, home);
    lastW = -1;
  }

  // ---------- lines side by side ----------
  // Where several visible sections run along the same stretch, each is drawn beside the others (like the classic
  // railway maps) instead of on top: every straight piece is shifted sideways by its slot in the bundle, and the
  // shifted pieces are joined at their corners (or with a short step where the bundle changes).
  var toD = function (pts) { return 'M' + pts.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L'); };
  // corners cut in 45° steps, like an octagon: a 45° turn stays a plain corner, a 90° turn becomes two 45° turns,
  // a 135° turn three. The lines of a bundle cut their corners around one centre, the inner ones tighter.
  var R0 = 30, H = Math.tan(Math.PI / 8); // octagon of inradius r: sides of 2·r·H
  var rot45 = function (u, sg) { var c = Math.SQRT1_2; return [u[0] * c - sg * u[1] * c, sg * u[0] * c + u[1] * c]; };
  var rounded = function (pts, turn, w) {
    var f = function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); };
    var d = 'M' + f(pts[0]), n = pts.length;
    for (var i = 1; i < n - 1; i++) {
      var a = pts[i - 1], v = pts[i], b = pts[i + 1];
      var l1 = Math.hypot(v[0] - a[0], v[1] - a[1]), l2 = Math.hypot(b[0] - v[0], b[1] - v[1]);
      if (l1 < 1e-6 || l2 < 1e-6) continue;
      var u1 = [(v[0] - a[0]) / l1, (v[1] - a[1]) / l1], u2 = [(b[0] - v[0]) / l2, (b[1] - v[1]) / l2];
      var th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))), k = Math.round(th / (Math.PI / 4));
      if (k < 2 || k > 3 || Math.abs(th - k * Math.PI / 4) > 0.05) { d += 'L' + f(v); continue; } // 45° (or odd): a corner
      var sg = u1[0] * u2[1] - u1[1] * u2[0] > 0 ? 1 : -1, tc = turn[i];
      var r = Math.max(w * 0.6, R0 - (tc ? tc.o * tc.s : 0)), h = r * H;
      // the steps: half a side along u1, full sides turning 45° each time, half a side along u2
      var ms = [], m = u1;
      for (var q = 1; q < k; q++) { m = rot45(m, sg); ms.push(m); }
      var Q = [h * (u1[0] + u2[0]), h * (u1[1] + u2[1])];
      ms.forEach(function (mm) { Q[0] += 2 * h * mm[0]; Q[1] += 2 * h * mm[1]; });
      var su = Math.hypot(u1[0] + u2[0], u1[1] + u2[1]), T = Math.hypot(Q[0], Q[1]) / su;
      var room = Math.min(l1 * (i === 1 ? 0.9 : 0.5), l2 * (i === n - 2 ? 0.9 : 0.5)), sc = T > room ? room / T : 1;
      var p = [v[0] - u1[0] * T * sc + u1[0] * h * sc, v[1] - u1[1] * T * sc + u1[1] * h * sc];
      d += 'L' + f(p);
      ms.forEach(function (mm) { p = [p[0] + 2 * h * sc * mm[0], p[1] + 2 * h * sc * mm[1]]; d += 'L' + f(p); });
    }
    return d + 'L' + f(pts[n - 1]);
  };
  var lastW = -1, bundlesDirty = true;
  function draw(w) {
    if (w === lastW && !bundlesDirty) return;
    lastW = w; bundlesDirty = false;
    var key = function (a, b) {
      var ka = a[0].toFixed(1) + ',' + a[1].toFixed(1), kb = b[0].toFixed(1) + ',' + b[1].toFixed(1);
      return ka < kb ? [ka + '|' + kb, false] : [kb + '|' + ka, true];
    };
    var groups = {};
    var vis = (rodOn ? services : sections).filter(function (s) { return s.vis; });
    // lines that share only part of a stretch: split each piece where a point of another line lies on it
    var allPts = [];
    vis.forEach(function (s) { s.pts.forEach(function (p) { allPts.push(p); }); });
    vis.forEach(function (s) {
      var out = [s.pts[0]];
      for (var i = 1; i < s.pts.length; i++) {
        var a = s.pts[i - 1], b = s.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        var cuts = [];
        if (L2 > 1e-9) allPts.forEach(function (q) {
          var t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2;
          if (t <= 1e-6 || t >= 1 - 1e-6) return;
          if (Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / Math.sqrt(L2) < 0.05) cuts.push(t);
        });
        cuts.sort(function (x, y) { return x - y; }).forEach(function (t, k) {
          if (k && t - cuts[k - 1] < 1e-6) return;
          out.push([a[0] + dx * t, a[1] + dy * t]);
        });
        out.push(b);
      }
      s.spts = out;
    });
    // a stable order inside a bundle: by company, then by section
    vis.sort(function (a, b) { return (a.cat || '').localeCompare(b.cat || '') || a.id.localeCompare(b.id); });
    vis.forEach(function (s) {
      for (var i = 1; i < s.spts.length; i++) {
        var k = key(s.spts[i - 1], s.spts[i])[0];
        (groups[k] || (groups[k] = [])).push(s);
      }
    });
    var gap = w * 1.08;
    vis.forEach(function (s) {
      var P = s.spts, offs = [];
      for (var i = 1; i < P.length; i++) {
        var kk = key(P[i - 1], P[i]), g = groups[kk[0]], n = g.length;
        var o = (g.indexOf(s) - (n - 1) / 2) * gap;
        // the side is taken from the bundle's own direction, so all its lines agree
        var dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dy) || 1;
        var nx = -dy / L, ny = dx / L;
        if (kk[1]) o = -o;
        offs.push([nx * o, ny * o, o]);
      }
      var out = [], turn = []; // turn: for each corner, the offset of this line and the side it turns to
      for (var j = 0; j < P.length; j++) {
        var oin = offs[j - 1], oout = offs[j];
        if (!oin) { out.push([P[j][0] + oout[0], P[j][1] + oout[1]]); turn.push(null); continue; }
        if (!oout) { out.push([P[j][0] + oin[0], P[j][1] + oin[1]]); turn.push(null); continue; }
        var cr = (P[j][0] - P[j - 1][0]) * (P[j + 1][1] - P[j][1]) - (P[j][1] - P[j - 1][1]) * (P[j + 1][0] - P[j][0]);
        var tn = { o: (oin[2] + oout[2]) / 2, s: cr > 1e-9 ? 1 : cr < -1e-9 ? -1 : 0 };
        // corner: where the two shifted pieces meet; if they are parallel or the corner is too sharp, a short step
        var a1 = [P[j - 1][0] + oin[0], P[j - 1][1] + oin[1]], a2 = [P[j][0] + oin[0], P[j][1] + oin[1]];
        var b1 = [P[j][0] + oout[0], P[j][1] + oout[1]], b2 = [P[j + 1][0] + oout[0], P[j + 1][1] + oout[1]];
        var d1x = a2[0] - a1[0], d1y = a2[1] - a1[1], d2x = b2[0] - b1[0], d2y = b2[1] - b1[1];
        var den = d1x * d2y - d1y * d2x;
        if (Math.abs(den) > 1e-9) {
          var t = ((b1[0] - a1[0]) * d2y - (b1[1] - a1[1]) * d2x) / den;
          var X = [a1[0] + d1x * t, a1[1] + d1y * t];
          if (Math.hypot(X[0] - P[j][0], X[1] - P[j][1]) < Math.max(Math.abs(oin[2]), Math.abs(oout[2])) * 3 + 1e-6) { out.push(X); turn.push(tn); continue; }
        }
        out.push(a2); turn.push(null);
        if (Math.hypot(a2[0] - b1[0], a2[1] - b1[1]) > 1e-6) { out.push(b1); turn.push(null); }
      }
      s.el.setAttribute('d', mode === 'esquema' ? rounded(out, turn, w) : toD(out));
    });
  }
  layout();
  // a box with the aspect of the element: widened on the short side
  var fitBox = function (b) {
    var r = svg.getBoundingClientRect(), o = Object.assign({}, b);
    if (!r.width || !r.height) return o;
    var a = r.width / r.height;
    if (a > o.w / o.h) { var nw = o.h * a; o.x -= (nw - o.w) / 2; o.w = nw; } else { var nh = o.w / a; o.y -= (nh - o.h) / 2; o.h = nh; }
    return o;
  };
  var fit = function () { vb = fitBox(vb); };
  // the view never leaves the map: no zooming out past the whole of it, no dragging beyond its edges
  var clampView = function () {
    var lim = fitBox(home);
    if (vb.w >= lim.w - 1e-6) { vb = lim; return; }
    vb.x = Math.min(Math.max(vb.x, lim.x), lim.x + lim.w - vb.w);
    vb.y = Math.min(Math.max(vb.y, lim.y), lim.y + lim.h - vb.h);
  };
  var scale = function () { var r = svg.getBoundingClientRect(); return r.width / vb.w; }; // px per map unit
  var apply = function () {
    clampView();
    svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h);
    var k = scale(), z = 1 / k; // one screen pixel in map units
    var w = (MOBILE.matches ? Math.min(6, Math.max(3, 3 * Math.sqrt(k))) : Math.min(10, Math.max(5, 5 * Math.sqrt(k)))) * z;
    gSec.querySelectorAll('.sec').forEach(function (p) { p.style.strokeWidth = w.toFixed(3); });
    draw(+w.toFixed(4));
    borderEl.style.strokeWidth = (1.4 * z).toFixed(3);
    borderEl.style.strokeDasharray = (6 * z).toFixed(3) + ' ' + (4 * z).toFixed(3);
    gSec.querySelectorAll('.sec.planned').forEach(function (p) { p.style.strokeDasharray = (w * 1.4).toFixed(3) + ' ' + (w * 0.9).toFixed(3); });
    gHit.querySelectorAll('.hit').forEach(function (p) { p.style.strokeWidth = (14 * z).toFixed(3); });
    placeLabels(z, w);
  };
  // Station names: every open station gets one where it fits. In order of importance (main towns, junctions, the
  // rest, today's stations along the lines) each name tries the right, the left, above and below its station and
  // takes the first place that overlaps no name already placed. On phones only the main towns get names, and the
  // stations along the lines are not drawn.
  var labelsKey = '';
  function placeLabels(z, w) {
    var key = z.toFixed(5) + (MOBILE.matches ? 'm' : 'd');
    if (key === labelsKey) return;
    labelsKey = key;
    var rel = vb.w ? home.w / vb.w : 1, mob = MOBILE.matches;
    var fs = (mob ? 11 : 11.5) * z, boxes = [];
    var ids = Object.keys(stnEls).filter(function (id) { return stnEls[id].on; });
    ids.sort(function (a, b) { return stnEls[a].lv - stnEls[b].lv || (deg[b] || 0) - (deg[a] || 0); });
    var hit = function (b) { for (var i = 0; i < boxes.length; i++) { var o = boxes[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true; } return false; };
    Object.keys(stnEls).forEach(function (id) { var e = stnEls[id]; e.lbl.style.display = 'none'; e.dot.style.display = 'none'; });
    ids.forEach(function (id) {
      var e = stnEls[id], p = stn[id].xy, halt = e.lv === 4;
      var few = !$('all-stations').checked && !e.term && (halt || e.lv > 2);
      if (few) return; // the switch off: only the main towns and the ends of the lines
      if (mob && (halt || (e.lv > 2 && rel < 2.5 && !e.term) || (e.lv > 1 && rel < 1.4))) { if (e.lv <= 2) { e.dot.style.display = ''; sizeDot(e, z, w); } return; }
      e.dot.style.display = '';
      sizeDot(e, z, w);
      var name = SHORT[id] && rel < 1.6 ? SHORT[id] : stn[id].name;
      var f = e.big ? fs * 1.12 : halt ? fs * 0.92 : fs, tw = name.length * f * 0.55, th = f * 1.05, g = w * 0.9 + 3 * z;
      var cands = [[g, -th * 0.3, 'start'], [-g, -th * 0.3, 'end'], [0, -g - th * 0.25, 'middle'], [0, g + th * 0.95, 'middle']];
      for (var c = 0; c < cands.length; c++) {
        var dx = cands[c][0], dy = cands[c][1], an = cands[c][2];
        var x0 = an === 'start' ? p[0] + dx : an === 'end' ? p[0] + dx - tw : p[0] - tw / 2;
        var y1 = p[1] + dy + th * 0.35, b = [x0 - z, y1 - th, x0 + tw + z, y1 + z];
        if (hit(b)) continue;
        boxes.push(b);
        e.lbl.textContent = name;
        e.lbl.setAttribute('x', (an === 'middle' ? p[0] : p[0] + dx).toFixed(2));
        e.lbl.setAttribute('y', (p[1] + dy + th * 0.35).toFixed(2));
        e.lbl.setAttribute('text-anchor', an);
        e.lbl.setAttribute('font-size', f.toFixed(3));
        e.lbl.style.strokeWidth = 3 * z;
        e.lbl.style.display = '';
        return;
      }
    });
  }
  function sizeDot(e, z, w) {
    e.dot.setAttribute('r', (e.lv === 4 ? w * 0.34 : e.big ? w * 0.62 : w * 0.5).toFixed(3));
    e.dot.style.strokeWidth = (e.lv === 4 ? w * 0.22 : w * 0.3).toFixed(3);
  }
  MOBILE.addEventListener && MOBILE.addEventListener('change', function () { labelsKey = ''; apply(); });
  var zoomAt = function (f, cx, cy) {
    var r = svg.getBoundingClientRect();
    var mx = vb.x + ((cx - r.left) / r.width) * vb.w, my = vb.y + ((cy - r.top) / r.height) * vb.h;
    var nw = Math.max(40, vb.w / f), k = nw / vb.w;
    vb.x = mx - (mx - vb.x) * k; vb.y = my - (my - vb.y) * k; vb.w = nw; vb.h *= k;
    apply();
  };
  svg.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  var ptrs = new Map(), last = null, moved = 0;
  // the pointer is captured only once it really drags, so a plain click still reaches the line under it
  svg.addEventListener('pointerdown', function (e) { ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
  svg.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId)) return;
    var prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    var r = svg.getBoundingClientRect();
    if (ptrs.size === 1) {
      var dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4 && !svg.hasPointerCapture(e.pointerId)) { svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); }
      vb.x -= (dx / r.width) * vb.w; vb.y -= (dy / r.height) * vb.h;
      apply();
    } else if (ptrs.size === 2) {
      var p = Array.from(ptrs.values()), d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
      if (last) zoomAt(d / last, (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
      last = d; moved += 10;
    }
  });
  var up = function (e) { ptrs.delete(e.pointerId); if (ptrs.size < 2) last = null; if (!ptrs.size) svg.classList.remove('drag'); };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('click', function () { if (moved < 6) select(null); });
  document.querySelector('.zoom').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var r = svg.getBoundingClientRect();
    if (b.dataset.z === 'home') { vb = Object.assign({}, home); fit(); apply(); }
    else zoomAt(b.dataset.z === 'in' ? 1.6 : 1 / 1.6, r.left + r.width / 2, r.top + r.height / 2);
  });
  window.addEventListener('resize', function () { fit(); apply(); });

  // ---------- year ----------
  var year = MIN, prevOpen = new Set(), selected = null, hl = null;
  var events = (R.events || []).slice().sort(function (a, b) { return a.year - b.year; }), evDots = {};
  var fmt = function (n) { return new Intl.NumberFormat('ca').format(Math.round(n)); };
  function render() {
    $('year').textContent = year;
    slider.style.setProperty('--f', ((year - MIN) / (MAX - MIN)).toFixed(4));
    Object.keys(evDots).forEach(function (y) { evDots[y].classList.toggle('past', +y <= year); evDots[y].classList.toggle('now', +y === year); });
    document.querySelectorAll('.step').forEach(function (b) { b.disabled = +b.dataset.step < 0 ? year <= MIN : year >= MAX; });
    document.body.classList.toggle('future', year > TODAY);
    if (rodOn && year !== TODAY) { rodOn = false; $('rodalies').checked = false; hl = null; } // another year: back to the history
    document.body.classList.toggle('rod', rodOn);
    var showClosed = $('show-closed').checked, km = {}, total = 0, planned = 0, openNow = new Set();
    var onStn = {}, ends = {}, through = {};
    sections.forEach(function (s) {
      var open = s.opened <= year && (s.closed == null || year < s.closed);
      var gone = s.closed != null && year >= s.closed;
      // what changed: opened or closed in the last diffWin years (up to this one)
      var from = year - diffWin, closedIn = colorBy === 'diff' && s.closed != null && s.closed > from && s.closed <= year;
      var visible = !rodOn && (open || (gone && showClosed) || closedIn);
      if (s.vis !== visible) bundlesDirty = true;
      s.vis = visible;
      s.el.style.display = visible ? '' : 'none';
      s.hit.style.display = visible ? '' : 'none';
      if (!visible) return;
      var yc = Math.min(year, gone ? s.closed - 1 : year);
      var c = colorBy === 'diff' ? (closedIn ? 'gone' : open && s.opened > from ? 'new' : 'same') : catAt(s, yc);
      if (s.cat !== c) bundlesDirty = true;
      s.cat = c;
      s.el.classList.toggle('planned', !!s.planned);
      s.el.setAttribute('stroke', catInfo(c).color);
      s.el.classList.toggle('closed', !open && !closedIn);
      s.el.classList.toggle('same', c === 'same' && colorBy === 'diff');
      s.el.classList.toggle('dim', !!hl && c !== hl);
      if (open && !s.planned) (s.halts || []).forEach(function (id) { onStn[id] = 1; });
      if (open) s.stations.forEach(function (id, i) { if (i === 0 || i === s.stations.length - 1) ends[id] = (ends[id] || 0) + 1; else through[id] = 1; });
      if (closedIn) km.gone = (km.gone || 0) + s.km;
      if (open && s.planned) { planned += s.km; s.stations.forEach(function (id) { onStn[id] = 1; }); }
      else if (open) {
        openNow.add(s.id);
        km[c] = (km[c] || 0) + s.km; total += s.km;
        s.stations.forEach(function (id) { onStn[id] = 1; });
        if (!prevOpen.has(s.id) && prevOpen.size) { s.el.classList.remove('new'); void s.el.getBBox(); s.el.classList.add('new'); }
      }
    });
    prevOpen = rodOn ? new Set() : openNow;
    services.forEach(function (s) {
      if (s.vis !== rodOn) bundlesDirty = true;
      s.vis = rodOn;
      s.el.style.display = s.hit.style.display = rodOn ? '' : 'none';
      s.el.classList.toggle('dim', !!hl && s.cat !== hl);
    });
    if (rodOn) { // only the stations the lines call at; the line ends count as termini
      onStn = {}; ends = {}; through = {};
      (window.RODALIES || []).forEach(function (line) {
        Object.keys(line.stops).forEach(function (id) { onStn[id] = 1; if (line.ends[id]) ends[id] = (ends[id] || 0) + 1; else through[id] = 1; });
      });
    }
    labelsKey = '';
    Object.keys(stnEls).forEach(function (id) {
      var e = stnEls[id];
      e.on = !!onStn[id];
      e.term = ends[id] === 1 && !through[id];
    });
    if (rodOn) return renderRod(onStn);
    $('totals').innerHTML = '<b>' + fmt(total) + ' km</b><br>' + openNow.size + ' trams oberts' + (planned ? '<br><span class="fut">+ ' + fmt(planned) + ' km previstos</span>' : '');
    var ev = null;
    for (var i = 0; i < events.length; i++) if (events[i].year <= year) ev = events[i];
    $('event').innerHTML = ev ? (ev.year === year ? '' : '<small>' + ev.year + ' · </small>') + escapeHtml(ev.text) : '';
    // legend: what each colour means this year, with its length (companies by length, the rest in their own order)
    var order = colorBy === 'gauge' ? Object.keys(GAUGES) : colorBy === 'elec' ? Object.keys(ELEC) : colorBy === 'diff' ? Object.keys(DIFF) : null;
    var ids = order ? order.filter(function (k) { return km[k]; }) : Object.keys(km).sort(function (a, b) { return km[b] - km[a]; });
    $('legend-title').textContent = colorBy === 'gauge' ? 'Ample de via' : colorBy === 'elec' ? 'Electrificació' : colorBy === 'diff' ? 'Què ha canviat' : 'Companyies';
    $('period').hidden = colorBy !== 'diff';
    $('legend').innerHTML = ids.length ? ids.map(function (id) {
      var c = catInfo(id);
      return '<li data-c="' + id + '"' + (hl === id ? ' class="on"' : '') + '><i style="background:' + c.color + '"></i><span class="nm">' + escapeHtml(c.name) + (c.note ? '<small>' + escapeHtml(c.note) + '</small>' : '') + '</span><span class="km">' + fmt(km[id]) + ' km</span></li>';
    }).join('') : '<span class="empty">Encara no hi ha cap línia.</span>';
    apply();
    if (selected) showInfo(selected);
  }
  // the legend and totals of the Rodalies layer: one entry per line, with its badge, ends and length
  function renderRod(onStn) {
    var lines = window.RODALIES || [];
    $('totals').innerHTML = '<b>' + lines.length + ' línies de Rodalies</b><br>' + Object.keys(onStn).length + ' estacions';
    $('event').innerHTML = 'Les línies d\'avui sobre la xarxa: el traçat és el de l\'esquema, no el recorregut exacte de cada tren.';
    $('legend-title').textContent = 'Rodalies (avui)';
    $('legend').innerHTML = lines.map(function (l) {
      return '<li data-c="' + l.id + '"' + (hl === l.id ? ' class="on"' : '') + '><b class="rl" style="background:' + l.color + ';color:' + (lum(l.color) > 0.6 ? '#1d1d1f' : '#fff') + '">' + escapeHtml(l.id) + '</b><span class="nm">' + escapeHtml(l.name) + (l.via ? '<small>' + escapeHtml(l.via) + '</small>' : '') + '</span><span class="km">' + fmt(l.km) + ' km</span></li>';
    }).join('');
    apply();
    if (selected) select(null);
  }
  var lum = function (hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  function hoverSvc(line, e) {
    var r = svg.parentNode.getBoundingClientRect(), t = $('tip');
    t.innerHTML = '<b>' + escapeHtml(line.id) + '</b><span>' + escapeHtml(line.name) + '</span>' + (line.via ? '<br>' + escapeHtml(line.via) : '');
    t.hidden = false;
    var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
    if (x + 290 > r.width) x = e.clientX - r.left - 290;
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function escapeHtml(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  $('legend').addEventListener('mouseover', function (e) { var li = e.target.closest('li'); if (li) { hl = li.dataset.c; render(); } });
  $('legend').addEventListener('mouseleave', function () { hl = null; render(); });
  $('show-closed').addEventListener('change', render);
  // the Rodalies layer shows today: turning it on goes to today, choosing another year turns it off
  $('rodalies').addEventListener('change', function () {
    rodOn = this.checked; hl = null; stop();
    if (rodOn) { year = TODAY; slider.value = year; try { history.replaceState(null, '', '#' + year); } catch (err) {} }
    bundlesDirty = true; render();
  });
  var setColorBy = function (by) {
    colorBy = by; hl = null;
    try { localStorage.setItem('rail-color-by', by); } catch (err) {}
    document.querySelectorAll('.colorby button[data-by]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.by === by ? 'true' : 'false'); });
    render();
  };
  document.querySelectorAll('.colorby button[data-by]').forEach(function (b) {
    b.addEventListener('click', function () { setColorBy(b.dataset.by); });
    b.setAttribute('aria-pressed', b.dataset.by === colorBy ? 'true' : 'false');
  });
  var setWin = function (n) {
    diffWin = n;
    try { localStorage.setItem('rail-diff-win', n); } catch (err) {}
    document.querySelectorAll('#period button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.win === n ? 'true' : 'false'); });
  };
  document.querySelectorAll('#period button').forEach(function (b) { b.addEventListener('click', function () { setWin(+b.dataset.win); bundlesDirty = true; render(); }); });
  setWin(diffWin);
  // stations: all of them, or only the main ones and the termini (remembered on this device; phones start with few)
  try { var keep = localStorage.getItem('rail-all-stations'); if (keep != null) $('all-stations').checked = keep === '1'; else if (MOBILE.matches) $('all-stations').checked = false; } catch (err) { if (MOBILE.matches) $('all-stations').checked = false; }
  $('all-stations').addEventListener('change', function () { try { localStorage.setItem('rail-all-stations', this.checked ? '1' : '0'); } catch (err) {} labelsKey = ''; apply(); });

  // ---------- details ----------
  function hover(s, e) {
    var r = svg.parentNode.getBoundingClientRect(), t = $('tip');
    var c = comp[ownerAt(s, year)];
    t.innerHTML = '<b>' + escapeHtml(s.line) + '</b><span>' + escapeHtml(stn[s.stations[0]].name + ' – ' + stn[s.stations[s.stations.length - 1]].name) + ' · ' + (s.planned ? 'previst ' : '') + s.opened + (s.closed ? '–' + s.closed : '') + '</span><br>' + (c ? escapeHtml(c.name) : '');
    t.hidden = false;
    var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
    if (x + 290 > r.width) x = e.clientX - r.left - 290;
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function showInfo(s) {
    var box = $('info'), from = stn[s.stations[0]].name, to = stn[s.stations[s.stations.length - 1]].name;
    box.innerHTML = '<button class="close" type="button" aria-label="Tanca">×</button><h3>' + escapeHtml(s.line) + '</h3>'
      + '<p>' + escapeHtml(from + ' – ' + to) + ' · ' + fmt(s.km) + ' km · ' + (GAUGES[gaugeAt(s, year)] || { text: '' }).text + (s.gaugeBefore ? ' (' + GAUGES[s.gaugeBefore.gauge].text + ' fins al ' + s.gaugeBefore.until + ')' : '') + '</p>'
      + (s.planned ? '<p><b>Previst per al ' + s.opened + '</b> · ' + escapeHtml(s.status || 'projectat') + '</p>' : '<p>Obert el ' + s.opened + (s.closed ? ', tancat el ' + s.closed : '') + (s.electrified ? ', electrificat el ' + s.electrified : '') + '.</p>')
      + (s.note ? '<p>' + escapeHtml(s.note) + '</p>' : '')
      + '<ol>' + s.owners.map(function (o) {
        var c = comp[o.company] || { name: o.company, color: '#888' };
        return '<li><i style="background:' + c.color + '"></i><span>' + o.from + (o.to ? '–' + o.to : '–') + '</span>' + escapeHtml(c.name) + '</li>';
      }).join('') + '</ol>';
    box.hidden = false;
    box.querySelector('.close').addEventListener('click', function () { select(null); });
  }
  function select(s) {
    selected = s;
    sections.forEach(function (x) { x.el.style.filter = s && x !== s ? 'saturate(.35) opacity(.55)' : ''; });
    if (s) showInfo(s); else $('info').hidden = true;
  }

  // ---------- timeline ----------
  var ticks = $('ticks');
  slider.max = MAX;
  for (var y = 1850; y <= MAX; y += 10) {
    var sp = document.createElement('span');
    sp.style.left = ((y - MIN) / (MAX - MIN) * 100) + '%';
    sp.className = 'mark';
    // no year next to "avui", which sits in the same row
    sp.textContent = Math.abs(y - TODAY) >= 9 && (y % 50 === 0 || (window.innerWidth > 1100 && y % 20 === 0)) ? y : '';
    ticks.appendChild(sp);
  }
  // the milestones as dots above the slider: pointing at one shows it, a click (or tap) goes to its year
  var evRow = $('evts'), evTip = $('evtip'), evTimer = 0;
  events.forEach(function (ev) {
    var d = document.createElement('span');
    d.className = 'ev';
    d.style.left = ((ev.year - MIN) / (MAX - MIN) * 100) + '%';
    evRow.appendChild(d);
    evDots[ev.year] = d;
  });
  var evNear = function (clientX) { // the milestone nearest to the pointer, if it is close
    var r = evRow.getBoundingClientRect(), best = null, bd = Infinity;
    events.forEach(function (ev) {
      var x = r.left + (ev.year - MIN) / (MAX - MIN) * r.width, dd = Math.abs(clientX - x);
      if (dd < bd) { bd = dd; best = ev; }
    });
    return bd <= 10 ? best : null;
  };
  var showEv = function (ev) {
    Object.keys(evDots).forEach(function (y) { evDots[y].classList.toggle('hot', !!ev && +y === ev.year); });
    if (!ev) { evTip.hidden = true; return; }
    evTip.innerHTML = '<b>' + ev.year + '</b> ' + escapeHtml(ev.text);
    evTip.hidden = false;
    var st = evRow.closest('.stage').getBoundingClientRect(), r = evRow.getBoundingClientRect();
    var x = r.left + (ev.year - MIN) / (MAX - MIN) * r.width - st.left, w = evTip.offsetWidth;
    evTip.style.left = Math.max(8, Math.min(st.width - w - 8, x - w / 2)) + 'px';
    evTip.style.bottom = (st.bottom - r.top + 8) + 'px';
  };
  var slideWrap = evRow.parentNode;
  slideWrap.addEventListener('mousemove', function (e) { var r = evRow.getBoundingClientRect(); showEv(e.clientY < r.bottom + 4 ? evNear(e.clientX) : null); });
  slideWrap.addEventListener('mouseleave', function () { showEv(null); });
  evRow.addEventListener('click', function (e) {
    var ev = evNear(e.clientX);
    if (!ev) return;
    stop(); year = ev.year; slider.value = year; render(); showEv(ev);
    clearTimeout(evTimer); evTimer = setTimeout(function () { showEv(null); }, 3500); // on a phone nothing else hides it
    try { history.replaceState(null, '', '#' + year); } catch (err) {}
  });
  var today = document.createElement('span');
  today.className = 'today';
  today.style.left = ((TODAY - MIN) / (MAX - MIN) * 100) + '%';
  today.textContent = 'avui';
  ticks.appendChild(today);
  slider.addEventListener('input', function () { year = +slider.value; stop(); render(); try { history.replaceState(null, '', '#' + year); } catch (e) {} });
  var timer = null;
  function stop() { if (timer) { clearInterval(timer); timer = null; $('play-icon').setAttribute('d', 'M4 2.5v11l9-5.5z'); $('play').setAttribute('aria-label', 'Reprodueix'); } }
  $('play').addEventListener('click', function () {
    if (timer) return stop();
    if (year >= MAX) year = MIN;
    $('play-icon').setAttribute('d', 'M4 2.5h3v11H4zM9 2.5h3v11H9z');
    $('play').setAttribute('aria-label', 'Atura');
    timer = setInterval(function () {
      year++; slider.value = year; render();
      if (year >= MAX) stop();
    }, 450);
  });
  // one year back or forward: the arrows by the slider and the arrow keys
  var stepYear = function (n) {
    stop();
    year = Math.max(MIN, Math.min(MAX, year + n)); slider.value = year; render();
    try { history.replaceState(null, '', '#' + year); } catch (e) {}
  };
  document.querySelectorAll('.step').forEach(function (b) { b.addEventListener('click', function () { stepYear(+b.dataset.step); }); });
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.key === 'ArrowRight' && e.target !== slider) stepYear(1);
    if (e.key === 'ArrowLeft' && e.target !== slider) stepYear(-1);
  });

  // ---------- sources ----------
  $('sources-link').addEventListener('click', function (e) {
    e.preventDefault();
    var urls = {};
    sections.forEach(function (s) { if (s.source) urls[s.source] = 1; });
    (R.sources || []).forEach(function (u) { urls[u] = 1; });
    $('sources-list').innerHTML = Object.keys(urls).sort().map(function (u) { return '<li><a href="' + escapeHtml(u) + '">' + escapeHtml(decodeURI(u)) + '</a></li>'; }).join('');
    $('sources').showModal();
  });
  $('sources-close').addEventListener('click', function () { $('sources').close(); });

  // start: the year in the address, or 1848
  var h = parseInt(location.hash.slice(1), 10);
  if (h >= MIN && h <= MAX) year = h;
  slider.value = year;
  fit();
  render();
})();
