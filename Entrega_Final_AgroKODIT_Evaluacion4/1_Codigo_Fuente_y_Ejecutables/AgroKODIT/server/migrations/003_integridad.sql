CREATE FUNCTION validar_equipo() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(821422);
 IF NOT EXISTS(SELECT 1 FROM usuario WHERE id=NEW.jefe AND activo AND rol='Jefe') THEN
  RAISE EXCEPTION 'Jefe inválido' USING ERRCODE='23514';
 END IF;
 IF NEW.estado='Activa' AND (SELECT count(*) FROM collera WHERE cuadrilla=NEW.id)<2 THEN
  RAISE EXCEPTION 'Se requieren dos colleras' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER equipo_valido BEFORE INSERT OR UPDATE ON cuadrilla FOR EACH ROW EXECUTE FUNCTION validar_equipo();
CREATE FUNCTION validar_integrantes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(821422);
 IF (SELECT estado FROM cuadrilla WHERE id=NEW.cuadrilla)<>'Borrador' OR
 (SELECT count(*) FROM usuario WHERE id IN(NEW.trabajador1,NEW.trabajador2) AND activo AND rol='Trabajador')<>2 THEN
  RAISE EXCEPTION 'Collera incompatible' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER integrantes_validos BEFORE INSERT ON collera FOR EACH ROW EXECUTE FUNCTION validar_integrantes();
CREATE FUNCTION validar_asignacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(821422);
 IF EXISTS(SELECT 1 FROM asignacion WHERE jornada=NEW.jornada AND collera=NEW.collera AND inicio<NEW.fin AND fin>NEW.inicio) THEN
  RAISE EXCEPTION 'Asignaciones solapadas' USING ERRCODE='23505';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER asignacion_valida BEFORE INSERT ON asignacion FOR EACH ROW EXECUTE FUNCTION validar_asignacion();
