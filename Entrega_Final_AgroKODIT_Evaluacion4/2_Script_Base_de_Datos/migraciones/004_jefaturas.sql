CREATE TABLE asignacion_jefe (
 id bigserial PRIMARY KEY,
 cuadrilla integer NOT NULL REFERENCES cuadrilla,
 jefe integer NOT NULL REFERENCES usuario,
 estado text NOT NULL,
 desde timestamptz NOT NULL DEFAULT now()
);
INSERT INTO asignacion_jefe(cuadrilla,jefe,estado) SELECT id,jefe,estado FROM cuadrilla;
CREATE FUNCTION conservar_jefatura() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO asignacion_jefe(cuadrilla,jefe,estado) VALUES(NEW.id,NEW.jefe,NEW.estado);
 RETURN NEW;
END $$;
CREATE TRIGGER jefatura_inicial AFTER INSERT ON cuadrilla FOR EACH ROW EXECUTE FUNCTION conservar_jefatura();
CREATE TRIGGER jefatura_cambio AFTER UPDATE ON cuadrilla FOR EACH ROW
 WHEN (OLD.jefe IS DISTINCT FROM NEW.jefe OR OLD.estado IS DISTINCT FROM NEW.estado)
 EXECUTE FUNCTION conservar_jefatura();
CREATE TRIGGER jefatura_inmutable BEFORE UPDATE OR DELETE ON asignacion_jefe FOR EACH ROW EXECUTE FUNCTION inmutable();
CREATE INDEX ix_jefatura_historial ON asignacion_jefe(cuadrilla,desde,id);
