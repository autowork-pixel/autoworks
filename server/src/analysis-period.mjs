import {ApiError} from './domain.mjs';
export const ANALYSIS_PERIODS=[3,7,30];
export function analysisPeriod(value=7){if(!ANALYSIS_PERIODS.includes(value))throw new ApiError('INVALID_INPUT','분석 기간은 최근 3일·7일·30일 중 선택해주세요.');return value;}
export function analysisWindow(periodDays=7,now=new Date(),until){
 analysisPeriod(periodDays);
 const end=until?new Date(until+'T00:00:00Z'):new Date(new Date(now.getTime()+9*3600000).toISOString().slice(0,10)+'T00:00:00Z');
 if(!until)end.setUTCDate(end.getUTCDate()-1);
 if(!Number.isFinite(end.getTime())||(until&&end.toISOString().slice(0,10)!==until))throw new ApiError('INVALID_INPUT','집계 종료일을 확인해주세요.');
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-periodDays+1);
 const previousEnd=new Date(start);previousEnd.setUTCDate(previousEnd.getUTCDate()-1);
 const previousStart=new Date(previousEnd);previousStart.setUTCDate(previousStart.getUTCDate()-periodDays+1);
 const date=d=>d.toISOString().slice(0,10);
 return {periodDays,since:date(start),until:date(end),previousSince:date(previousStart),previousUntil:date(previousEnd),startAt:new Date(start.getTime()-9*3600000).toISOString(),endAt:new Date(end.getTime()+15*3600000-1).toISOString()};
}
export const inWindow=(value,window)=>{const time=Date.parse(value||'');return Number.isFinite(time)&&time>=Date.parse(window.startAt)&&time<=Date.parse(window.endAt);};
