'use client';

import {useEffect, useRef, useState} from 'react';

type Row = Record<string, any>;
type View = 'dashboard'|'sales'|'products'|'rank'|'cs'|'jobs'|'sync';
const menus: {id:View,label:string,icon:string}[] = [
  {id:'dashboard',label:'메인',icon:'⌂'}, {id:'sales',label:'매출,판매량',icon:'▥'},
  {id:'products',label:'상품 관리·품질지수',icon:'▣'},
  {id:'rank',label:'광고관리',icon:'↗'}, {id:'cs',label:'CS 관리',icon:'✉'},
  {id:'jobs',label:'전송 현황',icon:'⇄'},
  {id:'sync',label:'자동연동 상태',icon:'◷'},
];
const won = (value:unknown) => `${Number(value || 0).toLocaleString('ko-KR')}원`;
const number = (value:unknown) => Number(value || 0).toLocaleString('ko-KR');

function Bars({rows,keyName,valueName}:{rows:Row[],keyName:string,valueName:string}) {
  const max = Math.max(1,...rows.map(x=>Math.abs(Number(x[valueName]||0))));
  return <div className="chart-bars">{rows.map((row,i)=><div className="bar-row" key={i}>
    <span>{String(row[keyName]||'')}</span><div className="bar-track"><div style={{width:`${Math.max(1,Number(row[valueName]||0)/max*100)}%`}} /></div>
    <strong>{won(row[valueName])}</strong></div>)}</div>;
}

function Metric({label,value,detail}:{label:string,value:string,detail?:string}) {
  return <div className="metric"><div className="metric-label">{label}</div><strong>{value}</strong><small>{detail||' '}</small></div>;
}

function DataTable({columns,rows}:{columns:{key:string,label:string,format?:(v:any,row:Row)=>React.ReactNode}[],rows:Row[]}) {
  return <div className="table-wrap"><table><thead><tr>{columns.map(c=><th key={c.key}>{c.label}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{columns.map(c=><td key={c.key}>{c.format?c.format(row[c.key],row):String(row[c.key]??'—')}</td>)}</tr>)}</tbody></table></div>;
}

function score(row:Row) {
  const name=String(row.channel_product_name||row.internal_name||'');
  const keywords=String(row.keywords||'').split(',').map(x=>x.trim()).filter(Boolean);
  let total=0;
  if(name.length>=8&&name.length<=60&&!/[_/\[\]]/.test(name)) total+=20;
  if(keywords.some(k=>name.includes(k))) total+=25;
  if(row.category && !['미분류','기타'].includes(row.category)) total+=15;
  if(row.image_url) total+=15;
  if(row.detail_ok) total+=15;
  if(row.attributes_ok) total+=10;
  return total;
}

const pestWords:Record<string,string[]>={바퀴벌레:['바퀴벌레','바퀴'],개미:['개미'],모기:['모기'],쥐:['쥐','설치류']};
const forms=['겔','젤','에어로솔','스프레이','트랩','과립','분무','미끼','훈증'];
function productAdvice(name:string,category='',brand='',saved='') {
  const pest=Object.keys(pestWords).find(k=>pestWords[k].some(w=>`${name} ${category}`.includes(w)))||'';
  const form=forms.find(w=>name.includes(w))||'';
  const spec=name.match(/\d+(?:\.\d+)?\s*(?:ml|mL|L|g|kg|개입|개|매|포|세트)/i)?.[0]||'';
  let remainder=name.replace(/[_/\[\]{}|]+/g,' ').replace(/\s+/g,' ').trim();
  for(const word of [brand,pest,form])if(word)remainder=remainder.replace(word,' ');
  const title=[brand,pest,form,remainder].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  const keywords=[...new Set([...saved.split(',').map(x=>x.trim()),pest,pest&&form?`${pest} ${form}`:'',form,pest&&spec?`${pest} ${spec}`:''].filter(Boolean))].slice(0,10);
  return {title:title.slice(0,100),keywords,pest,form,spec};
}
function comparable(row:Row,own:Row[]) {
  const source=productAdvice(String(row.product_name||''),String(row.category||''));
  if(!source.pest)return null;
  const sizes=(value:string)=>[...value.replaceAll('㎖','ml').replaceAll('㎏','kg').matchAll(/(\d+(?:\.\d+)?)\s*(ml|l|g|kg|개입|개|매|포|세트)/gi)]
    .map(x=>`${Number(x[1])}${x[2].toLowerCase()==='개입'?'개':x[2].toLowerCase()}`);
  const sourceSizes=sizes(String(row.product_name||''));
  if(!sourceSizes.length)return null;
  return own.map(item=>{
    const name=String(item.name||'');const brand=String(item.brand||'');
    const candidate=productAdvice(name,String(item.category||''));
    if(!name.includes('잡스')&&!brand.includes('잡스'))return null;
    if(candidate.pest!==source.pest||source.form&&candidate.form&&source.form!==candidate.form||Number(item.price)<=0)return null;
    if(JSON.stringify(sourceSizes)!==JSON.stringify(sizes(name)))return null;
    const overlap=new Set(name.match(/[가-힣A-Za-z0-9]+/g)||[]);
    const similarity=(String(row.product_name||'').match(/[가-힣A-Za-z0-9]+/g)||[]).filter(x=>overlap.has(x)).length;
    return {item,fit:(source.form&&source.form===candidate.form?4:0)+(source.spec&&source.spec.toLowerCase()===candidate.spec.toLowerCase()?3:0)+similarity};
  }).filter((x):x is {item:Row,fit:number}=>Boolean(x)).sort((a,b)=>b.fit-a.fit)[0]?.item||null;
}
function balanced(rows:Row[],limit:number) {
  const pools=['네이버 쇼핑','쿠팡'].map(source=>rows.filter(r=>r.source===source).sort((a,b)=>Number(a.rank)-Number(b.rank)));
  const result:Row[]=[];
  while(result.length<limit&&pools.some(p=>p.length))for(const pool of pools)if(pool.length&&result.length<limit)result.push(pool.shift()!);
  return result;
}

function QualityEditor({row,onSaved}:{row:Row,onSaved:()=>void}) {
  const advice=productAdvice(String(row.channel_product_name||row.internal_name||''),String(row.category_path||row.category||''),String(row.brand_name||row.brand||''),String(row.keywords||''));
  const [name,setName]=useState(String(row.proposed_name||advice.title));
  const [keywords,setKeywords]=useState(String(row.keywords||advice.keywords.join(', ')));
  const [detail,setDetail]=useState(Boolean(row.detail_ok));
  const [attrs,setAttrs]=useState(Boolean(row.attributes_ok));
  const [tags,setTags]=useState(Boolean(row.send_tags));
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function save(transmit:boolean) {
    setBusy(true);setMessage('');
    try {
      const response=await fetch('/api/quality',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({product_id:row.id,listing_id:row.listing_id,proposed_name:name,
          keywords,detail_ok:detail,attributes_ok:attrs,send_tags:tags,transmit})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||'저장 실패');
      setMessage(transmit?`전송 대기 등록 · 작업 ${result.job_id}`:'수정안을 저장했습니다.');onSaved();
    } catch(error) {setMessage(error instanceof Error?error.message:'처리 실패');}
    finally {setBusy(false);}
  }
  const url=row.channel==='NAVER'&&row.channel_product_id
    ?`https://smartstore.naver.com/zaps_mall/products/${row.channel_product_id}`:null;
  return <div className="editor-grid"><section className="panel">
    {row.image_url?<img className="product-preview" src={row.image_url} alt="상품 사진"/>:<div className="image-empty">사진 없음</div>}
    <h3>상세페이지 이미지</h3>
    {row.detail_image_url?<img className="product-preview detail" src={row.detail_image_url} alt="상세페이지 미리보기"/>:<p>등록된 상세페이지 이미지가 없습니다.</p>}
    <h3>{row.channel_product_name||row.internal_name}</h3><p>{row.sku} · {row.status_type||'자체 상품'}</p>
    <Metric label="현재 자체 품질 점수" value={`${score(row)}/100`}/>
    {url&&<a className="button ghost" href={url} target="_blank" rel="noopener noreferrer">쇼핑몰 상품 보기 ↗</a>}
  </section><section className="panel form-panel"><h3>수정·품질 점검</h3>
    <div className="advice"><strong>실제 등록 정보 기반 수정 제안</strong><p>상품명: {advice.title}</p>
      <p>추천 검색어: {advice.keywords.join(', ')||'확인 가능한 검색어 없음'}</p>
      <p>판매 페이지의 제품 용도·규격·구성수량과 상세페이지의 표시사항을 실물과 대조하세요.</p></div>
    <label>전송할 상품명<input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label>
    <label>SEO 검색어 (쉼표로 구분)<input value={keywords} onChange={e=>setKeywords(e.target.value)}/></label>
    <label className="check"><input type="checkbox" checked={detail} onChange={e=>setDetail(e.target.checked)}/> 상세페이지 확인 완료</label>
    <label className="check"><input type="checkbox" checked={attrs} onChange={e=>setAttrs(e.target.checked)}/> 필수 속성 확인 완료</label>
    <label className="check"><input type="checkbox" checked={tags} onChange={e=>setTags(e.target.checked)}/> 검색어를 네이버 태그에도 반영</label>
    <p className="hint">점수는 플랫폼 자체 점검값입니다. 네이버 전송은 상품명과 선택한 검색 태그만 처리합니다.</p>
    <div className="button-row"><button disabled={busy} onClick={()=>save(false)}>수정안 저장</button>
      <button className="primary" disabled={busy||row.channel!=='NAVER'} onClick={()=>save(true)}>네이버 전송 대기 등록</button></div>
    {message&&<p className="notice">{message}</p>}
  </section></div>;
}

function PriceResearch({data}:{data:any}) {
  const [ownSearch,setOwnSearch]=useState('');
  const [ownId,setOwnId]=useState('');
  const [query,setQuery]=useState('');
  const [quickSearch,setQuickSearch]=useState('');
  const [checked,setChecked]=useState<string[]>([]);
  const ownOptions=(data.own||[]).filter((x:Row)=>`${x.name} ${x.channel_product_id}`.toLocaleLowerCase().includes(ownSearch.toLocaleLowerCase()));
  const own=(data.own||[]).find((x:Row)=>String(x.channel_product_id)===ownId)||ownOptions[0];
  const ownProfile=own?productAdvice(String(own.name||''),String(own.category||''),String(own.brand||'')):null;
  const sellerName=(value:any)=>String(value||'').split(' · ')[0].split(' | ')[0].split('(')[0].trim();
  const allRows=((data.rows||[]) as Row[]).filter(r=>r.source==='네이버 쇼핑'&&Number(r.price)>0&&
    !/잡스몰|ZAPS MALL/i.test(String(r.seller||'')))
    .sort((a,b)=>String(b.captured_at).localeCompare(String(a.captured_at)))
    .filter((r,i,rows)=>rows.findIndex(x=>String(x.product_url||x.product_name)===String(r.product_url||r.product_name))===i);
  const candidates=allRows
    .filter(r=>{if(!ownProfile)return false;const p=productAdvice(String(r.product_name||''),String(r.category||''));
      return (!ownProfile.pest||p.pest===ownProfile.pest)&&(!ownProfile.form||!p.form||p.form===ownProfile.form)})
    .filter(r=>!query||`${r.product_name} ${r.category} ${r.seller}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    .slice(0,7);
  const quickResults=quickSearch?allRows.filter(r=>`${r.product_name} ${r.seller}`.toLocaleLowerCase().includes(quickSearch.toLocaleLowerCase())).slice(0,7):[];
  const selected=allRows.filter(r=>checked.includes(String(r.id)));
  const facts=(r:Row)=>{const p=productAdvice(String(r.product_name||''),String(r.category||''));
    const pest=Boolean(ownProfile?.pest&&p.pest===ownProfile.pest);
    const form=Boolean(ownProfile?.form&&p.form===ownProfile.form);
    const spec=Boolean(ownProfile?.spec&&p.spec.toLocaleLowerCase()===ownProfile.spec.toLocaleLowerCase());
    return {pest,form,spec,comparable:pest&&form&&spec&&Number(own?.price)>0}};
  const exact=selected.filter(r=>facts(r).comparable);
  const cheapest=exact.length?Math.min(...exact.map(r=>Number(r.price))):null;
  return <><h3>우리 상품 1개 가격조사</h3><div className="price-workspace"><div className="price-own">
    <label>우리 네이버 상품 검색<input value={ownSearch} onChange={e=>{setOwnSearch(e.target.value);setOwnId('');setChecked([])}} placeholder="상품명 또는 상품번호"/></label>
    <select value={own?String(own.channel_product_id):''} onChange={e=>{setOwnId(e.target.value);setChecked([])}}>
      {ownOptions.map((x:Row)=><option key={x.channel_product_id} value={String(x.channel_product_id)}>{x.name} · {x.channel_product_id}</option>)}</select>
    {own?<div className="price-own-card">{own.image_url&&<img src={own.image_url} alt="우리 상품" loading="lazy"/>}
      <strong>{own.name}</strong><span>상품번호 {own.channel_product_id} · {own.status_type||'상태 정보 없음'}</span>
      <b>{won(own.price)}</b><span>카테고리 {own.category||'미등록'}</span><span>재고 {number(own.stock_quantity)}개</span>
      <a href={`https://smartstore.naver.com/zaps_mall/products/${own.channel_product_id}`} target="_blank" rel="noopener noreferrer">네이버 상품 보기 ↗</a>
    </div>:<p>검색된 우리 상품이 없습니다.</p>}</div><div className="price-competitors"><h3>네이버 쇼핑 유사제품</h3>
      <label className="quick-search">상품명 검색 후 바로 비교 체크<input value={quickSearch} onChange={e=>setQuickSearch(e.target.value)} placeholder="네이버 상품명·판매자 검색"/></label>
      {quickResults.map(r=><label className="quick-result" key={`quick-${r.id}`}><input type="checkbox" checked={checked.includes(String(r.id))}
        onChange={e=>setChecked(e.target.checked?[...checked,String(r.id)]:checked.filter(x=>x!==String(r.id)))}/>
        <span>{r.product_name} · {sellerName(r.seller)||'판매자 미표시'}</span><b>{won(r.price)}</b></label>)}
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="유사제품 검색"/>
      <p>저장된 네이버 쇼핑 검색 결과입니다. 비교할 상품을 체크하세요.</p>
      {candidates.map(r=>{const f=facts(r);return <label className="price-competitor" key={r.id}>
        <input type="checkbox" checked={checked.includes(String(r.id))} onChange={e=>setChecked(e.target.checked?[...checked,String(r.id)]:checked.filter(x=>x!==String(r.id)))}/>
        {r.image_url&&<img src={r.image_url} alt="" loading="lazy"/>}<span><strong>{r.product_name}</strong>
          <small>{sellerName(r.seller)||'판매자 미표시'} · {r.is_ad?'광고':'일반'} {r.rank}위 · 수집 {String(r.captured_at||'').slice(0,16)}</small>
          <small>{f.comparable?'동일 해충·제형·표기 규격':'규격·제형 확인 필요'}</small></span><b>{won(r.price)}</b></label>})}
      {!candidates.length&&<p>저장된 유사제품이 없습니다. 로컬 플랫폼에서 네이버 쇼핑 자료를 수집해 주세요.</p>}
    </div><div className="price-analysis"><h3>선택한 상품 {selected.length}개 비교 분석</h3>
      {selected.map(r=>{const f=facts(r);return <div key={r.id} className="analysis-row"><strong>{r.product_name}</strong><span>우리 {won(own?.price)} / 상대 {won(r.price)}</span>
        <span>{f.comparable?`가격 차이 ${won(Number(own?.price)-Number(r.price))} (우리 − 상대)`:'동일 규격 미확인 · 가격 우열 판단 보류'}</span></div>})}
      <h3>점검·수정 제안</h3>{!selected.length?<p>비교할 상품을 체크하면 점검 항목을 표시합니다.</p>:<>
        <p>{cheapest===null?'선택 상품의 해충·제형·표기 규격이 모두 일치하지 않습니다. 실제 구성과 용량을 먼저 확인하세요.':
          Number(own.price)>cheapest?`동일 규격의 확인된 최저가보다 ${won(Number(own.price)-cheapest)} 높습니다. 배송비·구성수량·할인가를 대조한 뒤 가격이나 묶음 구성을 검토하세요.`:
          '동일 규격의 확인된 최저가 이하입니다. 가격 인하보다 대표사진·상세설명·배송 안내를 점검하세요.'}</p>
        <p>상품명 제안: {ownProfile?.title||'실제 상품명 확인 필요'}. 실제 해충·제형·용량이 구매자에게 읽히는지 확인하세요.</p>
        {!own?.image_url&&<p>우리 상품 대표 이미지가 없습니다. 제품명과 용량이 읽히는 실제 사진을 등록하세요.</p>}
        <p>상세페이지의 용량·사용법·주의사항을 제품 표시사항과 대조하세요. 검색 결과만으로 효능을 판단하지 않습니다.</p></>}
    </div></div></>;
}

function AdManagement({data}:{data:any}) {
  const [tab,setTab]=useState<'price'|'rank'>('price');
  const [category,setCategory]=useState('살충제');
  const [ownSearch,setOwnSearch]=useState('');
  const [ownChoice,setOwnChoice]=useState('');
  const ownOptions=(data.own||[]).filter((x:Row)=>String(x.name||'').toLocaleLowerCase().includes(ownSearch.toLocaleLowerCase()));
  const chosenOwn=ownOptions.find((x:Row)=>String(x.channel_product_id)===ownChoice);
  const all=(data.rows||[]) as Row[];
  const current=all.filter(r=>r.category===category);
  const ads=balanced(current.filter(r=>Boolean(r.is_ad)),10);
  const organic=balanced(current.filter(r=>!r.is_ad),10);
  const chosen=[...ads.slice(0,5),...organic.slice(0,5)];
  for(const row of [...ads.slice(5),...organic.slice(5)])if(chosen.length<10)chosen.push(row);
  return <section className="panel"><div className="category-tabs">
    {[['price','가격조사'],['rank','온라인 순위']].map(([key,label])=><button key={key} className={tab===key?'active':''} onClick={()=>setTab(key as 'price'|'rank')}>{label}</button>)}
  </div>{tab==='price'&&<PriceResearch data={data}/>}
    {tab==='rank'&&<><h3>네이버·쿠팡 통합 순위</h3><div className="category-tabs">{['살충제','바퀴벌레약','개미약','모기약','쥐약'].map(c=><button className={category===c?'active':''} key={c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      <input placeholder="비교할 우리 상품 검색" value={ownSearch} onChange={e=>setOwnSearch(e.target.value)}/><select value={ownChoice} onChange={e=>setOwnChoice(e.target.value)}><option value="">자동 매칭</option>{ownOptions.map((x:Row)=><option key={x.channel_product_id} value={String(x.channel_product_id)}>{x.name}</option>)}</select>
      {chosen.length?chosen.map((row,index)=>{const own=chosenOwn||comparable(row,data.own||[]);return <div className="rank-card" key={row.id||index}><div className="rank-product">
        {row.image_url&&<img className="rank-image" src={row.image_url} alt="" loading="lazy" decoding="async"/>}<div><div className="rank-meta"><strong>{index+1}위</strong><span className={String(row.source).includes('네이버')?'mall naver':'mall coupang'}>{String(row.source).includes('네이버')?'N 네이버':'C 쿠팡'}</span><span>{row.is_ad?'광고':'일반'} · 쇼핑몰 {row.rank}위</span></div>
        <p>{row.seller||'판매자 정보 없음'} · <strong>{row.product_name}</strong></p><b>{row.price?won(row.price):'가격 정보 없음'}</b>
        <small>수집 {String(row.captured_at||'').slice(0,16).replace('T',' ')}</small>
        {row.product_url&&<a href={row.product_url} target="_blank" rel="noopener noreferrer"> 상품 보기 ↗</a>}</div></div>
        <div className="rank-own"><strong>잡스 스마트스토어 비교</strong>{own?<><p>{own.name}</p><b>{won(own.price)}</b>
          {row.price&&<p className="price-diff">가격 차이 {won(Number(own.price)-Number(row.price))} (잡스 − 경쟁)</p>}</>:<p>동일 규격 비교 상품이 없습니다.</p>}</div></div>})
        :<p>이 검색어의 수집된 순위가 없습니다.</p>}</>}
  </section>;
}

export default function Dashboard({initialData=null}:{initialData?:any}) {
  const [view,setView]=useState<View>('dashboard');
  const [data,setData]=useState<any>(initialData||{});
  const [loading,setLoading]=useState(!initialData);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  const [debouncedQuery,setDebouncedQuery]=useState('');
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState<Row|null>(null);
  const [refresh,setRefresh]=useState(0);
  const firstLoad=useRef(true);
  useEffect(()=>{const timer=setTimeout(()=>setDebouncedQuery(query),250);return()=>clearTimeout(timer)},[query]);
  const productQuery=view==='products'?debouncedQuery:'';
  const productPage=view==='products'?page:1;
  useEffect(()=>{let active=true;
    if(firstLoad.current){firstLoad.current=false;if(view==='dashboard'&&initialData)return;}
    setLoading(true);setError('');
    const params=new URLSearchParams({view});
    if(view==='products'){params.set('page',String(productPage));params.set('q',productQuery)}
    const controller=new AbortController();
    fetch(`/api/data?${params}`,{signal:controller.signal}).then(async r=>{const value=await r.json();if(!r.ok)throw Error(value.error);return value;})
      .then(value=>{if(active)setData(value)}).catch(e=>{if(active)setError(e.message)})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false;controller.abort()};},[view,refresh,productPage,productQuery]);
  const rows=(data.rows||[]) as Row[];
  const tab=menus.find(m=>m.id===view)!;
  return <div className="shell"><aside className="sidebar"><div className="brand">PHARMCLE</div>
    <p>ECOMMERCE CONTROL</p><nav>{menus.map(menu=><button key={menu.id}
      className={view===menu.id?'active':''} onClick={()=>{setView(menu.id);setSelected(null);setQuery('');setDebouncedQuery('');setPage(1)}}>
      <span className="nav-icon">{menu.icon}</span><span>{menu.label}</span></button>)}</nav>
    <a className="logout" href="https://vercel.com/account" target="_blank" rel="noopener noreferrer">계정 관리</a>
  </aside><main className="content"><header className="topbar"><div><div className="eyebrow">PHARMCLE · CLOUD WORKSPACE</div><h1>{tab.label}</h1></div>
    <span className="date">{new Intl.DateTimeFormat('ko-KR',{dateStyle:'full',timeZone:'Asia/Seoul'}).format(new Date())}</span></header>
    {loading&&<div className="panel">자료를 불러오는 중입니다…</div>}
    {error&&<div className="panel error">{error}</div>}
    {!loading&&!error&&<>
      {view==='dashboard'&&<><div className="hero"><div className="eyebrow">TODAY AT A GLANCE</div><h2>상품과 매출을 한곳에서 확인하세요.</h2>
        <p>실제 판매자료 · 기준일 {data.totals?.latest||'자료 없음'}</p></div>
        <div className="metric-grid"><Metric label="누적 매출" value={won(data.totals?.revenue)}/><Metric label="판매 수량" value={number(data.totals?.units)}/>
          <Metric label="매출 자료" value={`${number(data.totals?.sales_rows)}행`}/><Metric label="네이버 상품" value={`${number(data.naver_count)}개`}/></div>
        <div className="two-col"><section className="panel"><h3>최근 30일 매출</h3><Bars rows={data.daily||[]} keyName="sale_date" valueName="revenue"/></section>
          <section className="panel"><h3>쇼핑몰별 매출</h3><Bars rows={data.channels||[]} keyName="channel" valueName="revenue"/></section></div>
        <section className="panel"><h3>상품별 매출 TOP 10</h3><DataTable rows={data.top||[]} columns={[{key:'sku',label:'상품코드'},{key:'name',label:'상품명'},
          {key:'units',label:'수량',format:number},{key:'revenue',label:'매출',format:won}]}/></section></>}
      {view==='sales'&&<><div className="metric-grid"><Metric label="조회 기간" value="최근 365일"/>
        <Metric label="표시 일수" value={`${number(data.daily?.length)}일`}/>
        <Metric label="원가 등록 상품 이익률" value={(()=>{const a=(data.daily||[]).reduce((n:number,x:Row)=>n+Number(x.covered_profit||0),0);
          const b=(data.daily||[]).reduce((n:number,x:Row)=>n+Number(x.covered_supply||0),0);return b?`${(a/b*100).toFixed(1)}%`:'자료 없음'})()}/></div>
        <div className="two-col"><section className="panel"><h3>최근 30일 일별 매출</h3><Bars rows={(data.daily||[]).slice(-30)} keyName="sale_date" valueName="revenue"/></section>
          <section className="panel"><h3>채널별 매출</h3><Bars rows={data.channels||[]} keyName="channel" valueName="revenue"/></section></div>
        <section className="panel"><h3>판매수량 TOP 10</h3><DataTable rows={data.top||[]} columns={[{key:'sku',label:'상품코드'},{key:'name',label:'상품명'},
          {key:'units',label:'판매수량',format:number},{key:'revenue',label:'매출',format:won}]}/></section></>}
      {view==='products'&&<><div className="toolbar"><input placeholder="상품명·상품코드·판매상태 검색" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
        <strong>{number(data.total)}개</strong></div>
        {selected&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="상품 품질지수확인"><div className="modal-content"><button className="modal-close" onClick={()=>setSelected(null)}>닫기 ×</button>
          <QualityEditor key={selected.listing_id||selected.id} row={selected} onSaved={()=>setRefresh(x=>x+1)}/></div></div>}
        <section className="panel"><DataTable rows={rows} columns={[{key:'image_url',label:'사진',format:v=>v?<img className="thumb" src={v} alt="" loading="lazy" decoding="async"/>:'—'},
          {key:'sku',label:'상품코드'},{key:'channel',label:'쇼핑몰',format:v=>v||'자체'},
          {key:'channel_product_name',label:'상품명',format:(v,r)=>v||r.internal_name},
          {key:'status_type',label:'판매상태'},{key:'sale_price',label:'판매가',format:won},
          {key:'id',label:'품질점수',format:(_,r)=>`${score(r)}/100`},
          {key:'listing_id',label:'작업',format:(_,r)=><div className="inline-actions">
            {r.channel==='NAVER'&&<a href={`https://smartstore.naver.com/zaps_mall/products/${r.channel_product_id}`} target="_blank" rel="noopener noreferrer">상품 보기</a>}
            <button onClick={()=>setSelected(r)}>품질지수 확인</button></div>}]} />
          <div className="pager"><button disabled={page<=1} onClick={()=>setPage(page-1)}>← 이전 페이지</button><strong>{page} / {Math.max(1,Math.ceil(Number(data.total||0)/10))} 페이지 · 페이지당 10개</strong>
            <button disabled={page>=Math.ceil(Number(data.total||0)/10)} onClick={()=>setPage(page+1)}>다음 페이지 →</button></div></section></>}
      {view==='rank'&&<AdManagement data={data}/>}
      {view==='cs'&&<><section className="panel"><h3>상품 문의</h3><DataTable rows={data.inquiries||[]} columns={[{key:'channel',label:'쇼핑몰'},
        {key:'product_name',label:'상품명'},{key:'question',label:'문의'},{key:'status',label:'상태'}]}/></section>
        <section className="panel"><h3>상품평</h3><DataTable rows={data.reviews||[]} columns={[{key:'channel',label:'쇼핑몰'},
          {key:'rating',label:'평점'},{key:'review_text',label:'상품평'},{key:'reply_status',label:'답변'}]}/></section></>}
      {view==='jobs'&&<section className="panel"><h3>스마트스토어 전송 현황</h3><DataTable rows={data.rows||[]} columns={[{key:'id',label:'작업번호'},
        {key:'channel_product_id',label:'상품번호'},{key:'status',label:'상태'},{key:'error',label:'오류'},
        {key:'created_at',label:'요청시간'}]}/></section>}
      {view==='sync'&&<section className="panel"><h3>자동연동 실행 기록</h3><DataTable rows={data.rows||[]} columns={[
        {key:'finished_at',label:'실행시각'}, {key:'channel',label:'출처'},
        {key:'sync_type',label:'작업'}, {key:'status',label:'결과'},
        {key:'rows_imported',label:'반영 건수',format:number}, {key:'message',label:'상세'}
      ]}/></section>}
    </>}
  </main></div>;
}
