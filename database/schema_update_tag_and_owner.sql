-- =====================================================================
-- AgriShield Database Schema Update: Dedicated Columns for antibiotic_logs
-- =====================================================================
-- This script adds dedicated columns for 'tag_id', 'farmer_id', and 'recorded_by'
-- to the 'antibiotic_logs' table, backfills data from legacy packed dosage strings,
-- cleans up the dosage column, and creates performance indexes.
--
-- How to run:
-- 1. Open your Supabase Dashboard (https://supabase.com/dashboard)
-- 2. Select your project (dgmtshkortesrokffaah)
-- 3. Click on the "SQL Editor" in the left navigation
-- 4. Paste this entire script and click "Run" (or Ctrl + Enter)
-- =====================================================================

-- Step 1: Add new dedicated columns to 'antibiotic_logs'
ALTER TABLE antibiotic_logs
ADD COLUMN IF NOT EXISTS tag_id TEXT,
ADD COLUMN IF NOT EXISTS farmer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS recorded_by TEXT;

-- Step 2: Backfill existing records: Extract tag_id and recorded_by from legacy dosage strings
UPDATE antibiotic_logs
SET 
  tag_id = COALESCE(tag_id, substring(dosage from '\[Tag:\s*([^\]]+)\]')),
  recorded_by = COALESCE(recorded_by, substring(dosage from '\[Owner:\s*([^\]]+)\]'))
WHERE dosage LIKE '%[Tag:%' OR dosage LIKE '%[Owner:%';

-- Step 3: Backfill farmer_id using user_id for existing records where farmer_id is NULL
UPDATE antibiotic_logs
SET farmer_id = user_id
WHERE farmer_id IS NULL;

-- Step 4: Clean up legacy dosage column (strip out [Tag: ...] and [Owner: ...] text)
UPDATE antibiotic_logs
SET dosage = TRIM(
  regexp_replace(
    regexp_replace(dosage, '\[Owner:\s*[^\]]+\]', '', 'g'),
    '\[Tag:\s*[^\]]+\]', '', 'g'
  )
)
WHERE dosage LIKE '%[Tag:%' OR dosage LIKE '%[Owner:%';

-- Step 5: Add performance indexes for rapid querying and filtering
CREATE INDEX IF NOT EXISTS idx_antibiotic_logs_farmer_id ON antibiotic_logs(farmer_id);
CREATE INDEX IF NOT EXISTS idx_antibiotic_logs_tag_id ON antibiotic_logs(tag_id);

-- Verify the update
SELECT id, user_id, farmer_id, animal_type, tag_id, dosage, recorded_by, treatment_start_date, treatment_end_date 
FROM antibiotic_logs 
ORDER BY id DESC 
LIMIT 10;
