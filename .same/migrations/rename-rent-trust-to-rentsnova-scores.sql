-- Migration: Remove unused rent_trust_scores table
-- Run this in the Supabase SQL Editor
--
-- REASON: The RentsNova Score is calculated dynamically from the payments table.
-- This table was never used and can be safely removed.
--
-- Date: 2026-02-07

DROP TABLE IF EXISTS rent_trust_scores CASCADE;

-- Verification: This should return 0 rows
-- SELECT * FROM information_schema.tables WHERE table_name = 'rent_trust_scores';
