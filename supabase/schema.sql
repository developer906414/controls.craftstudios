-- ============================================================================
-- Minecraft Bedrock Controls Hub (v2 Marketplace + Developer Studio Schema)
-- Active Production Database: cs-control-browser (ybqacpexauxawbnhzvon)
-- ============================================================================

-- 1. User Profiles & Role-Based Access Control
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'Player',
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'creator', 'admin')),
  discord_tag TEXT,
  youtube_url TEXT,
  website_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Controls Marketplace Table (Draft + Published, Multi-Step Assets, Ratings)
CREATE TABLE IF NOT EXISTS public.controls (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  author TEXT NOT NULL CHECK (char_length(author) BETWEEN 2 AND 50),
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Custom',
  device TEXT NOT NULL DEFAULT 'Phone' CHECK (device IN ('Phone', 'Tablet', 'Universal')),
  supported_versions TEXT[] NOT NULL DEFAULT ARRAY['1.21.60', '1.21.50', '1.21.x', '1.20.x'],
  version TEXT NOT NULL DEFAULT '1.0.0',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  downloads INTEGER NOT NULL DEFAULT 0 CHECK (downloads >= 0),
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  button_count INTEGER NOT NULL DEFAULT 0,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  icon_filename TEXT,
  icon_onlyfiles_url TEXT,
  icon_storage_path TEXT,
  preview_filename TEXT NOT NULL,
  preview_onlyfiles_url TEXT,
  preview_storage_path TEXT,
  file_filename TEXT NOT NULL,
  file_onlyfiles_url TEXT,
  file_storage_path TEXT,
  external_download_url TEXT,
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  additional_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 1-5 Star Ratings & Reviews (Strict 1 Review Per User Per Control)
CREATE TABLE IF NOT EXISTS public.control_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  control_id TEXT NOT NULL REFERENCES public.controls(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT control_reviews_unique_user_control UNIQUE (control_id, user_id)
);

-- 4. Automatic Rating Recalculation Trigger
CREATE OR REPLACE FUNCTION public.recalculate_control_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_control_id TEXT;
BEGIN
  target_control_id := COALESCE(NEW.control_id, OLD.control_id);
  UPDATE public.controls
  SET
    rating_avg = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM public.control_reviews
      WHERE control_id = target_control_id
    ), 0.00),
    rating_count = (
      SELECT COUNT(*)::integer
      FROM public.control_reviews
      WHERE control_id = target_control_id
    ),
    updated_at = NOW()
  WHERE id = target_control_id;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_control_rating ON public.control_reviews;
CREATE TRIGGER trg_recalculate_control_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.control_reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_control_rating();

-- 5. Atomic Download Counter Increment RPC
CREATE OR REPLACE FUNCTION public.increment_control_downloads(target_id TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE public.controls
  SET downloads = downloads + 1
  WHERE id = target_id AND status = 'published'
  RETURNING downloads INTO updated_count;
  RETURN COALESCE(updated_count, 0);
END;
$$;

-- 6. Row Level Security Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.control_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are publicly readable"
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Published controls readable by everyone or owner"
  ON public.controls FOR SELECT USING (status = 'published' OR auth.uid() = user_id);

CREATE POLICY "Authenticated users can insert own controls"
  ON public.controls FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can update own controls"
  ON public.controls FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners can delete own controls"
  ON public.controls FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Reviews are publicly readable"
  ON public.control_reviews FOR SELECT USING (true);

CREATE POLICY "Users can insert own review"
  ON public.control_reviews FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own review"
  ON public.control_reviews FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own review"
  ON public.control_reviews FOR DELETE USING (auth.uid() = user_id);
