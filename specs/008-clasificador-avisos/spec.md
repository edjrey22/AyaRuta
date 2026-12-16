# 008 · Clasificador de avisos entrenado con publicaciones reales

**Objetivo de tesis:** OE3. La IA semántica debe distinguir un incidente vial de un mensaje sin relación con
el tránsito y reconocer su tipo, aprendiendo de textos reales y no solo de reglas escritas a mano.

## Historias
- **HU-17** Como operador quiero que los mensajes que no son incidentes viales queden en revisión, para que
  no alteren las rutas.
- **HU-18** Como conductor quiero que un aviso sea reconocido aunque no use las palabras clave exactas.

## Criterios de aceptación
```gherkin
Escenario: desempeño en datos reales
  Dado el conjunto de prueba de publicaciones de tránsito de Panamá
  Entonces el F1 macro de "incidente" y de "tipo" supera en más de 0,3 a la línea base de clase mayoritaria

Escenario: separa incidentes de mensajes ajenos
  Cuando el texto es "Tránsito lento por accidente de moto en la avenida"
  Entonces la probabilidad de incidente es mayor que 0,8
  Y para "Feliz cumpleaños a mi mamá" es menor que 0,2

Escenario: las reglas siguen mandando cuando reconocen el aviso
  Dado un aviso que las reglas clasifican (p. ej. cierre)
  Entonces la categoría no cambia y la confianza solo puede subir hasta 0,1

Escenario: el modelo completa lo que las reglas no reconocen
  Dado un aviso sin palabra clave conocida pero con alta probabilidad de incidente
  Entonces la categoría proviene del tipo pronosticado (accidente, obstáculo → cierre, peligro → otro)

Escenario: mensajes ajenos quedan pendientes
  Cuando el texto no es un incidente vial
  Entonces la confianza es menor que 0,5 y el aviso queda pendiente de revisión
```
Pruebas: `test_trained_classifier_beats_majority_baseline`, `test_real_classifier_separates_incident_from_chatter`,
`test_hybrid_only_boosts_when_rules_recognize_category`, `test_hybrid_assigns_category_when_rules_do_not`,
`test_hybrid_lowers_confidence_of_non_incident_text`, `test_tokenize_normalizes_and_builds_bigrams`.
