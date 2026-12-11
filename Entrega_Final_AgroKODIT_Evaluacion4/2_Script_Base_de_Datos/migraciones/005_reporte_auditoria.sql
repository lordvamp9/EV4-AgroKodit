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
