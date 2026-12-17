// Recommendations are grounded in public text, never inferred video viewing or sales.
export function creativeTextInsight(row={}) {
 const text=[row.title,row.body].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
 if(!text)return null;
 const evidence=text.slice(0,220);
 if(/사용법|방법|루틴|how to|tutorial/i.test(text))return {evidence,pattern:'사용 방법을 설명하는 문구가 있어요.',action:'우리 제품도 사용 전 준비 → 사용하는 순서 → 사용 후 모습으로 구성해보세요. 각 단계에 짧은 설명을 붙이세요.'};
 if(/비교|전후|before|after/i.test(text))return {evidence,pattern:'변화나 비교를 강조하는 문구가 있어요.',action:'같은 조명·각도에서 사용 전후를 보여주는 구성으로 시험해보세요. 실제 확인한 차이만 설명하세요.'};
 if(/할인|특가|증정|무료|%|sale/i.test(text))return {evidence,pattern:'가격이나 구매 혜택을 강조하는 문구가 있어요.',action:'사용 장면 뒤에 혜택·적용 조건·종료일을 한 화면에 정리해보세요. 혜택 문구만 바꾼 소재와 비교하세요.'};
 if(/[?？]|왜|어떻게|고민/.test(text))return {evidence,pattern:'고객의 질문이나 고민으로 관심을 끄는 문구가 있어요.',action:'고객이 자주 묻는 질문 하나로 시작하고, 실제 사용 장면으로 답한 뒤 제품 정보를 보여주세요.'};
 return {evidence,pattern:'제품이나 사용 상황을 소개하는 문구예요.',action:'이 문구가 설명하는 사용 상황을 우리 제품의 실제 장면으로 보여주세요. 제품 설명부터 시작하는 소재와 반응을 비교해보세요.'};
}
