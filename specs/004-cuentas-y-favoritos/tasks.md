# 004 · Tareas
- [x] T1 Hash bcrypt y JWT con prueba de manipulación del token (`tests/unit/test_cache_security.py::test_jwt_roundtrip_and_tampering`, `test_password_hashing`)
- [x] T2 Registro con 409 por duplicado y 422 por datos inválidos (`test_register_validation`)
- [x] T3 Login y perfil (`test_register_login_me_flow`, `test_login_wrong_password`, `test_me_requires_token`)
- [x] T4 CRUD de favoritos (`test_favorites_crud`)
- [x] T5 Aislamiento de favoritos entre conductores (`test_favorites_are_private_to_their_owner`)
- [x] T6 Pantallas de inicio de sesión y registro con validación previa (`LoginScreen.test.tsx`, `ProfileRegister.test.tsx`)
- [x] T7 Token Bearer en el cliente HTTP (`client.test.ts`)
- [x] T8 Flujo E2E registro → login en la app (`mobile/e2e/maestro/01_registro_login.yaml`)
