const norm = value => String(value || '').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
export function marketTerms({brand,category,keywords=[],contextKeywords=[]}) {
 const brandKey=norm(brand);
 const terms=[category,...contextKeywords,...keywords].filter(v=>typeof v==='string'&&v.trim()&&(!brandKey||!norm(v).includes(brandKey)));
 return [...new Set(terms.map(v=>v.trim()))].slice(0,8);
}
export function contentPerformance(row,now=Date.parse(row.capturedAt||'')||Date.now()){
 const published=Date.parse(row.publishedAt||row.date||''),age=(now-published)/86400000;
 const views=row.viewCount??row.views,likes=row.likeCount??row.likes,comments=row.commentCount??row.comments;
 if(!Number.isFinite(age)||age<0||age>90||!Number.isFinite(views)||views<1000)return null;
 const engagement=Number.isFinite(likes)&&Number.isFinite(comments)?(likes+comments)/views*100:null;
 return {ageDays:Math.max(1,age),viewsPerDay:views/Math.max(1,age),engagementPercent:engagement,score:Math.log1p(views/Math.max(1,age))+(engagement==null?0:Math.min(engagement,10)/10)};
}
