# Automatic Unit Status Management

## Overview

RentsNova now automatically manages unit availability status based on lease lifecycle events. This ensures units are always correctly marked as occupied or vacant without manual intervention.

## How It Works

### 🟢 When a Lease is Fully Signed

**Trigger:** Landlord co-signs the lease (after tenant has signed)

**Actions:**
1. ✅ Unit status → `occupied`
2. ✅ Unit unpublished from public listings (`is_published` → `false`)
3. ✅ Lease status → `FULLY_SIGNED`

**Why?** Once a lease is fully executed, the unit is no longer available for new tenants. It's automatically removed from the public marketplace.

**Code Location:** `src/services/leases.service.ts` - `landlordSignLease()` function

```typescript
// Automatic on landlord co-sign
if (data) {
  await supabase
    .from("units")
    .update({
      status: "occupied",
      is_published: false // Removed from listings
    })
    .eq("id", data.unit_id);
}
```

---

### 🔴 When a Lease is Completed

**Trigger:** Lease ends and is marked as completed (tenant moves out)

**Actions:**
1. ✅ Unit status → `vacant`
2. ✅ Unit republished to listings (`is_published` → `true`)
3. ✅ Security deposit processing completed

**Why?** When a tenant moves out, the unit becomes available again and should be listed for new tenants.

**Code Location:** `src/services/leases.service.ts` - `completeLease()` function

```typescript
// Automatic on lease completion
if (data) {
  await supabase
    .from("units")
    .update({
      status: "vacant",
      is_published: true // Republished for new tenants
    })
    .eq("id", data.unit_id);
}
```

---

### ⚠️ When a Lease is Cancelled/Declined

**Trigger:** Tenant declines the lease or lease is cancelled before completion

**Actions:**
1. ✅ Unit status → `vacant`
2. ✅ Unit republished to listings (`is_published` → `true`)
3. ✅ Lease status → `cancelled`

**Why?** If a lease falls through, the unit should be available again for other potential tenants.

**Code Location:** `src/services/leases.service.ts` - `tenantDeclineLease()` function

```typescript
// Automatic on lease cancellation
if (data) {
  await supabase
    .from("units")
    .update({
      status: "vacant",
      is_published: true // Make available again
    })
    .eq("id", data.unit_id);
}
```

---

## Unit Status Values

| Status | Meaning | Visible in Listings? |
|--------|---------|---------------------|
| `vacant` | Available for rent | ✅ Yes (if published) |
| `occupied` | Currently rented | ❌ No (auto-unpublished) |
| `maintenance` | Under maintenance | ⚠️ Optional (landlord decides) |

---

## Workflow Example

### Scenario: New Tenant Signs Lease

1. **Initial State**
   - Unit: `vacant`, `is_published: true`
   - Unit visible in public listings

2. **Landlord creates & sends lease**
   - Lease: `SENT_TO_TENANT`
   - Unit: Still `vacant` and listed

3. **Tenant signs lease**
   - Lease: `TENANT_SIGNED`
   - Unit: Still `vacant` (not yet finalized)

4. **Landlord co-signs lease** ⚡
   - Lease: `FULLY_SIGNED`
   - Unit: **Automatically** → `occupied`, `is_published: false`
   - Unit **removed from listings**

5. **Lease ends, tenant moves out**
   - Lease: `completed`
   - Unit: **Automatically** → `vacant`, `is_published: true`
   - Unit **back in listings**

---

## Error Handling

The unit status update is **non-blocking**:
- If the unit update fails, the lease operation still succeeds
- Errors are logged to console for debugging
- Landlords can manually update unit status if needed

```typescript
if (unitError) {
  console.error('Error updating unit status:', unitError);
  // Lease operation continues - status can be fixed manually
}
```

---

## Benefits

✅ **Zero Manual Work** - Units automatically update based on lease status
✅ **Prevents Double-Booking** - Occupied units are hidden from listings
✅ **Accurate Availability** - Public listings always show current availability
✅ **Better Analytics** - Occupancy rates automatically reflect reality
✅ **Tenant Experience** - No confusion about which units are actually available

---

## Future Enhancements

Potential additions:
- 📧 Email notifications when units become available
- 🔔 Alerts for landlords when leases are about to expire
- 📊 Automated occupancy reports
- ⏰ Scheduled unit status updates based on lease dates
- 🔄 Automatic lease renewals with unit status maintenance

---

## Testing

To test this feature:

1. Create a lease and send it to a tenant
2. Have tenant sign the lease
3. Co-sign as landlord
4. ✅ Verify unit is marked as "Occupied" in Units page
5. ✅ Verify unit no longer appears in public listings
6. Complete the lease
7. ✅ Verify unit is back to "Vacant" and listed again

---

**Version:** 152
**Last Updated:** January 24, 2026
**Status:** ✅ Active & Deployed
