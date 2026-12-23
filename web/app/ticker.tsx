'use client';

import {useEffect,useLayoutEffect,useRef,useState} from 'react';

type Item={title:string;url:string};
type Data={news:Item[];trends:Item[];finance:Item[];weather:{temperature:number;condition:string;location:string}|null;updatedAt:string;sources:Record<string,string>};
const initial:Data={news:[],trends:[],finance:[],weather:null,updatedAt:'',sources:{}};

function MovingItems({items}:{items:Item[]}){
  const first=useRef<HTMLSpanElement|null>(null);const [duration,setDuration]=useState(30);
  useLayoutEffect(()=>{const node=first.current;if(!node)return;const measure=()=>setDuration(Math.max(18,(node.getBoundingClientRect().width+30)/26));measure();const observer=new ResizeObserver(measure);observer.observe(node);return()=>observer.disconnect()},[items]);
  const render=(duplicate:boolean)=>items.map((item,i)=><a href={item.url} target="_blank" rel="noopener noreferrer" key={`${duplicate?'copy':'item'}-${i}-${item.title}`} tabIndex={duplicate?-1:undefined}><b>{i+1}</b> {item.title}</a>);
  return <div className="ticker-track" style={{animationDuration:`${duration}s`}}><span ref={first} className="ticker-items">{render(false)}</span><span className="ticker-items" aria-hidden="true">{render(true)}</span></div>;
}

export default function Ticker(){
  const [data,setData]=useState<Data>(initial);
  useEffect(()=>{
    const refresh=()=>fetch('/api/headlines').then(r=>r.ok?r.json():Promise.reject()).then(setData).catch(()=>{});
    refresh();const feeds=setInterval(refresh,15*60_000);
    return ()=>clearInterval(feeds);
  },[]);
  const groups=[
    {label:'오늘의 뉴스',items:data.news,source:data.sources.news||'뉴스 연결 중'},
    {label:'검색 트렌드',items:data.trends,source:data.sources.trends||'트렌드 연결 중'},
    {label:'환율 / 증시',items:data.finance,source:data.sources.finance||'환율 연결 중'},
  ];
  return <div className="ticker-bar" aria-label="오늘의 정보">
    {groups.map(group=><div className="ticker-group" key={group.label} title={group.source}><span className="ticker-label">{group.label}</span><div className="ticker-window">{group.items.length?<MovingItems items={group.items}/>:<span className="ticker-pending">자료 연결 중 · 제공처 확인</span>}</div></div>)}
  </div>;
}

function weatherIcon(condition:string){
  if(/눈/.test(condition))return '❄';
  if(/비|소나기/.test(condition))return '☂';
  if(/구름|흐림/.test(condition))return '☁';
  if(/맑음|화창/.test(condition))return '☀';
  return '◌';
}

export function ClockWeather(){
  const [now,setNow]=useState<Date|null>(null);
  const [weather,setWeather]=useState<Data['weather']>(null);
  useEffect(()=>{
    const tick=()=>setNow(new Date());
    const refresh=()=>fetch('/api/headlines').then(r=>r.ok?r.json():Promise.reject()).then((data:Data)=>setWeather(data.weather)).catch(()=>{});
    tick();refresh();const clock=setInterval(tick,1_000),feed=setInterval(refresh,15*60_000);
    return ()=>{clearInterval(clock);clearInterval(feed)};
  },[]);
  const date=now?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now):'날짜 확인 중';
  const weekday=now?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',weekday:'short'}).format(now):'';
  const time=now?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(now):'--:--:--';
  return <div className="side-clock-weather"><div className="side-clock"><strong>{time}</strong><span>{date} ({weekday})</span></div><div className="side-weather"><span aria-hidden="true" className="weather-icon">{weather?weatherIcon(weather.condition):'◌'}</span><span>{weather?`${weather.location} · ${weather.condition} ${weather.temperature}°C`:'개포동 날씨 확인 중'}</span></div></div>;
}
