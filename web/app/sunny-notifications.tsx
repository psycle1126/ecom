'use client';

import {useEffect, useState} from 'react';

function applicationKey(value: string) {
  const binary = atob(value.replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function saveSubscription(body: object) {
  const response = await fetch('/api/sunny/push',{
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
  });
  if(!response.ok) throw new Error((await response.json().catch(()=>null))?.error || '알림 설정을 저장하지 못했습니다.');
  return response.json();
}

export default function SunnyNotifications() {
  const [available,setAvailable] = useState(false);
  const [publicKey,setPublicKey] = useState('');
  const [subscription,setSubscription] = useState<PushSubscription|null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [receipt,setReceipt] = useState<{at:number;closed:boolean}|null>(null);
  const [checking,setChecking] = useState(true);

  useEffect(()=>{
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setAvailable(supported);
    if(!supported) return;
    let active=true;
    async function check() {
      try {
        const response=await fetch('/api/sunny/push',{cache:'no-store'});
        if(!response.ok)return;
        const {publicKey}=await response.json();
        if(!publicKey||!active)return;
        setPublicKey(publicKey);
        if(Notification.permission==='granted'){
          const registration=await navigator.serviceWorker.getRegistration('/');
          const device=await registration?.pushManager.getSubscription();
          if(device){
            await registration?.update().catch(()=>{});
            await saveSubscription(device.toJSON());
            if(active)setSubscription(device);
          }
        }
      }catch(error){
        if(active)setMessage(error instanceof Error?error.message:'알림 등록 상태를 확인하지 못했습니다.');
      }finally{if(active)setChecking(false);}
    }
    function readReceipt() {
      if(!('caches' in window))return;
      caches.open('pharmcle-sunny-receipt').then(cache=>cache.match('/sunny-last-receipt'))
        .then(result=>result?.json())
        .then(value=>{if(active&&typeof value?.at==='number')setReceipt(value);}).catch(()=>{});
    }
    void check();
    readReceipt();
    window.addEventListener('focus',readReceipt);
    return ()=>{active=false;window.removeEventListener('focus',readReceipt);};
  },[]);

  async function change(action:'enable'|'disable'|'test') {
    setBusy(true);
    setMessage('');
    try {
      if(action==='enable'){
        if(await Notification.requestPermission()!=='granted')throw new Error('브라우저에서 이 사이트의 알림을 허용해 주세요.');
        await navigator.serviceWorker.register('/sunny-sw.js',{updateViaCache:'none'});
        const registration=await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('알림 준비가 지연됩니다. 새로고침 후 다시 시도해 주세요.')),12000)),
        ]);
        const current=await registration.pushManager.getSubscription();
        const device=current || await registration.pushManager.subscribe({
          userVisibleOnly:true, applicationServerKey:applicationKey(publicKey),
        });
        try {
          await saveSubscription(device.toJSON());
        } catch(error) {
          if(!current)await device.unsubscribe().catch(()=>{});
          throw error;
        }
        setSubscription(device);
        setMessage('이 기기에 새 소식 알림을 연결했습니다.');
      } else if(subscription) {
        const result=await saveSubscription({endpoint:subscription.endpoint,action:action==='disable'?'unsubscribe':'test'});
        if(action==='disable'){
          await subscription.unsubscribe();
          setSubscription(null);
          setMessage('이 기기의 알림을 껐습니다.');
        } else {
          setMessage(result.delaySeconds===15?'15초 뒤 이 기기에 테스트 알림을 보냅니다. 지금 사이트를 닫으세요.':'테스트 알림을 요청했습니다.');
        }
      }
    } catch(error) {
      setMessage(error instanceof Error?error.message:'알림 설정을 확인해 주세요.');
    } finally {setBusy(false);}
  }

  return <div className="sunny-push-settings">
    {publicKey&&<button type="button" className="button-outline" disabled={checking||busy} onClick={()=>change(subscription?'disable':'enable')}>
      {subscription?'이 기기 알림 끄기':'이 기기 알림 켜기'}
    </button>}
    {subscription&&publicKey&&<button type="button" className="button-outline" disabled={busy} onClick={()=>change('test')}>테스트 알림</button>}
    {!available&&<p>iPhone과 iPad에서는 홈 화면에 추가한 뒤 알림을 켜 주세요.</p>}
    {available&&!checking&&!publicKey&&<p>이 계정에 백그라운드 알림을 연결하면 설정할 수 있습니다.</p>}
    {receipt&&<p>최근 알림 수신 · {new Date(receipt.at).toLocaleString('ko-KR')}{receipt.closed?' · 사이트를 닫은 상태':''}</p>}
    {message&&<p role="status">{message}</p>}
  </div>;
}
