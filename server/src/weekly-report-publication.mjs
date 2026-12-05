import { ApiError } from './domain.mjs';

export function normalizeWeeklyPublication(input, week) {
  const date = new Date(week + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==week || date.getUTCDay()!==1) throw new ApiError('INVALID_INPUT','보고서 주차는 월요일 날짜여야 합니다.');
  const title=typeof input?.title==='string'?input.title.trim():'';
  const html=typeof input?.html==='string'?input.html:'';
  const summary=typeof input?.summary==='string'?input.summary.trim():'';
  if (!title || title.length>120 || summary.length>1500 || !['draft','published'].includes(input?.status) || !Number.isInteger(input?.revision) || input.revision<0 || !html.trim() || Buffer.byteLength(html,'utf8')>600000) throw new ApiError('INVALID_INPUT','제목·HTML(600KB 이내)·상태·수정 버전을 확인해주세요.');
  const sourceReportIds=input.sourceReportIds??[];
  if(!Array.isArray(sourceReportIds)||sourceReportIds.length>12||!sourceReportIds.every(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id)))throw new ApiError('INVALID_INPUT','연결할 분석 결과는 최대 12개입니다.');
  return {week,title,summary,html,status:input.status,revision:input.revision,sourceReportIds:[...new Set(sourceReportIds)]};
}

export function createWeeklyPublicationRepository({database,serverTimestamp}) {
  return { async save({workspaceId,actorUid,input,requestId}) {
    const root=database.doc(`workspaces/${workspaceId}`);
    const report=root.collection('weeklyReports').doc(input.week);
    const content=root.collection('weeklyReportContents').doc(input.week);
    return database.runTransaction(async tx=>{
      const [workspace,previous,profile]=await Promise.all([tx.get(root),tx.get(report),tx.get(root.collection('reportProfiles').doc('current'))]);
      if(!workspace.exists)throw new ApiError('NOT_FOUND','고객 작업공간이 없습니다.',404);
      const before=previous.exists?previous.data():{};
      if((before.revision||0)!==input.revision)throw new ApiError('CONFLICT','다른 화면에서 수정됐습니다. 다시 불러온 뒤 저장해주세요.',409);
      const sourceReportIds=input.sourceReportIds||[];
      const sources=await Promise.all(sourceReportIds.map(id=>tx.get(root.collection('reports').doc(id))));
      if(sources.some(source=>!source.exists))throw new ApiError('INVALID_INPUT','연결한 분석 결과가 고객 작업공간에 없습니다.');
      const timestamp=serverTimestamp(),revision=input.revision+1;
      tx.set(report,{week:input.week,title:input.title,summary:input.summary,status:input.status,sourceReportIds,revision,updatedAt:timestamp,updatedBy:actorUid,createdAt:before.createdAt||timestamp,publishedAt:input.status==='published'?(before.publishedAt||timestamp):null,deliveryStatus:'not_sent'});
      tx.set(content,{html:input.html,profileSnapshot:profile.exists?profile.data().payload:null,revision,updatedAt:timestamp});
      tx.set(root.collection('auditLogs').doc(),{action:'weekly-report.'+input.status,actorUid,actorRole:'admin',targetType:'weekly-report',targetId:input.week,requestId,beforeSummary:{status:before.status||null,revision:before.revision||0},afterSummary:{status:input.status,revision},createdAt:timestamp});
      return {week:input.week,status:input.status,revision};
    });
  }};
}
