-- Impide mutaciones directas con la cuenta de aplicación, incluso fuera de Express.
CREATE FUNCTION proteger_jornada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE j integer; cerrada timestamptz;
BEGIN
 IF TG_TABLE_NAME IN ('faena','incidencia','cosecha') THEN
   SELECT jornada INTO STRICT j FROM asignacion WHERE id=NEW.asignacion;
   IF TG_TABLE_NAME <> 'faena' THEN
     IF NEW.jornada<>j THEN RAISE EXCEPTION 'Asignación incompatible' USING ERRCODE='23514'; END IF;
   END IF;
 ELSIF TG_TABLE_NAME='anulacion' THEN SELECT jornada INTO STRICT j FROM cosecha WHERE id=NEW.cosecha;
 ELSE j:=NEW.jornada; END IF;
 SELECT cierre INTO STRICT cerrada FROM jornada WHERE id=j FOR UPDATE;
 IF cerrada IS NOT NULL THEN RAISE EXCEPTION 'Jornada cerrada' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['asignacion','asistencia','faena','incidencia','cosecha','anulacion'] LOOP
 EXECUTE format('CREATE TRIGGER jornada_abierta BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION proteger_jornada()',t); END LOOP; END $$;
CREATE TRIGGER no_borrar_asistencia BEFORE DELETE ON asistencia FOR EACH ROW EXECUTE FUNCTION inmutable();
