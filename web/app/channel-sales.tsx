'use client';
import {useEffect,useMemo,useState} from 'react';

type Period='today'|'week'|'month'|'lastMonth';
type Row={channel:string;records:number;supply:number};
const periods:{key:Period;label:string}[]=[{key:'today',label:'오늘'},{key:'week',label:'최근 7일'},{key:'month',label:'이번 달'},{key:'lastMonth',label:'지난달'}];
const colors:Record<string,string>={
  '네이버 스마트스토어':'#10a781','쿠팡':'#3680d4','SSG닷컴':'#875bd1','11번가':'#e69a34',
  '롯데온·롯데쇼핑':'#d05c6a','지마켓':'#60a9b5','옥션':'#a681c3','알리익스프레스':'#e77d49',
  '잡스몰':'#5d8c5f','잡스프로(B2B)':'#436c93',
};
const won=(value:number)=>`${Math.round(Number(value)||0).toLocaleString('ko-KR')}원`;

export default function ChannelSales(){
  const [period,setPeriod]=useState<Period>('month');
  const [rows,setRows]=useState<Row[]>([]);
  const [total,setTotal]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [page,setPage]=useState(0);
  useEffect(()=>{const controller=new AbortController();setLoading(true);setError(false);fetch(`/api/sales?kind=channels&period=${period}`,{signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{setRows(data.rows||[]);setTotal(Number(data.total||0))}).catch(()=>{if(!controller.signal.aborted)setError(true)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});return()=>controller.abort()},[period]);
  const positive=useMemo(()=>rows.reduce((sum,row)=>sum+Math.max(0,Number(row.supply)||0),0),[rows]);
  const pageCount=Math.max(1,Math.ceil(rows.length/5));
  const visibleRows=rows.slice(page*5,page*5+5);
  const ring=useMemo(()=>{if(!positive)return 'conic-gradient(var(--line) 0 100%)';let position=0;return `conic-gradient(${rows.filter(row=>Number(row.supply)>0).map(row=>{const start=position;position+=Number(row.supply)/positive*100;return `${colors[row.channel]||'#9aa8b4'} ${start}% ${position}%`}).join(',')})`},[rows,positive]);
  return <section className="dash-card channel-sales-card"><div className="dash-card-head"><div><h2>쇼핑몰별 매출</h2><p>ERP 거래처명 기준 · 공급가액</p></div></div><div className="channel-sales-periods" role="group" aria-label="쇼핑몰 매출 기간">{periods.map(p=><button key={p.key} className={period===p.key?'active':''} aria-pressed={period===p.key} onClick={()=>{setPeriod(p.key);setPage(0)}}>{p.label}</button>)}</div>
    {error?<div className="sales-widget-empty" role="status">쇼핑몰 매출을 불러오지 못했습니다.</div>:<div className={`channel-sales-content${loading?' loading':''}`}><div className="channel-sales-ring" style={{background:ring}} role="img" aria-label="쇼핑몰별 매출 비중"><div><small>선택 기간 합계</small><strong>{won(total)}</strong></div></div><div className="channel-sales-table"><div className="channel-sales-list">{rows.length?visibleRows.map(row=><div key={row.channel} className="channel-sales-row"><span className="channel-sales-dot" style={{background:colors[row.channel]||'#9aa8b4'}}/><span className="channel-sales-name" title={row.channel}>{row.channel}</span><strong>{won(row.supply)}</strong><small>{total>0?`${(Number(row.supply)/total*100).toFixed(1)}%`:'—'}</small></div>):<p>해당 기간 판매자료가 없습니다.</p>}</div>{rows.length>5&&<div className="channel-sales-pager"><span>사이트 {page*5+1}–{Math.min((page+1)*5,rows.length)} / {rows.length}</span><div><button onClick={()=>setPage(value=>Math.max(0,value-1))} disabled={page===0} aria-label="이전 5개 사이트">‹</button><strong>{page+1} / {pageCount}</strong><button onClick={()=>setPage(value=>Math.min(pageCount-1,value+1))} disabled={page===pageCount-1} aria-label="다음 5개 사이트">›</button></div></div>}</div></div>}
    <p className="channel-sales-note">쇼핑몰을 확인할 수 없는 ERP 판매행은 표시용 집계에서 잡스프로(B2B)에 합산합니다. 원본 거래처·유통 정보는 유지됩니다.</p>
  </section>;
}
