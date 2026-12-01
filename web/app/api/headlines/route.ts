import {NextResponse} from 'next/server';

export const revalidate = 900;

type FeedItem = {title:string;url:string};
const decode = (value:string) => value
  .replace(/^<!\[CDATA\[|\]\]>$/g,'')
  .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));

async function rss(url:string):Promise<FeedItem[]> {
  const response=await fetch(url,{next:{revalidate:900},signal:AbortSignal.timeout(7000),headers:{'User-Agent':'PHARMCLE-Dashboard/1.0'}});
  if(!response.ok)throw new Error(`RSS ${response.status}`);
  const xml=await response.text();
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)].slice(0,5).map(m=>{
    const title=decode(m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim()||'');
    const link=decode(m[1].match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim()||'');
    return {title,url:link};
  }).filter(item=>item.title&&item.url.startsWith('https://'));
}

async function exchange():Promise<FeedItem[]> {
  const response=await fetch('https://api.frankfurter.dev/v1/latest?base=KRW&symbols=USD,EUR,JPY,CNY,GBP',{next:{revalidate:900},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error(`FX ${response.status}`);
  const data=await response.json() as {rates:Record<string,number>;date:string};
  return ['USD','EUR','JPY','CNY','GBP'].map(code=>({
    title:`${code}/KRW ${(1/data.rates[code]).toLocaleString('ko-KR',{maximumFractionDigits:2})}원 · ${data.date} 기준`,
    url:'https://www.frankfurter.dev/',
  })).filter(item=>!item.title.includes('NaN'));
}

async function weather(){
  const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude=37.479&longitude=127.054&current=temperature_2m,weather_code&timezone=Asia%2FSeoul',{next:{revalidate:900},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error(`Weather ${response.status}`);
  const data=await response.json() as {current:{temperature_2m:number;weather_code:number}};
  const code=data.current.weather_code;
  const condition=code===0?'맑음':code<=3?'구름':code<=48?'안개':code<=67?'비':code<=77?'눈':code<=82?'소나기':'흐림';
  return {temperature:data.current.temperature_2m,condition,location:'서울 개포동'};
}

export async function GET(){
  const result=await Promise.allSettled([
    rss('https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko'),
    rss('https://trends.google.com/trending/rss?geo=KR'),
    exchange(),weather(),
  ]);
  return NextResponse.json({
    news:result[0].status==='fulfilled'?result[0].value:[],
    trends:result[1].status==='fulfilled'?result[1].value:[],
    finance:result[2].status==='fulfilled'?result[2].value:[],
    weather:result[3].status==='fulfilled'?result[3].value:null,
    updatedAt:new Date().toISOString(),
    sources:{news:'Google 뉴스 RSS',trends:'Google Trends RSS',finance:'Frankfurter 환율 · 증시 별도 연동 전',weather:'Open-Meteo'},
  });
}
