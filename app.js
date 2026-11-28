// Hwang Soo Hyun — Archive
// 작품 목록은 data/works.json, 글은 archive-api(Cloudflare)에서 읽는다.
// 주소는 #/works 처럼 # 뒤로 나뉜다.

const HOME = 'https://soohyunhwang.com';
const API = 'https://archive-api.hwang-soohyun.workers.dev';
const app = document.getElementById('app');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (p) => (p && p.startsWith('/') ? HOME + encodeURI(p) : p);
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const today = () => todayISO().replace(/-/g, '.');

const MENU = [
  ['works', '작품 Works'],
  ['memos', '단상 Fragments'],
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
const KIND_LABEL = { work: '작품 기록', memo: '단상', term: '용어', reference: '레퍼런스' };
const VIS = ['나만 보기', '협업자', '열람 신청', '공개'];

// ---- 로그인 상태 ----
let token = null;
try { token = localStorage.getItem('archive-token'); } catch {}
const isAdmin = () => !!token;
function setToken(t) { token = t; try { t ? localStorage.setItem('archive-token', t) : localStorage.removeItem('archive-token'); } catch {} }

async function api(path, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(API + path, { ...opt, headers });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== '/login') { setToken(null); }
  if (!r.ok) throw new Error(data.error || '오류가 났어요');
  return data;
}

// ---- 데이터 ----
let WORKS = null;
let ENTRIES = null;
async function works() { if (!WORKS) WORKS = await fetch('data/works.json', { cache: 'no-cache' }).then((r) => r.json()); return WORKS; }
async function entries() {
  if (!ENTRIES) { try { ENTRIES = await api('/entries'); } catch { ENTRIES = []; } }
  return ENTRIES;
}
const refresh = () => { ENTRIES = null; };

// 드라이브·유튜브 링크면 미리보기 이미지를 알아서 만든다
function autoThumb(e) {
  if (e.thumb) return img(e.thumb);
  const h = e.href || '';
  let m = h.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/);
  if (m) return `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg`;
  m = h.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w600`;
  if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(h)) return h;
  return '';
}

// ---- 공통 틀 ----
function aside(current, extra = '') {
  const admin = isAdmin() ? `<div class="block"><a href="#/write">+ 새로 쓰기</a><span class="muted">로그인됨 · <button onclick="logout()">로그아웃</button></span></div>` : '';
  return `<aside>
    <a class="name sans" href="#/">Hwang Soo Hyun — Archive</a>
    ${extra}
    <nav aria-label="메뉴">${MENU.map(([k, l]) => `<a href="#/${k}" class="${k === current ? 'on' : ''}">${l}</a>`).join('')}</nav>
    ${admin}
    <div class="foot muted"><a class="sans" style="font-size:15px" href="${HOME}">soohyunhwang.com ↗</a></div>
  </aside>`;
}
const page = (current, main, extra) => `<div class="split">${aside(current, extra)}<main>${main}</main></div>`;

function boxes(list, addHref) {
  const add = isAdmin() && addHref ? `<a href="${addHref}"><div class="box add">+</div></a>` : '';
  if (!list.length && !add) return '<span class="empty">아직 공개된 기록이 없어요.</span>';
  return `<div class="grid">${list.map((it) => {
    if (it.locked) return `<div><div class="box">🔒 ${esc(it.visibility)}</div><div class="cap">${esc(it.title || '')}</div></div>`;
    const t = autoThumb(it);
    const inner = `<div class="box">${t ? `<img loading="lazy" src="${esc(t)}" alt="">` : `<span class="boxtext">${esc(it.title || it.type || '')}</span>`}</div>`;
    const vis = isAdmin() && it.visibility && it.visibility !== '공개' ? ` <span class="vis">${esc(it.visibility)}</span>` : '';
    const cap = `<div class="cap">${esc(it.title || '')}${vis}${it.date ? `<br><span class="muted">${esc(it.date)}</span>` : ''}</div>`;
    const href = it.id ? `#/e/${it.id}` : it.href;
    const ext = it.id ? '' : ' target="_blank" rel="noopener"';
    return `<a href="${esc(href)}"${ext}>${inner}${cap}</a>`;
  }).join('')}${add}</div>`;
}

// ---- 화면들 ----
function cover() {
  return `<div class="cover">
    <header class="sans"><a href="#/">Hwang Soo Hyun — Archive</a><a href="${HOME}">soohyunhwang.com ↗</a></header>
    <nav>${MENU.map(([k, l]) => `<a href="#/${k}">${l}</a>`).join('')}</nav>
  </div>`;
}

async function worksPage() {
  const ws = await works();
  const rows = ws.map((w) => `<a class="row" href="#/works/${encodeURIComponent(w.slug)}">
      <span class="y">${esc(w.year)}</span><span class="t">${esc(w.ko)}</span>
      <span class="thumb">${w.images[0] ? `<img loading="lazy" src="${img(w.images[0])}" alt="">` : ''}</span></a>`).join('');
  return page('works', `<div class="head"><span>작품</span><span>${ws.length}</span></div>${rows}<div class="end"></div>`);
}

async function workPage(slug, tab) {
  const ws = await works();
  const w = ws.find((x) => x.slug === slug);
  if (!w) return notFound();
  tab = tab === 'process' ? 'process' : 'presentation';
  const all = (await entries()).filter((e) => e.kind === 'work' && e.work === slug && e.tab === tab);

  const rows = TYPES[tab].map((type) => {
    let list = all.filter((e) => e.type === type);
    if (tab === 'presentation' && type === '사진') {
      list = w.images.slice(0, 3).map((p) => ({ type, thumb: p, href: img(p) })).concat(list);
    }
    const add = `#/write?kind=work&work=${encodeURIComponent(slug)}&tab=${tab}&type=${encodeURIComponent(type)}`;
    return `<div class="type"><span class="k">${type}</span>${boxes(list, add)}</div>`;
  }).join('');

  const url = `soohyunhwang.com/archive/#/works/${encodeURIComponent(slug)}`;
  const cite = `황수현. 〈${w.ko}〉${w.en && w.en !== w.ko ? ` (${w.en})` : ''}, ${w.year}. 황수현 작업 아카이브.\n${url}\n(접근일: ${today()})`;
  const extra = `<div class="block"><h1 class="title">${esc(w.ko)}</h1><span class="muted">${esc(w.en || '')}${w.year ? ' · ' + esc(w.year) : ''}</span></div>
    <div class="block"><span class="label">공식 링크</span><a href="${w.home}">soohyunhwang.com에서 보기 ↗</a></div>
    <div class="block"><button class="sans" style="text-align:left" onclick="this.nextElementSibling.hidden=!this.nextElementSibling.hidden">출처 표기</button><div class="cite" hidden>${esc(cite)}</div></div>`;
  const base = '#/works/' + encodeURIComponent(slug);
  return page('works', `<div class="tabs sans">
      <a class="${tab === 'process' ? 'on' : ''}" href="${base}/process">Process</a>
      <a class="${tab === 'presentation' ? 'on' : ''}" href="${base}/presentation">Presentation</a></div>
    <p class="desc">${TAB_DESC[tab]}</p>${rows}<div class="end"></div>`, extra);
}

async function listPage(key, kind, title, types) {
  const all = (await entries()).filter((e) => e.kind === kind);
  const rows = types.map((type) => `<div class="type"><span class="k">${type}</span>${boxes(all.filter((e) => e.type === type), `#/write?kind=${kind}&type=${encodeURIComponent(type)}`)}</div>`).join('');
  return page(key, `<div class="head"><span>${title}</span><span>${all.length}</span></div>${rows}<div class="end"></div>`);
}

async function termsPage() {
  const all = (await entries()).filter((e) => e.kind === 'term').sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ko'));
  const rows = all.map((t) => t.locked
    ? `<div class="type"><span class="k">${esc(t.title)}</span><span class="lock">🔒 ${esc(t.visibility)}</span></div>`
    : `<a class="type plain" href="#/e/${t.id}"><span class="k">${esc(t.title)}</span><div class="body">${esc((t.body || '').slice(0, 240))}${(t.body || '').length > 240 ? '…' : ''}${isAdmin() && t.visibility !== '공개' ? ` <span class="vis">${esc(t.visibility)}</span>` : ''}</div></a>`).join('');
  const add = isAdmin() ? `<div class="type"><span class="k"></span><a href="#/write?kind=term">+ 용어 추가</a></div>` : '';
  const empty = !all.length && !isAdmin() ? '<div class="type"><span class="k">—</span><span class="empty">용어집을 옮기는 중이에요.</span></div>' : '';
  return page('terms', `<div class="head"><span>용어</span><span>${all.length}</span></div>${rows}${empty}${add}<div class="end"></div>`);
}

async function entryPage(id) {
  let e = (await entries()).find((x) => x.id === id);
  if (e && isAdmin() && e.body === undefined) e = await api('/entries/' + id).catch(() => e);
  if (!e || e.locked) return page('', `<p>이 기록은 볼 수 없어요. <a href="#/works">작품 목록으로</a></p>`);
  const ws = await works();
  const w = e.work && ws.find((x) => x.slug === e.work);
  const back = e.kind === 'work' && w ? `#/works/${encodeURIComponent(w.slug)}/${e.tab || 'process'}` : { memo: '#/memos', term: '#/terms', reference: '#/references' }[e.kind];
  const t = autoThumb(e);
  const meta = [w ? w.ko : KIND_LABEL[e.kind], e.type, e.date].filter(Boolean).map(esc).join(' · ');
  const yt = (e.href || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  const media = yt ? `<div class="video"><iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe></div>`
    : t ? `<img class="hero" src="${esc(t)}" alt="">` : '';
  return page(e.kind === 'work' ? 'works' : { memo: 'memos', term: 'terms', reference: 'references' }[e.kind], `
    <div class="head"><a href="${back}">← 돌아가기</a><span>${isAdmin() ? `<span class="vis">${esc(e.visibility)}</span> · <a href="#/edit/${e.id}">고치기</a>` : ''}</span></div>
    <article class="entry">
      <span class="muted">${meta}</span>
      <h1 class="title">${esc(e.title || '')}</h1>
      ${media}
      ${e.body ? `<div class="text">${esc(e.body)}</div>` : ''}
      ${e.href ? `<p><a href="${esc(e.href)}" target="_blank" rel="noopener">원본 열기 ↗</a></p>` : ''}
      ${e.keywords ? `<p class="muted">${esc(e.keywords)}</p>` : ''}
    </article>`);
}

// ---- 쓰기 화면 ----
async function writePage(id) {
  if (!isAdmin()) return page('access', `<p>로그인해야 쓸 수 있어요. <a href="#/access">로그인</a></p>`);
  const q = new URLSearchParams((location.hash.split('?')[1]) || '');
  let e = { kind: q.get('kind') || 'memo', work: q.get('work') || '', tab: q.get('tab') || 'process', type: q.get('type') || '', date: todayISO(), visibility: '나만 보기' };
  if (id) e = await api('/entries/' + id);
  const ws = await works();
  const opt = (list, v) => list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const kinds = Object.entries(KIND_LABEL).map(([k, l]) => `<option value="${k}" ${k === e.kind ? 'selected' : ''}>${l}</option>`).join('');
  const workOpts = ws.map((w) => `<option value="${esc(w.slug)}" ${w.slug === e.work ? 'selected' : ''}>${esc(w.year)} ${esc(w.ko)}</option>`).join('');
  return page('', `
    <div class="head"><span>${id ? '고치기' : '새로 쓰기'}</span><span></span></div>
    <form class="form wide" id="wf" onsubmit="saveEntry(event, '${id || ''}')">
      <label>종류<select name="kind" onchange="kindChanged(this.form)">${kinds}</select></label>
      <div id="workFields">
        <label>작품<select name="work">${workOpts}</select></label>
        <label>탭<select name="tab" onchange="kindChanged(this.form)"><option value="process" ${e.tab === 'process' ? 'selected' : ''}>Process</option><option value="presentation" ${e.tab === 'presentation' ? 'selected' : ''}>Presentation</option></select></label>
      </div>
      <label id="typeField">유형<select name="type" data-v="${esc(e.type || '')}"></select></label>
      <label>제목<input name="title" value="${esc(e.title || '')}" required></label>
      <label>날짜<input name="date" type="date" value="${esc(e.date || '')}"></label>
      <label>본문<textarea name="body" rows="14">${esc(e.body || '')}</textarea></label>
      <label>링크 <span class="note">구글 드라이브·유튜브·사진 주소를 붙여넣으면 미리보기가 생겨요</span><input name="href" value="${esc(e.href || '')}"></label>
      <label>미리보기 이미지 주소 <span class="note">비워 두면 링크에서 알아서 만들어요</span><input name="thumb" value="${esc(e.thumb || '')}"></label>
      <label>키워드 <span class="note">쉼표로 나눠요</span><input name="keywords" value="${esc(e.keywords || '')}"></label>
      <label>공개 범위<select name="visibility">${opt(VIS, e.visibility)}</select></label>
      <div class="btns"><button class="btn" type="submit">저장</button>
        ${id ? `<button class="btn danger" type="button" onclick="deleteEntry('${id}')">지우기</button>` : ''}
        <a href="javascript:history.back()">취소</a></div>
      <p class="note" id="msg"></p>
    </form>`);
}

window.kindChanged = (f) => {
  const kind = f.kind.value;
  document.getElementById('workFields').hidden = kind !== 'work';
  const types = kind === 'work' ? TYPES[f.tab.value] : kind === 'memo' ? MEMO_TYPES : kind === 'reference' ? REF_TYPES : null;
  const sel = f.type;
  document.getElementById('typeField').hidden = !types;
  if (types) {
    const v = sel.dataset.v || sel.value;
    sel.innerHTML = types.map((t) => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('');
  }
};

window.saveEntry = async (ev, id) => {
  ev.preventDefault();
  const f = ev.target; const msg = document.getElementById('msg');
  const d = Object.fromEntries(new FormData(f));
  if (d.kind !== 'work') { d.work = null; d.tab = null; }
  if (d.kind === 'term') d.type = null;
  msg.textContent = '저장하는 중…';
  try {
    const r = id ? (await api('/entries/' + id, { method: 'PUT', body: JSON.stringify(d) }), { id }) : await api('/entries', { method: 'POST', body: JSON.stringify(d) });
    refresh(); location.hash = '#/e/' + r.id;
  } catch (err) { msg.textContent = '저장하지 못했어요: ' + err.message; }
};

window.deleteEntry = async (id) => {
  if (!confirm('이 기록을 지울까요? 되돌릴 수 없어요.')) return;
  await api('/entries/' + id, { method: 'DELETE' });
  refresh(); history.go(-2);
};

// ---- 로그인 · 열람 신청 ----
function accessPage() {
  const login = isAdmin()
    ? `<div class="form"><p class="note">로그인되어 있어요.</p>
        <a href="#/write">+ 새로 쓰기</a>
        <button class="btn" onclick="exportAll()">전체 내보내기 (백업 파일 받기)</button>
        <button onclick="logout()" style="text-align:left">로그아웃</button></div>`
    : `<form class="form" onsubmit="login(event)"><input type="password" name="pw" placeholder="비밀번호" autocomplete="current-password" required>
        <button class="btn">로그인</button><p class="note" id="lmsg"></p></form>`;
  return page('access', `<div class="head"><span>로그인 · 열람 신청</span><span></span></div>
    <div class="type"><span class="k">로그인</span>${login}</div>
    <div class="type"><span class="k">열람 신청</span>
      <div class="form"><p class="note">잠긴 자료는 작품별로 열람을 신청할 수 있어요. 승인되면 1·3·6개월 동안 볼 수 있어요. (준비 중)</p></div></div>
    <div class="end"></div>`);
}

window.login = async (ev) => {
  ev.preventDefault();
  const m = document.getElementById('lmsg'); m.textContent = '확인하는 중…';
  try { const r = await api('/login', { method: 'POST', body: JSON.stringify({ password: ev.target.pw.value }) }); setToken(r.token); refresh(); route(); }
  catch (err) { m.textContent = err.message; }
};
window.logout = () => { setToken(null); refresh(); route(); };
window.exportAll = async () => {
  const data = await api('/export');
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `archive-backup-${todayISO()}.json`; a.click();
};

function notFound() { return page('', `<p>찾는 페이지가 없어요. <a href="#/works">작품 목록으로</a></p>`); }

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').map(decodeURIComponent);
  let html;
  switch (parts[0]) {
    case '': html = cover(); break;
    case 'works': html = parts[1] ? await workPage(parts[1], parts[2]) : await worksPage(); break;
    case 'memos': html = await listPage('memos', 'memo', '단상', MEMO_TYPES); break;
    case 'terms': html = await termsPage(); break;
    case 'references': html = await listPage('references', 'reference', '레퍼런스', REF_TYPES); break;
    case 'access': html = accessPage(); break;
    case 'e': html = await entryPage(parts[1]); break;
    case 'write': html = await writePage(); break;
    case 'edit': html = await writePage(parts[1]); break;
    default: html = notFound();
  }
  app.innerHTML = html;
  const wf = document.getElementById('wf'); if (wf) kindChanged(wf);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
