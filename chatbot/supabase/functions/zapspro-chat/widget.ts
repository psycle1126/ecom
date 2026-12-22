export const widget = `(() => {
  if (/\\/member\\/(?:login|logout|naver|kakao|apple|facebook)/i.test(location.pathname)) localStorage.removeItem('zaps_chat_session');
  if (window.__zapsChat) return;
  window.__zapsChat = true;
  const endpoint = document.currentScript.src.split('?')[0];
  const menu = {
    '해충별': ['바퀴벌레', '개미', '모기', '파리', '진드기', '빈대', '바이러스'],
    '상품 조회': ['제품 검색', '잡스프로 이달의 혜택'],
    '재입고문의': ['제품 검색 후 재입고 요청'],
    '대량구매문의': ['제품 검색 후 대량구매 문의'],
    '고객관리': ['신규가입혜택', '신규가입신청', '가입시 필수자료', '고객정보변경'],
    '주문/배송/교환/반품': ['주문내역확인', '주문정보변경', '배송조회', '교환/반품신청', '교환/반품조회'],
    '고객센터': ['Q&A 게시판', 'MSDS 확인', '견적서요청', '계산서발급']
  };
  const links = {
    '잡스프로 이달의 혜택': 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001009',
    '신규가입혜택': 'https://www.zapspro.co.kr/board/view.php?period=all&bdId=event&sno=33',
    '신규가입신청': 'https://www.zapspro.co.kr/member/join_agreement.php',
    '가입시 필수자료': 'https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=212',
    '고객정보변경': 'https://www.zapspro.co.kr/mypage/index.php',
    '주문내역확인': 'https://www.zapspro.co.kr/mypage/index.php',
    '주문정보변경': 'https://www.zapspro.co.kr/mypage/mypage_qa.php',
    '배송조회': 'https://www.zapspro.co.kr/mypage/index.php',
    '교환/반품조회': 'https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillSch.do?mCode=MN029',
    'MSDS 확인': 'https://www.zapspro.co.kr/board/list.php?bdId=msds',
    '견적서요청': 'https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=214',
    '계산서발급': 'https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=213'
  };
  const pestLinks = {
    '바퀴벌레':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story1.html',
    '개미':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story2.html',
    '모기':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story3.html',
    '진드기':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story5.html',
    '쥐':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story6.html',
    '세균/바이러스':'https://www.zapspro.co.kr/main/html.php?htmid=proc/pest_story7.html'
  };
  const pestGuide = {
    '바퀴벌레': { description: '따뜻하고 어두운 틈이나 물·먹이가 있는 곳에 숨는 해충입니다. 흔적과 이동 경로를 함께 살펴보세요.', methods: '음식물과 물기를 정리하고, 틈새와 배관 주변을 점검해 막아 주세요. 끈끈이 트랩으로 출현 위치를 확인하고 필요하면 전문 방제업체와 상담하세요.', queries: ['바퀴','하이퍼겔','이지겔','울트라 에어로솔'], categoryUrl: 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001013' },
    '개미': { description: '먹이를 찾아 이동하며 실내외 틈과 벽면을 따라 이동 경로를 만들 수 있습니다.', methods: '식품을 밀폐하고 당분·부스러기를 치우세요. 이동 경로와 유입 틈을 확인해 관리하고, 유인제 등 제품은 표시된 대상과 사용방법을 확인하세요.', queries: ['개미'], categoryUrl: 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001006' },
    '모기': { description: '물 고임 주변에서 번식할 수 있어 주변 환경과 유입 경로를 함께 확인하는 것이 중요합니다.', methods: '화분 받침·배수구 등 고인 물을 없애고 방충망과 출입문 틈을 점검하세요. 실내외 방제 제품은 제품 표시의 대상·장소·주의사항을 먼저 확인하세요.', queries: ['모기'], categoryUrl: 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001002' },
    '파리': { description: '음식물·쓰레기 등 유기물 주변에 모일 수 있는 위생 해충입니다.', methods: '쓰레기와 음식물 잔여물을 자주 정리하고 보관 용기를 덮어 주세요. 방충망을 점검하고 끈끈이 트랩은 표시된 설치 장소와 주의사항에 따라 사용하세요.', queries: ['파리'] },
    '진드기': { description: '종류와 서식 환경이 다양하므로 발견 장소와 형태를 확인한 뒤 관리 방법을 정하는 것이 좋습니다.', methods: '실내를 청소하고 침구·의류는 소재 표시를 확인해 세탁·건조하세요. 야외에서는 긴 옷을 착용하고 귀가 후 의류와 몸을 확인하세요. 제품 사용 전 대상 진드기와 사용 장소를 라벨에서 확인하세요.', queries: ['진드기'], categoryUrl: 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001005' },
    '빈대': { description: '침대 주변 틈, 봉제선, 가구 이음부 등에서 흔적을 확인할 수 있는 흡혈 해충입니다.', methods: '침구와 침대 프레임의 흔적을 살펴보고, 세탁 가능한 물품은 섬유 표시를 확인해 세탁·건조하세요. 방 안 물건을 다른 공간으로 옮기지 말고 발견 시 전문 방제업체에 상담하세요.', queries: ['빈대'] },
    '바이러스': { description: '바이러스는 눈으로 확인할 수 없어 제품 표시와 공공 보건 지침에 맞춘 위생 관리가 필요합니다.', methods: '손 위생과 환기를 실천하고 자주 접촉하는 표면은 표면용으로 표시된 제품을 사용하세요. 희석·접촉시간·환기·보호구 등은 해당 제품 라벨과 안전자료를 따르세요.', queries: ['바이러스', '세균', '살균'], categoryUrl: 'https://www.zapspro.co.kr/goods/goods_list.php?cateCd=001012' }
  };
  const hanjin='https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillSch.do?mCode=MN029';
  const answers={
    '잡스프로 이달의 혜택':'잡스프로 이달의 혜택 페이지에서 현재 진행 중인 상품을 확인해 주세요.',
    '신규가입혜택':'신규가입 혜택과 적용 조건은 이벤트 안내 페이지에서 확인해 주세요.',
    '신규가입신청':'사업자 회원가입 페이지에서 신청할 수 있습니다.',
    '가입시 필수자료':'사업자 가입에 필요한 서류와 안내를 확인해 주세요.',
    '고객정보변경':'로그인 후 마이페이지에서 회원 정보를 확인하고 변경해 주세요.',
    '주문내역확인':'로그인 후 마이페이지 주문내역에서 주문 상태를 확인해 주세요.',
    '주문정보변경':'주문번호와 변경할 내용을 1:1 문의로 접수해 주세요. 출고 상태에 따라 변경 가능 여부가 달라질 수 있습니다.',
    'MSDS 확인':'제품명을 기준으로 MSDS 자료실에서 최신 자료를 확인해 주세요.',
    '견적서요청':'견적서 요청 방법과 필요한 자료를 안내 페이지에서 확인해 주세요.',
    '계산서발급':'계산서 발급 방법과 필요한 자료를 안내 페이지에서 확인해 주세요.'
  };
  const automaticAnswer=text=>{const q=text.toLowerCase();if(q.includes('재입고'))return '상품 조회 메뉴에서 제품을 선택해 재입고 요청을 접수해 주세요.';if(q.includes('대량구매')||q.includes('대량 구매'))return '상품을 검색해 선택한 뒤 업체명, 고객명, 연락처, 이메일주소와 요청 내용을 접수해 주세요.';if(q.includes('배송')||q.includes('운송장'))return '마이페이지 주문내역에서 송장 정보를 확인해 주세요. 송장번호가 없으면 한진택배 운송장 조회를 이용해 주세요.';if(q.includes('교환')||q.includes('반품'))return '교환/반품신청에서 유형과 회수 정보를 입력해 접수해 주세요.';if(q.includes('회원')||q.includes('가입'))return '고객관리 메뉴에서 신규가입혜택, 가입신청, 필수 자료와 고객정보변경을 확인해 주세요.';if(q.includes('msds'))return '고객센터의 MSDS 확인 메뉴에서 자료를 찾아보세요.';return '';};
  const css=document.createElement('style');
  css.textContent='#zapschat{position:fixed;right:12px;bottom:20px;z-index:2147483000;font:14px/1.5 Arial,sans-serif;color:#173044}#zapschat *{box-sizing:border-box}#zapschat button{cursor:pointer;border:0;border-radius:8px;padding:9px 12px;background:#eaf3f4;color:#173044}#zapschat .open{display:block;margin-left:auto;background:#075d65;color:white;border-radius:24px;box-shadow:0 5px 18px #0005}#zapschat .panel{display:none;width:min(390px,calc(100vw - 24px));height:560px;max-height:82vh;background:#fff;border:1px solid #bad1d4;border-radius:15px;box-shadow:0 12px 35px #0005;overflow:hidden;flex-direction:column;margin-bottom:10px}#zapschat .head{background:#075d65;color:white;padding:11px 13px;font-weight:bold}#zapschat .notice{display:block;font-size:12px;font-weight:normal;margin-top:3px;line-height:1.35}#zapschat .body{flex:1;overflow:auto;padding:13px}#zapschat .footer{display:flex;gap:5px;padding:8px 9px;border-top:1px solid #dbe6e8;background:#fff;flex:0 0 auto}#zapschat .footer button{flex:1;min-width:0;padding:6px 3px;font-size:10px;line-height:1.2;white-space:nowrap}#zapschat .item{display:block;width:100%;margin:6px 0;text-align:left;white-space:normal}#zapschat .bubble{padding:9px;margin:7px 0;border-radius:9px;background:#edf4f5;white-space:pre-wrap;overflow-wrap:anywhere}#zapschat .customer{background:#d5eee9;margin-left:10%}#zapschat .actions{display:flex;gap:6px;margin-bottom:8px}#zapschat .actions button{flex:1}#zapschat .composer{display:none;border-top:1px solid #ddd;padding:10px}#zapschat .form{display:grid;grid-template-columns:1fr 1fr;gap:7px}#zapschat .form label{font-size:12px;color:#355}#zapschat .form input,#zapschat .form textarea{display:block;width:100%;min-width:0;padding:8px;border:1px solid #b5c9ca;border-radius:7px;font:inherit}#zapschat .form textarea{min-height:60px;resize:vertical}#zapschat .form .wide{grid-column:1/-1}#zapschat .link-button{display:flex;align-items:center;justify-content:center;min-height:46px;width:100%;padding:10px 13px;margin:7px 0;border:1px solid #075d65;border-radius:9px;background:linear-gradient(145deg,#087984,#075d65);color:#fff;text-decoration:none;font-weight:700;text-align:center;box-shadow:0 3px 8px #163b4b2b;overflow-wrap:anywhere}#zapschat .link-button:hover{background:#064f56}#zapschat .product{border:1px solid #d6e4e5;border-radius:9px;padding:10px;margin:9px 0;background:#fff}#zapschat .product-main{display:flex;align-items:center;gap:10px}#zapschat .product label{display:flex;flex:1;min-width:0;gap:9px;align-items:center;cursor:pointer;font-weight:600}#zapschat .product label span{overflow-wrap:anywhere}#zapschat .product img{width:56px;height:56px;flex:0 0 56px;object-fit:contain;border:1px solid #e2eaec;border-radius:7px;background:#fff}#zapschat .product-open{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin-top:9px;padding:10px 12px;border-radius:9px;background:#075d65;color:#fff;text-decoration:none;font-weight:700;text-align:center;box-shadow:0 2px 5px #0002}#zapschat .product-open:hover{background:#064f56}#zapschat .item{padding:12px 13px;min-height:44px}#zapschat .muted{font-size:12px;color:#506674}#zapschat .consent{grid-column:1/-1;display:flex;gap:6px;align-items:start;font-size:12px}#zapschat .consent input{width:auto}#zapschat .send{grid-column:1/-1;background:#075d65;color:#fff}#zapschat .error{color:#a00}';
  document.head.append(css);
  const root=document.createElement('div');root.id='zapschat';root.innerHTML='<div class="panel"><div class="head">닥터잡스 고객센터<span class="notice">상담 내용을 입력하면 답변 확인을 위해 안전하게 접수됩니다.</span></div><div class="body"></div><div class="footer"></div></div><button class="open">💬 닥터잡스</button>';document.body.append(root);
  const panel=root.querySelector('.panel'),body=root.querySelector('.body'),footer=root.querySelector('.footer');let category='',topic='',view='menu',selectedProduct=null,chat=null,localNotice='',closing=false,lastRenderedAt='',chatRefreshBusy=false;
  try{chat=JSON.parse(localStorage.getItem('zaps_chat_session')||'null')}catch(_){chat=null}
  const add=(txt,cls='')=>{const e=document.createElement('div');e.className='bubble '+cls;e.textContent=txt;body.append(e);body.scrollTop=body.scrollHeight;return e};
  const button=(txt,fn,cls='item')=>{const b=document.createElement('button');b.className=cls;b.textContent=txt;b.onclick=fn;body.append(b);return b};
  const navigation=(back)=>{footer.innerHTML='';const c=document.createElement('button');c.textContent='상담원연결';c.title='상담원에게 문의하기';c.onclick=escalate;footer.append(c);const b=document.createElement('button');b.textContent='← 이전';b.onclick=back;const h=document.createElement('button');h.textContent='⌂ 처음';h.title='처음으로';h.onclick=rootView;footer.append(b,h)};
  const link=(txt,url)=>{const a=document.createElement('a');a.className='link-button';a.href=url;a.target='_self';a.rel='noopener noreferrer';a.textContent=(txt.includes('잡스프로 이달의 혜택')?'잡스프로 이달의 상품 보러가기':txt)+' ↗';body.append(a)};
  const api=async(action,payload={},method='POST')=>{let url=endpoint+'?action='+encodeURIComponent(action);if(method==='GET')for(const [k,v] of Object.entries(payload))url+='&'+encodeURIComponent(k)+'='+encodeURIComponent(v);const r=await fetch(url,{method,headers:{'content-type':'application/json'},body:method==='POST'?JSON.stringify(payload):undefined});if(!r.ok)throw Error('상담 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.');return r.json()};
  const rootView=()=>{view='menu';body.innerHTML='';add('원하시는 문의 메뉴를 선택해 주세요.');Object.keys(menu).forEach(c=>button(c,()=>subView(c)));navigation(()=>{panel.style.display='none'})};
  const subView=c=>{category=c;view='menu';body.innerHTML='';add(c);menu[c].forEach(t=>button(t,()=>detail(t)));navigation(rootView)};
  const pestInfo=async pest=>{
    view='pest';body.innerHTML='';
    const guide=pestGuide[pest];
    add(pest+' 설명');add(guide.description);
    add('방역 방법');add(guide.methods);
    add('잡스 제품 추천');
    const results=document.createElement('div');body.append(results);
    try{
      const found=new Map();
      for(const query of guide.queries){const data=await api('products',{q:query},'GET');(data.products||[]).forEach(product=>found.set(String(product.goods_no),product))}
      const products=[...found.values()].filter(product=>{const name=String(product.name||'').replace(/\\s+/g,'');return !name.includes('먹이캡')&&!name.includes('모니터링트랩')}).slice(0,5);
      products.forEach(product=>{
        const card=document.createElement('div');card.className='product';
        const main=document.createElement('div');main.className='product-main';
        if(product.image_url){const img=document.createElement('img');img.src=product.image_url;img.alt=product.name+' 상품 이미지';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();main.append(img)}
        const name=document.createElement('span');name.textContent=product.name;name.style.cssText='font-weight:600;overflow-wrap:anywhere';main.append(name);card.append(main);
        const open=document.createElement('a');open.className='product-open';open.href='https://www.zapspro.co.kr/goods/goods_view.php?goodsNo='+encodeURIComponent(product.goods_no);open.target='_blank';open.rel='noopener noreferrer';open.textContent='상품 상세 확인 ↗';card.append(open);results.append(card);
      });
    }catch(_){}
    link('상품 더보기',guide.categoryUrl||'https://www.zapspro.co.kr/goods/goods_list.php');
    navigation(()=>subView(category));
  };
  const detail=t=>{topic=t;body.innerHTML='';
    if(pestGuide[t]){pestInfo(t);return}
    if(t==='제품 검색'){productSearch('browse');return}
    if(t==='제품 검색 후 재입고 요청'){productSearch('restock');return}
    if(t==='제품 검색 후 대량구매 문의'){productSearch('bulk');return}
    if(t==='교환/반품신청'){exchangeForm();return}
    if(t==='교환/반품조회'){add('회수용 운송장번호가 있으면 한진택배에서 배송 상태를 확인할 수 있습니다.');link('한진택배 운송장 조회',links[t]);navigation(()=>subView(category));return}
    if(t==='배송조회'){add('최근 주문과 송장 정보는 마이페이지 주문내역에서 확인하세요. 송장번호가 연결되어 있지 않으면 한진택배 조회 페이지에서 직접 조회할 수 있습니다.');link('마이페이지 주문내역',links[t]);link('한진택배 운송장 조회',hanjin);navigation(()=>subView(category));return}
    if(t==='Q&A 게시판'){add('해충별 자료를 선택하세요.');Object.entries(pestLinks).forEach(([name,url])=>button(name,()=>{window.open(url,'_blank','noopener');}));navigation(()=>subView(category));return}
    add(answers[t]||t+' 관련 내용을 확인해 주세요.');if(links[t])link(t+' 바로가기',links[t]);else add('상담원에게 문의해 주세요.');button('상담원에게 질문하기',escalate);navigation(()=>subView(category));};
  const productSearch=mode=>{view='products';selectedProduct=null;body.innerHTML='';add('고도몰 상품명으로 검색하고 상품을 선택해 주세요.');
    const form=document.createElement('div');form.className='form';const q=document.createElement('input');q.placeholder='제품명 검색';q.className='wide';const go=document.createElement('button');go.textContent='검색';go.className='wide';form.append(q,go);body.append(form);const results=document.createElement('div');body.append(results);
    const search=async()=>{const term=q.value.trim();if(term.length<2){results.textContent='두 글자 이상 입력해 주세요.';return}go.disabled=true;results.textContent='상품을 찾고 있습니다.';try{const data=await api('products',{q:term},'GET');results.innerHTML='';if(!data.products?.length){results.textContent='검색된 상품이 없습니다.';return}data.products.forEach(p=>{const card=document.createElement('div');card.className='product';const main=document.createElement('div');main.className='product-main';const label=document.createElement('label');const radio=document.createElement('input');radio.type='radio';radio.name='zaps-selected-product';radio.value=p.goods_no;radio.onchange=()=>{selectedProduct=p;continueButton.disabled=false};const text=document.createElement('span');text.textContent=p.name;label.append(radio,text);if(p.image_url){const img=document.createElement('img');img.src=p.image_url;img.alt=p.name+' 상품 이미지';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();main.append(img)}main.append(label);card.append(main);const a=document.createElement('a');a.className='product-open';a.href='https://www.zapspro.co.kr/goods/goods_view.php?goodsNo='+encodeURIComponent(p.goods_no);a.target='_blank';a.rel='noopener noreferrer';a.textContent='상품 확인 바로가기 ↗';card.append(a);results.append(card)})}catch(e){results.textContent=e.message}finally{go.disabled=false}};
    go.onclick=search;q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};
    const continueButton=button(mode==='browse'?'선택한 상품 보기':'선택한 상품으로 요청 양식 열기',()=>{if(!selectedProduct)return;if(mode==='browse'){window.open('https://www.zapspro.co.kr/goods/goods_view.php?goodsNo='+encodeURIComponent(selectedProduct.goods_no),'_blank','noopener');return}if(mode==='restock')requestForm('재입고문의',()=>productSearch('restock'));else requestForm('대량구매문의',()=>productSearch('bulk'))});continueButton.disabled=true;navigation(()=>subView(category));};
  const profileFromPage=()=>{let saved={};try{saved=JSON.parse(sessionStorage.getItem('zaps_customer_profile')||'{}')}catch(_){}
    const selectors={company:['[name="companyNm"]','[name="company_name"]','[name="businessName"]'],name:['[name="memNm"]','[name="memberName"]','[name="mem_name"]'],phone:['[name="cellPhone"]','[name="cellphone"]','[name="memPhone"]'],email:['[name="memEmail"]','[name="email"]','[name="mem_email"]'],address:['[name="address"]','[name="shippingAddress"]']};
    for(const [key,list] of Object.entries(selectors)){if(saved[key])continue;for(const selector of list){const node=document.querySelector(selector);if(node?.value){saved[key]=node.value;break}}}return saved};
  const field=(form,label,name,value='',type='text',wide=false)=>{const l=document.createElement('label');if(wide)l.className='wide';l.textContent=label;const input=type==='textarea'?document.createElement('textarea'):document.createElement('input');if(type!=='textarea')input.type=type;input.name=name;input.value=value||'';input.maxLength=type==='textarea'?500:(name==='email'?160:name==='phone'?32:name==='return_address'?220:120);l.append(input);form.append(l);return input};
  const requestForm=(kind,back=()=>subView(category))=>{view='request';body.innerHTML='';add(kind+' 요청 정보를 입력해 주세요.');const data=profileFromPage();const form=document.createElement('div');form.className='form';
    const company=field(form,'업체명','company',data.company);const name=field(form,'고객명','name',data.name);const phone=field(form,'연락처','phone',data.phone,'tel');const email=field(form,'이메일주소','email',data.email,'email');
    if(selectedProduct){const product=field(form,'선택 상품','product',selectedProduct.name,'text',true);product.readOnly=true}
    const details=kind==='대량구매문의'?field(form,'문의내용 (수량 등)','details','','textarea',true):null;
    const address=['교환','반품'].includes(kind)?field(form,'회수주소','return_address',data.address||'','text',true):null;
    const reason=['교환','반품'].includes(kind)?field(form,'반품사유','reason','','textarea',true):null;
    const consent=document.createElement('label');consent.className='consent';const check=document.createElement('input');check.type='checkbox';const consentText=document.createElement('span');consentText.textContent='입력한 연락처와 요청 내용을 확인 및 답변을 위해 저장하는 데 동의합니다.';consent.append(check,consentText);form.append(consent);
    const send=document.createElement('button');send.className='send';send.textContent='요청 접수';form.append(send);body.append(form);send.onclick=async()=>{const values=[company.value.trim(),name.value.trim(),phone.value.trim(),email.value.trim()];if(values.some(v=>!v)||!check.checked){add('업체명, 고객명, 연락처, 이메일주소를 입력하고 개인정보 처리 동의를 확인해 주세요.','error');return}if(kind==='대량구매문의'&&!details.value.trim()){add('대량구매 문의 내용을 입력해 주세요.','error');return}
      if(address&&!address.value.trim()){add('회수주소를 입력해 주세요.','error');return}if(reason&&!reason.value.trim()){add('반품사유를 입력해 주세요.','error');return}
      const profile={company:values[0],name:values[1],phone:values[2],email:values[3],address:address?.value||data.address||''};sessionStorage.setItem('zaps_customer_profile',JSON.stringify(profile));const productName=selectedProduct?.name||'';const bodyText=['요청 유형: '+kind,'상품명: '+productName,'업체명: '+values[0],'고객명: '+values[1],'연락처: '+values[2],'이메일주소: '+values[3],...(address?['회수주소: '+address.value.trim()]:[]),...(reason?['반품사유: '+reason.value.trim()]:[]),...(details?['문의내용: '+details.value.trim()]:[])].join('\\n');send.disabled=true;try{chat=await api('start',{message:bodyText,topic:category+' / '+(['교환','반품'].includes(kind)?'교환/반품접수 / ':'')+kind+' / '+productName});localStorage.setItem('zaps_chat_session',JSON.stringify(chat));localNotice='접수되었습니다. 확인 후 연락 드리겠습니다.';view='chat';lastRenderedAt='';await render()}catch(e){add(e.message,'error')}finally{send.disabled=false}};navigation(back);
  };
  const exchangeForm=()=>{body.innerHTML='';add('교환 또는 반품을 선택해 접수해 주세요.');button('교환 신청',()=>requestForm('교환',exchangeForm));button('반품 신청',()=>requestForm('반품',exchangeForm));navigation(()=>subView(category));};
  const escalate=()=>{view='chat';body.innerHTML='';add('문의 내용을 남겨 주시면 담당자가 확인하고 답변합니다. 입력하신 내용은 상담 처리를 위해 저장됩니다.');const input=document.createElement('textarea');input.maxLength=2000;input.placeholder='문의 내용을 입력하세요';input.style.cssText='width:100%;min-height:72px';body.append(input);const send=button('문의 보내기',async()=>{const message=input.value.trim();if(!message)return;send.disabled=true;try{chat=await api('start',{message,topic:category+' / '+topic});localStorage.setItem('zaps_chat_session',JSON.stringify(chat));localNotice='';view='chat';lastRenderedAt='';await render()}catch(e){add(e.message,'error')}finally{send.disabled=false}});navigation(()=>subView(category))};
  const render=async()=>{if(!chat||chatRefreshBusy)return;chatRefreshBusy=true;try{const data=await api('messages',chat);if(data.status==='closed'){chat=null;localStorage.removeItem('zaps_chat_session');localNotice='';lastRenderedAt='';rootView();add('채팅이 종료되었습니다.');return}if(view!=='chat'||panel.style.display!=='flex')return;const messages=data.messages||[];const stamp=data.last_activity_at||messages.map(m=>m.id).join(':');if(stamp===lastRenderedAt)return;lastRenderedAt=stamp;view='chat';body.innerHTML='';messages.forEach(m=>add((m.sender==='staff'?'상담원: ':'고객: ')+m.body,m.sender));if(localNotice)add('자동 안내: '+localNotice);const area=document.createElement('textarea');area.maxLength=2000;area.placeholder='추가 문의를 입력하세요';area.style.cssText='width:100%;min-height:55px';body.append(area);button('추가 문의 보내기',async()=>{if(!area.value.trim())return;try{await api('send',{...chat,message:area.value.trim()});area.value='';lastRenderedAt='';await render()}catch(e){add(e.message,'error')}});navigation(()=>subView(category))}catch(e){add(e.message,'error')}finally{chatRefreshBusy=false}};
  root.querySelector('.open').onclick=()=>{const shown=panel.style.display==='flex';panel.style.display=shown?'none':'flex';if(!shown){if(chat)render();else rootView()}};
  setInterval(()=>{if(chat&&view==='chat'&&panel.style.display==='flex'&&document.visibilityState==='visible')render()},8000);
})();`;

