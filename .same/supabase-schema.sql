-- RentsNova V1 Database Schema
-- Run this in your Supabase SQL Editor to set up the database
-- Tables are created first, then RLS policies are added after

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- STEP 1: CREATE ALL TABLES
-- ============================================

-- PROFILES TABLE
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('tenant', 'landlord', 'agent', 'admin')),
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PROPERTIES TABLE
CREATE TABLE properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Canada',
  description TEXT,
  photos TEXT[] DEFAULT '{}',
  video_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- UNITS TABLE
CREATE TABLE units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  bedrooms INTEGER NOT NULL DEFAULT 1,
  bathrooms INTEGER NOT NULL DEFAULT 1,
  square_feet INTEGER,
  rent_amount DECIMAL(10,2) NOT NULL,
  deposit_amount DECIMAL(10,2),
  status TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied', 'maintenance')),
  description TEXT,
  photos TEXT[] DEFAULT '{}',
  amenities TEXT[] DEFAULT '{}',
  is_published BOOLEAN DEFAULT FALSE,
  published_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AGENT INVITATIONS TABLE
CREATE TABLE agent_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  agent_email TEXT NOT NULL,
  agent_id UUID REFERENCES profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL
);

-- AGENT ASSIGNMENTS TABLE
CREATE TABLE agent_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('property', 'unit')),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES units(id) ON DELETE CASCADE,
  can_publish BOOLEAN DEFAULT TRUE,
  can_message BOOLEAN DEFAULT TRUE,
  can_mark_tour BOOLEAN DEFAULT TRUE,
  can_view_applications BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unit_required_for_unit_scope CHECK (
    scope = 'property' OR (scope = 'unit' AND unit_id IS NOT NULL)
  )
);

-- CONVERSATIONS TABLE
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES profiles(id),
  tour_completed BOOLEAN DEFAULT FALSE,
  tour_completed_by UUID REFERENCES profiles(id),
  tour_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- MESSAGES TABLE
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('tenant', 'landlord', 'agent', 'admin')),
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- APPLICATIONS TABLE
CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'pending_review', 'agent_recommended', 'approved', 'rejected')),
  payment_intent_id TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  payment_amount DECIMAL(10,2) NOT NULL,
  paid_at TIMESTAMPTZ,
  employment_status TEXT,
  annual_income DECIMAL(12,2),
  current_address TEXT,
  move_in_date DATE,
  additional_notes TEXT,
  agent_recommendation TEXT CHECK (agent_recommendation IN ('approve', 'reject', 'neutral')),
  agent_notes TEXT,
  agent_reviewed_at TIMESTAMPTZ,
  landlord_decision TEXT CHECK (landlord_decision IN ('approved', 'rejected')),
  landlord_notes TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- TENANT ASSIGNMENTS TABLE
CREATE TABLE tenant_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  landlord_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES applications(id),
  lease_start_date DATE NOT NULL,
  lease_end_date DATE,
  monthly_rent DECIMAL(10,2) NOT NULL,
  deposit_paid BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RENT SCHEDULES TABLE
CREATE TABLE rent_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_assignment_id UUID NOT NULL REFERENCES tenant_assignments(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'partial')),
  paid_amount DECIMAL(10,2),
  paid_at TIMESTAMPTZ,
  proof_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- STEP 2: ENABLE RLS ON ALL TABLES
-- ============================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE rent_schedules ENABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 3: CREATE RLS POLICIES
-- ============================================

-- PROFILES POLICIES
CREATE POLICY "Users can view their own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- PROPERTIES POLICIES
CREATE POLICY "Landlords can manage their properties"
  ON properties FOR ALL
  USING (auth.uid() = landlord_id);

CREATE POLICY "Agents can view assigned properties"
  ON properties FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE aa.property_id = properties.id
        AND aa.agent_id = auth.uid()
    )
  );

CREATE POLICY "Public can view properties with published units"
  ON properties FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM units u
      WHERE u.property_id = properties.id
        AND u.is_published = TRUE
        AND u.status = 'vacant'
    )
  );

-- UNITS POLICIES
CREATE POLICY "Landlords can manage their units"
  ON units FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM properties p
      WHERE p.id = units.property_id
        AND p.landlord_id = auth.uid()
    )
  );

CREATE POLICY "Agents can view assigned units"
  ON units FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE (aa.property_id = units.property_id OR aa.unit_id = units.id)
        AND aa.agent_id = auth.uid()
    )
  );

CREATE POLICY "Agents can update assigned units"
  ON units FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE (aa.property_id = units.property_id OR aa.unit_id = units.id)
        AND aa.agent_id = auth.uid()
    )
  );

CREATE POLICY "Public can view published listings"
  ON units FOR SELECT
  USING (is_published = TRUE AND status = 'vacant');

-- AGENT INVITATIONS POLICIES
CREATE POLICY "Landlords can manage their invitations"
  ON agent_invitations FOR ALL
  USING (auth.uid() = landlord_id);

CREATE POLICY "Agents can view their invitations"
  ON agent_invitations FOR SELECT
  USING (
    agent_email = (SELECT email FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Agents can accept invitations"
  ON agent_invitations FOR UPDATE
  USING (
    agent_email = (SELECT email FROM profiles WHERE id = auth.uid())
    AND status = 'pending'
  );

-- AGENT ASSIGNMENTS POLICIES
CREATE POLICY "Landlords can manage their agent assignments"
  ON agent_assignments FOR ALL
  USING (auth.uid() = landlord_id);

CREATE POLICY "Agents can view their assignments"
  ON agent_assignments FOR SELECT
  USING (auth.uid() = agent_id);

-- CONVERSATIONS POLICIES
CREATE POLICY "Participants can view conversations"
  ON conversations FOR SELECT
  USING (auth.uid() IN (tenant_id, landlord_id, agent_id));

CREATE POLICY "Tenants can create conversations"
  ON conversations FOR INSERT
  WITH CHECK (auth.uid() = tenant_id);

CREATE POLICY "Landlords and agents can update conversations"
  ON conversations FOR UPDATE
  USING (auth.uid() IN (landlord_id, agent_id));

-- MESSAGES POLICIES
CREATE POLICY "Participants can view messages"
  ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() IN (c.tenant_id, c.landlord_id, c.agent_id)
    )
  );

CREATE POLICY "Participants can send messages"
  ON messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id
        AND auth.uid() IN (c.tenant_id, c.landlord_id, c.agent_id)
    )
    AND sender_id = auth.uid()
  );

-- APPLICATIONS POLICIES
CREATE POLICY "Tenants can create applications after tour"
  ON applications FOR INSERT
  WITH CHECK (
    tenant_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = conversation_id
        AND c.tenant_id = auth.uid()
        AND c.tour_completed = TRUE
    )
  );

CREATE POLICY "Tenants can view their applications"
  ON applications FOR SELECT
  USING (auth.uid() = tenant_id);

CREATE POLICY "Landlords can manage applications"
  ON applications FOR ALL
  USING (auth.uid() = landlord_id);

CREATE POLICY "Agents can view assigned applications"
  ON applications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE aa.agent_id = auth.uid()
        AND aa.can_view_applications = TRUE
        AND (aa.property_id = (SELECT property_id FROM units WHERE id = applications.unit_id)
             OR aa.unit_id = applications.unit_id)
    )
  );

CREATE POLICY "Agents can add recommendations"
  ON applications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM agent_assignments aa
      WHERE aa.agent_id = auth.uid()
        AND aa.can_view_applications = TRUE
        AND (aa.property_id = (SELECT property_id FROM units WHERE id = applications.unit_id)
             OR aa.unit_id = applications.unit_id)
    )
  );

-- TENANT ASSIGNMENTS POLICIES
CREATE POLICY "Landlords can manage tenant assignments"
  ON tenant_assignments FOR ALL
  USING (auth.uid() = landlord_id);

CREATE POLICY "Tenants can view their assignments"
  ON tenant_assignments FOR SELECT
  USING (auth.uid() = tenant_id);

-- RENT SCHEDULES POLICIES
CREATE POLICY "Landlords can manage rent schedules"
  ON rent_schedules FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM tenant_assignments ta
      WHERE ta.id = rent_schedules.tenant_assignment_id
        AND ta.landlord_id = auth.uid()
    )
  );

CREATE POLICY "Tenants can view their rent schedules"
  ON rent_schedules FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tenant_assignments ta
      WHERE ta.id = rent_schedules.tenant_assignment_id
        AND ta.tenant_id = auth.uid()
    )
  );

-- ============================================
-- STEP 4: CREATE TRIGGERS
-- ============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_properties_updated_at
  BEFORE UPDATE ON properties
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_units_updated_at
  BEFORE UPDATE ON units
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_agent_assignments_updated_at
  BEFORE UPDATE ON agent_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_conversations_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_applications_updated_at
  BEFORE UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_tenant_assignments_updated_at
  BEFORE UPDATE ON tenant_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-unpublish unit when occupied
CREATE OR REPLACE FUNCTION unpublish_occupied_unit()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'occupied' AND OLD.status != 'occupied' THEN
    NEW.is_published = FALSE;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER unpublish_on_occupied
  BEFORE UPDATE ON units
  FOR EACH ROW EXECUTE FUNCTION unpublish_occupied_unit();

-- Create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'tenant')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
