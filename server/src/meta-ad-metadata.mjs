// Best-effort, read-only enrichment. Failure must never discard measured Insights rows.
const safeUrl=(value,media=false)=>{try{if(typeof value!=="string"||value.length>2048)return null;const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.port||[...url.searchParams.keys()].some(key=>/access.?token|secret|api.?key|authorization/i.test(key))||(media&&!/(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname)))return null;return url.href;}catch{return null;}};
const text=value=>typeof value==='string'&&value.length<=160&&!/[\u0000-\u001f\u007f]/.test(value)?value:null;
export async function enrichMetaAdMetadata(rows,{accessToken,fetchImpl=fetch,graphVersion='v24.0'}) {
  const ids=[...new Set(rows.map(row=>row.adId).filter(id=>/^\d{1,40}$/.test(id||'')))].slice(0,80),metadata=new Map();
  for(let index=0;index<ids.length;index+=20) {
    const url=new URL('https://graph.facebook.com/'+graphVersion+'/');
    url.searchParams.set('ids',ids.slice(index,index+20).join(','));
    url.searchParams.set('fields','id,effective_status,adset{start_time,end_time},creative{thumbnail_url,effective_object_story_id,object_story_spec}');
    try {
      const response=await fetchImpl(url,{headers:{authorization:'Bearer '+accessToken,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!response.ok)break;
      const data=await response.json();
      for(const id of ids.slice(index,index+20)) {
        const item=data?.[id];if(!item||item.error||String(item.id)!==id)continue;
        const story=item.creative?.effective_object_story_id,match=/^(\d+)_(\d+)$/.exec(story||'');
        const spec=item.creative?.object_story_spec;
        metadata.set(id,{status:text(item.effective_status),
          scheduledStart:text(item.adset?.start_time),
          scheduledEnd:text(item.adset?.end_time),
          thumbnailUrl:safeUrl(item.creative?.thumbnail_url,true),previewUrl:match?'https://www.facebook.com/'+match[1]+'/posts/'+match[2]:null,
          landingUrl:safeUrl(spec?.link_data?.link||spec?.video_data?.call_to_action?.value?.link),metadataStatus:'observed'});
      }
    }catch{break;}
  }
  return rows.map(row=>({...row,...(metadata.get(row.adId)||{metadataStatus:ids.includes(row.adId)?'unavailable':'not-requested'})}));
}
