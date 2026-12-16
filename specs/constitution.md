# Constitución del proyecto AyaRuta

1. **Primero la especificación.** Ningún endpoint ni pantalla se programa sin `spec.md` con criterios
   de aceptación y sin estar en `openapi.yaml`.
2. **Fidelidad a la tesis.** Los algoritmos implementan las ecuaciones del proyecto de tesis
   (BPR (5), HCM (6), Gi* (4), peso dinámico (8)) y sus pruebas usan valores calculados a mano.
3. **Pruebas antes de fusionar.** Cobertura mínima de 85 % en el backend y 70 % en la app;
   todo criterio de aceptación tiene al menos una prueba que lo nombra.
4. **API sin estado.** Ninguna réplica guarda sesión: todo estado vive en PostgreSQL o Redis,
   para poder escalar horizontalmente.
5. **Degradación elegante.** Si Redis o el LLM fallan, el sistema sigue respondiendo (más lento,
   nunca caído).
6. **Datos abiertos y privacidad.** Solo se usan fuentes libres; los datos personales (correo) no
   salen del rol de aplicación ni se exponen en analítica.
7. **Accesible y legible al volante.** Tipografía hiperlegible, objetivos táctiles ≥ 48 dp,
   contraste AA y mensajes en español claro.
8. **Arquitectura limpia y SOLID.** El dominio no depende de frameworks; los casos de uso dependen de
   puertos y la infraestructura los implementa (ADR-001). La regla se verifica en
   `backend/tests/unit/test_arquitectura.py`.
