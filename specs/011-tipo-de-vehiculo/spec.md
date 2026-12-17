# 011 · Tipo de vehículo con mini imagen y animaciones

**Objetivo de tesis:** OE4 (aplicativo que comunica la ruta dinámica al conductor). Criterios de la rúbrica
que atiende: 7 (interfaz y experiencia de usuario), 4 (SDD), 5 y 6 (pruebas unitarias y E2E) y 8
(escalabilidad del frontend).

Antes de elegir origen y destino, el conductor indica **en qué va**: auto, mototaxi, moto, combi o
bicicleta, los vehículos que circulan en el Área Metropolitana de Ayacucho. Cada uno tiene una **mini
imagen** plana con los colores del logo «Arco y espadaña» (rojo del arco, moldura, ocre de fachada, verde
del cerro e índigo). La imagen acompaña al conductor en todo el viaje: en el selector, en la espera del
cálculo, en la vista previa y flotando sobre la flecha del mapa 3D. Las animaciones responden a lo que el
conductor hace (elegir, esperar, empezar); ninguna se repite mientras maneja salvo un leve flote del
vehículo sobre la flecha.

## Historias
- **HU-23** Como conductor quiero elegir el tipo de vehículo con una imagen que lo represente, para
  reconocer de un vistazo cómo voy a viajar.
- **HU-24** Como conductor quiero que la app recuerde mi vehículo y lo muestre en la navegación 3D, con la
  hora de llegada que le corresponde, para no tener que elegirlo cada vez.

## Reglas de contenido (datos puntuales)
1. El selector muestra solo la imagen y el nombre de cada vehículo; el elegido se resalta con borde índigo.
2. Los vehículos motorizados usan la ETA del modelo de tráfico del backend (comparten la vía). La bicicleta
   no depende de la congestión: su ETA es la distancia a 15 km/h. Se muestran minutos enteros (mínimo 1).
3. La elección se guarda en el dispositivo (clave `vehiculo`); un valor desconocido vuelve a «Auto».

## Reglas de movimiento
| Momento | Animación | Duración |
|---|---|---|
| Elegir vehículo | La imagen elegida entra rodando desde la izquierda (14 px) y se asienta con un rebote de escala 0,82 → 1 | 320 ms |
| Calculando la ruta | El vehículo cruza una pista punteada, aparece y se desvanece en los extremos | 2,2 s por cruce, mientras dure la espera |
| Vista previa 3D | La placa con el vehículo aparece con un rebote junto a los minutos | 250 ms de espera + resorte |
| Mapa 3D | La placa del vehículo salta sobre la flecha y luego flota 3 px | 450 ms + flote de 1,6 s |

Al abrir la pantalla no se anima nada: la entrada solo responde a la elección. Con «Reducir movimiento»
activado, todo es instantáneo y la placa del mapa no flota.

## Criterios de aceptación
```gherkin
Escenario: elegir el vehículo (HU-23)
  Dada la pantalla del mapa sin ruta
  Cuando el conductor toca «Mototaxi» en «¿En qué vas?»
  Entonces «Mototaxi» queda seleccionado y su imagen entra con la animación de 320 ms
  Y los demás vehículos quedan sin seleccionar

Escenario: espera con el vehículo (HU-23)
  Mientras se calcula la ruta
  Entonces el vehículo elegido recorre la pista junto al texto «Calculando la ruta…»

Escenario: recordar el vehículo (HU-24)
  Dado que el conductor eligió «Bicicleta»
  Cuando vuelve a abrir la app
  Entonces «Bicicleta» sigue seleccionado

Escenario: vehículo en la navegación 3D (HU-24)
  Dada una ruta de 700 m con ETA de tráfico de 140 s
  Cuando el conductor va en mototaxi
  Entonces la vista previa muestra la imagen del mototaxi y «2 min»
  Y el mapa 3D muestra la placa del mototaxi sobre la flecha
  Cuando va en bicicleta
  Entonces la vista previa muestra «3 min» (700 m a 15 km/h)
```
