// Hwang Soo Hyun — Archive
// 화면은 data/ 안의 JSON을 읽어서 그린다. 주소는 #/works 처럼 # 뒤로 나뉜다.

const HOME = 'https://soohyunhwang.com';
const app = document.getElementById('app');
const DATA = {};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (p) => (p && p.startsWith('/') ? HOME + encodeURI(p) : p);
const today = () => { const d = new Date(); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); };

const MENU = [
  ['works', '작품 Works'],
  ['memos', '메모 Memos'],
  ['terms', '용어 Terms'],
  ['references', '레퍼런스 References'],
  ['access', '로그인 · 열람 신청 Access'],
];

const TYPES = {
  process: ['일지', '스코어', '리허설 영상', '리허설 사진', '녹음', '리서치'],
  presentation: ['사진', '영상', '문서', '글'],
};
const TAB_DESC = {
  process: '작품이 만들어지는 동안의 기록 — 일지, 스코어, 리허설, 녹음, 리서치.',
  presentation: '관객 앞에 놓인 작품의 기록 — 사진, 영상, 문서, 글.',
};
const MEMO_TYPES = ['글', '이미지', '드로잉', '읽은 것', '본 것'];
const REF_TYPES = ['책·글', '작가·작품', '공연·전시', '개념', '영상·음악'];

async function load(name) {
  if (DATA[name]) return DATA[name];
  try { const r = await fetch('data/' + name + '.json', { cache: 'no-cache' }); DATA[name] = r.ok ? await r.json() : []; }
  catch { DATA[name] = []; }
  return DATA[name];
}

// 공개된 것만 보인다. 잠긴 것은 제목과 잠금 표시만.
const visible = (it) => !it.visibility || it.visibility === '공개';

function aside(current, extra = '') {
  return `<aside>
    <a class="name sans" href="#/">Hwang Soo Hyun — Archive</a>
    ${extra}
    <nav aria-label="메뉴">${MENU.map(([k, l]) => `<a href="#/${k}" class="${k === current ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="foot muted"><a class="sans" style="font-size:15px" href="${HOME}">soohyunhwang.com ↗</a></div>
  </aside>`;
}

function cover() {
  return `<div class="cover">
    <header class="sans"><a href="#/">Hwang Soo Hyun — Archive</a><a href="${HOME}">soohyunhwang.com ↗</a></header>
    <nav>${MENU.map(([k, l]) => `<a href="#/${k}">${l}</a>`).join('')}</nav>
  </div>`;
}

async function works() {
  const ws = await load('works');
  const rows = ws.map((w) => `<a class="row" href="#/works/${encodeURIComponent(w.slug)}">
      <span class="y">${esc(w.year)}</span>
      <span class="t">${esc(w.ko)}</span>
      <span class="thumb">${w.images[0] ? `<img loading="lazy" src="${img(w.images[0])}" alt="">` : ''}</span>
    </a>`).join('');
  return `<div class="split">${aside('works')}
    <main><div class="head"><span>작품</span><span>${ws.length}</span></div>${rows}<div class="end"></div></main></div>`;
}

function boxes(list) {
  if (!list.length) return '<span class="empty">아직 공개된 기록이 없어요.</span>';
  return `<div class="grid">${list.map((it) => {
    const inner = it.locked
      ? `<div class="box">🔒 ${esc(it.visibility || '잠김')}</div>`
      : `<div class="box">${it.thumb ? `<img loading="lazy" src="${img(it.thumb)}" alt="">` : esc(it.type)}</div>`;
    const body = `${inner}<div class="cap">${esc(it.title || '')}${it.date ? `<br><span class="muted">${esc(it.date)}</span>` : ''}</div>`;
    return it.href && !it.locked ? `<a href="${esc(it.href)}" target="_blank" rel="noopener">${body}</a>` : `<div>${body}</div>`;
  }).join('')}</div>`;
}

async function work(slug, tab) {
  const ws = await load('works');
  const items = await load('items');
  const w = ws.find((x) => x.slug === slug);
  if (!w) return notFound();
  tab = tab === 'process' ? 'process' : 'presentation';
  const mine = items.filter((it) => it.work === slug && it.tab === tab)
    .map((it) => (visible(it) ? it : { ...it, locked: true }));

  const rows = TYPES[tab].map((type) => {
    let list = mine.filter((it) => it.type === type);
    if (tab === 'presentation' && type === '사진') {
      const sel = w.images.slice(0, 3).map((p) => ({ type, thumb: p, href: img(p), title: '' }));
      list = sel.concat(list);
    }
    return `<div class="type"><span class="k">${type}</span>${boxes(list)}</div>`;
  }).join('');

  const url = `soohyunhwang.com/archive/#/works/${encodeURIComponent(slug)}`;
  const cite = `황수현. 〈${w.ko}〉${w.en && w.en !== w.ko ? ` (${w.en})` : ''}, ${w.year}. 황수현 작업 아카이브.\n${url}\n(접근일: ${today()})`;

  const extra = `<div class="block">
      <h1 class="title">${esc(w.ko)}</h1>
      <span class="muted">${esc(w.en || '')}${w.year ? ' · ' + esc(w.year) : ''}</span>
    </div>
    <div class="block"><span class="label">공식 링크</span><a href="${w.home}">soohyunhwang.com에서 보기 ↗</a></div>
    <div class="block"><button class="sans" style="text-align:left" onclick="this.nextElementSibling.hidden=!this.nextElementSibling.hidden">출처 표기</button><div class="cite" hidden>${esc(cite)}</div></div>`;

  return `<div class="split">${aside('works', extra)}
    <main>
      <div class="tabs sans">
        <button class="${tab === 'process' ? 'on' : ''}" onclick="go('#/works/${encodeURIComponent(slug)}/process')">Process</button>
        <button class="${tab === 'presentation' ? 'on' : ''}" onclick="go('#/works/${encodeURIComponent(slug)}/presentation')">Presentation</button>
      </div>
      <p class="desc">${TAB_DESC[tab]}</p>
      ${rows}<div class="end"></div>
    </main></div>`;
}

async function listPage(key, title, types) {
  const all = await load(key);
  const items = all.map((it) => (visible(it) ? it : { ...it, locked: true }));
  const rows = types.map((type) => `<div class="type"><span class="k">${type}</span>${boxes(items.filter((it) => it.type === type))}</div>`).join('');
  return `<div class="split">${aside(key)}<main><div class="head"><span>${title}</span><span>${all.length}</span></div>${rows}<div class="end"></div></main></div>`;
}

async function terms() {
  const all = (await load('terms')).filter(visible);
  const rows = all.length
    ? all.map((t) => `<div class="type"><span class="k">${esc(t.term)}</span><div>${esc(t.text || '')}${t.works ? `<div class="muted">${esc(t.works)}</div>` : ''}</div></div>`).join('')
    : '<div class="type"><span class="k">—</span><span class="empty">용어집을 옮기는 중이에요.</span></div>';
  return `<div class="split">${aside('terms')}<main><div class="head"><span>용어</span><span>${all.length}</span></div>${rows}<div class="end"></div></main></div>`;
}

function access() {
  return `<div class="split">${aside('access')}<main>
    <div class="head"><span>로그인 · 열람 신청</span><span></span></div>
    <div class="type"><span class="k">로그인</span>
      <div class="form"><p class="note">협업자와 열람이 허락된 연구자는 이메일로 로그인해요. (준비 중)</p>
        <input type="email" placeholder="이메일" disabled><button class="btn" disabled>로그인 링크 받기</button></div></div>
    <div class="type"><span class="k">열람 신청</span>
      <div class="form"><p class="note">잠긴 자료는 작품별로 열람을 신청할 수 있어요. 승인되면 1·3·6개월 동안 볼 수 있고, 한 번 연장할 수 있어요. (준비 중)</p>
        <input placeholder="이름" disabled><input placeholder="소속" disabled><input type="email" placeholder="이메일" disabled>
        <select disabled><option>작품 선택</option></select>
        <select disabled><option>기간 — 1개월</option><option>3개월</option><option>6개월</option></select>
        <textarea rows="3" placeholder="연구 목적" disabled></textarea>
        <button class="btn" disabled>신청하기</button></div></div>
    <div class="end"></div></main></div>`;
}

function notFound() {
  return `<div class="split">${aside('')}<main><p>찾는 페이지가 없어요. <a href="#/works">작품 목록으로</a></p></main></div>`;
}

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  let html;
  switch (parts[0]) {
    case '': html = cover(); break;
    case 'works': html = parts[1] ? await work(parts[1], parts[2]) : await works(); break;
    case 'memos': html = await listPage('memos', '메모', MEMO_TYPES); break;
    case 'terms': html = await terms(); break;
    case 'references': html = await listPage('references', '레퍼런스', REF_TYPES); break;
    case 'access': html = access(); break;
    default: html = notFound();
  }
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

window.go = (h) => { location.hash = h; };
window.addEventListener('hashchange', route);
route();
