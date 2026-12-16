# Criterio 16 · Presentación y dominio del tema

- `Presentacion_AyaRuta.pptx`: 17 diapositivas para la sustentación (problema, solución, arquitectura limpia,
  algoritmos, datos reales y modelos, pruebas, escalabilidad, resultados en la red real y conclusiones).
- `Guion_y_preguntas.md`: guion por diapositiva (≈ 15 min) y respuestas preparadas a preguntas probables del jurado.

## Demostración en vivo (5 min)
```bash
cd infra/docker && docker compose up --build -d          # API + PostgreSQL + Redis + NGINX
open http://localhost:8080/docs                           # contrato interactivo
cd ../../mobile && npm ci && EXPO_PUBLIC_API_URL=http://<IP-local>:8080 npx expo start
```
Recorrido sugerido: mapa de calor → ruta Mariscal Cáceres → Ramón Castilla → reportar "Cierre total
del Jr. Lima" → recalcular y mostrar que la ruta lo evita → `/stats`.
