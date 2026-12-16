# ADR-001 · Arquitectura limpia en el backend

- **Estado:** aceptada (16/12/2026)
- **Contexto:** la primera versión concentraba en `services/traffic.py` el acceso a la base de datos, la
  caché y los algoritmos; las rutas HTTP consultaban la base directamente. Eso dificultaba probar la
  lógica sin infraestructura y cambiar de proveedor (p. ej. Neon o Upstash en el despliegue gratuito).
- **Decisión:** organizar el backend en cuatro capas (dominio, aplicación, infraestructura,
  presentación) con la regla de dependencia hacia adentro; los casos de uso dependen de puertos
  (`Protocol` de Python) y la raíz de composición inyecta los adaptadores.
- **Consecuencias:**
  - (+) La lógica de negocio se prueba con dobles en memoria, en milisegundos.
  - (+) Cambiar PostgreSQL, Redis o el LLM no toca el dominio ni los casos de uso.
  - (+) Una prueba automática impide que se rompa la regla de dependencia.
  - (−) Más archivos y una capa de traducción entre ORM y entidades.
- **Alternativas descartadas:** mantener servicios con sesión de base de datos (más simple, pero
  acoplado); microservicios (innecesarios para un solo equipo y un dominio pequeño).
