# Camins de ferro

https://ferrocarril.deiyx.cat/

Història del ferrocarril a Catalunya amb un control lliscant d'anys (1848–2026 i els projectes amb data prevista): cada tram, del color de la companyia
que n'era propietària aquell any: les primeres companyies, RENFE (1941), FGC (1979), Adif (2005).
On diverses línies comparteixen un tram es dibuixen en paral·lel. Els projectes (`planned: true`, amb `status`) surten en ratllat.

- `data.js`: companyies, estacions (WGS84), trams (obertura, tancament, electrificació, propietaris successius, font) i
  fites. Recopilat de fonts públiques (Viquipèdia, Trenscat, cronologies de la FCMAF); cada tram en porta la URL.
- Estacions d'avui (`halts` a cada tram): totes les de Rodalies, Renfe i FGC, tretes de l'índex GTFS de Xarxa i assignades al
  tram més proper; surten quan el tram és obert. L'interruptor «Totes les estacions» les amaga i deixa només les ciutats
  principals i els finals de línia (es recorda al dispositiu). Els noms es col·loquen on caben (dreta, esquerra, dalt, baix) per ordre
  d'importància; al mòbil, només les ciutats principals.
- `base.js`: el contorn de Catalunya projectat (generat a partir de `catalunya.geojson` de Xarxa).
- `schema.js`: el plànol esquemàtic, que no és el mapa real. Els punts clau (finals de línia, enllaços i els que calen per
  seguir el traçat) es col·loquen per mínims quadrats: cada tram conserva la direcció real (arrodonida a 0°/45°/90°), però la llargada depèn sobretot
  de les parades que té. Així les zones denses (Barcelona, la costa) s'obren i les línies llargues i buides s'escurcen.
  Després se separen els punts massa junts. Els trams es dibuixen a 0°/45°/90° i la resta d'estacions es reparteixen per igual
  al llarg del seu tram. Catalunya és una silueta de pocs punts, amb costats a 0°/45°/90°.
  Les fronteres són punts que es mouen com les estacions del voltant i s'acosten a la xarxa. La costa, allà on hi passa el tren
  (Maresme, Garraf, Tarragona, l'Ametlla), la marquen les mateixes estacions de vora mar, una mica cap a mar, i així va arran de la línia. Fronteres terrestres en
  ratllat, mar en blau, territoris veïns en gris.
- `ferrocarril.js`: el visor (SVG, zoom i arrossegament sense sortir del mapa, línia de temps amb fletxes ‹ › i tecles ← → per anar d'any en any, llegenda amb km per companyia, fitxa del tram).


Web estàtica, sense compilació: GitHub Pages serveix la branca `main` tal qual. Abans era a `deiyx.cat/ferrocarril` (repo rellenos.github.io), d'on ve l'historial.
