# 003 · Avisos viales interpretados por IA semántica

**Objetivo de tesis:** OE3 — integrar avisos en texto y semáforos al pronóstico del tiempo de viaje.

## Historias
- **HU-07** Como conductor quiero reportar un cierre escribiendo con mis palabras.
- **HU-09** Como operador quiero validar los avisos dudosos antes de que afecten a las rutas.

## Criterios de aceptación
```gherkin
Escenario: interpretación
  Dado el texto "Pasacalle en Jr. Lima desde las 3 pm hasta las 6 pm"
  Entonces category = evento, location_text = "Jr. Lima", starts_at 15:00 y ends_at 18:00 (hora de Lima)

Escenario: severidad
  "cierre parcial / un carril" ⇒ severity 0,5 ; "cierre total" ⇒ severity 1,0

Escenario: baja confianza
  Dado un texto sin categoría ni vía reconocible
  Entonces el aviso queda "pendiente" y no afecta el ruteo
  Y solo un operador puede activarlo o descartarlo (un conductor recibe 403)

Escenario: tolerancia a fallos del LLM
  Si el LLM no responde, el aviso se interpreta con reglas y se guarda igual
```
Pruebas: `tests/unit/test_semantic.py`, `test_low_confidence_alert_is_pending_and_operator_validates`.
