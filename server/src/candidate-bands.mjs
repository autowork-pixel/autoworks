import {candidateIdentity} from './recommendation-history.mjs';
export const CANDIDATE_MIN_FOLLOWERS=10000;
export const CANDIDATE_MAX_FOLLOWERS=1000000;
export const CANDIDATE_BANDS=[{id:'large',label:'10만 이상',min:100000,max:1000000,target:5},{id:'mid',label:'1만 이상~10만 미만',min:10000,max:99999,target:5}];
export function candidateBand(row){const n=row.subscriberCount??row.followers;return Number.isFinite(n)?CANDIDATE_BANDS.find(b=>n>=b.min&&n<=b.max)||null:null;}
// Input order is the relevance/performance ranking; never fill a band's shortage from another band.
export function selectCandidateBands(ranked,platforms=[...new Set(ranked.map(r=>r.platform))]){
 const rows=[],groups=[],seen=new Set();
 for(const platform of platforms)for(const band of CANDIDATE_BANDS){const available=[];for(const row of ranked){if(row.platform!==platform||candidateBand(row)?.id!==band.id)continue;const identity=candidateIdentity(row);if(!identity||seen.has(identity.key)||seen.has(identity.urlKey))continue;seen.add(identity.key);seen.add(identity.urlKey);available.push({...row,followerBand:band.id,followerBandLabel:band.label});}const selected=available.slice(0,band.target);rows.push(...selected);groups.push({...band,platform,available:available.length,count:selected.length,shortfall:band.target-selected.length});}
 return {rows,groups};
}
