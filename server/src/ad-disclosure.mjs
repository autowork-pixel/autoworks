const negative=/(?:유료\s*광고|광고|협찬|ppl)\s*(?:❌|✖️?|❎|🚫|x\b|아님|아닙니다|아니에요|없음|없어요|없습니다|없이)|(?:❌|✖️?|🚫|노|비|무)\s*(?:광고|협찬)/gi;
const positive=/(?:#\s*(?:유료)?광고(?![가-힣])|[\[(【<]\s*(?:유료\s*)?광고\s*[\])】>]|유료\s*광고|광고\s*포함|협찬|제품\s*(?:무상\s*)?제공|제작\s*지원|원고료|#ad\b|#sponsored\b|sponsored|paid\s*partnership|유료\s*프로모션|#ppl\b)/i;
export function isAdPost(post){if(post.sponsored)return true;const cleaned=String(post.caption||"").split(/\n/).filter(line=>!/(?:문의|contact|business|e-?mail|메일)/i.test(line)).join("\n").replace(negative,"");return positive.test(cleaned)}
