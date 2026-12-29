'use client';

import {useEffect,useState} from 'react';
import PlatformUsers from './platform-users';
import SunnyAssistant from './sunny-assistant';
import type {Role} from '../lib/platform-auth';
import dynamic from 'next/dynamic';
import Ticker,{ClockWeather} from './ticker';
const pending=()=> <div className="sales-widget-empty" role="status">화면을 불러오는 중입니다.</div>;
const Dashboard=dynamic(()=>import('./dashboard'),{loading:pending});
const SalesWidgets=dynamic(()=>import('./sales-widgets'),{loading:pending});
const WorkBoard=dynamic(()=>import('./workboard'),{loading:pending});
const ProductList=dynamic(()=>import('./product-list'),{loading:pending});
const AgentWork=dynamic(()=>import('./agent-work'),{loading:pending});
const SalesReportActions=dynamic(()=>import('./sales-report-actions'),{loading:pending});
const ProductWorkflows=dynamic(()=>import('./product-workflows'),{loading:pending});
const ChannelProductManager=dynamic(()=>import('./channel-product-manager'),{loading:pending});
const OrdersConsole=dynamic(()=>import('./orders-console'),{loading:pending});
const MarketResearch=dynamic(()=>import('./market-research'),{loading:pending});

type Page = 'home'|'products'|'orders'|'cs'|'sales'|'work'|'research'|'channels'|'settings'|'staff-accounts'|'sunny';
const navigation:{key:Page;icon:string;name:string}[]=[
  {key:'home',icon:'▦',name:'운영 현황'},{key:'products',icon:'◈',name:'상품 관리'},
  {key:'orders',icon:'▤',name:'주문 · 발주'},{key:'cs',icon:'◎',name:'CS 관리'},
  {key:'research',icon:'⌕',name:'시장 조사'},{key:'sales',icon:'▥',name:'매출 분석'},
  {key:'work',icon:'▣',name:'AI 업무진행'},{key:'channels',icon:'◇',name:'채널 연결'},
  {key:'settings',icon:'⚙',name:'설정'},
  {key:'staff-accounts',icon:'＋',name:'직원 계정 발급'},
  {key:'sunny',icon:'✧',name:'써니 개인 비서'},
];
const submenus:Partial<Record<Page,string[]>>={
  products:['운영상품','쇼핑몰 상품관리','쇼핑몰 상품등록','상품 변경이력'],
  sales:['매출 분석','검색어 매출통계','유입분석','순위분석','페이지뷰 분석','연령별주문통계','요일및시간별 분석'],
  channels:['국내 쇼핑몰','해외 쇼핑몰','사방넷 API'],
};
const salesReportLinks:Record<string,{url:string;note:string}>={
  '매출 분석':{url:'http://gdadmin.zaps1191.godomall.com/statistics/analytics_main.php',note:'고도몰 통계 분석 화면'},
  '검색어 매출통계':{url:'http://gdadmin.zaps1191.godomall.com/statistics/sales_day.php',note:'검색어별 매출 통계'},
  '유입분석':{url:'http://gdadmin.zaps1191.godomall.com/statistics/inflowDetail.php',note:'유입 경로 분석'},
  '순위분석':{url:'http://gdadmin.zaps1191.godomall.com/statistics/goods_search_word_rank.php',note:'상품 검색어 순위 분석'},
  '페이지뷰 분석':{url:'http://gdadmin.zaps1191.godomall.com/statistics/goods_page_view.php',note:'상품 페이지뷰 분석'},
  '연령별주문통계':{url:'http://gdadmin.zaps1191.godomall.com/statistics/order_age_day.php',note:'연령대별 주문 통계'},
  '요일및시간별 분석':{url:'https://zapsone.cafe24.com/disp/admin/shop1/report/MemberTimeList',note:'요일·시간대별 방문 분석'},
};
const channels=[
  {name:'네이버 스마트스토어',mark:'N',color:'#03c75a',url:'https://apicenter.commerce.naver.com/',scope:'상품 · 주문 · 배송 · 문의'},
  {name:'잡스프로몰 · 고도몰',mark:'G',color:'#7280e8',url:'https://devcenter.nhn-commerce.com/enamoo/openapi/userKey',scope:'상품 · 주문 · 게시판'},
  {name:'카페24',mark:'24',color:'#605be0',url:'https://developers.cafe24.com/',scope:'상품 · 주문 · 고객'},
  {name:'쿠팡',mark:'C',color:'#e55555',url:'https://developers.coupangcorp.com/',scope:'상품 · 주문 · 배송'},
  {name:'지마켓',mark:'G',color:'#04a5b5',url:'https://www.esmplus.com/',scope:'상품 · 주문 · 배송'},
  {name:'옥션',mark:'A',color:'#d83e57',url:'https://www.esmplus.com/',scope:'상품 · 주문 · 배송'},
  {name:'11번가',mark:'11',color:'#ef6146',url:'https://soffice.11st.co.kr/',scope:'상품 · 주문 · 배송'},
  {name:'롯데온',mark:'L',color:'#d81e3c',url:'https://api.lotteon.com/apiGuide',scope:'상품 · 주문 · 배송'},
  {name:'SSG닷컴',mark:'S',color:'#ea6b29',url:'https://partners.ssgadm.com/',scope:'상품 · 주문 · 배송'},
  {name:'오늘의집',mark:'O',color:'#30b3d7',url:'https://orora.ohou.se/signin',scope:'상품 · 주문 · 배송'},
  {name:'알리익스프레스',mark:'AE',color:'#e67c31',url:'https://seller.aliexpress.com/',scope:'상품 · 주문 · 배송'},
  {name:'카페24 마켓플러스',mark:'M+',color:'#315b80',url:'https://mp.cafe24.com/kr/',scope:'마켓 상품 · 주문 통합'},
  {name:'잡스몰',mark:'Z',color:'#263f86',url:'https://www.zaps.co.kr/',scope:'상품 · 주문 · 고객'},
];
const channelCodes:Record<string,string>={
  '네이버 스마트스토어':'NAVER','잡스프로몰 · 고도몰':'GODOMALL','카페24':'CAFE24',
  '쿠팡':'COUPANG','지마켓':'GMARKET','옥션':'AUCTION','11번가':'ELEVEN',
  '롯데온':'LOTTEON','SSG닷컴':'SSG','오늘의집':'OHOUSE','알리익스프레스':'ALIEXPRESS',
  '카페24 마켓플러스':'CAFE24_MARKETPLUS','잡스몰':'ZAPSMALL',
};
const channelAdminLinks:Record<string,string>={
  '네이버 스마트스토어':'https://sell.smartstore.naver.com/',
  '잡스프로몰 · 고도몰':'http://gdadmin.zaps1191.godomall.com/base/login.php',
  '카페24':'https://eclogin.cafe24.com/Shop/',
  '쿠팡':'https://wing.coupang.com/',
  '지마켓':'https://www.esmplus.com/',
  '옥션':'https://www.esmplus.com/',
  '11번가':'https://soffice.11st.co.kr/',
  '롯데온':'https://store.lotteon.com/',
  'SSG닷컴':'https://po.ssgadm.com/',
  '오늘의집':'https://orora.ohou.se/signin',
  '알리익스프레스':'https://seller.aliexpress.com/',
  '카페24 마켓플러스':'https://mp.cafe24.com/kr/',
  '잡스몰':'https://www.zaps.co.kr/_manage/'
};
const roles=[
  {icon:'◉',name:'마크(마케팅)',duty:'기획전, 키워드, 순위 변화',result:'마케팅 실행안'},
  {icon:'▧',name:'레이첼(디자인)',duty:'상품 이미지, 상세페이지 개선',result:'디자인 요청안'},
  {icon:'☷',name:'샤론(CS/발주)',duty:'문의, 주문, 재고, 발주 점검',result:'CS·발주 처리안'},
];
type Task={id:number;role:string;title:string;plan?:string[]};
function createWorkPlan(role:string,title:string):string[]{
  const shared=`요청 주제: ${title}`;
  if(role.startsWith('마크'))return [shared,'목표 고객·채널과 핵심 검색어 3개를 정합니다.','경쟁 상품의 가격·혜택·노출 문구를 확인합니다.','기획전 문구와 성과 지표를 작성해 검토합니다.'];
  if(role.startsWith('레이첼'))return [shared,'대표 이미지와 상세페이지의 첫 화면을 점검합니다.','상품 장점·용량·사용 방법의 전달 순서를 정리합니다.','수정 시안과 필요한 원본 자료 목록을 작성합니다.'];
  return [shared,'문의 또는 주문번호와 해당 채널을 확인합니다.','재고·배송·교환 정책을 확인한 뒤 답변 또는 발주안을 작성합니다.','고객 전송 및 발주 확정 전 담당자 검토를 요청합니다.'];
}
const flows:Record<Page,{subtitle:string;steps:string[]}>= {
  home:{subtitle:'모든 쇼핑몰 업무를 하나의 흐름으로 연결합니다.',steps:[]},
  products:{subtitle:'공통 상품과 채널별 상품을 매칭해 가격·재고·품절을 관리합니다.',steps:['공통 상품과 옵션/SKU 등록','채널별 카테고리·속성 매핑','상품 검증과 등록 승인','전송 결과 및 오류 확인']},
  orders:{subtitle:'주문 수집부터 발주, 송장 전송까지 처리합니다.',steps:['신규 주문 수집 및 중복 제거','상품코드·배송지·재고 검수','발주 확정과 송장 입력','채널 전송 및 실패 재시도']},
  cs:{subtitle:'쇼핑몰 문의와 잡스프로몰 챗봇 상담을 한곳에서 처리합니다.',steps:['문의 수집','AI 답변 초안','상담원 확인','답변 전송']},
  sales:{subtitle:'채널별 매출과 정산액을 상품코드별 원가와 함께 대조합니다.',steps:['원천 매출 수집','취소·반품 반영','원가와 수수료 매칭','채널별 정산 차이·이익률 확인']},
  work:{subtitle:'AI 직원별 담당 업무와 진행 상황을 확인하고 새 업무를 요청합니다.',steps:['업무 생성','담당자와 마감일 지정','진행률 확인','완료 기록']},
  research:{subtitle:'온라인 순위와 경쟁 상품을 비교하고 개선안을 검토합니다.',steps:['키워드·채널 선정','순위·가격 수집','자사 상품 비교','상품 개선안 작성']},
  channels:{subtitle:'공식 개발자센터의 승인·인증 상태를 확인합니다.',steps:[]},
  sunny:{subtitle:'공개 뉴스와 관심 이슈를 확인하고 써니에게 묻습니다.',steps:[]},
  'staff-accounts':{subtitle:'직원 아이디와 비밀번호를 발급하고 권한을 관리합니다.',steps:[]},
  settings:{subtitle:'관리자 권한, API 비밀키, 작업 이력을 관리합니다.',steps:['관리자 로그인과 역할 권한','채널 API 키 관리','자동 작업 일정','감사 기록']},
};

export default function Admin({connectedChannels=[],user,passwordError}:{connectedChannels?:string[];passwordError:boolean;user:{name:string;email:string;role:Role}}){
  const [page,setCurrentPage]=useState<Page>(passwordError&&user.role!=='BRONZE'?'settings':'home');
  const canVisit=(key:Page)=>(key==='staff-accounts'||key==='sunny')?user.role==='MASTER':user.role!=='BRONZE'||['home','products','orders','research'].includes(key);
  const setPage=(key:Page)=>{if(canVisit(key))setCurrentPage(key)};
  const [theme,setTheme]=useState<'light'|'dark'>('light');
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
  const [sunnyChatOpen,setSunnyChatOpen]=useState(false);
  const [expanded,setExpanded]=useState<Page|null>(null);
  const [subpage,setSubpage]=useState('');
  const [modal,setModal]=useState(false);
  const [role,setRole]=useState(roles[0].name);
  const [title,setTitle]=useState('');
  const [tasks,setTasks]=useState<Task[]>([]);
  const [usage,setUsage]=useState<{five_hour_remaining:number;weekly_remaining:number;checked_at:string}|null>(null);
  const current=navigation.find(n=>n.key===page)!;
  useEffect(()=>{const saved=window.localStorage.getItem('pharmcle-theme');if(saved==='dark')setTheme('dark')},[]);
  useEffect(()=>{
    if(user.role==='MASTER'&&new URLSearchParams(window.location.search).get('assistant')==='sunny')setCurrentPage('sunny');
  },[user.role]);
  useEffect(()=>{try{const saved=JSON.parse(window.localStorage.getItem('pharmcle-work-plans')||'[]');if(Array.isArray(saved))setTasks(saved.filter(t=>typeof t.title==='string'&&typeof t.role==='string'&&!t.role.startsWith('써니')).slice(0,50))}catch{}},[]);
  useEffect(()=>{fetch('/api/agent-activity',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(d=>setUsage(d.usage||null)).catch(()=>{})},[]);
  const choosePage=(key:Page)=>{setPage(key);setExpanded(expanded===key?null:key);setSubpage('');if(!submenus[key])setMobileMenuOpen(false)};
  const chooseTheme=(value:'light'|'dark')=>{setTheme(value);window.localStorage.setItem('pharmcle-theme',value)};
  const openTask=(name=roles[0].name)=>{setRole(name);setModal(true)};
  const addTask=()=>{if(!title.trim())return;const next=[{id:Date.now(),role,title:title.trim(),plan:createWorkPlan(role,title.trim())},...tasks].slice(0,50);setTasks(next);window.localStorage.setItem('pharmcle-work-plans',JSON.stringify(next));setTitle('');setModal(false);setPage('work')};
  return <div className="admin-shell" data-theme={theme}>
    {mobileMenuOpen && <button className="mobile-menu-backdrop" aria-label="메뉴 닫기" onClick={()=>setMobileMenuOpen(false)}/>}
    <aside id="workspace-navigation" className={mobileMenuOpen?'admin-side mobile-open':'admin-side'} onKeyDown={event=>{if(event.key==='Escape')setMobileMenuOpen(false)}}>
      <button className="mobile-menu-close" aria-label="메뉴 닫기" onClick={()=>setMobileMenuOpen(false)}>×</button>
      <button className="brand brand-home" aria-label="메인 페이지로 이동" onClick={()=>choosePage('home')}><img className="brand-color-image" src="/pharmcle_logo_day.svg" alt="PHARMCLE 로고"/><img className="brand-white-image" src="/pharmcle_logo_night.svg" alt="PHARMCLE 흰색 로고"/></button>
      <ClockWeather/>
      <div className="nav-caption">WORKSPACE</div>
      <nav aria-label="관리 메뉴">{navigation.filter(n=>canVisit(n.key)).map(n=><div className="nav-group" key={n.key}><button className={page===n.key?'nav-item selected':'nav-item'} onClick={()=>choosePage(n.key)} aria-expanded={Boolean(submenus[n.key])?expanded===n.key:undefined}><span aria-hidden="true">{n.icon}</span><span className="nav-label">{n.name}</span>{submenus[n.key]?<i className="nav-chevron">⌄</i>:null}</button>{expanded===n.key&&submenus[n.key]&&<div className="submenu">{submenus[n.key]?.map(item=><button key={item} className={subpage===item?'active':''} onClick={()=>{setPage(n.key);setSubpage(item);setMobileMenuOpen(false)}}>{item}</button>)}</div>}</div>)}</nav>
      <div className="side-bottom"><div className="usage-title">CODEX 사용 한도</div><div className="usage-pair"><div><span className="usage-ring" aria-label="5시간 남은 용량">{usage?.five_hour_remaining??'—'}%</span><span><b>5시간</b><strong>{usage?.five_hour_remaining??'—'}%</strong></span></div><div><span className="usage-ring" aria-label="주간 남은 용량">{usage?.weekly_remaining??'—'}%</span><span><b>주간</b><strong>{usage?.weekly_remaining??'—'}%</strong></span></div></div><small>{usage?`남은 용량 · ${new Date(usage.checked_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} 확인`:'남은 용량 · 계정 연동 전'}</small><div className="connection-note"><i/> 연결 설정 대기<strong>쇼핑몰 공식 API 인증 필요</strong></div><small>© PHARMCLE · 관리자 화면</small></div>
    </aside>
    <main className="admin-main"><div className="sticky-head"><header className="topbar"><button className="mobile-menu-toggle" aria-controls="workspace-navigation" aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(!mobileMenuOpen)}>☰ 메뉴</button><div className="topbar-title"><div>팜클 <span>/</span> {current.name}{subpage&&<><span>/</span> {subpage}</>}</div><small>{user.name} · {user.role === 'MASTER' ? '마스터' : user.role === 'ADMIN' ? '관리자' : '브론즈'}</small></div><div className="topbar-actions"><form action="/api/platform-auth/logout" method="post"><button className="button-outline">로그아웃</button></form><div className="theme-switch" role="group" aria-label="화면 모드"><button className={theme==='light'?'active':''} onClick={()=>chooseTheme('light')} aria-pressed={theme==='light'}>☀ 일반모드</button><button className={theme==='dark'?'active':''} onClick={()=>chooseTheme('dark')} aria-pressed={theme==='dark'}>☾ 야간모드</button></div><button className="topbar-refresh" onClick={()=>window.location.reload()} aria-label="플랫폼 새로고침" title="플랫폼 새로고침">↻</button></div></header><Ticker/></div>
      <div className="page-body"><div className="page-head"><div><span className="eyebrow">PHARMCLE WORKSPACE</span><h1>{subpage||current.name}</h1><p>{flows[page].subtitle}</p></div></div>
      {user.role!=='BRONZE' && <AgentWork showDashboard={page==='work'} theme={theme}
        sunnyChat={user.role==='MASTER'?{open:sunnyChatOpen,toggle:()=>setSunnyChatOpen(value=>!value),close:()=>setSunnyChatOpen(false)}:undefined}/>}
      {page==='settings' && <section className="panel password-settings" aria-labelledby="password-settings-title">
        <h2 id="password-settings-title">비밀번호 변경</h2>
        <form className="password-settings-form" action="/api/platform-auth/password" method="post"><label>현재 비밀번호 <input name="current" type="password" autoComplete="current-password" required maxLength={128}/></label><label>새 비밀번호 <input name="next" type="password" autoComplete="new-password" required minLength={user.role === 'BRONZE' ? 8 : 12} maxLength={128}/></label><button className="button-primary" type="submit">비밀번호 변경</button>{passwordError && <p role="alert">현재 비밀번호 또는 새 비밀번호를 확인해 주세요.</p>}</form>
      </section>}
      {page==='home' && user.role==='BRONZE' && <details className="panel password-settings" open={passwordError || undefined}>
        <summary>내 비밀번호 변경</summary>
        <form className="password-settings-form" action="/api/platform-auth/password" method="post"><label>현재 비밀번호 <input name="current" type="password" autoComplete="current-password" required maxLength={128}/></label><label>새 비밀번호 <input name="next" type="password" autoComplete="new-password" required minLength={user.role === 'BRONZE' ? 8 : 12} maxLength={128}/></label><button className="button-primary" type="submit">비밀번호 변경</button>{passwordError && <p role="alert">현재 비밀번호 또는 새 비밀번호를 확인해 주세요.</p>}</form>
      </details>}
      {user.role==='MASTER' && <SunnyAssistant page={page==='sunny'?'assistant':page==='home'?'home':'hidden'} theme={theme}
        chatOpen={sunnyChatOpen} onChatClose={()=>setSunnyChatOpen(false)}
        onOpen={()=>{choosePage('sunny');setSunnyChatOpen(false)}}/>}
      {page==='staff-accounts' && user.role==='MASTER' && <PlatformUsers/>}
      {page==='home'&&<Dashboard onPage={setPage} />}
      {page==='products'&&(!subpage||subpage==='운영상품'?<ProductList/>:subpage==='쇼핑몰 상품관리'?<ChannelProductManager/>:<ProductWorkflows view={subpage}/>)}
      {page==='orders'&&<OrdersConsole view="주문서 확인" onCS={()=>{setPage('cs');setSubpage('')}}/>}
      {page==='research'&&<MarketResearch/>}
      {page==='sales'&&<><SalesReportActions/>{subpage&&subpage!=='매출 분석'&&<section className="dash-card sales-reference-card"><span className="eyebrow">GODOMALL ANALYTICS · {subpage}</span><h2>{subpage}</h2><p>{salesReportLinks[subpage]?.note||'고도몰 관리자 통계'} 자료를 플랫폼 안에서 확인할 수 있도록 구성했습니다.</p><div className="sales-report-fields"><span>조회 상태 <b>공식 통계 API 연결 대기</b></span><span>자료 출처 <b>잡스프로몰 고도몰 관리자</b></span></div><div className="notice"><strong>고도몰 통계 수치는 아직 플랫폼에 연동되지 않았습니다.</strong><span>로그인 화면에서는 실제 보고서와 엑셀 다운로드를 확인했지만, 이 통계 항목의 공식 조회 API가 공개 문서에서 확인되지 않아 숫자를 임의로 채우지 않았습니다.</span></div><a className="button-outline" href={salesReportLinks[subpage]?.url||'#'} target="_blank" rel="noopener noreferrer">고도몰 원본 보고서 열기 ↗</a></section>}<div className="notice"><strong>중소기업 ERP 기본판매현황</strong><span>영업2부 · 이커머스팀 출고일자 기준 · 공급가액 기준</span></div><div className="dash-grid sales-analysis-grid"><SalesWidgets/></div></>}
      {page==='channels'&&<><div className="notice"><strong>쇼핑몰 공식 API 연결 현황</strong><span>API 인증뿐 아니라 실제 상품 조회까지 성공한 채널을 연동중으로 표시합니다. 과거 수집본은 연결로 간주하지 않습니다.</span></div><div className="channel-grid">{channels.map(c=>{const connected=connectedChannels.includes(channelCodes[c.name]);return <article className="channel-card" key={c.name}><div className="card-top"><span className="channel-mark large" style={{background:c.color}}>{c.mark}</span><small className={`status channel-status ${connected?'connected':'disconnected'}`}><span aria-hidden="true">{connected?'●':'○'}</span> {connected?'연동중':'연결 전'}</small></div><h3>{c.name}</h3><p>{c.scope}</p><div className="card-foot"><a href={c.url} target="_blank" rel="noopener noreferrer">공식 연결 페이지 열기 ↗</a><small>{connected?'상품 조회 검증 완료':'API 조회 확인 필요'}</small></div></article>})}</div></>}
      {page==='work'&&<WorkBoard/>}
      {page==='cs'&&<><div className="product-list-head"><div><h2>쇼핑몰 문의함</h2><p>현재 저장된 문의를 이 화면에서 확인합니다.</p></div><button className="button-primary" disabled title="공식 쇼핑몰 문의 수집기가 아직 연결되지 않았습니다.">데이터 가져오기 · 연동 대기</button></div><div className="notice"><strong>문의 수집 연결이 필요합니다.</strong><span>현재 쇼핑몰 문의 수집기가 연결되어 있지 않아 최신 문의를 불러오거나 답변을 전송할 수 없습니다. 저장된 문의 데이터만 표시할 수 있습니다.</span></div><div className="sales-widget-empty">저장된 쇼핑몰 문의가 없습니다. 공식 문의 수집기와 연결한 뒤 이 목록에 표시됩니다.</div></>}
      {!['home','channels','work','cs','sales','products','orders','research','staff-accounts','sunny'].includes(page)&&<><div className="notice"><strong>이 기능은 연결 설계 단계입니다.</strong><span>운영 데이터가 비어 있어 수집과 외부 전송은 활성화하지 않았습니다.</span></div><div className="flow-grid"><section className="panel"><div className="panel-head"><div><span className="eyebrow">WORKFLOW</span><h3>업무 흐름</h3></div><small className="status">연결 준비</small></div><div className="steps">{flows[page].steps.map((s,i)=><div key={s}><span>{String(i+1).padStart(2,'0')}</span><strong>{s}</strong></div>)}</div></section><section className="panel"><span className="eyebrow">NEXT STEP</span><h3>연동 준비가 필요합니다</h3><p className="flow-copy">공식 API 권한을 확인하고 읽기·쓰기 테스트를 통과한 채널부터 실제 데이터를 표시합니다. 외부 전송에는 승인과 결과 기록을 붙입니다.</p><button className="button-outline" onClick={()=>setPage('channels')}>채널 연결 확인</button></section></div></>}
      </div></main>

      {modal&&<div className="modal-backdrop" onClick={()=>setModal(false)}><div className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setModal(false)} aria-label="닫기">×</button><span className="eyebrow">NEW TASK</span><h2 id="task-modal-title">업무 지시 작성</h2><p>담당 역할에 맞는 점검안을 즉시 작성합니다. 이 브라우저에 저장되며 외부 자료 조회·자동 전송은 실행하지 않습니다.</p><label>담당 AI 직원<select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(r=><option key={r.name}>{r.name}</option>)}</select></label><label>업무 내용<input value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addTask()} placeholder="예: 이번 주 기획전 아이디어" autoFocus/></label><button className="button-primary" onClick={addTask}>업무안 생성</button></div></div>}
  </div>;
}
