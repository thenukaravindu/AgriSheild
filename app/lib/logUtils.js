export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Real seeded Farmer John profile ID in Supabase (used as safe FK fallback for unseeded demo accounts)
export const FALLBACK_DB_USER_ID = 'f191015a-23d0-4e06-b590-1f470e30bb6a';

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function normalizeRole(role) {
  return role === 'vet' ? 'veterinarian' : role;
}

export function isVetRole(role) {
  return role === 'veterinarian' || role === 'vet';
}

/**
 * Parse a YYYY-MM-DD date string at local midnight to avoid UTC offset drift.
 */
export function parseLocalDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

export function getLocalToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function getMaxWithdrawalDays(log) {
  return Math.max(
    log?.antibiotics_master?.withdrawal_days_meat || 0,
    log?.antibiotics_master?.withdrawal_days_milk || 0,
    log?.antibiotics_master?.withdrawal_days_eggs || 0
  );
}

export function getSafeDate(endDateStr, withdrawalDays) {
  const endDate = parseLocalDate(endDateStr);
  if (!endDate) return null;
  const safeDate = new Date(endDate);
  safeDate.setDate(endDate.getDate() + (withdrawalDays || 0));
  return safeDate;
}

export function isLogInWithdrawal(log, referenceDate = getLocalToday()) {
  const safeDate = getSafeDate(log?.treatment_end_date, getMaxWithdrawalDays(log));
  if (!safeDate) return false;
  return referenceDate < safeDate;
}

/**
 * Extract clean dosage, tagId, and owner from either dedicated columns or legacy packed dosage strings.
 */
export function parseLogMetadata(logOrDosage) {
  const isLogObj = typeof logOrDosage === 'object' && logOrDosage !== null;
  const rawDosage = isLogObj ? (logOrDosage.dosage || '') : (logOrDosage || '');
  let tagId = isLogObj ? (logOrDosage.tag_id || null) : null;
  let owner = isLogObj ? (logOrDosage.recorded_by || logOrDosage.owner || null) : null;

  if (!owner) {
    const ownerMatch = rawDosage.match(/\[Owner:\s*([^\]]+)\]/);
    if (ownerMatch) owner = ownerMatch[1].trim();
  }

  if (!tagId) {
    const tagMatch = rawDosage.match(/\[Tag:\s*([^\]]+)\]/);
    if (tagMatch) tagId = tagMatch[1].trim();
  }

  const cleanDosage = rawDosage
    .replace(/\[Owner:\s*[^\]]+\]/g, '')
    .replace(/\[Tag:\s*[^\]]+\]/g, '')
    .trim();

  return {
    dosage: cleanDosage,
    tagId,
    owner: owner || 'Farmer John',
  };
}

export function generateCertificateId() {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `AGRI-CERT-${randomDigits}`;
}
