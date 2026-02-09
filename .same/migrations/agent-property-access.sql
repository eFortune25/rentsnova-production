-- Allow agents to access properties and units of their active landlords
-- Run this after create-landlord-agents-table.sql

-- ============================================
-- PROPERTIES RLS for Agents
-- ============================================

-- Drop existing agent policy if any
DROP POLICY IF EXISTS "Agents can view assigned properties" ON public.properties;

-- Create new policy: Agents can view properties of their active landlords
CREATE POLICY "Agents can view landlord properties"
  ON public.properties
  FOR SELECT
  USING (
    -- Landlord can see their own properties
    landlord_id = auth.uid()
    OR
    -- Agent can see properties if they have an active relationship with the landlord
    EXISTS (
      SELECT 1 FROM public.landlord_agents la
      WHERE la.agent_id = auth.uid()
        AND la.landlord_id = properties.landlord_id
        AND la.status = 'active'
    )
    OR
    -- Public can see properties with published units (for listings)
    EXISTS (
      SELECT 1 FROM public.units u
      WHERE u.property_id = properties.id
        AND u.is_published = true
        AND u.status = 'vacant'
    )
  );

-- ============================================
-- UNITS RLS for Agents
-- ============================================

-- Drop existing agent policy if any
DROP POLICY IF EXISTS "Agents can view assigned units" ON public.units;

-- Create new policy: Agents can view units of their active landlords' properties
CREATE POLICY "Agents can view landlord units"
  ON public.units
  FOR SELECT
  USING (
    -- Landlord can see units in their properties
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
    OR
    -- Agent can see units if they have an active relationship with the property's landlord
    EXISTS (
      SELECT 1 FROM public.properties p
      JOIN public.landlord_agents la ON la.landlord_id = p.landlord_id
      WHERE p.id = units.property_id
        AND la.agent_id = auth.uid()
        AND la.status = 'active'
    )
    OR
    -- Public can see published vacant units (for listings)
    (units.is_published = true AND units.status = 'vacant')
  );

-- ============================================
-- UNITS UPDATE for Agents (optional - allows agents to publish/update)
-- ============================================

-- Allow agents to update units they have access to
DROP POLICY IF EXISTS "Agents can update landlord units" ON public.units;

CREATE POLICY "Agents can update landlord units"
  ON public.units
  FOR UPDATE
  USING (
    -- Landlord can update their own units
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
    OR
    -- Agent can update units if they have an active relationship
    EXISTS (
      SELECT 1 FROM public.properties p
      JOIN public.landlord_agents la ON la.landlord_id = p.landlord_id
      WHERE p.id = units.property_id
        AND la.agent_id = auth.uid()
        AND la.status = 'active'
    )
  );

-- Comments
COMMENT ON POLICY "Agents can view landlord properties" ON public.properties IS 'Agents with active landlord relationship can view all properties of that landlord';
COMMENT ON POLICY "Agents can view landlord units" ON public.units IS 'Agents with active landlord relationship can view all units of that landlord';
COMMENT ON POLICY "Agents can update landlord units" ON public.units IS 'Agents with active landlord relationship can update units (publish, etc)';
