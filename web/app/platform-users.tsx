'use client';

import {useEffect, useState, type FormEvent} from 'react';

type User = {username: string; name: string; email: string; role: string; active: boolean};
const endpoint = '/api/platform-auth/users';

export default function PlatformUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [promotion, setPromotion] = useState<{username:string; active:boolean} | null>(null);
  const [role, setRole] = useState('BRONZE');

  async function load() {
    const response = await fetch(endpoint, {cache: 'no-store'});
    if (!response.ok) throw new Error('계정 목록을 불러올 수 없습니다.');
    const data = await response.json().catch(() => null);
    if (!Array.isArray(data?.users)) throw new Error('계정 목록 응답을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    setUsers(data.users);
  }

  useEffect(() => {void load().catch(error => setMessage(error.message));}, []);

  async function save(method: string, data: Record<string, unknown>, form?: HTMLFormElement) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(endpoint, {method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)});
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw new Error(result?.error || '계정 변경 결과를 확인할 수 없습니다. 새로고침해 계정 상태를 확인해 주세요.');
      form?.reset();
      if (form) setRole('BRONZE');
      await load();
      setMessage('저장했습니다.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save('POST', Object.fromEntries(new FormData(event.currentTarget)), event.currentTarget);
  }

  return <section className="panel staff-account-panel">
    <h2>사용자 계정 및 권한</h2>
    <form className="staff-account-form" onSubmit={add}>
      <label>아이디 <input name="username" required minLength={3} maxLength={64}/></label>
      <label>이름 <input name="name" required maxLength={100}/></label>
      <label>회사 이메일 <input name="email" type="email" placeholder="이름@pharmcle.com"/></label>
      <label>비밀번호 <input name="password" type="password" required minLength={role === 'BRONZE' ? 8 : 12} maxLength={128} placeholder={role === 'BRONZE' ? '8자 이상' : '12자 이상'} autoComplete="new-password"/></label>
      <label>등급 <select name="role" value={role} onChange={event=>setRole(event.target.value)}><option value="BRONZE">브론즈 · 읽기</option><option value="ADMIN">관리자 · 편집</option></select></label>
      <button className="button-primary" disabled={busy}>계정 추가</button>
    </form>
    {message && <p role="status">{message}</p>}
    <ul className="staff-account-list">{users.map(user => <li key={user.username}>
      <span>{user.name} · {user.username} {user.email && '· ' + user.email}</span>
      {user.role === 'MASTER' ? <strong>마스터</strong> : <>
        <select aria-label={user.username + ' 권한'} disabled={busy} value={user.role}
          onChange={event => {
            const nextRole = event.target.value;
            if (nextRole === 'ADMIN') setPromotion(user);
            else void save('PATCH', {...user, role:nextRole});
          }}>
          <option value="BRONZE">브론즈</option><option value="ADMIN">관리자</option>
        </select>
        <button className="button-outline" disabled={busy} onClick={() => void save('PATCH', {...user, active:!user.active})}>
          {user.active ? '접근 차단' : '접근 허용'}
        </button>
      </>}
    </li>)}</ul>
    {promotion && <form className="staff-account-form" onSubmit={event=>{
      event.preventDefault();
      const newPassword = String(new FormData(event.currentTarget).get('newPassword') ?? '');
      void save('PATCH', {...promotion,role:'ADMIN',newPassword});
      setPromotion(null);
    }}>
      <label>{promotion.username} 관리자용 새 비밀번호
        <input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/>
      </label>
      <button className="button-primary" disabled={busy}>관리자로 변경</button>
      <button className="button-outline" type="button" onClick={()=>setPromotion(null)}>취소</button>
    </form>}
  </section>;
}

