// A text match is a candidate, not evidence that the post is about this business.
const plain=value=>String(value||'').normalize('NFKC').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
const compact=value=>plain(value).replace(/\s/g,'');
export function mentionRelevance(row,profile={}){
  const text=plain([row.title,row.description].filter(Boolean).join(' ')),brand=plain(profile.brandName);
  if(!brand||!compact(text).includes(compact(brand)))return 'unrelated';
  const official=[profile.website,profile.snsInstagram,profile.snsYoutube,profile.snsThreads].filter(Boolean).flatMap(value=>{
    try{const url=new URL(value);return [url.hostname.replace(/^www\./,''),...url.pathname.split('/').filter(part=>part.length>3&&part!=='channel').map(part=>part.replace(/^@/,''))];}catch{return [];}
  });
  if(official.some(value=>text.includes(value.toLowerCase())))return 'confirmed';
  const terms=[profile.industry,...(profile.subKeywords||[])].filter(Boolean).flatMap(value=>plain(value).split(/[\s·/,]+/)).filter(value=>value.length>=2&&compact(value)!==compact(brand));
  if(terms.length){return terms.some(term=>text.includes(term))?'confirmed':'uncertain';}
  // A spaced occurrence of another word plus a Korean particle must not become a brand.
  return text.includes(brand)||text.includes(compact(brand))?'confirmed':'uncertain';
}
export function scopedBrandMentions(result,profile){
  if(!profile?.brandName)return result;
  const candidates=[...(result.rows||[]),...(result.uncertainRows||[])];
  const seen=new Set(),rows=[],uncertainRows=[];
  for(const row of candidates){if(seen.has(row.url))continue;seen.add(row.url);const relevance=mentionRelevance(row,profile);if(relevance==='confirmed')rows.push({...row,relevance});else if(relevance==='uncertain')uncertainRows.push({...row,relevance});}
  const counts=Object.fromEntries(Object.entries(result.sources||{}).map(([platform,status])=>[platform,status==='수집됨'?rows.filter(row=>row.platform===platform).length:null]));
  return {...result,rows,uncertainRows,counts,relevancePolicy:'brand-context-v1'};
}
