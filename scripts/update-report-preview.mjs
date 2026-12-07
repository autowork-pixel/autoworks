import {readFileSync,writeFileSync} from 'node:fs';
import {renderPublicReportPreview} from './report-preview-template.mjs';
for(const file of ['public/index.html','public/reports-next.html']){
  const original=readFileSync(file,'utf8');
  const pattern=original.includes('<!-- report-preview:start -->')?/<!-- report-preview:start -->[\s\S]*?<!-- report-preview:end -->/:/<details class="land-full-sample" open>[\s\S]*?<\/article><\/div><\/details>/;
  if(!pattern.test(original))throw new Error(`Missing report preview in ${file}`);
  writeFileSync(file,original.replace(pattern,renderPublicReportPreview()));
}
