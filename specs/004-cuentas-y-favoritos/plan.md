# 004 · Plan técnico

- **Identidad:** tabla `users` (correo único en minúsculas, `role` ∈ {conductor, operador, admin}).
- **Contraseñas:** bcrypt (`core/security.py::hash_password`); nunca se devuelven ni se registran en logs.
- **Sesión:** JWT HS256 firmado con `AYARUTA_JWT_SECRET`, expiración configurable, `sub = id` del usuario.
  La API no guarda sesión (principio 4 de la constitución): cualquier réplica valida el token.
- **Autorización:** dependencias `current_user` y `require_role(...)` en `api/deps.py`.
- **App móvil:** `AuthContext` guarda el token en `expo-secure-store` (cifrado por el sistema operativo)
  y el cliente HTTP lo envía como `Authorization: Bearer`.
- **Favoritos:** tabla `favorites (user_id → users ON DELETE CASCADE)`; toda consulta filtra por `user_id`
  del token, de modo que un favorito ajeno responde 404 (no 403, para no revelar que existe).
- **Abuso:** límite de 10 intentos de login por minuto por IP en el borde (WAF de Cloudflare) y límite
  general por IP en la API.
- **Endpoints:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET|POST /favorites`,
  `DELETE /favorites/{fav_id}` (ver `openapi.yaml`).
