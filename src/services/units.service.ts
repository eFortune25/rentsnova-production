/**
 * Units Service
 * Handles unit CRUD and publishing operations
 *
 * RLS Rules:
 * - Landlords can CRUD units in their properties
 * - Agents can READ and PUBLISH units they are assigned to
 * - Agents CANNOT change rent or assign tenants
 * - Tenants can only see published, vacant units
 */

import { supabase, useMockData } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import type { Unit, UnitStatus, UnitType } from '@/lib/database.types';
import { safeGetItem, safeSetItem } from '@/lib/storage';

// Get env vars for anonymous client
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Create anonymous client for public queries (bypasses user session RLS)
const getPublicClient = () => {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};

export interface CreateUnitData {
  property_id: string;
  label: string;
  unit_type?: UnitType;
  bedrooms: number;
  bathrooms: number;
  square_feet?: number;
  rent_amount: number;
  deposit_amount?: number;
  due_day?: number;
  available_from?: string;
  description?: string;
  photos?: string[];
  video_url?: string;
  amenities?: string[];
}

export interface UpdateUnitData {
  label?: string;
  unit_type?: UnitType;
  bedrooms?: number;
  bathrooms?: number;
  square_feet?: number;
  rent_amount?: number;
  deposit_amount?: number;
  due_day?: number;
  status?: UnitStatus;
  available_from?: string;
  description?: string;
  photos?: string[];
  video_url?: string;
  amenities?: string[];
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_UNITS_KEY = 'rentsnova_units';

// Default mock units
const DEFAULT_UNITS: Unit[] = [
  {
    id: 'unit-1',
    property_id: 'prop-1',
    label: 'Unit 1A',
    bedrooms: 2,
    bathrooms: 1,
    square_feet: 850,
    rent_amount: 1500,
    deposit_amount: 1500,
    status: 'vacant',
    description: 'Cozy 2-bedroom apartment with modern finishes',
    photos: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'],
    amenities: ['Dishwasher', 'In-unit laundry', 'Balcony'],
    is_published: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'unit-2',
    property_id: 'prop-1',
    label: 'Unit 2B',
    bedrooms: 1,
    bathrooms: 1,
    square_feet: 650,
    rent_amount: 1200,
    deposit_amount: 1200,
    status: 'vacant',
    description: 'Bright 1-bedroom with city views',
    photos: ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800'],
    amenities: ['Dishwasher', 'Central AC'],
    is_published: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'unit-3',
    property_id: 'prop-2',
    label: 'Suite 501',
    bedrooms: 3,
    bathrooms: 2,
    square_feet: 1200,
    rent_amount: 2800,
    deposit_amount: 2800,
    status: 'vacant',
    description: 'Luxury 3-bedroom suite with harbor views',
    photos: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800'],
    amenities: ['Dishwasher', 'In-unit laundry', 'Balcony', 'Gym access', 'Concierge'],
    is_published: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

function getMockUnits(): Unit[] {
  const units = safeGetItem<Unit[]>(MOCK_UNITS_KEY, []);
  if (units.length === 0) {
    safeSetItem(MOCK_UNITS_KEY, DEFAULT_UNITS);
    return DEFAULT_UNITS;
  }
  return units;
}

function saveMockUnits(units: Unit[]): void {
  safeSetItem(MOCK_UNITS_KEY, units);
}

// ============================================
// Units Service Implementation
// ============================================

class UnitsService {
  /**
   * Get all units for a property
   */
  async getByProperty(propertyId: string): Promise<Unit[]> {
    if (useMockData) {
      const units = getMockUnits();
      return units.filter(u => u.property_id === propertyId);
    }

    const { data, error } = await supabase
      .from('units')
      .select('*')
      .eq('property_id', propertyId)
      .order('label', { ascending: true });

    if (error) {
      console.error('Error fetching units:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get all units across all properties for a landlord
   */
  async getByLandlord(landlordId: string): Promise<Unit[]> {
    if (useMockData) {
      const properties = JSON.parse(localStorage.getItem('rentsnova_properties') || '[]');
      const landlordPropertyIds = properties
        .filter((p: { landlord_id: string }) => p.landlord_id === landlordId)
        .map((p: { id: string }) => p.id);

      const units = getMockUnits();
      return units.filter(u => landlordPropertyIds.includes(u.property_id));
    }

    // First get landlord's properties
    const { data: properties } = await supabase
      .from('properties')
      .select('id')
      .eq('landlord_id', landlordId);

    if (!properties || properties.length === 0) {
      return [];
    }

    const propertyIds = properties.map(p => p.id);

    const { data: units } = await supabase
      .from('units')
      .select('*')
      .in('property_id', propertyIds)
      .order('created_at', { ascending: false });

    return units || [];
  }

  /**
   * Get units for an agent based on their active landlord relationships
   * Agents can see ALL units of landlords who have activated them
   */
  async getByAgent(agentId: string): Promise<Unit[]> {
    if (useMockData) {
      // Get active landlord relationships
      const landlordAgents = JSON.parse(localStorage.getItem('rentsnova_landlord_agents') || '[]');
      const activeLandlordIds = landlordAgents
        .filter((la: { agent_id: string; status: string }) =>
          la.agent_id === agentId && la.status === 'active')
        .map((la: { landlord_id: string }) => la.landlord_id);

      // Get properties belonging to these landlords
      const properties = JSON.parse(localStorage.getItem('rentsnova_properties') || '[]');
      const propertyIds = properties
        .filter((p: { landlord_id: string }) => activeLandlordIds.includes(p.landlord_id))
        .map((p: { id: string }) => p.id);

      // Get units for these properties
      const units = getMockUnits();
      return units.filter(u => propertyIds.includes(u.property_id));
    }

    // Get active landlord relationships for this agent
    const { data: landlordRelations, error: relError } = await supabase
      .from('landlord_agents')
      .select('landlord_id')
      .eq('agent_id', agentId)
      .eq('status', 'active');

    if (relError || !landlordRelations || landlordRelations.length === 0) {
      console.log('[UnitsService] No active landlord relationships for agent:', agentId);
      return [];
    }

    const landlordIds = [...new Set(landlordRelations.map(r => r.landlord_id))];

    // Get all properties belonging to these landlords
    const { data: properties, error: propsError } = await supabase
      .from('properties')
      .select('id')
      .in('landlord_id', landlordIds);

    if (propsError || !properties || properties.length === 0) {
      console.log('[UnitsService] No properties found for agent landlords');
      return [];
    }

    const propertyIds = properties.map(p => p.id);

    // Get all units for these properties
    const { data: units, error: unitsError } = await supabase
      .from('units')
      .select('*')
      .in('property_id', propertyIds)
      .order('created_at', { ascending: false });

    if (unitsError) {
      console.error('[UnitsService] Error fetching agent units:', unitsError);
      return [];
    }

    console.log('[UnitsService] Agent can access units:', units?.length || 0);
    return units || [];
  }

  /**
   * Get a single unit by ID
   */
  async getById(unitId: string): Promise<Unit | null> {
    if (useMockData) {
      const units = getMockUnits();
      return units.find(u => u.id === unitId) || null;
    }

    const { data, error } = await supabase
      .from('units')
      .select('*')
      .eq('id', unitId)
      .single();

    if (error) {
      console.error('Error fetching unit:', error);
      return null;
    }

    return data;
  }

  /**
   * Create a new unit
   * Only landlords can create units
   */
  async create(data: CreateUnitData): Promise<{ unit: Unit | null; error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const newUnit: Unit = {
        id: `unit-${Date.now()}`,
        property_id: data.property_id,
        label: data.label,
        unit_type: data.unit_type,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        square_feet: data.square_feet,
        rent_amount: data.rent_amount,
        deposit_amount: data.deposit_amount,
        due_day: data.due_day,
        available_from: data.available_from,
        status: 'vacant',
        description: data.description || '',
        photos: data.photos || [],
        video_url: data.video_url,
        amenities: data.amenities || [],
        is_published: false, // Units start unpublished
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      units.push(newUnit);
      saveMockUnits(units);
      return { unit: newUnit, error: null };
    }

    // Build the insert object with only fields that exist in the database
    // Note: unit_type, due_day, available_from require running the migration first
    // See .same/add-unit-fields.sql
    const insertData: Record<string, unknown> = {
      property_id: data.property_id,
      label: data.label,
      bedrooms: data.bedrooms,
      bathrooms: data.bathrooms,
      rent_amount: data.rent_amount,
      status: 'vacant',
      description: data.description || '',
      photos: data.photos || [],
      amenities: data.amenities || [],
      is_published: false,
    };

    // Add optional fields if provided
    if (data.square_feet !== undefined) insertData.square_feet = data.square_feet;
    if (data.deposit_amount !== undefined) insertData.deposit_amount = data.deposit_amount;
    if (data.video_url) insertData.video_url = data.video_url;

    // These fields require the database migration to be run first
    // Uncomment after running .same/add-unit-fields.sql:
    // if (data.unit_type) insertData.unit_type = data.unit_type;
    // if (data.due_day !== undefined) insertData.due_day = data.due_day;
    // if (data.available_from) insertData.available_from = data.available_from;

    const { data: unit, error } = await supabase
      .from('units')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      return { unit: null, error: error.message };
    }

    return { unit, error: null };
  }

  /**
   * Update a unit
   * Landlords can update all fields
   * Agents CANNOT update rent_amount (enforced by RLS)
   */
  async update(unitId: string, data: UpdateUnitData): Promise<{ error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const index = units.findIndex(u => u.id === unitId);
      if (index === -1) {
        return { error: 'Unit not found' };
      }
      units[index] = {
        ...units[index],
        ...data,
        updated_at: new Date().toISOString(),
      };
      saveMockUnits(units);
      return { error: null };
    }

    // Build update object, excluding fields that might not exist in DB yet
    // See .same/add-unit-fields.sql for adding unit_type, due_day, available_from
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    // Add standard fields if provided
    if (data.label !== undefined) updateData.label = data.label;
    if (data.bedrooms !== undefined) updateData.bedrooms = data.bedrooms;
    if (data.bathrooms !== undefined) updateData.bathrooms = data.bathrooms;
    if (data.square_feet !== undefined) updateData.square_feet = data.square_feet;
    if (data.rent_amount !== undefined) updateData.rent_amount = data.rent_amount;
    if (data.deposit_amount !== undefined) updateData.deposit_amount = data.deposit_amount;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.photos !== undefined) updateData.photos = data.photos;
    if (data.video_url !== undefined) updateData.video_url = data.video_url;
    if (data.amenities !== undefined) updateData.amenities = data.amenities;

    // These fields require the database migration to be run first
    // Uncomment after running .same/add-unit-fields.sql:
    // if (data.unit_type !== undefined) updateData.unit_type = data.unit_type;
    // if (data.due_day !== undefined) updateData.due_day = data.due_day;
    // if (data.available_from !== undefined) updateData.available_from = data.available_from;

    const { error } = await supabase
      .from('units')
      .update(updateData)
      .eq('id', unitId);

    return { error: error?.message || null };
  }

  /**
   * Delete a unit
   * Only landlords can delete units
   */
  async delete(unitId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const filtered = units.filter(u => u.id !== unitId);
      if (filtered.length === units.length) {
        return { error: 'Unit not found' };
      }
      saveMockUnits(filtered);
      return { error: null };
    }

    const { error } = await supabase
      .from('units')
      .delete()
      .eq('id', unitId);

    return { error: error?.message || null };
  }

  /**
   * Publish a unit (make it visible in listings)
   * Landlords and assigned agents can publish
   */
  async publish(unitId: string, publisherId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const index = units.findIndex(u => u.id === unitId);
      if (index === -1) {
        return { error: 'Unit not found' };
      }
      units[index] = {
        ...units[index],
        is_published: true,
        published_by: publisherId,
        updated_at: new Date().toISOString(),
      };
      saveMockUnits(units);
      return { error: null };
    }

    const { error } = await supabase
      .from('units')
      .update({
        is_published: true,
        published_by: publisherId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', unitId);

    return { error: error?.message || null };
  }

  /**
   * Unpublish a unit
   */
  async unpublish(unitId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const index = units.findIndex(u => u.id === unitId);
      if (index === -1) {
        return { error: 'Unit not found' };
      }
      units[index] = {
        ...units[index],
        is_published: false,
        updated_at: new Date().toISOString(),
      };
      saveMockUnits(units);
      return { error: null };
    }

    const { error } = await supabase
      .from('units')
      .update({
        is_published: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', unitId);

    return { error: error?.message || null };
  }

  /**
   * Get all published, vacant units (for public listings)
   * Uses anonymous client to bypass user-specific RLS restrictions
   */
  async getPublishedVacant(): Promise<Unit[]> {
    if (useMockData) {
      const units = getMockUnits();
      return units.filter(u => u.is_published && u.status === 'vacant');
    }

    console.log('[UnitsService] Fetching published vacant units...');

    // Use anonymous client for public queries (same approach as landing page)
    const publicClient = getPublicClient();

    const { data, error } = await publicClient
      .from('units')
      .select('*')
      .eq('is_published', true)
      .eq('status', 'vacant')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[UnitsService] Error fetching listings:', error);
      return [];
    }

    console.log('[UnitsService] Found published vacant units:', data?.length || 0);
    return data || [];
  }

  /**
   * Update unit status
   * Called when tenant is assigned (occupied) or leaves (vacant)
   */
  async updateStatus(unitId: string, status: UnitStatus): Promise<{ error: string | null }> {
    if (useMockData) {
      const units = getMockUnits();
      const index = units.findIndex(u => u.id === unitId);
      if (index === -1) {
        return { error: 'Unit not found' };
      }
      units[index] = {
        ...units[index],
        status,
        // Auto-unpublish when occupied
        is_published: status === 'occupied' ? false : units[index].is_published,
        updated_at: new Date().toISOString(),
      };
      saveMockUnits(units);
      return { error: null };
    }

    const updates: Partial<Unit> = {
      status,
      updated_at: new Date().toISOString(),
    };

    // Auto-unpublish when occupied
    if (status === 'occupied') {
      updates.is_published = false;
    }

    const { error } = await supabase
      .from('units')
      .update(updates)
      .eq('id', unitId);

    return { error: error?.message || null };
  }
}

export const unitsService = new UnitsService();
