export const dynamic = 'force-dynamic';

export default async function Login({searchParams}: {searchParams: Promise<{error?: string; assistant?: string}>}) {
  const {error, assistant} = await searchParams;
  return <main style={{minHeight:'100vh', display:'grid', placeItems:'center', padding:'24px'}}>
    <form className="panel" action="/api/platform-auth/login" method="post" style={{display:'grid', gap:'16px', width:'min(100%, 400px)', padding:'28px'}}>
      <h1>팜클 플랫폼 로그인</h1>
      {assistant === 'sunny' && <input name="assistant" type="hidden" value="sunny"/>}
      <label>아이디 <input name="username" autoComplete="username" maxLength={64} required /></label>
      <label>비밀번호 <input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
      {error && <p role="alert">{error === '2' ? '로그인 서비스에 연결할 수 없습니다.' : '로그인할 수 없습니다. 입력 내용 또는 계정 상태를 확인해 주세요.'}</p>}
      <button className="button-primary" type="submit">로그인</button>
    </form>
  </main>;
}

