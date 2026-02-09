-- =====================================================
-- ADD CURRENCY TO LEASES TABLE
-- Implements multi-currency support for 50+ African countries
-- =====================================================

-- Step 1: Add currency column to leases table
ALTER TABLE leases
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'XAF';

-- Step 2: Add daily_late_fee_amount column (for v1 plan)
ALTER TABLE leases
  ADD COLUMN IF NOT EXISTS daily_late_fee_amount DECIMAL(12,2) DEFAULT 0;

-- Step 3: Backfill currency from property country
-- Nigeria → NGN (Naira)
UPDATE leases l
SET currency = 'NGN'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Nigeria'
AND l.currency = 'XAF'; -- Only update if still default

-- Cameroon → XAF (Central African CFA Franc)
UPDATE leases l
SET currency = 'XAF'
FROM properties p
WHERE l.property_id = p.id
AND p.country IN ('Cameroon', 'Cameroun')
AND l.currency = 'XAF';

-- Kenya → KES (Kenyan Shilling)
UPDATE leases l
SET currency = 'KES'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Kenya'
AND l.currency = 'XAF';

-- Ghana → GHS (Ghanaian Cedi)
UPDATE leases l
SET currency = 'GHS'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Ghana'
AND l.currency = 'XAF';

-- South Africa → ZAR (South African Rand)
UPDATE leases l
SET currency = 'ZAR'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'South Africa'
AND l.currency = 'XAF';

-- Egypt → EGP (Egyptian Pound)
UPDATE leases l
SET currency = 'EGP'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Egypt'
AND l.currency = 'XAF';

-- Morocco → MAD (Moroccan Dirham)
UPDATE leases l
SET currency = 'MAD'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Morocco'
AND l.currency = 'XAF';

-- Tanzania → TZS (Tanzanian Shilling)
UPDATE leases l
SET currency = 'TZS'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Tanzania'
AND l.currency = 'XAF';

-- Uganda → UGX (Ugandan Shilling)
UPDATE leases l
SET currency = 'UGX'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Uganda'
AND l.currency = 'XAF';

-- Rwanda → RWF (Rwandan Franc)
UPDATE leases l
SET currency = 'RWF'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Rwanda'
AND l.currency = 'XAF';

-- Add more countries as needed...
-- See complete list at the end of this file

-- Step 4: Set daily late fee if not already set
-- Default: 0.1% of monthly rent per day (conservative)
UPDATE leases
SET daily_late_fee_amount = monthly_rent * 0.001
WHERE daily_late_fee_amount = 0 OR daily_late_fee_amount IS NULL;

-- Step 5: Create index for performance
CREATE INDEX IF NOT EXISTS idx_leases_currency ON leases(currency);

-- Step 6: Add comment for documentation
COMMENT ON COLUMN leases.currency IS 'ISO 4217 currency code (e.g., XAF, NGN, KES). Set based on property country.';
COMMENT ON COLUMN leases.daily_late_fee_amount IS 'Daily late fee amount in lease currency. Applied for each day payment is late.';

-- =====================================================
-- VERIFICATION
-- =====================================================
-- Check currency distribution
SELECT currency, COUNT(*) as lease_count
FROM leases
GROUP BY currency
ORDER BY lease_count DESC;

-- Check leases with their country and currency
SELECT
  l.id,
  p.country,
  l.currency,
  l.monthly_rent,
  l.daily_late_fee_amount
FROM leases l
JOIN properties p ON p.id = l.property_id
LIMIT 10;

-- =====================================================
-- COMPLETE AFRICAN CURRENCY MAPPING
-- =====================================================
/*
Country → Currency Code (ISO 4217)

West Africa:
- Nigeria → NGN (Naira)
- Ghana → GHS (Cedi)
- Senegal → XOF (West African CFA Franc)
- Côte d'Ivoire → XOF
- Mali → XOF
- Burkina Faso → XOF
- Niger → XOF
- Togo → XOF
- Benin → XOF
- Guinea-Bissau → XOF
- Guinea → GNF (Guinean Franc)
- Sierra Leone → SLL (Leone)
- Liberia → LRD (Liberian Dollar)
- Gambia → GMD (Dalasi)
- Cape Verde → CVE (Escudo)

Central Africa:
- Cameroon → XAF (Central African CFA Franc)
- Central African Republic → XAF
- Chad → XAF
- Republic of Congo → XAF
- Equatorial Guinea → XAF
- Gabon → XAF
- DR Congo → CDF (Congolese Franc)
- São Tomé and Príncipe → STN (Dobra)

East Africa:
- Kenya → KES (Kenyan Shilling)
- Tanzania → TZS (Tanzanian Shilling)
- Uganda → UGX (Ugandan Shilling)
- Rwanda → RWF (Rwandan Franc)
- Burundi → BIF (Burundian Franc)
- Ethiopia → ETB (Birr)
- Somalia → SOS (Somali Shilling)
- Djibouti → DJF (Djiboutian Franc)
- Eritrea → ERN (Nakfa)
- South Sudan → SSP (South Sudanese Pound)

Southern Africa:
- South Africa → ZAR (Rand)
- Botswana → BWP (Pula)
- Namibia → NAD (Namibian Dollar)
- Zimbabwe → ZWL (Zimbabwean Dollar)
- Zambia → ZMW (Kwacha)
- Malawi → MWK (Kwacha)
- Mozambique → MZN (Metical)
- Angola → AOA (Kwanza)
- Lesotho → LSL (Loti)
- Eswatini → SZL (Lilangeni)
- Madagascar → MGA (Ariary)
- Mauritius → MUR (Mauritian Rupee)
- Comoros → KMF (Comorian Franc)
- Seychelles → SCR (Seychellois Rupee)

North Africa:
- Egypt → EGP (Egyptian Pound)
- Morocco → MAD (Moroccan Dirham)
- Algeria → DZD (Algerian Dinar)
- Tunisia → TND (Tunisian Dinar)
- Libya → LYD (Libyan Dinar)
- Sudan → SDG (Sudanese Pound)
- Mauritania → MRU (Ouguiya)

Island Nations:
- Réunion → EUR (Euro - French territory)
- Mayotte → EUR (Euro - French territory)
*/
