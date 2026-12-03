// Schematic layout for Camins de ferro: a network diagram, not the real map.
//   1. waypoints: the ends of every section, the stations shared by two or more sections and, along each section, the
//      stations needed to follow its real course (Douglas–Peucker); consecutive waypoints of a section make an edge
//   2. the waypoints are placed by least squares: every edge keeps the direction it has in reality (turned to the
//      nearest of 0/45/90°) but gets a length
//      from the stops along it (more stops, longer) and only a little from its real length, so the busy areas (Barcelona,
//      the coast) open up and the long empty lines shrink; a weak pull to the real map keeps the whole in place. Then
//      waypoints that end up too close are pushed apart and the edges solved again, a few times
//   3. between consecutive waypoints a line is drawn with one straight leg and one 45° leg (octilinear); of the two
//      possible orders, the one closer to where the stations in between would fall is kept
//   4. the other stations (and today's halts) are spread evenly along their stretch of line, in their real order
//   5. the outline of Catalonia: a dozen key points moved like the stations around them, with sides at 0/45/90°
// window.makeSchema(BASE, RAIL, proj) → { pos: {stationId: [x, y]}, paths: {sectionId: [[x, y], ...]}, land, border, sea, box }
window.makeSchema = function (B, R, proj) {
  'use strict';
  var GRID = 4;
  var snap = function (p) { return [Math.round(p[0] / GRID) * GRID, Math.round(p[1] / GRID) * GRID]; };
  var segDist = function (p, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9;
    var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
    return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
  };
  var polyDist = function (p, pl) { var m = Infinity; for (var i = 1; i < pl.length; i++) m = Math.min(m, segDist(p, pl[i - 1], pl[i])); return m; };
  var dist = function (a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); };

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

  // ---------- stations and waypoints ----------
  var stn = {}, geo = {};
  // the real map, first opened up around the busiest places (Barcelona most): each centre pushes points away with
  // r' = r + a·s·(1 − e^(−r/s)), a magnification of 1 + a near it that fades to a constant shift far away
  var C = [[41.39, 2.16, 2.2, 40], [41.39, 2.165, 1.5, 10], [41.14, 1.18, 0.6, 20], [41.98, 2.82, 0.5, 18]]
    .map(function (c) { var p = proj(c[0], c[1]); return { x: p[0], y: p[1], a: c[2], s: c[3] }; });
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
  var place = function (lat, lon) { return warp(proj(lat, lon)); };
  R.stations.forEach(function (s) { stn[s.id] = s; geo[s.id] = place(s.lat, s.lon); });
  var secs = R.sections.filter(function (s) { return s.stations.every(function (id) { return stn[id]; }); });
  var TOL = 14, deg = {}, fixed = {};
  secs.forEach(function (s) { s.stations.forEach(function (id) { deg[id] = (deg[id] || 0) + 1; }); });
  secs.forEach(function (s) {
    var keep = dpKeep(s.stations.map(function (id) { return geo[id]; }), TOL);
    s.stations.forEach(function (id, i) { if (keep[i] || deg[id] > 1) fixed[id] = 1; });
  });
  // every stop of a section in its real order: its stations and today's halts, each at its place along the real line
  var stops = {};
  secs.forEach(function (s) {
    var line = s.stations.map(function (id) { return geo[id]; }), cum = [0];
    for (var i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i - 1], line[i]));
    var at = function (p) { // distance along the real line of the point nearest to p
      var best = 0, bd = Infinity;
      for (var i = 1; i < line.length; i++) {
        var a = line[i - 1], b = line[i], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9;
        var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
        var d = Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
        if (d < bd) { bd = d; best = cum[i - 1] + t * Math.sqrt(L2); }
      }
      return best;
    };
    var list = s.stations.map(function (id, i) { return { id: id, t: cum[i], own: true }; });
    (s.halts || []).forEach(function (id) { if (geo[id] && s.stations.indexOf(id) < 0) list.push({ id: id, t: at(geo[id]), own: false }); });
    list.sort(function (a, b) { return a.t - b.t || (b.own - a.own); });
    stops[s.id] = list;
  });

  // ---------- edges and least squares ----------
  var nodes = Object.keys(fixed), ix = {};
  nodes.forEach(function (id, i) { ix[id] = i; });
  var edges = [], seen = {};
  secs.forEach(function (s) {
    var list = stops[s.id], prevI = -1, between = 0;
    list.forEach(function (st) {
      if (st.own && fixed[st.id]) {
        if (prevI >= 0 && prevI !== ix[st.id]) {
          var a = nodes[prevI], key = prevI < ix[st.id] ? prevI + '-' + ix[st.id] : ix[st.id] + '-' + prevI;
          if (!seen[key]) {
            seen[key] = 1;
            // the direction it has in reality, turned to the nearest of 0/45/90°: straight lines stay straight
            var g = dist(geo[a], geo[st.id]), ang = Math.round(Math.atan2(geo[st.id][1] - geo[a][1], geo[st.id][0] - geo[a][0]) / (Math.PI / 4)) * (Math.PI / 4);
            var u = [Math.cos(ang), Math.sin(ang)];
            edges.push({ a: prevI, b: ix[st.id], u: u, real: g, n: between });
          }
        }
        prevI = ix[st.id]; between = 0;
      } else between++;
    });
  });
  // the length of an edge: a step per stop along it and a little from its real length
  var U = 15;
  edges.forEach(function (e) { e.L = Math.min(U * (1 + 0.6 * e.n) + 0.45 * e.real, U * 3 + e.real); });
  var sumL = 0, sumR = 0;
  edges.forEach(function (e) { sumL += e.L; sumR += e.real; });
  var S = sumL / sumR; // the scale of the whole: the anchor pulls to the real map at this size
  var P = nodes.map(function (id) { return [geo[id][0] * S, geo[id][1] * S]; });
  var A = nodes.map(function (id) { return [geo[id][0] * S, geo[id][1] * S]; });
  var adj = nodes.map(function () { return []; });
  edges.forEach(function (e) { adj[e.a].push([e.b, e.u[0] * e.L, e.u[1] * e.L]); adj[e.b].push([e.a, -e.u[0] * e.L, -e.u[1] * e.L]); });
  var LAMBDA = 0.02, DMIN = 30;
  var solve = function (iters) {
    for (var it = 0; it < iters; it++) {
      for (var i = 0; i < P.length; i++) {
        var sx = LAMBDA * A[i][0], sy = LAMBDA * A[i][1], w = LAMBDA;
        adj[i].forEach(function (n) { sx += P[n[0]][0] - n[1]; sy += P[n[0]][1] - n[2]; w += 1; });
        P[i] = [sx / w, sy / w];
      }
    }
  };
  // too close: push apart, and make the anchor of each moved point follow, so the next solve keeps the room
  var spread = function () {
    var moved = 0;
    for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
      var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.hypot(dx, dy);
      if (d >= DMIN) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      var k = (DMIN - d) / 2 / d;
      P[i] = [P[i][0] - dx * k, P[i][1] - dy * k]; P[j] = [P[j][0] + dx * k, P[j][1] + dy * k];
      A[i] = [A[i][0] - dx * k, A[i][1] - dy * k]; A[j] = [A[j][0] + dx * k, A[j][1] + dy * k];
      moved++;
    }
    return moved;
  };
  solve(1500);
  for (var round = 0; round < 40; round++) { if (!spread()) break; solve(300); }
  var pos = {}, taken = {};
  nodes.forEach(function (id, i) {
    var p = snap(P[i]);
    while (taken[p[0] + ',' + p[1]]) p = [p[0] + GRID, p[1]]; // two waypoints in one cell: the next free one
    taken[p[0] + ',' + p[1]] = 1;
    pos[id] = p;
  });

  // any real point → the diagram: scaled real place plus the shift of the waypoints around it (inverse distance)
  var shift = nodes.map(function (id) { return [pos[id][0] - geo[id][0] * S, pos[id][1] - geo[id][1] * S]; });
  var field = function (g) {
    var q = [g[0] * S, g[1] * S], sx = 0, sy = 0, sw = 0;
    for (var i = 0; i < nodes.length; i++) {
      var d2 = Math.pow(geo[nodes[i]][0] - g[0], 2) + Math.pow(geo[nodes[i]][1] - g[1], 2);
      if (d2 < 1e-6) return pos[nodes[i]].slice();
      var w = 1 / (d2 * d2);
      sx += shift[i][0] * w; sy += shift[i][1] * w; sw += w;
    }
    return [q[0] + sx / sw, q[1] + sy / sw];
  };

  // ---------- sections ----------
  var paths = {};
  var along = function (pl) { var c = [0]; for (var i = 1; i < pl.length; i++) c.push(c[i - 1] + dist(pl[i - 1], pl[i])); return c; };
  var pointAt = function (pl, cum, t) {
    for (var i = 1; i < pl.length; i++) if (cum[i] >= t || i === pl.length - 1) {
      var f = cum[i] > cum[i - 1] ? (t - cum[i - 1]) / (cum[i] - cum[i - 1]) : 0;
      return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f];
    }
    return pl[0];
  };
  secs.forEach(function (s) {
    var list = stops[s.id], out = [], k0 = -1;
    list.forEach(function (st, k) {
      if (!(st.own && fixed[st.id])) return;
      if (k0 >= 0) {
        var a = pos[list[k0].id], b = pos[st.id], mids = list.slice(k0 + 1, k);
        if (a[0] !== b[0] || a[1] !== b[1]) {
          var prev = out.length > 1 ? dirOf(out[out.length - 2], out[out.length - 1]) : null;
          var route = bestRoute(a, b, mids.map(function (m) { return field(geo[m.id]); }), (deg[list[k0].id] || 0) >= (deg[st.id] || 0), prev);
          // the stops in between: evenly along this stretch, in their real order
          var cum = along(route), total = cum[cum.length - 1];
          mids.forEach(function (m, j) { if (!pos[m.id]) pos[m.id] = pointAt(route, cum, (total * (j + 1)) / (mids.length + 1)); });
          (out.length ? route.slice(1) : route).forEach(function (p) { out.push(p); });
        }
      }
      k0 = k;
    });
    paths[s.id] = out.length ? out : [pos[s.stations[0]], pos[s.stations[s.stations.length - 1]]];
  });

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
  // ---------- the outline ----------
  // Catalonia as a few key points (lat, lon; more along the Maresme and Barcelona, where the line runs by the sea), clockwise: the border with France and Andorra west to east, the coast
  // north to south (Cap de Creus, the Llobregat, Tarragona, the Ebre delta) and the border with Aragó back north. Each
  // goes where the stations around it went; every side is turned to the nearest of 0/45/90° about its middle and the
  // corners are where consecutive sides meet. Sides are pushed out until the stations near them are inside.
  var KEY = [
    // north: Aran, Andorra, Cerdanya
    [42.86, 0.72, 'b'], [42.55, 1.45, 'b'], [42.40, 2.10, 'b'],
    // the coast, north to south: where a line runs by the sea, its stations (the coast runs beside the line)
    ['portbou', 'c'], ['llanca', 'c'], [42.32, 3.32, 'c'], ['palamos', 'c'], ['sant-feliu-de-guixols', 'c'], ['blanes', 'c'],
    ['calella', 'c'], ['mataro', 'c'], ['badalona', 'c'], ['barcelona-franca', 'c'], [41.30, 2.10, 'c'], ['castelldefels', 'c'],
    ['garraf', 'c'], ['sitges', 'c'], ['vilanova', 'c'], ['calafell', 'c'], ['altafulla', 'c'], ['tarragona', 'c'], ['salou', 'c'],
    ['cambrils', 'c'], ['l-hospitalet-de-l-infant', 'c'], ['l-ametlla-de-mar', 'c'], [40.72, 0.89, 'c'],
    // south and west: Sénia, Ports, Lleida, Ribagorça
    [40.52, 0.50, 'b'], [40.62, 0.26, 'b'], [41.65, 0.33, 'b'], [42.30, 0.66, 'b'],
  ];
  // stations inside Catalonia (the real outline) must end up inside the drawn one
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
  var homeIds = Object.keys(pos).filter(function (id) { return inside(proj(stn[id].lat, stn[id].lon)); });
  var home = homeIds.map(function (id) { return pos[id]; });
  var borderLines = parse(B.border).map(function (r) { return r.pts; });

  // the key points: a place goes where the stations around it went; a station by the sea is its own place, moved a
  // little out to sea (across the line from the key point before to the one after)
  var SEA = 9;
  var base = KEY.map(function (k) { return typeof k[0] === 'string' ? (pos[k[0]] || field(geo[k[0]])) : field(place(k[0], k[1])); });
  var ringIn = KEY.map(function (k, i) {
    var p = base[i];
    if (typeof k[0] === 'string') {
      var a = base[(i + KEY.length - 1) % KEY.length], b = base[(i + 1) % KEY.length];
      var ang = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) * (Math.PI / 4);
      p = [p[0] + Math.sin(ang) * SEA, p[1] - Math.cos(ang) * SEA]; // to the left going south: the sea
    }
    return { p: p, coast: k[k.length - 1] === 'c' };
  });
  var sides = [];
  for (var ki = 0; ki < ringIn.length; ki++) {
    var p0 = ringIn[ki].p, p1 = ringIn[(ki + 1) % ringIn.length].p;
    if (dist(p0, p1) < 1e-6) continue;
    var ang = Math.round(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) / (Math.PI / 4)) * (Math.PI / 4);
    var sd = { dir: [Math.cos(ang), Math.sin(ang)], m: [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], a: p0, b: p1, coast: ringIn[ki].coast };
    var last = sides[sides.length - 1];
    // the same direction as the side before and almost in line with it: one side (no little steps)
    if (last && last.coast === sd.coast && Math.abs(last.dir[0] - sd.dir[0]) + Math.abs(last.dir[1] - sd.dir[1]) < 1e-6 &&
      Math.abs((sd.m[0] - last.m[0]) * -sd.dir[1] + (sd.m[1] - last.m[1]) * sd.dir[0]) < 7) {
      var la = dist(last.a, last.b), lb = dist(p0, p1);
      last.m = [(last.m[0] * la + sd.m[0] * lb) / (la + lb), (last.m[1] * la + sd.m[1] * lb) / (la + lb)];
      last.b = p1;
      continue;
    }
    sides.push(sd);
  }
  // the land borders hug the network (GAP from the nearest station along them, in or out); then any station still
  // outside pushes its side out
  var offsets = function (sd, pts, GAP) {
    var L = Math.hypot(sd.b[0] - sd.a[0], sd.b[1] - sd.a[1]), nx = -sd.dir[1], ny = sd.dir[0], least = Infinity; // (nx, ny) points inland
    pts.forEach(function (p) {
      var along = (p[0] - sd.m[0]) * sd.dir[0] + (p[1] - sd.m[1]) * sd.dir[1];
      if (Math.abs(along) > L / 2 + GAP) return;
      var off = (p[0] - sd.m[0]) * nx + (p[1] - sd.m[1]) * ny;
      if (off > -120) least = Math.min(least, off);
    });
    return { n: [nx, ny], least: least };
  };
  sides.forEach(function (sd) {
    if (!sd.coast) {
      var o = offsets(sd, home, 22);
      if (o.least < Infinity) sd.m = [sd.m[0] + o.n[0] * (o.least - 22), sd.m[1] + o.n[1] * (o.least - 22)];
    }
    var all = offsets(sd, home, 5);
    if (all.least < 5) sd.m = [sd.m[0] + all.n[0] * (all.least - 5), sd.m[1] + all.n[1] * (all.least - 5)];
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
  ring.forEach(grow); // the whole outline is in the frame
  minX -= 70; maxX += 80; minY -= 14; maxY += 12; // room for the names on both sides
  return { pos: pos, paths: paths, land: land, border: border, sea: sea, box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
};
