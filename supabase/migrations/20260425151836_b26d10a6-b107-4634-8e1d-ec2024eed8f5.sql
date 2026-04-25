-- Trigger function: when a new captura_media is inserted, sync the legacy media_url field on capturas
CREATE OR REPLACE FUNCTION public.sync_captura_media_url()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.capturas
     SET media_url = NEW.media_url
   WHERE id = NEW.captura_id
     AND media_url IS NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_captura_media_url ON public.captura_media;

CREATE TRIGGER trg_sync_captura_media_url
AFTER INSERT ON public.captura_media
FOR EACH ROW
EXECUTE FUNCTION public.sync_captura_media_url();

-- Backfill: fix existing capturas that have media but media_url is null
UPDATE public.capturas c
   SET media_url = sub.media_url
  FROM (
    SELECT DISTINCT ON (captura_id) captura_id, media_url
    FROM public.captura_media
    ORDER BY captura_id, created_at ASC
  ) sub
 WHERE c.id = sub.captura_id
   AND c.media_url IS NULL;