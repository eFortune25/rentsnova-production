/**
 * Message Service Export
 *
 * This is the single point to swap between implementations:
 * - mockMessageService (development)
 * - supabaseMessageService (production) - TODO
 *
 * All UI components should import from here, not directly from implementations.
 */

import { mockMessageService } from "./mockMessageService";
// import { supabaseMessageService } from "./supabaseMessageService"; // TODO: Add later

export type { MessageService } from "./types";

/**
 * The active message service implementation.
 *
 * To switch to Supabase:
 * 1. Create supabaseMessageService.ts
 * 2. Change this export to use supabaseMessageService
 */
export const messageService = mockMessageService;

// For future Supabase implementation:
// export const messageService = supabaseMessageService;
