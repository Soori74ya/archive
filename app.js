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
  ['questions', 'Questions'],
  ['projects', 'Artistic Research'],
  ['activities', 'Public Practice'],
  ['glossary', 'Choreographic Vocabulary'],
  ['references', 'References'],
];
// 메뉴마다 둘째 줄 세부 항목 (DB의 sub 값 · 화면 이름)
const THREADS = [['self', '나', 'Self'], ['body', '몸', 'Body'], ['dance', '춤', 'Dance'], ['choreo', '안무', 'Choreography'], ['arts', '공연예술', 'Performing arts'], ['time', '동시대', 'Our Time'], ['next', '다음', 'Next']];
const PSUBS = [['ongoing', 'Ongoing'], ['past', 'Past'], ['fragments', 'Floating']];
// Activities: 화면 이름 하나에 DB sub 여러 개가 묶일 수 있음
const ACTS = [['performance', 'Performances', ['performance']], ['workshop', 'Workshops', ['workshop']], ['residency', 'Labs & Residencies', ['residency', 'lab']], ['talk', 'Talks', ['lecture']], ['writing', 'Writings', ['text', 'publication']], ['film', 'Films', ['film']]];
const ACT_SUBS = [['performance', 'Performances'], ['workshop', 'Workshops'], ['residency', 'Residencies'], ['lab', 'Labs'], ['lecture', 'Talks'], ['text', 'Writings'], ['film', 'Films']];
const WHO = [['mine', 'Mine'], ['borrowed', 'Borrowed'], ['shared', 'Shared']];
const WHY = [['inspiration', 'Inspirations'], ['background', 'Backgrounds'], ['curiosity', 'Curiosities']];
const SUBS = [['performance', '공연', 'Performance'], ['workshop', '워크숍', 'Workshop'], ['residency', '레지던시', 'Residency'], ['lab', '랩', 'Lab'], ['lecture', '렉처', 'Lecture'], ['publication', '출판', 'Publication'], ['text', '글', 'Text'], ['film', '필름', 'Film']];
const TYPES = {
  research: [['memo', '메모', 'Memo'], ['task', '태스크', 'Task'], ['writing', '글', 'Writing'], ['drawing', '드로잉', 'Drawing'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['rec', '녹음', 'Recording']],
  performance: [['score', '스코어', 'Score'], ['task', '태스크', 'Task'], ['journal', '일지', 'Journal'], ['rvideo', '리허설 영상', 'Rehearsal video'], ['rphoto', '리허설 사진', 'Rehearsal photo'], ['rec', '녹음', 'Recording']],
  practice: [['plan', '진행안', 'Plan'], ['score', '스코어', 'Score'], ['task', '태스크', 'Task'], ['note', '노트', 'Note'], ['draft', '원고', 'Draft'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['rec', '녹음', 'Recording']],
  reference: [['book', '책·글', 'Books & Texts'], ['artist', '작가·작품', 'Artists & Works'], ['show', '공연·전시', 'Performances & Exhibitions'], ['concept', '개념', 'Concepts'], ['media', '영상·음악', 'Video & Music'], ['image', '이미지', 'Images'], ['link', '링크', 'Links']],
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
  if (r.kind === 'research' && r.type === 'draft') r.type = 'writing';
  if (V1_TYPE[r.type]) r.type = V1_TYPE[r.type];
  if (r.kind === 'research' && !r.type) r.type = 'memo';
  if (r.kind === 'term') { r.type = 'term'; if (!r.sub) r.sub = 'mine'; }
  if (r.kind === 'reference' && !r.sub) r.sub = 'curiosity';
  if (r.kind === 'project') { r.type = 'project'; if (!r.sub) r.sub = 'ongoing'; }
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
const refresh = () => { ALL = null; LINKS = null; };
const workBy = (slug) => (WORKS || []).find((w) => w.slug === slug);
const workName = (slug) => { const w = workBy(slug); return w ? L(esc(w.ko), esc(w.en || w.ko)) : esc(slug || ''); };

function ytId(h) { const m = String(h || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([\w-]{6,})/); return m && m[1]; }
function driveId(h) { const m = String(h || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]{10,})/); return m && m[1]; }
const isImg = (h) => /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(h || '');
const isAudio = (h) => /\.(mp3|m4a|wav|ogg|aac)(\?|$)/i.test(h || '');
let FT = ''; // 파일 읽기용 짧은 열쇠 (로그인했을 때만)
async function fileToken() { if (!token) { FT = ''; return; } try { FT = (await api('/filetoken')).t || ''; } catch { FT = ''; } }
const isR2 = (u) => String(u || '').startsWith('r2:');
const fileUrl = (u) => (isR2(u) ? `${API}/file/${u.slice(3).split('/').map(encodeURIComponent).join('/')}${FT ? '?t=' + encodeURIComponent(FT) : ''}` : u);
const fileName = (u) => (isR2(u) ? u.slice(3).split('/').pop().replace(/^[0-9a-f]{8}-/, '') : u);
function thumbOf(u) {
  if (!u) return '';
  const y = ytId(u); if (y) return `https://img.youtube.com/vi/${y}/hqdefault.jpg`;
  const d = driveId(u); if (d) return `https://drive.google.com/thumbnail?id=${d}&sz=w800`;
  if (isR2(u)) return isImg(u) ? fileUrl(u) : '';
  if (isImg(u) || u.startsWith('/')) return img(u);
  return '';
}
function autoThumb(e) {
  if (e.thumb) return isR2(e.thumb) ? fileUrl(e.thumb) : img(e.thumb);
  for (const u of e.fileList || []) { const t = thumbOf(u); if (t) return t; }
  return thumbOf(e.href);
}
const isVideo = (e) => VIDEO_TYPES.includes(e.type) || !!ytId(e.href) || (e.fileList || []).some((u) => ytId(u));
const titleOf = (e) => (e.title_en ? L(esc(e.title || e.title_en), esc(e.title_en)) : esc(e.title || ''));

// ---------- 공통 틀 ----------
function aside(current, opts = {}) {
  const lk = (href, label) => `<a href="${href}">${esc(label)}</a>`;
  const sub = {
    questions: '',
    projects: PSUBS.map(([k, en]) => lk(`#/projects?s=${k}`, en)).join(''),
    activities: ACTS.map(([k, en]) => lk(`#/activities?s=${k}`, en)).join(''),
    glossary: '',
    references: '',
  };
  const nav = MENU.map(([k, en]) => `<div class="mg${k === current ? ' on' : ''}"><a href="#/${k}">${en}</a><div class="sub">${sub[k]}</div></div>`).join('');
  const pub = (ALL || []).filter((e) => e.visibility === '공개').length;
  const req = (ALL || []).filter((e) => e.visibility === '열람 신청').length;
  const last = (ALL || []).map((e) => (e.updated || '').slice(0, 10)).sort().pop();
  const foot = isAdmin()
    ? `<span class="muted">${L('로그인됨', 'Logged in')} · <button onclick="logout()">${L('로그아웃', 'Log out')}</button></span>`
    : `<a href="#/access" class="muted">${L('로그인 · 열람 신청', 'Log in · Request access')}</a>`;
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
// 크기·첫 화면: size 칸 하나에 '기록 페이지 크기|첫 화면 크기|첫 화면에 올림' 으로 저장 (예: m|s|1)
const SIZES = [['xs', '아주 작게', 'XS'], ['s', '작게', 'S'], ['m', '보통', 'M'], ['l', '크게', 'L']];
function sizeOf(e) {
  const [d, h, pin] = String((e && e.size) || '').split('|');
  const ok = (k) => SIZES.some((x) => x[0] === k);
  return { d: ok(d) ? d : 'm', h: ok(h) ? h : 'm', pin: pin === '1' };
}
const SEL = new Set();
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
  const pk = isAdmin() && !e.locked ? `<span class="pick${SEL.has(e.id) ? ' on' : ''}" role="checkbox" aria-label="${T('고르기', 'Select')}" onclick="pick(event,'${enc(e.id)}')"></span>` : '';
  return `<a class="card${SEL.has(e.id) ? ' sel' : ''}" data-id="${esc(e.id)}" href="#/e/${enc(e.id)}">${pk}${top}<div class="cb"><span class="lab">${esc(typeEn(e.type))}</span><span class="t">${titleOf(e)}</span><span class="d"><span>${esc(e.date || '')}</span>${vis}</span></div></a>`;
}
const grid = (list) => (list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<p class="empty">${L('아직 기록이 없어요.', 'No records yet.')}</p>`);
const tabBtn = (href, on, label) => `<a class="tb${on ? ' on' : ''}" href="${href}">${label}</a>`;
const sortDate = (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.created || '').localeCompare(String(a.created || ''));

// ---------- 화면들 ----------
async function homePage() {
  // 공개 기록 하나를 골라 첫 화면에 띄운다: 이미지가 있으면 이미지, 영상이면 영상 화면, 없으면 글 한 줄
  const list = (await all()).filter((e) => e.visibility === '공개' && e.kind !== 'project' && (autoThumb(e) || (e.body || '').trim() || (e.kind === 'question' && e.title)));
  let main = '';
  if (list.length) {
    const pinned = list.filter((x) => sizeOf(x).pin);
    const pool = pinned.length ? pinned : list;
    const e = pool[Math.floor(Math.random() * pool.length)];
    const meta = `<span class="m">${esc(typeEn(e.type))} · ${e.work ? workName(e.work) + ' · ' : ''}${esc(e.date || '')} →</span>`;
    const t = autoThumb(e);
    if (t) {
      main = `<div class="oneline"><a href="#/e/${enc(e.id)}" class="oneimg sz-${sizeOf(e).h}"><span class="pic"><img src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</span><span class="cap">${titleOf(e)}</span>${meta}</a></div>`;
    } else {
      const body = (lang === 'en' && e.body_en ? e.body_en : e.body) || (lang === 'en' && e.title_en ? e.title_en : e.title) || '';
      const s = body.split(/(?<=[.!?。”"])\s+|\n/)[0].slice(0, 160);
      main = `<div class="oneline"><a href="#/e/${enc(e.id)}"><span class="s">${esc(s)}</span>${meta}</a></div>`;
    }
  }
  return page('', main, { home: true });
}

// 두 줄 탭: 첫 줄 LATEST + [+], 둘째 줄 세부 항목
// 알약 줄: 모든 메뉴가 같은 모양 (key는 ?s= 또는 ?t=)
const pillRow = (base, key, cur, items) => `<span class="gpills">${items.map(([k, en]) => `<a class="gp${(cur || '') === k ? ' on' : ''}" href="${base}${k ? `?${key}=${k}` : ''}">${en}</a>`).join('')}</span>`;
const plusOnly = (href) => (isAdmin() ? `<a class="plus" href="${href}" aria-label="${T('새로 쓰기', 'New')}"><span class="box">+</span></a>` : '');
function tabs2(base, cur, items, plusHref) {
  const row1 = tabBtn(base, !cur, 'Latest') + plusBtn(plusHref);
  const row2 = items.map(([k, en]) => (k === 'next' ? '<span class="arr">→</span>' : '') + tabBtn(`${base}?s=${k}`, cur === k, esc(en))).join('');
  return `<div class="tabs"><nav class="tabrow">${row1}</nav><nav class="tabrow last">${row2}</nav></div>`;
}
const threadName = (k) => (THREADS.find((t) => t[0] === k) || [, '', ''])[2];
const qrows = (list) => (list.length ? `<div class="qrows">${list.map((q) => `<a href="#/e/${enc(q.id)}"><span class="qt">${q.locked ? esc(q.title || '') : titleOf(q)}</span><span class="qm"><span>${esc(threadName(q.sub) || 'Question')}</span><span>${esc(q.date || '')}</span></span></a>`).join('')}</div>` : `<p class="empty">${L('아직 질문이 없어요.', 'No questions yet.')}</p>`);

// 같은 날 함께 떠오른 질문은 한 묶음 (먼저 넣은 질문이 머리)
const qBundles = (items) => { const m = new Map(); for (const e of items) { const k = e.date || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return [...m.entries()].map(([d, es]) => [d, es.sort((x, y) => String(x.created || '').localeCompare(String(y.created || '')))]).sort((x, y) => y[0].localeCompare(x[0])); };
const qTitle = (e) => (e.locked ? esc(e.title || '') : titleOf(e));
const qBundle = ([d, es], withWorks) => { const ws = []; const seen = new Set(); if (withWorks) for (const e of es) for (const w of worksOf(e.id)) if (!seen.has(w.key)) { seen.add(w.key); ws.push(w); }
  return `<div class="qb"><span class="qd">${esc(d)}</span><div class="qq">${es.map((e, i) => `<a href="#/e/${enc(e.id)}" class="${i ? 'sub' : 'head'}">${i ? `<span class="tr">${i === es.length - 1 ? '└' : '├'}</span>` : ''}<span class="qt">${qTitle(e)}</span></a>`).join('')}</div>${withWorks ? wstack(ws, (w) => toWork('questions', w.key)) : ''}</div>`; };
// 작업 페이지 안의 질문 — 한 번 쓰면 Questions와 작업 페이지 두 곳에 보임
function workQs(key) {
  const qs = (ALL || []).filter((e) => e.kind === 'question' && worksOf(e.id).some((w) => w.key === key));
  if (!qs.length) return isAdmin() ? `<section class="wqs"><div class="wqh"><span class="lab">Questions</span><a class="wqmore" href="#/qpaste?w=${enc(key)}">+ ${L('질문 붙여넣기', 'Paste questions')}</a></div></section>` : '';
  const bs = qBundles(qs); const show = bs.slice(0, 3);
  return `<section class="wqs"><div class="wqh"><span class="lab">Questions <span class="n">${qs.length}</span></span>${isAdmin() ? `<a class="wqmore" href="#/qpaste?w=${enc(key)}">+ ${L('질문 붙여넣기', 'Paste questions')}</a>` : ''}</div><div class="qsec">${show.map((b) => qBundle(b, false)).join('')}</div>${bs.length > show.length ? `<a class="wqall" href="#/questions?f=works&at=${encodeURIComponent(secId(key))}">${L(`질문 ${qs.length}개 모두 보기`, `All ${qs.length} questions`)} →</a>` : ''}</section>`;
}

async function questionsPage(q) {
  await allLinks(); await works();
  const f = q.get('f') || '';
  let list = (await all()).filter((e) => e.kind === 'question');
  const sqv = SQ.questions.trim(); if (sqv) list = list.filter((e) => hit(e, sqv));
  let body;
  if (f === 'works') {
    const byWork = new Map(); const none = [];
    for (const e of list) { const ks = worksOf(e.id).map((x) => x.key); if (!ks.length) none.push(e); for (const k of ks) { if (!byWork.has(k)) byWork.set(k, []); byWork.get(k).push(e); } }
    const sec = (id, title, href, kind, items) => `<section class="wsec2 qsec" id="${id}"><h3 class="wbig">${href ? `<a href="${href}">${title}</a>` : title}<span class="wc">${kind ? esc(kind) + ' · ' : ''}${items.length}</span></h3><div>${qBundles(items).map((b) => qBundle(b, false)).join('')}</div></section>`;
    body = workOrder(byWork.keys()).map((k) => sec(secId(k), esc(workLabel(k)), workHref(k), workKind(k), byWork.get(k))).join('');
  } else if (f === 'none') { list = list.filter((e) => !worksOf(e.id).length); body = `<p class="nonehint">${L('아직 어느 작업에도 닿지 않고 떠 있는 질문', 'Questions not yet tied to any work')}</p>` + qBundles(list).map((b) => qBundle(b, false)).join(''); }
  else body = qBundles(list).map((b) => qBundle(b, true)).join('');
  if (q.get('at')) afterWorksScroll(q);
  return page('questions', `${topbar('QUESTIONS', 'questions', T('찾기 — 질문', 'Search'), '#/write?kind=question')}
    <div class="gbar">${pills('#/questions', f, [['', 'Latest'], ['works', 'Works'], ['none', 'Floating']])}</div>
    ${list.length ? `<div class="qlist">${body}</div>` : `<p class="empty">${sqv ? L('찾는 질문이 없어요.', 'Nothing found.') : (f === 'none' ? L('떠 있는 것이 없어요. 모두 작업에 닿아 있어요.', 'Nothing floating.') : L('아직 질문이 없어요.', 'No questions yet.'))}</p>`}`);
}

// ---------- Projects ----------
let PG = { id: '', i: 0 };
const projOf = (id) => (ALL || []).find((e) => e.id === id && e.kind === 'project');
function pcard(p) {
  const A = (ALL || []).filter((e) => e.kind === 'research' && e.project === p.id);
  const nt = A.filter((e) => e.type === 'task').length; const nm = A.length - nt;
  const t = autoThumb(p);
  const href = `#/pj/${enc(p.id)}`;
  const top = p.locked ? `<div class="thumb lock">${L(esc(p.visibility), esc(VIS_EN[p.visibility] || ''))}</div>` : t ? `<div class="thumb sk"><img loading="lazy" src="${esc(t)}" alt=""></div>` : `<div class="thumb txt sk">${esc((p.body || '').slice(0, 160))}</div>`;
  return `<div class="card pcard"><a href="${href}">${top}</a><div class="cb"><a href="${href}" class="cbl"><span class="lab"><span>${p.sub === 'past' ? 'Past' : 'Ongoing'}</span><span>${esc(p.date || '')}</span></span><span class="t">${titleOf(p)}</span></a><nav class="pjump"><a href="${href}?p=0">Sketch</a><a href="${href}?p=1">Materials ${nm}</a><a href="${href}?p=2">Tasks ${nt}</a></nav></div></div>`;
}
const quickNote = (pid) => (isAdmin() ? `<form class="quick" onsubmit="qnote(event,'${pid || ''}')"><input class="in" name="q" placeholder="${T('떠오른 생각을 바로 적기…', 'Write a thought…')}" autocomplete="off"><button class="btn">Note</button></form>` : '');
const plusCard = (href, ko, en) => (isAdmin() ? `<a class="card pluscard" href="${href}"><div class="thumb">+</div><div class="cb"><span class="t">${L(ko, en)}</span></div></a>` : '');

async function projectsPage(q) {
  const s = q.get('s');
  const A = await all();
  let body;
  if (!s) body = grid(A.filter((e) => e.kind === 'research').sort(sortDate));
  else if (s === 'fragments') body = quickNote('') + grid(A.filter((e) => e.kind === 'research' && !e.project).sort(sortDate));
  else {
    const ps = A.filter((e) => e.kind === 'project' && e.sub === s).sort(sortDate);
    const plus = s === 'ongoing' ? plusCard('#/write?kind=project&sub=ongoing', '프로젝트 시작', 'New project') : plusCard('#/write?kind=project&sub=past', '지난 작업 더하기', 'Add past work');
    body = ps.length || isAdmin() ? `<div class="grid">${ps.map(pcard).join('')}${plus}</div>` : `<p class="empty">${L('아직 프로젝트가 없어요.', 'No projects yet.')}</p>`;
  }
  const plusHref = s === 'ongoing' || s === 'past' ? `#/write?kind=project&sub=${s}` : '#/write?kind=research';
  return page('projects', `<div class="gtop"><span class="gt">ARTISTIC RESEARCH</span><span class="gtr">${plusOnly(plusHref)}</span></div><div class="gbar">${pillRow('#/projects', 's', s, [['', 'Latest'], ...PSUBS])}</div>` + body);
}

async function projectPage(id, q) {
  await allLinks();
  const want = q && q.get('p'); if (want !== null && want !== undefined && want !== '') PG = { id, i: Math.max(0, Math.min(2, +want || 0)) };
  const A = await all();
  const p = projOf(id);
  if (!p) return page('projects', `<p class="empty" style="padding-top:40px">${L('프로젝트를 찾지 못했어요.', 'Project not found.')}</p>`);
  const mine = A.filter((e) => e.kind === 'research' && e.project === id).sort(sortDate);
  const mats = mine.filter((e) => e.type !== 'task');
  // 다른 메뉴에서 이 프로젝트와 '연결'한 기록(References 등)도 Materials에 함께 보임 — 원래 자리는 그대로
  let linked = [];
  try { linked = (await api('/entries/' + enc(id) + '/links')).filter((x) => x.id && !x.url && !x.workLink).map(norm).filter((x) => !(x.kind === 'research' && x.project === id) && x.kind !== 'project'); } catch {}
  const tasks = mine.filter((e) => e.type === 'task');
  const imgs = (p.fileList || []).map((u) => thumbOf(u)).filter(Boolean);
  const body = lang === 'en' && p.body_en ? p.body_en : p.body || '';
  const sketch = `<div class="sketch">${imgs.length ? `<div class="sk-imgs">${imgs.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}${body ? `<div class="sk-text">${esc(body)}</div>` : ''}${!imgs.length && !body ? `<p class="empty">${L('아직 스케치가 없어요.', 'No sketch yet.')}</p>` : ''}</div>`;
  const mtypes = TYPES.research.filter(([k]) => k !== 'task');
  const chipsRow = `<div class="mchips"><button type="button" class="on" onclick="mfilter(this,'')">Latest</button>${linked.length ? `<button type="button" onclick="mfilter(this,'linked')">Linked ${linked.length}</button>` : ''}${mtypes.map(([k, , en]) => `<button type="button" onclick="mfilter(this,'${k}')">${esc(en)}</button>`).join('')}</div>`;
  const mgrid = `<div class="grid" id="mgrid">${mats.map((e) => card(e).replace('<a class="card"', `<a class="card" data-type="${esc(e.type)}"`)).join('')}${linked.map((e) => card(e).replace('<a class="card"', '<a class="card linked" data-type="linked"')).join('')}${plusCard(`#/write?kind=research&project=${enc(id)}`, '재료 더하기', 'Add material')}</div>`;
  const tgrid = `<div class="grid">${tasks.map(card).join('')}${plusCard(`#/write?kind=research&type=task&project=${enc(id)}`, '태스크 더하기', 'Add task')}</div>`;
  const step = (i, name, n) => `<button type="button" class="st s${i}" onclick="pgo(${i})">${name}${n !== null ? ` <span class="n">${n}</span>` : ''}</button>`;
  const foot = (prev, next) => `<div class="pfoot">${prev ? `<button type="button" class="btn ghost" onclick="pgo(${prev[0]})">← ${prev[1]}</button>` : '<span></span>'}${next ? `<button type="button" class="btn ghost" onclick="pgo(${next[0]})">${next[1]} →</button>` : '<span></span>'}</div>`;
  const edit = isAdmin() ? `<a href="#/edit/${enc(id)}" style="color:#111">${L('고치기', 'Edit')}</a>` : '';
  return page('projects', `
    <div class="phead"><a class="back" href="#/projects?s=${p.sub === 'past' ? 'past' : 'ongoing'}">← Artistic Research</a>${edit}</div>
    <section class="ptitle"><h1>${titleOf(p)}</h1><span class="muted">${p.sub === 'past' ? 'Past' : 'Ongoing'} · ${esc(p.date || '')}</span></section>
    <section class="pager P${PG.id === id ? PG.i : (PG = { id, i: 0 }).i}" id="pager">
      <nav class="steps">${step(0, 'Sketch', null)}<span class="arr">→</span>${step(1, 'Materials', mats.length + linked.length)}<span class="arr">→</span>${step(2, 'Tasks', tasks.length)}<span class="pgn"><span class="n0">1 / 3</span><span class="n1">2 / 3</span><span class="n2">3 / 3</span></span></nav>
      <div class="vp"><div class="trk">
        <div class="pnl">${sketch}${workQs(id)}${(() => { const pw = worksOf(id).filter((w) => !projOf(w.key)); return pw.length ? hubSec('Public Practice', pw.length, '', `<div class="hpj">${pw.map((w) => `<a href="${esc(w.href)}"><span class="att">${esc(w.name)}</span><span class="ak">${esc(workKind(w.key))}</span><span class="ext">→</span></a>`).join('')}</div>`) : ''; })()}${foot(null, [1, 'Materials'])}</div>
        <div class="pnl">${chipsRow}${quickNote(id)}${mgrid}${foot([0, 'Sketch'], [2, 'Tasks'])}</div>
        <div class="pnl">${tgrid}${foot([1, 'Materials'], null)}</div>
      </div></div>
    </section>`);
}
window.pgo = (i) => { const el = document.getElementById('pager'); if (el) { PG.i = i; el.className = 'pager P' + i; window.scrollTo({ top: el.offsetTop - 20, behavior: 'smooth' }); } };
window.mfilter = (btn, t) => {
  btn.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
  document.querySelectorAll('#mgrid .card[data-type]').forEach((c) => { c.style.display = !t || c.dataset.type === t ? '' : 'none'; });
};
window.qnote = async (ev, pid) => {
  ev.preventDefault();
  const inp = ev.target.q; const text = inp.value.trim(); if (!text) return;
  inp.disabled = true;
  try {
    await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'research', type: 'memo', title: text.slice(0, 40), body: text, date: today(), files: '[]', project: pid || null, visibility: '나만 보기' }) });
    refresh(); const y = window.scrollY; await route(); window.scrollTo(0, y);
  } catch (err) { inp.disabled = false; alert(err.message); }
};

// ---------- Activities ----------
// ---------- Public Practice ----------
// 홈페이지 뉴스(data/news.json)를 바탕으로, 아카이브에 쓴 활동 기록과 함께 보여 줌
let NEWS = null;
async function news() { if (!NEWS) NEWS = await fetch('data/news.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []); return NEWS; }
const NOTE_EN = { 신작: 'Premiere', 재공연: 'Restaging', '온라인 재공연': 'Online', 쇼케이스: 'Showcase', 출연: 'Cast', 협업: 'Collaboration', 전시: 'Exhibition', 리서치: 'Research', '솔로 버전': 'Solo version', '퍼포먼스+렉처': 'Performance + Lecture', 비평: 'Critique', 논문: 'Paper', 기고: 'Essay', 출판: 'Book', 인터뷰: 'Interview', 발표: 'Presentation', 렉처: 'Lecture', 대담: 'Dialogue', 상영: 'Screening', 인큐베이팅: 'Incubation' };
const SUB_EN = { performance: 'Performance', workshop: 'Workshop', residency: 'Residency', lab: 'Lab', lecture: 'Talk', text: 'Writing', publication: 'Writing', film: 'Film' };
const nkey = (t) => String(t || '').replace(/\s+/g, '').toLowerCase();
const dspan = (d, e) => esc(d || '') + (e ? '–' + esc(e) : '');
// 뉴스 + 아카이브의 활동 기록을 한 줄 목록으로 합침
async function practiceItems() {
  const N = await news(); const A = (await all()).filter((e) => e.kind === 'practice' && e.sub !== 'performance');
  const used = new Set();
  const items = N.map((x, i) => { const m = A.find((e) => !used.has(e.id) && nkey(e.title) === nkey(x.t)); if (m) used.add(m.id); return { ...x, i, rec: m || null }; });
  for (const e of A) if (!used.has(e.id)) items.push({ d: e.date || '', t: e.title || e.title_en || '', s: e.sub, v: '', h: '', a: e.author || '', rec: e });
  return items.sort((x, y) => String(y.d).localeCompare(String(x.d)));
}
function prow(x) {
  const kind = esc(x.n ? NOTE_EN[x.n] || x.n : SUB_EN[x.s] || '');
  const w = x.w && workBy(x.w);
  const href = w ? '#/p/' + enc(x.w) : x.rec ? '#/e/' + enc(x.rec.id) : x.h || '';
  const ext = !w && !x.rec && x.h;
  const right = w ? `<span class="wpill">${esc(lang === 'en' && w.en ? w.en : w.ko)}</span>` : x.rec ? `<span class="arec">${L('기록', 'Records')} →</span>` : isAdmin() && x.i !== undefined ? `<button type="button" class="arec add" onclick="newsRec(event,${x.i})">+ ${L('기록', 'Record')}</button>` : '';
  const sub = [x.a && x.a !== ME ? esc(x.a) : '', esc(x.v || '')].filter(Boolean).join(' · ');
  const inner = `<span class="ad">${dspan(x.d.slice(5), x.e)}</span><span class="at"><span class="att">${esc(x.t)}${ext ? ' <span class="ext">↗</span>' : ''}</span>${sub ? `<span class="av">${sub}</span>` : ''}</span><span class="ak">${kind}</span><span class="ar">${right}</span>`;
  return href ? `<a class="arow" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>` : `<div class="arow">${inner}</div>`;
}
const pyears = (items) => { let y = ''; return items.map((x) => { const yy = String(x.d).slice(0, 4); const h = yy !== y ? `<h3 class="ay">${esc(yy)}</h3>` : ''; y = yy; return h + prow(x); }).join(''); };
window.newsRec = async (ev, i) => {
  ev.preventDefault(); ev.stopPropagation();
  const x = (await news())[i]; if (!x) return;
  const r = await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'practice', sub: x.s, type: 'note', title: x.t, date: x.d, author: x.a || '', files: JSON.stringify(x.h ? [x.h] : []), visibility: '공개' }) });
  refresh(); location.hash = '#/e/' + enc(r.id);
};
async function activitiesPage(q) {
  await allLinks(); await works();
  const s = q.get('s') || '';
  const act = ACTS.find((x) => x[0] === s);
  let items = await practiceItems();
  const sqv = SQ.activities.trim().toLowerCase(); if (sqv) items = items.filter((x) => [x.t, x.v, x.a, x.n].join(' ').toLowerCase().includes(sqv));
  let body;
  if (s === 'performance') {
    const ws = await works(); const A = await all();
    const count = (slug) => A.filter((e) => e.kind === 'practice' && e.work === slug).length + (NEWS || []).filter((n) => n.w === slug).length;
    const cards = `<div class="grid">${ws.map((w) => `<a class="card" href="#/p/${enc(w.slug)}"><div class="thumb">${w.images && w.images[0] ? `<img loading="lazy" src="${esc(img(w.images[0]))}" alt="">` : ''}</div><div class="cb"><span class="lab">${w.type === 'Collaborative Work' ? 'Collaboration' : 'Performance'} · ${esc(w.year)}</span><span class="t">${L(esc(w.ko), esc(w.en || w.ko))}</span></div></a>`).join('')}</div>`;
    const others = items.filter((x) => x.s === 'performance' && !x.w);
    body = cards + (others.length ? `<section class="hsec"><div class="hh"><span class="lab">Other stages <span class="n">${others.length}</span></span></div><div class="alist">${pyears(others)}</div></section>` : '');
  } else {
    if (act) items = items.filter((x) => act[2].includes(x.s));
    body = items.length ? `<div class="alist">${pyears(items)}</div>` : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`;
  }
  const plusHref = `#/write?kind=practice${act && s !== 'performance' ? '&sub=' + act[2][0] : ''}`;
  const pp = `<span class="gpills">${[['', 'Latest'], ...ACTS.map(([k, en]) => [k, en])].map(([k, en]) => `<a class="gp${s === k ? ' on' : ''}" href="#/activities${k ? '?s=' + k : ''}">${en}</a>`).join('')}</span>`;
  return page('activities', `${topbar('PUBLIC PRACTICE', 'activities', T('찾기 — 제목, 장소, 이름', 'Search'), plusHref)}<div class="gbar">${pp}</div>${body}`);
}

// ---------- 작업 한 장: 이 작업에 이어진 모든 것 ----------
function hubSec(label, n, more, inner) { return `<section class="hsec"><div class="hh"><span class="lab">${label}${n !== '' ? ` <span class="n">${n}</span>` : ''}</span>${more || ''}</div>${inner}</section>`; }
function workHub(key, slug) {
  const ids = new Set((LINKS || []).filter((l) => l.a === key || l.b === key).map((l) => (l.a === key ? l.b : l.a)));
  const linked = (ALL || []).filter((e) => ids.has(e.id));
  let out = '';
  if (slug) {
    const hist = (NEWS || []).filter((n) => n.w === slug).sort((x, y) => String(y.d).localeCompare(String(x.d)));
    if (hist.length) out += hubSec('Stages', hist.length, '', `<div class="hist">${hist.map((x) => `<a class="hrow" href="${esc(x.h || '#')}" target="_blank" rel="noopener"><span class="ad">${dspan(x.d, x.e)}</span><span class="hv">${esc(x.v || '')}</span><span class="ak">${esc(x.n ? NOTE_EN[x.n] || x.n : '')}</span><span class="ext">${x.h ? '↗' : ''}</span></a>`).join('')}</div>`);
  }
  out += workQs(key);
  const words = linked.filter((e) => e.kind === 'term'); const seenW = new Set(); const wl = words.filter((e) => { const k = e.title || e.title_en; if (seenW.has(k)) return false; seenW.add(k); return true; });
  if (wl.length) out += hubSec('Choreographic Vocabulary', wl.length, `<a class="wqmore" href="#/glossary?f=works&at=${encodeURIComponent(secId(key))}">${L('모두 보기', 'All')} →</a>`, `<div class="hwords">${wl.map((e) => `<button type="button" onclick="gword('${esc(e.id)}','${esc(secId('g:' + String(e.title || '').trim()))}')">${titleOf(e)}</button>`).join('')}</div>`);
  const refs = linked.filter((e) => e.kind === 'reference').sort(sortDate);
  if (refs.length) out += hubSec('References', refs.length, `<a class="wqmore" href="#/references?w=${enc(key)}">${L('모두 보기', 'All')} →</a>`, `<div class="hrefs">${refs.slice(0, 6).map((e) => { const t = e.locked ? '' : autoThumb(e); return `<a href="#/e/${enc(e.id)}" class="hr">${t ? `<img loading="lazy" src="${esc(t)}" alt="">` : `<span class="htx">${esc(e.title || '')}</span>`}</a>`; }).join('')}</div>`);
  const pjs = linked.filter((e) => e.kind === 'project');
  if (pjs.length) out += hubSec('Artistic Research', pjs.length, '', `<div class="hpj">${pjs.map((p) => `<a href="#/pj/${enc(p.id)}"><span class="att">${titleOf(p)}</span><span class="ak">${p.sub === 'past' ? 'Past' : 'Ongoing'} · ${esc(p.date || '')}</span><span class="ext">→</span></a>`).join('')}</div>`);
  return out;
}

async function linksList(id) {
  let ls = [];
  try { ls = (await api('/entries/' + enc(id) + '/links')).map((x) => (x.url || x.workLink ? x : norm(x))); } catch {}
  await works();
  if (!ls.length) return `<p class="empty">${L('아직 연결이 없어요.', 'No connections yet.')}</p>`;
  return `<div class="rows">${ls.map((x) => {
    if (x.url) return `<a href="${esc(x.url)}" target="_blank" rel="noopener"><span class="lab">Link</span><span>${esc(x.label || x.url)}</span><span class="m">↗</span></a>`;
    if (x.workLink) return `<a href="#/p/${enc(x.workLink)}"><span class="lab">Work</span><span>${workName(x.workLink)}</span><span class="m"></span></a>`;
    const where = x.kind === 'question' ? 'Question' : x.kind === 'term' ? 'Vocabulary' : x.kind === 'reference' ? 'Reference' : x.kind === 'project' ? 'Project' : typeEn(x.type);
    return `<a href="${x.kind === 'project' ? '#/pj/' : '#/e/'}${enc(x.id)}"><span class="lab">${esc(where)}</span><span>${titleOf(x)}</span><span class="m">${esc(x.date || '')}</span></a>`;
  }).join('')}</div>`;
}

async function workPage(slug, q) {
  await allLinks(); await news();
  const ws = await works(); const w = ws.find((x) => x.slug === slug);
  if (!w) return page('activities', `<p class="empty" style="padding-top:40px">${L('작품을 찾지 못했어요.', 'Work not found.')}</p>`);
  const t = q.get('t');
  const base = `#/p/${enc(slug)}`;
  const conn = t === 'conn';
  const A = (await all()).filter((e) => e.kind === 'practice' && e.work === slug);
  const list = A.filter((e) => !t || conn || e.type === t).sort(sortDate);
  const row1 = tabBtn(base, !t, 'Latest') + tabBtn(base + '?t=conn', conn, 'Connection') + plusBtn(`#/write?kind=practice&sub=performance&work=${enc(slug)}${t && !conn ? '&type=' + t : ''}`);
  const row2 = TYPES.performance.map(([k, , en]) => tabBtn(`${base}?t=${k}`, t === k, en)).join('');
  const body = conn ? await linksList('work~' + slug) : grid(list);
  return page('activities', `
    <a class="back" href="#/activities?s=performance">← Public Practice</a>
    <section class="ptitle"><h1>${L(esc(w.ko), esc(w.en || w.ko))} <small>${esc(w.year)}</small></h1>${w.home ? `<a href="${esc(w.home)}" target="_blank" rel="noopener">${L('작업 소개', 'About the work')} ↗</a>` : ''}</section>
    ${workHub('work~' + slug, slug)}
    <div class="recs-h"><span class="lab">Records</span></div>
    <div class="gbar recbar">${pillRow(base, 't', t, [['', 'Latest'], ...TYPES.performance.map(([k, , en]) => [k, en]), ['conn', 'Connection']])}${plusOnly(`#/write?kind=practice&sub=performance&work=${enc(slug)}${t && !conn ? '&type=' + t : ''}`)}</div>${body}`);
}

// ---------- Glossary ----------
// ---------- 연결 목록 (작품 알약) ----------
let LINKS = null;
async function allLinks() { if (!LINKS) { try { LINKS = await api('/links'); } catch { LINKS = []; } } return LINKS; }
// 이 기록과 이어진 '작업'(홈페이지 작품, 프로젝트) — [{key, name, href}]
function worksOf(id) {
  const out = []; const seen = new Set();
  for (const l of LINKS || []) {
    if (l.a !== id && l.b !== id) continue;
    const o = l.a === id ? l.b : l.a;
    if (seen.has(o)) continue;
    if (o.startsWith('work~')) { const s = o.slice(5); const w = workBy(s); seen.add(o); out.push({ key: o, name: w ? (lang === 'en' && w.en ? w.en : w.ko) : s, href: '#/p/' + enc(s) }); }
    else {
      const p = projOf(o);
      if (p) { seen.add(o); out.push({ key: o, name: p.title || p.title_en || '', href: '#/pj/' + enc(p.id) }); continue; }
      // Activities의 활동(워크숍·렉처·글·영상)도 '작업'
      const a = (ALL || []).find((x) => x.id === o && x.kind === 'practice' && x.sub !== 'performance');
      if (a) { seen.add(o); out.push({ key: o, name: lang === 'en' && a.title_en ? a.title_en : a.title || a.title_en || '', href: '#/e/' + enc(a.id) }); }
    }
  }
  return out;
}
const wpill = (w, onclick) => `<a class="wpill" href="${esc(w.href)}"${onclick ? ` onclick="${onclick}"` : ''}>${esc(w.name)}</a>`;
const wstack = (ws, onclick) => `<span class="wstack">${ws.length ? ws.map((w) => wpill(w, onclick && onclick(w))).join('') : '<span class="wnone">—</span>'}</span>`;
const ME = '황수현';
const qWorks = (e) => { const ws = worksOf(e.id); return ws.length ? `<span class="wrow" style="margin-left:12px">${ws.map((w) => wpill(w)).join('')}</span>` : ''; };
const authorOf = (e) => e.author || (e.kind === 'term' ? ME : '');
const originOf = (e) => e.origin || e.date || '';
const notesOf = (e) => { try { return JSON.parse(e.origin_files || '[]'); } catch { return []; } };
const ymd = (iso) => (iso ? String(iso).slice(0, 10).replace(/-/g, '.') : '');
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const initial = (s) => { const c = String(s || '').trim().charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : String(s || '').trim().charAt(0).toUpperCase(); };
// 검색칸: 다시 그려도 글자와 커서가 그대로 남게
let SQ = { glossary: '', references: '', questions: '', activities: '' };
let SQT = null;
window.sq = (where, el) => { SQ[where] = el.value; clearTimeout(SQT); SQT = setTimeout(async () => { const pos = el.selectionStart; await route(); const n = document.getElementById('sq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 180); };
const searchBox = (where, ph) => `<input id="sq" class="sq" type="search" value="${esc(SQ[where])}" placeholder="${ph}" oninput="sq('${where}',this)" autocomplete="off">`;
const hit = (e, q) => !q || [e.title, e.title_en, e.author, e.body, e.body_en].join(' ').toLowerCase().includes(q.toLowerCase());
const topbar = (title, where, ph, plusHref) => `<div class="gtop"><span class="gt">${title}</span><span class="gtr">${searchBox(where, ph)}${isAdmin() ? `<a class="plus" href="${plusHref}" aria-label="${T('새로 쓰기', 'New')}"><span class="box">+</span></a>` : ''}</span></div>`;
const pills = (base, cur, items) => `<span class="gpills">${items.map(([k, label, dashed]) => `<a class="gp${cur === k ? ' on' : ''}${dashed ? ' dash' : ''}" href="${base}${k ? (base.includes('?') ? '&' : '?') + 'f=' + k : ''}">${label}</a>`).join('')}</span>`;

// ---------- Glossary ----------
let GOPEN = '';
window.gword = (id, anchor) => { GOPEN = id; location.hash = '#/glossary?f=abc&at=' + encodeURIComponent(anchor); };
window.gopen = (id) => { GOPEN = GOPEN === id ? '' : id; const y = window.scrollY; route().then(() => window.scrollTo(0, y)); };
// 작업 순서: 프로젝트(최근부터) → 홈페이지 작품(작품 목록 순서)
function workOrder(keys) {
  const projs = (ALL || []).filter((e) => e.kind === 'project').sort(sortDate).map((e) => e.id);
  const wks = (WORKS || []).map((w) => 'work~' + w.slug);
  const acts = (ALL || []).filter((e) => e.kind === 'practice' && e.sub !== 'performance').sort(sortDate).map((e) => e.id);
  const rank = (k) => { const i = projs.indexOf(k); if (i >= 0) return i; const j = wks.indexOf(k); if (j >= 0) return 1000 + j; const a = acts.indexOf(k); return a >= 0 ? 5000 + a : 9999; };
  return [...keys].sort((x, y) => rank(x) - rank(y));
}
const workLabel = (k) => { if (k.startsWith('work~')) { const w = workBy(k.slice(5)); return w ? (lang === 'en' && w.en ? w.en : w.ko) : k.slice(5); } const p = (ALL || []).find((x) => x.id === k); return p ? p.title || p.title_en || '' : k; };
const workKind = (k) => { if (k.startsWith('work~')) return 'Performance'; if (projOf(k)) return 'Project'; const a = (ALL || []).find((x) => x.id === k); const m = a && ACTS.find((x) => x[2].includes(a.sub)); return m ? m[1].replace(/s$/, '') : 'Activity'; };
const workHref = (k) => (k.startsWith('work~') ? '#/p/' + enc(k.slice(5)) : projOf(k) ? '#/pj/' + enc(k) : '#/e/' + enc(k));
const secId = (k) => 'w-' + String(k).replace(/[^A-Za-z0-9가-힣_-]/g, '_');
// 작품 알약을 누르면: 그 메뉴의 Works 보기에서 그 작품 자리로
const toWork = (menu, k) => `event.preventDefault();event.stopPropagation();location.hash='#/${menu}?f=works&at=${encodeURIComponent(secId(k))}'`;
function afterWorksScroll(q) { const at = q.get('at'); if (at) setTimeout(() => { const el = document.getElementById(at); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 20 }); }, 30); }

function glossRow(g, vs, ini) {
  const open = vs.find((v) => v.id === GOPEN);
  const notes = open ? notesOf(open) : [];
  const vlines = vs.map((v, i) => {
    const o = open && v.id === open.id;
    const body = v.locked ? L('열람 신청 후 볼 수 있어요', 'Available on request') : lang === 'en' && v.body_en ? v.body_en : v.body || '';
    const tree = vs.length > 1 ? (i === vs.length - 1 ? '└' : '├') : '';
    return `<div class="gv${o ? ' open' : ''}" onclick="gopen('${esc(v.id)}')"><span class="tr">${tree}</span><span class="gd">${esc(originOf(v))}</span><span class="gb">${o ? '' : esc(body.split('\n').join(' ').slice(0, 160))}</span></div>${o ? `<div class="gfull"><div class="gtext">${esc(body)}</div><div class="gact">${isAdmin() ? `<a href="#/edit/${enc(v.id)}">${L('고치기', 'Edit')}</a><a href="#/write?kind=term&cont=${enc(v.id)}">${L('이 말 이어 쓰기', 'Continue this word')}</a>` : ''}<button type="button" class="m" onclick="event.stopPropagation();gopen('${esc(v.id)}')">${L('접기', 'Close')} ▴</button>${isAdmin() ? `<span class="moved">${L('옮긴 날', 'Added')} ${esc(ymd(v.created))}${v.visibility !== '공개' ? ` · ${esc(v.visibility)}` : ''}</span>` : ''}</div></div>` : ''}`;
  }).join('');
  return `<div class="grow" id="${secId('g:' + g.word)}"><span class="gi">${ini ? esc(ini) : ''}</span><div class="gw"><span class="w">${esc(g.word)}</span>${g.en && g.en !== g.word ? `<span class="gen">${esc(g.en)}</span>` : ''}<span class="au">${esc(g.author)}</span>${notes.length ? `<div class="gnotes">${notes.map((u) => `<a href="${esc(fileUrl(u))}" target="_blank" rel="noopener"><img src="${esc(thumbOf(u) || fileUrl(u))}" alt=""></a>`).join('')}<span class="nl">${L('노트 원본', 'Original note')} · ${esc(originOf(open))}</span></div>` : ''}</div><div class="gvs">${vlines}</div>${wstack(g.ws, (w) => toWork('glossary', w.key))}</div>`;
}
async function glossaryPage(q) {
  await allLinks(); await works();
  const f = q.get('f') || '';
  const terms = (await all()).filter((e) => e.kind === 'term');
  const groups = new Map();
  for (const e of terms) { const k = String(e.title || e.title_en || '').trim(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  let G = [...groups.entries()].map(([word, vs]) => {
    vs.sort((a, b) => String(originOf(a)).localeCompare(String(originOf(b))) || String(a.created || '').localeCompare(String(b.created || '')));
    const ws = []; const seen = new Set();
    for (const v of vs) for (const w of worksOf(v.id)) if (!seen.has(w.key)) { seen.add(w.key); ws.push(w); }
    const latest = vs.reduce((m, v) => (String(v.created || v.date || '') > m ? String(v.created || v.date || '') : m), '');
    return { word, vs, ws, latest, en: (vs.find((v) => v.title_en) || {}).title_en || '', author: authorOf(vs[vs.length - 1]) };
  });
  const sqv = SQ.glossary.trim();
  if (sqv) G = G.filter((g) => g.vs.some((v) => hit(v, sqv)));
  let body = '';
  if (f === 'works') {
    const byWork = new Map(); const none = [];
    for (const g of G) for (const v of g.vs) { const ks = worksOf(v.id).map((w) => w.key); if (!ks.length) none.push([g, v]); for (const k of ks) { if (!byWork.has(k)) byWork.set(k, []); byWork.get(k).push([g, v]); } }
    const sec = (id, title, href, pairs) => {
      const m = new Map(); for (const [g, v] of pairs) { if (!m.has(g)) m.set(g, v); }
      const gs = [...m.entries()].sort((x, y) => x[0].word.localeCompare(y[0].word, 'ko'));
      return `<section class="wsec2" id="${id}"><h3 class="wbig">${href ? `<a href="${href}">${esc(title)}</a>` : title}<span class="wc">${id === 'w-none' ? '' : esc(workKind(Object.keys(KEYMAP).find((k) => KEYMAP[k] === id) || '')) + ' · '}${gs.length}</span></h3><div class="wwords">${gs.map(([g, v]) => `<button type="button" onclick="gword('${esc(v.id)}','${esc(secId('g:' + g.word))}')"><span class="w">${esc(g.word)}</span>${g.en && g.en !== g.word ? `<span class="gen">${esc(g.en)}</span>` : ''}</button>`).join('')}</div></section>`;
    };
    const KEYMAP = {}; for (const k of byWork.keys()) KEYMAP[k] = secId(k);
    body = workOrder(byWork.keys()).map((k) => sec(secId(k), workLabel(k), workHref(k), byWork.get(k))).join('');
  } else {
    if (f === 'none') G = G.filter((g) => !g.ws.length);
    if (f === 'abc') G.sort((a, b) => a.word.localeCompare(b.word, 'ko')); else G.sort((a, b) => b.latest.localeCompare(a.latest));
    let last = '';
    body = (f === 'none' ? `<p class="nonehint">${L('아직 어느 작업에도 닿지 않고 떠 있는 말', 'Words not yet tied to any work')}</p>` : '') + G.map((g) => { let ini = ''; if (f === 'abc') { const i = initial(g.word); if (i !== last) ini = i; last = i; } return glossRow(g, g.vs, ini); }).join('');
  }
  if (q.get('at')) afterWorksScroll(q);
  return page('glossary', `${topbar('CHOREOGRAPHIC VOCABULARY', 'glossary', T('찾기 — 말, 저자, 글', 'Search'), '#/write?kind=term')}
    <div class="gbar">${pills('#/glossary', f, [['', 'Latest'], ['abc', L('ㄱ–ㅎ', 'A–Z')], ['works', 'Works'], ['none', 'Floating']])}</div>
    ${G.length ? `<div class="glist">${body}</div>` : `<p class="empty">${sqv ? L('찾는 말이 없어요.', 'Nothing found.') : (f === 'none' ? L('떠 있는 것이 없어요. 모두 작업에 닿아 있어요.', 'Nothing floating.') : L('아직 말이 없어요.', 'No words yet.'))}</p>`}`);
}

// ---------- References ----------
function refCard(e) {
  const t = e.locked ? '' : autoThumb(e);
  const top = e.locked ? `<div class="thumb lock">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</div>` : t ? `<div class="thumb"><img loading="lazy" src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</div>` : `<div class="thumb txt">${esc((lang === 'en' && e.body_en ? e.body_en : e.body || '').slice(0, 160))}</div>`;
  const pk = isAdmin() && !e.locked ? `<span class="pick${SEL.has(e.id) ? ' on' : ''}" role="checkbox" aria-label="${T('고르기', 'Select')}" onclick="pick(event,'${enc(e.id)}')"></span>` : '';
  const ws = worksOf(e.id);
  const vis = isAdmin() && e.visibility !== '공개' ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : '';
  return `<a class="card${SEL.has(e.id) ? ' sel' : ''}" data-id="${esc(e.id)}" href="#/e/${enc(e.id)}">${pk}${top}<div class="cb"><span class="t">${titleOf(e)}</span>${e.author ? `<span class="au">${esc(e.author)}</span>` : ''}${ws.length ? `<span class="wstack left">${ws.map((w) => `<span class="wpill" onclick="event.preventDefault();event.stopPropagation();location.hash='#/references?w=${enc(w.key)}'">${esc(w.name)}</span>`).join('')}</span>` : '<span class="wnone">—</span>'}${vis ? `<span class="d">${vis}</span>` : ''}</div></a>`;
}
async function referencesPage(q) {
  await allLinks(); await works();
  const f = q.get('f') || ''; const w = q.get('w') || '';
  let list = (await all()).filter((e) => e.kind === 'reference').sort(sortDate);
  const sqv = SQ.references.trim(); if (sqv) list = list.filter((e) => hit(e, sqv));
  let body; let bar = pills('#/references', w === 'none' ? 'none' : w ? 'works' : f, [['', 'Latest'], ['works', 'Works'], ['none', 'Floating']]);
  if (f === 'none' || w === 'none') {
    list = list.filter((e) => !worksOf(e.id).length);
    body = `<p class="nonehint">${L('아직 어느 작업에도 닿지 않고 떠 있는 자료', 'References not yet tied to any work')}</p><div class="grid">${list.map(refCard).join('')}</div>`;
  } else if (w) {
    // 한 작업의 자료: Latest와 같은 카드
    const items = w === 'none' ? list.filter((e) => !worksOf(e.id).length) : list.filter((e) => worksOf(e.id).some((x) => x.key === w));
    const title = w === 'none' ? L('연결 없음', 'Not linked') : esc(workLabel(w));
    body = `<div class="wone"><a class="back" href="#/references?f=works">← Works</a><h3 class="wbig">${w !== 'none' ? `<a href="${workHref(w)}">${title}</a>` : title}<span class="wc">${items.length}</span></h3></div><div class="grid">${items.map(refCard).join('')}</div>`;
  } else if (f === 'works') {
    // 작업 이름 목록: 이름 · 개수 · 작은 사진 몇 장
    const byWork = new Map(); const none = [];
    for (const e of list) { const ks = worksOf(e.id).map((x) => x.key); if (!ks.length) none.push(e); for (const k of ks) { if (!byWork.has(k)) byWork.set(k, []); byWork.get(k).push(e); } }
    const row = (k, title, items) => { const th = items.map((e) => (e.locked ? '' : autoThumb(e))).filter(Boolean).slice(0, 6); return `<a class="windex" href="#/references?w=${enc(k)}"><span class="wbig">${title}<span class="wc">${k === 'none' ? '' : esc(workKind(k)) + ' · '}${items.length}</span></span><span class="wthumbs">${th.map((t) => `<img loading="lazy" src="${esc(t)}" alt="">`).join('')}${items.length > th.length || th.length === 6 ? '<span class="more">→</span>' : ''}</span></a>`; };
    body = `<div class="wlist">${workOrder(byWork.keys()).map((k) => row(k, esc(workLabel(k)), byWork.get(k))).join('')}</div>`;
  } else body = `<div class="grid">${list.map(refCard).join('')}</div>`;
  return page('references', `${topbar('REFERENCES', 'references', T('찾기 — 제목, 저자, 메모', 'Search'), '#/write?kind=reference')}
    <div class="gbar">${bar}</div>
    ${list.length ? body : `<p class="empty">${sqv ? L('찾는 자료가 없어요.', 'Nothing found.') : ((f === 'none' || w === 'none') ? L('떠 있는 것이 없어요. 모두 작업에 닿아 있어요.', 'Nothing floating.') : L('아직 자료가 없어요.', 'No references yet.'))}</p>`}`);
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


/* 글의 변화: 고쳐 저장한 판들을 점으로 잇고, 누르면 그 전 판과 달라진 곳을 보여 줌 */
let REVS = [];
function diffHtml(a, b) {
  const A = String(a || '').split(/(\s+)/), B = String(b || '').split(/(\s+)/);
  const n = A.length, m = B.length;
  if (n * m > 4e6) return `<ins>${esc(b)}</ins>`;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  let i = 0, j = 0, out = '';
  while (i < n && j < m) {
    if (A[i] === B[j]) { out += esc(A[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out += `<del>${esc(A[i])}</del>`; i++; }
    else { out += `<ins>${esc(B[j])}</ins>`; j++; }
  }
  while (i < n) out += `<del>${esc(A[i++])}</del>`;
  while (j < m) out += `<ins>${esc(B[j++])}</ins>`;
  return out.replace(/<\/del><del>/g, '').replace(/<\/ins><ins>/g, '');
}
function revBody(i) {
  const v = REVS[i], p = REVS[i - 1];
  const pick = (r) => (lang === 'en' && r.body_en ? r.body_en : r.body || r.body_en || '');
  return i === 0 ? esc(pick(v)) : diffHtml(pick(p), pick(v));
}
window.showRev = (i) => {
  document.querySelectorAll('.revs .rv').forEach((b, k) => b.classList.toggle('on', k === i));
  const box = document.querySelector('.revs .rvtext'); if (box) box.innerHTML = revBody(i);
};
async function revSection(e) {
  if (!isAdmin() || e.kind === 'reference' || e.kind === 'term') return '';
  let list = [];
  try { list = await api('/entries/' + enc(e.id) + '/revisions'); } catch { list = []; }
  if (!list.length) return '';
  REVS = [...list, { title: e.title, title_en: e.title_en, body: e.body, body_en: e.body_en, saved: e.updated || '', now: true }];
  const day = (t) => (t ? String(t).slice(0, 10).replace(/-/g, '.') : '');
  const last = REVS.length - 1;
  const dots = REVS.map((r, i) => `<button type="button" class="rv${i === last ? ' on' : ''}" style="left:${REVS.length === 1 ? 50 : 4 + (92 * i) / last}%" onclick="showRev(${i})"><span class="dt"></span><span class="lb">${r.now ? L('지금', 'Now') : String(i + 1).padStart(2, '0')}<br>${esc(day(r.saved))}</span></button>`).join('');
  return `<section class="sec revs"><div class="sec-h"><span>${L('글의 변화', 'Versions')} <span class="vis">${L('나만 보기', 'Only me')}</span></span><span class="rvkey"><ins>${L('더한 글', 'added')}</ins> <del>${L('뺀 글', 'removed')}</del></span></div>
    <div class="rvline"><span class="ln"></span>${dots}</div><div class="text rvtext">${revBody(last)}</div></section>`;
}

async function entryPage(id) {
  await allLinks(); await works();
  let e = (await all()).find((x) => x.id === id);
  if (!e) { try { e = norm(await api('/entries/' + enc(id))); } catch { e = null; } }
  if (!e) return page('', `<p class="empty" style="padding-top:40px">${L('기록을 찾지 못했어요.', 'Record not found.')}</p>`);
  await works();
  const sec = { question: 'questions', research: 'projects', practice: 'activities', term: 'glossary', reference: 'references' }[e.kind] || '';
  let backHref = '#/' + sec; let backLabel = { questions: 'Questions', projects: 'Artistic Research', activities: 'Public Practice', glossary: 'Choreographic Vocabulary', references: 'References' }[sec] || '';
  const pj = e.kind === 'research' && e.project ? projOf(e.project) : null;
  if (pj) { backHref = '#/pj/' + enc(pj.id); backLabel = titleOf(pj); }
  else if (e.kind === 'research') { backHref = '#/projects?s=fragments'; backLabel = 'Floating'; }
  else if (e.kind === 'practice' && e.work) { backHref = '#/p/' + enc(e.work); backLabel = workName(e.work); }
  else if (e.kind === 'practice' && e.sub) { const a = ACTS.find((x) => x[2].includes(e.sub)); if (a) { backHref = '#/activities?s=' + a[0]; backLabel = a[1]; } }
  else if (e.kind === 'question' && e.sub) { backHref = '#/questions?s=' + e.sub; backLabel = threadName(e.sub); }
  const edit = (isAdmin() ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span><button type="button" class="mvbtn" onclick="moveOpen(['${enc(e.id)}'])">→ ${L('옮기기', 'Move')}</button><a href="#/edit/${enc(e.id)}">${L('고치기', 'Edit')}</a>` : '');
  const head = `<section class="crumb"><div class="l"><a href="${backHref}">← ${backLabel}</a><span>/</span><span class="lab" style="font-size:13px">${esc(typeEn(e.type))}</span></div><div class="r">${edit}</div></section>
    <section class="dtitle${e.kind === 'question' ? ' dq' : ''}"><h1>${titleOf(e)}</h1><span>${e.kind === 'question' ? '' : esc(typeEn(e.type))}${e.date ? (e.kind === 'question' ? '' : ' · ') + esc(e.date) : ''}${e.kind === 'question' ? qWorks(e) : ''}</span></section>`;
  if (e.locked) {
    return page(sec, head + `<p class="locked-note">${L(`이 기록은 ‘${esc(e.visibility)}’로 공개되어 있어요. 내용을 보려면 열람을 신청해 주세요.`, `This record is “${esc(VIS_EN[e.visibility] || e.visibility)}”. Please request access to see it.`)} <a href="#/access" style="text-decoration:underline">${L('열람 신청', 'Request access')} →</a></p>`);
  }
  // 미디어
  const files = [...(e.fileList || [])]; if (e.href && !files.includes(e.href)) files.unshift(e.href); if (e.thumb && !files.length) files.push(e.thumb);
  const y = files.map(ytId).find(Boolean);
  const pics = files.map(thumbOf).filter(Boolean).filter((u) => !/img\.youtube\.com/.test(u));
  const audio = files.find((u) => isAudio(u));
  const vfile = files.find((u) => /\.(mp4|mov|webm)(\?|$)/i.test(u));
  let mainMedia = '';
  if (y) mainMedia = `<div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/${y}" title="video" allowfullscreen></iframe></div>`;
  else if (vfile) mainMedia = `<div class="frame"><video src="${esc(vfile)}" controls playsinline></video></div>`;
  if (audio) mainMedia += `<audio src="${esc(fileUrl(audio))}" controls></audio>`;
  const grid = pics.length ? `<div class="pics${pics.length === 1 ? ' one' : ''}">${pics.map((p, i) => `<figure class="frame"><img loading="${i ? 'lazy' : 'eager'}" src="${esc(p)}" alt="${T('이미지', 'Image')} ${i + 1}">${pics.length > 1 ? `<figcaption>${i + 1} / ${pics.length}</figcaption>` : ''}</figure>`).join('')}</div>` : '';
  // 스코어 · 태스크: 지시문은 번호 붙은 상자로
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const sLines = lang === 'en' && e.score_en ? lines(e.score_en) : lines(e.score || e.score_en);
  const scoreBox = sLines.length ? `<section class="scorebox follow"><div class="sec-h"><span>${L('지시문', 'Instructions')}</span></div><ol class="num">${sLines.map((t, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><span>${esc(t)}</span></li>`).join('')}</ol>${lang === 'en' && e.score && !e.score_en ? '<span class="konly">Korean only</span>' : ''}</section>` : '';
  const media = mainMedia || grid ? `<section class="media sz-${sizeOf(e).d}">${mainMedia}${grid}</section>` : '';
  const drive = files.filter((u) => driveId(u) || (!ytId(u) && !isImg(u) && /^https?:/.test(u)) || (isR2(u) && !isImg(u) && !isAudio(u)));
  // 내용
  await allLinks();
  const wsE = worksOf(e.id); if (e.work && !wsE.some((x) => x.key === 'work~' + e.work)) wsE.unshift({ key: 'work~' + e.work, name: (workBy(e.work) || {}).ko || e.work, href: '#/p/' + enc(e.work) }); if (pj && !wsE.some((x) => x.key === pj.id)) wsE.unshift({ key: pj.id, name: pj.title, href: '#/pj/' + enc(pj.id) });
  const where = wsE.length ? `<span class="wrow">${wsE.map((w) => wpill(w)).join('')}</span>` : '';
  const det = [['Type', esc(typeEn(e.type))], e.author ? ['Author', esc(e.author)] : null, ['Date', esc(e.date || '')], where ? ['Work', where] : null, isAdmin() ? ['Visibility', L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))] : null, e.rights ? ['Rights', esc(e.rights)] : null, ['Language', e.title_en || e.body_en ? 'KO · EN' : 'KO']]
    .filter(Boolean).map(([k, v]) => `<span class="lab">${k}</span><span>${v}</span>`).join('');
  const links = drive.length ? `<span class="lab">Files</span><span>${drive.map((u) => `<a href="${esc(fileUrl(u))}" target="_blank" rel="noopener" style="text-decoration:underline">${isR2(u) ? esc(fileName(u)) : driveId(u) ? 'Google Drive' : esc(new URL(u).hostname)} ↗</a>`).join('<br>')}</span>` : '';
  const ko = esc(e.body || ''); const en = esc(e.body_en || '');
  const text = e.body || e.body_en ? `<div><div class="sec-h" style="margin-bottom:16px"><span>Text</span></div><div class="text">${en ? L(ko || en, en) : `${ko}${lang === 'en' ? '<span class="konly">Korean only</span>' : ''}`}</div></div>` : '<div></div>';
  // 이전·다음
  const sib = (await all()).filter((x) => x.kind === e.kind && (e.work ? x.work === e.work : true) && (e.kind !== 'practice' || x.sub === e.sub)).sort(sortDate);
  const i = sib.findIndex((x) => x.id === e.id);
  const prev = i > 0 ? sib[i - 1] : null; const next = i >= 0 && i < sib.length - 1 ? sib[i + 1] : null;
  const pn = prev || next ? `<section class="pn">${prev ? `<a href="#/e/${enc(prev.id)}">← ${L('이전 기록', 'Previous')}<br><span>${titleOf(prev)}</span></a>` : '<span></span>'}${next ? `<a href="#/e/${enc(next.id)}" style="text-align:right">${L('다음 기록', 'Next')} →<br><span>${titleOf(next)}</span></a>` : ''}</section>` : '';
  const nts = notesOf(e);
  const notesSec = nts.length && e.kind !== 'term' ? `<section class="sec"><div class="sec-h"><span>${L('노트 원본', 'Original note')}</span></div><div class="gnotes">${nts.map((u) => `<a href="${esc(fileUrl(u))}" target="_blank" rel="noopener"><img src="${esc(thumbOf(u) || fileUrl(u))}" alt=""></a>`).join('')}</div></section>` : '';
  if (e.kind === 'question') return page(sec, head + (e.body || e.body_en ? `<section class="qbody"><div class="text">${esc(lang === 'en' && e.body_en ? e.body_en : e.body || '')}</div></section>` : '') + notesSec + media + `${await revSection(e)}<section class="sec"><div class="sec-h"><span>Connections</span></div>${await linksList(e.id)}</section>${pn}`);
  return page(sec, head + media + notesSec + scoreBox + `<section class="dbody"><div><div class="sec-h" style="margin-bottom:16px"><span>Details</span></div><div class="det">${det}${links}</div></div>${text}</section>
    ${await revSection(e)}<section class="sec"><div class="sec-h"><span>Connections</span></div>${await linksList(e.id)}</section>${pn}`);
}

// ---------- 글쓰기 ----------
let FORM = null; // 쓰는 중인 값
function chips(name, opts, cur, onchange) {
  return `<div class="chips">${opts.map(([k, ko, en]) => `<label><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''} onchange="${onchange}('${k}')">${ko} ${en === ko ? '' : esc(en)}</label>`).join('')}</div>`;
}
function typeListFor(f) { return f.kind === 'practice' ? (f.sub === 'performance' ? TYPES.performance : TYPES.practice) : f.kind === 'project' ? [] : TYPES[f.kind] || []; }
async function writePage(id, q) {
  if (!isAdmin()) return page('access', `<p class="empty" style="padding-top:40px">${L('로그인이 필요해요.', 'Please log in.')} <a href="#/access" style="text-decoration:underline">${L('로그인', 'Log in')} →</a></p>`);
  const ws = await works();
  if (!FORM || FORM._for !== (id || 'new:' + q.toString())) {
    let e = {};
    if (id) { try { e = norm(await api('/entries/' + enc(id))); } catch { e = {}; } }
    else {
      e = { kind: q.get('kind') || 'research', sub: q.get('sub') || '', work: q.get('work') || '', project: q.get('project') || '', type: q.get('type') || '', date: today(), visibility: '나만 보기' };
      if (!e.sub) e.sub = { practice: 'performance', project: 'ongoing', term: 'mine', reference: 'curiosity' }[e.kind] || '';
      if (e.kind === 'term') e.author = ME;
      // 이 말 이어 쓰기: 말·영어·저자·연결을 미리 채움
      if (q.get('cont')) { try { const c = norm(await api('/entries/' + enc(q.get('cont')))); Object.assign(e, { title: c.title, title_en: c.title_en, author: c.author || ME, _cont: c.id }); } catch {} }
    }
    let links = [];
    const linkFrom = id || (e._cont || '');
    if (linkFrom) { try { links = (await api('/entries/' + enc(linkFrom) + '/links')).map((x) => (x.url ? { url: x.url, label: x.label } : x.workLink ? { id: 'work~' + x.workLink, label: (workBy(x.workLink) || {}).ko || x.workLink } : { id: x.id, label: x.title || x.title_en || x.id })); } catch {} }
    FORM = { ...e, files: (e.fileList || []).join('\n'), links, _for: id || 'new:' + q.toString(), _ctx: !id && !!q.get('kind'), _id: id || null };
    if (!typeListFor(FORM).some(([k]) => k === FORM.type)) FORM.type = (typeListFor(FORM)[0] || [''])[0];
  }
  const f = FORM;
  const menuOpts = [['question', 'Questions', 'Questions'], ['research', 'Artistic Research', 'Artistic Research'], ['project', 'New project', 'New project'], ['practice', 'Public Practice', 'Public Practice'], ['term', 'Choreographic Vocabulary', 'Choreographic Vocabulary'], ['reference', 'References', 'References']];
  const kindName = (menuOpts.find((m) => m[0] === f.kind) || [, f.kind, f.kind]);
  const projects = (ALL || []).filter((x) => x.kind === 'project').sort(sortDate);
  const subOpts = { project: [['ongoing', 'Ongoing', 'Ongoing'], ['past', 'Past', 'Past']], practice: ACT_SUBS.map(([k, en]) => [k, en, en]) }[f.kind];
  const subName = subOpts ? (subOpts.find((x) => x[0] === f.sub) || [, '', ''])[2] : '';
  const ctxLine = [esc(kindName[2])];
  if (f.kind === 'research') ctxLine.push(f.project && projOf(f.project) ? titleOf(projOf(f.project)) : 'Floating');
  else if (subName) ctxLine.push(esc(subName));
  if (f.kind === 'practice' && f.work) ctxLine.push(workName(f.work));
  const projField = f.kind === 'research' ? `<div class="f"><label class="lab" for="proj">Project</label><select id="proj" class="in" onchange="F.set('project',this.value)"><option value="">Floating — ${T('어디에도 속하지 않음', 'not in a project')}</option>${projects.map((x) => `<option value="${esc(x.id)}" ${x.id === f.project ? 'selected' : ''}>${esc(x.title || x.title_en || '')}${x.sub === 'past' ? ' (Past)' : ''}</option>`).join('')}</select></div>` : '';
  const subField = subOpts ? `<div class="f"><span class="lab">${f.kind === 'question' ? 'Thread' : f.kind === 'term' ? 'Who' : f.kind === 'reference' ? 'Why' : f.kind === 'project' ? 'Status' : 'Where'}</span>${chips('sub', subOpts, f.sub, 'F.sub')}</div>` : '';
  const workField = f.kind === 'practice' && f.sub === 'performance' ? `<div class="f"><label class="lab" for="work">${L('작품', 'Work')}</label><select id="work" class="in" onchange="F.set('work',this.value)"><option value="">${T('작품 고르기', 'Choose a work')}</option>${ws.map((w) => `<option value="${esc(w.slug)}" ${w.slug === f.work ? 'selected' : ''}>${esc(w.ko)} · ${esc(w.en || '')}</option>`).join('')}</select></div>` : '';
  const where = f._ctx
    ? `<div class="ctx"><span>${ctxLine.join(' <span class="g">›</span> ')}</span><button type="button" onclick="F.open()">${L('바꾸기', 'Change')}</button></div>`
    : `<div class="f"><span class="lab">Menu</span>${chips('kind', menuOpts, f.kind, 'F.kind')}</div>${subField}${projField}${workField}`;
  const types = typeListFor(f);

  const isScore = ['score', 'task'].includes(f.type);
  const scoreField = isScore ? `<div class="f"><span class="lab">${L('지시문', 'Instructions')}</span><div class="two"><textarea class="in" rows="5" aria-label="지시문" placeholder="${T('한 줄에 하나씩', 'One per line')}" oninput="F.set('score',this.value)">${esc(f.score || '')}</textarea><textarea class="in" rows="5" aria-label="Instructions in English" placeholder="English (optional)" oninput="F.set('score_en',this.value)">${esc(f.score_en || '')}</textarea></div><span class="hint">${L('한 줄에 하나씩 쓰면 번호가 붙어 상자에 들어가요. 비워 두어도 돼요', 'One per line; shown numbered in a box. Optional')}</span></div>` : '';
  const fileLines = String(f.files || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const fthumb = (u, i) => { const t = thumbOf(u); const label = isR2(u) ? fileName(u) : ytId(u) ? 'YouTube' : driveId(u) ? 'Google Drive' : u.replace(/^https?:\/\//, '').slice(0, 30); return `<div class="ft">${t ? `<img src="${esc(t)}" alt="">` : `<span class="ficon">${isAudio(u) ? '♪' : ytId(u) || /vimeo/.test(u) ? '▶' : '▤'}</span>`}<span class="fname">${esc(label)}</span><span class="fbtn">${i ? `<button type="button" aria-label="${T('앞으로', 'Move up')}" onclick="F.fmove(${i},-1)">←</button>` : ''}<button type="button" aria-label="${T('빼기', 'Remove')}" onclick="F.fdel(${i})">×</button></span></div>`; };
  const filesField = `<div class="f"><span class="lab">Files</span>
      <label class="drop" id="drop" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');F.upload(event.dataTransfer.files)"><input type="file" multiple accept="image/*,audio/*,application/pdf" onchange="F.upload(this.files)" hidden>${L('사진·드로잉·녹음·PDF를 여기에 끌어다 놓거나 눌러서 고르기 (여러 개 한 번에)', 'Drop photos, drawings, audio or PDFs here, or click to choose (several at once)')}</label>
      <span id="upmsg" class="hint"></span>
      ${fileLines.length ? `<div class="fthumbs">${fileLines.map(fthumb).join('')}</div>` : ''}
      <details class="flinks"${fileLines.some((u) => !isR2(u)) ? '' : ''}><summary>${L('링크로 넣기 (유튜브·비메오·구글 드라이브)', 'Add by link (YouTube, Vimeo, Google Drive)')}</summary><textarea id="files" class="in" rows="3" placeholder="https://youtu.be/…&#10;https://drive.google.com/…" oninput="F.set('files',this.value)" onchange="F.rerender()">${esc(f.files || '')}</textarea><span class="hint">${L('한 줄에 하나씩. 영상은 용량이 커서 유튜브나 비메오 링크로 넣어 주세요', 'One per line. Please add videos as YouTube or Vimeo links')}</span></details></div>`;
  const authorField = ['term', 'reference'].includes(f.kind) ? `<div class="f"><label class="lab" for="author">${L('이름', 'Author')}</label><input id="author" class="in" style="max-width:360px" value="${esc(f.author || '')}" oninput="F.set('author',this.value)" placeholder="${f.kind === 'term' ? T('남의 말이면 저자 이름 · 여러 명은 쉼표', 'Author · comma for several') : T('저자·만든 사람', 'Author')}"></div>` : '';
  const notes = (() => { try { return JSON.parse(f.origin_files || '[]'); } catch { return []; } })();
  const originField = `<div class="f"><label class="lab" for="origin">${L('처음 쓴 날', 'First written')}</label><input id="origin" class="in" style="max-width:220px" value="${esc(f.origin || '')}" oninput="F.set('origin',this.value)" placeholder="${T('예: 2023.05', 'e.g. 2023.05')}"><span class="hint">${L('연도만 · 연도와 달 · 날짜까지 모두 괜찮아요. 비워 두면 오늘', 'Year, year.month or full date. Empty = today')}</span></div>
      <div class="f"><span class="lab">${L('노트 원본', 'Original note')}</span><label class="drop" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');F.upload(event.dataTransfer.files,'notes')"><input type="file" multiple accept="image/*,application/pdf" onchange="F.upload(this.files,'notes')" hidden>${L('노트 사진을 끌어다 놓거나 눌러서 고르기', 'Drop or choose photos of the note')}</label><span id="upmsg2" class="hint"></span>${notes.length ? `<div class="fthumbs">${notes.map((u, i) => `<div class="ft"><img src="${esc(thumbOf(u) || fileUrl(u))}" alt=""><span class="fbtn"><button type="button" aria-label="${T('빼기', 'Remove')}" onclick="F.ndel(${i})">×</button></span></div>`).join('')}</div>` : ''}</div>`;
  const noteField = originField.slice(originField.indexOf('<div class="f"><span class="lab">' + L('노트 원본', 'Original note')));
  const typeField = types.length > 1 ? `<div class="f"><span class="lab">Type</span>${chips('type', types, f.type, 'F.type')}</div>` : '';
  const conn = `<div class="conn-chips">${f.links.map((l, i) => `<span class="c">${esc(l.label || l.url || l.id)}<button type="button" aria-label="${T('연결 빼기', 'Remove')}" onclick="F.unlink(${i})">×</button></span>`).join('')}</div>
    <input id="connq" class="in" placeholder="${T('질문, 어휘, 기록, 작품 이름이나 홈페이지 주소로 찾기', 'Search records, works, or paste a link')}" oninput="F.search(this.value)" autocomplete="off"><div id="sugg"></div>`;
  const vis = `<div class="vis4">${VIS.map(([k, en, h]) => `<label><span><input type="radio" name="vis" value="${k}" ${f.visibility === k ? 'checked' : ''} onchange="F.set('visibility','${k}')">${L(k, en)}</span><small>${h}</small></label>`).join('')}</div>`;
  return page('', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${id ? L('기록 고치기', 'Edit record') : L('새 기록 쓰기', 'New record')}</h1><a href="${id ? '#/e/' + enc(id) : 'javascript:history.back()'}" style="color:#8A8A8A">${L('취소', 'Cancel')}</a></section>
    ${!id && f.kind === 'question' ? qSwitch(false) : ''}
    <form class="write" onsubmit="F.save(event)">
      ${where}
      ${typeField}
      <div class="f"><span class="lab">${f.kind === 'question' ? L('질문', 'Question') : 'Title'}</span><div class="two"><input class="in" aria-label="제목" value="${esc(f.title || '')}" oninput="F.set('title',this.value)" placeholder="${f.kind === 'question' ? T('질문 한 줄', 'One question') : '제목'}" required><input class="in" aria-label="Title in English" value="${esc(f.title_en || '')}" oninput="F.set('title_en',this.value)" placeholder="English (optional)"></div></div>
      ${authorField}
      ${f.kind === 'term' ? originField : `<div class="f"><label class="lab" for="date">Date</label><input id="date" class="in" style="max-width:220px" value="${esc(f.date || '')}" oninput="F.set('date',this.value)" placeholder="2026.11.29"></div>`}
      ${f.kind === 'question' ? noteField : ''}
      ${f.kind === 'term' ? '' : filesField}
      ${['term', 'question'].includes(f.kind) ? '' : `<div class="f"><span class="lab">Size</span><div class="szrows"><div><span class="szl">${L('기록 페이지', 'Record page')}</span>${chips('szd', SIZES, sizeOf(f).d, 'F.szd')}</div><div><span class="szl">${L('첫 화면', 'Home')}</span>${chips('szh', SIZES, sizeOf(f).h, 'F.szh')}<label class="pin"><input type="checkbox" ${sizeOf(f).pin ? 'checked' : ''} onchange="F.pin(this.checked)">${L('첫 화면에 올리기', 'Show on home')}</label></div></div></div>`}
      ${scoreField}
      <div class="f bigf"><span class="lab">${f.kind === 'question' ? L('덧붙인 글 (선택)', 'Note (optional)') : 'Text'} <button type="button" class="bigbtn" onclick="bigWrite(this)">${L('⤢ 크게 쓰기', '⤢ Expand')}</button><button type="button" class="bigbtn" onclick="F.tr(this)">${L('EN 자동 번역', 'Auto-translate EN')}</button></span><div class="two"><textarea class="in" rows="7" aria-label="본문" oninput="F.set('body',this.value)">${esc(f.body || '')}</textarea><textarea class="in" rows="7" aria-label="Text in English" placeholder="English (optional)" oninput="F.set('body_en',this.value)">${esc(f.body_en || '')}</textarea></div><span class="hint">${L('짧은 글은 두 언어를 함께 적어요. 긴 글의 영어판은 기록을 따로 만들어 연결해요', 'Write short texts in both languages. For long texts, add the English version as a separate record and connect it')}</span></div>
      ${['term', 'question'].includes(f.kind) ? `<div class="f"><span class="lab">${L('연결된 작업', 'Works')}</span>${conn}<span class="hint">${L('작품이나 프로젝트 이름으로 찾기', 'Search works or projects')}</span></div>` : ''}
      <div class="f"><span class="lab">Visibility</span>${vis}</div>
      ${['term', 'question'].includes(f.kind) ? '' : `<details class="more"${f.links.length || f.rights ? ' open' : ''}><summary>${L('더 보기 · 연결, 저작권', 'More · connections, rights')}</summary>
      <div class="f"><span class="lab">Connections</span>${conn}<span class="hint">${L('한쪽에서 연결하면 양쪽에 함께 나타나요', 'Connect once; it shows on both sides')}</span></div>
      <div class="f"><label class="lab" for="rights">Rights</label><input id="rights" class="in" value="${esc(f.rights || '')}" oninput="F.set('rights',this.value)" placeholder="${T('예: 사진 이름 · © 황수현', 'e.g. Photo: name · © Hwang Soo Hyun')}"></div>
      </details>`}
      <div class="actions"><button class="btn" type="submit">${L('저장', 'Save')}</button><span id="msg" class="msg"></span>${id ? `<button class="btn danger" type="button" onclick="F.del()">${L('기록 지우기', 'Delete record')}</button>` : ''}</div>
    </form>`);
}
const F = {
  set(k, v) { FORM[k] = v; },
  rerender() { const y = window.scrollY; route().then(() => window.scrollTo(0, y)); },
  open() { FORM._ctx = false; F.rerender(); },
  kind(k) { FORM.kind = k; FORM.sub = { practice: 'performance', project: 'ongoing', term: 'mine', reference: 'curiosity' }[k] || ''; if (k !== 'practice') FORM.work = ''; if (k !== 'research') FORM.project = ''; FORM.type = (typeListFor(FORM)[0] || [''])[0]; F.rerender(); },
  sub(s) { FORM.sub = s; FORM.type = (typeListFor(FORM)[0] || [''])[0]; F.rerender(); },
  type(t) { FORM.type = t; F.rerender(); },
  unlink(i) { FORM.links.splice(i, 1); F.rerender(); },
  fdel(i) { const a = String(FORM.files || '').split('\n').map((s) => s.trim()).filter(Boolean); a.splice(i, 1); FORM.files = a.join('\n'); F.rerender(); },
  fmove(i, d) { const a = String(FORM.files || '').split('\n').map((s) => s.trim()).filter(Boolean); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; FORM.files = a.join('\n'); F.rerender(); },
  async shrink(file) {
    // 사진은 긴 쪽 2400px로 줄여서 올림 (원본은 드라이브에 그대로)
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      if (s === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
      return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch { return file; }
  },
  async upload(list, target) {
    const files = [...(list || [])]; if (!files.length) return;
    const msg = document.getElementById(target === 'notes' ? 'upmsg2' : 'upmsg'); let done = 0; const added = [];
    for (const raw of files) {
      if (/^video\//.test(raw.type)) { msg.textContent = T('영상은 유튜브나 비메오 링크로 넣어 주세요.', 'Please add videos as YouTube or Vimeo links.'); continue; }
      msg.textContent = T(`올리는 중… ${done + 1} / ${files.length}`, `Uploading… ${done + 1} / ${files.length}`);
      try {
        const file = await F.shrink(raw);
        const r = await fetch(API + '/upload?name=' + encodeURIComponent(file.name), { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
        added.push(j.ref); done++;
      } catch (err) { msg.textContent = T('올리지 못했어요: ', 'Upload failed: ') + (err.message || err); return finish(); }
    }
    finish();
    function finish() { if (added.length && target === 'notes') { let a = []; try { a = JSON.parse(FORM.origin_files || '[]'); } catch {} FORM.origin_files = JSON.stringify([...a, ...added]); F.rerender(); return; } if (added.length) { const a = String(FORM.files || '').split('\n').map((s) => s.trim()).filter(Boolean); FORM.files = [...a, ...added].join('\n'); F.rerender(); } }
  },
  ndel(i) { let a = []; try { a = JSON.parse(FORM.origin_files || '[]'); } catch {} a.splice(i, 1); FORM.origin_files = JSON.stringify(a); F.rerender(); },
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
      ...A.filter((e) => e.id !== FORM._id && ((e.title || '') + ' ' + (e.title_en || '')).toLowerCase().includes(s)).map((e) => ({ id: e.id, label: e.title || e.title_en, where: e.kind === 'question' ? 'Question' : e.kind === 'term' ? 'Glossary' : e.kind === 'project' ? 'Project' : typeEn(e.type) })),
    ].slice(0, 12);
    box.innerHTML = hits.length ? `<div class="sugg">${hits.map((h) => `<button type="button" onclick='F.link(${JSON.stringify({ id: h.id, label: h.label })})'><span class="lab">${esc(h.where)}</span><span>${esc(h.label)}</span></button>`).join('')}</div>` : '';
  },
  // 비어 있는 영어 칸만 자동 번역으로 채움 (채운 뒤 직접 고칠 수 있음)
  _sz(part, v) { const z = sizeOf(FORM); z[part] = v; FORM.size = z.d === 'm' && z.h === 'm' && !z.pin ? '' : `${z.d}|${z.h}|${z.pin ? 1 : 0}`; },
  szd(k) { F._sz('d', k); },
  szh(k) { F._sz('h', k); },
  pin(on) { F._sz('pin', on); },
  async fillEn(quiet) {
    const f = FORM; const pairs = [['title', 'title_en'], ['body', 'body_en'], ['score', 'score_en']].filter(([k, e]) => /[가-힣]/.test(f[k] || '') && !(f[e] || '').trim());
    if (!pairs.length) return 0;
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch(API + '/translate', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ texts: pairs.map(([k]) => f[k]) }) });
      clearTimeout(tm); if (!r.ok) return 0;
      const { texts } = await r.json();
      pairs.forEach(([, e], i) => { if (texts[i]) f[e] = texts[i]; });
      return pairs.length;
    } catch { return 0; }
  },
  async tr(btn) {
    btn.disabled = true; btn.textContent = T('번역하는 중…', 'Translating…');
    const n = await F.fillEn(false);
    F.rerender();
    if (!n) setTimeout(() => { const m = document.getElementById('msg'); if (m) m.textContent = T('채울 영어 칸이 없거나 번역이 아직 연결되지 않았어요.', 'Nothing to translate, or translation is not set up yet.'); }, 50);
  },
  async save(ev) {
    ev.preventDefault();
    const msg = document.getElementById('msg'); msg.className = 'msg'; msg.textContent = T('저장하는 중…', 'Saving…');
    const f = FORM;
    const files = String(f.files || '').split('\n').map((s) => s.trim()).filter(Boolean);
    await F.fillEn(true);
    const body = { kind: f.kind, sub: f.kind === 'research' ? null : f.sub || null, work: f.kind === 'practice' && f.sub === 'performance' ? f.work || null : null, project: f.kind === 'research' ? f.project || null : null, type: f.kind === 'project' ? 'project' : f.type || null, title: f.title || '', title_en: f.title_en || null, body: f.body || '', body_en: f.body_en || null, date: f.kind === 'term' ? f.origin || today() : f.date || today(), files: JSON.stringify(files), href: f.kind === 'reference' && f.href && !files.length ? f.href : files[0] || null, thumb: f.kind === 'reference' ? f.thumb || null : null, author: ['term', 'reference'].includes(f.kind) ? (f.author || '').trim() || null : f.author || null, origin: f.kind === 'term' ? f.origin || today() : f.origin || null, origin_files: f.origin_files || null, rights: f.rights || null, score: ['score', 'task'].includes(f.type) ? f.score || null : null, score_en: ['score', 'task'].includes(f.type) ? f.score_en || null : null, follow: null, size: f.size || null, visibility: f.visibility || '나만 보기' };
    if (body.kind === 'practice' && body.sub === 'performance' && !body.work) { msg.textContent = T('공연이면 작품을 골라 주세요.', 'Please choose the work.'); return; }
    try {
      let id = f._id;
      if (id) await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify(body) });
      else id = (await api('/entries', { method: 'POST', body: JSON.stringify(body) })).id;
      await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items: f.links.map((l) => (l.url ? { url: l.url, label: l.label } : { id: l.id })) }) });
      refresh(); FORM = null; if (f.kind === 'term') { GOPEN = id; location.hash = '#/glossary'; } else location.hash = (f.kind === 'project' ? '#/pj/' : '#/e/') + enc(id);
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
  try { const { token: t } = await api('/login', { method: 'POST', body: JSON.stringify({ password: document.getElementById('pw').value }) }); setToken(t); await fileToken(); refresh(); route(); }
  catch (err) { msg.textContent = err.message; }
};
window.logout = () => { setToken(null); FT = ''; refresh(); FORM = null; location.hash = '#/'; route(); };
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

/* 글칸: 쓰는 만큼 늘어나기 + 크게 쓰기 */
function grow(t) { if (t.closest('.big')) { t.style.height = ''; return; } t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
function growAll() { document.querySelectorAll('textarea.in').forEach(grow); }
document.addEventListener('input', (e) => { if (e.target.matches && e.target.matches('textarea.in')) grow(e.target); });
new MutationObserver(() => requestAnimationFrame(growAll)).observe(document.getElementById('app') || document.body, { childList: true, subtree: false });
window.bigWrite = function (b) {
  const f = b.closest('.bigf'); const on = !f.classList.contains('big');
  f.classList.toggle('big', on); document.body.classList.toggle('noscroll', on);
  b.innerHTML = on ? L('✕ 닫기', '✕ Close') : L('⤢ 크게 쓰기', '⤢ Expand');
  growAll(); if (on) f.querySelector('textarea').focus();
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const b = document.querySelector('.bigf.big .bigbtn'); if (b) bigWrite(b); } });

// ---------- 한 줄 메모 (홈 화면에 두고 쓰는 쪽) → Projects › Fragments ----------
function notePage() {
  if (!isAdmin()) return `<div class="note"><form onsubmit="login(event)"><input id="pw" class="in" type="password" autocomplete="current-password" placeholder="${T('비밀번호', 'Password')}"><button class="btn">${L('로그인', 'Log in')}</button></form><p id="msg" class="msg"></p></div>`;
  const n = (ALL || []).filter((e) => e.kind === 'research' && !e.project && e.date === today()).length;
  return `<div class="note"><form onsubmit="noteSave(event)"><textarea id="nt" class="in" rows="8" placeholder="${T('떠오른 생각', 'A thought')}"></textarea><button class="btn">${L('저장', 'Save')}</button></form>
    <p class="nmeta"><span id="nmsg"></span><a href="#/projects?s=fragments">Floating${n ? ' · ' + L(`오늘 ${n}`, `${n} today`) : ''} →</a></p></div>`;
}
window.noteSave = async (ev) => {
  ev.preventDefault();
  const t = document.getElementById('nt'); const text = t.value.trim(); if (!text) return;
  const m = document.getElementById('nmsg'); m.textContent = T('저장하는 중…', 'Saving…');
  try {
    await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'research', type: 'memo', title: text.split('\n')[0].slice(0, 40), body: text, date: today(), files: '[]', project: null, visibility: '나만 보기' }) });
    t.value = ''; refresh(); await all(); m.textContent = T('저장됨', 'Saved'); t.focus();
    setTimeout(() => { if (m.textContent === T('저장됨', 'Saved')) m.textContent = ''; }, 2500);
  } catch (err) { m.textContent = err.message; }
};

// ---------- 고르기 · 옮기기 ----------
window.pick = (ev, id) => {
  ev.preventDefault(); ev.stopPropagation();
  id = decodeURIComponent(id);
  SEL.has(id) ? SEL.delete(id) : SEL.add(id);
  const c = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
  if (c) { c.classList.toggle('sel', SEL.has(id)); c.querySelector('.pick').classList.toggle('on', SEL.has(id)); }
  selBar();
};
function selBar() {
  let bar = document.getElementById('selbar');
  if (!SEL.size) { if (bar) bar.remove(); document.body.classList.remove('picking'); return; }
  document.body.classList.add('picking');
  if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; document.body.appendChild(bar); }
  bar.innerHTML = `<span>${L(`${SEL.size}개`, `${SEL.size} selected`)}</span><button type="button" class="btn" onclick="moveOpen()">→ ${L('옮기기', 'Move')}</button><button type="button" class="x" aria-label="${T('고르기 취소', 'Clear')}" onclick="selClear()">×</button>`;
}
window.selClear = () => { SEL.clear(); document.querySelectorAll('.card.sel').forEach((c) => { c.classList.remove('sel'); c.querySelector('.pick')?.classList.remove('on'); }); selBar(); };

// 옮길 곳: 왼쪽 메뉴 → 오른쪽 세부
function moveTargets(menu) {
  const A = ALL || [];
  if (menu === 'questions') return THREADS.map(([k, , en]) => [en, { kind: 'question', type: 'question', sub: k }]);
  if (menu === 'projects') return [['Floating', { kind: 'research', project: null }], ...A.filter((x) => x.kind === 'project').sort(sortDate).map((x) => [(x.title || x.title_en || '') + (x.sub === 'past' ? ' · Past' : ''), { kind: 'research', project: x.id }])];
  if (menu === 'activities') return [...ACT_SUBS.filter(([k]) => k !== 'performance').map(([k, en]) => [en, { kind: 'practice', sub: k }]), ...(WORKS || []).map((w) => [`Performances › ${w.ko}`, { kind: 'practice', sub: 'performance', work: w.slug }])];
  if (menu === 'glossary') return WHO.map(([k, en]) => [en, { kind: 'term', type: 'term', sub: k }]);
  if (menu === 'references') return WHY.map(([k, en]) => [en, { kind: 'reference', sub: k }]);
  return [];
}
let MV = { ids: [], menu: 'projects' };
window.moveOpen = (ids) => {
  MV.ids = ids ? ids.map(decodeURIComponent) : [...SEL];
  let pop = document.getElementById('mvpop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'mvpop'; document.body.appendChild(pop); }
  moveDraw();
};
function moveDraw() {
  const pop = document.getElementById('mvpop'); if (!pop) return;
  const left = MENU.map(([k, en]) => `<button type="button" class="${k === MV.menu ? 'on' : ''}" onclick="moveMenu('${k}')">${en}</button>`).join('');
  const right = moveTargets(MV.menu).map(([label], i) => `<button type="button" onclick="moveTo(${i})">${esc(label)}</button>`).join('');
  pop.innerHTML = `<div class="mvbox"><div class="mvh"><span>→ ${L(`${MV.ids.length}개 옮기기`, `Move ${MV.ids.length}`)}</span><button type="button" class="x" aria-label="${T('닫기', 'Close')}" onclick="moveClose()">×</button></div><div class="mvcols"><div class="mvl">${left}</div><div class="mvr">${right}</div></div></div>`;
  pop.onclick = (ev) => { if (ev.target === pop) moveClose(); };
}
window.moveMenu = (k) => { MV.menu = k; moveDraw(); };
window.moveClose = () => { document.getElementById('mvpop')?.remove(); };
window.moveTo = async (i) => {
  const [label, tgt] = moveTargets(MV.menu)[i];
  const A = ALL || [];
  const undo = [];
  moveClose();
  for (const id of MV.ids) {
    const e = A.find((x) => x.id === id); if (!e) continue;
    undo.push({ id, kind: e.kind, sub: e.sub || null, work: e.work || null, project: e.project || null, type: e.type || null });
    const nb = { kind: tgt.kind, sub: tgt.sub || null, work: tgt.work || null, project: tgt.project || null, type: tgt.type || e.type || null };
    if (!tgt.type) {
      const list = tgt.kind === 'practice' ? (tgt.sub === 'performance' ? TYPES.performance : TYPES.practice) : TYPES[tgt.kind] || [];
      if (!list.some(([k]) => k === nb.type)) nb.type = tgt.kind === 'reference' ? 'link' : (list[0] || [null])[0];
    }
    await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify(nb) });
  }
  SEL.clear(); refresh();
  const y = window.scrollY; await route(); window.scrollTo(0, y);
  toast(`${L('옮겼어요', 'Moved')} → ${esc(label)}`, async () => {
    for (const u of undo) { const { id, ...b } = u; await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify(b) }); }
    refresh(); const yy = window.scrollY; await route(); window.scrollTo(0, yy);
  });
};
function toast(html, onUndo) {
  document.getElementById('toast')?.remove();
  const t = document.createElement('div'); t.id = 'toast';
  t.innerHTML = `<span>${html}</span>${onUndo ? `<button type="button">${L('되돌리기', 'Undo')}</button>` : ''}`;
  document.body.appendChild(t);
  if (onUndo) t.querySelector('button').onclick = async () => { t.remove(); await onUndo(); };
  setTimeout(() => t.remove(), 8000);
}


// ---------- 질문 여러 개 붙여넣기 ----------
const qSwitch = (paste) => `<nav class="qswitch"><a class="${paste ? '' : 'on'}" href="#/write?kind=question">${L('한 개 쓰기', 'One')}</a><a class="${paste ? 'on' : ''}" href="#/qpaste">${L('여러 개 붙여넣기', 'Paste many')}</a></nav>`;
let QP = { text: '', ws: [], vis: '나만 보기', _w: null };
// 한 줄 = 질문 하나. 줄 끝의 날짜(2026.4.10)는 그 줄과 아래 줄들에 이어짐. 앞의 'Q.' '-' '1.'은 떼어냄
function parseQs(text) {
  const out = []; let cur = '';
  for (let line of String(text || '').split('\n')) {
    line = line.trim(); if (!line) continue;
    line = line.replace(/^(Q[.:)]|Q\s|[-•·*]|\d+[.)])\s*/, '');
    const m = line.match(/[\s\-–—]*(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})\.?\s*$/);
    if (m) { cur = `${m[1]}.${pad(+m[2])}.${pad(+m[3])}`; line = line.slice(0, m.index).trim(); }
    if (line) out.push({ t: line, d: cur || today() });
  }
  return out;
}
function allWorkKeys() {
  const ks = [];
  for (const p of (ALL || []).filter((e) => e.kind === 'project')) ks.push(p.id);
  for (const w of WORKS || []) ks.push('work~' + w.slug);
  for (const a of (ALL || []).filter((e) => e.kind === 'practice' && e.sub !== 'performance')) ks.push(a.id);
  return workOrder(ks);
}
function qpPreview() {
  const items = parseQs(QP.text);
  const m = new Map(); for (const x of items) { if (!m.has(x.d)) m.set(x.d, []); m.get(x.d).push(x); }
  const bs = [...m.entries()];
  const html = items.length ? `<div class="qpcount">${L(`질문 <b>${items.length}</b>개 · 날짜 묶음 ${bs.length}개`, `<b>${items.length}</b> questions · ${bs.length} dates`)}</div>${bs.map(([d, xs]) => `<div class="qb"><span class="qd">${esc(d)}</span><div class="qq">${xs.map((x, i) => `<span class="${i ? 'sub' : 'head'}">${i ? `<span class="tr">${i === xs.length - 1 ? '└' : '├'}</span>` : ''}<span class="qt">${esc(x.t)}</span></span>`).join('')}</div></div>`).join('')}` : `<p class="empty">${L('왼쪽에 붙여 넣으면 여기에 미리 보여요.', 'Paste on the left to preview.')}</p>`;
  const el = document.getElementById('qpv'); if (el) el.innerHTML = html;
  const b = document.getElementById('qpgo'); if (b) { b.disabled = !items.length; b.textContent = items.length ? T(`질문 ${items.length}개 넣기`, `Add ${items.length} questions`) : T('넣기', 'Add'); }
  return html;
}
async function qpastePage(q) {
  if (!isAdmin()) return page('access', `<p class="empty" style="padding-top:40px">${L('로그인이 필요해요.', 'Please log in.')}</p>`);
  await allLinks(); await works();
  const w = q.get('w'); if (w && QP._w !== w) { QP._w = w; if (!QP.ws.includes(w)) QP.ws.push(w); }
  const keys = allWorkKeys();
  const wp = keys.map((k) => `<button type="button" class="wpick${QP.ws.includes(k) ? ' on' : ''}" onclick="qpWork(this,'${esc(k)}')">${esc(workLabel(k))}</button>`).join('');
  const vis = `<div class="vis4">${VIS.map(([k, en, h]) => `<label><span><input type="radio" name="qpvis" value="${k}" ${QP.vis === k ? 'checked' : ''} onchange="QP.vis='${k}'">${L(k, en)}</span><small>${h}</small></label>`).join('')}</div>`;
  const n = parseQs(QP.text).length;
  return page('questions', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${L('새 질문', 'New questions')}</h1><a href="javascript:history.back()" style="color:#8A8A8A">${L('취소', 'Cancel')}</a></section>
    ${qSwitch(true)}
    <div class="qpaste">
      <div class="qpl"><span class="lab">${L('붙여넣기', 'Paste')}</span><textarea id="qpt" class="in" rows="18" placeholder="${T('Q. 질문 한 줄 - 2026.4.10\nQ. 같은 날 떠오른 질문\nQ. 다음 질문 - 2026.4.18', 'One question per line')}" oninput="QP.text=this.value;qpPreview()">${esc(QP.text)}</textarea>
        <span class="hint">${L('한 줄에 질문 하나 · 줄 끝에 날짜를 쓰면 아래 줄들도 같은 날로 묶여요 · 앞의 Q. 는 알아서 떼요', 'One per line · a date at the end applies to the lines below')}</span></div>
      <div class="qpr"><span class="lab">${L('미리 보기', 'Preview')}</span><div id="qpv" class="qlist"></div></div>
    </div>
    <div class="write" style="margin-top:8px">
      <div class="f"><span class="lab">${L('연결된 작업', 'Works')}</span><div class="wpicks">${wp}</div><span class="hint">${L('고른 작업이 모든 질문에 붙어요 · 안 고르면 "연결 없음"', 'Applies to all questions')}</span></div>
      <div class="f"><span class="lab">Visibility</span>${vis}</div>
      <div class="actions"><button id="qpgo" class="btn" type="button" onclick="qpSave()" ${n ? '' : 'disabled'}>${n ? T(`질문 ${n}개 넣기`, `Add ${n} questions`) : T('넣기', 'Add')}</button><span id="msg" class="msg"></span></div>
    </div>`);
}
window.qpWork = (el, k) => { const i = QP.ws.indexOf(k); if (i >= 0) QP.ws.splice(i, 1); else QP.ws.push(k); el.classList.toggle('on', i < 0); };
window.qpSave = async () => {
  const items = parseQs(QP.text); if (!items.length) return;
  const b = document.getElementById('qpgo'); const msg = document.getElementById('msg'); b.disabled = true;
  try {
    let i = 0;
    for (const x of items) {
      const r = await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'question', type: 'question', sub: '', title: x.t, date: x.d, files: '[]', visibility: QP.vis }) });
      if (QP.ws.length) await api('/entries/' + enc(r.id) + '/links', { method: 'PUT', body: JSON.stringify({ items: QP.ws.map((k) => ({ id: k })) }) });
      msg.textContent = `${++i} / ${items.length}`;
    }
    const back = QP._w; QP = { text: '', ws: [], vis: '나만 보기', _w: null }; refresh();
    location.hash = back ? workHref(back) : '#/questions';
  } catch (e) { msg.textContent = T('저장하지 못했어요: ', 'Could not save: ') + (e.message || e); b.disabled = false; }
};

async function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, qs] = h.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = p.split('/').map(decodeURIComponent);
  await all(); await works();
  let html;
  // 옛 주소는 새 메뉴로
  const alias = { research: 'projects', practice: 'activities', vocabulary: 'glossary' };
  if (alias[parts[0]]) { location.replace('#/' + alias[parts[0]]); return; }
  if (parts[0] === 'e' && projOf(parts[1])) { location.replace('#/pj/' + enc(parts[1])); return; }
  switch (parts[0]) {
    case '': html = await homePage(); break;
    case 'questions': html = await questionsPage(q); break;
    case 'projects': html = await projectsPage(q); break;
    case 'pj': html = await projectPage(parts[1], q); break;
    case 'activities': html = await activitiesPage(q); break;
    case 'p': html = await workPage(parts[1], q); break;
    case 'e': html = await entryPage(parts[1]); break;
    case 'glossary': html = await glossaryPage(q); break;
    case 'references': html = await referencesPage(q); break;
    case 'access': html = await accessPage(); break;
    case 'note': html = notePage(); break;
    case 'qpaste': html = await qpastePage(q); break;
    case 'write': html = await writePage(null, q); break;
    case 'edit': html = await writePage(parts[1], q); break;
    default: html = await homePage();
  }
  document.body.classList.remove('L-ko', 'L-en'); document.body.classList.add('L-' + lang);
  app.innerHTML = html;
  document.title = parts[0] === 'note' ? '메모' : 'Hwang Soo Hyun — un/archive';
  selBar();
  if (parts[0] === 'note') { const t = document.getElementById('nt'); if (t) t.focus(); }
  if (parts[0] === 'qpaste') qpPreview();
}
window.addEventListener('hashchange', () => { if (!/^#\/(write|edit)/.test(location.hash)) FORM = null; SEL.clear(); route().then(() => window.scrollTo(0, 0)); });
if (/[?&]note\b/.test(location.search) && !location.hash) location.replace('#/note');
fileToken().finally(() => route());
