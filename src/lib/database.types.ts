/**
 * RentsNova V1 Database Types
 * These types mirror the Supabase database schema
 */

// User roles - Agents can ONLY be invited by landlords
export type UserRole = 'tenant' | 'landlord' | 'agent' | 'admin';

// Supported languages
export type SupportedLanguage = 'en' | 'fr';

// User profile stored in profiles table
export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string; // E.164 format (e.g., +237612345678, +14155551234)
  avatar_url?: string;
  profile_completed: boolean; // Whether user has completed onboarding
  // Global expansion fields
  country_code?: string; // ISO 3166-1 alpha-2 (e.g., CM, US, FR)
  preferred_language?: SupportedLanguage; // 'en' or 'fr'
  created_at: string;
  updated_at: string;
}

// Property types
export type PropertyType = 'building' | 'compound' | 'house' | 'duplex' | 'apartment' | 'commercial' | 'land';

// Unit types
export type UnitType = 'studio' | 'apartment' | 'house' | 'duplex' | 'compound' | 'warehouse' | 'other';

// Property owned by a landlord (internal container for units)
export interface Property {
  id: string;
  landlord_id: string;
  // Identity
  name: string;
  property_type: PropertyType;
  unit_count: number;
  // Location
  country: string; // Country name for display
  country_code?: string; // ISO 3166-1 alpha-2 (e.g., CM, US, FR)
  city: string;
  state: string; // State/Region
  neighborhood: string; // Quarter - very important in Africa
  address?: string; // Optional specific address
  zip_code?: string;
  // Currency (ISO 4217)
  currency?: string; // e.g., XAF, USD, EUR, NGN
  currency_locked?: boolean; // True after first unit is created
  // Description (internal only - not public)
  description?: string;
  // Media
  photos: string[];
  // Timestamps
  created_at: string;
  updated_at: string;
}

// Unit within a property
export type UnitStatus = 'vacant' | 'occupied' | 'maintenance';

export interface Unit {
  id: string;
  property_id: string;
  label: string; // e.g., "Unit 1A", "Apt 201"
  unit_type?: UnitType; // Studio, apartment, house, etc.
  bedrooms: number;
  bathrooms: number;
  square_feet?: number; // Living area in m²
  rent_amount: number;
  deposit_amount?: number;
  due_day?: number; // 1-28
  status: UnitStatus;
  available_from?: string; // Date when unit becomes available
  description?: string;
  photos: string[];
  video_url?: string; // Video tour for this unit
  amenities: string[];
  is_published: boolean; // Only published units appear in listings
  published_by?: string; // landlord_id or agent_id who published
  created_at: string;
  updated_at: string;
}

// Agent invitation - Agents MUST be invited by landlord
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export interface AgentInvitation {
  id: string;
  landlord_id: string;
  agent_email: string;
  agent_id?: string; // Set when agent accepts
  status: InvitationStatus;
  invited_at: string;
  responded_at?: string;
  expires_at: string;
}

// Agent assignment - Scope can be property or unit level
export type AssignmentScope = 'property' | 'unit';

export interface AgentAssignment {
  id: string;
  agent_id: string;
  landlord_id: string;
  scope: AssignmentScope;
  property_id: string;
  unit_id?: string; // Required if scope is 'unit'
  can_publish: boolean;
  can_message: boolean;
  can_mark_tour: boolean;
  can_view_applications: boolean;
  created_at: string;
  updated_at: string;
}

// Conversation for messaging
export interface Conversation {
  id: string;
  property_id: string;
  unit_id: string;
  tenant_id: string;
  landlord_id: string;
  agent_id?: string; // If agent is assigned, they handle messaging
  tour_completed: boolean;
  tour_completed_by?: string; // landlord_id or agent_id
  tour_completed_at?: string;
  landlord_left?: boolean; // If landlord has left the conversation
  created_at: string;
  updated_at: string;
}

// Message within a conversation
export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: UserRole;
  body: string;
  read_at?: string;
  created_at: string;
}

// Application - Only allowed after tour completed + payment
export type ApplicationStatus = 'pending_payment' | 'pending_review' | 'agent_recommended' | 'approved' | 'rejected';

export interface Application {
  id: string;
  conversation_id: string;
  unit_id: string;
  tenant_id: string;
  landlord_id: string;
  status: ApplicationStatus;

  // Payment info
  payment_intent_id?: string;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  payment_amount: number;
  paid_at?: string;

  // Application data
  employment_status?: string;
  annual_income?: number;
  current_address?: string;
  move_in_date?: string;
  additional_notes?: string;

  // Agent recommendation
  agent_recommendation?: 'approve' | 'reject' | 'neutral';
  agent_notes?: string;
  agent_reviewed_at?: string;

  // Landlord decision
  landlord_decision?: 'approved' | 'rejected';
  landlord_notes?: string;
  decided_at?: string;

  created_at: string;
  updated_at: string;
}

// Tenant assignment to a unit
export interface TenantAssignment {
  id: string;
  unit_id: string;
  tenant_id: string;
  landlord_id: string;
  application_id: string;
  lease_start_date: string;
  lease_end_date?: string;
  monthly_rent: number;
  deposit_paid: boolean;
  status: 'active' | 'ended';
  created_at: string;
  updated_at: string;
}

// Rent schedule
export interface RentSchedule {
  id: string;
  tenant_assignment_id: string;
  due_date: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue' | 'partial';
  paid_amount?: number;
  paid_at?: string;
  proof_url?: string;
  created_at: string;
}

// ============================================
// Database response types for Supabase queries
// ============================================

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>;
      };
      properties: {
        Row: Property;
        Insert: Omit<Property, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Property, 'id' | 'landlord_id' | 'created_at'>>;
      };
      units: {
        Row: Unit;
        Insert: Omit<Unit, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Unit, 'id' | 'property_id' | 'created_at'>>;
      };
      agent_invitations: {
        Row: AgentInvitation;
        Insert: Omit<AgentInvitation, 'id' | 'invited_at'>;
        Update: Partial<Omit<AgentInvitation, 'id' | 'landlord_id' | 'invited_at'>>;
      };
      agent_assignments: {
        Row: AgentAssignment;
        Insert: Omit<AgentAssignment, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AgentAssignment, 'id' | 'agent_id' | 'landlord_id' | 'created_at'>>;
      };
      conversations: {
        Row: Conversation;
        Insert: Omit<Conversation, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Conversation, 'id' | 'created_at'>>;
      };
      messages: {
        Row: Message;
        Insert: Omit<Message, 'id' | 'created_at'>;
        Update: Partial<Omit<Message, 'id' | 'conversation_id' | 'sender_id' | 'created_at'>>;
      };
      applications: {
        Row: Application;
        Insert: Omit<Application, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Application, 'id' | 'conversation_id' | 'unit_id' | 'tenant_id' | 'created_at'>>;
      };
      tenant_assignments: {
        Row: TenantAssignment;
        Insert: Omit<TenantAssignment, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<TenantAssignment, 'id' | 'unit_id' | 'tenant_id' | 'created_at'>>;
      };
      rent_schedules: {
        Row: RentSchedule;
        Insert: Omit<RentSchedule, 'id' | 'created_at'>;
        Update: Partial<Omit<RentSchedule, 'id' | 'tenant_assignment_id' | 'created_at'>>;
      };
    };
  };
}
