/**
 * Currency & Country Utilities for RentsNova Global
 * Supports worldwide currencies with ISO 4217 codes
 * and countries with ISO 3166-1 alpha-2 codes
 */

export interface Currency {
  code: string; // ISO 4217 code (e.g., "USD", "EUR", "XAF")
  name: string; // Currency name (e.g., "US Dollar")
  symbol: string; // Currency symbol (e.g., "$", "€")
  decimalPlaces: number; // Number of decimal places (0, 2, or 3)
}

export interface Country {
  code: string; // ISO 3166-1 alpha-2 (e.g., "US", "FR", "CM")
  name: string; // Country name (e.g., "United States")
  currency: string; // Default ISO 4217 currency code
  phoneCode: string; // Phone country code (e.g., "+1", "+33", "+237")
}

// ============================================
// GLOBAL CURRENCIES (ISO 4217)
// ============================================

const CURRENCIES: Record<string, Currency> = {
  // Major World Currencies
  USD: { code: "USD", name: "US Dollar", symbol: "$", decimalPlaces: 2 },
  EUR: { code: "EUR", name: "Euro", symbol: "€", decimalPlaces: 2 },
  GBP: { code: "GBP", name: "British Pound", symbol: "£", decimalPlaces: 2 },
  CAD: { code: "CAD", name: "Canadian Dollar", symbol: "C$", decimalPlaces: 2 },
  AUD: { code: "AUD", name: "Australian Dollar", symbol: "A$", decimalPlaces: 2 },
  CHF: { code: "CHF", name: "Swiss Franc", symbol: "CHF", decimalPlaces: 2 },
  JPY: { code: "JPY", name: "Japanese Yen", symbol: "¥", decimalPlaces: 0 },
  CNY: { code: "CNY", name: "Chinese Yuan", symbol: "¥", decimalPlaces: 2 },
  INR: { code: "INR", name: "Indian Rupee", symbol: "₹", decimalPlaces: 2 },

  // African Currencies - CFA Zone (Central)
  XAF: { code: "XAF", name: "Central African CFA Franc", symbol: "FCFA", decimalPlaces: 0 },

  // African Currencies - CFA Zone (West)
  XOF: { code: "XOF", name: "West African CFA Franc", symbol: "CFA", decimalPlaces: 0 },

  // African Currencies - Other
  NGN: { code: "NGN", name: "Nigerian Naira", symbol: "₦", decimalPlaces: 2 },
  GHS: { code: "GHS", name: "Ghanaian Cedi", symbol: "₵", decimalPlaces: 2 },
  KES: { code: "KES", name: "Kenyan Shilling", symbol: "KSh", decimalPlaces: 2 },
  ZAR: { code: "ZAR", name: "South African Rand", symbol: "R", decimalPlaces: 2 },
  EGP: { code: "EGP", name: "Egyptian Pound", symbol: "E£", decimalPlaces: 2 },
  MAD: { code: "MAD", name: "Moroccan Dirham", symbol: "د.م.", decimalPlaces: 2 },
  TZS: { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh", decimalPlaces: 2 },
  UGX: { code: "UGX", name: "Ugandan Shilling", symbol: "USh", decimalPlaces: 0 },
  RWF: { code: "RWF", name: "Rwandan Franc", symbol: "FRw", decimalPlaces: 0 },
  ETB: { code: "ETB", name: "Ethiopian Birr", symbol: "Br", decimalPlaces: 2 },
  ZMW: { code: "ZMW", name: "Zambian Kwacha", symbol: "ZK", decimalPlaces: 2 },
  CDF: { code: "CDF", name: "Congolese Franc", symbol: "FC", decimalPlaces: 2 },
  AOA: { code: "AOA", name: "Angolan Kwanza", symbol: "Kz", decimalPlaces: 2 },
  BWP: { code: "BWP", name: "Botswanan Pula", symbol: "P", decimalPlaces: 2 },
  MUR: { code: "MUR", name: "Mauritian Rupee", symbol: "₨", decimalPlaces: 2 },
  DZD: { code: "DZD", name: "Algerian Dinar", symbol: "د.ج", decimalPlaces: 2 },
  TND: { code: "TND", name: "Tunisian Dinar", symbol: "د.ت", decimalPlaces: 3 },
  LYD: { code: "LYD", name: "Libyan Dinar", symbol: "ل.د", decimalPlaces: 3 },
  SDG: { code: "SDG", name: "Sudanese Pound", symbol: "£", decimalPlaces: 2 },

  // Middle East
  AED: { code: "AED", name: "UAE Dirham", symbol: "د.إ", decimalPlaces: 2 },
  SAR: { code: "SAR", name: "Saudi Riyal", symbol: "﷼", decimalPlaces: 2 },
  QAR: { code: "QAR", name: "Qatari Riyal", symbol: "﷼", decimalPlaces: 2 },

  // Americas
  BRL: { code: "BRL", name: "Brazilian Real", symbol: "R$", decimalPlaces: 2 },
  MXN: { code: "MXN", name: "Mexican Peso", symbol: "$", decimalPlaces: 2 },
  ARS: { code: "ARS", name: "Argentine Peso", symbol: "$", decimalPlaces: 2 },
  COP: { code: "COP", name: "Colombian Peso", symbol: "$", decimalPlaces: 2 },
  CLP: { code: "CLP", name: "Chilean Peso", symbol: "$", decimalPlaces: 0 },
  PEN: { code: "PEN", name: "Peruvian Sol", symbol: "S/", decimalPlaces: 2 },

  // Asia-Pacific
  SGD: { code: "SGD", name: "Singapore Dollar", symbol: "S$", decimalPlaces: 2 },
  HKD: { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", decimalPlaces: 2 },
  KRW: { code: "KRW", name: "South Korean Won", symbol: "₩", decimalPlaces: 0 },
  THB: { code: "THB", name: "Thai Baht", symbol: "฿", decimalPlaces: 2 },
  MYR: { code: "MYR", name: "Malaysian Ringgit", symbol: "RM", decimalPlaces: 2 },
  IDR: { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp", decimalPlaces: 0 },
  PHP: { code: "PHP", name: "Philippine Peso", symbol: "₱", decimalPlaces: 2 },
  VND: { code: "VND", name: "Vietnamese Dong", symbol: "₫", decimalPlaces: 0 },
  NZD: { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", decimalPlaces: 2 },

  // Europe (non-EUR)
  PLN: { code: "PLN", name: "Polish Zloty", symbol: "zł", decimalPlaces: 2 },
  CZK: { code: "CZK", name: "Czech Koruna", symbol: "Kč", decimalPlaces: 2 },
  HUF: { code: "HUF", name: "Hungarian Forint", symbol: "Ft", decimalPlaces: 2 },
  RON: { code: "RON", name: "Romanian Leu", symbol: "lei", decimalPlaces: 2 },
  SEK: { code: "SEK", name: "Swedish Krona", symbol: "kr", decimalPlaces: 2 },
  NOK: { code: "NOK", name: "Norwegian Krone", symbol: "kr", decimalPlaces: 2 },
  DKK: { code: "DKK", name: "Danish Krone", symbol: "kr", decimalPlaces: 2 },
  RUB: { code: "RUB", name: "Russian Ruble", symbol: "₽", decimalPlaces: 2 },
  UAH: { code: "UAH", name: "Ukrainian Hryvnia", symbol: "₴", decimalPlaces: 2 },
  TRY: { code: "TRY", name: "Turkish Lira", symbol: "₺", decimalPlaces: 2 },
  ILS: { code: "ILS", name: "Israeli Shekel", symbol: "₪", decimalPlaces: 2 },
};

// ============================================
// GLOBAL COUNTRIES (ISO 3166-1 alpha-2)
// ============================================

const COUNTRIES: Record<string, Country> = {
  // Africa - CFA Zone (Central)
  CM: { code: "CM", name: "Cameroon", currency: "XAF", phoneCode: "+237" },
  CF: { code: "CF", name: "Central African Republic", currency: "XAF", phoneCode: "+236" },
  TD: { code: "TD", name: "Chad", currency: "XAF", phoneCode: "+235" },
  CG: { code: "CG", name: "Republic of Congo", currency: "XAF", phoneCode: "+242" },
  GQ: { code: "GQ", name: "Equatorial Guinea", currency: "XAF", phoneCode: "+240" },
  GA: { code: "GA", name: "Gabon", currency: "XAF", phoneCode: "+241" },

  // Africa - CFA Zone (West)
  BJ: { code: "BJ", name: "Benin", currency: "XOF", phoneCode: "+229" },
  BF: { code: "BF", name: "Burkina Faso", currency: "XOF", phoneCode: "+226" },
  CI: { code: "CI", name: "Côte d'Ivoire", currency: "XOF", phoneCode: "+225" },
  GW: { code: "GW", name: "Guinea-Bissau", currency: "XOF", phoneCode: "+245" },
  ML: { code: "ML", name: "Mali", currency: "XOF", phoneCode: "+223" },
  NE: { code: "NE", name: "Niger", currency: "XOF", phoneCode: "+227" },
  SN: { code: "SN", name: "Senegal", currency: "XOF", phoneCode: "+221" },
  TG: { code: "TG", name: "Togo", currency: "XOF", phoneCode: "+228" },

  // Africa - Other
  NG: { code: "NG", name: "Nigeria", currency: "NGN", phoneCode: "+234" },
  GH: { code: "GH", name: "Ghana", currency: "GHS", phoneCode: "+233" },
  KE: { code: "KE", name: "Kenya", currency: "KES", phoneCode: "+254" },
  ZA: { code: "ZA", name: "South Africa", currency: "ZAR", phoneCode: "+27" },
  EG: { code: "EG", name: "Egypt", currency: "EGP", phoneCode: "+20" },
  MA: { code: "MA", name: "Morocco", currency: "MAD", phoneCode: "+212" },
  TZ: { code: "TZ", name: "Tanzania", currency: "TZS", phoneCode: "+255" },
  UG: { code: "UG", name: "Uganda", currency: "UGX", phoneCode: "+256" },
  RW: { code: "RW", name: "Rwanda", currency: "RWF", phoneCode: "+250" },
  ET: { code: "ET", name: "Ethiopia", currency: "ETB", phoneCode: "+251" },
  ZM: { code: "ZM", name: "Zambia", currency: "ZMW", phoneCode: "+260" },
  CD: { code: "CD", name: "DR Congo", currency: "CDF", phoneCode: "+243" },
  AO: { code: "AO", name: "Angola", currency: "AOA", phoneCode: "+244" },
  BW: { code: "BW", name: "Botswana", currency: "BWP", phoneCode: "+267" },
  MU: { code: "MU", name: "Mauritius", currency: "MUR", phoneCode: "+230" },
  DZ: { code: "DZ", name: "Algeria", currency: "DZD", phoneCode: "+213" },
  TN: { code: "TN", name: "Tunisia", currency: "TND", phoneCode: "+216" },
  LY: { code: "LY", name: "Libya", currency: "LYD", phoneCode: "+218" },
  SD: { code: "SD", name: "Sudan", currency: "SDG", phoneCode: "+249" },

  // North America
  US: { code: "US", name: "United States", currency: "USD", phoneCode: "+1" },
  CA: { code: "CA", name: "Canada", currency: "CAD", phoneCode: "+1" },
  MX: { code: "MX", name: "Mexico", currency: "MXN", phoneCode: "+52" },

  // Europe
  GB: { code: "GB", name: "United Kingdom", currency: "GBP", phoneCode: "+44" },
  FR: { code: "FR", name: "France", currency: "EUR", phoneCode: "+33" },
  DE: { code: "DE", name: "Germany", currency: "EUR", phoneCode: "+49" },
  IT: { code: "IT", name: "Italy", currency: "EUR", phoneCode: "+39" },
  ES: { code: "ES", name: "Spain", currency: "EUR", phoneCode: "+34" },
  NL: { code: "NL", name: "Netherlands", currency: "EUR", phoneCode: "+31" },
  BE: { code: "BE", name: "Belgium", currency: "EUR", phoneCode: "+32" },
  CH: { code: "CH", name: "Switzerland", currency: "CHF", phoneCode: "+41" },
  AT: { code: "AT", name: "Austria", currency: "EUR", phoneCode: "+43" },
  PT: { code: "PT", name: "Portugal", currency: "EUR", phoneCode: "+351" },
  IE: { code: "IE", name: "Ireland", currency: "EUR", phoneCode: "+353" },
  PL: { code: "PL", name: "Poland", currency: "PLN", phoneCode: "+48" },
  CZ: { code: "CZ", name: "Czech Republic", currency: "CZK", phoneCode: "+420" },
  HU: { code: "HU", name: "Hungary", currency: "HUF", phoneCode: "+36" },
  RO: { code: "RO", name: "Romania", currency: "RON", phoneCode: "+40" },
  SE: { code: "SE", name: "Sweden", currency: "SEK", phoneCode: "+46" },
  NO: { code: "NO", name: "Norway", currency: "NOK", phoneCode: "+47" },
  DK: { code: "DK", name: "Denmark", currency: "DKK", phoneCode: "+45" },
  FI: { code: "FI", name: "Finland", currency: "EUR", phoneCode: "+358" },
  GR: { code: "GR", name: "Greece", currency: "EUR", phoneCode: "+30" },
  RU: { code: "RU", name: "Russia", currency: "RUB", phoneCode: "+7" },
  UA: { code: "UA", name: "Ukraine", currency: "UAH", phoneCode: "+380" },
  TR: { code: "TR", name: "Turkey", currency: "TRY", phoneCode: "+90" },

  // Middle East
  AE: { code: "AE", name: "United Arab Emirates", currency: "AED", phoneCode: "+971" },
  SA: { code: "SA", name: "Saudi Arabia", currency: "SAR", phoneCode: "+966" },
  QA: { code: "QA", name: "Qatar", currency: "QAR", phoneCode: "+974" },
  IL: { code: "IL", name: "Israel", currency: "ILS", phoneCode: "+972" },

  // Asia-Pacific
  JP: { code: "JP", name: "Japan", currency: "JPY", phoneCode: "+81" },
  CN: { code: "CN", name: "China", currency: "CNY", phoneCode: "+86" },
  IN: { code: "IN", name: "India", currency: "INR", phoneCode: "+91" },
  AU: { code: "AU", name: "Australia", currency: "AUD", phoneCode: "+61" },
  NZ: { code: "NZ", name: "New Zealand", currency: "NZD", phoneCode: "+64" },
  SG: { code: "SG", name: "Singapore", currency: "SGD", phoneCode: "+65" },
  HK: { code: "HK", name: "Hong Kong", currency: "HKD", phoneCode: "+852" },
  KR: { code: "KR", name: "South Korea", currency: "KRW", phoneCode: "+82" },
  TH: { code: "TH", name: "Thailand", currency: "THB", phoneCode: "+66" },
  MY: { code: "MY", name: "Malaysia", currency: "MYR", phoneCode: "+60" },
  ID: { code: "ID", name: "Indonesia", currency: "IDR", phoneCode: "+62" },
  PH: { code: "PH", name: "Philippines", currency: "PHP", phoneCode: "+63" },
  VN: { code: "VN", name: "Vietnam", currency: "VND", phoneCode: "+84" },

  // South America
  BR: { code: "BR", name: "Brazil", currency: "BRL", phoneCode: "+55" },
  AR: { code: "AR", name: "Argentina", currency: "ARS", phoneCode: "+54" },
  CO: { code: "CO", name: "Colombia", currency: "COP", phoneCode: "+57" },
  CL: { code: "CL", name: "Chile", currency: "CLP", phoneCode: "+56" },
  PE: { code: "PE", name: "Peru", currency: "PEN", phoneCode: "+51" },
};

// Country name to code mapping (for backwards compatibility)
const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  // Africa
  "Cameroon": "CM",
  "Cameroun": "CM",
  "Nigeria": "NG",
  "Ghana": "GH",
  "Kenya": "KE",
  "South Africa": "ZA",
  "Egypt": "EG",
  "Morocco": "MA",
  "Tanzania": "TZ",
  "Uganda": "UG",
  "Rwanda": "RW",
  "Ethiopia": "ET",
  "Senegal": "SN",
  "Côte d'Ivoire": "CI",
  "Ivory Coast": "CI",
  "Mali": "ML",
  "Burkina Faso": "BF",
  "Niger": "NE",
  "Togo": "TG",
  "Benin": "BJ",
  "Guinea-Bissau": "GW",
  "Central African Republic": "CF",
  "Chad": "TD",
  "Republic of Congo": "CG",
  "Congo": "CG",
  "Equatorial Guinea": "GQ",
  "Gabon": "GA",
  "DR Congo": "CD",
  "Democratic Republic of Congo": "CD",
  "Zambia": "ZM",
  "Angola": "AO",
  "Botswana": "BW",
  "Mauritius": "MU",
  "Algeria": "DZ",
  "Tunisia": "TN",
  "Libya": "LY",
  "Sudan": "SD",
  // Americas
  "United States": "US",
  "USA": "US",
  "Canada": "CA",
  "Mexico": "MX",
  "Brazil": "BR",
  "Argentina": "AR",
  "Colombia": "CO",
  "Chile": "CL",
  "Peru": "PE",
  // Europe
  "United Kingdom": "GB",
  "UK": "GB",
  "France": "FR",
  "Germany": "DE",
  "Italy": "IT",
  "Spain": "ES",
  "Netherlands": "NL",
  "Belgium": "BE",
  "Switzerland": "CH",
  "Austria": "AT",
  "Portugal": "PT",
  "Ireland": "IE",
  "Poland": "PL",
  "Czech Republic": "CZ",
  "Hungary": "HU",
  "Romania": "RO",
  "Sweden": "SE",
  "Norway": "NO",
  "Denmark": "DK",
  "Finland": "FI",
  "Greece": "GR",
  "Russia": "RU",
  "Ukraine": "UA",
  "Turkey": "TR",
  // Middle East
  "United Arab Emirates": "AE",
  "UAE": "AE",
  "Saudi Arabia": "SA",
  "Qatar": "QA",
  "Israel": "IL",
  // Asia-Pacific
  "Japan": "JP",
  "China": "CN",
  "India": "IN",
  "Australia": "AU",
  "New Zealand": "NZ",
  "Singapore": "SG",
  "Hong Kong": "HK",
  "South Korea": "KR",
  "Korea": "KR",
  "Thailand": "TH",
  "Malaysia": "MY",
  "Indonesia": "ID",
  "Philippines": "PH",
  "Vietnam": "VN",
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Get currency details by code
 */
export function getCurrency(currencyCode: string): Currency {
  return CURRENCIES[currencyCode] || CURRENCIES.USD;
}

/**
 * Get country details by ISO-2 code
 */
export function getCountry(countryCode: string): Country | null {
  return COUNTRIES[countryCode] || null;
}

/**
 * Get country code from country name
 */
export function getCountryCode(countryName: string): string | null {
  return COUNTRY_NAME_TO_CODE[countryName] || null;
}

/**
 * Get currency code from country code
 */
export function getCurrencyFromCountryCode(countryCode: string): string {
  const country = COUNTRIES[countryCode];
  return country?.currency || "USD";
}

/**
 * Get currency code from country name (backwards compatible)
 */
export function getCurrencyFromCountry(countryName: string): string {
  const countryCode = getCountryCode(countryName);
  if (countryCode) {
    return getCurrencyFromCountryCode(countryCode);
  }
  return "XAF"; // Default for backwards compatibility
}

/**
 * Format amount with currency using Intl.NumberFormat
 * @param amount - Amount in standard units (e.g., 150000)
 * @param currencyCode - ISO 4217 currency code
 * @param locale - Optional locale for formatting (defaults to 'en-US')
 */
export function formatCurrency(amount: number, currencyCode: string, locale = "en-US"): string {
  const currency = getCurrency(currencyCode);

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: currency.decimalPlaces,
      maximumFractionDigits: currency.decimalPlaces,
    }).format(amount);
  } catch {
    // Fallback for unsupported currencies
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: currency.decimalPlaces,
      maximumFractionDigits: currency.decimalPlaces,
    }).format(amount);
    return `${formatted} ${currencyCode}`;
  }
}

/**
 * Format amount from minor units (cents, centimes, etc.)
 * @param amountMinor - Amount in smallest currency unit (e.g., cents)
 * @param currencyCode - ISO 4217 currency code
 * @param locale - Optional locale for formatting
 */
export function formatCurrencyFromMinor(amountMinor: number, currencyCode: string, locale = "en-US"): string {
  const currency = getCurrency(currencyCode);
  const divisor = Math.pow(10, currency.decimalPlaces);
  const amount = amountMinor / divisor;
  return formatCurrency(amount, currencyCode, locale);
}

/**
 * Convert amount to minor units (cents, centimes, etc.)
 * @param amount - Amount in standard units
 * @param currencyCode - ISO 4217 currency code
 */
export function toMinorUnits(amount: number, currencyCode: string): number {
  const currency = getCurrency(currencyCode);
  const multiplier = Math.pow(10, currency.decimalPlaces);
  return Math.round(amount * multiplier);
}

/**
 * Convert amount from minor units to standard units
 * @param amountMinor - Amount in smallest currency unit
 * @param currencyCode - ISO 4217 currency code
 */
export function fromMinorUnits(amountMinor: number, currencyCode: string): number {
  const currency = getCurrency(currencyCode);
  const divisor = Math.pow(10, currency.decimalPlaces);
  return amountMinor / divisor;
}

/**
 * Get all supported currencies
 */
export function getAllCurrencies(): Currency[] {
  return Object.values(CURRENCIES);
}

/**
 * Get all supported countries
 */
export function getAllCountries(): Country[] {
  return Object.values(COUNTRIES).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Get all country names (backwards compatible)
 */
export function getAllCountryNames(): string[] {
  return getAllCountries().map(c => c.name);
}

/**
 * Check if a currency is supported
 */
export function isCurrencySupported(currencyCode: string): boolean {
  return currencyCode in CURRENCIES;
}

/**
 * Check if a country is supported
 */
export function isCountrySupported(countryCode: string): boolean {
  return countryCode in COUNTRIES;
}

/**
 * Detect user's likely country from browser
 */
export function detectBrowserCountry(): string | null {
  try {
    // Try navigator.language first
    const locale = navigator.language || (navigator as { userLanguage?: string }).userLanguage;
    if (locale) {
      // Format: "en-US", "fr-FR", "fr-CM"
      const parts = locale.split("-");
      if (parts.length > 1) {
        const countryCode = parts[1].toUpperCase();
        if (isCountrySupported(countryCode)) {
          return countryCode;
        }
      }
    }

    // Fallback to timezone-based detection
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const timezoneToCountry: Record<string, string> = {
      "Africa/Douala": "CM",
      "Africa/Lagos": "NG",
      "Africa/Accra": "GH",
      "Africa/Nairobi": "KE",
      "Africa/Johannesburg": "ZA",
      "Africa/Cairo": "EG",
      "Africa/Casablanca": "MA",
      "America/New_York": "US",
      "America/Los_Angeles": "US",
      "America/Chicago": "US",
      "America/Toronto": "CA",
      "America/Vancouver": "CA",
      "Europe/London": "GB",
      "Europe/Paris": "FR",
      "Europe/Berlin": "DE",
      "Europe/Rome": "IT",
      "Europe/Madrid": "ES",
      "Asia/Tokyo": "JP",
      "Asia/Shanghai": "CN",
      "Asia/Singapore": "SG",
      "Australia/Sydney": "AU",
    };

    if (timezone && timezoneToCountry[timezone]) {
      return timezoneToCountry[timezone];
    }
  } catch {
    // Silently fail
  }

  return null;
}

/**
 * Detect user's likely language from browser
 * Returns 'en' or 'fr'
 */
export function detectBrowserLanguage(): "en" | "fr" {
  try {
    const locale = navigator.language || (navigator as { userLanguage?: string }).userLanguage;
    if (locale) {
      // Check for French variants
      if (locale.startsWith("fr")) {
        return "fr";
      }
    }
  } catch {
    // Silently fail
  }
  return "en";
}
