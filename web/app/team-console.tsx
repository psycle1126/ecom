'use client';
import {useCallback,useEffect,useState} from 'react';

type Message={id:number;role:string;text:string;time:string};
const stamp=()=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'}).format(new Date());

export default function TeamConsole(){
  const [messages,setMessages]=useState<Message[]>([]);
  const [remoteMessages,setRemoteMessages]=useState<Message[]>([]);
  const [running,setRunning]=useState(false);
  const [input,setInput]=useState('');
  useEffect(()=>{let active=true;const load=()=>{if(document.hidden)return;fetch('/api/agent-activity',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(active)setRemoteMessages((data.rows||[]).filter((row:{role:string})=>row.role!=='codex_usage').reverse().map((row:{id:number;role:string;status:string;message:string;needs:string|null;checked_at:string})=>({id:row.id,role:row.status==='지시'?`관리자 → ${row.role}`:row.role,text:row.message+(row.needs?` · 필요: ${row.needs}`:''),time:new Date(row.checked_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}))) }).catch(()=>{})};load();const timer=setInterval(load,10000);document.addEventListener('visibilitychange',load);return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',load)}},[]);
  const append=useCallback((role:string,value:string)=>setMessages(old=>{
    const next=[...old,{id:Date.now()+Math.random(),role,text:value,time:stamp()}].slice(-100);
    return next;
  }),[]);
  const audit=useCallback(async()=>{
    if(running)return;
    setRunning(true);
    append('시스템','상품과 매출 자료를 확인하고 있습니다.');
    const [products,sales]=await Promise.allSettled([
      fetch('/api/products?page=1',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()}),
      fetch('/api/sales?kind=summary',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()})
    ]);
    if(products.status==='fulfilled'){
      append('레이첼(디자인)',`운영상품 ${Number(products.value.total||0).toLocaleString('ko-KR')}개를 확인했습니다. 대표 이미지와 상세설명은 상품 관리에서 점검할 수 있습니다.`);
      append('샤론(CS/발주)','상품 자료 확인 완료. 주문·문의 채널의 공식 API 인증 전에는 새 주문이나 고객 문의를 자동 처리할 수 없습니다.');
    }else append('레이첼(디자인)',`상품 조회 실패: ${String(products.reason)}`);
    if(sales.status==='fulfilled'){
      append('써니(영업)',`이번 달 ERP 공급가액 ${Number(sales.value.totals?.month||0).toLocaleString('ko-KR')}원을 확인했습니다. 품번별 원가가 확인된 판매행의 이익금은 ${Number(sales.value.totals?.month_known_supply||0)-Number(sales.value.totals?.month_cost||0)}원입니다.`);
      append('마크(마케팅)',`이번 달 인기상품 ${Number(sales.value.popular?.length||0)}개를 확인했습니다. 경쟁 검색 순위는 외부 채널 자료 연결 후 분석할 수 있습니다.`);
    }else append('써니(영업)',`매출 조회 실패: ${String(sales.reason)}`);
    setRunning(false);
  },[append,running]);
  const send=async()=>{const value=input.trim();if(!value||running)return;setInput('');setRunning(true);try{const response=await fetch('/api/agent-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:value})});const data=await response.json();if(!response.ok)throw Error(data.error||'요청 처리 실패');setRemoteMessages(old=>[...old,{id:Date.now(),role:'관리자',text:value,time:stamp()},{id:Date.now()+1,role:data.role,text:data.reply,time:stamp()}]);}catch(error){append('시스템',String(error))}finally{setRunning(false)}};
  const all=[...remoteMessages,...messages];
  return <section className="panel team-console"><div className="panel-head"><div><span className="eyebrow">AI TEAM STATUS</span><h3>AI 직원 업무 대화</h3></div><button onClick={audit} disabled={running}>{running?'점검 중…':'↻ 자료 점검'}</button></div><p>상품·매출 조회는 즉시 실행하며 예약 점검 기록은 10초마다 갱신됩니다.</p><div className="team-conversation" role="log" aria-live="polite">{all.length?all.map(m=><div key={`${m.role}-${m.id}`} className={m.role==='관리자'?'mine':''}><small>{m.role} · {m.time}</small><p>{m.text}</p></div>):<div className="team-chat-empty">업무 내용을 입력해 주세요.</div>}</div><div className="team-compose"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="예: 오늘 매출 / 상품 현황" aria-label="업무 메시지"/><button onClick={send} disabled={running}>보내기</button></div></section>;
}
