# Lease Upload Workflow - Testing Guide

## 🎯 Overview
This guide will walk you through testing the complete lease workflow from start to finish.

---

## 📋 Prerequisites

### 1. Create Test Accounts
You'll need 2 accounts to test the full workflow:

**Account 1: Landlord**
- Email: `landlord@test.com` (or your choice)
- Password: `Test123!`
- Role: Landlord

**Account 2: Tenant**
- Email: `tenant@test.com` (or your choice)
- Password: `Test123!`
- Role: Tenant

### 2. Setup Test Data
**As Landlord:**
1. Login to landlord account
2. Create a property (e.g., "Test Apartments")
3. Create a unit (e.g., "Unit 101", rent: 50,000 XAF)
4. Publish the unit

**As Tenant:**
1. Login to tenant account
2. Go to Listings
3. Request a tour for the unit
4. Fill tour details and submit

**As Landlord:**
1. Go to Applications Management
2. Mark tour as completed
3. Approve the application
4. You should now see "Create Lease" button

---

## 🧪 Testing the Complete Workflow

### **STEP 1: Download Template** ⬇️

**Test from Leases Management Page:**
1. Login as **Landlord**
2. Navigate to **Leases** (sidebar)
3. Click **"Download Template"** button (top right)
4. **✓ Verify:** File downloads as `Lease-Agreement-Template.txt`
5. **✓ Verify:** File contains all 17 sections
6. **✓ Verify:** File has placeholders like `{{landlord_full_name}}`

**Test from Create Lease Page:**
1. From Applications Management, click **"Create Lease"**
2. You should see Step 1: Download Template
3. Click **"Download Sample Lease Agreement"**
4. **✓ Verify:** Same template downloads

---

### **STEP 2: Customize Template Offline** ✏️

1. Open the downloaded template in a text editor
2. Replace placeholders with actual values:
   ```
   {{landlord_full_name}} → John Doe
   {{tenant_full_name}} → Jane Smith
   {{property_full_address}} → 123 Main St, Yaounde
   {{monthly_rent}} → 50,000
   {{currency}} → XAF
   {{lease_start_date}} → 2026-02-01
   {{lease_end_date}} → 2027-01-31
   ... etc
   ```
3. Save as a new file
4. **Convert to PDF** using:
   - Microsoft Word (Save As → PDF)
   - Google Docs (File → Download → PDF)
   - Online converter (e.g., smallpdf.com)
5. **✓ Verify:** PDF is under 10MB
6. **✓ Verify:** PDF opens correctly

---

### **STEP 3: Create Draft Lease** 📝

1. On Create Lease page, scroll to **Step 2: Lease Information**
2. **✓ Verify:** Application info is pre-filled:
   - Tenant name
   - Property name
   - Unit label
   - Monthly rent (should auto-fill)

3. Fill required fields:
   - **Lease Start Date:** Select a future date (e.g., 2026-02-01)
   - **Lease End Date:** Select end date (e.g., 2027-01-31)
   - **Monthly Rent:** Should be pre-filled (e.g., 50000)
   - **Security Deposit:** Should be pre-filled (e.g., 100000)
   - **Payment Due Day:** Select a day (e.g., Day 1 of month)

4. Click **"Create Draft Lease"**

5. **✓ Verify:**
   - Button shows loading spinner
   - Success message appears
   - Green checkmark shows "Draft lease created successfully!"
   - Step 3 becomes enabled

---

### **STEP 4: Upload PDF** 📤

1. Scroll to **Step 3: Upload Customized PDF**
2. **✓ Verify:** Upload area is now enabled (not grayed out)

3. **Test File Validation:**

   **Test A: Upload Invalid File (should fail)**
   - Try uploading a `.txt` or `.docx` file
   - **✓ Verify:** Error message: "Please upload a PDF file"
   - **✓ Verify:** File is rejected

   **Test B: Upload Large File (should fail)**
   - Try uploading a PDF > 10MB
   - **✓ Verify:** Error message: "File size must be less than 10MB"
   - **✓ Verify:** File is rejected

   **Test C: Upload Valid PDF (should succeed)**
   - Drag & drop your customized PDF into the upload area
   - **OR** Click the upload area to browse and select file
   - **✓ Verify:** File name appears
   - **✓ Verify:** File size displays (e.g., "2.45 MB")

4. Click **"Upload PDF to Lease"**

5. **✓ Verify:**
   - Button shows "Uploading..." with spinner
   - Progress indicator appears
   - Success message: "PDF uploaded successfully!"
   - Green checkmark shows upload complete
   - "Preview PDF" button appears

6. Click **"Preview PDF"**
   - **✓ Verify:** PDF opens in new tab
   - **✓ Verify:** Content is correct
   - **✓ Verify:** All customizations are visible

7. **✓ Verify:** Step 4 becomes enabled

---

### **STEP 5: Send to Tenant** 📧

1. Scroll to **Step 4: Send to Tenant**
2. **✓ Verify:** "Send to Tenant for Signature" button is now enabled (green)
3. Click **"Send to Tenant for Signature"**

4. **✓ Verify:**
   - Success message: "Lease sent to tenant for signature!"
   - Redirects to Leases Management page
   - New lease appears in the list
   - Status badge shows "Pending Tenant"
   - Yellow clock icon visible

---

### **STEP 6: Tenant Signs Lease** ✍️

1. **Logout** from landlord account
2. **Login** as **Tenant** (tenant@test.com)
3. Go to **Lease** page (sidebar)

4. **✓ Verify:**
   - Yellow alert banner shows "You have a lease awaiting your signature"
   - Lease details are visible
   - Status badge: "Pending Your Signature"
   - "Sign Lease" button is prominent

5. Click **"Sign Lease"**
6. **✓ Verify:** Redirects to Sign Lease page

7. On Sign Lease page:
   - **✓ Verify:** Lease details display (property, rent, dates)
   - **✓ Verify:** PDF preview is shown (if lease_document_url exists)
   - **✓ Verify:** Signature pad is visible

8. **Sign the lease:**
   - Draw signature in the signature pad
   - Click **"Sign Lease"** button

9. **✓ Verify:**
   - Success message: "Lease signed successfully!"
   - Redirects back to Lease page
   - Status changes to "Pending Landlord Signature"
   - "Sign Lease" button is gone
   - Tenant signature date is shown

---

### **STEP 7: Landlord Co-Signs** ✍️

1. **Logout** from tenant account
2. **Login** as **Landlord**
3. Go to **Leases** page

4. **✓ Verify:**
   - Lease status badge shows "Pending Your Signature" (orange)
   - Alert icon visible
   - Signature status shows:
     - ✅ "Tenant signed"
     - ⏰ "You not signed"

5. Click **"Sign"** button (or "View Details" then "Sign")
6. **✓ Verify:** Redirects to Sign Lease page

7. On Sign Lease page:
   - **✓ Verify:** Tenant information is shown
   - **✓ Verify:** "Tenant has signed" indicator visible
   - **✓ Verify:** PDF preview available
   - **✓ Verify:** Signature pad visible

8. **Sign the lease:**
   - Draw signature in the signature pad
   - Click **"Sign Lease"** button

9. **✓ Verify:**
   - Success message: "Lease signed successfully!"
   - Redirects to Leases Management
   - Status changes to **"Active"** (green)
   - Both signatures show as ✅ signed
   - "Download Signed Lease" button appears

---

### **STEP 8: Verify Signed Lease** ✅

1. On Leases Management page:
   - **✓ Verify:** Lease status is "Active"
   - **✓ Verify:** Green checkmark badge
   - **✓ Verify:** Both signatures confirmed:
     - ✅ "Tenant signed" (with date)
     - ✅ "You signed" (with date)

2. Click **"Download Signed Lease"** button

3. **✓ Verify:**
   - PDF downloads successfully
   - PDF contains:
     - All lease terms and conditions
     - Tenant signature image with date
     - Landlord signature image with date
     - Professional formatting

4. **✓ Verify Tenant can also download:**
   - Logout, login as Tenant
   - Go to Lease page
   - Click "Download Signed Lease"
   - Same PDF should download

---

## 🔄 Additional Tests

### Test 1: Multiple Leases
1. Create another application
2. Create another lease with different property/unit
3. **✓ Verify:** Both leases show in Leases Management
4. **✓ Verify:** Filters work (All, Active, Pending, etc.)

### Test 2: Lease Filters
1. Create leases with different statuses
2. Test filter dropdown:
   - All → Shows all leases
   - Draft → Shows draft only
   - Pending Tenant → Shows awaiting tenant signature
   - Active → Shows signed leases
3. **✓ Verify:** Counts are accurate in stats cards

### Test 3: Statistics
1. On Leases Management page
2. **✓ Verify stats cards show:**
   - Total Leases count
   - Active count
   - Pending count
   - Expiring Soon (if any within 30 days)

### Test 4: Days Remaining
1. Create a lease ending within 60 days
2. **✓ Verify:** "Days Remaining" shows on active lease card
3. **✓ Verify:** Shows in orange if < 30 days

### Test 5: Template Re-Download
1. Delete previous template file
2. Click "Download Template" again
3. **✓ Verify:** Downloads fresh copy successfully

---

## ❌ Error Scenarios to Test

### Error 1: Create Lease Without Application
- Try accessing `/lease/create` directly without applicationId
- **✓ Expected:** Error or redirect

### Error 2: Upload PDF Before Creating Lease
- Try to upload in Step 3 before Step 2
- **✓ Expected:** Upload area is disabled with message

### Error 3: Send Without Uploading PDF
- Create draft lease but don't upload PDF
- Try to click "Send to Tenant"
- **✓ Expected:** Button is disabled with message

### Error 4: Missing Required Fields
- Try to create lease without dates
- **✓ Expected:** Error message: "Please provide lease start and end dates"

### Error 5: Invalid Dates
- Set end date before start date
- **✓ Expected:** Validation error

---

## 📊 What to Check in Database

**After Creating Draft Lease:**
```sql
SELECT * FROM leases ORDER BY created_at DESC LIMIT 1;
```
**✓ Verify:**
- `status = 'draft'`
- `lease_document_url IS NULL`
- All basic fields populated

**After Uploading PDF:**
```sql
SELECT lease_document_url FROM leases WHERE id = 'your-lease-id';
```
**✓ Verify:**
- URL is not null
- URL points to Supabase storage
- Path format: `documents/leases/{leaseId}/{timestamp}.pdf`

**After Sending to Tenant:**
```sql
SELECT status FROM leases WHERE id = 'your-lease-id';
```
**✓ Verify:**
- `status = 'pending_tenant_signature'`

**After Tenant Signs:**
```sql
SELECT
  tenant_signed_at,
  tenant_signature_data,
  status
FROM leases
WHERE id = 'your-lease-id';
```
**✓ Verify:**
- `tenant_signed_at IS NOT NULL`
- `tenant_signature_data IS NOT NULL` (base64 image)
- `status = 'pending_landlord_signature'`

**After Landlord Signs:**
```sql
SELECT
  landlord_signed_at,
  landlord_signature_data,
  status
FROM leases
WHERE id = 'your-lease-id';
```
**✓ Verify:**
- `landlord_signed_at IS NOT NULL`
- `landlord_signature_data IS NOT NULL`
- `status = 'active'`

---

## 🐛 Troubleshooting

### Issue: Template Won't Download
**Solution:**
- Check browser console for errors
- Verify file exists at `public/templates/lease-agreement-template.txt`
- Check browser download permissions

### Issue: PDF Upload Fails
**Solution:**
- Verify PDF is < 10MB
- Check Supabase storage bucket exists (`documents`)
- Verify storage RLS policies allow uploads
- Check browser console for specific error

### Issue: "Create Draft Lease" Button Stays Disabled
**Solution:**
- Fill ALL required fields (marked with *)
- Dates must be valid
- Monthly rent must be > 0
- Check browser console for validation errors

### Issue: Tenant Doesn't See Lease
**Solution:**
- Verify lease status is `pending_tenant_signature`
- Check tenant_id matches logged-in user
- Refresh the page
- Check database directly

### Issue: Signature Pad Not Working
**Solution:**
- Use mouse/trackpad (not keyboard)
- Draw within the gray signature box
- Try a different browser
- Check browser console for errors

### Issue: Download Signed Lease Returns Error
**Solution:**
- Verify both parties have signed
- Check signature data is stored in database
- Check PDF generation service is working
- Try in incognito mode (cache issue)

---

## ✅ Success Criteria

**Workflow is successful if:**
1. ✅ Template downloads correctly
2. ✅ PDF can be customized and converted
3. ✅ Draft lease is created with application data
4. ✅ PDF uploads successfully (< 10MB, valid format)
5. ✅ PDF preview works
6. ✅ Tenant receives lease (status changes)
7. ✅ Tenant can sign lease
8. ✅ Landlord receives notification (status changes)
9. ✅ Landlord can co-sign
10. ✅ Lease becomes active after both signatures
11. ✅ Signed PDF can be downloaded by both parties
12. ✅ All validations work as expected
13. ✅ No console errors
14. ✅ Database reflects all status changes

---

## 📞 Need Help?

**Check These First:**
1. Browser console (F12) for JavaScript errors
2. Network tab for failed API requests
3. Supabase logs for backend errors
4. Database directly for data verification

**Common Quick Fixes:**
- Clear browser cache
- Try incognito mode
- Refresh the page
- Try a different browser
- Check internet connection

---

## 🎉 Testing Complete!

Once you've successfully completed all steps above, the workflow is fully tested and ready for production use!

**Next Steps:**
- Test with real users (beta testing)
- Gather feedback
- Add email notifications (Phase 2)
- Deploy to production

**Happy Testing! 🚀**
