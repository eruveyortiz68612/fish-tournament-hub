-- Create enum for social platforms
CREATE TYPE public.social_platform AS ENUM ('TWITTER', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK');

-- Add platforms array to posts table
ALTER TABLE public.posts 
ADD COLUMN plataformas social_platform[] DEFAULT '{}';

-- Create post_approvals table for committee voting
CREATE TABLE public.post_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  approved boolean NOT NULL,
  comentario text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- Enable RLS
ALTER TABLE public.post_approvals ENABLE ROW LEVEL SECURITY;

-- Marketing and Admin can view all approvals
CREATE POLICY "Marketing and Admin can view approvals"
ON public.post_approvals FOR SELECT
USING (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'));

-- Marketing and Admin can insert their own approval
CREATE POLICY "Marketing and Admin can vote"
ON public.post_approvals FOR INSERT
WITH CHECK (
  (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'))
  AND user_id = auth.uid()
);

-- Users can update their own vote
CREATE POLICY "Users can update their own vote"
ON public.post_approvals FOR UPDATE
USING (user_id = auth.uid());

-- Users can delete their own vote
CREATE POLICY "Users can delete their own vote"
ON public.post_approvals FOR DELETE
USING (user_id = auth.uid());

-- Create social_accounts table for connected accounts
CREATE TABLE public.social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform social_platform NOT NULL,
  account_name text NOT NULL,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(platform, account_name)
);

-- Enable RLS
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;

-- Only Marketing and Admin can manage social accounts
CREATE POLICY "Marketing and Admin can manage social accounts"
ON public.social_accounts FOR ALL
USING (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'));

-- Create storage bucket for marketing media
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('marketing-media', 'marketing-media', true, 104857600)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for marketing media
CREATE POLICY "Marketing can upload media"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'marketing-media' 
  AND (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'))
);

CREATE POLICY "Marketing can update media"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'marketing-media' 
  AND (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'))
);

CREATE POLICY "Marketing can delete media"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'marketing-media' 
  AND (has_role(auth.uid(), 'MARKETING') OR has_role(auth.uid(), 'ADMIN'))
);

CREATE POLICY "Anyone can view marketing media"
ON storage.objects FOR SELECT
USING (bucket_id = 'marketing-media');

-- Add trigger for updated_at on social_accounts
CREATE TRIGGER update_social_accounts_updated_at
BEFORE UPDATE ON public.social_accounts
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();