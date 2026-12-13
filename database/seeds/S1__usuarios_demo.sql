-- Usuarios de demostración (contraseñas: Conductor#2027 / Operador#2027, hash bcrypt)
-- La red vial y las observaciones se cargan con: python -m app.seed  (o scripts/importar_osm.py)
INSERT INTO users (email, full_name, password_hash, role) VALUES
('operador@ayaruta.pe', 'Operador Centro de Control', '$2b$10$4pZ2BJpL8Mr7P7cXvPF8TO0O7dZobTfopv5mso1bNNUrTs9vRLAJO', 'operador')
ON CONFLICT (email) DO NOTHING;
