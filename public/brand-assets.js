export function brandAssetOptions(assets=[],brandName=''){
  return assets.filter(asset=>asset.path&&asset.name&&(!asset.brandName||asset.brandName===brandName));
}
export function assetFacts(asset){
  return [asset?.product?'제품명: '+asset.product:'',asset?.note?'브랜드 사용 가이드: '+asset.note:''].filter(Boolean).join('\n');
}
export function creativeAssetMode({hasPerformance=false,asset=null}={}){
  return hasPerformance?'improve':asset?'asset':'new';
}
export async function sampleImage(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('10MB 이하의 JPG·PNG·WebP 이미지를 선택해주세요.');
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas'),scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    return {name:file.name.slice(0,180),sha256:[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join(''),image:canvas.toDataURL('image/jpeg',.5)};
  }finally{bitmap.close();}
}
