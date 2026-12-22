'use client';
import {useEffect,useState} from 'react';
import SalesWidgets from './sales-widgets';
import ChannelSales from './channel-sales';
import HomeCalendar,{type HomeWorkItem} from './home-calendar';

type Check={role:string;status:string;summary:string};
const workKey='pharmcle-workboard-v1';
const todayKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export default function Dashboard({onPage}:{onPage:(page:'channels'|'products'|'orders'|'work'|'sales'|'cs')=>void}){
  const [summary,setSummary]=useState<{totals:{today:number;month:number;last_month:number;year:number;today_cost:number;month_cost:number;last_month_cost:number;year_cost:number;today_known_supply:number;month_known_supply:number;last_month_known_supply:number;year_known_supply:number;today_unknown:number;month_unknown:number;last_month_unknown:number;year_unknown:number};popular:{name:string;quantity:number}[];productCount:number;lastSalesSync:{finished_at:string;rows_imported:number}|null}|null>(null);
  const [checks,setChecks]=useState<Check[]>([]);
  const [checkedAt,setCheckedAt]=useState('');
  const [personal,setPersonal]=useState<HomeWorkItem[]>([]);
  const [newTask,setNewTask]=useState('');
  const [editingRole,setEditingRole]=useState('');
  const [instruction,setInstruction]=useState('');
  const [directiveBusy,setDirectiveBusy]=useState(false);
  const [directiveResult,setDirectiveResult]=useState('');
  const [directiveError,setDirectiveError]=useState('');
  useEffect(()=>{fetch('/api/sales?kind=summary').then(response=>response.ok?response.json():Promise.reject()).then(data=>setSummary(data)).catch(()=>{})},[]);
  useEffect(()=>{let alive=true;const load=()=>fetch('/api/ops-summary',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{if(alive){setChecks(d.checks||[]);setCheckedAt(d.checkedAt||'')}}).catch(()=>{});load();const timer=setInterval(load,60000);return()=>{alive=false;clearInterval(timer)}},[]);
  useEffect(()=>{try{const rows=JSON.parse(localStorage.getItem(workKey)||'[]');if(Array.isArray(rows))setPersonal(rows.filter((x):x is HomeWorkItem=>Boolean(x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.date==='string')).slice(0,500))}catch{}},[]);
  const savePersonal=(rows:HomeWorkItem[])=>{setPersonal(rows);localStorage.setItem(workKey,JSON.stringify(rows))};
  const addPersonal=()=>{const title=newTask.trim();if(!title)return;savePersonal([{id:crypto.randomUUID(),date:todayKey(),title,note:'',done:false},...personal]);setNewTask('')};
  const direct=async()=>{const message=instruction.trim();if(!editingRole||!message||directiveBusy)return;setDirectiveBusy(true);setDirectiveError('');setDirectiveResult('');try{const r=await fetch('/api/agent-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:editingRole,message})});const data=await r.json();if(!r.ok)throw Error(data.error||'업무 지시 실패');setDirectiveResult(`${data.role}: ${data.reply}`);setEditingRole('');setInstruction('')}catch(error){setDirectiveError(error instanceof Error?error.message:'업무 지시 실패')}finally{setDirectiveBusy(false)}};
  const reviewChecks=checks.filter(check=>check.status!=='정상');
  const reportSummary=checks.length?reviewChecks.length
    ? `${checks.length}명 점검 · 정상 ${checks.length-reviewChecks.length}명 · 확인 필요 ${reviewChecks.length}명 · 우선 ${reviewChecks[0].role}: ${reviewChecks[0].summary}`
    : `${checks.length}명 점검 완료 · 현재 확인이 필요한 항목이 없습니다.`
    : '직원 점검 자료를 불러오는 중입니다.';
  const money=(value:number|undefined)=>value===undefined?'—':Math.round(Number(value)||0).toLocaleString('ko-KR');
  return <div className="dash-grid">
    <div className="dashboard-sync"><span className="sync-dot"/><div><strong>ERP 판매자료 최근 업데이트</strong><span>{summary?.lastSalesSync?.finished_at?`${summary.lastSalesSync.finished_at} (한국시간) · ${Number(summary.lastSalesSync.rows_imported).toLocaleString('ko-KR')}행 반영`:'업데이트 기록 확인 중'}</span></div><small>매출 · 원가 · 이익 기준</small></div>
    <div className="dash-metrics">{[
      {icon:'◈',label:'운영상품',value:summary?.productCount?.toLocaleString('ko-KR')||'0',unit:'개',caption:'상품관리 원본',page:'products' as const},
      {icon:'▤',label:'신규주문',value:'0',unit:'건',caption:'주문 수집 전',page:'orders' as const},
      {icon:'₩',label:'오늘매출',value:money(summary?.totals.today),unit:'원',caption:'ERP 공급가액',amount:summary?.totals.today,cost:summary?.totals.today_cost,knownSupply:summary?.totals.today_known_supply,unknown:summary?.totals.today_unknown,page:'sales' as const},
      {icon:'▥',label:'이번달매출',value:money(summary?.totals.month),unit:'원',caption:'ERP 공급가액',amount:summary?.totals.month,cost:summary?.totals.month_cost,knownSupply:summary?.totals.month_known_supply,unknown:summary?.totals.month_unknown,page:'sales' as const},
      {icon:'▥',label:'전월매출',value:money(summary?.totals.last_month),unit:'원',caption:'ERP 공급가액',amount:summary?.totals.last_month,cost:summary?.totals.last_month_cost,knownSupply:summary?.totals.last_month_known_supply,unknown:summary?.totals.last_month_unknown,page:'sales' as const},
      {icon:'▥',label:'년간매출',value:money(summary?.totals.year),unit:'원',caption:'최근 1년 공급가액',amount:summary?.totals.year,cost:summary?.totals.year_cost,knownSupply:summary?.totals.year_known_supply,unknown:summary?.totals.year_unknown,page:'sales' as const},
      {icon:'★',label:'인기상품',value:'',unit:'',caption:'이번 달 판매수량 TOP 3',page:'sales' as const},
      {icon:'◇',label:'연결채널',value:'0',unit:'/ 13',caption:'API 인증 필요',page:'channels' as const}
    ].map((card,i)=><button className={`dash-metric metric-${i}${card.label==='인기상품'?' metric-popular':''}`} key={card.label} onClick={()=>onPage(card.page)}><span className="metric-icon">{card.icon}</span><span className="metric-label">{card.label} <small>({card.caption})</small></span>{card.label==='인기상품'?<span className="popular-products">{summary?.popular.length?summary.popular.map((product,index)=><span key={`${product.name}-${index}`} title={product.name}><b>{index+1}</b><span>{product.name}</span><em>{Number(product.quantity).toLocaleString('ko-KR')}개</em></span>):<small>판매자료 없음</small>}</span>:<strong>{card.value}<small>{card.unit}</small></strong>}{'amount' in card&&<span className="metric-finance" title={Number(card.unknown)>0?`원가 미확인 ${card.unknown}건 제외한 계산값입니다.`:undefined}><span>{Number(card.unknown)>0?'매칭분 원가':'원가'} <b>{Number(card.knownSupply)>0?`${money(card.cost)}원`:'미확인'}</b></span><span>이익금 <b>{Number(card.knownSupply)>0?`${money(Number(card.knownSupply)-Number(card.cost))}원`:'—'}</b></span><span>이익률 <b>{Number(card.knownSupply)>0?`${((Number(card.knownSupply)-Number(card.cost))/Number(card.knownSupply)*100).toFixed(1)}%`:'—'}</b>{Number(card.unknown)>0?<small> · 원가 미확인 {card.unknown}건 제외</small>:null}</span></span>}</button>)}</div>
    <SalesWidgets/>
    <ChannelSales/>
    <section className="dash-card order-card"><div className="dash-card-head"><div><h2>주문 처리 현황</h2><p>사방넷 업무 흐름 기준</p></div><button className="dash-text-button" onClick={()=>onPage('orders')}>전체 보기</button></div><div className="status-list">{['신규 주문 수집','주문서 확정','발주 처리','송장 미전송'].map((s,i)=><div key={s}><span className={`status-icon status-${i}`}>{['↓','✓','▤','↗'][i]}</span><strong>{s}</strong><b>—</b></div>)}</div></section>
    <section className="dash-card task-card"><div className="dash-card-head"><div><h2>주요 업무사항</h2><p>AI 직원의 연결 자료 자동 점검 · {checkedAt?new Date(checkedAt).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'}):'확인 중'}</p></div><button className="dash-text-button" onClick={()=>onPage('work')}>내 업무 보기</button></div><details className="ops-team-report"><summary><b>마크 취합 요약</b><span>{reportSummary}</span><em>더보기</em></summary><div>{checks.map(check=><p key={`report-${check.role}`}><b>{check.role} · {check.status}</b><span>{check.summary}</span></p>)}</div></details><div className="ops-check-list">{checks.length?checks.map(check=><div key={check.role} className={check.status==='확인 필요'?'needs-review':''}><b>{check.role}</b><span title={check.summary}>{check.summary}</span><small>{check.status}</small><button type="button" onClick={()=>{setEditingRole(check.role);setInstruction('');setDirectiveError('');setDirectiveResult('')}}>업무 지시</button></div>):<p>연결 자료를 확인하고 있습니다.</p>}</div>{editingRole&&<div className="ops-directive"><label htmlFor="ops-directive-input">{editingRole}에게 업무 지시</label><textarea id="ops-directive-input" value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="점검할 상품, 기간 또는 문의 내용을 입력하세요" rows={2} autoFocus/><div><button type="button" onClick={()=>setEditingRole('')}>취소</button><button type="button" onClick={direct} disabled={!instruction.trim()||directiveBusy}>{directiveBusy?'점검 중…':'지시하고 점검'}</button></div></div>}{directiveResult&&<p className="ops-directive-result" role="status">{directiveResult}</p>}{directiveError&&<p className="ops-directive-error" role="alert">{directiveError}</p>}<div className="personal-task"><label htmlFor="personal-task-input">내 업무</label><input id="personal-task-input" value={newTask} onChange={e=>setNewTask(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addPersonal()}} placeholder="직접 확인할 업무를 한 줄로 입력"/><button onClick={addPersonal} disabled={!newTask.trim()}>추가</button></div>{personal.find(item=>!item.done)&&<div className="personal-task-current"><span>○</span><strong>{personal.find(item=>!item.done)?.title}</strong><button onClick={()=>onPage('work')}>내 업무에서 확인 ↗</button></div>}</section>
    <HomeCalendar items={personal} onChange={savePersonal}/>
  </div>;
}
