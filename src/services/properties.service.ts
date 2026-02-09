/**
 * Properties Service
 * Handles property CRUD operations
 *
 * RLS Rules:
 * - Landlords can CRUD their own properties
 * - Agents can READ properties they are assigned to
 * - Tenants can only see properties with published units
 */

import { supabase, useMockData } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import type { Property, PropertyType } from '@/lib/database.types';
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

export interface CreatePropertyData {
  landlord_id: string;
  // Identity
  name: string;
  property_type?: string;
  unit_count?: number;
  // Location
  country: string;
  country_code?: string; // ISO 3166-1 alpha-2
  city: string;
  state: string;
  neighborhood?: string;
  address?: string;
  zip_code?: string;
  // Currency
  currency?: string; // ISO 4217
  // Description
  description?: string;
  // Media
  photos?: string[];
}

export interface UpdatePropertyData {
  // Identity
  name?: string;
  property_type?: string;
  unit_count?: number;
  // Location
  country?: string;
  country_code?: string; // ISO 3166-1 alpha-2
  city?: string;
  state?: string;
  neighborhood?: string;
  address?: string;
  zip_code?: string;
  // Currency
  currency?: string; // ISO 4217
  // Description
  description?: string;
  // Media
  photos?: string[];
}

// ============================================
// Mock Data Storage
// ============================================
const MOCK_PROPERTIES_KEY = 'rentsnova_properties';

// Default mock properties
const DEFAULT_PROPERTIES: Property[] = [
  {
    id: 'prop-1',
    landlord_id: 'landlord-1',
    name: 'Sunset Apartments',
    property_type: 'building',
    unit_count: 4,
    country: 'Cameroon',
    city: 'Douala',
    state: 'Littoral',
    neighborhood: 'Bonapriso',
    address: '123 Main Street',
    zip_code: '',
    description: 'Beautiful apartment complex in Bonapriso',
    photos: [
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'prop-2',
    landlord_id: 'landlord-1',
    name: 'Green Valley Compound',
    property_type: 'compound',
    unit_count: 6,
    country: 'Cameroon',
    city: 'Yaoundé',
    state: 'Centre',
    neighborhood: 'Bastos',
    address: '456 Avenue Kennedy',
    zip_code: '',
    description: 'Luxury compound with stunning views',
    photos: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800',
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

function getMockProperties(): Property[] {
  const properties = safeGetItem<Property[]>(MOCK_PROPERTIES_KEY, []);
  if (properties.length === 0) {
    safeSetItem(MOCK_PROPERTIES_KEY, DEFAULT_PROPERTIES);
    return DEFAULT_PROPERTIES;
  }
  return properties;
}

function saveMockProperties(properties: Property[]): void {
  safeSetItem(MOCK_PROPERTIES_KEY, properties);
}

// ============================================
// Properties Service Implementation
// ============================================

class PropertiesService {
  /**
   * Get all properties for a landlord
   */
  async getByLandlord(landlordId: string): Promise<Property[]> {
    if (useMockData) {
      const properties = getMockProperties();
      return properties.filter(p => p.landlord_id === landlordId);
    }

    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .eq('landlord_id', landlordId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching properties:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get properties for an agent based on their active landlord relationships
   * Agents can see ALL properties of landlords who have activated them
   */
  async getByAgent(agentId: string): Promise<Property[]> {
    if (useMockData) {
      // In mock mode, get properties through landlord_agents relationships
      const landlordAgents = JSON.parse(localStorage.getItem('rentsnova_landlord_agents') || '[]');
      const activeLandlordIds = landlordAgents
        .filter((la: { agent_id: string; status: string }) =>
          la.agent_id === agentId && la.status === 'active')
        .map((la: { landlord_id: string }) => la.landlord_id);

      const properties = getMockProperties();
      return properties.filter(p => activeLandlordIds.includes(p.landlord_id));
    }

    // Get active landlord relationships for this agent
    const { data: landlordRelations, error: relError } = await supabase
      .from('landlord_agents')
      .select('landlord_id')
      .eq('agent_id', agentId)
      .eq('status', 'active');

    if (relError || !landlordRelations || landlordRelations.length === 0) {
      console.log('[PropertiesService] No active landlord relationships for agent:', agentId);
      return [];
    }

    const landlordIds = [...new Set(landlordRelations.map(r => r.landlord_id))];
    console.log('[PropertiesService] Agent has access to landlords:', landlordIds);

    // Fetch all properties belonging to these landlords
    const { data: properties, error: propsError } = await supabase
      .from('properties')
      .select('*')
      .in('landlord_id', landlordIds)
      .order('created_at', { ascending: false });

    if (propsError) {
      console.error('[PropertiesService] Error fetching agent properties:', propsError);
      return [];
    }

    console.log('[PropertiesService] Agent can access properties:', properties?.length || 0);
    return properties || [];
  }

  /**
   * Get a single property by ID
   */
  async getById(propertyId: string): Promise<Property | null> {
    if (useMockData) {
      const properties = getMockProperties();
      return properties.find(p => p.id === propertyId) || null;
    }

    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .eq('id', propertyId)
      .single();

    if (error) {
      console.error('Error fetching property:', error);
      return null;
    }

    return data;
  }

  /**
   * Create a new property
   * Only landlords can create properties
   */
  async create(data: CreatePropertyData): Promise<{ property: Property | null; error: string | null }> {
    console.log('[PropertiesService] Creating property with data:', data);
    console.log('[PropertiesService] useMockData:', useMockData);

    if (useMockData) {
      const properties = getMockProperties();
      const newProperty: Property = {
        id: `prop-${Date.now()}`,
        landlord_id: data.landlord_id,
        name: data.name,
        property_type: (data.property_type || 'building') as PropertyType,
        unit_count: data.unit_count || 1,
        address: data.address,
        city: data.city,
        state: data.state,
        zip_code: data.zip_code,
        country: data.country,
        neighborhood: data.neighborhood || '',
        description: data.description || '',
        photos: data.photos || [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      properties.push(newProperty);
      saveMockProperties(properties);
      console.log('[PropertiesService] Mock property created:', newProperty);
      return { property: newProperty, error: null };
    }

    console.log('[PropertiesService] Inserting into Supabase...');

    // Build the insert object with only fields that exist in the database
    // Note: Many fields require running the migration first
    // See .same/add-property-fields.sql
    const insertData: Record<string, unknown> = {
      landlord_id: data.landlord_id,
      name: data.name,
      address: data.address || '', // Required field with NOT NULL constraint
      city: data.city,
      state: data.state,
      zip_code: data.zip_code || '', // Required field with NOT NULL constraint
      country: data.country,
      description: data.description || '',
      photos: data.photos || [],
    };

    // These fields require the database migration to be run first
    // Uncomment after running .same/add-property-fields.sql:
    // if (data.unit_count) insertData.unit_count = data.unit_count;
    // if (data.property_type) insertData.property_type = data.property_type;
    // if (data.neighborhood) insertData.neighborhood = data.neighborhood;

    const { data: property, error } = await supabase
      .from('properties')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      console.error('[PropertiesService] Supabase insert error:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return { property: null, error: `${error.message} (Code: ${error.code})` };
    }

    console.log('[PropertiesService] Property created successfully:', property);
    return { property, error: null };
  }

  /**
   * Update a property
   * Only the owning landlord can update
   */
  async update(propertyId: string, data: UpdatePropertyData): Promise<{ error: string | null }> {
    if (useMockData) {
      const properties = getMockProperties();
      const index = properties.findIndex(p => p.id === propertyId);
      if (index === -1) {
        return { error: 'Property not found' };
      }
      properties[index] = {
        ...properties[index],
        ...data,
        property_type: (data.property_type || properties[index].property_type) as PropertyType,
        updated_at: new Date().toISOString(),
      };
      saveMockProperties(properties);
      return { error: null };
    }

    // Build update object, excluding fields that might not exist in DB yet
    // See .same/add-property-fields.sql for adding neighborhood
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    // Add standard fields if provided
    if (data.name !== undefined) updateData.name = data.name;
    if (data.country !== undefined) updateData.country = data.country;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.state !== undefined) updateData.state = data.state;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.zip_code !== undefined) updateData.zip_code = data.zip_code;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.photos !== undefined) updateData.photos = data.photos;

    // These fields require the database migration to be run first
    // Uncomment after running .same/add-property-fields.sql:
    // if (data.unit_count !== undefined) updateData.unit_count = data.unit_count;
    // if (data.property_type !== undefined) updateData.property_type = data.property_type;
    // if (data.neighborhood !== undefined) updateData.neighborhood = data.neighborhood;

    const { error } = await supabase
      .from('properties')
      .update(updateData)
      .eq('id', propertyId);

    return { error: error?.message || null };
  }

  /**
   * Delete a property
   * Only the owning landlord can delete
   */
  async delete(propertyId: string): Promise<{ error: string | null }> {
    if (useMockData) {
      const properties = getMockProperties();
      const filtered = properties.filter(p => p.id !== propertyId);
      if (filtered.length === properties.length) {
        return { error: 'Property not found' };
      }
      saveMockProperties(filtered);

      // Also delete associated units
      const units = JSON.parse(localStorage.getItem('rentsnova_units') || '[]');
      const filteredUnits = units.filter((u: { property_id: string }) => u.property_id !== propertyId);
      localStorage.setItem('rentsnova_units', JSON.stringify(filteredUnits));

      return { error: null };
    }

    // Note: RLS and cascade should handle unit deletion
    const { error } = await supabase
      .from('properties')
      .delete()
      .eq('id', propertyId);

    return { error: error?.message || null };
  }

  /**
   * Get all properties with published units (for public listings)
   * Uses anonymous client to bypass user-specific RLS restrictions
   */
  async getWithPublishedUnits(): Promise<Property[]> {
    if (useMockData) {
      const properties = getMockProperties();
      const units = JSON.parse(localStorage.getItem('rentsnova_units') || '[]');
      const publishedPropertyIds = [...new Set(units
        .filter((u: { is_published: boolean; status: string }) => u.is_published && u.status === 'vacant')
        .map((u: { property_id: string }) => u.property_id))];

      return properties.filter(p => publishedPropertyIds.includes(p.id));
    }

    // Use anonymous client for public queries (same approach as landing page)
    const publicClient = getPublicClient();

    // First get units that are published and vacant
    const { data: units, error: unitsError } = await publicClient
      .from('units')
      .select('property_id')
      .eq('is_published', true)
      .eq('status', 'vacant');

    if (unitsError) {
      console.error('[PropertiesService] Error fetching published units:', unitsError);
      return [];
    }

    if (!units || units.length === 0) {
      console.log('[PropertiesService] No published vacant units found');
      return [];
    }

    const propertyIds = [...new Set(units.map(u => u.property_id))];
    console.log('[PropertiesService] Fetching properties for IDs:', propertyIds);

    const { data: properties, error: propsError } = await publicClient
      .from('properties')
      .select('*')
      .in('id', propertyIds);

    if (propsError) {
      console.error('[PropertiesService] Error fetching properties:', propsError);
      return [];
    }

    console.log('[PropertiesService] Fetched properties:', properties?.length || 0);
    return properties || [];
  }
}

export const propertiesService = new PropertiesService();
