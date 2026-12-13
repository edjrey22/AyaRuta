# 004 · Cuentas, sesión segura y favoritos

## Historias
- **HU-01/02** Como conductor quiero crear mi cuenta e iniciar sesión.
- **HU-12** Como conductor quiero guardar mis destinos frecuentes.

## Criterios de aceptación
```gherkin
Escenario: registro duplicado ⇒ 409 ; datos inválidos ⇒ 422
Escenario: login correcto ⇒ JWT ; incorrecto ⇒ 401 con mensaje claro en la app
Escenario: el token se guarda cifrado (SecureStore) y se envía como Bearer
Escenario: un conductor solo ve y borra sus propios favoritos (ajenos ⇒ 404)
```
Pruebas: `test_register_login_me_flow`, `test_login_wrong_password`, `test_favorites_crud`, `LoginScreen.test.tsx`, `ProfileRegister.test.tsx`.
