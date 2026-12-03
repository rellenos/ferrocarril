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
//   5. the coast: drawn by hand over the Rodalies diagram, straight sides. They keep their direction and only
//      stretch; the stations by the sea are tied to it as in the drawing, so the lines along the coast follow it, and
//      no other station may fall in the sea. The land reaches to the edges of the view (no land borders)
// window.makeSchema(BASE, RAIL, proj) → { pos: {stationId: [x, y]}, paths: {sectionId: [[x, y], ...]},
//   order: {sectionId: [stopId, ...]}, land, border, sea, box }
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
  // the coast as drawn over the Rodalies diagram (pixels of that drawing, south-west to north-east, land on the left)
  // and where the stations along it sit in the same drawing; these stations are waypoints too
  var COAST = [[182, 1303], [217, 1268], [283, 1268], [258, 1225], [308, 1174], [331, 1174], [331, 1152], [392, 1090], [648, 1090], [669, 1110], [780, 1110], [1034, 857], [1034, 817], [1338, 512], [1338, 426], [1438, 327], [1438, 220], [1409, 190], [1409, 157], [1427, 139], [1458, 139], [1458, 86], [1402, 86], [1369, 53], [1369, 0]];
  var REF = {
    'portbou': [1345, 50],
    'llanca': [1333, 98],
    'figueres': [1315, 128],
    'girona': [1310, 280],
    'blanes': [1302, 422],
    'malgrat-de-mar': [1308, 457],
    'pineda-de-mar': [1308, 503],
    'calella': [1302, 526],
    'arenys-de-mar': [1255, 570],
    'mataro': [1213, 612],
    'vilassar-de-mar': [1198, 627],
    'el-masnou': [1140, 685],
    'montgat': [1112, 712],
    'badalona': [1097, 728],
    'sant-adria-de-besos': [1083, 742],
    'barcelona-franca': [975, 835],
    'barcelona-sants': [795, 885],
    'castelldefels': [655, 1035],
    'garraf': [605, 1062],
    'sitges': [575, 1062],
    'vilanova': [550, 1062],
    'cubelles': [535, 1062],
    'cunit': [505, 1062],
    'calafell': [455, 1062],
    'sant-vicenc-de-calders': [395, 1065],
    'torredembarra': [365, 1100],
    'tarragona': [330, 1132],
    'cambrils': [248, 1158],
    'l-hospitalet-de-l-infant': [248, 1180],
    'l-ametlla-de-mar': [240, 1203],
    'l-aldea': [195, 1250],
    'ulldecona': [175, 1268]
  };
  Object.keys(REF).forEach(function (id) { if (!deg[id]) delete REF[id]; else fixed[id] = 1; });
  // the size of the drawing on a layout: the scale that best lays its stations on get(id) (no turn)
  var refScale = function (get) {
    var ids = Object.keys(REF), mp = [0, 0], mq = [0, 0], num = 0, den = 0;
    ids.forEach(function (id) { var q = get(id); mp[0] += REF[id][0] / ids.length; mp[1] += REF[id][1] / ids.length; mq[0] += q[0] / ids.length; mq[1] += q[1] / ids.length; });
    ids.forEach(function (id) {
      var p = REF[id], q = get(id);
      num += (p[0] - mp[0]) * (q[0] - mq[0]) + (p[1] - mp[1]) * (q[1] - mq[1]);
      den += Math.pow(p[0] - mp[0], 2) + Math.pow(p[1] - mp[1], 2);
    });
    return num / den;
  };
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
  var LAMBDA = 0.02, DMIN = 30, hold = nodes.map(function () { return false; }), lam = nodes.map(function () { return LAMBDA; });
  var solve = function (iters) {
    for (var it = 0; it < iters; it++) {
      for (var i = 0; i < P.length; i++) {
        if (hold[i]) { P[i] = A[i].slice(); continue; }
        var sx = lam[i] * A[i][0], sy = lam[i] * A[i][1], w = lam[i];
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
      if (d >= DMIN || (hold[i] && hold[j])) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      var k = (DMIN - d) / 2 / d, ki = hold[i] ? 0 : hold[j] ? 2 * k : k, kj = hold[j] ? 0 : hold[i] ? 2 * k : k;
      P[i] = [P[i][0] - dx * ki, P[i][1] - dy * ki]; P[j] = [P[j][0] + dx * kj, P[j][1] + dy * kj];
      A[i] = [A[i][0] - dx * ki, A[i][1] - dy * ki]; A[j] = [A[j][0] + dx * kj, A[j][1] + dy * kj];
      moved++;
    }
    return moved;
  };
  solve(1500);
  // then the drawing laid on this first layout: its stations are held where the drawing has them, the others follow,
  // and none may fall in the sea or right on the coast
  // The drawing's coast is a chain of sides with fixed directions; only their lengths change. Each station of the
  // drawing is tied to its nearest side (how far along, how far inland). The lengths are fitted to the layout by least
  // squares, the tied stations are pulled to their places on the chain, the layout solved again, a few times over; at
  // the end the tied stations are held exactly there.
  var sc = refScale(function (id) { return P[ix[id]]; });
  var nC = COAST.length - 1, CD = [], CN = [], CL = [];
  for (var c = 0; c < nC; c++) {
    var cx = COAST[c + 1][0] - COAST[c][0], cy = COAST[c + 1][1] - COAST[c][1], cl = Math.hypot(cx, cy);
    CD.push([cx / cl, cy / cl]); CN.push([cy / cl, -cx / cl]); CL.push(cl); // CN: towards the land
  }
  var tie = {};
  Object.keys(REF).forEach(function (id) {
    var p = REF[id], best = null;
    for (var c = 0; c < nC; c++) {
      var a = COAST[c], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * CD[c][0] + (p[1] - a[1]) * CD[c][1]) / CL[c]));
      var q = [a[0] + CD[c][0] * CL[c] * t, a[1] + CD[c][1] * CL[c] * t], d = dist(p, q);
      if (!best || d < best.d) best = { d: d, k: c, t: t, o: (p[0] - q[0]) * CN[c][0] + (p[1] - q[1]) * CN[c][1] };
    }
    if (best.d < 45) tie[id] = best; // only the stations by the sea; the ones inland just stay on land
  });
  var chain = function (x) { var V = [[x[0], x[1]]]; for (var c = 0; c < nC; c++) V.push([V[c][0] + x[2 + c] * CD[c][0], V[c][1] + x[2 + c] * CD[c][1]]); return V; };
  var tied = function (V, x, id) { var b = tie[id], v = V[b.k], l = x[2 + b.k] * b.t, o = Math.max(b.o * sc, 10); return [v[0] + CD[b.k][0] * l + CN[b.k][0] * o, v[1] + CD[b.k][1] * l + CN[b.k][1] * o]; };
  var fitChain = function () {
    var m = 2 + nC, floor = {};
    for (var pass = 0; pass < 8; pass++) {
      var M = [], rhs = [];
      for (var r = 0; r < m; r++) { M.push(new Array(m).fill(0)); rhs.push(0); }
      var add = function (row, val, w) {
        for (var a = 0; a < m; a++) if (row[a]) { rhs[a] += w * row[a] * val; for (var b = 0; b < m; b++) if (row[b]) M[a][b] += w * row[a] * row[b]; }
      };
      Object.keys(tie).forEach(function (id) {
        var b = tie[id], q = P[ix[id]], o = Math.max(b.o * sc, 10);
        for (var ax = 0; ax < 2; ax++) {
          var row = new Array(m).fill(0); row[ax] = 1;
          for (var c = 0; c < b.k; c++) row[2 + c] = CD[c][ax];
          row[2 + b.k] += b.t * CD[b.k][ax];
          add(row, q[ax] - o * CN[b.k][ax], 1);
        }
      });
      for (var c = 0; c < nC; c++) {
        var r1 = new Array(m).fill(0); r1[2 + c] = 1; add(r1, sc * CL[c], 0.05); // near the drawing's own length
        if (c + 1 < nC) { var r2 = new Array(m).fill(0); r2[2 + c] = 1 / CL[c]; r2[3 + c] = -1 / CL[c + 1]; add(r2, 0, 20); } // stretched like the next
        if (floor[c] !== undefined) { var r3 = new Array(m).fill(0); r3[2 + c] = 1; add(r3, floor[c], 1e6); }
      }
      for (var col = 0; col < m; col++) { // Gauss–Jordan
        var piv = col;
        for (var r = col + 1; r < m; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
        var tmp = M[col]; M[col] = M[piv]; M[piv] = tmp; tmp = rhs[col]; rhs[col] = rhs[piv]; rhs[piv] = tmp;
        for (var r = 0; r < m; r++) {
          if (r === col || !M[r][col]) continue;
          var f = M[r][col] / M[col][col];
          for (var k = col; k < m; k++) M[r][k] -= f * M[col][k];
          rhs[r] -= f * rhs[col];
        }
      }
      var x = rhs.map(function (v, i) { return v / M[i][i]; }), more = false;
      for (var c = 0; c < nC; c++) if (x[2 + c] < 0.35 * sc * CL[c] && floor[c] === undefined) { floor[c] = 0.35 * sc * CL[c]; more = true; }
      if (!more) return x;
    }
    return x;
  };
  var xC, VC;
  for (var round0 = 0; round0 < 6; round0++) {
    xC = fitChain(); VC = chain(xC);
    nodes.forEach(function (id, i) { if (tie[id]) A[i] = tied(VC, xC, id); });
    lam.forEach(function (_, i) { if (tie[nodes[i]]) lam[i] = round0 === 5 ? 0 : 1.5; });
    if (round0 < 5) solve(600);
  }
  nodes.forEach(function (id, i) { if (tie[id]) { P[i] = A[i].slice(); hold[i] = true; } });
  var coast = VC, MARG = 14;
  var inLand = function (p) { // left of the coast polyline (seen from south-west to north-east), extended at both ends
    var bi = 0, bd = Infinity, bt = 0;
    for (var k = 0; k + 1 < coast.length; k++) {
      var a = coast[k], b = coast[k + 1], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy;
      var t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2;
      if (k > 0) t = Math.max(0, t);
      if (k < coast.length - 2) t = Math.min(1, t);
      var d = Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
      if (d < bd - 1e-9) { bd = d; bi = k; bt = t; }
    }
    var a2 = coast[bi], b2 = coast[bi + 1], ux = b2[0] - a2[0], uy = b2[1] - a2[1], ul = Math.hypot(ux, uy);
    var q = [a2[0] + ux * bt, a2[1] + uy * bt], n = [uy / ul, -ux / ul]; // n: towards the land
    var side = (p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[1];
    // at a corner the nearest point is the vertex: the side is the one of the bisector there
    if (bt <= 0 || bt >= 1) {
      var v = bt <= 0 ? bi : bi + 1, pa = coast[v - 1], pb = coast[v + 1], c = coast[v];
      if (pa && pb) {
        var n1 = [c[1] - pa[1], -(c[0] - pa[0])], n2 = [pb[1] - c[1], -(pb[0] - c[0])], l1 = Math.hypot(n1[0], n1[1]), l2 = Math.hypot(n2[0], n2[1]);
        n = [n1[0] / l1 + n2[0] / l2, n1[1] / l1 + n2[1] / l2]; var ln = Math.hypot(n[0], n[1]) || 1; n = [n[0] / ln, n[1] / ln];
        side = (p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[1];
      }
    }
    return { side: side, q: q, n: n };
  };
  var ashore = function () {
    var moved = 0;
    nodes.forEach(function (id, i) {
      if (hold[i]) return;
      var r = inLand(P[i]);
      if (r.side >= MARG) return;
      P[i] = [r.q[0] + r.n[0] * MARG, r.q[1] + r.n[1] * MARG]; A[i] = P[i].slice();
      moved++;
    });
    return moved;
  };
  solve(1500); ashore();
  for (var round = 0; round < 40; round++) { var m1 = spread() + ashore(); if (!m1) break; solve(300); ashore(); }
  var pos = {}, taken = {};
  nodes.forEach(function (id, i) {
    var p = snap(P[i]);
    while (taken[p[0] + ',' + p[1]]) p = [p[0] + GRID, p[1]]; // two waypoints in one cell: the next free one
    taken[p[0] + ',' + p[1]] = 1;
    pos[id] = p;
  });
  // turns: every waypoint with the two next to it along a section; pairs: waypoints next to each other
  var trip, tripsAt, pairs, endsAt;
  var seqOf = function (s) {
    var seq = [];
    stops[s.id].forEach(function (st) { if (st.own && fixed[st.id] && seq[seq.length - 1] !== ix[st.id]) seq.push(ix[st.id]); });
    return seq;
  };
  var linkUp = function () {
    trip = []; tripsAt = nodes.map(function () { return []; }); pairs = []; endsAt = nodes.map(function () { return 0; });
    var seen2 = {};
    secs.forEach(function (s) {
      var seq = seqOf(s);
      if (seq.length) { endsAt[seq[0]]++; endsAt[seq[seq.length - 1]]++; }
      for (var k = 1; k < seq.length; k++) {
        var pk = Math.min(seq[k - 1], seq[k]) + '-' + Math.max(seq[k - 1], seq[k]);
        if (!seen2[pk]) { seen2[pk] = 1; pairs.push([seq[k - 1], seq[k]]); }
        if (k + 1 < seq.length) { var t3 = [seq[k - 1], seq[k], seq[k + 1]]; trip.push(t3); tripsAt[seq[k]].push(t3); }
      }
    });
  };
  linkUp();
  var cosAt = function (t3) {
    var a = pos[nodes[t3[0]]], w = pos[nodes[t3[1]]], b = pos[nodes[t3[2]]];
    var ux = w[0] - a[0], uy = w[1] - a[1], vx = b[0] - w[0], vy = b[1] - w[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    return lu && lv ? (ux * vx + uy * vy) / lu / lv : 1;
  };
  var worstNear = function (i) { // the sharpest turn at i and at the waypoints next to it
    var m = 1, around = [i];
    tripsAt[i].forEach(function (t3) { around.push(t3[0], t3[2]); });
    around.forEach(function (j) { tripsAt[j].forEach(function (t3) { m = Math.min(m, cosAt(t3)); }); });
    return m;
  };
  var tryMove = function (i, q, better) { // move waypoint i to q if the turns around it get better (or no worse)
    var key = q[0] + ',' + q[1], p = pos[nodes[i]];
    if (taken[key] || inLand(q).side < MARG * 0.5) return false;
    for (var j = 0; j < nodes.length; j++) if (j !== i && pos[nodes[j]] && dist(pos[nodes[j]], q) < 14 && dist(pos[nodes[j]], p) >= 14) return false; // not onto another
    var before = worstNear(i);
    pos[nodes[i]] = q;
    var after = worstNear(i);
    if (better ? after <= before + 1e-9 : after < Math.min(before, -0.05) - 1e-9) { pos[nodes[i]] = p; return false; }
    delete taken[p[0] + ',' + p[1]]; taken[key] = 1;
    return true;
  };
  // a waypoint kept only for the shape of the line(s) through it (no junction, no line ends there, not by the sea) is
  // let go, becoming an ordinary stop along the line, when the line turns back at it or next to it, or it ends up right
  // next to another waypoint
  for (var pass1 = 0; pass1 < 6; pass1++) {
    var dropped = 0;
    trip.forEach(function (t3) {
      var i = t3[1], id = nodes[i];
      if (!fixed[id] || endsAt[i] || hold[i] || REF[id] || !fixed[nodes[t3[0]]] || !fixed[nodes[t3[2]]]) return;
      var pk = function (t) { return Math.min(t[0], t[2]) + '-' + Math.max(t[0], t[2]); };
      if (tripsAt[i].some(function (t) { return pk(t) !== pk(t3); })) return; // the lines through it go different ways
      var w = pos[id];
      var sharpNext = [t3[0], t3[2]].some(function (j) { return tripsAt[j].some(function (t) { return cosAt(t) <= -0.3; }); });
      if (cosAt(t3) > -0.3 && !sharpNext && Math.min(dist(w, pos[nodes[t3[0]]]), dist(w, pos[nodes[t3[2]]])) >= 16) return;
      delete fixed[id]; delete taken[w[0] + ',' + w[1]]; delete pos[id];
      dropped++;
    });
    if (!dropped) break;
    linkUp();
  }
  // No line may turn back on itself (a turn sharper than 90°): such a waypoint is moved to the corner between its
  // neighbours, if that is free and makes it better
  for (var pass0 = 0; pass0 < 4; pass0++) {
    trip.forEach(function (t3) {
      if (cosAt(t3) > -0.3 || hold[t3[1]]) return;
      var a = pos[nodes[t3[0]]], b = pos[nodes[t3[2]]], w = pos[nodes[t3[1]]];
      [[b[0], a[1]], [a[0], b[1]]].sort(function (m, n) { return dist(m, w) - dist(n, w); })
        .some(function (q) { return tryMove(t3[1], q, true); });
    });
  }
  // straighten: an edge that is nearly at 0/45/90° is made exactly so by moving one end a little (the one with fewer
  // edges, not one tied to the coast), so the lines run straight instead of with small jogs. A few passes.
  var nDeg = nodes.map(function () { return 0; });
  pairs.forEach(function (e) { nDeg[e[0]]++; nDeg[e[1]]++; });
  var JOG = 14;
  for (var pass = 0; pass < 8; pass++) {
    var straightened = 0;
    pairs.forEach(function (e) {
      var pa = pos[nodes[e[0]]], pb = pos[nodes[e[1]]], dx = pb[0] - pa[0], dy = pb[1] - pa[1], ax = Math.abs(dx), ay = Math.abs(dy);
      if (!ax || !ay || ax === ay) return; // already straight
      var sx = Math.sign(dx), sy = Math.sign(dy);
      // moves of b that make it straight: level, plumb, or onto the diagonal (either way)
      var cands = [[0, -dy], [-dx, 0], [0, sy * (ax - ay)], [sx * (ay - ax), 0]].filter(function (m) { return Math.hypot(m[0], m[1]) <= JOG; });
      if (!cands.length) return;
      cands.sort(function (m, n) { return Math.hypot(m[0], m[1]) - Math.hypot(n[0], n[1]); });
      var mv = cands[0], ia = e[0], ib = e[1];
      // which end moves: not a tied one, then the one with fewer edges
      var moveB = hold[ib] !== hold[ia] ? !hold[ib] : nDeg[ib] <= nDeg[ia];
      if (hold[ia] && hold[ib]) return;
      var who = moveB ? ib : ia, d = moveB ? mv : [-mv[0], -mv[1]], p = pos[nodes[who]];
      if (tryMove(who, [p[0] + d[0], p[1] + d[1]], false)) straightened++; // not into the sea, no new sharp turn
    });
    if (!straightened) break;
  }

  // any real point → the diagram: scaled real place plus the shift of the waypoints around it (inverse distance)
  var live = nodes.filter(function (id) { return pos[id]; });
  var shift = live.map(function (id) { return [pos[id][0] - geo[id][0] * S, pos[id][1] - geo[id][1] * S]; });
  var field = function (g) {
    var q = [g[0] * S, g[1] * S], sx = 0, sy = 0, sw = 0;
    for (var i = 0; i < live.length; i++) {
      var d2 = Math.pow(geo[live[i]][0] - g[0], 2) + Math.pow(geo[live[i]][1] - g[1], 2);
      if (d2 < 1e-6) return pos[live[i]].slice();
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

  // ---------- the outline ----------
  // the coast of the drawing, laid on the final layout like its stations; beyond its ends it runs on out of sight, and
  // the land reaches to the edges of the view (no land borders)
  var BIG = 6000, c0 = coast[0], c1 = coast[1], cz = coast[coast.length - 1], l0 = dist(c0, c1);
  var start = [c0[0] - (BIG * (c1[0] - c0[0])) / l0, c0[1] - (BIG * (c1[1] - c0[1])) / l0], end = [cz[0], cz[1] - BIG];
  var toD2 = function (ps) { return 'M' + ps.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); };
  var land = toD2([start].concat(coast, [end, [-BIG, -BIG], [-BIG, BIG]])) + 'Z';
  var sea = toD2([start].concat(coast, [end, [BIG, -BIG], [BIG, BIG], [-BIG, BIG]])) + 'Z';
  var border = '';

  // ---------- frame ----------
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  var grow = function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); };

  Object.keys(pos).forEach(function (id) { grow(pos[id]); });
  coast.forEach(grow); // the whole coast is in the frame
  minX -= 70; maxX += 80; minY -= 14; maxY += 12; // room for the names on both sides
  var order = {}; // the stops of each section in order along it (stations and today's halts)
  secs.forEach(function (s) { order[s.id] = stops[s.id].map(function (st) { return st.id; }); });
  return { pos: pos, paths: paths, order: order, land: land, border: border, sea: sea, box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
};
