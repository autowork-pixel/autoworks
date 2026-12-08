// Every consumer uses the same identity so evidence cannot attach to a namesake ad.
export function adCreativeKey(row) {
  return JSON.stringify([row.platform,row.currency,row.attributionWindow,row.accountId,row.campaignId,row.adGroupId,row.adId,...(row.conversionEventType?[row.conversionEventType]:[])]);
}
export function adPeerScope(row) {
  return JSON.stringify([row.platform,row.currency,row.attributionWindow,row.accountId,row.campaignId,row.adGroupId,...(row.conversionEventType?[row.conversionEventType]:[])]);
}
export function adCampaignScope(row) {
  return JSON.stringify([row.platform,row.accountId,row.currency,row.attributionWindow,row.campaignId,...(row.conversionEventType?[row.conversionEventType]:[])]);
}
export function creativeScopeHash(row) {
  return [...(typeof row==='string'?row:adCampaignScope(row))].reduce((hash,char)=>Math.imul(hash^char.charCodeAt(0),16777619)>>>0,2166136261).toString(16);
}
