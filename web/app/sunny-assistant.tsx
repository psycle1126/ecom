'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {createPortal} from 'react-dom';
import SunnyNotifications from './sunny-notifications';

type Headline = {title:string; url:string; topic:string};
type Message = {role:'user'|'assistant'; content:string; time:string};
const categories = [['news','뉴스'],['trends','검색 트렌드'],['finance','환율·증시']] as const;
const seenKey = 'pharmcle-sunny-seen-headlines-v1';
const timeNow = () => new Intl.DateTimeFormat('ko-KR',{hour:'numeric',minute:'2-digit'}).format(new Date());
const starters = ['오늘 뉴스 요약해 줘', '오늘 할 일 정리해 줘'];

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

export default function SunnyAssistant({page,onOpen,theme,chatOpen,onChatClose}:{
  page:'home'|'assistant'|'hidden';onOpen:()=>void;theme:'light'|'dark';chatOpen:boolean;onChatClose:()=>void;
}) {
  const [briefings,setBriefings] = useState<Headline[]>([]);
  const [unread,setUnread] = useState(0);
  const [messages,setMessages] = useState<Message[]>([]);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [topic,setTopic] = useState<string>(categories[0][1]);
  const end = useRef<HTMLDivElement>(null);
  const compose = useRef<HTMLTextAreaElement>(null);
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

  useEffect(()=>{ if(messages.length)end.current?.scrollIntoView({block:'nearest'}); },[messages,page,chatOpen]);
  useEffect(()=>{if(chatOpen)compose.current?.focus({preventScroll:true});},[chatOpen]);

  function updateReply(reply:string) {
    setMessages(rows=>[...rows.slice(0,-1),{role:'assistant',content:reply,time:timeNow()}]);
  }

  function closeChat() {
    onChatClose();
    document.getElementById('sunny-chat-trigger')?.focus({preventScroll:true});
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question=draft.trim();
    if(!question||busy)return;
    setError('');
    setBusy(true);
    setDraft('');
    const next: Message[]=messages.concat({role:'user',content:question,time:timeNow()}).slice(-80);
    const context=next.slice(-8).map(({role,content})=>({role,content}));
    setMessages([...next,{role:'assistant',content:'',time:''}]);
    try {
      const response=await fetch('/api/sunny',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:context,headlines:briefings.slice(0,12).map(row=>row.topic+' · '+row.title)})});
      const job=await response.json();
      if(!response.ok)throw Error(job.error||'써니에게 연결할 수 없습니다.');
      let reply=job.reply;
      for(let attempt=0; job.id&&!reply&&attempt<80; attempt++){
        await new Promise(resolve=>setTimeout(resolve,1500));
        const check=await fetch('/api/sunny?id='+encodeURIComponent(job.id),{cache:'no-store',signal:AbortSignal.timeout(10000)});
        const result=await check.json();
        if(!check.ok)throw Error(result.error||'써니에게 연결할 수 없습니다.');
        reply=result.reply;
      }
      if(!reply)throw Error('답변을 받지 못했습니다. 다시 시도해 주세요.');
      updateReply(reply);
    }catch(caught){
      setMessages(rows=>rows.slice(0,-2));
      setDraft(question);
      setError(caught instanceof Error?caught.message:'써니에게 연결할 수 없습니다.');
    }finally{setBusy(false);}
  }

  const chat = <article className={`sunny-chat-card ${chatOpen?'sunny-floating-chat':''}`}
      id={chatOpen?'sunny-floating-chat':undefined} data-theme={theme}
      role={chatOpen?'dialog':undefined} aria-labelledby="sunny-chat-title"
      onKeyDown={event=>{if(chatOpen&&event.key==='Escape'){event.stopPropagation();closeChat()}}}>
      <header className="sunny-chat-head">
        <span className="sunny-avatar" aria-hidden="true"/>
        <div><h2 id="sunny-chat-title">써니와 대화</h2><span>개인 비서</span></div>
        <div className="sunny-chat-actions">
          {chatOpen&&page!=='assistant'&&<button type="button" onClick={onOpen}>브리핑</button>}
          {!!messages.length&&<button type="button" disabled={busy} aria-label="대화 초기화" title="대화 초기화" onClick={()=>{setMessages([]);setError('');setDraft('')}}>↺</button>}
          {chatOpen&&<button type="button" onClick={closeChat} aria-label="써니 채팅방 닫기">×</button>}
        </div>
      </header>
      <div className="sunny-conversation" role="log" aria-label="써니와의 대화">
        <div className="sunny-message" data-speaker="assistant">
          <span className="sunny-avatar sunny-avatar-message" aria-hidden="true"/>
          <div><strong>써니</strong><p>안녕하세요! 오늘 뉴스나 할 일, 뭐든 편하게 물어보세요.</p></div>
        </div>
        {messages.map((message,i)=><div key={i} className="sunny-message" data-speaker={message.role}>
          {message.role==='assistant'&&<span className="sunny-avatar sunny-avatar-message" aria-hidden="true"/>}
          <div><strong>{message.role==='user'?'나':'써니'}</strong>
            <p>{message.content||'답변을 작성하고 있어요…'}</p>
          </div>
          {message.time&&<small>{message.time}</small>}
        </div>)}
        <div ref={end}/>
      </div>
      {!messages.length&&<div className="sunny-starters">{starters.map(question=><button type="button" key={question}
        onClick={()=>{setDraft(question);compose.current?.focus()}}>{question}</button>)}</div>}
      {error&&<p className="sunny-chat-error" role="alert">{error}</p>}
      <form className="sunny-compose" onSubmit={send}>
        <textarea ref={compose} aria-label="써니에게 질문" maxLength={1800} rows={2} value={draft}
          onChange={event=>setDraft(event.target.value)} placeholder="메시지를 입력하세요"
          onKeyDown={event=>{
            if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing&&event.keyCode!==229){
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}/>
        <button type="submit" disabled={busy||!draft.trim()}>{busy?'답변 중':'보내기'}</button>
      </form>
    </article>;

  const visibleBriefings=briefings.filter(row=>row.topic===topic);
  return <>
    {page==='home'&&unread>0&&<section className="panel sunny-briefing-notice" aria-live="polite">
      <span className="sunny-avatar" aria-hidden="true"/>
      <div><strong>써니가 알려드려요 · 새로운 소식 {unread}건</strong><p>{briefings[0]?.title}</p></div>
      <button className="button-primary" onClick={onOpen}>브리핑 보기</button>
    </section>}
    {page==='assistant'&&<section className="sunny-assistant" data-theme={theme}>
      <article className="sunny-briefing">
        <header className="sunny-hero">
          <div><h2>써니의 브리핑</h2><p>오늘의 뉴스와 관심 이슈</p></div>
          <span className="sunny-avatar sunny-hero-avatar" role="img" aria-label="써니 캐릭터"/>
        </header>
        <div className="sunny-briefing-body">
          <div className="sunny-topic-tabs" role="group" aria-label="브리핑 분류">
            {categories.map(([,name])=><button type="button" key={name} aria-pressed={topic===name} onClick={()=>setTopic(name)}>{name}</button>)}
          </div>
          {visibleBriefings.length?<ul className="sunny-headlines">{visibleBriefings.map((row,i)=><li key={row.title+i}>
            <a href={row.url} target="_blank" rel="noopener noreferrer"><span>{row.title}</span><span aria-hidden="true">↗</span></a>
          </li>)}</ul>:<p className="sunny-empty">표시할 최신 자료가 없습니다.</p>}
          <SunnyNotifications/>
        </div>
      </article>
      {!chatOpen&&chat}
    </section>}
    {chatOpen&&createPortal(chat,document.body)}
  </>;
}
