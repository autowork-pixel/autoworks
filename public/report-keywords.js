export function parseSubKeywords(value) {
  const items = Array.isArray(value) ? value : String(value || "").split(/[,\n]/);
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const text = String(item).trim();
    if (!text) continue;
    if (text.length > 80 || /[\u0000-\u001f\u007f]/.test(text)) throw new Error("검색어는 80자 이내로 입력해주세요.");
    const key = text.normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase("ko-KR");
    if (!seen.has(key)) { seen.add(key); result.push(text); }
  }
  if (result.length > 14) throw new Error("서브 키워드는 최대 14개까지 등록할 수 있어요.");
  return result;
}

export function brandSearchScope(profile) {
  if (!profile?.brandName) return [];
  return [...new Set([profile.brandName, ...(profile.competitors || []).map(row => row.name), ...parseSubKeywords(profile.subKeywords || [])].filter(Boolean))];
}

export function matchesProfileBrand(brand, profile) {
  const key = value => String(value || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
  return Boolean(profile?.brandName && key(brand) === key(profile.brandName));
}
