import { ApiError } from "./domain.mjs";

const key = value => String(value || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
export function explicitKeywordScope(profile) {
  if (profile?.keywordPolicy !== "explicit") return null;
  if (!Array.isArray(profile.subKeywords) || profile.subKeywords.length > 14 || !profile.subKeywords.every(v => typeof v === "string" && v.trim() && v.length <= 80 && !/[\u0000-\u001f\u007f]/.test(v))) throw new ApiError("INVALID_INPUT", "저장된 서브 키워드를 확인해주세요.");
  return new Set([profile.brandName, ...(profile.competitors || []).map(row => row.name), ...profile.subKeywords].filter(Boolean).map(key));
}
export function assertBrandKeywordScope(input, profile) {
  const allowed = explicitKeywordScope(profile);
  if (!allowed) return;
  if (key(input.brand) !== key(profile.brandName) || input.keywords.some(word => !allowed.has(key(word)))) throw new ApiError("INVALID_INPUT", "브랜드 설정에 저장한 브랜드·경쟁사·서브 키워드만 분석할 수 있습니다.");
}
export function inKeywordScope(value, scope) { return !scope || scope.has(key(value)); }
export function parseReportProfile(snapshot) {
  if (!snapshot?.exists) return null;
  try { return JSON.parse(snapshot.data().payload); }
  catch { throw new ApiError("INVALID_INPUT", "브랜드 설정을 다시 저장해주세요."); }
}
