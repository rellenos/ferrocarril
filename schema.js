// Schematic layout for Camins de ferro: a network diagram instead of the real map.
//   1. the projected positions are distorted so the dense areas get room (Barcelona most, then Tarragona–Reus,
//      Girona, Manresa): each centre pushes points away with r' = r + a·s·(1 − e^(−r/s)), i.e. a magnification of
//      1 + a near the centre that fades to a constant shift far away
//   2. waypoints keep their distorted real position (snapped to a small grid): line ends, stations shared by several
//      sections and, along each section, the stations needed to follow its real course (Douglas–Peucker, 7 units)
//   3. between consecutive waypoints a line is drawn with one straight leg and one 45° leg (octilinear); of the two
//      possible orders, the one closer to the real stations in between is kept
//   4. the other stations go to the point of the line nearest to their real place
//   5. the outline of Catalonia gets the same distortion, a strong simplification and the same 45° legs
// window.makeSchema(BASE, RAIL, proj) → { pos: {stationId: [x, y]}, paths: {sectionId: [[x, y], ...]}, land, border, w, h }
window.makeSchema = function (B, R, proj) {
  'use strict';
  var C = [ // centres of magnification: [lat, lon, a, s (map units)]
    [41.385, 2.16, 3, 44],
    [41.39, 2.165, 2.5, 9], // the city itself: the termini and the links between them
    [41.14, 1.18, 1.0, 22],
    [41.98, 2.82, 0.9, 20],
    [41.72, 1.83, 0.7, 18],
  ].map(function (c) { var p = proj(c[0], c[1]); return { x: p[0], y: p[1], a: c[2], s: c[3] }; });
  var warp = function (p) {
    var dx = 0, dy = 0;
    C.forEach(function (c) {
      var vx = p[0] - c.x, vy = p[1] - c.y, r = Math.hypot(vx, vy);
      if (r < 1e-6) return;
      var k = (c.a * c.s * (1 - Math.exp(-r / c.s))) / r;
      dx += vx * k; dy += vy * k;
    });
    return [p[0] + dx, p[1] + dy];
  };
  var GRID = 4;
  var snap = function (p) { return [Math.round(p[0] / GRID) * GRID, Math.round(p[1] / GRID) * GRID]; };

  // octilinear route from a to b: straight leg then 45° leg (first) or the other way round (second)
  var routes = function (a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], ax = Math.abs(dx), ay = Math.abs(dy), d = Math.min(ax, ay);
    if (d < 0.5 || Math.abs(ax - ay) < 0.5) return [[a, b]];
    var sx = Math.sign(dx), sy = Math.sign(dy);
    var diag = [sx * d, sy * d];
    var m1 = [b[0] - diag[0], b[1] - diag[1]]; // straight first, then the diagonal into b
    var m2 = [a[0] + diag[0], a[1] + diag[1]]; // diagonal first, then straight into b
    return [[a, m1, b], [a, m2, b]];
  };
  var segDist = function (p, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9;
    var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
    return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
  };
  var polyDist = function (p, pl) { var m = Infinity; for (var i = 1; i < pl.length; i++) m = Math.min(m, segDist(p, pl[i - 1], pl[i])); return m; };
  // prev: direction of the line arriving at a; continuing in it avoids needless bends
  var dirOf = function (p, q) { var dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; };
  var bestRoute = function (a, b, between, hubA, prev) {
    var rs = routes(a, b);
    if (rs.length === 1) return rs[0];
    var cost = rs.map(function (r) { return between.reduce(function (s, p) { return s + polyDist(p, r); }, 0); });
    var close = Math.abs(cost[0] - cost[1]) <= 0.25 * Math.max(cost[0], cost[1]) + 2;
    if (close && prev) {
      var straight = rs.map(function (r) { var d = dirOf(r[0], r[1]); return d[0] * prev[0] + d[1] * prev[1]; });
      if (Math.abs(straight[0] - straight[1]) > 0.01) return straight[0] > straight[1] ? rs[0] : rs[1];
    }
    if (!between.length) return hubA ? rs[0] : rs[1]; // the straight leg leaves the busier end
    return cost[0] <= cost[1] ? rs[0] : rs[1];
  };

  // ---------- stations ----------
  var stn = {}, warped = {};
  R.stations.forEach(function (s) { stn[s.id] = s; warped[s.id] = warp(proj(s.lat, s.lon)); });
  var secs = R.sections.filter(function (s) { return s.stations.every(function (id) { return stn[id]; }); });
  // waypoints: the ends of every section, the stations shared by two or more sections, and along each section the
  // stations needed to follow its real course within TOL (Douglas–Peucker). They keep their (warped) real place.
  var TOL = 12, deg = {}, fixed = {};
  secs.forEach(function (s) { s.stations.forEach(function (id) { deg[id] = (deg[id] || 0) + 1; }); });
  var dpKeep = function (pts, tol) {
    var keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    var st = [[0, pts.length - 1]];
    while (st.length) {
      var ab = st.pop(), a = pts[ab[0]], b = pts[ab[1]], bi = -1, bd = tol;
      for (var i = ab[0] + 1; i < ab[1]; i++) { var dd = segDist(pts[i], a, b); if (dd > bd) { bd = dd; bi = i; } }
      if (bi >= 0) { keep[bi] = 1; st.push([ab[0], bi], [bi, ab[1]]); }
    }
    return keep;
  };
  secs.forEach(function (s) {
    var keep = dpKeep(s.stations.map(function (id) { return warped[id]; }), TOL);
    s.stations.forEach(function (id, i) { if (keep[i] || deg[id] > 1) fixed[id] = 1; });
  });
  var pos = {};
  Object.keys(fixed).forEach(function (id) { pos[id] = snap(warped[id]); });

  // ---------- sections ----------
  // between consecutive waypoints, one straight and one 45° leg (the order closer to the real stations between);
  // the other stations go to the point of the line nearest to their real place
  var paths = {}, later = [];
  var nearestOn = function (p, pl) {
    var best = null, bd = Infinity;
    for (var i = 1; i < pl.length; i++) {
      var a = pl[i - 1], b = pl[i], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9;
      var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
      var q = [a[0] + vx * t, a[1] + vy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  };
  secs.forEach(function (s) {
    var ids = s.stations, out = [], idx = [];
    ids.forEach(function (id, i) { if (fixed[id]) idx.push(i); });
    for (var k = 1; k < idx.length; k++) {
      var i0 = idx[k - 1], i1 = idx[k], a = pos[ids[i0]], b = pos[ids[i1]];
      var mids = ids.slice(i0 + 1, i1);
      var prev = out.length > 1 ? dirOf(out[out.length - 2], out[out.length - 1]) : null;
      var route = bestRoute(a, b, mids.map(function (id) { return warped[id]; }), (deg[ids[i0]] || 0) >= (deg[ids[i1]] || 0), prev);
      mids.forEach(function (id) { later.push([id, route]); });
      (out.length ? route.slice(1) : route).forEach(function (p) { out.push(p); });
    }
    paths[s.id] = out;
  });
  later.forEach(function (x) { if (!pos[x[0]]) pos[x[0]] = nearestOn(warped[x[0]], x[1]); });
  // today's stations along each section (halts): on its line, at the point nearest to their real place
  secs.forEach(function (s) { (s.halts || []).forEach(function (id) { if (!pos[id] && warped[id]) pos[id] = nearestOn(warped[id], paths[s.id]); }); });

  // ---------- outline ----------
  var parse = function (d) {
    var rings = [];
    d.split('M').forEach(function (part) {
      if (!part.trim()) return;
      var closed = /Z\s*$/.test(part);
      var pts = part.replace(/Z\s*$/, '').split('L').map(function (xy) { var v = xy.trim().split(/\s+/).map(Number); return [v[0], v[1]]; });
      rings.push({ pts: pts, closed: closed });
    });
    return rings;
  };
  var dp = function (pts, tol) {
    if (pts.length < 3) return pts;
    var keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    var st = [[0, pts.length - 1]];
    while (st.length) {
      var ab = st.pop(), a = pts[ab[0]], b = pts[ab[1]], bi = -1, bd = tol;
      for (var i = ab[0] + 1; i < ab[1]; i++) { var dd = segDist(pts[i], a, b); if (dd > bd) { bd = dd; bi = i; } }
      if (bi >= 0) { keep[bi] = 1; st.push([ab[0], bi], [bi, ab[1]]); }
    }
    return pts.filter(function (_, i) { return keep[i]; });
  };
  // an outline with sides at 0/45/90°: the simplified ring, each side turned to the nearest of those angles about its
  // middle, the corners where consecutive sides meet (sides that end up parallel merge into one)
  var octi = function (pts, tol, closed) {
    var w = pts.map(function (p) { return warp(p); });
    var v;
    if (closed) {
      var far = 0, fd = 0;
      w.forEach(function (p, i) { var dd = Math.hypot(p[0] - w[0][0], p[1] - w[0][1]); if (dd > fd) { fd = dd; far = i; } });
      v = dp(w.slice(0, far + 1), tol).concat(dp(w.slice(far), tol).slice(1, -1));
    } else v = dp(w, tol);
    if (v.length < 2) return '';
    var n = v.length, E = closed ? n : n - 1, sides = [];
    for (var i = 0; i < E; i++) {
      var p = v[i], q = v[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1];
      var ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      var dir = [Math.cos(ang), Math.sin(ang)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (sides.length && Math.abs(sides[sides.length - 1].dir[0] * dir[1] - sides[sides.length - 1].dir[1] * dir[0]) < 1e-6) {
        var last = sides[sides.length - 1]; // same direction as the previous side: one side through both middles
        last.m = [(last.m[0] + m[0]) / 2, (last.m[1] + m[1]) / 2];
        continue;
      }
      sides.push({ dir: dir, m: m });
    }
    if (closed && sides.length > 2) {
      var f = sides[0], l = sides[sides.length - 1];
      if (Math.abs(f.dir[0] * l.dir[1] - f.dir[1] * l.dir[0]) < 1e-6) { f.m = [(f.m[0] + l.m[0]) / 2, (f.m[1] + l.m[1]) / 2]; sides.pop(); }
    }
    var meet = function (s1, s2) {
      var den = s1.dir[0] * s2.dir[1] - s1.dir[1] * s2.dir[0];
      if (Math.abs(den) < 1e-9) return null;
      var t = ((s2.m[0] - s1.m[0]) * s2.dir[1] - (s2.m[1] - s1.m[1]) * s2.dir[0]) / den;
      return [s1.m[0] + s1.dir[0] * t, s1.m[1] + s1.dir[1] * t];
    };
    var out = [];
    if (closed) {
      if (sides.length < 3) return '';
      for (var k = 0; k < sides.length; k++) { var c = meet(sides[(k + sides.length - 1) % sides.length], sides[k]); if (c) out.push(c); }
    } else {
      var proj1 = function (sd, p) { var t = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1]; return [sd.m[0] + sd.dir[0] * t, sd.m[1] + sd.dir[1] * t]; };
      out.push(proj1(sides[0], v[0]));
      for (var k2 = 1; k2 < sides.length; k2++) { var c2 = meet(sides[k2 - 1], sides[k2]); if (c2) out.push(c2); }
      out.push(proj1(sides[sides.length - 1], v[v.length - 1]));
    }
    return 'M' + out.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + (closed ? 'Z' : '');
  };
  // ---------- the outline ----------
  // Catalonia drawn by hand as a few dozen key points (lat, lon), clockwise: the border with France and Andorra west
  // to east, the coast north to south (Cap de Creus, the gulf of Roses, the Llobregat delta, the Ebre delta) and the
  // border with Aragó back north. They get the stations' distortion, then every side is turned to the nearest of
  // 0/45/90° about its middle and the corners are where consecutive sides meet. Coast sides are pushed out to sea
  // until the stations near them are on land.
  var KEY = [
    // north: Aran, Pallars, Andorra, Cerdanya, Albera
    [42.86, 0.72, 'b'], [42.72, 0.98, 'b'], [42.67, 1.42, 'b'], [42.43, 1.42, 'b'], [42.43, 1.72, 'b'], [42.47, 1.98, 'b'],
    [42.38, 2.32, 'b'], [42.42, 2.85, 'b'], [42.44, 3.17, 'c'],
    // coast
    [42.32, 3.32, 'c'], [42.24, 3.12, 'c'], [42.02, 3.22, 'c'], [41.85, 3.13, 'c'], [41.68, 2.80, 'c'], [41.38, 2.21, 'c'],
    [41.28, 2.16, 'c'], [41.26, 1.96, 'c'], [41.22, 1.75, 'c'], [41.10, 1.25, 'c'], [41.05, 1.05, 'c'], [40.87, 0.80, 'c'],
    [40.79, 0.76, 'c'], [40.72, 0.89, 'c'], [40.58, 0.66, 'c'], [40.62, 0.58, 'c'], [40.52, 0.50, 'b'],
    // west: Sénia, Ports, Matarranya, Fraga, Lleida, Ribagorça
    [40.62, 0.26, 'b'], [41.00, 0.22, 'b'], [41.30, 0.36, 'b'], [41.65, 0.33, 'b'], [41.95, 0.55, 'b'], [42.30, 0.66, 'b'],
    [42.60, 0.70, 'b'],
  ];
  var kp = KEY.map(function (k) { return warp(proj(k[0], k[1])); });
  var sides = [];
  for (var ki = 0; ki < kp.length; ki++) {
    var p0 = kp[ki], p1 = kp[(ki + 1) % kp.length];
    var ang = Math.round(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) / (Math.PI / 4)) * (Math.PI / 4);
    sides.push({ dir: [Math.cos(ang), Math.sin(ang)], m: [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], a: p0, b: p1, coast: KEY[ki][2] === 'c' });
  }
  // stations inside Catalonia (the real outline) keep the coast off them
  var realRings = parse(B.land).map(function (r) { return r.pts; });
  var inside = function (p) {
    var c = false;
    realRings.forEach(function (r) {
      for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
        if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
      }
    });
    return c;
  };
  var home = Object.keys(pos).filter(function (id) { return inside(proj(stn[id].lat, stn[id].lon)); }).map(function (id) { return pos[id]; });
  var MARGIN = 8;
  sides.forEach(function (sd) {
    if (!sd.coast) return;
    var L = Math.hypot(sd.b[0] - sd.a[0], sd.b[1] - sd.a[1]), nx = -sd.dir[1], ny = sd.dir[0], push = 0; // (nx, ny) points inland
    home.forEach(function (p) {
      var along = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1];
      if (Math.abs(along) > L / 2 + MARGIN) return;
      var off = (p[0] - sd.m[0]) * nx + (p[1] - sd.m[1]) * ny;
      if (off < MARGIN && off > -80) push = Math.max(push, MARGIN - off);
    });
    sd.m = [sd.m[0] - nx * push, sd.m[1] - ny * push];
  });
  var meet = function (s1, s2) {
    var den = s1.dir[0] * s2.dir[1] - s1.dir[1] * s2.dir[0];
    if (Math.abs(den) < 1e-9) return null;
    var t = ((s2.m[0] - s1.m[0]) * s2.dir[1] - (s2.m[1] - s1.m[1]) * s2.dir[0]) / den;
    return [s1.m[0] + s1.dir[0] * t, s1.m[1] + s1.dir[1] * t];
  };
  var onSide = function (sd, p) { var t = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1]; return [sd.m[0] + sd.dir[0] * t, sd.m[1] + sd.dir[1] * t]; };
  // corner between side k-1 and k; when they are parallel or meet far away, a short step between them instead
  var ring = [], coastIdx = [];
  for (var k = 0; k < sides.length; k++) {
    var prevS = sides[(k + sides.length - 1) % sides.length], sd2 = sides[k], c = meet(prevS, sd2);
    var lim = Math.max(Math.hypot(prevS.b[0] - prevS.a[0], prevS.b[1] - prevS.a[1]), Math.hypot(sd2.b[0] - sd2.a[0], sd2.b[1] - sd2.a[1]));
    var pts = c && Math.hypot(c[0] - sd2.a[0], c[1] - sd2.a[1]) < lim ? [c] : [onSide(prevS, sd2.a), onSide(sd2, sd2.a)];
    pts.forEach(function (p) { ring.push(p); coastIdx.push(sd2.coast || prevS.coast); });
  }
  var toD2 = function (pts) { return 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); };
  var land = toD2(ring) + 'Z';
  // the coast as a chain (first to last coast corner), the land borders as dashed lines, the sea beyond the coast
  var ci0 = -1, ci1 = -1;
  for (var q = 0; q < ring.length; q++) if (sides[0] && coastIdx[q]) { if (ci0 < 0) ci0 = q; ci1 = q; }
  var coast = ring.slice(ci0, ci1 + 1);
  var border = toD2(ring.slice(ci1).concat(ring.slice(0, ci0 + 1)));
  var BIG = 6000, cs = coast[0], ce = coast[coast.length - 1];
  var sea = toD2(coast.concat([[ce[0] - 200, ce[1] + 60], [ce[0] - 200, ce[1] + BIG], [cs[0] + BIG, ce[1] + BIG], [cs[0] + BIG, cs[1] - BIG], [cs[0] + 20, cs[1] - BIG]])) + 'Z';

  // ---------- frame ----------
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  var grow = function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); };

  Object.keys(pos).forEach(function (id) { grow(pos[id]); });
  minX -= 12; maxX += 40; minY -= 12; maxY += 12; // room for the names on the right
  return { pos: pos, paths: paths, land: land, border: border, sea: sea, box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
};
