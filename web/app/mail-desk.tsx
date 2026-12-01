'use client';

const destinations=[
  {label:'LG U+ 메일함',symbol:'U+',url:'https://secured.uplusworks.co.kr/mai/',detail:'U+웍스 받은편지함'},
  {label:'구글 메일함',symbol:'G',url:'https://mail.google.com/mail/u/0/#inbox',detail:'Google 받은편지함'},
  {label:'네이버 메일함',symbol:'N',url:'https://mail.naver.com/',detail:'네이버 받은메일함'},
  {label:'LG U+ 결재할 문서',symbol:'✓',url:'https://secured.uplusworks.co.kr/apr/',detail:'U+웍스 전자결재 미결문서'},
];

export default function MailDesk(){
  return <section className="panel mail-desk" aria-labelledby="mail-desk-title">
    <div className="panel-head"><div><span className="eyebrow">MAIL & APPROVAL</span><h3 id="mail-desk-title">메일 · 전자결재 확인</h3></div></div>
    <p>각 서비스의 로그인된 창에서 메일과 결재 문서를 확인할 수 있습니다. 계정 로그인이 필요한 경우 해당 서비스에서 진행하세요.</p>
    <div className="mail-desk-grid">{destinations.map(item=><a key={item.label} href={item.url} target="_blank" rel="noopener noreferrer" className="mail-desk-link"><span aria-hidden="true">{item.symbol}</span><span><strong>{item.label}</strong><small>{item.detail}</small></span><b aria-hidden="true">↗</b></a>)}</div>
    <small className="mail-desk-note">현재는 서비스 바로가기입니다. 플랫폼 내 메일 목록 수집과 결재 문서 처리는 각 계정의 공식 인증 연결 후 사용할 수 있습니다.</small>
  </section>;
}
