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
    [41.385, 2.16, 4, 48],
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
  var TOL = 9, deg = {}, fixed = {};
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
  // ---------- the sea ----------
  // No outline of the country, like the old railway maps: everything is land except the sea, behind a coast of a few
  // straight sides at 45/90°. The coast runs through key capes and bays (warped like the stations), turned to those
  // angles, and is then pushed out to sea until every station is on land.
  var COAST = [[42.43, 3.16], [42.32, 3.32], [42.08, 3.20], [41.86, 3.17], [41.67, 2.80], [41.40, 2.22], [41.27, 1.98],
    [41.18, 1.60], [41.10, 1.25], [41.05, 1.05], [40.87, 0.80], [40.72, 0.87], [40.52, 0.50]];
  var cp = COAST.map(function (c) { return warp(proj(c[0], c[1])); });
  var sides = [];
  for (var ci = 1; ci < cp.length; ci++) {
    var p0 = cp[ci - 1], p1 = cp[ci], ang = Math.round(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) / (Math.PI / 4)) * (Math.PI / 4);
    var dir = [Math.cos(ang), Math.sin(ang)], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
    var lastS = sides[sides.length - 1];
    if (lastS && Math.abs(lastS.dir[0] * dir[1] - lastS.dir[1] * dir[0]) < 1e-6) { lastS.m = [(lastS.m[0] + m[0]) / 2, (lastS.m[1] + m[1]) / 2]; continue; }
    sides.push({ dir: dir, m: m });
  }
  // push each side out to sea (to its right when walking north to south) so the stations near it stay on land
  var allPos = Object.keys(pos).map(function (id) { return pos[id]; });
  sides.forEach(function (sd) {
    var nx = -sd.dir[1], ny = sd.dir[0]; // left of the walking direction = inland
    var need = 6;
    allPos.forEach(function (p) {
      var along = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1];
      var off = (p[0] - sd.m[0]) * nx + (p[1] - sd.m[1]) * ny; // > 0 inland
      if (Math.abs(along) < 140 && off < need && off > -60) need = Math.max(need, 6 - off + 6);
    });
    sd.m = [sd.m[0] - nx * (need - 6), sd.m[1] - ny * (need - 6)];
  });
  var meet = function (s1, s2) {
    var den = s1.dir[0] * s2.dir[1] - s1.dir[1] * s2.dir[0];
    if (Math.abs(den) < 1e-9) return null;
    var t = ((s2.m[0] - s1.m[0]) * s2.dir[1] - (s2.m[1] - s1.m[1]) * s2.dir[0]) / den;
    return [s1.m[0] + s1.dir[0] * t, s1.m[1] + s1.dir[1] * t];
  };
  var onSide = function (sd, p) { var t = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1]; return [sd.m[0] + sd.dir[0] * t, sd.m[1] + sd.dir[1] * t]; };
  var coast = [onSide(sides[0], cp[0])];
  for (var sk = 1; sk < sides.length; sk++) { var cc = meet(sides[sk - 1], sides[sk]); if (cc) coast.push(cc); }
  coast.push(onSide(sides[sides.length - 1], cp[cp.length - 1]));
  // carry the ends on: north into France along the first side, south along the last one
  var F0 = sides[0].dir, FL = sides[sides.length - 1].dir;
  coast.unshift([coast[0][0] - F0[0] * 400, coast[0][1] - F0[1] * 400]);
  coast.push([coast[coast.length - 1][0] + FL[0] * 400, coast[coast.length - 1][1] + FL[1] * 400]);
  var BIG = 5000, first = coast[0], last = coast[coast.length - 1];
  var sea = 'M' + coast.concat([[last[0], last[1] + BIG], [first[0] + BIG, last[1] + BIG], [first[0] + BIG, first[1]]])
    .map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + 'Z';
  var land = '', border = '';

  // ---------- frame ----------
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  var grow = function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); };

  Object.keys(pos).forEach(function (id) { grow(pos[id]); });
  minX -= 30; maxX += 40; minY -= 20; maxY += 20; // a little room around the network
  return { pos: pos, paths: paths, land: land, border: border, sea: sea, box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
};
