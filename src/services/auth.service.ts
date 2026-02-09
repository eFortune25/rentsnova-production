/**
 * Auth Service
 * Handles authentication and user profile management
 *
 * Agents can self-register but need landlord activation to manage properties.
 * The signup flow allows 'tenant', 'landlord', and 'agent' roles.
 */

import { supabase, useMockData } from '@/lib/supabase';
import type { Profile, UserRole } from '@/lib/database.types';
import { safeGetItem, safeSetItem, safeRemoveItem } from '@/lib/storage';

// Allowed roles for self-registration
export type SignupRole = 'tenant' | 'landlord' | 'agent';

export interface AuthUser {
  id: string;
  email: string;
  profile: Profile | null;
}

export interface SignupData {
  email: string;
  password: string;
  fullName: string;
  role: SignupRole; // tenant, landlord, or agent
}

export interface LoginData {
  email: string;
  password: string;
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_PROFILES_KEY = 'rentsnova_profiles';
const MOCK_CURRENT_USER_KEY = 'rentsnova_current_user';

// Default mock profiles
const DEFAULT_PROFILES: Profile[] = [
  {
    id: 'landlord-1',
    email: 'landlord@test.com',
    full_name: 'John Landlord',
    role: 'landlord',
    profile_completed: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'tenant-1',
    email: 'tenant@test.com',
    full_name: 'Jane Tenant',
    role: 'tenant',
    profile_completed: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'admin-1',
    email: 'admin@test.com',
    full_name: 'Admin User',
    role: 'admin',
    profile_completed: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

function getMockProfiles(): Profile[] {
  const profiles = safeGetItem<Profile[]>(MOCK_PROFILES_KEY, []);
  if (profiles.length === 0) {
    safeSetItem(MOCK_PROFILES_KEY, DEFAULT_PROFILES);
    return DEFAULT_PROFILES;
  }
  return profiles;
}

function saveMockProfiles(profiles: Profile[]): void {
  safeSetItem(MOCK_PROFILES_KEY, profiles);
}

function getMockCurrentUser(): AuthUser | null {
  return safeGetItem<AuthUser | null>(MOCK_CURRENT_USER_KEY, null);
}

function setMockCurrentUser(user: AuthUser | null): void {
  if (user) {
    safeSetItem(MOCK_CURRENT_USER_KEY, user);
  } else {
    safeRemoveItem(MOCK_CURRENT_USER_KEY);
  }
}

// ============================================
// Auth Service Implementation
// ============================================

class AuthService {
  /**
   * Sign up a new user
   * Allowed roles: 'tenant', 'landlord', and 'agent'
   * Agents can self-register but need landlord activation to manage properties
   */
  async signup(data: SignupData): Promise<{ user: AuthUser | null; error: string | null }> {
    // Validate role - tenant, landlord, or agent
    const validRoles: SignupRole[] = ['tenant', 'landlord', 'agent'];
    if (!validRoles.includes(data.role)) {
      return { user: null, error: 'Invalid role. Please select tenant, landlord, or agent.' };
    }

    if (useMockData) {
      return this.mockSignup(data);
    }

    try {
      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.fullName,
            role: data.role,
          },
        },
      });

      if (authError) {
        console.error('Signup Error:', JSON.stringify(authError, null, 2));
        return { user: null, error: `${authError.message}` };
      }

      if (!authData.user) {
        return { user: null, error: 'Failed to create user' };
      }

      // Profile is created automatically by database trigger (handle_new_user)
      // Wait a moment for the trigger to complete, then fetch the profile
      await new Promise(resolve => setTimeout(resolve, 500));

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      return {
        user: {
          id: authData.user.id,
          email: data.email,
          profile: profile || {
            id: authData.user.id,
            email: data.email,
            full_name: data.fullName,
            role: data.role,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        },
        error: null,
      };
    } catch (err) {
      return { user: null, error: 'Signup failed. Please try again.' };
    }
  }

  /**
   * Log in an existing user
   */
  async login(data: LoginData): Promise<{ user: AuthUser | null; error: string | null }> {
    if (useMockData) {
      return this.mockLogin(data);
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (authError) {
        return { user: null, error: authError.message };
      }

      if (!authData.user) {
        return { user: null, error: 'Login failed' };
      }

      // Fetch profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      return {
        user: {
          id: authData.user.id,
          email: authData.user.email || data.email,
          profile: profile || null,
        },
        error: null,
      };
    } catch (err) {
      return { user: null, error: 'Login failed. Please try again.' };
    }
  }

  /**
   * Log out the current user
   */
  async logout(): Promise<{ error: string | null }> {
    if (useMockData) {
      setMockCurrentUser(null);
      return { error: null };
    }

    const { error } = await supabase.auth.signOut();
    return { error: error?.message || null };
  }

  /**
   * Get the current authenticated user
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    if (useMockData) {
      return getMockCurrentUser();
    }

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError) {
        console.error('[AuthService] Error getting user:', authError);
        return null;
      }

      if (!user) {
        return null;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profileError) {
        console.error('[AuthService] Error getting profile:', profileError);
        // Return user without profile if profile fetch fails
        return {
          id: user.id,
          email: user.email || '',
          profile: null,
        };
      }

      return {
        id: user.id,
        email: user.email || '',
        profile: profile || null,
      };
    } catch (error) {
      console.error('[AuthService] getCurrentUser error:', error);
      return null;
    }
  }

  /**
   * Get a user profile by ID
   */
  async getProfile(userId: string): Promise<Profile | null> {
    if (useMockData) {
      const profiles = getMockProfiles();
      return profiles.find(p => p.id === userId) || null;
    }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    return data || null;
  }

  /**
   * Update a user profile
   */
  async updateProfile(userId: string, updates: Partial<Profile>): Promise<{ error: string | null }> {
    if (useMockData) {
      const profiles = getMockProfiles();
      const index = profiles.findIndex(p => p.id === userId);
      if (index === -1) {
        return { error: 'Profile not found' };
      }
      profiles[index] = {
        ...profiles[index],
        ...updates,
        updated_at: new Date().toISOString(),
      };
      saveMockProfiles(profiles);
      return { error: null };
    }

    const { error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userId);

    return { error: error?.message || null };
  }

  /**
   * Create an agent profile (only called when accepting invitation)
   * This is the ONLY way to create an agent account
   */
  async createAgentProfile(
    invitationId: string,
    data: { email: string; password: string; fullName: string }
  ): Promise<{ user: AuthUser | null; error: string | null }> {
    if (useMockData) {
      // Mock implementation - verify invitation exists
      const invitations = JSON.parse(localStorage.getItem('rentsnova_agent_invitations') || '[]');
      const invitation = invitations.find((i: { id: string }) => i.id === invitationId);

      if (!invitation) {
        return { user: null, error: 'Invalid invitation' };
      }

      if (invitation.status !== 'pending') {
        return { user: null, error: 'Invitation is no longer valid' };
      }

      // Create agent profile
      const profiles = getMockProfiles();
      const newProfile: Profile = {
        id: `agent-${Date.now()}`,
        email: data.email,
        full_name: data.fullName,
        role: 'agent',
        profile_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      profiles.push(newProfile);
      saveMockProfiles(profiles);

      // Update invitation
      invitation.status = 'accepted';
      invitation.agent_id = newProfile.id;
      invitation.responded_at = new Date().toISOString();
      localStorage.setItem('rentsnova_agent_invitations', JSON.stringify(invitations));

      const user: AuthUser = {
        id: newProfile.id,
        email: data.email,
        profile: newProfile,
      };
      setMockCurrentUser(user);

      return { user, error: null };
    }

    // Supabase implementation would verify invitation in RLS
    // and then create the user with agent role
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.fullName,
            role: 'agent',
            invitation_id: invitationId,
          },
        },
      });

      if (authError) {
        return { user: null, error: authError.message };
      }

      if (!authData.user) {
        return { user: null, error: 'Failed to create agent account' };
      }

      const profile: Profile = {
        id: authData.user.id,
        email: data.email,
        full_name: data.fullName,
        role: 'agent',
        profile_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      return {
        user: {
          id: authData.user.id,
          email: data.email,
          profile,
        },
        error: null,
      };
    } catch (err) {
      return { user: null, error: 'Failed to create agent account' };
    }
  }

  // ============================================
  // Mock implementations
  // ============================================

  private async mockSignup(data: SignupData): Promise<{ user: AuthUser | null; error: string | null }> {
    const profiles = getMockProfiles();

    // Check if email already exists
    if (profiles.some(p => p.email === data.email)) {
      return { user: null, error: 'Email already registered' };
    }

    const newProfile: Profile = {
      id: `${data.role}-${Date.now()}`,
      email: data.email,
      full_name: data.fullName,
      role: data.role,
      profile_completed: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    profiles.push(newProfile);
    saveMockProfiles(profiles);

    const user: AuthUser = {
      id: newProfile.id,
      email: data.email,
      profile: newProfile,
    };
    setMockCurrentUser(user);

    return { user, error: null };
  }

  private async mockLogin(data: LoginData): Promise<{ user: AuthUser | null; error: string | null }> {
    const profiles = getMockProfiles();
    const profile = profiles.find(p => p.email === data.email);

    if (!profile) {
      return { user: null, error: 'Invalid email or password' };
    }

    // In mock mode, any password works
    const user: AuthUser = {
      id: profile.id,
      email: profile.email,
      profile,
    };
    setMockCurrentUser(user);

    return { user, error: null };
  }
}

export const authService = new AuthService();
