/**
 * Messaging Feature Configuration
 *
 * Feature flags to control messaging visibility and behavior.
 * Set VITE_FEATURE_MESSAGING=true in .env to enable in production.
 */

/**
 * Is the messaging feature enabled?
 * Default: true in development, controlled by env var in production
 */
export const isMessagingEnabled = (): boolean => {
  // In development, always enabled for testing
  if (import.meta.env.DEV) {
    return true;
  }

  // In production, check feature flag
  return import.meta.env.VITE_FEATURE_MESSAGING === "true";
};

/**
 * Feature flag for realtime messaging
 * Start with false, enable when realtime is implemented
 */
export const isRealtimeEnabled = (): boolean => {
  return import.meta.env.VITE_FEATURE_MESSAGING_REALTIME === "true";
};
