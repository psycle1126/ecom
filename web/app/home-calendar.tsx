'use client';

import {useEffect,useState} from 'react';

export type HomeWorkItem={id:string;date:string;title:string;note:string;done:boolean};
const dateKey=(year:number,month:number,day:number)=>`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
const todayKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export default function HomeCalendar({items,onChange}:{items:HomeWorkItem[];onChange:(items:HomeWorkItem[])=>void}){
  const today=todayKey();
  const [view,setView]=useState(()=>{const [year,month]=todayKey().split('-').map(Number);return {year,month}});
  const [selected,setSelected]=useState(today);
  const [editing,setEditing]=useState<HomeWorkItem|null>(null);
  const [open,setOpen]=useState(false);
  const [formDate,setFormDate]=useState(today);
  const [title,setTitle]=useState('');
  const [note,setNote]=useState('');
  const [done,setDone]=useState(false);
  const days=new Date(view.year,view.month,0).getDate();
  const first=new Date(view.year,view.month-1,1).getDay();
  const selectedItems=items.filter(item=>item.date===selected).sort((a,b)=>Number(a.done)-Number(b.done));
  const moveMonth=(offset:number)=>{const date=new Date(view.year,view.month-1+offset,1);setView({year:date.getFullYear(),month:date.getMonth()+1});setSelected(dateKey(date.getFullYear(),date.getMonth()+1,1))};
  const add=()=>{setEditing(null);setFormDate(selected);setTitle('');setNote('');setDone(false);setOpen(true)};
  const edit=(item:HomeWorkItem)=>{setEditing(item);setFormDate(item.date);setTitle(item.title);setNote(item.note);setDone(item.done);setOpen(true)};
  const save=()=>{const clean=title.trim();if(!clean||!formDate)return;const next=editing?items.map(item=>item.id===editing.id?{...item,date:formDate,title:clean,note:note.trim(),done}:item):[{id:crypto.randomUUID(),date:formDate,title:clean,note:note.trim(),done},...items];onChange(next);setSelected(formDate);const [year,month]=formDate.split('-').map(Number);setView({year,month});setOpen(false)};
  useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[open]);
  return <section className="dash-card calendar-card home-calendar"><div className="dash-card-head"><div><h2>업무 캘린더</h2><p>{view.year}년 {view.month}월</p></div><div className="home-calendar-nav"><button onClick={()=>moveMonth(-1)} aria-label="이전 달">‹</button><button onClick={()=>moveMonth(1)} aria-label="다음 달">›</button></div></div>
    <div className="calendar-grid">{['일','월','화','수','목','금','토'].map(day=><b key={day}>{day}</b>)}{Array.from({length:first},(_,index)=><span key={`blank-${index}`}/>)}{Array.from({length:days},(_,index)=>{const date=dateKey(view.year,view.month,index+1),count=items.filter(item=>item.date===date).length;return <button key={date} className={[date===today?'today':'',date===selected?'selected':'',count?'has-work':''].join(' ')} onClick={()=>setSelected(date)} aria-label={`${date} 업무 ${count}건`} aria-pressed={date===selected}><span>{index+1}</span>{count>0&&<small>{count}건</small>}</button>})}</div>
    <div className="home-calendar-agenda"><div><strong>{selected} · 업무 {selectedItems.length}건</strong><button onClick={add}>＋ 추가 등록</button></div>{selectedItems.length?<ul>{selectedItems.map(item=><li key={item.id}><span className={item.done?'done':''} title={item.note?`${item.title} · ${item.note}`:item.title}>{item.title}{item.note&&<small>{item.note}</small>}</span><button onClick={()=>edit(item)}>수정</button></li>)}</ul>:<p>등록된 업무가 없습니다.</p>}</div>
    {open&&<div className="sales-modal-backdrop" onClick={()=>setOpen(false)}><div className="sales-modal home-calendar-modal" role="dialog" aria-modal="true" aria-label={editing?'업무 수정':'업무 추가 등록'} onClick={event=>event.stopPropagation()}><div className="sales-modal-head"><h2>{editing?'업무 수정':'업무 추가 등록'}</h2><button onClick={()=>setOpen(false)} aria-label="닫기">×</button></div><label>업무 날짜<input type="date" value={formDate} onChange={event=>setFormDate(event.target.value)}/></label><label>업무 제목<input value={title} onChange={event=>setTitle(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')save()}} placeholder="업무 제목을 입력하세요" autoFocus/></label><label>메모<textarea value={note} onChange={event=>setNote(event.target.value)} rows={3} placeholder="추가 내용 (선택)"/></label><label className="home-calendar-done"><input type="checkbox" checked={done} onChange={event=>setDone(event.target.checked)}/> 완료</label><div className="home-calendar-modal-actions"><button onClick={()=>setOpen(false)}>취소</button><button className="button-primary" onClick={save} disabled={!title.trim()||!formDate}>저장</button></div></div></div>}
  </section>;
}
