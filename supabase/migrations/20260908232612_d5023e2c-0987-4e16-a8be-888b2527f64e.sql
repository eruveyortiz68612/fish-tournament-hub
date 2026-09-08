
REVOKE ALL ON FUNCTION public.equipo_editable(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.equipo_editable(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.equipo_editable(uuid) TO authenticated, service_role;
