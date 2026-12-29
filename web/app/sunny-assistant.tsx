'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';

type Headline = {title:string; url:string; topic:string};
type Message = {role:'user'|'assistant'; content:string};
const categories = [['news','뉴스'],['trends','검색 트렌드'],['finance','환율·증시']] as const;
const seenKey = 'pharmcle-sunny-seen-headlines-v1';

function readBriefings(data: Record<string,unknown>): Headline[] {
  return categories.flatMap(([key,topic])=>{
    const rows = data[key];
    if (!Array.isArray(rows)) return [];
    return rows.slice(0, 5).flatMap((item)=>{
      if (typeof item?.title!=='string' || typeof item?.url!=='string') return [];
      try {
        const url = new URL(item.url);
        return url.protocol==='https:' ? [{title:item.title,url:url.href,topic}] : [];
      } catch { return []; }
    });
  });
}

export default function SunnyAssistant({page,onOpen}:{page:'home'|'assistant'|'hidden';onOpen:()=>void}) {
  const [briefings,setBriefings] = useState<Headline[]>([]);
  const [unread,setUnread] = useState(0);
  const [messages,setMessages] = useState<Message[]>([]);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const history = useRef<Set<string>>(new Set());

  useEffect(()=>{
    let active = true;
    try { history.current = new Set(JSON.parse(localStorage.getItem(seenKey)||'[]')); } catch {}
    function refresh() {
      if(document.hidden)return;
      fetch('/api/headlines',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
        if(!active||!data)return;
        const rows=readBriefings(data);
        setBriefings(rows);
        setUnread(rows.filter(row=>!history.current.has(row.topic+':'+row.title)).length);
      }).catch(()=>{});
    }
    refresh();
    const timer=setInterval(refresh,5*60_000);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);

  useEffect(()=>{
    if(page==='assistant'&&unread) {
      for(const row of briefings) history.current.add(row.topic+':'+row.title);
      try { localStorage.setItem(seenKey,JSON.stringify([...history.current].slice(-100))); } catch {}
      setUnread(0);
    }
  },[page,unread,briefings]);

  useEffect(()=>{ if(page==='assistant'&&messages.length)end.current?.scrollIntoView({block:'nearest'}); },[messages,page]);

  function updateReply(reply:string) {
    setMessages(rows=>[...rows.slice(0,-1),{role:'assistant',content:reply}]);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question=draft.trim();
    if(!question||busy)return;
    setError('');
    setBusy(true);
    setDraft('');
    const context: Message[]=messages.concat({role:'user',content:question}).slice(-12);
    setMessages([...context,{role:'assistant',content:''}]);
    try {
      const response=await fetch('/api/sunny',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:context,headlines:briefings.slice(0,12).map(row=>row.topic+' · '+row.title)})});
      if(!response.ok||!response.body) {
        const detail=await response.json().catch(()=>null);
        throw Error(detail?.error||'써니에게 연결할 수 없습니다.');
      }
      const reader=response.body.getReader();
      const decoder=new TextDecoder();
      let buffer='',reply='';
      try {
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          buffer+=decoder.decode(value,{stream:true});
          const lines=buffer.split('\n');
          buffer=lines.pop()||'';
          for(const line of lines){
            if(!line.startsWith('data:'))continue;
            const payload=line.slice(5).trim();
            if(!payload||payload==='[DONE]')continue;
            const chunk=JSON.parse(payload);
            const text=chunk.choices?.[0]?.delta?.content;
            if(typeof text==='string'&&text){reply+=text;updateReply(reply);}
          }
        }
      }finally{reader.releaseLock();}
      if(!reply)throw Error('답변을 받지 못했습니다. 다시 시도해 주세요.');
    }catch(caught){
      setMessages(rows=>rows.at(-1)?.content?rows:rows.slice(0,-1));
      setDraft(question);
      setError(caught instanceof Error?caught.message:'써니에게 연결할 수 없습니다.');
    }finally{setBusy(false);}
  }

  if(page==='hidden')return null;
  if(page==='home')return unread>0&&<section className="panel sunny-briefing-notice" aria-live="polite">
    <div><strong>써니가 알려드려요 · 새로운 소식 {unread}건</strong><p>{briefings[0]?.title}</p></div>
    <button className="button-primary" onClick={onOpen}>브리핑 보기</button>
  </section>;

  return <section className="sunny-assistant">
    <article className="panel">
      <h2>써니의 브리핑</h2>
      <p>새로 나온 공개 소식이 있으면 운영 현황에 알려드립니다.</p>
      {categories.map(([,topic])=>{
        const rows=briefings.filter(row=>row.topic===topic);
        return <div key={topic} className="sunny-topic"><h3>{topic}</h3>{rows.length?
          <ul>{rows.map((row,i)=><li key={row.title+i}><a href={row.url} target="_blank" rel="noopener noreferrer">{row.title} ↗</a></li>)}</ul>:
          <p>표시할 최신 자료가 없습니다.</p>}</div>;
      })}
    </article>
    <article className="panel">
      <div className="sunny-chat-head"><h2>써니와 대화</h2><button className="button-outline" disabled={busy||!messages.length} onClick={()=>{setMessages([]);setError('');setDraft('')}}>대화 초기화</button></div>
      <div className="sunny-conversation" role="log" aria-label="써니와의 대화">
        <p><strong>써니</strong> 안녕하세요. 뉴스의 핵심이나 오늘 할 일 정리를 도와드릴게요.</p>
        {messages.map((message,i)=><p key={i} data-speaker={message.role}><strong>{message.role==='user'?'나':'써니'}</strong> {message.content||'답변을 작성하고 있어요…'}</p>)}
        <div ref={end}/>
      </div>
      {error&&<p className="workflow-message" role="alert">{error}</p>}
      <form className="sunny-compose" onSubmit={send}>
        <textarea aria-label="써니에게 질문" maxLength={1800} rows={3} value={draft} onChange={event=>setDraft(event.target.value)} placeholder="써니에게 질문을 남겨보세요."/>
        <button type="submit" className="button-primary" disabled={busy||!draft.trim()}>{busy?'답변 중':'보내기'}</button>
      </form>
    </article>
  </section>;
}
