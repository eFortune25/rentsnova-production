-- Create landlord_agents table to track agent-landlord relationships
-- This allows agents to work with multiple landlords

CREATE TABLE IF NOT EXISTS public.landlord_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landlord_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'revoked')),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Ensure unique landlord-agent pairs
  UNIQUE(landlord_id, agent_id)
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_landlord_agents_landlord ON public.landlord_agents(landlord_id);
CREATE INDEX IF NOT EXISTS idx_landlord_agents_agent ON public.landlord_agents(agent_id);
CREATE INDEX IF NOT EXISTS idx_landlord_agents_status ON public.landlord_agents(status);

-- Enable RLS
ALTER TABLE public.landlord_agents ENABLE ROW LEVEL SECURITY;

-- Landlords can see and manage their agent relationships
CREATE POLICY "Landlords can view their agent relationships"
  ON public.landlord_agents
  FOR SELECT
  USING (landlord_id = auth.uid() OR agent_id = auth.uid());

CREATE POLICY "Landlords can invite agents"
  ON public.landlord_agents
  FOR INSERT
  WITH CHECK (
    landlord_id = auth.uid() AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'landlord')
  );

CREATE POLICY "Landlords can update their agent relationships"
  ON public.landlord_agents
  FOR UPDATE
  USING (landlord_id = auth.uid() OR agent_id = auth.uid());

CREATE POLICY "Landlords can delete their agent relationships"
  ON public.landlord_agents
  FOR DELETE
  USING (landlord_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.landlord_agents TO authenticated;

-- Comments
COMMENT ON TABLE public.landlord_agents IS 'Tracks relationships between landlords and their agents';
COMMENT ON COLUMN public.landlord_agents.status IS 'pending = invited, active = agent accepted, revoked = landlord removed agent';
