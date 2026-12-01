'use client';

import {useEffect,useMemo,useState} from 'react';

type WorkItem={id:string;date:string;title:string;note:string;done:boolean};
const storeKey='pharmcle-workboard-v1';
const dateKey=(year:number,month:number,day:number)=>`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
const todayKey=()=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const value=(type:string)=>parts.find(part=>part.type===type)?.value||'';return `${value('year')}-${value('month')}-${value('day')}`};

export default function WorkBoard(){
  const today=todayKey();
  const [view,setView]=useState(()=>{const [year,month]=todayKey().split('-').map(Number);return {year,month}});
  const [selected,setSelected]=useState(today);
  const [items,setItems]=useState<WorkItem[]>([]);
  const [loaded,setLoaded]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [title,setTitle]=useState('');
  const [note,setNote]=useState('');
  const [progressEditing,setProgressEditing]=useState<string|null>(null);
  const [progressOpen,setProgressOpen]=useState(false);
  const [progressTitle,setProgressTitle]=useState('');
  const [progressDate,setProgressDate]=useState(today);
  const [progressNote,setProgressNote]=useState('');
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(storeKey)||'[]');if(Array.isArray(saved))setItems(saved.filter((item):item is WorkItem=>Boolean(item&&typeof item.id==='string'&&typeof item.date==='string'&&typeof item.title==='string')).slice(0,500))}catch{}setLoaded(true)},[]);
  useEffect(()=>{if(loaded)localStorage.setItem(storeKey,JSON.stringify(items))},[items,loaded]);
  const changeMonth=(offset:number)=>{const date=new Date(view.year,view.month-1+offset,1);setView({year:date.getFullYear(),month:date.getMonth()+1})};
  const save=()=>{const clean=title.trim();if(!clean)return;if(editing){setItems(current=>current.map(item=>item.id===editing?{...item,date:selected,title:clean,note:note.trim()}:item))}else{setItems(current=>[{id:crypto.randomUUID(),date:selected,title:clean,note:note.trim(),done:false},...current])}setEditing(null);setTitle('');setNote('')};
  const edit=(item:WorkItem)=>{setSelected(item.date);const [year,month]=item.date.split('-').map(Number);setView({year,month});setTitle(item.title);setNote(item.note);setEditing(item.id)};
  const editProgress=(item:WorkItem)=>{setProgressEditing(item.id);setProgressTitle(item.title);setProgressDate(item.date);setProgressNote(item.note);setProgressOpen(true)};
  const clearProgress=()=>{setProgressEditing(null);setProgressTitle('');setProgressDate(todayKey());setProgressNote('');setProgressOpen(false)};
  const saveProgress=()=>{const clean=progressTitle.trim();if(!clean||!progressDate)return;if(progressEditing){setItems(current=>current.map(item=>item.id===progressEditing?{...item,title:clean,date:progressDate,note:progressNote.trim()}:item))}else{setItems(current=>[{id:crypto.randomUUID(),date:progressDate,title:clean,note:progressNote.trim(),done:false},...current])}clearProgress()};
  const remove=(id:string)=>{if(!window.confirm('이 업무를 삭제할까요?'))return;setItems(current=>current.filter(item=>item.id!==id));if(editing===id){setEditing(null);setTitle('');setNote('')}};
  const toggle=(id:string)=>setItems(current=>current.map(item=>item.id===id?{...item,done:!item.done}:item));
  const selectedItems=useMemo(()=>items.filter(item=>item.date===selected).sort((a,b)=>Number(a.done)-Number(b.done)),[items,selected]);
  const sorted=useMemo(()=>[...items].sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)||a.title.localeCompare(b.title)),[items]);
  const done=items.filter(item=>item.done).length;
  const days=new Date(view.year,view.month,0).getDate();
  const first=new Date(view.year,view.month-1,1).getDay();
  return <div className="workboard">
    <section className="panel work-calendar"><div className="work-head"><div><span className="eyebrow">SCHEDULE</span><h2>업무 일정</h2></div><div className="month-controls"><button onClick={()=>changeMonth(-1)} aria-label="이전 달">‹</button><strong>{view.year}년 {view.month}월</strong><button onClick={()=>changeMonth(1)} aria-label="다음 달">›</button></div></div>
      <div className="work-calendar-grid">{['일','월','화','수','목','금','토'].map(day=><b key={day}>{day}</b>)}{Array.from({length:first},(_,i)=><span key={`blank-${i}`} className="blank"/>)}{Array.from({length:days},(_,i)=>{const date=dateKey(view.year,view.month,i+1);const dayItems=items.filter(item=>item.date===date).sort((a,b)=>Number(a.done)-Number(b.done));const firstItem=dayItems[0];return <button key={date} className={[date===selected?'selected':'',date===today?'today':''].join(' ')} onClick={()=>{setSelected(date);setEditing(null);setTitle('');setNote('')}} aria-label={`${date} 업무 ${dayItems.length}개`}><span>{i+1}</span>{firstItem&&<small className="calendar-task" title={firstItem.title}>{Array.from(firstItem.title).slice(0,6).join('')}{Array.from(firstItem.title).length>6?'…':''}</small>}{dayItems.length>1&&<small className="calendar-more">외 {dayItems.length-1}건</small>}</button>})}</div>
      <div className="day-editor"><h3>{selected} 일정 {selectedItems.length}건</h3>{selectedItems.length?<div className="day-items">{selectedItems.map(item=><div key={item.id}><span className={item.done?'done':''}>{item.title}</span><button onClick={()=>edit(item)}>수정</button><button onClick={()=>remove(item.id)}>삭제</button></div>)}</div>:<p>선택한 날짜의 업무가 없습니다.</p>}<div className="work-form"><label>업무 제목<input value={title} onChange={event=>setTitle(event.target.value)} placeholder="업무 내용을 입력하세요" onKeyDown={event=>{if(event.key==='Enter')save()}}/></label><label>메모<textarea value={note} onChange={event=>setNote(event.target.value)} placeholder="추가 메모 (선택)" rows={2}/></label><div><button className="button-primary" onClick={save}>{editing?'수정 저장':'일정 추가'}</button>{editing&&<button className="button-outline" onClick={()=>{setEditing(null);setTitle('');setNote('')}}>취소</button>}</div></div></div>
    </section>
    <section className="panel work-progress"><div className="work-head"><div><span className="eyebrow">PROGRESS</span><h2>업무 진행표</h2></div><div className="progress-actions"><strong className="progress-number">{items.length?Math.round(done/items.length*100):0}% 완료</strong><button className="button-primary" onClick={()=>{clearProgress();setProgressOpen(true)}}>＋ 등록</button></div></div><div className="progress-track"><span style={{width:`${items.length?done/items.length*100:0}%`}}/></div><p className="work-count">전체 {items.length}건 · 진행 {items.length-done}건 · 완료 {done}건</p>{progressOpen&&<div className="progress-form"><label>업무 제목<input value={progressTitle} onChange={event=>setProgressTitle(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')saveProgress()}} placeholder="업무 제목" autoFocus/></label><label>업무 날짜<input type="date" value={progressDate} onChange={event=>setProgressDate(event.target.value)}/></label><label>메모<textarea value={progressNote} onChange={event=>setProgressNote(event.target.value)} rows={2} placeholder="메모 (선택)"/></label><div><button className="button-primary" onClick={saveProgress}>{progressEditing?'수정 저장':'등록'}</button><button className="button-outline" onClick={clearProgress}>취소</button></div></div>}{sorted.length?<div className="progress-list">{sorted.map(item=><div key={item.id} className={item.done?'done':''}><input type="checkbox" checked={item.done} onChange={()=>toggle(item.id)} aria-label={`${item.title} 완료`}/><div><strong>{item.title}</strong><small>{item.date}{item.note?` · ${item.note}`:''}</small></div><button onClick={()=>editProgress(item)} aria-label={`${item.title} 수정`}>수정</button><button onClick={()=>remove(item.id)} aria-label={`${item.title} 삭제`}>삭제</button></div>)}</div>:<div className="empty"><span>▣</span><h3>진행할 업무가 없습니다</h3><p>오른쪽 등록 버튼이나 달력에서 업무를 추가하세요.</p></div>}</section>
  </div>;
}
