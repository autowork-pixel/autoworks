const asset = name => new URL(`./connection-guide-${name}.png`, import.meta.url).href;
const metaDocs = 'https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/';
const naverDocs = 'https://ads.naver.com/help/faq/1670';
export const connectionGuides = {
  'google-ads': {
    title:'Google Ads 연결',intro:'Google Cloud의 API 접근 승인과 OAuth 인증정보를 연결합니다. 신규 연결에는 Developer Token이 필요하지 않습니다. 현재 입력 방식은 OAuth Client ID·Secret·Refresh Token을 사용하는 수동 연결입니다.',
    steps:[
      {title:'광고 고객 ID 확인',path:'Google Ads → 분석할 광고 계정 선택 → 고객 ID 확인',items:['광고를 집행하는 계정의 10자리 고객 ID를 확인합니다. 하이픈이 있어도 입력할 수 있습니다.','로그인 이메일, Google Cloud 프로젝트 ID, 캠페인 ID를 넣지 마세요.','관리자 계정(MCC)을 통해 접근할 때만 관리자 고객 ID도 따로 확인합니다. 광고 계정에 직접 접근한다면 관리자 고객 ID는 비워 둡니다.'],note:'API 연결과 광고 계정 운영 상태는 별개입니다. 취소·운영중지 표시가 보이면 계정 상태와 조회 기간을 확인하세요. 안내를 따라가기 위해 광고를 재활성화할 필요는 없습니다.',link:'https://ads.google.com/'},
      {title:'Cloud API 사용 설정',path:'Google Cloud → 프로젝트 선택 → API 및 서비스 → 라이브러리 → Google Ads API',image:'google-cloud-menu',caption:'실제 화면 · API 및 서비스의 라이브러리와 사용자 인증 정보 메뉴',extraImage:'google-api-enable',extraCaption:'실제 화면 · Google Ads API 상세 페이지의 사용 버튼. 캡처에서는 활성화하지 않았습니다.',items:['본인이 관리하는 Cloud 프로젝트를 선택합니다. OAuth 인증정보도 이 프로젝트에서 준비해야 합니다.','라이브러리에서 Google Ads API를 검색하고 Google Ads 로고가 있는 항목을 엽니다. Search Ads 360 API와는 다른 API입니다.','사용 버튼이 있으면 약관과 내용을 확인한 뒤 본인이 사용 설정을 진행합니다. 이미 활성화되어 있으면 중복으로 설정하지 않습니다.'],link:'https://console.cloud.google.com/apis/library/googleads.googleapis.com'},
      {title:'실제 계정 접근 승인',path:'Google Cloud → Google Ads API Overview → API access level',image:'google-access-entry',caption:'실제 화면 · API 사용 설정 전의 Google Ads API Overview. 사용 설정 후 접근 등급을 확인합니다.',items:['공식 Google Ads API Overview 페이지에서 선택한 프로젝트의 API 접근 등급을 확인합니다.','Test 등급은 테스트 계정용입니다. 실제 광고 계정을 조회하려면 Explorer 등 실제 계정 접근을 허용하는 등급이 필요합니다.','등급 업그레이드 항목에서 필요한 신청을 진행하고 승인 상태를 확인합니다. 승인 여부는 Google이 결정합니다.'],note:'Google은 2026년 9월 9일 Developer Token 방식을 종료했습니다. 신규 연결을 위해 MCC의 API 센터에서 Developer Token 발급을 신청하지 마세요. 기존 프로젝트도 현재 접근 등급을 확인해야 합니다.',link:'https://console.cloud.google.com/google/ads-apis/overview'},
      {title:'OAuth 동의 설정',path:'API 및 서비스 → OAuth 동의 화면 / Google Auth Platform',image:'google-oauth-menu',caption:'실제 화면 · Google 인증 플랫폼의 브랜딩·대상·클라이언트·데이터 액세스 메뉴',items:['같은 프로젝트에서 앱 이름·지원 이메일과 앱 대상 사용자 설정을 확인합니다.','데이터 액세스에 https://www.googleapis.com/auth/adwords 범위를 설정합니다. Google Ads가 제공하는 OAuth 범위이며 오토웍스의 현재 조회 기능은 광고 성과를 읽는 데만 사용합니다.','테스트 모드라면 승인할 계정을 테스트 사용자로 등록합니다. 장기 운영 전에는 게시 상태·필요한 앱 검증과 토큰 유효 조건을 확인합니다.'],note:'Google Ads API용 API 키나 서비스 계정 JSON 파일은 이 OAuth 입력란에 넣지 마세요. Cloud API 접근 승인과 OAuth 앱 동의는 각각 필요합니다.',link:'https://console.cloud.google.com/auth/overview'},
      {title:'OAuth 클라이언트 준비',path:'Google Auth Platform → 클라이언트 → OAuth 클라이언트 만들기',image:'google-client-entry',caption:'실제 화면 · Google 인증 플랫폼의 클라이언트 만들기 버튼. 기존 인증정보 값은 제외했습니다.',extraImage:'google-web-client',extraCaption:'실제 화면 · 웹 애플리케이션 유형과 승인된 리디렉션 URI 위치. 클라이언트를 실제로 생성하지 않았습니다.',items:['웹 애플리케이션 유형의 OAuth 클라이언트를 준비합니다. 이미 올바른 클라이언트가 있으면 재사용할 수 있습니다.','다음 단계에서 Google OAuth Playground를 사용할 경우 승인된 리디렉션 URI에 https://developers.google.com/oauthplayground 를 등록합니다.','생성된 Client ID와 Client Secret을 오토웍스의 같은 이름 입력란에 넣습니다. 비밀번호나 일반 API 키를 넣지 마세요.'],note:'인증정보 생성과 리디렉션 URI 등록은 계정 소유자가 직접 진행하세요. Client Secret은 캡처하거나 채팅·문의에 보내지 마세요.',link:'https://console.cloud.google.com/auth/clients'},
      {title:'Refresh Token 발급',path:'Google OAuth Playground → 자체 OAuth 인증정보 → 승인 → 토큰 교환',items:['Google 공식 OAuth Playground 설정에서 Use your own OAuth credentials를 켜고 앞서 준비한 Client ID와 Client Secret을 사용합니다.','https://www.googleapis.com/auth/adwords 범위를 입력하고 분석할 Google Ads 계정에 접근 가능한 사용자로 승인합니다. Google의 본인 인증·패스키 요청은 직접 완료합니다.','인증 코드를 토큰으로 교환한 뒤 Refresh token 값을 복사합니다. 잠시만 유효한 Access token과 혼동하지 마세요.'],note:'자동 Google 로그인·승인 기능이 완성된 상태는 아닙니다. 토큰 발급은 직접 진행해야 합니다. 테스트 모드·권한 철회·계정 보안 상태에 따라 재승인이 필요할 수 있습니다. 토큰 값을 캡처하거나 공유하지 마세요.',link:'https://developers.google.com/oauthplayground/'},
      {title:'저장하고 조회 확인',path:'오토웍스 → 분석 연결 → Google Ads',mapping:[['Cloud OAuth 클라이언트 ID','OAuth Client ID'],['같은 클라이언트의 비밀정보','OAuth Client Secret'],['해당 클라이언트로 발급한 갱신 토큰','Refresh Token'],['분석할 10자리 광고 고객 ID','광고 고객 ID'],['MCC 경유 시에만 관리자 고객 ID · 직접 접근은 빈칸','관리자 고객 ID · MCC 사용 시']],items:['각 값을 입력하고 연결 정보 저장을 누릅니다. Developer Token 입력은 필요하지 않습니다.','저장 후 입력칸이 비워지는 것은 정상입니다. 등록됨은 암호화 저장 완료 표시이며 실제 API 권한 검증은 광고 성과 조회하기에서 이루어집니다.','조회에 실패하면 Cloud 프로젝트의 실제 계정 접근 승인, OAuth 사용자 권한, Client ID·Secret·Refresh Token의 짝, 고객 ID와 MCC 여부를 확인하세요.'],link:'https://developers.google.com/google-ads/api/docs/oauth/single-user-authentication'}
    ]
  },
  'meta-ads': {
    title: 'Meta 광고 연결', intro: '내 광고 계정의 성과를 읽기 위한 수동 연결 안내입니다. 이미 앱과 시스템 사용자가 있다면 해당 단계부터 확인하세요.',
    steps: [
      {title:'내 앱에서 시작',path:'Meta for Developers → 내 앱 → 앱 만들기',image:'meta-apps',caption:'실제 화면 · 오른쪽의 앱 만들기 버튼',items:['Meta for Developers에 광고를 관리하는 계정으로 로그인한 뒤 내 앱을 엽니다.','기존에 Marketing API를 사용하는 앱이 있으면 새로 만들지 않고 해당 앱을 사용해도 됩니다.'],link:'https://developers.facebook.com/apps/'},
      {title:'광고용 앱 준비',path:'앱 상세 정보 → 이용 사례 → 비즈니스 → 요구 사항 → 개요',image:'meta-create',caption:'실제 화면 · 앱 생성 단계와 앱 이름 입력란',extraImage:'meta-use-case',extraCaption:'실제 화면 · 마케팅 API로 광고 만들기 및 관리 항목 선택',items:['앱 이름은 브랜드명 광고 분석처럼 알아보기 쉽게 정하고, 연락 가능한 이메일을 입력합니다.','이용 사례에서 마케팅 API로 광고 만들기 및 관리를 선택합니다. Meta 광고 관리자로 앱 광고 만들기 및 관리하기는 Marketing API 접근이 포함되지 않는 별도 항목입니다.','광고 계정을 소유한 비즈니스 포트폴리오를 선택합니다. 이름이 비슷한 다른 포트폴리오와 혼동하지 마세요. 요구 사항과 개요를 확인한 뒤 앱을 만듭니다.'],note:'앱 ID는 앱 연결에 사용하는 값입니다. 오토웍스의 광고 계정 ID 칸에 넣지 마세요.',link:'https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started'},
      {title:'비즈니스에 앱 연결',path:'Meta Business Suite → 설정 → 계정 → 앱',image:'meta-business-apps',caption:'실제 화면 · 계정의 앱 메뉴. 캡처는 앱을 연결하기 전 상태입니다.',extraImage:'meta-link-app',extraCaption:'실제 화면 · 앱이 목록에 없을 때 추가 → 앱 ID 연결 선택',items:['광고 계정을 소유한 비즈니스 포트폴리오를 선택합니다.','계정 → 앱 목록에 방금 만든 앱이 있으면 다음 단계로 이동합니다. 생성 과정에서 이미 연결됐다면 중복으로 추가하지 마세요.','앱이 없다면 추가 → 앱 ID 연결에서 본인이 관리하는 앱을 연결합니다. 앱과 시스템 사용자는 같은 비즈니스 포트폴리오에 속해야 합니다.'],link:'https://business.facebook.com/latest/settings/apps'},
      {title:'시스템 사용자 만들기',path:'설정 → 사용자 → 시스템 사용자 → 추가',image:'meta-system-active',caption:'실제 화면 · 앱 생성·연결 후 활성화된 시스템 사용자 추가 버튼',extraImage:'meta-system-create',extraCaption:'실제 화면 · 시스템 사용자 이름과 Employee 역할 설정',items:['사용자 → 시스템 사용자에서 추가를 누릅니다. 기존 분석용 시스템 사용자가 있다면 해당 사용자를 선택해도 됩니다.','정책 확인 화면이 나타나면 내용을 읽고 동의 여부를 본인이 결정합니다.','시스템 사용자 이름을 autoad처럼 구분하기 쉽게 입력하고 역할은 Employee로 둔 뒤 Create system user를 누릅니다.'],note:'추가가 비활성화돼 있다면 해당 포트폴리오의 앱 연결 상태와 본인의 비즈니스 관리 권한을 먼저 확인하세요.',link:'https://business.facebook.com/latest/settings/system_users'},
      {title:'앱·광고 계정 할당',path:'생성한 시스템 사용자 선택 → 할당된 자산 → 자산 할당',image:'meta-asset-types',caption:'실제 화면 일부 · 자산 유형에서 광고 계정과 앱을 각각 선택',items:['생성한 시스템 사용자를 선택하고 할당된 자산 → 자산 할당을 누릅니다.','왼쪽 광고 계정을 누르고 분석할 계정만 선택한 뒤 성과 보기 권한을 설정합니다.','왼쪽 앱에서 방금 만든 광고 분석 앱을 선택하고 시스템 사용자에게 앱 사용에 필요한 권한을 부여합니다. 앱과 광고 계정은 별개이므로 둘 다 확인합니다.','선택한 자산과 권한을 확인한 뒤 자산 할당을 눌러 저장합니다.'],note:'모두 선택이나 모든 자산의 전체 액세스를 일괄로 켜지 마세요. 현재 광고 성과 조회 연결에 페이지·Instagram·카탈로그·픽셀·데이터 세트를 함께 할당할 필요는 없습니다.',link:metaDocs},
      {title:'조회용 토큰 발급',path:'시스템 사용자 → 토큰 생성 → 앱 선택 → 만료 기간 → 권한 선택',items:['자산 할당을 마친 시스템 사용자에서 토큰 생성을 누르고 방금 만든 광고 분석 앱을 선택합니다.','화면에서 선택할 수 있는 만료 기간을 확인하고 광고 성과 조회에 필요한 ads_read 권한을 선택합니다. 현재 연결은 성과를 읽는 용도이므로 ads_management를 추가할 필요는 없습니다.','선택한 앱·만료 기간·권한을 확인한 뒤 토큰을 발급하고 오토웍스의 Access Token 칸에 입력합니다.'],note:'발급된 토큰은 캡처하거나 채팅·문의에 보내지 마세요. 권한 목록이 비어 있으면 Marketing API 이용 사례·접근 수준과 시스템 사용자의 앱 할당을 확인하세요. 만료·권한 철회 시 재연결이 필요합니다.',link:metaDocs},
      {title:'광고 계정 ID 확인',path:'설정 → 계정 → 광고 계정 → 조회할 계정 선택',image:'meta-ad-account',caption:'실제 화면 · 계정 아래 광고 계정 메뉴',items:['광고 계정 목록에서 분석할 계정을 선택합니다.','오른쪽 상세 정보의 ID를 복사해 오토웍스의 광고 계정 ID 칸에 입력합니다.','앱 ID·비즈니스 ID·픽셀 ID와 혼동하지 마세요. 토큰에 할당한 광고 계정과 같아야 합니다.'],link:'https://business.facebook.com/latest/settings/ad_accounts'},
      {title:'저장하고 조회 확인',path:'오토웍스 → 분석 연결 → Meta 광고',mapping:[['발급된 시스템 사용자 토큰','Access Token'],['분석할 광고 계정의 ID','광고 계정 ID']],items:['안내를 닫고 두 값을 입력한 뒤 연결 정보 저장을 누릅니다.','광고 성과 조회하기에서 실제 조회를 확인합니다. 등록됨 표시는 저장 완료이며 권한 검증 완료를 의미하지 않습니다.','조회가 거절되면 토큰 만료, ads_read 권한, 광고 계정 자산 할당, 입력한 계정 ID를 차례로 확인하세요.']}
    ]
  },
  'naver-searchad': {
    title:'네이버 검색광고 연결',intro:'광고 계정의 계정 책임자가 발급한 검색광고 키를 연결합니다. 네이버 개발자센터의 Client ID·Secret과는 다릅니다.',
    steps:[
      {title:'계정·권한 확인',path:'네이버애즈 → 검색광고 → 분석할 광고 계정 선택',items:['분석할 광고 계정으로 전환하고 계정 책임자 권한으로 접속합니다.','상단 광고 계정명 옆에 계정 책임자가 표시되는지 확인합니다. 다른 사람에게 권한을 받은 운영 계정에서는 API 설정이 제한될 수 있습니다.'],image:'naver-account-owner',caption:'실제 화면 일부 · 상단 광고 계정명 옆의 계정 책임자 표시',note:'계정 책임자 권한으로 다시 시도해 주세요라는 메시지가 나오면 해당 광고 계정의 계정 책임자에게 발급을 요청하세요.',link:'https://ads.naver.com/'},
      {title:'API 관리 열기',path:'검색광고 → 도구 → SA API 사용 관리',image:'naver-tools',caption:'실제 화면 · 도구를 펼친 뒤 아래쪽 SA API 사용 관리 선택',items:['왼쪽 메뉴에서 검색 광고가 선택되어 있는지 확인합니다.','도구를 펼치고 SA API 사용 관리를 누릅니다.'],link:naverDocs},
      {title:'처음이라면 서비스 신청',path:'SA API 사용 관리 → 네이버 검색광고 API 서비스 신청 → 약관 확인',image:'naver-service-apply',caption:'실제 화면 · API 미신청 계정에서 보이는 서비스 신청 버튼',extraImage:'naver-service-terms',extraCaption:'실제 화면 · 약관 확인과 서비스 신청 단계. 이 캡처에서는 동의하거나 신청하지 않았습니다.',items:['API 서비스를 이용하고 있지 않습니다가 나오면 네이버 검색광고 API 서비스 신청을 누릅니다.','약관 내용을 확인한 뒤 본인이 동의 여부를 결정하고 서비스 신청을 완료합니다.','이미 현재 API 서비스를 이용 중입니다가 보이면 이 단계는 건너뛰고 다음으로 이동합니다.'],link:naverDocs},
      {title:'라이선스·비밀키 확인',path:'SA API 사용 관리 → API 이용약관 → API 서비스 신청 → 검색광고 Key',image:'naver-customer-location',caption:'실제 화면 일부 · 키 표 위의 CUSTOMER_ID 문구. 오른쪽에 표시되는 숫자가 고객 ID입니다.',keyCapture:true,items:['처음 이용한다면 계정 책임자가 API 이용약관을 확인하고 서비스 사용을 신청합니다. 이미 현재 API 서비스를 이용 중입니다가 보이면 다시 신청하지 않습니다.','키 표 바로 위의 현재 접근 중인 광고계정 : CUSTOMER_ID = 뒤 숫자를 확인합니다. 이 값이 오토웍스에 넣을 고객 ID입니다. 주소창의 광고 계정 번호나 네이버 로그인 아이디와 혼동하지 마세요.','엑세스라이선스 행의 복사 버튼을 눌러 API 라이선스에 입력하고, 비밀키 행의 복사 버튼을 눌러 Secret Key에 입력합니다.'],note:'아래 캡처는 이미 발급된 키를 확인하는 화면입니다. 실제 고객 ID·키 값은 캡처에서 제외했습니다. 기존 키가 있다면 재발급을 누르지 말고 복사만 하세요. 재발급하면 기존 키로 연결된 서비스에 영향을 줄 수 있습니다.',link:naverDocs},
      {title:'세 값을 저장',path:'오토웍스 → 분석 연결 → 네이버 검색광고',mapping:[['액세스라이선스','API 라이선스'],['비밀키','Secret Key'],['광고 계정의 Customer ID','고객 ID']],items:['안내를 닫고 같은 광고 계정에서 확인한 세 값을 입력합니다.','연결 정보 저장 후 광고 성과 조회하기에서 실제 조회를 확인합니다.','인증 오류가 나면 라이선스·비밀키의 짝과 고객 ID, 해당 계정에 대한 접근 권한을 확인하세요.']}
    ]
  }
};

const el = (tag, text, cls) => { const n=document.createElement(tag); if(text)n.textContent=text; if(cls)n.className=cls; return n; };
export function createConnectionGuide({ root }) {
  let dialog;
  if(!document.querySelector('link[data-connection-guide]')){const css=el('link');css.rel='stylesheet';css.href=new URL('./ad-connection-guides.css?v=20261215-google-cloud',import.meta.url).href;css.dataset.connectionGuide='';document.head.append(css);}
  function reset() { if(dialog){dialog.close();dialog.remove();dialog=null;} }
  function open(providerId, trigger) {
    const guide=connectionGuides[providerId]; if(!guide)return;
    reset();
    const activeDialog=el('dialog',null,'connection-guide'); dialog=activeDialog; activeDialog.setAttribute('aria-labelledby','connectionGuideTitle');
    const heading=el('header',null,'cg-header'), title=el('h2',guide.title);title.id='connectionGuideTitle';
    const close=el('button','닫기 ×','cg-close');close.type='button';close.onclick=()=>activeDialog.close();
    heading.append(title,close);const intro=el('p',guide.intro,'cg-intro');
    const layout=el('div',null,'cg-layout'),nav=el('nav',null,'cg-steps');nav.setAttribute('aria-label','연결 단계');
    const panel=el('section',null,'cg-panel');panel.tabIndex=-1;
    const footer=el('footer',null,'cg-footer'),previous=el('button','← 이전'),counter=el('span'),next=el('button','다음 →','primary');
    previous.type=next.type='button'; footer.append(previous,counter,next);
    let index=0; const buttons=[];
    function show(stepIndex,focus=false){
      index=stepIndex;const step=guide.steps[index];panel.replaceChildren();panel.scrollTop=0;
      buttons.forEach((button,i)=>{if(i===index)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
      panel.append(el('p',`STEP ${String(index+1).padStart(2,'0')}`,'cg-eyebrow'),el('h3',step.title),el('p',step.path,'cg-path'));
      if(step.items){const list=el('ol');step.items.forEach(item=>list.append(el('li',item)));panel.append(list);}
      const shot=(name,caption)=>{const figure=el('figure'),img=el('img');img.src=asset(name);img.alt=caption;img.loading='lazy';const a=el('a');a.href=img.src;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',caption+' · 원본 크기로 보기');a.append(img);figure.append(a,el('figcaption',caption+' · 클릭하여 확대'));panel.append(figure);};
      if(step.image)shot(step.image,step.caption);if(step.extraImage)shot(step.extraImage,step.extraCaption);
      if(step.keyCapture){
        const figure=el('figure'),table=el('div',null,'cg-key-capture'),labels=el('img');labels.src=asset('naver-key-labels');labels.alt='실제 키 표의 항목명: 엑세스라이선스, 비밀키';
        const values=el('div',null,'cg-key-values');values.append(el('div','값 · 광고 계정에서 직접 확인','cg-key-head'));
        for(const [name,target] of [['naver-license-copy','API 라이선스'],['naver-secret-copy','Secret Key']]){const row=el('div',null,'cg-key-row'),copy=el('img');copy.src=asset(name);copy.alt=`실제 화면의 ${target} 복사 버튼`;row.append(el('span',`계정에서 복사 → ${target}`),copy);values.append(row);}
        table.append(labels,values);figure.append(table,el('figcaption','실제 화면의 항목명과 복사 버튼만 발췌해 재배치했습니다. 실제 키 값은 포함하지 않았습니다.'));panel.append(figure);
      }
      if(step.mapping){const list=el('dl',null,'cg-mapping');step.mapping.forEach(([source,target])=>{const row=el('div');row.append(el('dt',source),el('dd','→ '+target));list.append(row);});panel.append(list);}
      if(step.note)panel.append(el('aside',step.note,'cg-note'));
      if(step.link){const link=el('a','해당 서비스 열기 ↗','cg-source');link.href=step.link;link.target='_blank';link.rel='noopener noreferrer';panel.append(link);}
      counter.textContent=`${index+1} / ${guide.steps.length}`;previous.disabled=index===0;next.textContent=index===guide.steps.length-1?'안내 닫고 입력하기':'다음 →';
      if(focus)panel.focus();
    }
    guide.steps.forEach((step,i)=>{const button=el('button',`${String(i+1).padStart(2,'0')}  ${step.title}`);button.type='button';button.onclick=()=>show(i,true);buttons.push(button);nav.append(button);});
    previous.onclick=()=>show(Math.max(0,index-1),true);next.onclick=()=>index===guide.steps.length-1?activeDialog.close():show(index+1,true);
    layout.append(nav,panel);activeDialog.append(heading,intro,layout,footer);root.append(activeDialog);
    activeDialog.addEventListener('click',event=>{if(event.target===activeDialog){const rect=activeDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)activeDialog.close();}});
    activeDialog.addEventListener('close',()=>{activeDialog.remove();if(dialog===activeDialog)dialog=null;if(trigger?.isConnected)trigger.focus();});
    show(0);activeDialog.showModal();close.focus();
  }
  return {open,reset};
}
