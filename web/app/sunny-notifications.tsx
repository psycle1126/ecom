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
}

export default function SunnyNotifications() {
  const [available,setAvailable] = useState(false);
  const [publicKey,setPublicKey] = useState('');
  const [subscription,setSubscription] = useState<PushSubscription|null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');

  useEffect(()=>{
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setAvailable(supported);
    if(!supported) return;
    fetch('/api/sunny/push',{cache:'no-store'})
      .then(response=>response.ok?response.json():null)
      .then(result=>{if(result?.publicKey)setPublicKey(result.publicKey);}).catch(()=>{});
    navigator.serviceWorker.getRegistration('/').then(registration=>registration?.pushManager.getSubscription())
      .then(value=>setSubscription(value||null)).catch(()=>{});
  },[]);

  async function change(action:'enable'|'disable'|'test') {
    setBusy(true);
    setMessage('');
    try {
      if(action==='enable'){
        if(await Notification.requestPermission()!=='granted')throw new Error('브라우저에서 이 사이트의 알림을 허용해 주세요.');
        await navigator.serviceWorker.register('/sunny-sw.js');
        const registration=await navigator.serviceWorker.ready;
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
        await saveSubscription({endpoint:subscription.endpoint,action:action==='disable'?'unsubscribe':'test'});
        if(action==='disable'){
          await subscription.unsubscribe();
          setSubscription(null);
          setMessage('이 기기의 알림을 껐습니다.');
        } else {
          setMessage('테스트 알림을 요청했습니다.');
        }
      }
    } catch(error) {
      setMessage(error instanceof Error?error.message:'알림 설정을 확인해 주세요.');
    } finally {setBusy(false);}
  }

  return <div className="sunny-push-settings">
    {publicKey&&<button type="button" className="button-outline" disabled={busy} onClick={()=>change(subscription?'disable':'enable')}>
      {subscription?'이 기기 알림 끄기':'이 기기 알림 켜기'}
    </button>}
    {subscription&&publicKey&&<button type="button" className="button-outline" disabled={busy} onClick={()=>change('test')}>테스트 알림</button>}
    {!available&&<p>iPhone과 iPad에서는 홈 화면에 추가한 뒤 알림을 켜 주세요.</p>}
    {available&&!publicKey&&<p>이 계정에 백그라운드 알림을 연결하면 설정할 수 있습니다.</p>}
    {message&&<p role="status">{message}</p>}
  </div>;
}
