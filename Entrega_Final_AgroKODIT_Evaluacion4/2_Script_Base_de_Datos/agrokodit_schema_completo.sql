-- ============================================================================
-- AgroKODIT — Script consolidado de Base de Datos (PostgreSQL 18.7)
-- Incluye las 7 migraciones versionadas (001 a 007): 25 tablas en 3FN,
-- disparadores de inmutabilidad (SQL 55000) y procedimiento extraer_auditoria.
-- ============================================================================

-- >>> INICIO MIGRACION: 001_agrokodit.sql
CREATE TABLE empresa(id integer PRIMARY KEY CHECK(id=1), nombre text NOT NULL);
INSERT INTO empresa VALUES (1,'AgroKODIT');
CREATE TABLE rol(nombre text PRIMARY KEY CHECK(nombre IN ('Administrador','Jefe','Trabajador')));
INSERT INTO rol VALUES ('Administrador'),('Jefe'),('Trabajador');
CREATE TABLE usuario(
 id serial PRIMARY KEY, empresa integer NOT NULL DEFAULT 1 REFERENCES empresa, nombre text NOT NULL,
 rut text NOT NULL UNIQUE, correo text NOT NULL UNIQUE CHECK(correo=lower(correo)),
 rol text NOT NULL REFERENCES rol(nombre), activo boolean NOT NULL DEFAULT true,
 hash text NOT NULL, version integer NOT NULL DEFAULT 1
);
CREATE TABLE predio(id serial PRIMARY KEY, empresa integer NOT NULL DEFAULT 1 REFERENCES empresa, nombre text NOT NULL UNIQUE, ubicacion text NOT NULL);
CREATE TABLE huerto(id serial PRIMARY KEY, predio integer NOT NULL REFERENCES predio, nombre text NOT NULL, UNIQUE(predio,nombre));
CREATE TABLE cultivo(id serial PRIMARY KEY,nombre text NOT NULL UNIQUE);
CREATE TABLE variedad(id serial PRIMARY KEY,cultivo integer NOT NULL REFERENCES cultivo,nombre text NOT NULL, UNIQUE(cultivo,nombre));
CREATE TABLE cuartel(id serial PRIMARY KEY,huerto integer NOT NULL REFERENCES huerto,variedad integer NOT NULL REFERENCES variedad,nombre text NOT NULL, hectareas numeric(9,3) NOT NULL CHECK(hectareas>0), UNIQUE(huerto,nombre));
CREATE TABLE temporada(id serial PRIMARY KEY,nombre text NOT NULL UNIQUE,inicio date NOT NULL,fin date NOT NULL CHECK(fin>=inicio));
CREATE TABLE labor(id serial PRIMARY KEY,nombre text NOT NULL UNIQUE, es_cosecha boolean NOT NULL DEFAULT false);
INSERT INTO labor(nombre,es_cosecha) VALUES ('Poda',false),('Raleo',false),('Riego',false),('Cosecha',true);
CREATE TABLE calidad(nombre text PRIMARY KEY);
INSERT INTO calidad VALUES ('Exportación Premium'),('Clase A'),('Clase B'),('Agroindustria');
CREATE TABLE cuadrilla(id serial PRIMARY KEY,nombre text NOT NULL UNIQUE,jefe integer NOT NULL REFERENCES usuario, estado text NOT NULL DEFAULT 'Borrador' CHECK(estado IN ('Borrador','Activa','Archivada')));
CREATE UNIQUE INDEX uq_jefe_vigente ON cuadrilla(jefe) WHERE estado<>'Archivada';
CREATE TABLE collera(id serial PRIMARY KEY, cuadrilla integer NOT NULL REFERENCES cuadrilla, nombre text NOT NULL, trabajador1 integer NOT NULL REFERENCES usuario, trabajador2 integer NOT NULL REFERENCES usuario, CHECK(trabajador1<>trabajador2), UNIQUE(cuadrilla,nombre), UNIQUE(id,cuadrilla));
-- Índice común a ambas posiciones, actualizado atómicamente con la pareja.
CREATE TABLE membresia(trabajador integer PRIMARY KEY REFERENCES usuario, collera integer NOT NULL REFERENCES collera);
CREATE FUNCTION reservar_pareja() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN INSERT INTO membresia VALUES(NEW.trabajador1,NEW.id),(NEW.trabajador2,NEW.id); RETURN NEW; END $$;
CREATE TRIGGER reservar AFTER INSERT ON collera FOR EACH ROW EXECUTE FUNCTION reservar_pareja();
CREATE TABLE jornada(id serial PRIMARY KEY,cuadrilla integer NOT NULL REFERENCES cuadrilla,jefe integer NOT NULL REFERENCES usuario,temporada integer NOT NULL REFERENCES temporada, fecha date NOT NULL,
 meta numeric(12,2) NOT NULL CHECK(meta>=0), entrada_prevista time NOT NULL, horas_previstas numeric(4,2) NOT NULL CHECK(horas_previstas>0 AND horas_previstas<=24), cierre timestamptz, UNIQUE(cuadrilla,fecha), UNIQUE(id,cuadrilla));
CREATE TABLE asignacion(id serial PRIMARY KEY,jornada integer NOT NULL,cuadrilla integer NOT NULL,collera integer NOT NULL,cuartel integer NOT NULL REFERENCES cuartel,labor integer NOT NULL REFERENCES labor,inicio time NOT NULL, fin time NOT NULL CHECK(fin>inicio),FOREIGN KEY(jornada,cuadrilla) REFERENCES jornada(id,cuadrilla), FOREIGN KEY(collera,cuadrilla) REFERENCES collera(id,cuadrilla));
CREATE INDEX ix_asignacion_turno ON asignacion(jornada,collera,inicio,fin);
CREATE TABLE asistencia(id serial PRIMARY KEY,jornada integer NOT NULL REFERENCES jornada,trabajador integer NOT NULL REFERENCES usuario,ausente boolean NOT NULL DEFAULT false, entrada time,salida time,horas numeric(6,2) GENERATED ALWAYS AS (round(extract(epoch FROM (salida-entrada))/3600,2)) STORED,
 jefe_firma integer REFERENCES usuario, firmado timestamptz, huella text, UNIQUE(jornada,trabajador),
 CHECK((ausente AND entrada IS NULL AND salida IS NULL) OR (NOT ausente AND entrada IS NOT NULL AND (salida IS NULL OR salida>entrada))),
 CHECK((firmado IS NULL AND jefe_firma IS NULL AND huella IS NULL) OR (firmado IS NOT NULL AND jefe_firma IS NOT NULL AND huella IS NOT NULL AND (ausente OR salida IS NOT NULL))));
CREATE TABLE faena(id serial PRIMARY KEY,asignacion integer NOT NULL REFERENCES asignacion, inicio time NOT NULL, fin time NOT NULL CHECK(fin>inicio));
CREATE TABLE incidencia(id serial PRIMARY KEY,jornada integer NOT NULL REFERENCES jornada, asignacion integer NOT NULL REFERENCES asignacion, tipo text NOT NULL, detalle text NOT NULL,creado timestamptz NOT NULL DEFAULT now());
CREATE TABLE cosecha(id serial PRIMARY KEY, operacion uuid NOT NULL UNIQUE, folio text NOT NULL UNIQUE, jornada integer NOT NULL REFERENCES jornada, asignacion integer NOT NULL REFERENCES asignacion,
 fecha date NOT NULL,jefe integer NOT NULL REFERENCES usuario, cuadrilla integer NOT NULL REFERENCES cuadrilla,collera integer NOT NULL REFERENCES collera,trabajador1 integer NOT NULL REFERENCES usuario,trabajador2 integer NOT NULL REFERENCES usuario,
 predio integer NOT NULL REFERENCES predio,huerto integer NOT NULL REFERENCES huerto,cuartel integer NOT NULL REFERENCES cuartel,variedad integer NOT NULL REFERENCES variedad,
 hectareas numeric(9,3) NOT NULL,calidad text NOT NULL REFERENCES calidad,bruto numeric(12,2) NOT NULL CHECK(bruto>0),merma numeric(12,2) NOT NULL CHECK(merma BETWEEN 0 AND bruto),neto numeric(12,2) GENERATED ALWAYS AS (bruto-merma) STORED,
 aporte1 numeric(12,2),aporte2 numeric(12,2),observacion text NOT NULL DEFAULT '',causa text NOT NULL DEFAULT '',foto jsonb NOT NULL, huella text NOT NULL,creado timestamptz NOT NULL DEFAULT now(),
 CHECK((aporte1 IS NULL AND aporte2 IS NULL) OR (aporte1 IS NOT NULL AND aporte2 IS NOT NULL AND aporte1>=0 AND aporte2>=0 AND aporte1+aporte2=bruto-merma)));
CREATE TABLE anulacion(id serial PRIMARY KEY,cosecha integer NOT NULL UNIQUE REFERENCES cosecha,jefe integer NOT NULL REFERENCES usuario,motivo text NOT NULL,creado timestamptz NOT NULL DEFAULT now());
CREATE TABLE archivo(id serial PRIMARY KEY,clave text NOT NULL UNIQUE,tipo text NOT NULL,usuario integer NOT NULL REFERENCES usuario,cosecha integer REFERENCES cosecha,creado timestamptz NOT NULL DEFAULT now());
CREATE TABLE auditoria(id bigserial PRIMARY KEY,actor integer NOT NULL REFERENCES usuario, accion text NOT NULL,recurso integer,detalle jsonb NOT NULL DEFAULT '{}',creado timestamptz NOT NULL DEFAULT now());
CREATE INDEX ix_cosecha_fecha ON cosecha(fecha,cuadrilla);
CREATE INDEX ix_cosecha_persona1 ON cosecha(trabajador1,fecha);
CREATE INDEX ix_cosecha_persona2 ON cosecha(trabajador2,fecha);
CREATE FUNCTION inmutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Registro inmutable' USING ERRCODE='55000'; END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['cosecha','anulacion','auditoria','collera','faena','asignacion','incidencia'] LOOP
 EXECUTE format('CREATE TRIGGER preservar BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION inmutable()',t); END LOOP; END $$;
CREATE TRIGGER firma_inmutable BEFORE UPDATE OR DELETE ON asistencia FOR EACH ROW WHEN (OLD.firmado IS NOT NULL) EXECUTE FUNCTION inmutable();
CREATE TRIGGER jornada_inmutable BEFORE UPDATE OR DELETE ON jornada FOR EACH ROW WHEN (OLD.cierre IS NOT NULL) EXECUTE FUNCTION inmutable();

-- <<< FIN MIGRACION: 001_agrokodit.sql

-- >>> INICIO MIGRACION: 002_jornadas.sql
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

-- <<< FIN MIGRACION: 002_jornadas.sql

-- >>> INICIO MIGRACION: 003_integridad.sql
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

-- <<< FIN MIGRACION: 003_integridad.sql

-- >>> INICIO MIGRACION: 004_jefaturas.sql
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

-- <<< FIN MIGRACION: 004_jefaturas.sql

-- >>> INICIO MIGRACION: 005_reporte_auditoria.sql
-- La autorización del usuario se verifica en la API antes de consultar esta función.
-- SECURITY INVOKER conserva los permisos del rol de conexión, sin elevar privilegios.
CREATE FUNCTION reporte_auditoria(desde date, hasta date)
RETURNS TABLE(id bigint, creado timestamptz, actor text, accion text, recurso integer)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT a.id, a.creado, u.nombre::text, a.accion, a.recurso
  FROM auditoria a JOIN usuario u ON u.id = a.actor
  WHERE a.creado::date BETWEEN coalesce(desde, '-infinity'::date)
                            AND coalesce(hasta, 'infinity'::date)
  ORDER BY a.id DESC;
$$;

-- <<< FIN MIGRACION: 005_reporte_auditoria.sql

-- >>> INICIO MIGRACION: 006_cancelacion_plan.sql
CREATE FUNCTION proteger_plan() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    RAISE EXCEPTION 'Planificación inmutable' USING ERRCODE='55000';
  END IF;
  IF EXISTS(SELECT 1 FROM jornada WHERE id=OLD.jornada AND cierre IS NOT NULL)
    OR EXISTS(SELECT 1 FROM faena WHERE asignacion=OLD.id)
    OR EXISTS(SELECT 1 FROM cosecha WHERE asignacion=OLD.id)
    OR EXISTS(SELECT 1 FROM incidencia WHERE asignacion=OLD.id)
    OR NOT EXISTS(SELECT 1 FROM auditoria WHERE accion='cancelar planificación'
      AND recurso=OLD.id AND detalle->'asignacion'=to_jsonb(OLD)) THEN
    RAISE EXCEPTION 'Cancelación sin trazabilidad o con actividad' USING ERRCODE='55000';
  END IF;
  RETURN OLD;
END $$;
DROP TRIGGER preservar ON asignacion;
CREATE TRIGGER preservar BEFORE UPDATE OR DELETE ON asignacion
FOR EACH ROW EXECUTE FUNCTION proteger_plan();

-- <<< FIN MIGRACION: 006_cancelacion_plan.sql

-- >>> INICIO MIGRACION: 007_procedimiento_auditoria.sql
-- Extracción mediante CALL para la pauta de evaluación.
CREATE PROCEDURE extraer_auditoria(IN desde date, IN hasta date, INOUT datos jsonb)
LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.id DESC), '[]'::jsonb)
  INTO datos FROM reporte_auditoria(desde, hasta) r;
END $$;

-- <<< FIN MIGRACION: 007_procedimiento_auditoria.sql

