-- Debug: Check units in database
SELECT 
  id,
  label,
  property_id,
  is_published,
  status,
  rent_amount,
  bedrooms,
  bathrooms,
  created_at
FROM units
ORDER BY created_at DESC;
