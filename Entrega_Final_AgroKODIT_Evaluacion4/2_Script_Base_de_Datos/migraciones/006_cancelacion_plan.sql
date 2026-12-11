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
