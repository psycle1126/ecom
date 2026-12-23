'use client';

import {useEffect,useMemo,useState} from 'react';

type Period='today'|'week'|'month'|'lastMonth'|'quarter'|'year';
type ChartRow={label:string;supply:number;records:number};
type RankRow={name:string;quantity:number;supply:number;profit:number|null};
type SearchRow={distribution:string;customer:string;product_name:string;quantity:number;supply:number;records:number};
type DetailRow={sale_date:string;distribution:string;customer:string;product_name:string;quantity:number;supply:number};
type CompanyRow={customer:string;quantity:number;supply:number;records:number};
type RecentSale={sale_date:string;distribution:string;customer:string;product_name:string;quantity:number;supply:number};
const periods:{key:Period;label:string}[]=[{key:'today',label:'오늘'},{key:'week',label:'최근 7일'},{key:'month',label:'이번 달'},{key:'lastMonth',label:'지난달'},{key:'quarter',label:'최근 3개월'},{key:'year',label:'1년'}];
const won=(value:number)=>`${Math.round(Number(value)||0).toLocaleString('ko-KR')}원`;
const count=(value:number)=>Number(value||0).toLocaleString('ko-KR');
const query=(kind:string,period:Period,filters?:{distribution:string;customer:string;product:string},page=1,term='')=>{
  const params=new URLSearchParams({kind,period,page:String(page)});
  if(term.trim())params.set('q',term.trim());
  if(filters)Object.entries(filters).forEach(([key,value])=>{if(value.trim())params.set(key,value.trim())});
  return `/api/sales?${params}`;
};
async function responseJson(response:Response){
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||`매출 자료 요청 실패 (${response.status})`);
  return data;
}
function PeriodButtons({value,onChange}:{value:Period;onChange:(period:Period)=>void}){
  return <div className="sales-periods" role="group" aria-label="조회 기간">{periods.map(period=><button key={period.key} className={value===period.key?'active':''} onClick={()=>onChange(period.key)} aria-pressed={value===period.key}>{period.label}</button>)}</div>;
}

export default function SalesWidgets(){
  const [chartPeriod,setChartPeriod]=useState<Period>('week');
  const [rankPeriod,setRankPeriod]=useState<Period>('week');
  const [rankDraft,setRankDraft]=useState('');
  const [rankSearch,setRankSearch]=useState('');
  const [searchPeriod,setSearchPeriod]=useState<Period>('year');
  const [chart,setChart]=useState<ChartRow[]>([]);
  const [ranking,setRanking]=useState<RankRow[]>([]);
  const [priceRanking,setPriceRanking]=useState<RankRow[]>([]);
  const [rankProduct,setRankProduct]=useState('');
  const [customers,setCustomers]=useState<{customer:string;quantity:number;supply:number;profit:number|null}[]>([]);
  const [companies,setCompanies]=useState<CompanyRow[]>([]);
  const [recentPage,setRecentPage]=useState(1);
  const [companyPage,setCompanyPage]=useState(1);
  const [recentSales,setRecentSales]=useState<RecentSale[]>([]);
  const [salesSync,setSalesSync]=useState<{finished_at:string;rows_imported:string}|null>(null);
  const [recentReload,setRecentReload]=useState(0);
  const [autoRefresh,setAutoRefresh]=useState(0);
  const [selectedCompany,setSelectedCompany]=useState('');
  const [companyDetail,setCompanyDetail]=useState<DetailRow[]>([]);
  const [companyLoading,setCompanyLoading]=useState(false);
  const [filters,setFilters]=useState({distribution:'',customer:'',product:''});
  const [search,setSearch]=useState<SearchRow[]>([]);
  const [detail,setDetail]=useState<DetailRow[]>([]);
  const [detailPage,setDetailPage]=useState(1);
  const [detailOpen,setDetailOpen]=useState(false);
  const [loading,setLoading]=useState({chart:true,rank:true,search:false,detail:false});
  const [error,setError]=useState('');
  useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)setAutoRefresh(value=>value+1)},300000);return()=>clearInterval(timer)},[]);
  useEffect(()=>{const controller=new AbortController();setLoading(current=>({...current,chart:true}));setError('');fetch(query('chart',chartPeriod),{signal:controller.signal}).then(responseJson).then(data=>setChart(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'차트 자료를 불러오지 못했습니다.')}).finally(()=>{if(!controller.signal.aborted)setLoading(current=>({...current,chart:false}))});return ()=>controller.abort()},[chartPeriod,autoRefresh]);
  useEffect(()=>{const controller=new AbortController();setLoading(current=>({...current,rank:true}));setError('');fetch(query('ranking',rankPeriod,undefined,1,rankSearch),{signal:controller.signal}).then(responseJson).then(data=>setRanking(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'순위 자료를 불러오지 못했습니다.')}).finally(()=>{if(!controller.signal.aborted)setLoading(current=>({...current,rank:false}))});return ()=>controller.abort()},[rankPeriod,rankSearch,autoRefresh]);
  useEffect(()=>{setCompanyPage(1);const controller=new AbortController();fetch(query('company_ranking',rankPeriod),{signal:controller.signal}).then(responseJson).then(data=>setCompanies(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'업체별 매출 자료를 불러오지 못했습니다.')});return()=>controller.abort()},[rankPeriod,autoRefresh]);
  useEffect(()=>{const controller=new AbortController();fetch(query('price_ranking',rankPeriod,undefined,1,rankSearch),{signal:controller.signal}).then(responseJson).then(d=>setPriceRanking(d.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'판매가 순위 자료를 불러오지 못했습니다.')});return()=>controller.abort()},[rankPeriod,rankSearch,autoRefresh]);
  useEffect(()=>{const controller=new AbortController();const load=()=>{if(document.hidden)return;fetch(query('recent_sales','year'),{signal:controller.signal,cache:'no-store'}).then(responseJson).then(d=>{setRecentSales(d.rows||[]);setSalesSync(d.lastSalesSync||null)}).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'최근 ERP 판매자료를 불러오지 못했습니다.')})};load();const timer=setInterval(load,300000);return()=>{controller.abort();clearInterval(timer)}},[recentReload]);
  useEffect(()=>{if(!rankProduct)return;const controller=new AbortController();const params=new URLSearchParams({kind:'customer_breakdown',period:rankPeriod,product:rankProduct});fetch(`/api/sales?${params}`,{signal:controller.signal}).then(responseJson).then(d=>setCustomers(d.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'거래처 판매 내역을 불러오지 못했습니다.')});return()=>controller.abort()},[rankProduct,rankPeriod,autoRefresh]);
  const hasFilter=Object.values(filters).some(value=>value.trim());
  useEffect(()=>{if(!hasFilter){setSearch([]);setLoading(current=>({...current,search:false}));return}const controller=new AbortController();setLoading(current=>({...current,search:true}));const timer=setTimeout(()=>{fetch(query('search',searchPeriod,filters),{signal:controller.signal}).then(responseJson).then(data=>setSearch(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'검색 자료를 불러오지 못했습니다.')}).finally(()=>{if(!controller.signal.aborted)setLoading(current=>({...current,search:false}))})},250);return ()=>{clearTimeout(timer);controller.abort()}},[filters.distribution,filters.customer,filters.product,searchPeriod,hasFilter,autoRefresh]);
  useEffect(()=>{if(!detailOpen)return;const controller=new AbortController();setLoading(current=>({...current,detail:true}));fetch(query('detail',searchPeriod,filters,detailPage),{signal:controller.signal}).then(responseJson).then(data=>setDetail(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'상세 자료를 불러오지 못했습니다.')}).finally(()=>{if(!controller.signal.aborted)setLoading(current=>({...current,detail:false}))});return ()=>controller.abort()},[detailOpen,detailPage,searchPeriod,filters.distribution,filters.customer,filters.product,autoRefresh]);
  useEffect(()=>{if(!selectedCompany)return;const controller=new AbortController();setCompanyLoading(true);fetch(query('company_detail',rankPeriod,{distribution:'',customer:selectedCompany,product:''}),{signal:controller.signal}).then(responseJson).then(data=>setCompanyDetail(data.rows||[])).catch(error=>{if(!controller.signal.aborted)setError(error instanceof Error?error.message:'업체별 주문 내역을 불러오지 못했습니다.')}).finally(()=>{if(!controller.signal.aborted)setCompanyLoading(false)});return()=>controller.abort()},[selectedCompany,rankPeriod,autoRefresh]);
  useEffect(()=>{if(!detailOpen&&!selectedCompany&&!rankProduct)return;const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'){setDetailOpen(false);setSelectedCompany('');setRankProduct('')}};window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey)},[detailOpen,selectedCompany,rankProduct]);
  useEffect(()=>{if(!rankProduct&&!detailOpen&&!selectedCompany)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous}},[rankProduct,detailOpen,selectedCompany]);
  const max=useMemo(()=>Math.max(1,...chart.map(row=>Number(row.supply)||0)),[chart]);
  const total=useMemo(()=>chart.reduce((sum,row)=>sum+Number(row.supply||0),0),[chart]);
  const totalRecords=useMemo(()=>chart.reduce((sum,row)=>sum+Number(row.records||0),0),[chart]);
  const maxRecords=useMemo(()=>Math.max(1,...chart.map(row=>Number(row.records)||0)),[chart]);
  const recordPoints=useMemo(()=>chart.map((row,index)=>{const x=chart.length<2?50:index/(chart.length-1)*100;const y=88-(Number(row.records||0)/maxRecords*72);return x+','+y}).join(' '),[chart,maxRecords]);
  return <>
    {error&&<p className="sales-error" role="alert">{error}</p>}
    <section className="dash-card sales-chart-card"><div className="sales-widget-head"><div><h2>주문 · 매출 추이</h2><p>ERP 공급가액과 판매 원본 행수 · 쇼핑몰 방문 통계는 API 연결 전</p></div><PeriodButtons value={chartPeriod} onChange={setChartPeriod}/></div>
      {chart.length?<div key={`chart-${chartPeriod}-${chart.map(row=>row.supply).join('-')}`} className={`sales-flow-panel${loading.chart?' sales-flow-loading':''}`}><div className="sales-chart-total"><span>선택 기간 공급가액</span><strong>{won(total)}</strong></div><div className="sales-chart-bars" role="img" aria-label="막대는 공급가액, 붉은 선은 ERP 판매 원본 행수">{chart.map(row=><div className="sales-bar-cell" key={row.label} title={row.label+' · 공급가액 '+won(row.supply)+' · ERP 판매 원본 '+count(row.records)+'행' }><div className="sales-bar-track"><span style={{height:Math.max(5,Number(row.supply)/max*100)+'%'}}/></div><small>{row.label.slice(5)}</small></div>)}<svg className="sales-record-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={recordPoints}/></svg></div><div className="sales-chart-legend"><span><i className="legend-supply"/>ERP 공급가액</span><span><i className="legend-records"/>ERP 판매 원본 행수</span></div></div>:<div className="sales-widget-empty">{loading.chart?'매출 자료를 불러오는 중입니다.':'해당 기간의 판매자료가 없습니다.'}</div>}
    </section>
    <section className="sales-summary-grid" aria-label="매출 분석 요약"><article><span>공급가액</span><strong>{won(total)}</strong><small>선택 기간 ERP 판매자료</small></article><article><span>판매 원본</span><strong>{count(totalRecords)}행</strong><small>선택 기간 판매자료 행수</small></article><article><span>방문 · 페이지뷰</span><strong>연동 대기</strong><small>고도몰 · 카페24 분석 데이터 미연결</small></article></section>
    <div className="sales-source-pair">
     <section className="dash-card sales-recent-card"><div className="sales-widget-head"><div><h2>최근 업데이트된 ERP 판매 원본</h2><p>최신 동기화 {salesSync?new Date(salesSync.finished_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+count(Number(salesSync.rows_imported))+'행':'확인 중'}</p></div><button className="sales-recent-refresh" onClick={()=>{setRecentPage(1);setRecentReload(value=>value+1)}}>새로고침</button></div>
      {recentSales.length?<div className="sales-source-list">{recentSales.slice((recentPage-1)*10,recentPage*10).map((row,index)=><article className="sales-source-row" key={row.sale_date+row.customer+index}><b className="sales-company-rank">{(recentPage-1)*10+index+1}</b><div className="sales-company-main"><strong>{row.customer||'거래처 미기재'}</strong><small>{row.product_name||'품목명 미기재'}</small><small>{row.sale_date} · {row.distribution||'유통 미기재'} · {count(row.quantity)}개</small></div><strong>{won(row.supply)}</strong></article>)}</div>:<div className="sales-widget-empty">ERP 판매 원본을 불러오지 못했습니다.</div>}
      {recentSales.length>10&&<div className="source-pager" aria-label="ERP 원본 페이지">{Array.from({length:Math.ceil(recentSales.length/10)},(_,i)=><button key={i+1} className={recentPage===i+1?'active':''} onClick={()=>setRecentPage(i+1)}>{i+1}</button>)}</div>}
    </section>
    <section className="dash-card sales-company-card"><div className="sales-widget-head"><div><h2>업체별 매출 순위</h2><p>공급가액 기준 · 업체명을 눌러 기간 품목 내역 확인</p></div><PeriodButtons value={rankPeriod} onChange={setRankPeriod}/></div>
       {companies.length?<div className="sales-company-list">{companies.slice((companyPage-1)*10,companyPage*10).map((row,index)=><article key={row.customer+index} className="sales-company-row"><b className="sales-company-rank">{(companyPage-1)*10+index+1}</b><div className="sales-company-main"><button onClick={()=>{setSelectedCompany(row.customer);setCompanyDetail([])}}>{row.customer}</button><small>{count(row.records)}건 · 총 수량 {count(row.quantity)}</small></div><strong>{won(row.supply)}</strong><button className="sales-company-open" onClick={()=>{setSelectedCompany(row.customer);setCompanyDetail([])}} aria-label={row.customer+' 상세 내역'}>↗</button></article>)}</div>:<div className="sales-widget-empty">{loading.rank?'업체별 매출 순위를 불러오는 중입니다.':'선택 기간의 업체별 자료가 없습니다.'}</div>}
       {companies.length>10&&<div className="source-pager" aria-label="업체별 순위 페이지">{Array.from({length:Math.ceil(companies.length/10)},(_,i)=><button key={i+1} className={companyPage===i+1?'active':''} onClick={()=>setCompanyPage(i+1)}>{i+1}</button>)}</div>}
     </section></div>
<section className="dash-card sales-ranking-card"><div className="sales-widget-head"><div><h2>상품별 판매 순위 TOP 8</h2><p>기간별 매출 원장 기준 · 상위 8개 상품 · 상품명을 눌러 업체별 내역 확인</p></div><PeriodButtons value={rankPeriod} onChange={setRankPeriod}/></div>
      <form className="sales-product-search" onSubmit={event=>{event.preventDefault();setRankSearch(rankDraft.trim())}}><input value={rankDraft} onChange={event=>setRankDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();setRankSearch(rankDraft.trim())}}} placeholder="상품명 검색" aria-label="상품명 검색"/><button type="submit">검색</button>{rankSearch&&<button type="button" className="sales-search-clear" onClick={()=>{setRankDraft('');setRankSearch('')}}>초기화</button>}</form>
      <div className="ranking-pair">{[{title:'판매량 순위 TOP 8',rows:ranking,key:'quantity'},{title:'매출액 순위 TOP 8',rows:priceRanking,key:'supply'}].map(group=><div className="ranking-half" key={group.key}><h3>{group.title}</h3><div className="rank-compact-head"><span>순위</span><span>품목명</span><span>수량</span><span>판매가</span><span>이익률</span></div>{group.rows.length?<div className="rank-compact-list">{group.rows.slice(0,8).map((row,index)=><div key={`${group.key}-${row.name}`}><b>{index+1}</b><button title="거래처별 판매 내역 보기" onClick={()=>{setRankProduct(row.name);setCustomers([])}}>{row.name}</button><span>{count(row.quantity)}</span><strong>{won(row.supply)}</strong><small>{row.profit==null||!Number(row.supply)?'원가 미확인':`${(Number(row.profit)/Number(row.supply)*100).toFixed(1)}%`}</small></div>)}</div>:<div className="sales-widget-empty">{loading.rank?'순위를 불러오는 중입니다.':'검색 결과 또는 해당 기간 판매자료가 없습니다.'}</div>}</div>)}</div>
    </section>
    <section className="dash-card sales-search-card"><div className="sales-widget-head"><div><h2>판매자료 바로 검색</h2><p>유통·거래처·품목명 중 하나만 입력해도 검색합니다. 공급가액 상위 5개를 표시합니다.</p></div><PeriodButtons value={searchPeriod} onChange={period=>{setSearchPeriod(period);setDetailOpen(false)}}/></div>
      <div className="sales-search-fields"><label>유통<input value={filters.distribution} onChange={event=>setFilters(current=>({...current,distribution:event.target.value}))} placeholder="유통 검색"/></label><label>거래처<input value={filters.customer} onChange={event=>setFilters(current=>({...current,customer:event.target.value}))} placeholder="거래처 검색"/></label><label>품목명<input value={filters.product} onChange={event=>setFilters(current=>({...current,product:event.target.value}))} placeholder="품목명 검색"/></label></div>
      {search.length?<div key={`search-${searchPeriod}-${search.map(row=>`${row.product_name}:${row.supply}`).join('-')}`} className={`sales-flow-panel${loading.search?' sales-flow-loading':''}`}><div className="sales-search-results"><div className="sales-search-header"><span>유통 / 거래처</span><span>품목명</span><span>수량</span><span>공급가액</span></div>{search.map((row,index)=><div key={`${row.customer}-${row.product_name}-${index}`} style={{animationDelay:`${index*40}ms`}}><span><b>{row.distribution||'—'}</b><small>{row.customer||'—'}</small></span><strong>{row.product_name||'—'}</strong><span>{count(row.quantity)}</span><em>{won(row.supply)}</em></div>)}</div><button className="sales-more" onClick={()=>{setDetailPage(1);setDetailOpen(true)}}>판매 원본 내역 더보기 ↗</button></div>:<div className="sales-widget-empty">{!hasFilter?'유통, 거래처 또는 품목명을 입력해 주세요.':loading.search?'검색 중입니다.':'일치하는 판매자료가 없습니다.'}</div>}
    </section>
    {rankProduct&&<div className="sales-modal-backdrop" onClick={()=>setRankProduct('')}><div className="sales-modal rank-customer-modal" role="dialog" aria-modal="true" aria-label="거래처별 판매 내역" onClick={event=>event.stopPropagation()}><div className="sales-modal-head"><div><h2>{rankProduct}</h2><p>거래처별 판매 · ERP 공급가액 기준</p></div><button onClick={()=>setRankProduct('')} aria-label="닫기">×</button></div><div className="customer-table"><div><b>거래처</b><b>수량</b><b>판매가</b><b>이익금</b><b>이익률</b></div>{customers.map(row=><div key={row.customer}><span>{row.customer}</span><span>{count(row.quantity)}</span><strong>{won(row.supply)}</strong><span>{row.profit==null?'원가 미확인':won(row.profit)}</span><span>{row.profit==null||!Number(row.supply)?'—':`${(Number(row.profit)/Number(row.supply)*100).toFixed(1)}%`}</span></div>)}</div>{!customers.length&&<div className="sales-widget-empty">거래처 내역을 불러오는 중입니다.</div>}</div></div>}
    {selectedCompany&&<div className="sales-modal-backdrop" onClick={()=>setSelectedCompany('')}><div className="sales-modal sales-company-modal" role="dialog" aria-modal="true" aria-label={`${selectedCompany} 매출 상세`} onClick={event=>event.stopPropagation()}><div className="sales-modal-head"><div><h2>{selectedCompany}</h2><p>{periods.find(period=>period.key===rankPeriod)?.label} · ERP 판매 품목 상세 (최대 200건)</p></div><button onClick={()=>setSelectedCompany('')} aria-label="닫기">×</button></div><div className="sales-detail-table"><div><b>일자</b><b>유통</b><b>거래처</b><b>품목명</b><b>수량</b><b>공급가액</b></div>{companyDetail.map((row,index)=><div key={`${row.sale_date}-${row.product_name}-${index}`}><span>{row.sale_date}</span><span>{row.distribution||'—'}</span><span>{row.customer}</span><span>{row.product_name||'—'}</span><span>{count(row.quantity)}</span><strong>{won(row.supply)}</strong></div>)}</div>{!companyDetail.length&&<div className="sales-widget-empty">{companyLoading?'업체 내역을 불러오는 중입니다.':'선택 기간의 상세 내역이 없습니다.'}</div>}</div></div>}
    {detailOpen&&<div className="sales-modal-backdrop" onClick={()=>setDetailOpen(false)}><div className="sales-modal" role="dialog" aria-modal="true" aria-label="판매 원본 내역" onClick={event=>event.stopPropagation()}><div className="sales-modal-head"><div><h2>판매 원본 내역</h2><p>ERP 기본판매현황 · 공급가액 기준 · 한 페이지 50건</p></div><button onClick={()=>setDetailOpen(false)} aria-label="닫기">×</button></div><div className="sales-detail-table"><div><b>일자</b><b>유통</b><b>거래처</b><b>품목명</b><b>수량</b><b>공급가액</b></div>{detail.map((row,index)=><div key={`${row.sale_date}-${row.product_name}-${index}`}><span>{row.sale_date}</span><span>{row.distribution}</span><span>{row.customer}</span><span>{row.product_name}</span><span>{count(row.quantity)}</span><strong>{won(row.supply)}</strong></div>)}</div>{!detail.length&&<div className="sales-widget-empty">{loading.detail?'내역을 불러오는 중입니다.':'더 표시할 자료가 없습니다.'}</div>}<div className="sales-modal-pages"><button disabled={detailPage===1} onClick={()=>setDetailPage(page=>page-1)}>이전</button><span>{detailPage}페이지</span><button disabled={detail.length<50} onClick={()=>setDetailPage(page=>page+1)}>다음</button></div></div></div>}
  </>;
}
