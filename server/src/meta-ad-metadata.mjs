// Best-effort, read-only enrichment. Failure must never discard measured Insights rows.
const safeUrl=(value,media=false)=>{try{if(typeof value!=="string"||value.length>2048)return null;const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.port||[...url.searchParams.keys()].some(key=>/access.?token|secret|api.?key|authorization/i.test(key))||(media&&!/(^|\.)(fbcdn\.net|fbsbx\.com)$/.test(url.hostname)))return null;return url.href;}catch{return null;}};
const text=value=>typeof value==='string'&&value.length<=160&&!/[\u0000-\u001f\u007f]/.test(value)?value:null;
export async function enrichMetaAdMetadata(rows,{accessToken,fetchImpl=fetch,graphVersion='v24.0'}) {
  const ids=[...new Set(rows.map(row=>row.adId).filter(id=>/^\d{1,40}$/.test(id||'')))].slice(0,80),metadata=new Map();
  const deadline=Date.now()+45000;
  for(let index=0;index<ids.length&&Date.now()<deadline;index+=20) {
    const batch=ids.slice(index,index+20);
    // Retry a smaller read when optional metadata is rejected; retain successful batches.
    for(const fields of ['id,effective_status,adset{start_time,end_time},creative{thumbnail_url,image_url,effective_object_story_id,object_story_spec}','id,creative{thumbnail_url}']) {
      if(Date.now()>=deadline)break;
      const url=new URL('https://graph.facebook.com/'+graphVersion+'/');
      url.searchParams.set('ids',batch.join(','));url.searchParams.set('fields',fields);
      try {
        const response=await fetchImpl(url,{headers:{authorization:'Bearer '+accessToken,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(Math.min(12000,Math.max(1,deadline-Date.now())))});
        if(!response.ok)continue;
        const data=await response.json();
        for(const id of batch) {
          const item=data?.[id];if(!item||item.error||String(item.id)!==id)continue;
          const creative=item.creative||{},story=creative.effective_object_story_id,match=/^(\d+)_(\d+)$/.exec(story||'');
          const spec=creative.object_story_spec,previous=metadata.get(id)||{};
          metadata.set(id,{status:text(item.effective_status)||previous.status||null,
            scheduledStart:text(item.adset?.start_time)||previous.scheduledStart||null,
            scheduledEnd:text(item.adset?.end_time)||previous.scheduledEnd||null,
            thumbnailUrl:safeUrl(creative.thumbnail_url,true)||safeUrl(creative.image_url,true)||previous.thumbnailUrl||null,
            previewUrl:match?'https://www.facebook.com/'+match[1]+'/posts/'+match[2]:previous.previewUrl||null,
            landingUrl:safeUrl(spec?.link_data?.link||spec?.video_data?.call_to_action?.value?.link)||previous.landingUrl||null,metadataStatus:'observed'});
        }
        if(batch.every(id=>metadata.get(id)?.thumbnailUrl))break;
      }catch{/* optional metadata must not fail measured report */}
    }
  }
  // Some accounts reject multi-ID reads although an individual ad is readable.
  for(const id of ids.filter(id=>!metadata.get(id)?.thumbnailUrl).slice(0,12)){
    if(Date.now()>=deadline)break;
    const url=new URL('https://graph.facebook.com/'+graphVersion+'/'+id);
    url.searchParams.set('fields','id,creative{thumbnail_url,image_url}');
    try{
      const response=await fetchImpl(url,{headers:{authorization:'Bearer '+accessToken,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(Math.min(8000,Math.max(1,deadline-Date.now())))});
      if(!response.ok)continue;
      const item=await response.json();if(String(item?.id)!==id||item.error)continue;
      const thumbnailUrl=safeUrl(item.creative?.thumbnail_url,true)||safeUrl(item.creative?.image_url,true);
      if(thumbnailUrl)metadata.set(id,{...(metadata.get(id)||{}),thumbnailUrl,metadataStatus:'observed'});
    }catch{/* Keep measured rows even when the ad preview is restricted. */}
  }
  return rows.map(row=>({...row,...(metadata.get(row.adId)||{metadataStatus:ids.includes(row.adId)?'unavailable':'not-requested'})}));
}
