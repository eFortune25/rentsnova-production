-- ============================================
-- INSPECTIONS MODULE - Database Schema
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. INSPECTIONS TABLE
CREATE TABLE IF NOT EXISTS public.inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('CHECK_IN', 'CHECK_OUT')),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'LOCKED')),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  lease_id UUID REFERENCES public.leases(id) ON DELETE SET NULL,
  tenant_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  landlord_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ,
  locked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 2. INSPECTION ROOMS TABLE
CREATE TABLE IF NOT EXISTS public.inspection_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id UUID NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  room_name TEXT NOT NULL,
  room_order INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INSPECTION MEDIA TABLE
CREATE TABLE IF NOT EXISTS public.inspection_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id UUID NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.inspection_rooms(id) ON DELETE SET NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('video', 'photo')),
  storage_path TEXT NOT NULL,
  file_name TEXT,
  duration_seconds INTEGER, -- For videos
  size_bytes BIGINT NOT NULL DEFAULT 0,
  thumbnail_path TEXT, -- For video thumbnails
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. INSPECTION FINDINGS TABLE
CREATE TABLE IF NOT EXISTS public.inspection_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id UUID NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.inspection_rooms(id) ON DELETE SET NULL,
  category TEXT, -- e.g., 'damage', 'wear', 'cleaning', 'missing'
  severity TEXT CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT NOT NULL,
  estimated_cost DECIMAL(10, 2),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. INSPECTION SIGNATURES TABLE
CREATE TABLE IF NOT EXISTS public.inspection_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id UUID NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('tenant', 'agent', 'landlord')),
  signed_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  signature_data TEXT, -- Base64 signature image or text
  ip_address TEXT,
  user_agent TEXT,
  UNIQUE(inspection_id, role)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_inspections_property ON public.inspections(property_id);
CREATE INDEX IF NOT EXISTS idx_inspections_unit ON public.inspections(unit_id);
CREATE INDEX IF NOT EXISTS idx_inspections_lease ON public.inspections(lease_id);
CREATE INDEX IF NOT EXISTS idx_inspections_tenant ON public.inspections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_inspections_landlord ON public.inspections(landlord_id);
CREATE INDEX IF NOT EXISTS idx_inspections_status ON public.inspections(status);
CREATE INDEX IF NOT EXISTS idx_inspection_rooms_inspection ON public.inspection_rooms(inspection_id);
CREATE INDEX IF NOT EXISTS idx_inspection_media_inspection ON public.inspection_media(inspection_id);
CREATE INDEX IF NOT EXISTS idx_inspection_media_room ON public.inspection_media(room_id);
CREATE INDEX IF NOT EXISTS idx_inspection_findings_inspection ON public.inspection_findings(inspection_id);
CREATE INDEX IF NOT EXISTS idx_inspection_signatures_inspection ON public.inspection_signatures(inspection_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_signatures ENABLE ROW LEVEL SECURITY;

-- ============================================
-- INSPECTIONS POLICIES
-- ============================================

-- Landlords can see their own inspections
CREATE POLICY "landlord_view_inspections"
  ON public.inspections FOR SELECT TO authenticated
  USING (landlord_id = auth.uid());

-- Landlords can create inspections
CREATE POLICY "landlord_create_inspections"
  ON public.inspections FOR INSERT TO authenticated
  WITH CHECK (landlord_id = auth.uid() OR created_by = auth.uid());

-- Landlords can update their inspections (when not locked)
CREATE POLICY "landlord_update_inspections"
  ON public.inspections FOR UPDATE TO authenticated
  USING (landlord_id = auth.uid())
  WITH CHECK (landlord_id = auth.uid());

-- Landlords can delete draft inspections
CREATE POLICY "landlord_delete_inspections"
  ON public.inspections FOR DELETE TO authenticated
  USING (landlord_id = auth.uid() AND status = 'DRAFT');

-- Tenants can view inspections for their lease
CREATE POLICY "tenant_view_inspections"
  ON public.inspections FOR SELECT TO authenticated
  USING (tenant_id = auth.uid());

-- Tenants can create inspections for their lease
CREATE POLICY "tenant_create_inspections"
  ON public.inspections FOR INSERT TO authenticated
  WITH CHECK (tenant_id = auth.uid() AND created_by = auth.uid());

-- Tenants can update draft inspections they created
CREATE POLICY "tenant_update_inspections"
  ON public.inspections FOR UPDATE TO authenticated
  USING (tenant_id = auth.uid() AND created_by = auth.uid() AND status = 'DRAFT')
  WITH CHECK (tenant_id = auth.uid() AND status != 'LOCKED');

-- Agents can view inspections for their assigned landlords
CREATE POLICY "agent_view_inspections"
  ON public.inspections FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.landlord_agents la
      WHERE la.agent_id = auth.uid()
        AND la.landlord_id = inspections.landlord_id
        AND la.status = 'active'
    )
  );

-- Agents can create inspections for assigned landlords
CREATE POLICY "agent_create_inspections"
  ON public.inspections FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.landlord_agents la
      WHERE la.agent_id = auth.uid()
        AND la.landlord_id = landlord_id
        AND la.status = 'active'
    )
  );

-- Agents can update inspections (when not locked)
CREATE POLICY "agent_update_inspections"
  ON public.inspections FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.landlord_agents la
      WHERE la.agent_id = auth.uid()
        AND la.landlord_id = inspections.landlord_id
        AND la.status = 'active'
    ) AND status != 'LOCKED'
  )
  WITH CHECK (status != 'LOCKED');

-- ============================================
-- INSPECTION ROOMS POLICIES
-- ============================================

-- Users can view rooms for inspections they can access
CREATE POLICY "view_inspection_rooms"
  ON public.inspection_rooms FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_rooms.inspection_id
        AND (i.landlord_id = auth.uid() OR i.tenant_id = auth.uid() OR i.agent_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  );

-- Users can manage rooms for inspections they created (when not locked)
CREATE POLICY "manage_inspection_rooms"
  ON public.inspection_rooms FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_rooms.inspection_id
        AND i.status != 'LOCKED'
        AND (i.created_by = auth.uid() OR i.landlord_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_id
        AND i.status != 'LOCKED'
    )
  );

-- ============================================
-- INSPECTION MEDIA POLICIES
-- ============================================

-- Users can view media for inspections they can access
CREATE POLICY "view_inspection_media"
  ON public.inspection_media FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_media.inspection_id
        AND (i.landlord_id = auth.uid() OR i.tenant_id = auth.uid() OR i.agent_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  );

-- Users can add media to inspections (when not locked)
CREATE POLICY "add_inspection_media"
  ON public.inspection_media FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_id
        AND i.status != 'LOCKED'
        AND (i.landlord_id = auth.uid() OR i.tenant_id = auth.uid() OR i.created_by = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  );

-- Users can delete their own media (when not locked)
CREATE POLICY "delete_inspection_media"
  ON public.inspection_media FOR DELETE TO authenticated
  USING (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_media.inspection_id
        AND i.status != 'LOCKED'
    )
  );

-- ============================================
-- INSPECTION FINDINGS POLICIES
-- ============================================

-- Users can view findings for inspections they can access
CREATE POLICY "view_inspection_findings"
  ON public.inspection_findings FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_findings.inspection_id
        AND (i.landlord_id = auth.uid() OR i.tenant_id = auth.uid() OR i.agent_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  );

-- Landlords and agents can manage findings (when not locked)
CREATE POLICY "manage_inspection_findings"
  ON public.inspection_findings FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_findings.inspection_id
        AND i.status != 'LOCKED'
        AND (i.landlord_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_id
        AND i.status != 'LOCKED'
    )
  );

-- ============================================
-- INSPECTION SIGNATURES POLICIES
-- ============================================

-- Users can view signatures for inspections they can access
CREATE POLICY "view_inspection_signatures"
  ON public.inspection_signatures FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_signatures.inspection_id
        AND (i.landlord_id = auth.uid() OR i.tenant_id = auth.uid() OR i.agent_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.landlord_agents la
            WHERE la.agent_id = auth.uid() AND la.landlord_id = i.landlord_id AND la.status = 'active'
          ))
    )
  );

-- Users can add their own signature (when not locked)
CREATE POLICY "add_inspection_signature"
  ON public.inspection_signatures FOR INSERT TO authenticated
  WITH CHECK (
    signed_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.inspections i
      WHERE i.id = inspection_id
        AND i.status != 'LOCKED'
    )
  );

-- ============================================
-- STORAGE BUCKET FOR INSPECTION MEDIA
-- ============================================

-- Create storage bucket for inspection media (run separately if needed)
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('inspection-media', 'inspection-media', false)
-- ON CONFLICT (id) DO NOTHING;

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_inspections_updated_at
  BEFORE UPDATE ON public.inspections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inspection_rooms_updated_at
  BEFORE UPDATE ON public.inspection_rooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inspection_findings_updated_at
  BEFORE UPDATE ON public.inspection_findings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- DONE!
-- ============================================
