// Hwang Soo Hyun — un/archive (v3)
// 작품 목록은 data/works.json(홈페이지에서 가져온 것), 기록은 archive-api(Cloudflare)에서 읽는다.
// 주소는 # 뒤로 나뉜다: #/questions, #/research?t=memo, #/practice, #/p/작품, #/e/기록, #/write, #/edit/기록 …

const HOME = 'https://soohyunhwang.com';
const API = window.ARCHIVE_API || 'https://archive-api.hwang-soohyun.workers.dev';
const app = document.getElementById('app');

// ---------- 작은 도구 ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (p) => (p && p.startsWith('/') ? HOME + encodeURI(p) : p);
const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); };
const L = (ko, en) => `<span class="ko">${ko}</span><span class="en">${en}</span>`;
const enc = encodeURIComponent;
let lang = 'ko';
try { lang = localStorage.getItem('archive-lang') || 'ko'; } catch {}
const T = (ko, en) => (lang === 'en' ? en : ko);

// ---------- 메뉴와 종류 ----------
const MENU = [
  ['questions', '질문', 'Questions'],
  ['research', '리서치', 'Research'],
  ['practice', '실천', 'Practice'],
  ['vocabulary', '어휘', 'Vocabulary'],
  ['references', '레퍼런스', 'References'],
  ['access', '열람', 'Access'],
];
const SUBS = [['performance', '공연', 'Performance'], ['workshop', '워크숍', 'Workshop'], ['lecture', '렉처', 'Lecture'], ['publication', '출판', 'Publication'], ['text', '글', 'Text'], ['film', '필름', 'Film']];
const TYPES = {
  research: [['memo', '메모', 'Memo'], ['task', '태스크', 'Task'], ['draft', '초고', 'Draft'], ['drawing', '드로잉', 'Drawing'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['rec', '녹음', 'Recording']],
  performance: [['score', '스코어', 'Score'], ['task', '태스크', 'Task'], ['journal', '일지', 'Journal'], ['rvideo', '리허설 영상', 'Rehearsal video'], ['rphoto', '리허설 사진', 'Rehearsal photo'], ['rec', '녹음', 'Recording']],
  practice: [['plan', '진행안', 'Plan'], ['score', '스코어', 'Score'], ['task', '태스크', 'Task'], ['note', '노트', 'Note'], ['draft', '원고', 'Draft'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['rec', '녹음', 'Recording']],
  reference: [['book', '책·글', 'Books & Texts'], ['artist', '작가·작품', 'Artists & Works'], ['show', '공연·전시', 'Performances & Exhibitions'], ['concept', '개념', 'Concepts'], ['media', '영상·음악', 'Video & Music'], ['image', '이미지', 'Images']],
  term: [['term', '어휘', 'Term']],
  question: [['question', '질문', 'Question']],
};
const ALLTYPES = {};
for (const list of Object.values(TYPES)) for (const [k, ko, en] of list) ALLTYPES[k] = [ko, en];
const typeEn = (k) => (ALLTYPES[k] ? ALLTYPES[k][1] : k || '');
const typeKo = (k) => (ALLTYPES[k] ? ALLTYPES[k][0] : k || '');
const VIS = [['나만 보기', 'Only me', '처음 기본값'], ['협업자', 'Collaborators', '초대한 사람만'], ['열람 신청', 'On request', '제목만 보이고 내용은 신청 후'], ['공개', 'Public', '누구나']];
const VIS_EN = Object.fromEntries(VIS.map(([k, e]) => [k, e]));
const VIDEO_TYPES = ['rvideo', 'video'];

// v1에서 쓰던 이름을 새 이름으로 읽는다
const V1_TYPE = { '일지': 'journal', '스코어': 'score', '리허설 영상': 'rvideo', '리허설 사진': 'rphoto', '녹음': 'rec', '리서치': 'journal', '사진': 'rphoto', '영상': 'rvideo', '문서': 'journal', '글': 'memo', '이미지': 'photo', '드로잉': 'drawing', '읽은 것': 'memo', '본 것': 'memo', '책·글': 'book', '작가·작품': 'artist', '공연·전시': 'show', '개념': 'concept', '영상·음악': 'media' };
function norm(e) {
  const r = { ...e };
  if (r.kind === 'work') { r.kind = 'practice'; r.sub = r.sub || 'performance'; }
  if (r.kind === 'memo') { r.kind = 'research'; }
  if (V1_TYPE[r.type]) r.type = V1_TYPE[r.type];
  if (r.kind === 'research' && !r.type) r.type = 'memo';
  if (r.kind === 'term') r.type = 'term';
  if (r.kind === 'question') r.type = 'question';
  try { r.fileList = r.files ? JSON.parse(r.files) : []; } catch { r.fileList = String(r.files || '').split('\n').map((s) => s.trim()).filter(Boolean); }
  return r;
}

// ---------- 로그인 ----------
let token = null;
try { token = localStorage.getItem('archive-token'); } catch {}
const isAdmin = () => !!token;
function setToken(t) { token = t; try { t ? localStorage.setItem('archive-token', t) : localStorage.removeItem('archive-token'); } catch {} }
async function api(path, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(API + path, { ...opt, headers });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== '/login') setToken(null);
  if (!r.ok) throw new Error(data.error || '오류가 났어요');
  return data;
}

// ---------- 데이터 ----------
let WORKS = null; let ALL = null;
async function works() { if (!WORKS) WORKS = await fetch('data/works.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []); return WORKS; }
async function all() {
  if (!ALL) { try { ALL = (await api('/entries')).map(norm); } catch { ALL = []; } }
  return ALL;
}
const refresh = () => { ALL = null; };
const workBy = (slug) => (WORKS || []).find((w) => w.slug === slug);
const workName = (slug) => { const w = workBy(slug); return w ? L(esc(w.ko), esc(w.en || w.ko)) : esc(slug || ''); };

function ytId(h) { const m = String(h || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([\w-]{6,})/); return m && m[1]; }
function driveId(h) { const m = String(h || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/); return m && m[1]; }
const isImg = (h) => /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(h || '');
function thumbOf(u) {
  if (!u) return '';
  const y = ytId(u); if (y) return `https://img.youtube.com/vi/${y}/hqdefault.jpg`;
  const d = driveId(u); if (d) return `https://drive.google.com/thumbnail?id=${d}&sz=w800`;
  if (isImg(u) || u.startsWith('/')) return img(u);
  return '';
}
function autoThumb(e) {
  if (e.thumb) return img(e.thumb);
  for (const u of e.fileList || []) { const t = thumbOf(u); if (t) return t; }
  return thumbOf(e.href);
}
const isVideo = (e) => VIDEO_TYPES.includes(e.type) || !!ytId(e.href) || (e.fileList || []).some((u) => ytId(u));
const titleOf = (e) => (e.title_en ? L(esc(e.title || e.title_en), esc(e.title_en)) : esc(e.title || ''));

// ---------- 공통 틀 ----------
function aside(current, opts = {}) {
  const sub = {
    research: TYPES.research.map(([k, ko, en]) => `<a href="#/research?t=${k}">${L(ko, en)}</a>`).join(''),
    practice: SUBS.map(([k, ko, en]) => `<a href="#/practice?s=${k}">${L(ko, en)}</a>`).join(''),
    references: TYPES.reference.map(([k, ko, en]) => `<a href="#/references?t=${k}">${L(esc(ko), esc(en))}</a>`).join(''),
  };
  const nav = MENU.map(([k, ko, en]) => `<div class="mg${k === current ? ' on' : ''}"><a href="#/${k}">${ko} ${en}</a>${sub[k] ? `<div class="sub">${sub[k]}</div>` : ''}</div>`).join('');
  const pub = (ALL || []).filter((e) => e.visibility === '공개').length;
  const req = (ALL || []).filter((e) => e.visibility === '열람 신청').length;
  const last = (ALL || []).map((e) => (e.updated || '').slice(0, 10)).sort().pop();
  const foot = isAdmin()
    ? `<span class="muted">${L('로그인됨', 'Logged in')} · <button onclick="logout()">${L('로그아웃', 'Log out')}</button></span>`
    : `<a href="#/access" class="muted">${L('로그인', 'Log in')}</a>`;
  return `<aside>
    <a class="name" href="#/"><span class="nw">Hwang Soo Hyun</span><br>— un/archive</a>
    <div class="lang"><button class="${lang === 'ko' ? 'on' : ''}" onclick="setLang('ko')">KO</button><span>/</span><button class="${lang === 'en' ? 'on' : ''}" onclick="setLang('en')">EN</button></div>
    <p class="intro${opts.home ? '' : ' hide'}"${opts.home ? '' : ' aria-hidden="true"'}>${L('극장의 시각 중심 관람을 흔들고, 몸 감각의 공동성을 실험해 온 과정의 기록. 공개된 결과는 홈페이지에, 그 뒤의 과정은 여기에.', 'A record of processes that unsettle the visual regime of the theatre and test a shared sense of the body. Finished works live on the homepage; what lies behind them lives here.')}</p>
    <nav class="menu" aria-label="메뉴">${nav}</nav>
    <dl class="stats"><dt>${L('기록', 'Records')}</dt><dd>${L(`공개 ${pub} · 열람 신청 ${req}`, `Open ${pub} · On request ${req}`)}</dd><dt>${L('갱신', 'Updated')}</dt><dd>${esc((last || '').replace(/-/g, '.'))}</dd></dl>
    <div class="foot"><a href="${HOME}">soohyunhwang.com ↗</a>${foot}</div>
  </aside>`;
}
function page(current, main, opts) {
  document.documentElement.lang = lang;
  return `<div class="split L-${lang}">${aside(current, opts)}<main>${main}</main></div>`;
}
const plusBtn = (href) => (isAdmin() ? `<a class="plus" href="${href}" aria-label="새 기록 쓰기"><span class="box">+</span><span class="tip">${L('새 기록 쓰기', 'New record')}</span></a>` : '');

function wave() { return [8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 16, 28, 10, 18, 6].map((h) => `<i style="height:${h}px"></i>`).join(''); }
function card(e) {
  let top;
  if (e.locked) top = `<div class="thumb lock">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</div>`;
  else {
    const t = autoThumb(e);
    if (t) top = `<div class="thumb"><img loading="lazy" src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</div>`;
    else if (e.type === 'rec') top = `<div class="thumb wave">${wave()}</div>`;
    else {
      const b = lang === 'en' && e.body_en ? e.body_en : e.body || '';
      top = `<div class="thumb txt">${esc(b.slice(0, 160))}</div>`;
    }
  }
  const vis = isAdmin() && e.visibility !== '공개' ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : '';
  return `<a class="card" href="#/e/${enc(e.id)}">${top}<div class="cb"><span class="lab">${esc(typeEn(e.type))}</span><span class="t">${titleOf(e)}</span><span class="d"><span>${esc(e.date || '')}</span>${vis}</span></div></a>`;
}
const grid = (list) => (list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<p class="empty">${L('아직 기록이 없어요.', 'No records yet.')}</p>`);
const tabBtn = (href, on, label) => `<a class="tb${on ? ' on' : ''}" href="${href}">${label}</a>`;
const sortDate = (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.created || '').localeCompare(String(a.created || ''));

// ---------- 화면들 ----------
async function homePage() {
  // 공개 기록 하나를 골라 첫 화면에 띄운다: 이미지가 있으면 이미지, 영상이면 영상 화면, 없으면 글 한 줄
  const list = (await all()).filter((e) => e.visibility === '공개' && ['research', 'practice'].includes(e.kind) && (autoThumb(e) || (e.body || '').trim()));
  let main = '';
  if (list.length) {
    const e = list[Math.floor(Math.random() * list.length)];
    const meta = `<span class="m">${esc(typeEn(e.type))} · ${e.work ? workName(e.work) + ' · ' : ''}${esc(e.date || '')} →</span>`;
    const t = autoThumb(e);
    if (t) {
      main = `<div class="oneline"><a href="#/e/${enc(e.id)}" class="oneimg"><span class="pic"><img src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</span><span class="cap">${titleOf(e)}</span>${meta}</a></div>`;
    } else {
      const body = lang === 'en' && e.body_en ? e.body_en : e.body;
      const s = body.split(/(?<=[.!?。”"])\s+|\n/)[0].slice(0, 160);
      main = `<div class="oneline"><a href="#/e/${enc(e.id)}"><span class="s">${esc(s)}</span>${meta}</a></div>`;
    }
  }
  return page('', main, { home: true });
}

async function questionsPage() {
  const A = await all();
  const qs = A.filter((e) => e.kind === 'question').sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const latest = A.filter((e) => ['research', 'practice'].includes(e.kind)).sort(sortDate);
  const qcards = qs.map((q) => {
    const t = autoThumb(q);
    return `<a class="card qcard" href="#/e/${enc(q.id)}"><div class="thumb">${t ? `<img loading="lazy" src="${esc(t)}" alt="">` : ''}</div><div class="cb"><span class="lab">${esc(q.keywords || 'Question')}</span><span class="t">${titleOf(q)}</span><p>${q.body_en ? L(esc(q.body || ''), esc(q.body_en)) : esc(q.body || '')}</p></div></a>`;
  }).join('');
  const qplus = isAdmin() ? ` ${plusBtn('#/write?kind=question')}` : '';
  return page('questions', `
    <section class="sec"><div class="sec-h"><span>Questions</span>${qplus}</div>${qs.length ? `<div class="grid q">${qcards}</div>` : `<p class="empty">${L('아직 질문이 없어요.', 'No questions yet.')}</p>`}</section>
    <section class="sec"><div class="sec-h"><span>Latest</span></div>${grid(latest)}</section>`);
}

function tabsTwoRows(base, cur, types, plusHref, extraRow1 = '') {
  const row1 = tabBtn(base, !cur, 'Latest') + extraRow1 + plusBtn(plusHref);
  const row2 = types.map(([k, , en]) => tabBtn(`${base}${base.includes('?') ? '&' : '?'}t=${k}`, cur === k, esc(en))).join('');
  return `<div class="tabs"><nav class="tabrow">${row1}</nav><nav class="tabrow last">${row2}</nav></div>`;
}

async function researchPage(q) {
  const t = q.get('t');
  const list = (await all()).filter((e) => e.kind === 'research' && (!t || e.type === t)).sort(sortDate);
  return page('research', tabsTwoRows('#/research', t, TYPES.research, `#/write?kind=research${t ? '&type=' + t : ''}`) + grid(list));
}

async function practicePage(q) {
  const s = q.get('s') || 'performance';
  const A = await all();
  const row = SUBS.map(([k, , en]) => tabBtn(`#/practice?s=${k}`, s === k, en)).join('') + (s === 'performance' ? '' : plusBtn(`#/write?kind=practice&sub=${s}`));
  let body;
  if (s === 'performance') {
    const ws = await works();
    const count = (slug) => A.filter((e) => e.kind === 'practice' && e.work === slug).length;
    body = `<div class="grid">${ws.map((w) => {
      const c = count(w.slug);
      return `<a class="card" href="#/p/${enc(w.slug)}"><div class="thumb">${w.images && w.images[0] ? `<img loading="lazy" src="${esc(img(w.images[0]))}" alt="">` : ''}</div><div class="cb"><span class="lab">${w.type === 'Collaborative Work' ? 'Collaboration' : 'Performance'} · ${esc(w.year)}</span><span class="t">${L(esc(w.ko), esc(w.en || w.ko))}</span><span class="d"><span>${c ? L(`기록 ${c}`, `${c} records`) : L('기록 없음', 'No records yet')}</span></span></div></a>`;
    }).join('')}</div>`;
  } else {
    body = grid(A.filter((e) => e.kind === 'practice' && e.sub === s).sort(sortDate));
  }
  return page('practice', `<div class="tabs"><nav class="tabrow last">${row}</nav></div>${body}`);
}

async function linksList(id) {
  let ls = [];
  try { ls = (await api('/entries/' + enc(id) + '/links')).map((x) => (x.url || x.workLink ? x : norm(x))); } catch {}
  await works();
  if (!ls.length) return `<p class="empty">${L('아직 연결이 없어요.', 'No connections yet.')}</p>`;
  return `<div class="rows">${ls.map((x) => {
    if (x.url) return `<a href="${esc(x.url)}" target="_blank" rel="noopener"><span class="lab">Link</span><span>${esc(x.label || x.url)}</span><span class="m">↗</span></a>`;
    if (x.workLink) return `<a href="#/p/${enc(x.workLink)}"><span class="lab">Work</span><span>${workName(x.workLink)}</span><span class="m"></span></a>`;
    const where = x.kind === 'question' ? 'Question' : x.kind === 'term' ? 'Vocabulary' : x.kind === 'reference' ? 'Reference' : typeEn(x.type);
    return `<a href="#/e/${enc(x.id)}"><span class="lab">${esc(where)}</span><span>${titleOf(x)}</span><span class="m">${esc(x.date || '')}</span></a>`;
  }).join('')}</div>`;
}

async function workPage(slug, q) {
  const ws = await works(); const w = ws.find((x) => x.slug === slug);
  if (!w) return page('practice', `<p class="empty" style="padding-top:40px">${L('작품을 찾지 못했어요.', 'Work not found.')}</p>`);
  const t = q.get('t');
  const base = `#/p/${enc(slug)}`;
  const conn = t === 'conn';
  const A = (await all()).filter((e) => e.kind === 'practice' && e.work === slug);
  const list = A.filter((e) => !t || conn || e.type === t).sort(sortDate);
  const row1 = tabBtn(base, !t, 'Latest') + tabBtn(base + '?t=conn', conn, 'Connection') + plusBtn(`#/write?kind=practice&sub=performance&work=${enc(slug)}${t && !conn ? '&type=' + t : ''}`);
  const row2 = TYPES.performance.map(([k, , en]) => tabBtn(`${base}?t=${k}`, t === k, en)).join('');
  const body = conn ? await linksList('work~' + slug) : grid(list);
  return page('practice', `
    <a class="back" href="#/practice">← Performance</a>
    <section class="ptitle"><h1>${L(esc(w.ko), esc(w.en || w.ko))} <small>${esc(w.year)}</small></h1>${w.home ? `<a href="${esc(w.home)}" target="_blank" rel="noopener">${L('작업 소개', 'About the work')} ↗</a>` : ''}</section>
    <div class="tabs"><nav class="tabrow">${row1}</nav><nav class="tabrow last">${row2}</nav></div>${body}`);
}

async function vocabularyPage() {
  const list = (await all()).filter((e) => e.kind === 'term').sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'ko'));
  const rows = list.map((e) => `<a href="#/e/${enc(e.id)}"><span class="w">${esc(e.title || '')}${e.title_en ? `<small>${esc(e.title_en)}</small>` : ''}</span><span class="def">${e.locked ? L('열람 신청 후 볼 수 있어요', 'Available on request') : esc((lang === 'en' && e.body_en ? e.body_en : e.body || '').slice(0, 180))}</span><span class="lab">${e.work ? workName(e.work) : ''}</span></a>`).join('');
  return page('vocabulary', `<div class="tabs"><nav class="tabrow last"><span class="tb on">Vocabulary</span>${plusBtn('#/write?kind=term')}</nav></div>${list.length ? `<div class="terms">${rows}</div>` : `<p class="empty">${L('아직 어휘가 없어요.', 'No terms yet.')}</p>`}`);
}

async function referencesPage(q) {
  const t = q.get('t');
  const list = (await all()).filter((e) => e.kind === 'reference' && (!t || e.type === t)).sort(sortDate);
  return page('references', tabsTwoRows('#/references', t, TYPES.reference, `#/write?kind=reference${t ? '&type=' + t : ''}`) + grid(list));
}

async function accessPage() {
  if (isAdmin()) {
    return page('access', `<div class="access">
      <p>${L('로그인되어 있어요. 나만 보기·협업자·열람 신청 기록까지 모두 보여요.', 'You are logged in. All records, including private ones, are visible.')}</p>
      <p><button class="btn ghost" onclick="exportAll()">${L('전체 기록 내려받기 (백업)', 'Download all records (backup)')}</button> <button class="btn ghost" onclick="logout()">${L('로그아웃', 'Log out')}</button></p>
      <p id="msg" class="ok"></p></div>`);
  }
  return page('access', `<div class="access">
    <p>${L('공개된 기록은 누구나 볼 수 있어요. ‘열람 신청’ 표시가 있는 기록은 연구 목적으로 신청하면 1·3·6개월 동안 볼 수 있어요.', 'Public records are open to all. Records marked “On request” can be opened for research for 1, 3 or 6 months.')}</p>
    <p>${L('열람 신청은 홈페이지 연락처로 보내 주세요. 보고 싶은 기록, 기간, 목적을 함께 적어 주세요.', 'To request access, write via the contact on the homepage with the records, period and purpose.')} <a href="${HOME}" style="text-decoration:underline">soohyunhwang.com ↗</a></p>
    <div class="sec-h" style="margin:24px 0 0"><span>Log in</span></div>
    <form onsubmit="login(event)"><label class="sr" for="pw" style="position:absolute;left:-9999px">${T('비밀번호', 'Password')}</label><input id="pw" class="in" type="password" autocomplete="current-password" placeholder="${T('비밀번호', 'Password')}"><button class="btn">${L('로그인', 'Log in')}</button></form>
    <p id="msg" class="msg"></p></div>`);
}

async function entryPage(id) {
  let e = (await all()).find((x) => x.id === id);
  if (!e) { try { e = norm(await api('/entries/' + enc(id))); } catch { e = null; } }
  if (!e) return page('', `<p class="empty" style="padding-top:40px">${L('기록을 찾지 못했어요.', 'Record not found.')}</p>`);
  await works();
  const sec = { question: 'questions', research: 'research', practice: 'practice', term: 'vocabulary', reference: 'references' }[e.kind] || '';
  let backHref = '#/' + sec; let backLabel = { questions: 'Questions', research: 'Research', practice: 'Practice', vocabulary: 'Vocabulary', references: 'References' }[sec] || '';
  if (e.kind === 'practice' && e.work) { backHref = '#/p/' + enc(e.work); backLabel = workName(e.work); }
  else if (e.kind === 'practice' && e.sub) { backHref = '#/practice?s=' + e.sub; backLabel = (SUBS.find((s) => s[0] === e.sub) || [, , e.sub])[2]; }
  const edit = isAdmin() ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span><a href="#/edit/${enc(e.id)}">${L('고치기', 'Edit')}</a>` : '';
  const head = `<section class="crumb"><div class="l"><a href="${backHref}">← ${backLabel}</a><span>/</span><span class="lab" style="font-size:13px">${esc(typeEn(e.type))}</span></div><div class="r">${edit}</div></section>
    <section class="dtitle"><h1>${titleOf(e)}</h1><span>${esc(typeEn(e.type))}${e.date ? ' · ' + esc(e.date) : ''}</span></section>`;
  if (e.locked) {
    return page(sec, head + `<p class="locked-note">${L(`이 기록은 ‘${esc(e.visibility)}’로 공개되어 있어요. 내용을 보려면 열람을 신청해 주세요.`, `This record is “${esc(VIS_EN[e.visibility] || e.visibility)}”. Please request access to see it.`)} <a href="#/access" style="text-decoration:underline">${L('열람 신청', 'Request access')} →</a></p>`);
  }
  // 미디어
  const files = [...(e.fileList || [])]; if (e.href && !files.includes(e.href)) files.unshift(e.href); if (e.thumb && !files.length) files.push(e.thumb);
  const y = files.map(ytId).find(Boolean);
  const pics = files.map(thumbOf).filter(Boolean).filter((u) => !/img\.youtube\.com/.test(u));
  const audio = files.find((u) => /\.(mp3|m4a|wav|ogg)(\?|$)/i.test(u));
  const vfile = files.find((u) => /\.(mp4|mov|webm)(\?|$)/i.test(u));
  let mainMedia = '';
  if (y) mainMedia = `<iframe src="https://www.youtube-nocookie.com/embed/${y}" title="video" allowfullscreen></iframe>`;
  else if (vfile) mainMedia = `<video src="${esc(vfile)}" controls playsinline></video>`;
  else if (pics.length) mainMedia = `<img id="mainimg" src="${esc(pics[0])}" alt="">`;
  if (audio) mainMedia += `<audio src="${esc(audio)}" controls></audio>`;
  const side = !y && !vfile && pics.length > 1 ? `<div class="side">${pics.map((p, i) => `<button type="button" class="${i ? '' : 'on'}" onclick="pickImg(this,'${esc(p)}')" aria-label="${T('이미지', 'Image')} ${i + 1}"><img loading="lazy" src="${esc(p)}" alt=""></button>`).join('')}<span class="lab" style="grid-column:1/-1">${pics.length} ${T('장', 'images')}</span></div>` : '';
  const media = mainMedia ? `<section class="media${side ? '' : ' single'}"><div class="main">${mainMedia}</div>${side}</section>` : '';
  const drive = files.filter((u) => driveId(u) || (!ytId(u) && !isImg(u) && /^https?:/.test(u)));
  // 내용
  const where = e.work ? workName(e.work) : e.sub ? (SUBS.find((s) => s[0] === e.sub) || [, , e.sub])[2] : '';
  const det = [['Type', esc(typeEn(e.type))], ['Date', esc(e.date || '')], where ? ['Work', where] : null, isAdmin() ? ['Visibility', L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))] : null, e.rights ? ['Rights', esc(e.rights)] : null, ['Language', e.title_en || e.body_en ? 'KO · EN' : 'KO']]
    .filter(Boolean).map(([k, v]) => `<span class="lab">${k}</span><span>${v}</span>`).join('');
  const links = drive.length ? `<span class="lab">Files</span><span>${drive.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="text-decoration:underline">${driveId(u) ? 'Google Drive' : esc(new URL(u).hostname)} ↗</a>`).join('<br>')}</span>` : '';
  const ko = esc(e.body || ''); const en = esc(e.body_en || '');
  const text = e.body || e.body_en ? `<div><div class="sec-h" style="margin-bottom:16px"><span>Text</span></div><div class="text">${en ? L(ko || en, en) : `${ko}${lang === 'en' ? '<span class="konly">Korean only</span>' : ''}`}</div></div>` : '<div></div>';
  // 이전·다음
  const sib = (await all()).filter((x) => x.kind === e.kind && (e.work ? x.work === e.work : true) && (e.kind !== 'practice' || x.sub === e.sub)).sort(sortDate);
  const i = sib.findIndex((x) => x.id === e.id);
  const prev = i > 0 ? sib[i - 1] : null; const next = i >= 0 && i < sib.length - 1 ? sib[i + 1] : null;
  const pn = prev || next ? `<section class="pn">${prev ? `<a href="#/e/${enc(prev.id)}">← ${L('이전 기록', 'Previous')}<br><span>${titleOf(prev)}</span></a>` : '<span></span>'}${next ? `<a href="#/e/${enc(next.id)}" style="text-align:right">${L('다음 기록', 'Next')} →<br><span>${titleOf(next)}</span></a>` : ''}</section>` : '';
  return page(sec, head + media + `<section class="dbody"><div><div class="sec-h" style="margin-bottom:16px"><span>Details</span></div><div class="det">${det}${links}</div></div>${text}</section>
    <section class="sec"><div class="sec-h"><span>Connections</span></div>${await linksList(e.id)}</section>${pn}`);
}

// ---------- 글쓰기 ----------
let FORM = null; // 쓰는 중인 값
function chips(name, opts, cur, onchange) {
  return `<div class="chips">${opts.map(([k, ko, en]) => `<label><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''} onchange="${onchange}('${k}')">${ko} ${en === ko ? '' : esc(en)}</label>`).join('')}</div>`;
}
function typeListFor(f) { return f.kind === 'practice' ? (f.sub === 'performance' ? TYPES.performance : TYPES.practice) : TYPES[f.kind] || []; }
async function writePage(id, q) {
  if (!isAdmin()) return page('access', `<p class="empty" style="padding-top:40px">${L('로그인이 필요해요.', 'Please log in.')} <a href="#/access" style="text-decoration:underline">${L('로그인', 'Log in')} →</a></p>`);
  const ws = await works();
  if (!FORM || FORM._for !== (id || 'new:' + q.toString())) {
    let e = {};
    if (id) { try { e = norm(await api('/entries/' + enc(id))); } catch { e = {}; } }
    else {
      e = { kind: q.get('kind') || 'research', sub: q.get('sub') || '', work: q.get('work') || '', type: q.get('type') || '', date: today(), visibility: '나만 보기' };
      if (e.kind === 'practice' && !e.sub) e.sub = 'performance';
    }
    let links = [];
    if (id) { try { links = (await api('/entries/' + enc(id) + '/links')).map((x) => (x.url ? { url: x.url, label: x.label } : x.workLink ? { id: 'work~' + x.workLink, label: (workBy(x.workLink) || {}).ko || x.workLink } : { id: x.id, label: x.title || x.title_en || x.id })); } catch {} }
    FORM = { ...e, files: (e.fileList || []).join('\n'), links, _for: id || 'new:' + q.toString(), _ctx: !id && !!(q.get('kind') && (q.get('kind') !== 'practice' || q.get('work') || q.get('sub'))), _id: id || null };
    if (!typeListFor(FORM).some(([k]) => k === FORM.type)) FORM.type = (typeListFor(FORM)[0] || [''])[0];
  }
  const f = FORM;
  const menuOpts = [['research', '리서치', 'Research'], ['practice', '실천', 'Practice'], ['term', '어휘', 'Vocabulary'], ['reference', '레퍼런스', 'References'], ['question', '질문', 'Questions']];
  const kindName = (menuOpts.find((m) => m[0] === f.kind) || [, f.kind, f.kind]);
  const subName = (SUBS.find((s) => s[0] === f.sub) || [, f.sub, f.sub]);
  const ctxLine = [L(kindName[1], kindName[2])];
  if (f.kind === 'practice') ctxLine.push(L(subName[1], subName[2]));
  if (f.kind === 'practice' && f.work) ctxLine.push(workName(f.work));
  const where = f._ctx
    ? `<div class="ctx"><span>${ctxLine.join(' <span class="g">›</span> ')}</span><button type="button" onclick="F.open()">${L('바꾸기', 'Change')}</button></div>`
    : `<div class="f"><span class="lab">Menu</span>${chips('kind', menuOpts, f.kind, 'F.kind')}<span class="hint">${L('어느 메뉴에 들어갈 기록인지 골라요', 'Choose which menu this record belongs to')}</span></div>
      ${f.kind === 'practice' ? `<div class="box2"><div class="f"><span class="lab">${L('실천 › 어디에', 'Practice › where')}</span>${chips('sub', SUBS, f.sub, 'F.sub')}</div>
        <div class="f"><label class="lab" for="work">${L('작품', 'Work')}</label><select id="work" class="in" onchange="F.set('work',this.value)"><option value="">${T('작품에 속하지 않음', 'Not tied to a work')}</option>${ws.map((w) => `<option value="${esc(w.slug)}" ${w.slug === f.work ? 'selected' : ''}>${esc(w.ko)} · ${esc(w.en || '')}</option>`).join('')}</select><span class="hint">${L('공연이면 작품을 골라요. 어느 작품에도 속하지 않으면 메뉴에서 리서치를 고르세요', 'For a performance, choose the work. If it belongs to no work, choose Research')}</span></div></div>` : ''}`;
  const types = typeListFor(f);
  const typeField = types.length > 1 ? `<div class="f"><span class="lab">Type</span>${chips('type', types, f.type, 'F.type')}</div>` : '';
  const conn = `<div class="conn-chips">${f.links.map((l, i) => `<span class="c">${esc(l.label || l.url || l.id)}<button type="button" aria-label="${T('연결 빼기', 'Remove')}" onclick="F.unlink(${i})">×</button></span>`).join('')}</div>
    <input id="connq" class="in" placeholder="${T('질문, 어휘, 기록, 작품 이름이나 홈페이지 주소로 찾기', 'Search records, works, or paste a link')}" oninput="F.search(this.value)" autocomplete="off"><div id="sugg"></div>`;
  const vis = `<div class="vis4">${VIS.map(([k, en, h]) => `<label><span><input type="radio" name="vis" value="${k}" ${f.visibility === k ? 'checked' : ''} onchange="F.set('visibility','${k}')">${L(k, en)}</span><small>${h}</small></label>`).join('')}</div>`;
  return page('', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${id ? L('기록 고치기', 'Edit record') : L('새 기록 쓰기', 'New record')}</h1><a href="${id ? '#/e/' + enc(id) : 'javascript:history.back()'}" style="color:#8A8A8A">${L('취소', 'Cancel')}</a></section>
    <form class="write" onsubmit="F.save(event)">
      ${where}
      ${typeField}
      <div class="f"><span class="lab">Title</span><div class="two"><input class="in" aria-label="제목" value="${esc(f.title || '')}" oninput="F.set('title',this.value)" placeholder="제목" required><input class="in" aria-label="Title in English" value="${esc(f.title_en || '')}" oninput="F.set('title_en',this.value)" placeholder="English (optional)"></div></div>
      <div class="f"><label class="lab" for="date">Date</label><input id="date" class="in" style="max-width:220px" value="${esc(f.date || '')}" oninput="F.set('date',this.value)" placeholder="2026.11.29"></div>
      <div class="f"><span class="lab">Text</span><div class="two"><textarea class="in" rows="7" aria-label="본문" oninput="F.set('body',this.value)">${esc(f.body || '')}</textarea><textarea class="in" rows="7" aria-label="Text in English" placeholder="English (optional)" oninput="F.set('body_en',this.value)">${esc(f.body_en || '')}</textarea></div><span class="hint">${L('짧은 글은 두 언어를 함께 적어요. 긴 글의 영어판은 기록을 따로 만들어 연결해요', 'Write short texts in both languages. For long texts, add the English version as a separate record and connect it')}</span></div>
      <div class="f"><label class="lab" for="files">Files</label><textarea id="files" class="in" rows="3" placeholder="https://drive.google.com/…&#10;https://youtu.be/…" oninput="F.set('files',this.value)">${esc(f.files || '')}</textarea><span class="hint">${L('구글 드라이브·유튜브 링크나 이미지 주소를 한 줄에 하나씩. 첫 줄이 카드 이미지가 돼요. 드라이브 파일은 ‘링크가 있는 모든 사용자’로 공유해야 보여요', 'One Google Drive / YouTube link or image URL per line. The first becomes the card image. Drive files must be shared “Anyone with the link”')}</span></div>
      <div class="f"><span class="lab">Connections</span>${conn}<span class="hint">${L('한쪽에서 연결하면 양쪽에 함께 나타나요', 'Connect once; it shows on both sides')}</span></div>
      <div class="f"><span class="lab">Visibility</span>${vis}</div>
      <div class="f"><label class="lab" for="rights">Rights</label><input id="rights" class="in" value="${esc(f.rights || '')}" oninput="F.set('rights',this.value)" placeholder="${T('예: 사진 이름 · © 황수현', 'e.g. Photo: name · © Hwang Soo Hyun')}"></div>
      <div class="actions"><button class="btn" type="submit">${L('저장', 'Save')}</button><span id="msg" class="msg"></span>${id ? `<button class="btn danger" type="button" onclick="F.del()">${L('기록 지우기', 'Delete record')}</button>` : ''}</div>
    </form>`);
}
const F = {
  set(k, v) { FORM[k] = v; },
  rerender() { const y = window.scrollY; route().then(() => window.scrollTo(0, y)); },
  open() { FORM._ctx = false; F.rerender(); },
  kind(k) { FORM.kind = k; if (k === 'practice' && !FORM.sub) FORM.sub = 'performance'; if (k !== 'practice') { FORM.sub = ''; FORM.work = ''; } FORM.type = (typeListFor(FORM)[0] || [''])[0]; F.rerender(); },
  sub(s) { FORM.sub = s; FORM.type = (typeListFor(FORM)[0] || [''])[0]; F.rerender(); },
  type(t) { FORM.type = t; },
  unlink(i) { FORM.links.splice(i, 1); F.rerender(); },
  link(item) { if (!FORM.links.some((l) => (l.id && l.id === item.id) || (l.url && l.url === item.url))) FORM.links.push(item); F.rerender(); },
  async search(v) {
    const box = document.getElementById('sugg'); const s = v.trim().toLowerCase();
    if (!s) { box.innerHTML = ''; return; }
    if (/^https?:\/\//.test(s)) {
      box.innerHTML = `<div class="sugg"><button type="button" onclick='F.link({url:${JSON.stringify(v.trim())},label:prompt(${JSON.stringify(T('이 링크의 이름 (예: 심정민 비평)', 'Name for this link'))})||${JSON.stringify(v.trim())}})'><span class="lab">Link</span><span>${esc(v.trim())}</span></button></div>`;
      return;
    }
    const A = await all(); const W = await works();
    const hits = [
      ...W.filter((w) => (w.ko + ' ' + (w.en || '')).toLowerCase().includes(s)).map((w) => ({ id: 'work~' + w.slug, label: w.ko, where: 'Work' })),
      ...A.filter((e) => e.id !== FORM._id && ((e.title || '') + ' ' + (e.title_en || '')).toLowerCase().includes(s)).map((e) => ({ id: e.id, label: e.title || e.title_en, where: e.kind === 'question' ? 'Question' : e.kind === 'term' ? 'Vocabulary' : typeEn(e.type) })),
    ].slice(0, 12);
    box.innerHTML = hits.length ? `<div class="sugg">${hits.map((h) => `<button type="button" onclick='F.link(${JSON.stringify({ id: h.id, label: h.label })})'><span class="lab">${esc(h.where)}</span><span>${esc(h.label)}</span></button>`).join('')}</div>` : '';
  },
  async save(ev) {
    ev.preventDefault();
    const msg = document.getElementById('msg'); msg.className = 'msg'; msg.textContent = T('저장하는 중…', 'Saving…');
    const f = FORM;
    const files = String(f.files || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const body = { kind: f.kind, sub: f.kind === 'practice' ? f.sub || 'performance' : null, work: f.kind === 'practice' && f.sub === 'performance' ? f.work || null : f.work || null, type: f.type || null, title: f.title || '', title_en: f.title_en || null, body: f.body || '', body_en: f.body_en || null, date: f.date || today(), files: JSON.stringify(files), href: files[0] || null, thumb: null, rights: f.rights || null, visibility: f.visibility || '나만 보기' };
    if (body.kind === 'practice' && body.sub === 'performance' && !body.work) { msg.textContent = T('공연이면 작품을 골라 주세요.', 'Please choose the work.'); return; }
    try {
      let id = f._id;
      if (id) await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify(body) });
      else id = (await api('/entries', { method: 'POST', body: JSON.stringify(body) })).id;
      await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items: f.links.map((l) => (l.url ? { url: l.url, label: l.label } : { id: l.id })) }) });
      refresh(); FORM = null; location.hash = '#/e/' + enc(id);
    } catch (err) { msg.textContent = err.message; }
  },
  async del() {
    if (!confirm(T('이 기록을 지울까요? 되돌릴 수 없어요.', 'Delete this record? This cannot be undone.'))) return;
    try { await api('/entries/' + enc(FORM._id), { method: 'DELETE' }); refresh(); FORM = null; location.hash = '#/'; } catch (err) { document.getElementById('msg').textContent = err.message; }
  },
};
window.F = F;

// ---------- 버튼 동작 ----------
window.setLang = (l) => { lang = l; try { localStorage.setItem('archive-lang', l); } catch {} route(); };
window.pickImg = (btn, src) => { document.getElementById('mainimg').src = src; btn.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn)); };
window.login = async (ev) => {
  ev.preventDefault();
  const msg = document.getElementById('msg');
  try { const { token: t } = await api('/login', { method: 'POST', body: JSON.stringify({ password: document.getElementById('pw').value }) }); setToken(t); refresh(); route(); }
  catch (err) { msg.textContent = err.message; }
};
window.logout = () => { setToken(null); refresh(); FORM = null; location.hash = '#/'; route(); };
window.exportAll = async () => {
  try {
    const data = await api('/export');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'archive-backup-' + today() + '.json'; a.click();
    document.getElementById('msg').textContent = T('내려받았어요.', 'Downloaded.');
  } catch (err) { document.getElementById('msg').textContent = err.message; }
};

// ---------- 길 찾기 ----------
async function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, qs] = h.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = p.split('/').map(decodeURIComponent);
  await all(); await works();
  let html;
  switch (parts[0]) {
    case '': html = await homePage(); break;
    case 'questions': html = await questionsPage(); break;
    case 'research': html = await researchPage(q); break;
    case 'practice': html = await practicePage(q); break;
    case 'p': html = await workPage(parts[1], q); break;
    case 'e': html = await entryPage(parts[1]); break;
    case 'vocabulary': html = await vocabularyPage(); break;
    case 'references': html = await referencesPage(q); break;
    case 'access': html = await accessPage(); break;
    case 'write': html = await writePage(null, q); break;
    case 'edit': html = await writePage(parts[1], q); break;
    default: html = await homePage();
  }
  app.innerHTML = html;
}
window.addEventListener('hashchange', () => { if (!/^#\/(write|edit)/.test(location.hash)) FORM = null; route().then(() => window.scrollTo(0, 0)); });
route();
