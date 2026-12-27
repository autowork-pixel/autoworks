// The exported HTML keeps this design inline so web, download, and print share the same hierarchy.
export const REPORT_READABILITY_STYLE = `
:root{--accent:#2c8064;--ink:#193c32;--muted:#637b6b}
body{background:#fbfcf9;color:var(--ink);font-size:17px;line-height:1.85}
main{max-width:1660px;padding-top:42px;padding-bottom:60px}
h1,h2,h3,h4{color:#193c32;word-break:keep-all;letter-spacing:-.04em}
p{color:#61786a}
.report-header h1{font-size:32px;line-height:1.4}
.report-header>div>span{font-size:12px;font-weight:700;color:#52836b}
.report-header>div>p{font-size:14px;color:#7e8f81}
.report-tabs{background:#fff;border-color:#e5ece4;padding-top:38px}
.sidebar-brand{color:#204e3b}
.sidebar-brand small{font-size:12px;color:#7d9383;line-height:1.8}
.report-tabs button{font-size:15px;line-height:1.6;white-space:normal;padding:13px 15px;color:#617568}
@media(min-width:761px){.report-tabs button{flex-shrink:0}.report-tabs #tab-agent{margin-top:auto;padding-top:20px;border-top:1px solid #e5ece4;border-top-left-radius:0;border-top-right-radius:0}}
.report-tabs button[aria-selected=true]{color:#256a50;background:#edf6ef;border-left-color:#4d9b77}
.sample-banner{background:#f3f3e9;color:#8b8969;font-size:13px;border-radius:9px;padding:10px 15px}
.selection{font-size:13px;color:#6e8273;margin:20px 0 28px}
.selection summary{cursor:pointer}
.report-panel>h2{font-size:32px;line-height:1.45;margin:15px 0 28px}
.report-panel>h3{font-size:23px;margin:36px 0 18px}
.report-panel>p{max-width:900px;font-size:16px;line-height:1.85}
.summary-hero{background:transparent;border:0;padding:12px 0 22px;box-shadow:none}
.summary-hero>span{font-size:13px;color:#438268;font-weight:750;letter-spacing:.08em}
.summary-hero h2{font-size:clamp(29px,3vw,42px);line-height:1.45;margin:16px 0 18px;color:#193c32}
.summary-hero>p{font-size:16px;color:#6f8574;max-width:780px}
.kpis{gap:16px;margin:24px 0 34px;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}
.kpis>div{padding:24px;border:0;border-radius:13px;box-shadow:none;background:#edf6ef}
.kpis>div:nth-child(3n+2){background:#edf2fb}
.kpis>div:nth-child(3n){background:#f3edf9}
.kpis>div>strong{font-size:36px;line-height:1.3;color:#2c7355;letter-spacing:-.04em;overflow-wrap:anywhere;margin:12px 0}
.kpis>div:nth-child(3n+2)>strong{color:#5077aa}
.kpis>div:nth-child(3n)>strong{color:#82639e}
.kpis span,.kpis small{font-size:14px;color:#6c8271;line-height:1.7}
.block{background:white;border:1px solid #e5ece4;border-radius:14px;padding:28px;margin:22px 0}
.block h3{font-size:22px;margin:0 0 18px}
.two-col{gap:22px;align-items:start}
.two-col>*{min-width:0}
.action-cards{gap:20px;counter-reset:report-action;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));margin:22px 0 32px}
.action-card{position:relative;background:#edf6ef;border:0;border-radius:13px;padding:26px;box-shadow:none;counter-increment:report-action;min-width:0}
.action-card:nth-child(3n+2){background:#edf2fb}
.action-card:nth-child(3n){background:#f3edf9}
.action-card:before{content:counter(report-action,decimal-leading-zero);float:right;font-size:13px;font-weight:750;color:#71927d}
.action-card .action-area{font-size:13px;font-weight:700;letter-spacing:.04em;color:#6d8b76}
.action-card h4{font-size:15px;font-weight:600;color:#69816f;margin:19px 0 10px}
.action-card .action-problem{font-size:23px;line-height:1.5;font-weight:750;color:#244c36;margin:0 0 22px;word-break:keep-all;overflow-wrap:anywhere}
.action-card dl{margin:0}
.action-card dt{font-size:12px;font-weight:700;color:#7d9483;margin:21px 0 7px}
.action-card dd{font-size:16px;line-height:1.85;color:#4e6a56;margin:0;word-break:keep-all;overflow-wrap:anywhere}
.action-card dt:not(:first-of-type){border-top:1px solid #7d9b8030;padding-top:16px}
.action-card button{background:transparent;color:#2f7251;border:1px solid #bdd3c2;font-size:13px;margin-top:23px}
.interpret{gap:18px;margin:25px 0}
.interpret>div{background:#edf6ef;border:0;border-radius:13px;padding:24px}
.interpret>div+div{background:#f3edf9}
.interpret b{font-size:13px;color:#518269;letter-spacing:.03em}
.interpret>div+div>b{color:#896aa4}
.interpret p{font-size:17px;line-height:1.9;color:#48634e;margin:11px 0 0;word-break:keep-all;overflow-wrap:anywhere}
.interpret>div+div p{color:#675374}
.line-chart{padding:24px 22px;background:#f2f7f1;border-radius:14px;margin:22px 0 28px}
.line-chart svg{width:100%;height:auto;min-height:180px;overflow:visible}
.line-chart text{font-size:13px;fill:#708573}
.legend{font-size:14px;gap:18px;line-height:1.8;margin-top:16px}
.bars{background:#f3f8f2;border-radius:13px;padding:20px 24px;margin:20px 0 28px}
.bars>div{gap:16px;padding:8px 0;font-size:15px}
.bars i{height:14px;border-radius:4px;background:#e0eae0}
.bars b{background:#72a388;border-radius:4px}
.bars strong{font-size:16px;color:#477058}
.surface-overview{gap:12px}
.surface-overview>div{background:#edf6ef;padding:23px;border-radius:13px}
.surface-overview strong{font-size:35px;color:#31795a;line-height:1.4}
.surface-overview span,.surface-overview em{font-size:14px;color:#6f8777}
.creative-explorer{gap:24px;margin:22px 0 30px}
.creative-list{gap:12px}
.creative-list button{padding:20px;background:#f2f6fb;border-color:#dfe8f3;border-radius:12px;line-height:1.7}
.creative-list button[aria-pressed=true]{background:#e7effa;border-color:#7d9dc8;box-shadow:0 0 0 1px #7d9dc8}
.creative-list strong{font-size:17px;color:#3c5c84}
.creative-list span,.creative-list small{font-size:13px}
.creative-detail h4{font-size:25px;color:#264e3b;line-height:1.4}
.creative-stats{gap:14px}
.creative-stats>div{background:#f0f5fa;padding:20px;border-radius:12px}
.creative-stats strong{font-size:27px;line-height:1.4;color:#5278aa;overflow-wrap:anywhere}
.creative-stats span{font-size:13px;color:#789080}
.table-wrap{border:1px solid #e2eae2;border-radius:12px;overflow:auto;margin:18px 0 25px}
table{font-size:15px;margin:0;line-height:1.75;width:100%;border-collapse:collapse}
th{background:#eef4ee;color:#5f7b68;font-size:13px;font-weight:650;white-space:nowrap}
th,td{padding:15px 17px;border-bottom:1px solid #e7eee7;vertical-align:top}
td{color:#435f4a;overflow-wrap:anywhere}
tbody tr:nth-child(even){background:#fafcf8}
tbody tr:last-child td{border-bottom:0}
.report-data-table{background:#fff;border:1px solid #e1e9e0;border-radius:12px;margin:22px 0}
.report-data-table>summary{font-size:14px;font-weight:650;color:#5d7b67;padding:17px 21px;cursor:pointer}
.report-data-table>.table-wrap{margin:0;border:0;border-top:1px solid #e5ece3;border-radius:0 0 12px 12px}
.hierarchy>summary{font-size:15px;padding:17px 20px;line-height:1.8;background:#f2f7f0}
.hierarchy>summary>span{display:block;font-size:13px;color:#7a8e7d;margin-top:6px}
.meta{font-size:13px!important;line-height:1.85;color:#879586;max-width:1000px}
button{border-radius:8px;color:#426a50;border-color:#d8e5d9}
button:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #6ca88a;outline-offset:4px}
@media(max-width:1100px){.creative-explorer{grid-template-columns:1fr}.creative-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}.two-col{grid-template-columns:1fr}}
@media(max-width:760px){body{font-size:16px}main{padding:24px 18px}.report-header{align-items:start;gap:15px}.report-header h1{font-size:25px}.report-header button{font-size:12px;white-space:nowrap;padding:9px}.report-tabs{position:static;width:auto;display:flex;flex-direction:row;padding:14px 0;margin:18px 0 24px;gap:7px;border:0;background:transparent;overflow-x:auto}.sidebar-brand{display:none}.report-tabs button{flex:none;white-space:nowrap;font-size:13px;padding:11px 14px;background:#fff}.report-tabs button[aria-selected=true]{border:1px solid #b7d6c0}.report-panel>h2{font-size:27px}.summary-hero h2{font-size:29px}.kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:20px 0 28px}.kpis>div{padding:18px 15px}.kpis>div>strong{font-size:27px}.kpis span,.kpis small{font-size:12px}.block{padding:22px 19px}.action-cards{grid-template-columns:1fr;gap:15px}.action-card{padding:24px}.action-card .action-problem{font-size:22px}.action-card dd{font-size:16px}.interpret{grid-template-columns:1fr;gap:15px}.interpret>div{padding:22px}.interpret p{font-size:16px}.line-chart{padding:18px 12px}.line-chart svg{min-height:150px}.line-chart text{font-size:14px}.legend{font-size:12px;gap:12px}.bars{padding:16px 13px}.bars>div{font-size:13px;gap:9px}.bars strong{font-size:13px}.creative-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.creative-stats>div{padding:16px}.creative-stats strong{font-size:24px}table{font-size:14px;min-width:520px}th,td{padding:13px 14px}.report-data-table>summary{font-size:13px;padding:16px}.report-header>div>p{font-size:12px}}
@media print{body{background:white;font-size:12px;line-height:1.6}main{max-width:none;padding:0}.report-tabs,.selection,.report-header>button,.report-data-table>summary{display:none}.report-panel[hidden]{display:block!important}.report-panel{break-before:page}.report-panel:first-of-type{break-before:auto}.report-data-table>.table-wrap{display:block!important}.kpis{grid-template-columns:repeat(3,1fr)}.action-cards{grid-template-columns:repeat(2,1fr)}.action-card,.interpret,.kpis>div{break-inside:avoid}.table-wrap{overflow:visible}table{min-width:0;font-size:10px}th,td{padding:7px}.report-data-table{break-inside:auto}summary{list-style:none}.meta{font-size:10px!important}}

/* Keep report scope selection visible and easy to scan. */
fieldset.selection{min-width:0;border:1px solid #d9e6dc;border-radius:16px;background:#fff;padding:22px 24px 24px;margin:26px 0 32px}
fieldset.selection legend{padding:0 8px;font-size:19px;font-weight:750;color:#214f3c}
fieldset.selection>p{font-size:14px;color:#708274;margin:0 0 17px}
fieldset.selection>div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding:0}
fieldset.selection label{min-width:0;display:flex;align-items:center;gap:10px;cursor:pointer;border:1px solid #dfe7e0;border-radius:10px;background:#fafcf9;padding:14px 13px;font-size:14px;font-weight:650;color:#698071;transition:background .15s,border-color .15s}
fieldset.selection label:has(input:checked){background:#edf7ef;border-color:#9dc7ac;color:#255e41}
fieldset.selection label:focus-within{outline:3px solid #8eabce;outline-offset:2px}
fieldset.selection input{flex:none;width:18px;height:18px;margin:0;accent-color:#2c8064;cursor:pointer}
@media(max-width:1100px){fieldset.selection>div{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:480px){fieldset.selection{padding:18px 14px}fieldset.selection legend{font-size:18px}fieldset.selection label{font-size:13px;padding:12px 10px}}

.display-reading-path{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:0;margin:24px 0 30px}
.display-reading-path li{display:flex;align-items:center;gap:12px;border-radius:10px;background:#edf6ef;padding:16px 20px;font-size:15px;font-weight:650;color:#37664c}
.display-reading-path b{color:#74a58b;font-size:13px}.display-basis{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.display-basis h3{margin:0}.display-basis span{font-size:13px;color:#789080}.display-overview .kpis{margin-bottom:0;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.display-overview .kpis>div{padding:18px 14px}.display-overview .kpis strong{font-size:23px}
.diagnosis-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:22px 0}.diagnosis-card{min-width:0;border:1px solid #e0e9e1;border-radius:13px;padding:23px;background:#fbfdfb}.diagnosis-top{display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:12px;color:#64806e}.diagnosis-top b{border-radius:20px;padding:4px 10px;background:#e9f0f9;color:#5074a0}.diagnosis-card h4{font-size:22px;line-height:1.5;margin:15px 0 5px}.diagnosis-card .diagnosis-scope{font-size:12px;margin-bottom:18px}.diagnosis-card dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 20px}.diagnosis-card dt{font-size:12px;color:#789080}.diagnosis-card dd{font-size:23px;font-weight:750;line-height:1.5;color:#376f51;margin:5px 0;overflow-wrap:anywhere}.diagnosis-action{padding:17px;background:#f1edf8;border-radius:10px}.diagnosis-action b{font-size:15px;color:#73568b}.diagnosis-action p{font-size:14px;line-height:1.8;margin:8px 0 0;color:#6c5e78}.diagnosis-card details{margin-top:17px;font-size:12px;color:#728373}.diagnosis-card details p,.diagnosis-basis p{font-size:13px}.diagnosis-basis{font-size:13px;color:#708274}.display-raw>summary{font-size:18px;font-weight:700;color:#305d45}
@media(max-width:1000px){.display-overview .kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.display-overview .kpis>div:last-child{grid-column:1/-1}.diagnosis-grid{grid-template-columns:1fr}.display-reading-path li{padding:13px 12px;font-size:13px}}
@media(max-width:480px){.display-reading-path{gap:6px}.display-reading-path li{display:block;padding:12px 10px}.display-reading-path b{display:block;margin-bottom:6px}.diagnosis-card{padding:18px}.diagnosis-card dd{font-size:21px}}

.report-takeaway{padding:28px 30px;background:#edf6ef;border:1px solid #dce9df;border-radius:16px;margin:6px 0 32px}
.report-takeaway .takeaway-eyebrow{font-size:13px;font-weight:750;color:#4d8667;letter-spacing:.04em;margin:0 0 18px}
.report-takeaway .takeaway-target{font-size:14px;color:#64816b;margin:0 0 8px;font-weight:650}
.report-takeaway h2{font-size:clamp(23px,2.4vw,31px);line-height:1.5;margin:0 0 20px;color:#214b35;word-break:keep-all}
.takeaway-action{padding:18px 21px;border-left:3px solid #76a58b;background:#fff;border-radius:0 10px 10px 0}.takeaway-action>span{font-size:12px;font-weight:750;color:#54816a}.takeaway-action>p{font-size:17px;line-height:1.85;color:#335a42;margin:9px 0 0;word-break:keep-all}
.takeaway-item+.takeaway-item{border-top:1px solid #d7e5da;padding-top:22px;margin-top:24px}.report-tab-index{display:inline-block;font-size:12px;min-width:25px;color:#7b9987}
@media(max-width:760px){.report-takeaway{padding:22px 19px}.takeaway-action{padding:16px}.takeaway-action>p{font-size:16px}.report-tab-index{min-width:21px}}
@media print{.report-takeaway{break-inside:avoid}}

.depth-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px;margin:20px 0 25px}.depth-kpis>div{min-width:0;background:#eff6f0;border-radius:12px;padding:20px}.depth-kpis>div:nth-child(3n+2){background:#edf2fa}.depth-kpis>div:nth-child(3n){background:#f3edf8}.depth-kpis span,.depth-kpis small{display:block;font-size:12px;color:#738878;line-height:1.65}.depth-kpis strong{display:block;margin:10px 0;font-size:25px;line-height:1.35;color:#315f45;overflow-wrap:anywhere}.depth-explanation{font-size:14px!important;line-height:1.85!important;color:#718273!important;margin:16px 0 4px!important;max-width:100%!important}.depth-block h3{font-size:22px!important;line-height:1.5!important}.depth-block h4{font-size:17px;margin:25px 0 14px}.depth-table table{min-width:600px}.depth-table td{font-size:14px;line-height:1.8;max-width:360px}.depth-table th{font-size:12px}.depth-table tr:nth-child(even){background:#fbfdfb}.depth-scope{margin:35px 0 45px}.depth-scope-heading{display:flex;align-items:baseline;justify-content:space-between;gap:15px;flex-wrap:wrap;padding-bottom:14px;border-bottom:2px solid #d9e7dd}.depth-scope-heading h3{margin:0;font-size:24px}.depth-scope-heading>span{font-size:12px;color:#819186}.depth-spend-bars{margin:20px 0 28px;padding:20px;background:#f2f7f2;border-radius:12px}.depth-spend-bars>div{display:grid;grid-template-columns:minmax(100px,1fr) 2fr minmax(100px,1fr);align-items:center;gap:15px;margin:13px 0;font-size:13px}.depth-spend-bars i{height:13px;background:#e1ebe3;border-radius:4px;overflow:hidden}.depth-spend-bars b{display:block;height:100%;background:#78a38a;border-radius:4px}.depth-spend-bars strong{text-align:right;font-size:14px;color:#477058}.depth-method,.depth-original{border:1px solid #e0e9e1;border-radius:12px;padding:18px 20px;margin:22px 0;background:#fff}.depth-method>summary,.depth-original>summary{font-size:14px;font-weight:700;color:#42694f;cursor:pointer}.depth-original[open]>summary{margin-bottom:28px}.depth-original>.report-takeaway{display:none}.compose-source-entry{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 0;border-bottom:1px solid #e3ebe5}.compose-source-entry small{color:#789080;font-size:12px}.compose-source-entry>label:last-child{font-size:12px}
@media(max-width:760px){.depth-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.depth-kpis>div{padding:16px 13px}.depth-kpis strong{font-size:22px}.depth-block h3{font-size:20px!important}.depth-spend-bars{padding:15px 13px}.depth-spend-bars>div{grid-template-columns:90px 1fr 88px;gap:9px;font-size:12px}.depth-spend-bars strong{font-size:12px}.depth-method,.depth-original{padding:16px}.depth-table th,.depth-table td{padding:12px}.compose-source-entry{align-items:start;flex-direction:column}}
@media print{.depth-kpis{grid-template-columns:repeat(4,1fr)}.depth-kpis strong{font-size:17px}.depth-table table{min-width:0}.depth-table th,.depth-table td{font-size:9px;padding:6px}.depth-original>summary{display:none}.depth-original{padding:0;border:0}.report-panel[data-excluded="true"]{display:none!important}.depth-kpis>div,.depth-scope-heading{break-inside:avoid}}

.depth-opportunity{padding:20px;background:#f4f8f3;border-radius:13px;margin:24px 0}.depth-opportunity svg{display:block;width:100%;height:auto}.depth-candidate-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:22px 0}.depth-candidate-cards article{padding:23px;background:#f2f6fb;border-radius:12px;min-width:0}.depth-candidate-cards article:nth-child(2){background:#f2edf8}.depth-candidate-cards article:nth-child(3){background:#edf6ef}.depth-candidate-cards span{font-size:12px;color:#788b7d}.depth-candidate-cards h4{font-size:20px;line-height:1.5;margin:14px 0}.depth-candidate-cards p{font-size:13px;line-height:1.8;margin:12px 0}.depth-candidate-cards strong{font-size:17px;color:#3d6f51}.depth-candidate-cards a{font-size:13px;font-weight:700;color:#3d7055}
.creative-symbol img{display:block;width:100%;height:120px;object-fit:contain}.creative-origin{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.creative-origin>img{display:block;max-width:100%;max-height:240px;object-fit:contain;border-radius:10px}.creative-origin>a{font-size:13px;color:#3b7657}
@media(max-width:1000px){.depth-candidate-cards{grid-template-columns:1fr}.depth-candidate-cards article{padding:20px}.depth-opportunity{padding:12px}}

.depth-chart-key{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 28px;font-size:13px;color:#607c68;line-height:1.8;padding-left:23px;margin:18px 0 24px}@media(max-width:760px){.depth-chart-key{grid-template-columns:1fr}}

.creative-list strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.report-depth[data-depth-section="production"] .depth-block:first-child .depth-table td:nth-child(n+3):nth-child(-n+6){white-space:nowrap}
`;

export const REPORT_FIX_STYLE = `
.creative-detail .creative-metric-reading{grid-template-columns:minmax(0,1fr);width:100%}.creative-metric-reading>div{min-width:0}.creative-metric-reading p{max-width:80ch}.console-search table{table-layout:auto;height:auto}.console-search th,.console-search td{height:auto;padding:14px 16px;vertical-align:top}.console-search td{line-height:1.7}.console-search .console-action{min-width:340px;max-width:440px;white-space:normal}.console-search .console-action p{font-size:14px;margin:6px 0;line-height:1.7}.console-search .console-type{white-space:nowrap;min-width:110px;font-weight:700}.console-search td:nth-child(3){min-width:230px;white-space:normal}.console-search tbody tr{height:auto}.console-search .table-wrap{max-height:660px;overflow:auto}.console-search th{position:sticky;top:0;z-index:1}
`;
