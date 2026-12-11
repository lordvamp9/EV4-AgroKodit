-- Extracción mediante CALL para la pauta de evaluación.
CREATE PROCEDURE extraer_auditoria(IN desde date, IN hasta date, INOUT datos jsonb)
LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.id DESC), '[]'::jsonb)
  INTO datos FROM reporte_auditoria(desde, hasta) r;
END $$;
