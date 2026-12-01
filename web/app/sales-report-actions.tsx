'use client';
import {useState} from 'react';

const periods=[['today','오늘'],['week','최근 7일'],['month','이번 달'],['lastMonth','지난달'],['quarter','최근 3개월'],['year','1년']];
const company=`회사명·대표자·사업자 정보는 운영 환경에서 안전하게 설정해 주세요.`;
function openPrint(title:string,body:string,withSeal=false){
  const popup=window.open('','_blank','width=1000,height=800');
  if(!popup)return;
  popup.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>body{font:14px Arial,'Malgun Gothic',sans-serif;color:#152329;max-width:950px;margin:30px auto}h1{text-align:center}header{display:flex;justify-content:space-between;border-bottom:2px solid #152329;padding-bottom:18px}header img{width:76px;height:76px;object-fit:contain}table{border-collapse:collapse;width:100%;margin:25px 0}th,td{border:1px solid #9aa7ad;padding:10px;text-align:left}th{background:#eef3f4}.note{font-size:12px;color:#58666a}.actions{margin:15px 0}@media print{.actions{display:none}body{margin:12mm}}</style></head><body><div class="actions"><button onclick="window.print()">인쇄 · PDF 저장</button></div><h1>${title}</h1><header><div>${company}</div><div>${new Date().toLocaleDateString('ko-KR')}${withSeal?`<br><img src="${window.location.origin}/api/document-seal" alt="법인인감">`:''}</div></header>${body}<p class="note">기재 내용을 확인한 뒤 발행하세요.</p></body></html>`);
  popup.document.close();
}
export default function SalesReportActions(){
  const [period,setPeriod]=useState('month');
  const [busy,setBusy]=useState(false);
  const report=async()=>{
    setBusy(true);
    try{
      const response=await fetch(`/api/sales?kind=ranking&period=${period}`);
      if(!response.ok)throw Error('보고자료 조회 실패');
      const data=await response.json();
      const rows=(data.rows||[]).map((row:{name:string;quantity:number;supply:number},index:number)=>`<tr><td>${index+1}</td><td>${row.name.replaceAll('&','&amp;').replaceAll('<','&lt;')}</td><td>${Number(row.quantity).toLocaleString('ko-KR')}</td><td>${Number(row.supply).toLocaleString('ko-KR')}원</td></tr>`).join('');
      openPrint('매출 분석 보고자료',`<p>조회 기간: ${periods.find(item=>item[0]===period)?.[1]} · ERP 공급가액 기준</p><table><tr><th>순위</th><th>품목명</th><th>수량</th><th>공급가액</th></tr>${rows}</table>`);
    }catch{alert('보고자료를 불러오지 못했습니다.')}finally{setBusy(false)}
  };
  const form=(kind:'견적서'|'거래명세서')=>openPrint(kind,`<p>거래처: <span contenteditable="true">거래처명 입력</span>　담당자: <span contenteditable="true">담당자 입력</span></p><table><tr><th>품목명</th><th>규격</th><th>수량</th><th>단가</th><th>공급가액</th><th>비고</th></tr>${Array.from({length:5},()=>'<tr>'+Array.from({length:6},()=>'<td contenteditable="true">&nbsp;</td>').join('')+'</tr>').join('')}</table><p>합계: <span contenteditable="true">금액 입력</span>원</p>`,true);
  return <div className="sales-report-actions"><label>기간 <select value={period} onChange={e=>setPeriod(e.target.value)}>{periods.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button onClick={report} disabled={busy}>보고자료 인쇄 · PDF</button><a href={`/api/sales?kind=export&period=${period}`} download>엑셀용 CSV 다운로드</a><button onClick={()=>form('견적서')}>견적서 양식</button><button onClick={()=>form('거래명세서')}>거래명세서 양식</button></div>;
}
