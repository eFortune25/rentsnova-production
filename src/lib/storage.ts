/**
 * Safe localStorage utilities that handle parsing errors gracefully
 */

/**
 * Safely parse JSON from localStorage
 * Returns defaultValue if parsing fails or key doesn't exist
 */
export function safeGetItem<T>(key: string, defaultValue: T): T {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) {
      return defaultValue;
    }
    return JSON.parse(stored) as T;
  } catch (error) {
    console.error(`[Storage] Failed to parse ${key}:`, error);
    // Remove corrupted data
    localStorage.removeItem(key);
    return defaultValue;
  }
}

/**
 * Safely set JSON in localStorage
 */
export function safeSetItem<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`[Storage] Failed to set ${key}:`, error);
    return false;
  }
}

/**
 * Remove an item from localStorage
 */
export function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`[Storage] Failed to remove ${key}:`, error);
  }
}

/**
 * Clear all RentsNova data from localStorage
 */
export function clearAllRentsNovaData(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("rentsnova_")) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch (error) {
    console.error("[Storage] Failed to clear data:", error);
  }
}
