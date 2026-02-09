# Multi-Currency Support in RentsNova

## ✅ **CONFIRMED: Currency Changes Based on Country**

**YES** - The currency on the ledger will automatically change based on the property's country!

### How It Works:

```
Property in Nigeria → Lease currency = NGN (Naira)
Property in Cameroon → Lease currency = XAF (CFA Franc)
Property in Kenya → Lease currency = KES (Kenyan Shilling)
Property in Ghana → Lease currency = GHS (Cedi)
Property in South Africa → Lease currency = ZAR (Rand)
... and 50+ more African countries
```

---

## Implementation Status

### ✅ Already Built:
1. **Currency Utility Library** (`/src/lib/currency.ts`)
   - Maps 50+ African countries to currency codes
   - Formats amounts with proper separators
   - Supports all major African currencies

2. **Rent Payment Ledger** (`/src/components/payments/RentPaymentLedger.tsx`)
   - Displays amounts with currency code (e.g., "75,000 NGN")
   - Never mixes currencies in totals
   - Currency appears with every amount, not in headers

### ⚠️ **Pending: Database Migration**

**Status:** SQL migration created but NOT YET RUN

**What needs to be done:**
1. Run the SQL migration: `.same/migrations/add-currency-to-leases.sql`
2. This will:
   - Add `currency` column to leases table
   - Add `daily_late_fee_amount` column
   - Backfill existing leases with correct currency based on property country
   - Create indexes for performance

---

## How Currency is Determined

### For NEW Leases (After Migration):

```typescript
// When creating a lease:
1. Get property details (includes country)
2. Look up currency based on country
   getCurrencyFromCountry("Nigeria") → "NGN"
   getCurrencyFromCountry("Cameroon") → "XAF"
3. Set lease.currency = currencyCode
4. Currency is now LOCKED for that lease
```

### For EXISTING Leases:

The migration automatically backfills currency:

```sql
-- Example: All leases for Nigerian properties get NGN
UPDATE leases l
SET currency = 'NGN'
FROM properties p
WHERE l.property_id = p.id
AND p.country = 'Nigeria';
```

---

## Supported Countries & Currencies

### West Africa
| Country | Currency Code | Currency Name |
|---------|--------------|---------------|
| Nigeria | **NGN** | Nigerian Naira ₦ |
| Ghana | **GHS** | Ghanaian Cedi ₵ |
| Senegal | **XOF** | West African CFA Franc |
| Côte d'Ivoire | **XOF** | West African CFA Franc |
| Mali | **XOF** | West African CFA Franc |
| Burkina Faso | **XOF** | West African CFA Franc |
| Niger | **XOF** | West African CFA Franc |
| Togo | **XOF** | West African CFA Franc |
| Benin | **XOF** | West African CFA Franc |

### Central Africa
| Country | Currency Code | Currency Name |
|---------|--------------|---------------|
| **Cameroon** | **XAF** | Central African CFA Franc FCFA |
| Central African Republic | **XAF** | Central African CFA Franc |
| Chad | **XAF** | Central African CFA Franc |
| Congo | **XAF** | Central African CFA Franc |
| Equatorial Guinea | **XAF** | Central African CFA Franc |
| Gabon | **XAF** | Central African CFA Franc |
| DR Congo | **CDF** | Congolese Franc |

### East Africa
| Country | Currency Code | Currency Name |
|---------|--------------|---------------|
| **Kenya** | **KES** | Kenyan Shilling KSh |
| Tanzania | **TZS** | Tanzanian Shilling |
| Uganda | **UGX** | Ugandan Shilling |
| Rwanda | **RWF** | Rwandan Franc |
| Ethiopia | **ETB** | Ethiopian Birr |

### Southern Africa
| Country | Currency Code | Currency Name |
|---------|--------------|---------------|
| **South Africa** | **ZAR** | South African Rand R |
| Botswana | **BWP** | Botswanan Pula |
| Namibia | **NAD** | Namibian Dollar |
| Zimbabwe | **ZWL** | Zimbabwean Dollar |
| Zambia | **ZMW** | Zambian Kwacha |
| Mozambique | **MZN** | Mozambican Metical |
| Angola | **AOA** | Angolan Kwanza |

### North Africa
| Country | Currency Code | Currency Name |
|---------|--------------|---------------|
| **Egypt** | **EGP** | Egyptian Pound £ |
| Morocco | **MAD** | Moroccan Dirham |
| Algeria | **DZD** | Algerian Dinar |
| Tunisia | **TND** | Tunisian Dinar |
| Libya | **LYD** | Libyan Dinar |

**Total: 50+ African countries supported**

---

## Display Examples

### Rent Payment Ledger

Property in **Nigeria**:
```
Period      Due Date      Rent Amount     Amount Paid     Late Fee
Jan 2026    05 Jan 2026   50,000 NGN     50,000 NGN      0 NGN
Feb 2026    05 Feb 2026   50,000 NGN     50,000 NGN      0 NGN
```

Property in **Kenya**:
```
Period      Due Date      Rent Amount     Amount Paid     Late Fee
Jan 2026    05 Jan 2026   75,000 KES     75,000 KES      0 KES
Feb 2026    05 Feb 2026   75,000 KES     —               0 KES
```

Property in **Cameroon** (Default):
```
Period      Due Date      Rent Amount     Amount Paid     Late Fee
Jan 2026    05 Jan 2026   75,000 XAF     75,000 XAF      0 XAF
Feb 2026    05 Feb 2026   75,000 XAF     75,000 XAF      5,000 XAF
```

---

## Currency Rules (v1 Spec Compliance)

### ✅ DO:
- Show currency code with every amount: `75,000 NGN`
- Group totals by currency: "Collected: 150,000 NGN + 50,000 KES"
- Format with thousand separators: `1,000,000` not `1000000`

### ❌ DON'T:
- Put currency in column headers: ❌ "Rent Amount (NGN)"
- Mix currencies in sums: ❌ "Total: 200,000" (mixing NGN + KES)
- Use currency symbols inconsistently: ❌ Use "NGN" not "₦"

---

## Migration Steps

### Step 1: Run SQL Migration

```sql
-- In Supabase SQL Editor, run:
-- File: .same/migrations/add-currency-to-leases.sql

-- This will:
-- 1. Add currency column to leases
-- 2. Backfill existing leases based on property country
-- 3. Add daily_late_fee_amount column
-- 4. Create indexes
```

### Step 2: Verify Migration

```sql
-- Check currency distribution
SELECT currency, COUNT(*) as lease_count
FROM leases
GROUP BY currency
ORDER BY lease_count DESC;

-- Expected output:
-- currency | lease_count
-- XAF      | 10  (Cameroon leases)
-- NGN      | 5   (Nigeria leases)
-- KES      | 3   (Kenya leases)
```

### Step 3: Test in UI

1. **Login as landlord**
2. **Go to Payments → Manage Payments**
3. **Select a lease from Nigeria** → Should show "NGN"
4. **Select a lease from Kenya** → Should show "KES"
5. **Select a lease from Cameroon** → Should show "XAF"

---

## Future Enhancements (Post-v1)

### Currency Conversion (Optional)
- Multi-currency dashboard totals
- Convert all amounts to single currency for reporting
- Use real-time exchange rates

### Currency Preferences
- Landlord can override auto-detected currency
- Support for crypto currencies
- Support for USD/EUR for international landlords

---

## FAQ

### Q: What if I create a lease for a property in Nigeria?
**A:** The lease will automatically use NGN (Nigerian Naira). All payments, late fees, and totals will be in NGN.

### Q: Can I change the currency after the lease is created?
**A:** No - once the first payment is created, currency is **locked** (per v1 spec). This prevents data inconsistency.

### Q: What if the property country is not in the list?
**A:** It defaults to XAF (Central African CFA Franc). You can update the currency utility to add more countries.

### Q: Will old leases break after the migration?
**A:** No - the migration backfills currency based on property country. Existing leases will work perfectly.

### Q: How does this affect RentTrust Score?
**A:** RentTrust Score is currency-independent - it's based on payment timeliness, not amounts.

---

## Summary

✅ **YES - Currency automatically changes based on country**
✅ **50+ African countries supported**
✅ **Currency utility library ready**
✅ **Rent ledger displays correctly**
⚠️ **Migration pending** - Need to run SQL to add currency column

**Next Step:** Run the SQL migration and test with different countries!
