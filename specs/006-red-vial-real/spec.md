# 006 · Red vial real del Área Metropolitana de Ayacucho

**Objetivo de tesis:** OE2/OE4. El ruteo, el pronóstico y el mapa de calor deben trabajar sobre la red
vial real de los cinco distritos del AMA (Ayacucho, Carmen Alto, San Juan Bautista, Jesús Nazareno y
Andrés Avelino Cáceres Dorregaray), no sobre una malla de demostración.

## Historias
- **HU-13** Como conductor quiero planificar rutas entre cualquier par de puntos del AMA, para usar la
  app en mis viajes reales.
- **HU-14** Como investigador quiero que la red provenga de datos abiertos reproducibles (OpenStreetMap),
  para que los resultados de la tesis puedan verificarse.

## Criterios de aceptación
```gherkin
Escenario: la red se construye desde los datos limpios de OSM
  Dado ama_vias.geojson y ama_intersecciones.geojson de datos/limpios/osm
  Cuando ejecuto backend/scripts/construir_red_ama.py
  Entonces obtengo un archivo de red con nodos en cada intersección y extremo de vía
  Y cada vía se divide en aristas entre intersecciones consecutivas
  Y las vías de doble sentido generan dos aristas dirigidas y las de sentido único una

Escenario: atributos por tipo de vía
  Dada una vía de clase trunk, primary, secondary, tertiary, residential u otra
  Entonces su capacidad (veh/h) y velocidad libre (km/h) salen de la tabla del plan
  Y si OSM indica velocidad máxima, esa velocidad prevalece

Escenario: semáforos
  Dado un semáforo de OSM (traffic_signals) a menos de 25 m de una intersección
  Entonces la intersección queda semaforizada con ciclo 90 s y verde 40 s

Escenario: carga en la base de datos
  Dado AYARUTA_SEED_NETWORK=ama y una base vacía
  Cuando arranca la API
  Entonces se cargan los nodos y aristas del AMA con su celda H3 y distrito
  Y una ruta entre la Plaza de Armas y la UNSCH se calcula con éxito

Escenario: la malla de pruebas sigue disponible
  Dado AYARUTA_SEED_NETWORK=malla (valor por defecto en pruebas)
  Entonces se carga la malla 7×7 reproducible del centro histórico
```
Pruebas: `test_build_network_splits_at_intersections`, `test_build_network_oneway_and_speed`,
`test_build_network_marks_signals`, `test_ama_network_routes_plaza_to_unsch`.
