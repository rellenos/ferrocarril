# Camins de ferro

https://ferrocarril.deiyx.cat/

Història del ferrocarril a Catalunya amb un control lliscant d'anys (1848–2026 i els projectes amb data prevista): cada tram, del color de la companyia
que n'era propietària aquell any: les primeres companyies, RENFE (1941), FGC (1979), Adif (2005).
On diverses línies comparteixen un tram es dibuixen en paral·lel. Els projectes (`planned: true`, amb `status`) surten en ratllat.

- `data.js`: companyies, estacions (WGS84), trams (obertura, tancament, ample de via — ibèric, internacional, mètric o de 750 mm —, electrificació,
  propietaris successius, font) i
  fites. Recopilat de fonts públiques (Viquipèdia, Trenscat, cronologies de la FCMAF); cada tram en porta la URL.
- Estacions d'avui (`halts` a cada tram): totes les de Rodalies, Renfe i FGC, tretes de l'índex GTFS de Xarxa i assignades al
  tram més proper; surten quan el tram és obert. L'interruptor «Totes les estacions» les amaga i deixa només les ciutats
  principals i els finals de línia (es recorda al dispositiu). Els noms es col·loquen on caben (dreta, esquerra, dalt, baix) per ordre
  d'importància; al mòbil, només les ciutats principals.
- `base.js`: el contorn de Catalunya projectat (generat a partir de `catalunya.geojson` de Xarxa).
- `schema.js`: el plànol esquemàtic, que no és el mapa real. Els punts clau (finals de línia, enllaços i els que calen per
  seguir el traçat) es col·loquen per mínims quadrats: cada tram conserva la direcció real (arrodonida a 0°/45°/90°), però la llargada depèn sobretot
  de les parades que té. Així les zones denses (Barcelona, la costa) s'obren i les línies llargues i buides s'escurcen.
  Després se separen els punts massa junts i els que gairebé fan recta s'alineen del tot, perquè les línies vagin
  rectes sense esglaons. Els trams es dibuixen a 0°/45°/90° i tots els girs són de 45° (un gir de 90° es talla en dos de 45°), i la resta d'estacions es reparteixen per igual
  al llarg del seu tram. La costa és un traç fet a mà sobre el plànol de Rodalies, de costats rectes: els
  costats conserven la direcció i només s'allarguen o s'escurcen per encaixar amb el plànol. Les estacions de vora mar
  hi queden lligades com al dibuix (per això les línies de la costa la segueixen) i cap altra estació no pot quedar al mar.
  La terra arriba fins a la vora de la vista, sense fronteres; el mar en blau.
- `ferrocarril.js`: el visor (SVG, zoom i arrossegament sense sortir del mapa, línia de temps amb fletxes ‹ › i tecles ← → per anar d'any en any i amb els fets marcats amb punts (en passar-hi es llegeixen, en clicar-hi s'hi salta), colors per companyia, per ample de via, per electrificació o per «canvis» (què s'ha obert i tancat l'últim any o els últims 10 o 25 anys) amb la llegenda i els km de cada un, fitxa del tram).
- `rodalies.js`: les línies de Rodalies d'avui (R1, R2… RT, RG1, RL) amb el seu color i les estacions per on passen. Capa opcional: `routeRodalies` hi troba la via entre aquestes estacions pels trams oberts avui d'ample ibèric (més els enllaços d'avui sense any d'obertura conegut, com el túnel de la Meridiana i el ramal de Glòries, que només surten en aquesta capa) i el visor les dibuixa una al costat de l'altra, més primes, ordenades dins de cada feix segons cap on giren en separar-se perquè no es creuïn sense motiu; triar un altre any la treu.


Web estàtica, sense compilació: GitHub Pages serveix la branca `main` tal qual. Abans era a `deiyx.cat/ferrocarril` (repo rellenos.github.io), d'on ve l'historial.
