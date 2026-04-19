ALTER TABLE public.reembolsos_log 
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','succeeded','failed','canceled'));

UPDATE public.reembolsos_log 
SET status = 'succeeded' 
WHERE refund_id = 're_3TLAXkRtPVjPGUwK1AbTuBs8';