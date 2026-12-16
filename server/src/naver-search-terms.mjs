import {naverAdHeaders} from './naver-ad-report.mjs';
import {ApiError} from './domain.mjs';
const bad=()=>new ApiError('PROVIDER_INVALID_RESPONSE','네이버 검색어 보고서 형식을 확인할 수 없습니다.',502);
// Official StatReport schemas: EXPKEYWORD (12), SHOPPINGKEYWORD_DETAIL (16),
// SHOPPINGKEYWORD_CONVERSION_DETAIL (15). Reports created after 2026-03-30 include VAT.
export function parseTsv(text){
 if(typeof text!=='string'||text.length>5_000_000)throw bad();
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted)quoted=false;else if(!cell&&/"(?:\t|\r?$)/.test(text.slice(i+1,text.indexOf('\n',i)<0?undefined:text.indexOf('\n',i))))quoted=true;else cell+=c;}
 else if(!quoted&&(c==='\t'||c==='\n')){row.push(cell.replace(/\r$/,''));cell='';if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[];if(rows.length>100000)throw bad();}}else cell+=c;}
 if(quoted)throw bad();row.push(cell.replace(/\r$/,''));if(row.some(Boolean))rows.push(row);if(rows[0])rows[0][0]=rows[0][0].replace(/^\uFEFF/,'');return rows;
}
const num=v=>{if(!/^\d+(?:\.\d+)?$/.test(v||''))throw bad();const n=Number(v);if(!Number.isFinite(n)||n>1e15)throw bad();return n;};
const day=v=>/^\d{8}$/.test(v)?v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6):String(v).slice(0,10);
export function mapTermReport(text,{type,date,customerId,campaigns}){
 const shopping=type!=='EXPKEYWORD',conversion=type==='SHOPPINGKEYWORD_CONVERSION_DETAIL',size=conversion?15:shopping?16:12;
 return parseTsv(text).map(c=>{if(c.length!==size||c[1]!==String(customerId)||day(c[0])!==date||!c[4]||c[4].length>500||!c[2]||!c[3])throw bad();const campaign=campaigns.find(r=>r.nccCampaignId===c[2])||{name:c[2]+' (현재 목록에 없는 캠페인)',campaignTp:shopping?'SHOPPING':'WEB_SITE'};
 const base={platform:'naver-searchad',accountId:String(customerId),currency:'KRW',campaignId:c[2],campaign:campaign.name,adType:campaign.campaignTp,adGroupId:c[3],keyword:c[4],date,device:c[shopping?10:6],placement:c[shopping?9:5],granularity:'search-term',attributionWindow:'네이버 전체 전환 · 구매 전용 아님',conversionEventType:'전체 전환 · 구매 전용 아님'};
 return conversion?{...base,conversion:true,conversions:num(c[13]),revenue:num(c[14])}:{...base,impressions:num(c[shopping?11:8]),clicks:num(c[shopping?12:9]),cost:num(c[shopping?13:10]),conversions:null,revenue:null};});
}
export async function fetchNaverSearchTerms({input,credentials,campaigns,fetchImpl=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),budgetMs=40000}){
 const deadline=Date.now()+budgetMs,coverage=[],all=[],tasks=[];
 for(let d=Date.parse(input.since);d<=Date.parse(input.until);d+=86400000){const date=new Date(d).toISOString().slice(0,10);if(campaigns.some(c=>c.campaignTp==='WEB_SITE'))tasks.push({date,type:'EXPKEYWORD'});if(campaigns.some(c=>c.campaignTp==='SHOPPING'))for(const type of ['SHOPPINGKEYWORD_DETAIL','SHOPPINGKEYWORD_CONVERSION_DETAIL'])tasks.push({date,type});}
 if(tasks.length>93)throw bad();
 async function request(path,method='GET',body){if(Date.now()>=deadline)throw new Error('TIMEOUT');const response=await fetchImpl('https://api.searchad.naver.com'+path,{method,headers:naverAdHeaders(credentials,path.split('?')[0],Date.now(),method),...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(8000,deadline-Date.now())))});if(!response.ok)throw new Error('HTTP_'+response.status);return response.json();}
 async function download(job){const url=new URL(job.downloadUrl);if(url.protocol!=='https:'||url.hostname!=='api.searchad.naver.com'||url.pathname!=='/report-download'||url.username||url.password||url.port)throw bad();
 const response=await fetchImpl(url,{headers:naverAdHeaders(credentials,url.pathname),redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(8000,deadline-Date.now())))});if(!response.ok)throw new Error('HTTP_'+response.status);let value='',bytes=0;const decoder=new TextDecoder();for await(const part of response.body){bytes+=part.length;if(bytes>5_000_000)throw bad();value+=decoder.decode(part,{stream:true});}return value+decoder.decode();}
 let next=0;await Promise.all(Array.from({length:3},async()=>{while(next<tasks.length){const task=tasks[next++];try{
 let job=await request('/stat-reports','POST',{reportTp:task.type,statDt:task.date.replaceAll('-','')});
 for(let poll=0;!['BUILT','NONE','ERROR'].includes(job.status)&&poll<16;poll++){if(!/^\d+$/.test(String(job.reportJobId)))throw bad();await sleep(800);job=await request('/stat-reports/'+job.reportJobId);}
 if(job.status==='NONE'){coverage.push({...task,status:'empty'});continue;}if(job.status!=='BUILT')throw new Error('NOT_READY');
 all.push(...mapTermReport(await download(job),{...task,customerId:credentials.customerId,campaigns}));coverage.push({...task,status:'complete'});
 }catch(error){coverage.push({...task,status:'failed',code:/^(HTTP_\d{3}|TIMEOUT|NOT_READY)$/.test(error.message)?error.message:'INVALID_RESPONSE'});}}}));
 const key=r=>JSON.stringify([r.date,r.campaignId,r.adGroupId,r.keyword,r.device,r.placement]),converted=new Map();
 for(const r of all.filter(r=>r.conversion)){const old=converted.get(key(r))||{conversions:0,revenue:0};old.conversions+=r.conversions;old.revenue+=r.revenue;converted.set(key(r),old);}
 const groups=new Map();for(const r of all.filter(r=>!r.conversion)){const k=key(r),old=groups.get(k);if(old){for(const m of ['cost','clicks','impressions'])old[m]+=r[m];}else groups.set(k,{...r});}
 for(const r of all.filter(r=>r.conversion))if(!groups.has(key(r))){const {conversion,...base}=r;groups.set(key(r),{...base,cost:0,clicks:0,impressions:0});}
 for(const [k,r]of groups){if(r.adType==='SHOPPING'&&coverage.some(c=>c.date===r.date&&c.type==='SHOPPINGKEYWORD_CONVERSION_DETAIL'&&['complete','empty'].includes(c.status))){Object.assign(r,converted.get(k)||{conversions:0,revenue:0});}}
 if(groups.size>10000)throw bad();return {rows:[...groups.values()],coverage};
}
