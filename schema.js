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
  // Catalonia's real outline, carried into the diagram like the stations around it (the shift field), then simplified
  // to a few dozen points. Where a station of Catalonia would be outside or too close to the edge, the nearest side is
  // pushed out. The land borders are drawn dashed; the sea lies beyond the coast.
  var realRings = parse(B.land).map(function (r) { return r.pts; });
  var inside = function (p, rings) {
    var c = false;
    rings.forEach(function (r) {
      for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
        if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
      }
    });
    return c;
  };
  var home = Object.keys(pos).filter(function (id) { return inside(proj(stn[id].lat, stn[id].lon), realRings); }).map(function (id) { return pos[id]; });
  var borderLines = parse(B.border).map(function (r) { return r.pts; });
  var main = realRings.reduce(function (a, r) { return r.length > a.length ? r : a; }, []);
  var pts = main.map(function (p) {
    var onBorder = borderLines.some(function (l) { return polyDist(p, l) < 2.5; });
    return { p: field(warp(p)), b: onBorder };
  });
  // simplify the closed ring: Douglas–Peucker on its two halves (split at the point farthest from the first)
  var far = 0, fd = 0;
  pts.forEach(function (q, k) { var dd = dist(q.p, pts[0].p); if (dd > fd) { fd = dd; far = k; } });
  var TOLO = 9;
  var half = function (a, b) { var seg = pts.slice(a, b + 1), keep = dpKeep(seg.map(function (q) { return q.p; }), TOLO); return seg.filter(function (_, k) { return keep[k]; }); };
  var ring = half(0, far).concat(half(far, pts.length - 1).slice(1, -1)).map(function (q) { return { p: q.p.slice(), b: q.b }; });
  // stations of Catalonia at least EDGE inside: the outline swells out around them, the vertices near a station moving
  // out along their normal, less the farther they are (a smooth bump, not a spike)
  var EDGE = 7, REACH = 45;
  var poly = function () { return ring.map(function (q) { return q.p; }); };
  // a bump of the outline around p: vertices within REACH move along their outward normal by up to amt (in if negative)
  var bump = function (p, amt, onlyCoast) {
    var P2 = poly(), n2 = P2.length;
    P2.forEach(function (v, k) {
      var d = dist(v, p);
      if (d > REACH || (onlyCoast && ring[k].b)) return;
      var a2 = P2[(k + n2 - 1) % n2], b2 = P2[(k + 1) % n2], tx = b2[0] - a2[0], ty = b2[1] - a2[1], L = Math.hypot(tx, ty) || 1;
      var nv = [ty / L, -tx / L];
      if (inside([v[0] + nv[0] * 0.5, v[1] + nv[1] * 0.5], [P2])) nv = [-nv[0], -nv[1]]; // out
      var w = Math.pow(1 - d / REACH, 2);
      ring[k].p = [v[0] + nv[0] * amt * w, v[1] + nv[1] * amt * w];
    });
  };
  var gapTo = function (p) { var P2 = poly(), bd = Infinity; for (var k = 0; k < P2.length; k++) bd = Math.min(bd, segDist(p, P2[k], P2[(k + 1) % P2.length])); return bd; };
  // the coast comes in to the stations that are by the sea in reality (within ~1.7 km of it, away from the borders)
  var shore = Object.keys(pos).filter(function (id) {
    var g = proj(stn[id].lat, stn[id].lon);
    if (!inside(g, realRings)) return false;
    var dc = Math.min.apply(null, realRings.map(function (r) { return polyDist(g, r.concat([r[0]])); }));
    var db = Math.min.apply(null, borderLines.map(function (r) { return polyDist(g, r); }).concat([Infinity]));
    return dc < 5 && db > 12;
  }).map(function (id) { return pos[id]; });
  for (var round1 = 0; round1 < 8; round1++) {
    shore.forEach(function (p) {
      var g2 = gapTo(p);
      if (inside(p, [poly()]) && g2 > EDGE + 3) bump(p, -Math.min(10, (g2 - EDGE - 2) * 0.6), true);
    });
  }
  for (var round2 = 0; round2 < 40; round2++) {
    var moved2 = false;
    home.forEach(function (p) {
      var P2 = poly(), n2 = P2.length, bd = Infinity;
      for (var k = 0; k < n2; k++) bd = Math.min(bd, segDist(p, P2[k], P2[(k + 1) % n2]));
      var isIn = inside(p, [P2]);
      if (isIn && bd >= EDGE - 0.5) return;
      var need = Math.min(12, isIn ? EDGE - bd : EDGE + bd);
      P2.forEach(function (v, k) {
        var d = dist(v, p);
        if (d > REACH) return;
        var a2 = P2[(k + n2 - 1) % n2], b2 = P2[(k + 1) % n2], tx = b2[0] - a2[0], ty = b2[1] - a2[1], L = Math.hypot(tx, ty) || 1;
        var nv = [ty / L, -tx / L];
        if (inside([v[0] + nv[0] * 0.5, v[1] + nv[1] * 0.5], [P2])) nv = [-nv[0], -nv[1]]; // out
        var w = Math.pow(1 - d / REACH, 2);
        ring[k].p = [v[0] + nv[0] * need * w * 1.2, v[1] + nv[1] * need * w * 1.2];
      });
      moved2 = true;
    });
    if (!moved2) break;
  }
  var flags = ring.map(function (q) { return q.b; });
  ring = poly();
  var toD2 = function (ps) { return 'M' + ps.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); };
  var land = toD2(ring) + 'Z';
  // a side is land border when both its ends lie on the real one; the coast is the longest run of the other sides
  var n0 = ring.length, isB = ring.map(function (_, k) { return flags[k] && flags[(k + 1) % n0]; });
  var border = '';
  for (var k = 0; k < n0; k++) if (isB[k]) border += toD2([ring[k], ring[(k + 1) % n0]]);
  var run = [], bestRun = [];
  for (var k2 = 0; k2 < 2 * n0; k2++) {
    if (!isB[k2 % n0]) { run.push(k2 % n0); if (run.length > bestRun.length && run.length <= n0) bestRun = run.slice(); } else run = [];
  }
  var coast = bestRun.map(function (k) { return ring[k]; }).concat(bestRun.length ? [ring[(bestRun[bestRun.length - 1] + 1) % n0]] : []);
  if (coast.length && coast[0][1] > coast[coast.length - 1][1]) coast.reverse(); // north to south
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
