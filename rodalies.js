// Today's Rodalies de Catalunya lines, as on the official diagram: number, colour, ends and the stations each one
// runs through in order (only the ones needed to fix its way through the network; the viewer finds the track between
// them). Lines with branches have one list per branch.
window.RODALIES = [
  { id: 'R1', color: '#2baada', name: 'Molins de Rei – Maçanet-Massanes', via: 'per Mataró',
    routes: [['molins-de-rei', 'l-hospitalet', 'barcelona-sants', 'placa-catalunya', 'arc-de-triomf', 'clot', 'sant-adria-de-besos', 'mataro', 'blanes', 'macanet-massanes']] },
  { id: 'R2', color: '#00b46b', name: 'Castelldefels – Granollers Centre', via: '',
    routes: [['castelldefels', 'el-prat', 'barcelona-sants', 'passeig-de-gracia', 'clot', 'sant-andreu-comtal', 'montcada-reixac', 'granollers']] },
  { id: 'R2 Nord', color: '#aed03e', name: 'Aeroport – Maçanet-Massanes', via: 'per Granollers Centre',
    routes: [['aeroport-t2', 'el-prat', 'barcelona-sants', 'passeig-de-gracia', 'clot', 'sant-andreu-comtal', 'granollers', 'sant-celoni', 'macanet-massanes']] },
  { id: 'R2 Sud', color: '#007235', name: 'Sant Vicenç de Calders – Barcelona-Estació de França', via: 'per Vilanova i la Geltrú',
    routes: [['sant-vicenc-de-calders', 'vilanova', 'castelldefels', 'el-prat', 'barcelona-sants', 'passeig-de-gracia', 'barcelona-franca']] },
  { id: 'R3', color: '#ff6f3a', name: "L'Hospitalet de Llobregat – Puigcerdà", via: 'per Vic',
    routes: [['l-hospitalet', 'barcelona-sants', 'placa-catalunya', 'arc-de-triomf', 'sant-andreu-arenal', 'montcada-bifurcacio', 'la-garriga', 'vic', 'ripoll', 'puigcerda', 'la-tor-de-querol']] },
  { id: 'R4', color: '#ffc73e', name: 'Sant Vicenç de Calders – Manresa', via: 'per Vilafranca del Penedès',
    routes: [['sant-vicenc-de-calders', 'vilafranca', 'martorell', 'molins-de-rei', 'l-hospitalet', 'barcelona-sants', 'placa-catalunya', 'arc-de-triomf', 'sant-andreu-arenal', 'montcada-bifurcacio', 'cerdanyola', 'sabadell', 'terrassa', 'manresa']] },
  { id: 'R7', color: '#ce8ec0', name: 'Barcelona-Fabra i Puig – Cerdanyola Universitat', via: '',
    routes: [['sant-andreu-arenal', 'montcada-bifurcacio', 'cerdanyola', 'cerdanyola-universitat']] },
  { id: 'R8', color: '#981d79', name: 'Martorell Central – Granollers Centre', via: 'per Cerdanyola Universitat',
    routes: [['martorell', 'castellbisbal', 'cerdanyola-universitat', 'mollet', 'granollers']] },
  { id: 'R11', color: '#007ab6', name: 'Barcelona-Sants – Portbou', via: 'per Granollers Centre i Girona',
    routes: [['barcelona-sants', 'passeig-de-gracia', 'clot', 'sant-andreu-comtal', 'granollers', 'sant-celoni', 'macanet-massanes', 'girona', 'figueres', 'portbou']] },
  { id: 'R13', color: '#ff60a7', name: 'Barcelona-Estació de França – Lleida Pirineus', via: 'per Valls',
    routes: [['barcelona-franca', 'passeig-de-gracia', 'barcelona-sants', 'l-hospitalet', 'martorell', 'vilafranca', 'l-arboc', 'valls', 'la-plana-picamoixons', 'montblanc', 'lleida']] },
  { id: 'R14', color: '#7a6cb1', name: 'Barcelona-Estació de França – Lleida Pirineus', via: 'per Tarragona i Reus',
    routes: [['barcelona-franca', 'passeig-de-gracia', 'barcelona-sants', 'vilanova', 'sant-vicenc-de-calders', 'tarragona', 'reus', 'la-plana-picamoixons', 'montblanc', 'lleida']] },
  { id: 'R15', color: '#a89883', name: "Barcelona-Estació de França – Riba-roja d'Ebre", via: 'per Reus',
    routes: [['barcelona-franca', 'passeig-de-gracia', 'barcelona-sants', 'vilanova', 'sant-vicenc-de-calders', 'tarragona', 'reus', 'mora-la-nova', 'riba-roja']] },
  { id: 'R16', color: '#ca2740', name: 'Barcelona-Estació de França – Tortosa / Ulldecona', via: 'per Tarragona',
    routes: [['barcelona-franca', 'passeig-de-gracia', 'barcelona-sants', 'vilanova', 'sant-vicenc-de-calders', 'tarragona', 'l-aldea', 'tortosa'], ['l-aldea', 'ulldecona']] },
  { id: 'R17', color: '#fe871e', name: 'Barcelona-Estació de França – Salou-Port Aventura', via: 'per Tarragona',
    routes: [['barcelona-franca', 'passeig-de-gracia', 'barcelona-sants', 'vilanova', 'sant-vicenc-de-calders', 'tarragona', 'salou-port-aventura']] },
  { id: 'RT1', color: '#00c6bd', name: 'Tarragona – la Plana-Picamoixons', via: 'per Reus',
    routes: [['tarragona', 'reus', 'la-plana-picamoixons']] },
  { id: 'RT2', color: '#ec9dc6', name: "l'Arboç – Salou-Port Aventura", via: 'per Tarragona',
    routes: [['l-arboc', 'sant-vicenc-de-calders', 'tarragona', 'salou-port-aventura']] },
  { id: 'RG1', color: '#008ccd', name: "L'Hospitalet de Llobregat – Figueres / Portbou", via: 'per Mataró i Girona',
    routes: [['l-hospitalet', 'barcelona-sants', 'placa-catalunya', 'arc-de-triomf', 'clot', 'mataro', 'macanet-massanes', 'girona', 'figueres', 'portbou']] },
  { id: 'RL3', color: '#a09e1d', name: 'Lleida Pirineus – Cervera', via: '',
    routes: [['lleida', 'cervera']] },
  { id: 'RL4', color: '#ffe32e', name: 'Lleida Pirineus – Terrassa Estació del Nord', via: 'per Manresa',
    routes: [['lleida', 'cervera', 'manresa', 'terrassa']] }
];

// Track the Rodalies trains use today that the history does not have as a section of its own (its opening year was
// not found), drawn only in this layer: the Meridiana tunnel from Arc de Triomf to Sant Andreu Arenal (past the old
// Nord station) and the Glòries branch from it to El Clot-Aragó.
window.RODALIES_LINKS = [['arc-de-triomf', 'sant-andreu-arenal'], ['arc-de-triomf', 'clot']];
// points of the drawing the lines pass through without stopping today
window.RODALIES_NOSTOP = ['barcelona-nord', 'la-bordeta'];

// Each line on the diagram: from station to station along the sections open in `year` on Iberian gauge (the track
// Rodalies trains use), the shortest way between the stations listed above. A section that ends at a junction on
// another one's path (a point listed above as passed without stopping) is joined to it there. Returns, per line, its pieces of path in diagram
// coordinates, the stations it stops at, its ends and its length in km.
window.routeRodalies = function (SCH, R, year) {
  var stn = {};
  R.stations.forEach(function (s) { stn[s.id] = s; });
  var hav = function (a, b) {
    var r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 12742 * Math.asin(Math.sqrt(h));
  };
  var near = function (pl, p) { // distance along the polyline of its point nearest to p, and how far p is from it
    var best = 0, bd = Infinity, acc = 0;
    for (var i = 1; i < pl.length; i++) {
      var a = pl[i - 1], b = pl[i], vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy), L2 = L * L || 1e-9;
      var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
      var d = Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
      if (d < bd - 1e-9) { bd = d; best = acc + t * L; }
      acc += L;
    }
    return [best, bd];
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
  // the stops along every usable section, each with its distance along the drawn path
  var lists = [], count = {};
  R.sections.forEach(function (s) {
    var g = s.gaugeBefore && year < s.gaugeBefore.until ? s.gaugeBefore.gauge : s.gauge;
    if (s.planned || s.opened > year || (s.closed != null && year >= s.closed) || g !== 'iberian') return;
    var pl = SCH.paths[s.id];
    if (!pl || !SCH.order[s.id]) return;
    var st = SCH.order[s.id].filter(function (id) { return SCH.pos[id] && stn[id]; }).map(function (id) { return { id: id, t: near(pl, SCH.pos[id])[0] }; });
    st.forEach(function (x) { count[x.id] = (count[x.id] || 0) + 1; });
    lists.push({ pl: pl, st: st });
  });
  // junctions: a point passed without stopping that ends a section and lies on another section's path is joined to it
  var skip = {};
  (window.RODALIES_NOSTOP || []).forEach(function (id) { skip[id] = 1; });
  lists.forEach(function (L) {
    [L.st[0], L.st[L.st.length - 1]].forEach(function (e) {
      if (!e || count[e.id] > 1 || !skip[e.id]) return;
      lists.forEach(function (M) {
        if (M === L || M.st.some(function (x) { return x.id === e.id; })) return;
        var n = near(M.pl, SCH.pos[e.id]);
        if (n[1] > 1.5) return;
        M.st.push({ id: e.id, t: n[0] });
        M.st.sort(function (a, b) { return a.t - b.t; });
      });
    });
  });
  var adj = {};
  var edge = function (a, b, geo) {
    var km = hav(stn[a], stn[b]);
    (adj[a] = adj[a] || []).push({ to: b, w: km + 0.01, km: km, pts: geo });
    (adj[b] = adj[b] || []).push({ to: a, w: km + 0.01, km: km, pts: geo.slice().reverse() });
  };
  lists.forEach(function (L) {
    for (var k = 1; k < L.st.length; k++) edge(L.st[k - 1].id, L.st[k].id, slice(L.pl, L.st[k - 1].t, L.st[k].t));
  });
  (window.RODALIES_LINKS || []).forEach(function (l) { // straight, or a 45° piece then a straight one
    var a = SCH.pos[l[0]], b = SCH.pos[l[1]];
    if (!a || !b) return;
    var dx = b[0] - a[0], dy = b[1] - a[1], m = Math.min(Math.abs(dx), Math.abs(dy));
    edge(l[0], l[1], m < 0.5 ? [a, b] : [a, [a[0] + Math.sign(dx) * m, a[1] + Math.sign(dy) * m], b]);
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
  return (window.RODALIES || []).map(function (line) {
    var res = { line: line, parts: [], stops: [], ends: {}, km: 0, missing: [] }, seen = {};
    var stop = function (id) { if (!seen[id] && !skip[id]) { seen[id] = 1; res.stops.push(id); } };
    line.routes.forEach(function (via) {
      var pts = [], push = function () { if (pts.length > 1) res.parts.push(pts); pts = []; };
      res.ends[via[0]] = 1; res.ends[via[via.length - 1]] = 1;
      stop(via[0]);
      for (var k = 1; k < via.length; k++) {
        var st = path(via[k - 1], via[k]);
        if (!st) { res.missing.push(via[k - 1] + '–' + via[k]); push(); continue; }
        st.forEach(function (x) {
          stop(x.e.to); res.km += x.e.km;
          x.e.pts.forEach(function (p) { var l = pts[pts.length - 1]; if (!l || Math.abs(l[0] - p[0]) > 1e-6 || Math.abs(l[1] - p[1]) > 1e-6) pts.push(p); });
        });
      }
      push();
    });
    return res;
  });
};
