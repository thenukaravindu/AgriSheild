-- =====================================================================
-- AgriShield Schema: Veterinary Advisory & Direct Farmer Messaging
-- =====================================================================
-- Allows Veterinarians to send direct clinical advisories, withdrawal
-- warnings, and prescriptions to supervised farmers.
-- =====================================================================

CREATE TABLE IF NOT EXISTS veterinary_messages (
  id BIGSERIAL PRIMARY KEY,
  veterinarian_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  veterinarian_name TEXT NOT NULL,
  farmer_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  farmer_name TEXT NOT NULL,
  message_type TEXT DEFAULT 'general', -- 'warning', 'prescription', 'clearance', 'general'
  tag_id TEXT,                         -- Optional: Specific animal tag e.g. 'Cow #23'
  subject TEXT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  is_read BOOLEAN DEFAULT FALSE
);

-- Index for fast queries by farmer or vet
CREATE INDEX IF NOT EXISTS idx_vet_messages_farmer_id ON veterinary_messages(farmer_id);
CREATE INDEX IF NOT EXISTS idx_vet_messages_vet_id ON veterinary_messages(veterinarian_id);
