export function isBrandSetupComplete(profile) {
  if (!profile || typeof profile !== 'object') return false;
  if (typeof profile.brandName !== 'string' || !profile.brandName.trim()) return false;
  if (typeof profile.recipient !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.recipient.trim())) return false;
  try {
    const website = new URL(profile.website);
    return ['http:', 'https:'].includes(website.protocol) && !!website.hostname;
  } catch { return false; }
}

export function resolveReportTab(requested, profile) {
  if (!isBrandSetupComplete(profile)) return 'brand';
  return ['overview', 'brand', 'connections', 'assets', 'archive'].includes(requested) ? requested : 'overview';
}
