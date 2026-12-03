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
- `schema.js`: el plànol esquemàtic: amplia les zones denses (sobretot Barcelona); cada línia passa per les estacions
  d'enllaç i per les que calen per seguir el recorregut real, amb trams a 0°/45°/90°; la resta d'estacions, al punt de la
  línia més proper. Catalunya és una silueta dibuixada a mà amb uns quants punts clau (Aran, Andorra, Cap de Creus, golf de Roses, deltes
  del Llobregat i de l'Ebre, frontera de Ponent), amb costats a 0°/45°/90°; la costa s'aparta mar endins fins que totes les
  estacions queden a terra. Fronteres terrestres en ratllat, mar en blau, territoris veïns en gris.
- `ferrocarril.js`: el visor (SVG, zoom i arrossegament, línia de temps, llegenda amb km per companyia, fitxa del tram).


Web estàtica, sense compilació: GitHub Pages serveix la branca `main` tal qual. Abans era a `deiyx.cat/ferrocarril` (repo rellenos.github.io), d'on ve l'historial.
