// Schematic layout for Camins de ferro: a network diagram instead of the real map.
//   1. the projected positions are distorted so the dense areas get room (Barcelona most, then Tarragona–Reus,
//      Girona, Manresa): each centre pushes points away with r' = r + a·s·(1 − e^(−r/s)), i.e. a magnification of
//      1 + a near the centre that fades to a constant shift far away
//   2. junctions and line ends are "anchors": they keep their distorted position (snapped to a small grid)
//   3. between consecutive anchors a line is drawn with one straight leg and one 45° leg (octilinear); of the two
//      possible orders, the one closer to the real stations in between is kept
//   4. the other stations are spread along that path in proportion to their real distances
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
  var GRID = 6;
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
  var bestRoute = function (a, b, between, hubA) {
    var rs = routes(a, b);
    if (rs.length === 1) return rs[0];
    if (!between.length) return hubA ? rs[0] : rs[1]; // the straight leg leaves the busier end
    var cost = rs.map(function (r) { return between.reduce(function (s, p) { return s + polyDist(p, r); }, 0); });
    return cost[0] <= cost[1] ? rs[0] : rs[1];
  };

  // ---------- stations ----------
  var stn = {}, warped = {};
  R.stations.forEach(function (s) { stn[s.id] = s; warped[s.id] = warp(proj(s.lat, s.lon)); });
  var secs = R.sections.filter(function (s) { return s.stations.every(function (id) { return stn[id]; }); });
  var anchor = {}, deg = {};
  secs.forEach(function (s) {
    anchor[s.stations[0]] = 1; anchor[s.stations[s.stations.length - 1]] = 1;
    s.stations.forEach(function (id) { deg[id] = (deg[id] || 0) + 1; });
  });
  var pos = {};
  Object.keys(anchor).forEach(function (id) { pos[id] = snap(warped[id]); });

  // ---------- sections ----------
  var paths = {};
  secs.forEach(function (s) {
    var ids = s.stations, out = [];
    var idx = []; // indices of the anchors along this section
    ids.forEach(function (id, i) { if (anchor[id]) idx.push(i); });
    for (var k = 1; k < idx.length; k++) {
      var i0 = idx[k - 1], i1 = idx[k], a = pos[ids[i0]], b = pos[ids[i1]];
      var mids = ids.slice(i0 + 1, i1);
      var route = bestRoute(a, b, mids.map(function (id) { return warped[id]; }), (deg[ids[i0]] || 0) >= (deg[ids[i1]] || 0));
      // spread the stations in between along the route, by their real distances
      if (mids.length) {
        var geo = [ids[i0]].concat(mids, [ids[i1]]).map(function (id) { return warped[id]; });
        var cum = [0];
        for (var g = 1; g < geo.length; g++) cum.push(cum[g - 1] + Math.hypot(geo[g][0] - geo[g - 1][0], geo[g][1] - geo[g - 1][1]));
        var rl = [0];
        for (var q = 1; q < route.length; q++) rl.push(rl[q - 1] + Math.hypot(route[q][0] - route[q - 1][0], route[q][1] - route[q - 1][1]));
        mids.forEach(function (id, m) {
          if (pos[id]) return; // placed by another section already
          var t = (cum[m + 1] / (cum[cum.length - 1] || 1)) * rl[rl.length - 1];
          var j = 1;
          while (j < route.length - 1 && rl[j] < t) j++;
          var f = (t - rl[j - 1]) / ((rl[j] - rl[j - 1]) || 1);
          pos[id] = [route[j - 1][0] + (route[j][0] - route[j - 1][0]) * f, route[j - 1][1] + (route[j][1] - route[j - 1][1]) * f];
        });
      }
      (out.length ? route.slice(1) : route).forEach(function (p) { out.push(p); });
    }
    paths[s.id] = out;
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
  var octi = function (pts, tol, closed) {
    var w = pts.map(function (p) { return warp(p); });
    var s;
    if (closed) {
      var far = 0, fd = 0;
      w.forEach(function (p, i) { var dd = Math.hypot(p[0] - w[0][0], p[1] - w[0][1]); if (dd > fd) { fd = dd; far = i; } });
      s = dp(w.slice(0, far + 1), tol).concat(dp(w.slice(far), tol).slice(1));
    } else s = dp(w, tol);
    if (s.length < 2) return '';
    var out = [s[0]];
    for (var i = 1; i < s.length; i++) {
      var r = routes(s[i - 1], s[i]);
      // the variant closer to the real outline between the two vertices
      var pick = r[0];
      if (r.length > 1) {
        var i0 = w.indexOf(s[i - 1]), i1 = w.indexOf(s[i]), between = i0 >= 0 && i1 > i0 ? w.slice(i0 + 1, i1) : [];
        if (between.length) {
          var c0 = between.reduce(function (t, p) { return t + polyDist(p, r[0]); }, 0), c1 = between.reduce(function (t, p) { return t + polyDist(p, r[1]); }, 0);
          pick = c0 <= c1 ? r[0] : r[1];
        }
      }
      pick.slice(1).forEach(function (p) { out.push(p); });
    }
    return 'M' + out.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + (closed ? 'Z' : '');
  };
  var land = parse(B.land).filter(function (r) { return r.pts.length > 12; }).map(function (r) { return octi(r.pts, 3, true); }).join('');
  var border = parse(B.border).map(function (r) { return octi(r.pts, 3, false); }).join('');

  // ---------- frame ----------
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  var grow = function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); };
  parse(land).forEach(function (r) { r.pts.forEach(grow); });
  Object.keys(pos).forEach(function (id) { grow(pos[id]); });
  return { pos: pos, paths: paths, land: land, border: border, box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
};
