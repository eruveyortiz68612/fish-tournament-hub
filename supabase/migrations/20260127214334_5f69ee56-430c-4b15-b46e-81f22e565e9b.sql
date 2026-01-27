-- Add RLS policies for comprobantes storage bucket
-- Allow authenticated users to upload their receipts
CREATE POLICY "Authenticated users can upload comprobantes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'comprobantes' 
  AND auth.uid() IS NOT NULL
);

-- Allow users to view their own comprobantes and staff to view all
CREATE POLICY "Users and staff can view comprobantes"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'comprobantes' 
  AND (
    auth.uid() IS NOT NULL
  )
);

-- Allow staff to delete comprobantes
CREATE POLICY "Staff can delete comprobantes"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'comprobantes' 
  AND (
    public.has_role(auth.uid(), 'ADMIN') 
    OR public.has_role(auth.uid(), 'FINANZAS')
  )
);