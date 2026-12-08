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
// [칸, 영어, DB sub들, 한국어]
const ACTS = [['performance', 'Performances', ['performance'], '공연'], ['exhibition', 'Exhibitions', ['pr-exhibition'], '전시'], ['workshop', 'Workshops', ['workshop'], '워크숍'], ['residency', 'Development', ['residency', 'lab'], '개발'], ['talk', 'Talks', ['lecture'], '토크'], ['writing', 'Writings', ['text', 'publication'], '글'], ['film', 'Films', ['film'], '영상']];
const ACT_SUBS = [['performance', 'Performances'], ['pr-exhibition', 'Exhibitions'], ['workshop', 'Workshops'], ['residency', 'Residencies'], ['lab', 'Labs'], ['lecture', 'Talks'], ['text', 'Writings'], ['film', 'Films']];
const WHO = [['mine', 'Mine'], ['borrowed', 'Borrowed'], ['shared', 'Shared']];
const WHY = [['inspiration', 'Inspirations'], ['background', 'Backgrounds'], ['curiosity', 'Curiosities']];
const SUBS = [['performance', '공연', 'Performance'], ['pr-exhibition', '전시', 'Exhibition'], ['workshop', '워크숍', 'Workshop'], ['residency', '레지던시', 'Residency'], ['lab', '랩', 'Lab'], ['lecture', '렉처', 'Lecture'], ['publication', '출판', 'Publication'], ['text', '글', 'Text'], ['film', '필름', 'Film']];
const TYPES = {
  // Process (만드는 과정): 글 → 사진 → 영상 → 소리
  research: [['note', '노트', 'Note'], ['draft', '초고', 'Draft'], ['rimage', '이미지', 'Image'], ['rphoto', '리허설 사진', 'Rehearsal photo'], ['rvideo', '리허설 영상', 'Rehearsal video'], ['sound', '사운드', 'Sound'], ['task', '태스크', 'Task']],
  // Presented (발표된 재료): 글 → 사진 → 영상 → 소리 → 그 밖
  performance: [['score', '스코어·스크립트', 'Score & Script'], ['text', '글', 'Text'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['sound', '사운드', 'Sound'], ['critique', '비평', 'Critique'], ['tech', '테크', 'Tech']],
  practice: [['plan', '진행안', 'Plan'], ['score', '스코어·스크립트', 'Score & Script'], ['task', '태스크', 'Task'], ['note', '노트', 'Note'], ['draft', '원고', 'Draft'], ['photo', '사진', 'Photo'], ['video', '영상', 'Video'], ['rec', '녹음', 'Recording']],
  reference: [['book', '책·글', 'Books & Texts'], ['artist', '작가·작품', 'Artists & Works'], ['show', '공연·전시', 'Performances & Exhibitions'], ['concept', '개념', 'Concepts'], ['media', '영상·음악', 'Video & Music'], ['image', '이미지', 'Images'], ['link', '링크', 'Links']],
  term: [['term', '어휘', 'Term']],
  question: [['question', '질문', 'Question']],
};
const ALLTYPES = {};
const reTypes = () => { for (const list of Object.values(TYPES)) for (const [k, ko, en] of list) if (!ALLTYPES[k] || list === TYPES.research || list === TYPES.performance) ALLTYPES[k] = [ko, en]; };
reTypes();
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
  // 옛 칸 이름 → 새 칸 (Process / Presented)
  if (r.kind === 'research') { r.type = { memo: 'note', writing: 'draft', drawing: 'rimage', photo: 'rimage', image: 'rimage', video: 'rvideo', rec: 'sound', journal: 'note' }[r.type] || r.type || 'note'; }
  if (r.kind === 'practice' && r.sub === 'performance' && r.type !== 'piece') r.type = { task: 'score', journal: 'text', rvideo: 'video', rphoto: 'photo', rec: 'sound' }[r.type] || r.type;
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
// 작품 목록 = 홈페이지에서 가져온 data/works.json + 아카이브에서 직접 더한 작품(기록 종류 piece)
let WJSON = null;
const isPiece = (e) => e && e.kind === 'practice' && e.type === 'piece';
const pieceWork = (e) => ({ slug: e.id, ko: e.title || e.title_en || '', en: e.title_en || '', year: String(e.date || '').slice(0, 4), start: String(e.date || '').replace(/\./g, '-'), type: e.sub2 === 'collab' ? 'Collaborative Work' : 'Live Performance', venue: e.keywords || '', images: autoThumb(e) ? [autoThumb(e)] : [], home: e.href || '', _e: e });
async function works() {
  if (!WJSON) WJSON = await fetch('data/works.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []);
  const ps = (ALL || []).filter(isPiece).map(pieceWork);
  WORKS = [...WJSON, ...ps].sort((a, b) => String(b.start || b.year).localeCompare(String(a.start || a.year)));
  return WORKS;
}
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
    projects: '',
    activities: '',
    glossary: '',
    references: '',
  };
  const nav = MENU.map(([k, en]) => `<div class="mg${k === current ? ' on' : ''}"><a href="#/${k}">${en}</a><div class="sub">${sub[k]}</div></div>`).join('');
  const pub = (ALL || []).filter((e) => e.visibility === '공개').length;
  const req = (ALL || []).filter((e) => e.visibility === '열람 신청').length;
  const mine = (ALL || []).filter((e) => e.visibility === '나만 보기' || e.visibility === '협업자').length;
  const vl = (v, n, ko, en) => `<a href="#/vis?v=${encodeURIComponent(v)}">${L(`${ko} ${n}`, `${en} ${n}`)}</a>`;
  const last = (ALL || []).map((e) => (e.updated || '').slice(0, 10)).sort().pop();
  const foot = isAdmin()
    ? `<span class="muted">${L('로그인됨', 'Logged in')} · <a href="#/settings">${L('설정', 'Settings')}</a> · <button onclick="logout()">${L('로그아웃', 'Log out')}</button></span>`
    : `<a href="#/access" class="muted">${L('로그인 · 열람 신청', 'Log in · Request access')}</a>`;
  return `<aside>
    <a class="name" href="#/"><span class="nw">Hwang Soo Hyun</span><br>— un/archive</a>
    <div class="lang"><button class="${lang === 'ko' ? 'on' : ''}" onclick="setLang('ko')">KO</button><span>/</span><button class="${lang === 'en' ? 'on' : ''}" onclick="setLang('en')">EN</button>${isAdmin() ? `<button type="button" class="memo" onclick="jotFrom()">Memo</button>` : ''}</div>
    <p class="intro${opts.home ? '' : ' hide'}"${opts.home ? '' : ' aria-hidden="true"'}>${introText()}</p>
        <nav class="menu" aria-label="메뉴">${nav}</nav>
    <dl class="stats"><dt>${L('기록', 'Records')}</dt><dd>${vl('공개', pub, '공개', 'Open')} · ${vl('열람 신청', req, '열람 신청', 'On request')}${isAdmin() ? ' · ' + vl('나만 보기', mine, '나만 보기', 'Only me') : ''}</dd><dt>${L('갱신', 'Updated')}</dt><dd>${esc((last || '').replace(/-/g, '.'))}</dd></dl>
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
// 짧은 미리보기 영상: 소리 없이 반복, 내려받기·우클릭 막음, 위에 이름 표시(워터마크)
const WM = () => (SETTINGS && SETTINGS.watermark) || '© Hwang Soo Hyun';
const teaser = (e) => (e.preview && isR2(e.preview) ? `<div class="teaser" oncontextmenu="return false"><video src="${esc(fileUrl(e.preview))}" muted autoplay loop playsinline disablepictureinpicture controlslist="nodownload noplaybackrate noremoteplayback" preload="metadata"></video><span class="wm">${esc(WM())}</span></div>` : '');
function card(e) {
  let top;
  if (e.preview) top = `<div class="thumb tz">${teaser(e)}${e.locked ? `<span class="tzlock">🔒 ${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : ''}</div>`;
  else if (e.locked) top = `<div class="thumb lock">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</div>`;
  else {
    const t = autoThumb(e);
    if (t) top = `<div class="thumb"><img loading="lazy" src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</div>`;
    else if (e.type === 'rec' || e.type === 'sound') top = `<div class="thumb wave">${wave()}</div>`;
    else {
      // 사진 없는 링크 레퍼런스는 자동 문구(좋아요 수 등)를 보이지 않고 비워 둠
      const b = e.kind === 'reference' && e.type === 'link' ? '' : lang === 'en' && e.body_en ? e.body_en : e.body || '';
      top = `<div class="thumb txt">${b ? `<span>${esc(b.slice(0, 160))}</span>` : ''}</div>`;
    }
  }
  const vis = isAdmin() && e.visibility !== '공개' ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : '';
  const pk = isAdmin() && !e.locked ? `<span class="pick${SEL.has(e.id) ? ' on' : ''}" role="checkbox" aria-label="${T('고르기', 'Select')}" onclick="pick(event,'${enc(e.id)}')"></span>` : '';
  return `<a class="card${SEL.has(e.id) ? ' sel' : ''}" data-id="${esc(e.id)}" href="#/e/${enc(e.id)}">${pk}${top}<div class="cb"><span class="lab">${esc(typeEn(e.type))}</span><span class="t">${titleOf(e)}</span><span class="d"><span>${esc(e.date || '')}</span>${vis}</span></div></a>`;
}
// 보기: 카드(기본) ↔ 줄. 고른 보기는 이 브라우저에 기억
let VIEW = (() => { try { return localStorage.getItem('archive-view') || 'card'; } catch { return 'card'; } })();
window.setView = (v) => { VIEW = v; try { localStorage.setItem('archive-view', v); } catch {} const y = window.scrollY; route().then(() => window.scrollTo(0, y)); };
const vtog = () => `<span class="vtog"><button type="button" class="${VIEW === 'card' ? 'on' : ''}" onclick="setView('card')" aria-label="${T('카드로 보기', 'Cards')}"><svg viewBox="0 0 14 14" width="14" height="14"><rect x="1" y="1" width="5" height="5"/><rect x="8" y="1" width="5" height="5"/><rect x="1" y="8" width="5" height="5"/><rect x="8" y="8" width="5" height="5"/></svg></button><button type="button" class="${VIEW === 'list' ? 'on' : ''}" onclick="setView('list')" aria-label="${T('줄로 보기', 'List')}"><svg viewBox="0 0 14 14" width="14" height="14"><rect x="1" y="2" width="12" height="1.4"/><rect x="1" y="6.3" width="12" height="1.4"/><rect x="1" y="10.6" width="12" height="1.4"/></svg></button></span>`;
const erow = (e) => { const ws = worksOf(e.id); const pj = e.project && projOf(e.project); const sub = [pj ? titleOf(pj) : '', ...ws.map((w) => esc(w.name)), e.author && e.author !== ME ? esc(e.author) : ''].filter(Boolean).join(' · ');
  return `<a class="arow" href="#/e/${enc(e.id)}"><span class="ad">${esc(e.date || '')}</span><span class="at"><span class="att">${titleOf(e)}</span>${sub ? `<span class="av">${sub}</span>` : ''}</span><span class="ak">${esc(typeEn(e.type))}</span><span class="ar">${isAdmin() && e.visibility !== '공개' ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : ''}</span></a>`; };
const grid = (list) => (list.length ? (VIEW === 'list' ? `<div class="alist">${list.map(erow).join('')}</div>` : `<div class="grid">${list.map(card).join('')}</div>`) : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`);
const tabBtn = (href, on, label) => `<a class="tb${on ? ' on' : ''}" href="${href}">${label}</a>`;
// 날짜를 어떻게 적어도(2026.4.10 · 2026.04.10 · 2026.09.) 같은 모양으로 맞춰 비교
const normDate = (d) => { const m = String(d || '').trim().match(/^(\d{4})\s*[.\-/]?\s*(\d{1,2})?(?:\s*[.\-/]\s*(\d{1,2}))?/); if (!m) return String(d || '').trim(); return [m[1], m[2] ? String(m[2]).padStart(2, '0') : '', m[3] ? String(m[3]).padStart(2, '0') : ''].filter(Boolean).join('.'); };
const sortDate = (a, b) => normDate(b.date).localeCompare(normDate(a.date)) || String(b.created || '').localeCompare(String(a.created || ''));

// ---------- 화면들 ----------
async function homePage() {
  // 공개 기록 하나를 골라 첫 화면에 띄운다: 이미지가 있으면 이미지, 영상이면 영상 화면, 없으면 글 한 줄
  const list = (await all()).filter((e) => e.visibility === '공개' && e.kind !== 'project' && !isPiece(e) && (autoThumb(e) || (e.body || '').trim() || (e.kind === 'question' && e.title)));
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
const qrows = (list) => (list.length ? `<div class="qrows">${list.map((q) => `<a href="#/e/${enc(q.id)}"><span class="qt">${q.locked ? esc(q.title || '') : titleOf(q)}</span><span class="qm"><span>${esc(threadName(q.sub) || 'Question')}</span><span>${esc(q.date || '')}</span></span></a>`).join('')}</div>` : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`);

// 같은 날 함께 떠오른 질문은 한 묶음 (먼저 넣은 질문이 머리)
const qBundles = (items) => { const m = new Map(); for (const e of items) { const k = normDate(e.date); if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return [...m.entries()].map(([d, es]) => [d, es.sort((x, y) => String(x.created || '').localeCompare(String(y.created || '')))]).sort((x, y) => y[0].localeCompare(x[0])); };
const qTitle = (e) => (e.locked ? esc(e.title || '') : titleOf(e));
const qBundle = ([d, es], withWorks) => { const ws = []; const seen = new Set(); if (withWorks) for (const e of es) for (const w of worksOf(e.id)) if (!seen.has(w.key)) { seen.add(w.key); ws.push(w); }
  return `<div class="qb"><span class="qd">${esc(d)}</span><div class="qq">${es.map((e, i) => `<a href="#/e/${enc(e.id)}" class="${i ? 'sub' : 'head'}">${i ? `<span class="tr">${i === es.length - 1 ? '└' : '├'}</span>` : ''}<span class="qt">${qTitle(e)}</span></a>`).join('')}</div>${withWorks ? wstack(ws, (w) => toWork('questions', w.key)) : ''}</div>`; };
// 작업 페이지 안의 질문 — 한 번 쓰면 Questions와 작업 페이지 두 곳에 보임
function workQs(key) {
  const qs = (ALL || []).filter((e) => e.kind === 'question' && worksOf(e.id).some((w) => w.key === key));
  if (!qs.length) return isAdmin() ? `<section class="wqs"><div class="wqh"><span class="lab">Questions</span></div></section>` : '';
  const bs = qBundles(qs); const show = bs.slice(0, 3);
  return `<section class="wqs"><div class="wqh"><span class="lab">Questions <span class="n">${qs.length}</span></span>${isAdmin() ? `` : ''}</div><div class="qsec">${show.map((b) => qBundle(b, false)).join('')}</div>${bs.length > show.length ? `<a class="wqall" href="#/questions?f=works&at=${encodeURIComponent(secId(key))}">${L(`질문 ${qs.length}개 모두 보기`, `All ${qs.length} questions`)} →</a>` : ''}</section>`;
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
  } else if (f === 'none') { list = list.filter((e) => !worksOf(e.id).length); body = `<p class="nonehint">${L('아직 어디에도 닿지 않은 질문', 'Questions not yet tied to anything')}</p>` + qBundles(list).map((b) => qBundle(b, false)).join(''); }
  else body = qBundles(list).map((b) => qBundle(b, true)).join('');
  if (q.get('at')) afterWorksScroll(q);
  return page('questions', `${topbar('QUESTIONS', 'questions', T('찾기 — 질문', 'Search'), null)}
    <div class="gbar">${pills('#/questions', f, [['', 'Latest'], ['works', 'Works'], ['none', 'Floating']])}</div>
    ${list.length ? `<div class="qlist">${body}</div>` : `<p class="empty">${sqv ? L('찾는 것이 없어요.', 'Nothing found.') : (f === 'none' ? L('떠 있는 것이 없어요.', 'Nothing floating.') : L('아직 없어요.', 'Nothing yet.'))}</p>`}`);
}

// ---------- Projects ----------
let PG = { id: '', i: 0 };
const projOf = (id) => (ALL || []).find((e) => e.id === id && e.kind === 'project');
function pcard(p) {
  const A = (ALL || []).filter((e) => e.kind === 'research' && e.project === p.id);
  const nt = A.filter((e) => e.type === 'task').length; const nm = A.length - nt;
  const t = autoThumb(p);
  const href = `#/pj/${enc(p.id)}`;
  const top = p.locked ? `<div class="thumb lock">${L(esc(p.visibility), esc(VIS_EN[p.visibility] || ''))}</div>` : t ? `<div class="thumb sk"><img loading="lazy" src="${esc(t)}" alt=""></div>` : `<div class="thumb txt sk">${p.body ? `<span>${esc(p.body.slice(0, 160))}</span>` : ''}</div>`;
  return `<div class="card pcard"><a href="${href}">${top}</a><div class="cb"><a href="${href}" class="cbl"><span class="lab"><span>${p.sub === 'past' ? 'Past' : 'Ongoing'}</span><span>${esc(p.date || '')}</span></span><span class="t">${titleOf(p)}</span></a><nav class="pjump"><a href="${href}?p=0">Sketch</a><a href="${href}?p=1">Process ${nm}</a><a href="${href}?p=2">Tasks ${nt}</a></nav></div></div>`;
}
const quickNote = (pid) => (isAdmin() ? `<form class="quick" onsubmit="qnote(event,'${pid || ''}')"><input class="in" name="q" placeholder="${T('떠오른 생각을 바로 적기…', 'Write a thought…')}" autocomplete="off"><button class="btn">Note</button></form>` : '');
const plusCard = (href, ko, en) => (isAdmin() ? `<a class="card pluscard" href="${href}"><div class="thumb">+</div><div class="cb"><span class="t">${L(ko, en)}</span></div></a>` : '');

async function projectsPage(q) {
  const s = q.get('s');
  const A = await all();
  let body;
  if (!s) body = grid(A.filter((e) => e.kind === 'research').sort(sortDate));
  else if (s === 'fragments') body = `<p class="nonehint">${L('아직 어디에도 닿지 않은 기록', 'Records not yet tied to anything')}</p>` + grid(A.filter((e) => e.kind === 'research' && !e.project).sort(sortDate));
  else {
    const ps = A.filter((e) => e.kind === 'project' && e.sub === s).sort(sortDate);
    const plus = s === 'ongoing' ? plusCard('#/write?kind=project&sub=ongoing', '프로젝트 시작', 'New project') : plusCard('#/write?kind=project&sub=past', '지난 작업 더하기', 'Add past work');
    body = ps.length || isAdmin() ? `<div class="grid">${ps.map(pcard).join('')}${plus}</div>` : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`;
  }
  const plusHref = `#/write?kind=project&sub=${s === 'past' ? 'past' : 'ongoing'}`;
  return page('projects', `<div class="gtop"><span class="gt">ARTISTIC RESEARCH</span><span class="gtr">${isAdmin() ? `<a class="plus" href="${plusHref}" aria-label="${T('프로젝트 더하기', 'Add a project')}">+</a>` : ''}</span></div><div class="gbar">${pillRow('#/projects', 's', s, [['', 'Latest'], ...PSUBS])}${s === 'ongoing' || s === 'past' ? '' : vtog()}</div>` + body);
}


// 프로젝트 → 작품: 이름·영어 이름을 그대로 옮기고 서로 연결, 그다음 작품 정보(초연·장소·사진)를 채우는 화면으로
window.promote = async (pid) => {
  const p = projOf(pid); if (!p) return;
  const r = await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'practice', sub: 'performance', type: 'piece', title: p.title || p.title_en || '', title_en: p.title_en || null, date: today(), files: '[]', visibility: '공개' }) });
  let cur = []; try { cur = await api('/entries/' + enc(pid) + '/links'); } catch {}
  const items = cur.map((x) => (x.url ? { url: x.url, label: x.label } : x.workLink ? { id: 'work~' + x.workLink } : { id: x.id })).concat([{ id: 'work~' + r.id }]);
  await api('/entries/' + enc(pid) + '/links', { method: 'PUT', body: JSON.stringify({ items }) });
  refresh(); FORM = null; location.hash = '#/edit/' + enc(r.id);
};
async function projectPage(id, q) {
  await allLinks();
  const want = q && q.get('p'); if (want !== null && want !== undefined && want !== '') PG = { id, i: Math.max(0, Math.min(2, +want || 0)) };
  const A = await all();
  const p = projOf(id);
  if (!p) return page('projects', `<p class="empty" style="padding-top:40px">${L('프로젝트를 찾지 못했어요.', 'Project not found.')}</p>`);
  const mine = A.filter((e) => e.kind === 'research' && e.project === id).sort(sortDate);
  const mats = mine.filter((e) => e.type !== 'task');
  // 다른 메뉴에서 이 프로젝트와 '연결'한 기록(References 등)도 Process의 Connection에 함께 보임 — 원래 자리는 그대로
  let linked = [];
  try { linked = (await api('/entries/' + enc(id) + '/links')).filter((x) => x.id && !x.url && !x.workLink).map(norm).filter((x) => !(x.kind === 'research' && x.project === id) && x.kind !== 'project'); } catch {}
  const tasks = mine.filter((e) => e.type === 'task');
  const imgs = (p.fileList || []).map((u) => thumbOf(u)).filter(Boolean);
  const body = lang === 'en' && p.body_en ? p.body_en : p.body || '';
  const sketch = `<div class="sketch">${imgs.length ? `<div class="sk-imgs">${imgs.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}${body ? `<div class="sk-text">${esc(body)}</div>` : ''}${!imgs.length && !body ? `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>` : ''}</div>`;
  const mtypes = visOnly(TYPES.research).filter(([k]) => k !== 'task');
  const chipsRow = `<div class="mchips gpills"><button type="button" class="gp on" onclick="mfilter(this,'')">Latest</button>${mtypes.map(([k, , en]) => `<button type="button" class="gp" onclick="mfilter(this,'${k}')">${esc(en)}</button>`).join('')}<button type="button" class="gp" onclick="mfilter(this,'linked')">Connection${linked.length ? ' ' + linked.length : ''}</button></div>`;
  const mgrid = `<div class="grid" id="mgrid">${mats.map((e) => card(e).replace('<a class="card"', `<a class="card" data-type="${esc(e.type)}"`)).join('')}${linked.map((e) => card(e).replace('<a class="card"', '<a class="card linked" data-type="linked"')).join('')}</div>`;
  const tgrid = `<div class="grid">${tasks.map(card).join('')}${plusCard(`#/write?kind=research&type=task&project=${enc(id)}`, '태스크 더하기', 'Add task')}</div>`;
  const step = (i, name, n) => `<button type="button" class="st s${i}" onclick="pgo(${i})">${name}${n !== null ? ` <span class="n">${n}</span>` : ''}</button>`;
  const foot = (prev, next) => `<div class="pfoot">${prev ? `<button type="button" class="btn ghost" onclick="pgo(${prev[0]})">← ${prev[1]}</button>` : '<span></span>'}${next ? `<button type="button" class="btn ghost" onclick="pgo(${next[0]})">${next[1]} →</button>` : '<span></span>'}</div>`;
  const made = (WORKS || []).find((w) => w._e && (LINKS || []).some((l) => (l.a === id && l.b === 'work~' + w.slug) || (l.b === id && l.a === 'work~' + w.slug)));
  const edit = isAdmin() ? `<span class="pjact">${made ? `<a href="#/p/${enc(made.slug)}">${L('작품', 'Work')}: ${esc(made.ko)} →</a>` : `<button type="button" class="promote" onclick="promote('${esc(id)}')">${L('작품으로 올리기', 'Make it a work')}</button>`}<a href="#/edit/${enc(id)}" style="color:#111">${L('고치기', 'Edit')}</a></span>` : '';
  return page('projects', `
    <div class="phead"><a class="back" href="#/projects?s=${p.sub === 'past' ? 'past' : 'ongoing'}">← Artistic Research</a>${edit}</div>
    <section class="ptitle"><h1>${titleOf(p)}</h1><span class="muted">${p.sub === 'past' ? 'Past' : 'Ongoing'} · ${esc(p.date || '')}</span></section>
    <section class="pager P${PG.id === id ? PG.i : (PG = { id, i: 0 }).i}" id="pager">
      <nav class="steps">${step(0, 'Sketch', null)}<span class="arr">→</span>${step(1, 'Process', mats.length + linked.length)}<span class="arr">→</span>${step(2, 'Tasks', tasks.length)}<span class="pgn"><span class="n0">1 / 3</span><span class="n1">2 / 3</span><span class="n2">3 / 3</span></span></nav>
      <div class="vp"><div class="trk">
        <div class="pnl">${sketch}${workQs(id)}${(() => { const pw = worksOf(id).filter((w) => !projOf(w.key)); return pw.length ? hubSec('Public Practice', pw.length, '', `<div class="hpj">${pw.map((w) => `<a href="${esc(w.href)}"><span class="att">${esc(w.name)}</span><span class="ak">${esc(workKind(w.key))}</span><span class="ext">→</span></a>`).join('')}</div>`) : ''; })()}${foot(null, [1, 'Process'])}</div>
        <div class="pnl">${chipsRow}${mgrid}${foot([0, 'Sketch'], [2, 'Tasks'])}</div>
        <div class="pnl">${tgrid}${foot([1, 'Process'], null)}</div>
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
    await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'research', type: 'note', title: text.slice(0, 40), body: text, date: today(), files: '[]', project: pid || null, visibility: '나만 보기' }) });
    refresh(); const y = window.scrollY; await route(); window.scrollTo(0, y);
  } catch (err) { inp.disabled = false; alert(err.message); }
};

// ---------- Activities ----------
// ---------- Public Practice ----------
// 홈페이지 뉴스(data/news.json)를 바탕으로, 아카이브에 쓴 활동 기록과 함께 보여 줌
let NEWS = null;
async function news() { if (!NEWS) NEWS = await fetch('data/news.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []); return NEWS; }
let NOTE_EN = { 신작: 'Premiere', 재공연: 'Restaging', '온라인 재공연': 'Online', 쇼케이스: 'Showcase', 출연: 'Cast', 협업: 'Collaboration', 전시: 'Exhibition', 리서치: 'Research', '솔로 버전': 'Solo version', '퍼포먼스+렉처': 'Performance + Lecture', 비평: 'Critique', 논문: 'Paper', 기고: 'Essay', 출판: 'Book', 인터뷰: 'Interview', 발표: 'Presentation', 렉처: 'Lecture', 대담: 'Dialogue', 상영: 'Screening', 인큐베이팅: 'Incubation', 퍼포먼스: 'Performance', 드로잉: 'Drawing', 레지던시: 'Residency', 랩: 'Lab' };
const SUB_EN = { performance: 'Performance', 'pr-exhibition': 'Exhibition', workshop: 'Workshop', residency: 'Residency', lab: 'Lab', lecture: 'Talk', text: 'Writing', publication: 'Writing', film: 'Film' };
const nkey = (t) => String(t || '').replace(/\s+/g, '').toLowerCase();
const dspan = (d, e) => esc(d || '') + (e ? '–' + esc(e) : '');
// 뉴스 + 아카이브의 활동 기록을 한 줄 목록으로 합침
// 뉴스 한 줄이 어느 작품인지: news.json의 w, 없으면 작품 이름이 같은지로
const newsWork = (x) => x.w || ((WORKS || []).find((w) => w._e && (nkey(w.ko) === nkey(x.t) || (w.en && nkey(w.en) === nkey(x.t)))) || {}).slug || '';
// 뉴스 한 줄 → 어느 칸·라벨로 들어갈지 (가져오기와 화면이 같은 규칙을 씀)
const NEWS_FIX = { '2019.12.18|i-sense-what-they-feel': ['pr-exhibition', '퍼포먼스'] };
function newsMap(x) {
  const w = newsWork(x); const fix = NEWS_FIX[normDate(x.d) + '|' + w];
  if (fix) return { sub: fix[0], label: fix[1], w };
  if (x.s === 'performance' && x.n === '전시') return { sub: 'pr-exhibition', label: '드로잉', w: '' };
  if (x.s === 'residency') return { sub: 'residency', label: '레지던시', w };
  if (x.s === 'lab') return { sub: 'lab', label: x.n === '인큐베이팅' ? '인큐베이팅' : '랩', w };
  return { sub: x.s, label: x.n || '', w: x.s === 'performance' ? w : '' };
}
const pNotes = () => (ALL || []).filter((e) => e.kind === 'practice' && !e.work && e.type !== 'piece' && e.type !== 'stage');
const pStages = () => (ALL || []).filter((e) => e.kind === 'practice' && e.type === 'stage');
// 뉴스 한 줄이 이미 아카이브 기록으로 들어와 있는지
function newsRecOf(x, used) {
  const m = newsMap(x);
  if (m.w) { const st = pStages().find((e) => e.work === m.w && normDate(e.date) === normDate(x.d) && !(used && used.has(e.id))); if (st) return st; }
  const core = (t) => nkey(t).replace(/[《》〈〉<>「」『』'"“”‘’,·:\-–]/g, '');
  const a = core(x.t); const y = normDate(x.d).slice(0, 4);
  const free = pNotes().filter((e) => !(used && used.has(e.id)));
  return free.find((e) => nkey(e.title) === nkey(x.t)) || free.find((e) => { const b = core(e.title); return b.length >= 4 && a.length >= 4 && (a.includes(b) || b.includes(a)) && normDate(e.date).slice(0, 4) === y; }) || null;
}
const recItem = (e) => (e.type === 'stage'
  ? (() => { const w = workBy(e.work); return { d: e.date || '', e: e.tab || '', t: w ? (lang === 'en' && w.en ? w.en : w.ko) : '', s: e.sub || 'performance', l: e.keywords || '', v: e.title || '', h: e.href || '', w: e.work, rec: null, stage: e.id }; })()
  : { d: e.date || '', e: e.tab || '', t: lang === 'en' && e.title_en ? e.title_en : e.title || e.title_en || '', s: e.sub, l: e.original || '', v: e.keywords || '', h: '', a: e.author || '', rec: e });
async function practiceItems() {
  await all(); const N = await news(); const used = new Set(); const items = [];
  N.forEach((x, i) => { const r = newsRecOf(x, used); if (r) { used.add(r.id); return; } const m = newsMap(x); items.push({ d: x.d, e: x.e || '', t: x.t, s: m.sub, l: m.label, v: x.v || '', h: x.h || '', a: x.a || '', w: m.w, i, rec: null }); });
  for (const e of [...pNotes(), ...pStages()]) items.push(recItem(e));
  return items.sort((x, y) => normDate(y.d).localeCompare(normDate(x.d)));
}
// 최신에서는 칸 이름, 칸 안에서는 라벨 (한국어 · 영어 화면은 영어)
const pcat = (sub) => ACTS.find((a) => a[2].includes(sub));
const ptag = (x, inCat) => { if (inCat) return x.l ? L(esc(x.l), esc(NOTE_EN[x.l] || x.l)) : ''; const c = pcat(x.s); return c ? L(esc(c[3] || c[1]), esc(c[1].replace(/s$/, ''))) : ''; };
const phref = (x) => { const w = x.w && workBy(x.w); return { w, href: x.rec ? '#/e/' + enc(x.rec.id) : w ? '#/p/' + enc(x.w) : x.h || '', ext: !x.rec && !w && !!x.h }; };
const paddBtn = (x) => (!x.rec && !x.stage && isAdmin() && x.i !== undefined ? `<button type="button" class="arec add" onclick="newsRec(event,${x.i})">+</button>` : '');
const pdate = (x) => { const d = normDate(x.d); return esc(d.slice(5) || d) + (x.e ? '–' + esc(String(x.e).replace(/^\d{4}\./, '')) : ''); };
function prow(x, inCat) {
  const { href, ext } = phref(x);
  const venue = [x.a && x.a !== ME ? esc(x.a) : '', esc(x.v || '')].filter(Boolean).join(' · ');
  const inner = `<span class="ad">${pdate(x)}</span><span class="at"><span class="att">${esc(x.t)}${ext ? ' <span class="ext">↗</span>' : ''}</span></span><span class="av">${venue}</span><span class="ak">${ptag(x, inCat)}${paddBtn(x)}</span>`;
  return href ? `<a class="arow prow" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>` : `<div class="arow prow">${inner}</div>`;
}
function pcardNews(x, inCat) {
  const { w, href, ext } = phref(x);
  const t = x.rec ? autoThumb(x.rec) || kidThumb(x.rec.id) : w && w.images && w.images[0] ? img(w.images[0]) : '';
  const tzv = !t && x.rec && (x.rec.preview ? x.rec : (ALL || []).find((k) => k.work === x.rec.id && k.preview));
  const top = tzv ? `<div class="thumb tz">${teaser(tzv)}</div>` : t ? `<div class="thumb"><img loading="lazy" src="${esc(t)}" alt=""></div>` : `<div class="thumb ntxt"><span>${esc(x.t)}</span></div>`;
  const sub = [x.a && x.a !== ME ? esc(x.a) : '', esc(String(x.v || '').split(' · ')[0])].filter(Boolean).join(' · ');
  const body = `${top}<div class="cb"><span class="lab"><span>${ptag(x, inCat)}</span><span>${esc(normDate(x.d).slice(0, 7))}</span></span>${t || tzv ? `<span class="t">${esc(x.t)}</span>` : ''}<span class="d"><span>${sub}${ext ? ' <span class="ext">↗</span>' : ''}</span>${paddBtn(x)}</span></div>`;
  return href ? `<a class="card ncard" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${body}</a>` : `<div class="card ncard">${body}</div>`;
}
const pview = (items, inCat) => (VIEW === 'list' ? `<div class="alist">${pyears(items, inCat)}</div>` : `<div class="grid">${items.map((x) => pcardNews(x, inCat)).join('')}</div>`);
// 줄 보기: 해마다 명조 연도 + 선 + 개수
const pyears = (items, inCat) => { const n = {}; for (const x of items) { const y = normDate(x.d).slice(0, 4); n[y] = (n[y] || 0) + 1; } let y = ''; return items.map((x) => { const yy = normDate(x.d).slice(0, 4); const h = yy !== y ? `<h3 class="ay"><span class="ayy">${esc(yy)}</span><span class="ayn">${n[yy]}</span></h3>` : ''; y = yy; return h + prow(x, inCat); }).join(''); };
// 뉴스 한 줄 → 아카이브 기록 (공연이면 작품의 공연 이력으로)
const newsBody = (x) => { const m = newsMap(x); const files = JSON.stringify(x.h ? [x.h] : []);
  return m.w ? { kind: 'practice', sub: m.sub, type: 'stage', work: m.w, title: x.v || '', keywords: m.label || null, date: normDate(x.d), tab: x.e || null, href: x.h || null, files, visibility: '공개' }
    : { kind: 'practice', sub: m.sub, type: 'note', title: x.t, date: normDate(x.d), tab: x.e || null, keywords: x.v || null, original: m.label || null, author: x.a || null, href: x.h || null, files, visibility: '공개' }; };
window.newsRec = async (ev, i) => {
  ev.preventDefault(); ev.stopPropagation();
  const x = (await news())[i]; if (!x) return;
  const r = await api('/entries', { method: 'POST', body: JSON.stringify(newsBody(x)) });
  refresh(); location.hash = newsMap(x).w ? '#/p/' + enc(newsMap(x).w) : '#/e/' + enc(r.id);
};
// 설정 › 뉴스 가져오기: 아직 기록이 없는 뉴스만 새로 만들고, 같은 제목의 기록이 있으면 칸·라벨만 맞춤
window.newsImport = async (btn) => {
  const out = document.getElementById('nimsg'); btn.disabled = true;
  try {
    refresh(); await all(); await works(); const N = await news(); const used = new Set(); let made = 0, fixed = 0;
    for (const x of N) {
      const r = newsRecOf(x, used); const m = newsMap(x);
      if (r) { used.add(r.id); const ch = {}; if (r.sub !== m.sub) ch.sub = m.sub; if (r.type !== 'stage' && !r.original && m.label) ch.original = m.label; if (Object.keys(ch).length) { await api('/entries/' + enc(r.id), { method: 'PUT', body: JSON.stringify(ch) }); fixed++; } continue; }
      await api('/entries', { method: 'POST', body: JSON.stringify(newsBody(x)) }); made++;
      if (out) out.textContent = T(`가져오는 중… ${made}`, `Importing… ${made}`);
    }
    refresh(); if (out) out.textContent = T(`새로 ${made}개 · 맞춤 ${fixed}개 · 끝났어요`, `${made} new · ${fixed} updated · done`);
  } catch (err) { if (out) out.textContent = err.message; }
  btn.disabled = false;
};
async function activitiesPage(q) {
  await allLinks(); await works();
  const s = q.get('s') || '';
  const act = ACTS.find((x) => x[0] === s);
  let items = await practiceItems();
  const sqv = SQ.activities.trim().toLowerCase(); if (sqv) items = items.filter((x) => [x.t, x.v, x.a, x.l].join(' ').toLowerCase().includes(sqv));
  let body;
  if (s === 'performance') {
    const ws = await works();
    const perf = items.filter((x) => x.s === 'performance');
    // 카드: 작품 카드 + 작품이 아닌 공연(쇼케이스·출연 등) 카드 / 줄: 공연 한 번이 한 줄
    const wcards = ws.map((w) => `<a class="card" href="#/p/${enc(w.slug)}"><div class="thumb">${w.images && w.images[0] ? `<img loading="lazy" src="${esc(img(w.images[0]))}" alt="">` : ''}</div><div class="cb"><span class="lab">${w.type === 'Collaborative Work' ? L('협업', 'Collaboration') : L('작품', 'Work')} · ${esc(w.year)}</span><span class="t">${L(esc(w.ko), esc(w.en || w.ko))}</span></div></a>`).join('');
    body = VIEW === 'list' ? `<div class="alist">${pyears(perf, true)}</div>` : `<div class="grid">${wcards}${perf.filter((x) => !x.w).map((x) => pcardNews(x, true)).join('')}</div>`;
  } else {
    if (act) items = items.filter((x) => act[2].includes(x.s));
    body = items.length ? pview(items, !!act) : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`;
  }
  const plusHref = s === 'performance' ? '#/write?kind=practice&sub=performance&type=piece' : `#/write?kind=practice${act ? '&sub=' + act[2][0] : ''}`;
  const pp = `<span class="gpills">${[['', 'Latest'], ...ACTS.map(([k, en]) => [k, en])].map(([k, en]) => `<a class="gp${s === k ? ' on' : ''}" href="#/activities${k ? '?s=' + k : ''}">${en}</a>`).join('')}</span>`;
  return page('activities', `${topbar('PUBLIC PRACTICE', 'activities', T('찾기 — 제목, 장소, 이름', 'Search'), plusHref)}<div class="gbar">${pp}${vtog()}</div>${body}`);
}

// ---------- 작업 한 장: 이 작업에 이어진 모든 것 ----------
function hubSec(label, n, more, inner) { return `<section class="hsec"><div class="hh"><span class="lab">${label}${n !== '' ? ` <span class="n">${n}</span>` : ''}</span>${more || ''}</div>${inner}</section>`; }
function workHub(key, slug) {
  const ids = new Set((LINKS || []).filter((l) => l.a === key || l.b === key).map((l) => (l.a === key ? l.b : l.a)));
  const linked = (ALL || []).filter((e) => ids.has(e.id));
  let out = '';
  if (slug) {
    const hist = (NEWS || []).filter((n) => newsWork(n) === slug).sort((x, y) => String(y.d).localeCompare(String(x.d)));
    void hist;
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
  if (!ls.length) return `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`;
  return `<div class="rows">${ls.map((x) => {
    if (x.url) return `<a href="${esc(x.url)}" target="_blank" rel="noopener"><span class="lab">Link</span><span>${esc(x.label || x.url)}</span><span class="m">↗</span></a>`;
    if (x.workLink) return `<a href="#/p/${enc(x.workLink)}"><span class="lab">Work</span><span>${workName(x.workLink)}</span><span class="m"></span></a>`;
    const where = x.kind === 'question' ? 'Question' : x.kind === 'term' ? 'Vocabulary' : x.kind === 'reference' ? 'Reference' : x.kind === 'project' ? 'Project' : typeEn(x.type);
    // 누르면 그 자료의 원래 자리로: 어휘는 Vocabulary에서 펼친 화면(노트 원본 포함)
    const full = (ALL || []).find((y) => y.id === x.id) || x;
    const th = full.kind === 'term' ? (notesOf(full)[0] ? thumbOf(notesOf(full)[0]) || fileUrl(notesOf(full)[0]) : '') : autoThumb(full);
    const href = x.kind === 'project' ? '#/pj/' + enc(x.id) : x.kind === 'term' ? `javascript:gword('${esc(x.id)}','${esc(secId('g:' + (full.title || full.title_en || '')))}')` : '#/e/' + enc(x.id);
    return `<a href="${href}" class="crow"><span class="cth">${th ? `<img loading="lazy" src="${esc(th)}" alt="">` : ''}</span><span class="lab">${esc(where)}</span><span>${titleOf(x)}</span><span class="m">${esc(x.date || '')}</span></a>`;
  }).join('')}</div>`;
}

// 활동(워크숍·토크·레지던시…)의 기록 = work 칸에 그 활동 id를 가진 기록들
const kidsOf = (id) => (ALL || []).filter((k) => k.kind === 'practice' && k.work === id);
const kidThumb = (id) => { for (const k of kidsOf(id).sort(sortDate)) { const t = autoThumb(k); if (t) return t; } return ''; };
// 작품 제목 아래 한 줄: 공연 이력 (홈페이지 뉴스 + 아카이브에서 더한 공연) · [+ 공연]
function stageLine(slug) {
  const hs = (NEWS || []).filter((n) => newsMap(n).w === slug && !newsRecOf(n)).map((x) => ({ ...x, n: newsMap(x).label, db: null }));
  for (const e of (ALL || []).filter((e) => e.kind === 'practice' && e.type === 'stage' && e.work === slug)) hs.push({ d: e.date || '', e: e.tab || '', v: e.title || '', n: e.keywords || '', h: e.href || '', db: e.id });
  hs.sort((x, y) => String(x.d).localeCompare(String(y.d)));
  const items = hs.map((x) => { const v = esc(String(x.v || '').split(' · ')[0]); const k = esc(x.n ? NOTE_EN[x.n] || x.n : SUB_EN[x.s] || ''); const inner = `<span class="sd">${esc(String(x.d).slice(0, 7))}</span>${v}<span class="sk">${k}</span>`; const del = x.db && isAdmin() ? `<button type="button" class="sdel" onclick="stageDel(event,'${esc(x.db)}')" aria-label="${T('지우기', 'Delete')}">×</button>` : ''; return x.h ? `<a href="${esc(x.h)}" target="_blank" rel="noopener">${inner}${del}</a>` : `<span>${inner}${del}</span>`; }).join('');
  const add = isAdmin() ? `<button type="button" class="stadd" onclick="stageOpen('${esc(slug)}')">+ ${L('공연', 'Stage')}</button>` : '';
  return items || add ? `<div class="stg">${items}${add}</div><div id="stgform"></div>` : '';
}
// 작품 제목 아래 둘째 줄: 이 작품에 연결된 활동 이력
function actLine(key) {
  const ids = new Set((LINKS || []).filter((l) => l.a === key || l.b === key).map((l) => (l.a === key ? l.b : l.a)));
  const as = (ALL || []).filter((e) => ids.has(e.id) && e.kind === 'practice' && e.sub !== 'performance' && !e.work).sort((x, y) => String(x.date).localeCompare(String(y.date)));
  return as.length ? `<div class="stg">${as.map((e) => `<a href="#/e/${enc(e.id)}"><span class="sd">${esc(String(e.date || '').slice(0, 7))}</span>${titleOf(e)}<span class="sk">${esc(SUB_EN[e.sub] || '')}</span></a>`).join('')}</div>` : '';
}
window.stageOpen = (slug) => {
  const el = document.getElementById('stgform'); if (!el) return;
  if (el.innerHTML) { el.innerHTML = ''; return; }
  const labs = Object.keys(NOTE_EN).filter((k) => !HIDDEN.has(k));
  el.innerHTML = `<div class="stgf"><input id="sg-d" class="in" placeholder="2027.05.12" value="${today()}"><span>–</span><input id="sg-e" class="in" placeholder="05.14"><input id="sg-v" class="in wide" placeholder="${T('장소', 'Venue')}"><span class="wpicks">${labs.map((k, i) => `<button type="button" class="wpick${i === 1 ? ' on' : ''}" data-k="${esc(k)}" onclick="this.parentNode.querySelectorAll('.wpick').forEach((b)=>b.classList.remove('on'));this.classList.add('on')">${esc(NOTE_EN[k])}</button>`).join('')}</span><input id="sg-h" class="in wide" placeholder="${T('링크 (선택)', 'Link (optional)')}"><button type="button" class="btn" onclick="stageSave('${esc(slug)}')">${L('저장', 'Save')}</button></div>`;
  document.getElementById('sg-v').focus();
};
window.stageSave = async (slug) => {
  const g = (id) => (document.getElementById(id).value || '').trim();
  const k = (document.querySelector('#stgform .wpick.on') || {}).dataset?.k || '';
  if (!g('sg-v')) { document.getElementById('sg-v').focus(); return; }
  await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'practice', sub: 'performance', type: 'stage', work: slug, date: g('sg-d'), tab: g('sg-e') || null, title: g('sg-v'), keywords: k || null, href: g('sg-h') || null, files: '[]', visibility: '공개' }) });
  refresh(); await route();
};
window.stageDel = async (ev, id) => {
  ev.preventDefault(); ev.stopPropagation();
  const e = (ALL || []).find((x) => x.id === id); if (!e) return;
  await api('/entries/' + enc(id), { method: 'DELETE' }); refresh(); await route();
  toast(L('공연 이력을 지웠어요.', 'Stage removed.'), async () => { const b = {}; for (const f of ['kind', 'sub', 'type', 'work', 'date', 'tab', 'title', 'keywords', 'href', 'files', 'visibility']) b[f] = e[f] ?? null; b.files = '[]'; await api('/entries', { method: 'POST', body: JSON.stringify(b) }); refresh(); await route(); });
};
// 활동 한 장: 작품 페이지와 같은 뼈대 + Records 한 칸
async function activityPage(e) {
  const q = new URLSearchParams((location.hash.split('?')[1] || ''));
  const t = q.get('t') || ''; const conn = t === 'conn'; const base = '#/e/' + enc(e.id);
  const a = ACTS.find((x) => x[2].includes(e.sub));
  const kids = kidsOf(e.id).filter((k) => !t || conn || k.type === t).sort(sortDate);
  const edit = isAdmin() ? `<span class="pjact"><span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span><a href="#/edit/${enc(e.id)}" style="color:#111">${L('고치기', 'Edit')}</a></span>` : '';
  const line = [e.date ? esc(e.date) + (e.tab ? '–' + esc(e.tab) : '') : '', esc(e.keywords || ''), e.href ? `<a href="${esc(e.href)}" target="_blank" rel="noopener">${L('안내 페이지', 'Page')} ↗</a>` : ''].filter(Boolean).join('<span class="dot">·</span>');
  const wl = worksOf(e.id).filter((w) => !String(w.key).startsWith(e.id));
  const worksSec = wl.length ? hubSec('Works', wl.length, '', `<div class="hpj">${wl.map((w) => `<a href="${esc(w.href)}"><span class="att">${esc(w.name)}</span><span class="ak">${esc(workKind(w.key))}</span><span class="ext">→</span></a>`).join('')}</div>`) : '';
  const body = conn ? await linksList(e.id) : grid(kids);
  return page('activities', `
    <a class="back" href="${a ? '#/activities?s=' + a[0] : '#/activities'}">← ${a ? esc(a[1]) : 'Public Practice'}</a>
    <section class="ptitle"><h1>${titleOf(e)} <small>${esc(SUB_EN[e.sub] || '')} · ${esc(String(e.date || '').slice(0, 4))}</small></h1>${edit}</section>
    ${line ? `<div class="stg aline">${line}</div>` : ''}
    ${e.preview ? `<section class="tzbig">${teaser(e)}</section>` : ''}
    ${e.body ? `<div class="abody">${esc(lang === 'en' && e.body_en ? e.body_en : e.body)}</div>` : ''}
    ${workHub(e.id, null)}${worksSec}
    <div class="recs-h"><span class="lab">Records</span></div>
    <div class="gbar recbar">${pillRow(base, 't', t, [['', 'Latest'], ...visOnly(TYPES.practice).map(([k, , en]) => [k, en]), ['conn', 'Connection']])}<span class="gbr">${conn ? '' : vtog()}${plusOnly(`#/write?kind=practice&sub=${enc(e.sub)}&work=${enc(e.id)}${t && !conn ? '&type=' + t : ''}`)}</span></div>${body}`);
}

async function workPage(slug, q) {
  await allLinks(); await news();
  const ws = await works(); const w = ws.find((x) => x.slug === slug);
  if (!w) return page('activities', `<p class="empty" style="padding-top:40px">${L('작품을 찾지 못했어요.', 'Work not found.')}</p>`);
  const t = q.get('t');
  const base = `#/p/${enc(slug)}`;
  const conn = t === 'conn';
  const A = (await all()).filter((e) => e.kind === 'practice' && e.work === slug && e.type !== 'stage');
  const list = A.filter((e) => !t || conn || e.type === t).sort(sortDate);
  const row1 = tabBtn(base, !t, 'Latest') + tabBtn(base + '?t=conn', conn, 'Connection') + plusBtn(`#/write?kind=practice&sub=performance&work=${enc(slug)}${t && !conn ? '&type=' + t : ''}`);
  const row2 = TYPES.performance.map(([k, , en]) => tabBtn(`${base}?t=${k}`, t === k, en)).join('');
  const body = conn ? await linksList('work~' + slug) : grid(list);
  return page('activities', `
    <a class="back" href="#/activities?s=performance">← Public Practice</a>
    <section class="ptitle"><h1>${L(esc(w.ko), esc(w.en || w.ko))} <small>${esc(w.year)}</small></h1>${w._e && isAdmin() ? `<a href="#/edit/${enc(w._e.id)}" style="margin-left:auto;margin-right:18px;color:#8A8A8A">${L('고치기', 'Edit')}</a>` : ''}${w.home ? `<a href="${esc(w.home)}" target="_blank" rel="noopener">${L('작업 소개', 'About the work')} ↗</a>` : ''}</section>
    ${stageLine(slug)}${actLine('work~' + slug)}
    ${workHub('work~' + slug, slug)}
    <div class="recs-h"><span class="lab">Presented</span></div>
    <div class="gbar recbar">${pillRow(base, 't', t, [['', 'Latest'], ...visOnly(TYPES.performance).map(([k, , en]) => [k, en]), ['conn', 'Connection']])}<span class="gbr">${conn ? '' : vtog()}${plusOnly(`#/write?kind=practice&sub=performance&work=${enc(slug)}${t && !conn ? '&type=' + t : ''}`)}</span></div>${body}`);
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
      if (p) { seen.add(o); out.push({ key: o, name: lang === 'en' && p.title_en ? p.title_en : p.title || p.title_en || '', href: '#/pj/' + enc(p.id) }); continue; }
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
const topbar = (title, where, ph, plusHref) => `<div class="gtop"><span class="gt">${title}</span><span class="gtr">${searchBox(where, ph)}${isAdmin() && plusHref ? `<a class="plus" href="${plusHref}" aria-label="${/type=piece/.test(plusHref) ? T('작품 더하기', 'Add a work') : T('더하기', 'Add')}">+</a>` : ''}</span></div>`;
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
const workLabel = (k) => { if (k.startsWith('work~')) { const w = workBy(k.slice(5)); return w ? (lang === 'en' && w.en ? w.en : w.ko) : k.slice(5); } const p = (ALL || []).find((x) => x.id === k); return p ? (lang === 'en' && p.title_en ? p.title_en : p.title || p.title_en || '') : k; };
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
  return `<div class="grow" id="${secId('g:' + g.word)}"><span class="gi">${ini ? esc(ini) : ''}</span><div class="gw"><span class="w">${esc(g.disp)}</span>${g.sub2 && g.sub2 !== g.disp ? `<span class="gen">${esc(g.sub2)}</span>` : ''}<span class="au">${esc(g.author)}</span>${notes.length ? `<div class="gnotes">${notes.map((u) => `<a href="${esc(fileUrl(u))}" target="_blank" rel="noopener"><img src="${esc(thumbOf(u) || fileUrl(u))}" alt=""></a>`).join('')}<span class="nl">${L('노트 원본', 'Original note')} · ${esc(originOf(open))}</span></div>` : ''}</div><div class="gvs">${vlines}</div>${wstack(g.ws, (w) => toWork('glossary', w.key))}</div>`;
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
    const en = (vs.find((v) => v.title_en) || {}).title_en || '';
    return { word, vs, ws, latest, en, disp: lang === 'en' && en ? en : word, sub2: lang === 'en' && en ? word : en, author: authorOf(vs[vs.length - 1]) };
  });
  const sqv = SQ.glossary.trim();
  if (sqv) G = G.filter((g) => g.vs.some((v) => hit(v, sqv)));
  let body = '';
  if (f === 'works') {
    const byWork = new Map(); const none = [];
    for (const g of G) for (const v of g.vs) { const ks = worksOf(v.id).map((w) => w.key); if (!ks.length) none.push([g, v]); for (const k of ks) { if (!byWork.has(k)) byWork.set(k, []); byWork.get(k).push([g, v]); } }
    const sec = (id, title, href, pairs) => {
      const m = new Map(); for (const [g, v] of pairs) { if (!m.has(g)) m.set(g, v); }
      const gs = [...m.entries()].sort((x, y) => x[0].disp.localeCompare(y[0].disp, lang));
      return `<section class="wsec2" id="${id}"><h3 class="wbig">${href ? `<a href="${href}">${esc(title)}</a>` : title}<span class="wc">${id === 'w-none' ? '' : esc(workKind(Object.keys(KEYMAP).find((k) => KEYMAP[k] === id) || '')) + ' · '}${gs.length}</span></h3><div class="wwords">${gs.map(([g, v]) => `<button type="button" onclick="gword('${esc(v.id)}','${esc(secId('g:' + g.word))}')"><span class="w">${esc(g.disp)}</span>${g.en && g.en !== g.word ? `<span class="gen">${esc(g.en)}</span>` : ''}</button>`).join('')}</div></section>`;
    };
    const KEYMAP = {}; for (const k of byWork.keys()) KEYMAP[k] = secId(k);
    body = workOrder(byWork.keys()).map((k) => sec(secId(k), workLabel(k), workHref(k), byWork.get(k))).join('');
  } else {
    if (f === 'none') G = G.filter((g) => !g.ws.length);
    if (f === 'abc') G.sort((a, b) => a.disp.localeCompare(b.disp, lang)); else G.sort((a, b) => b.latest.localeCompare(a.latest));
    let last = '';
    body = (f === 'none' ? `<p class="nonehint">${L('아직 어디에도 닿지 않은 말', 'Words not yet tied to anything')}</p>` : '') + G.map((g) => { let ini = ''; if (f === 'abc') { const i = initial(g.disp); if (i !== last) ini = i; last = i; } return glossRow(g, g.vs, ini); }).join('');
  }
  if (q.get('at')) afterWorksScroll(q);
  return page('glossary', `${topbar('CHOREOGRAPHIC VOCABULARY', 'glossary', T('찾기 — 말, 저자, 글', 'Search'), null)}
    <div class="gbar">${pills('#/glossary', f, [['', 'Latest'], ['abc', L('ㄱ–ㅎ', 'A–Z')], ['works', 'Works'], ['none', 'Floating']])}</div>
    ${G.length ? `<div class="glist">${body}</div>` : `<p class="empty">${sqv ? L('찾는 것이 없어요.', 'Nothing found.') : (f === 'none' ? L('떠 있는 것이 없어요.', 'Nothing floating.') : L('아직 없어요.', 'Nothing yet.'))}</p>`}`);
}

// ---------- References ----------
function refCard(e) {
  const t = e.locked ? '' : autoThumb(e);
  const top = e.locked ? `<div class="thumb lock">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</div>` : t ? `<div class="thumb"><img loading="lazy" src="${esc(t)}" alt="">${isVideo(e) ? '<span class="play">▶</span>' : ''}</div>` : `<div class="thumb txt">${(lang === 'en' && e.body_en ? e.body_en : e.body || '') ? `<span>${esc((lang === 'en' && e.body_en ? e.body_en : e.body || '').slice(0, 160))}</span>` : ''}</div>`;
  const pk = isAdmin() && !e.locked ? `<span class="pick${SEL.has(e.id) ? ' on' : ''}" role="checkbox" aria-label="${T('고르기', 'Select')}" onclick="pick(event,'${enc(e.id)}')"></span>` : '';
  const ws = worksOf(e.id);
  const vis = isAdmin() && e.visibility !== '공개' ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : '';
  return `<a class="card${SEL.has(e.id) ? ' sel' : ''}" data-id="${esc(e.id)}" href="#/e/${enc(e.id)}">${pk}${top}<div class="cb"><span class="t">${titleOf(e)}</span>${e.author ? `<span class="au">${esc(e.author)}</span>` : ''}${ws.length ? `<span class="wstack left">${ws.map((w) => `<span class="wpill" onclick="event.preventDefault();event.stopPropagation();location.hash='#/references?f=works&v=${enc(w.key)}'">${esc(w.name)}</span>`).join('')}</span>` : '<span class="wnone">—</span>'}${vis ? `<span class="d">${vis}</span>` : ''}</div></a>`;
}
// 6주제: 처음엔 그냥 넣고, 나중에 고르기(여러 개 가능). 저장은 keywords 칸에 'self,body'처럼
let THEMES = [['self', '나', 'Self'], ['body', '몸', 'Body'], ['dance', '춤', 'Dance'], ['choreo', '안무', 'Choreography'], ['pa', '공연예술', 'Performing arts'], ['time', '동시대', 'Our Time']];
let DESIGN = [['space', '공간', 'Space'], ['costume', '의상', 'Costume'], ['light', '조명', 'Light'], ['object', '오브제', 'Object'], ['sound', '소리', 'Sound']];
const kwOf = (e) => String((e && e.keywords) || '').split(',').map((x) => x.trim()).filter(Boolean);
const themesOf = (e) => kwOf(e).filter((k) => !HIDDEN.has(k) && THEMES.some(([t]) => t === k));
const designOf = (e) => kwOf(e).filter((k) => !HIDDEN.has(k) && DESIGN.some(([t]) => t === k));
const tagsOf = (e) => [...themesOf(e), ...designOf(e)];
// Kinds: 직접 고른 종류만 (링크·이미지는 넣을 때 자동으로 붙는 형식이라 세지 않음)
const KIND_SKIP = ['link', 'image'];
const kindList = () => visOnly(TYPES.reference || []).filter(([k]) => !KIND_SKIP.includes(k));
const kindOf = (e) => (e && e.type && !KIND_SKIP.includes(e.type) && (TYPES.reference || []).some(([k]) => k === e.type) ? e.type : '');
const labOf = (arr, k) => { const x = arr.find(([a]) => a === k); return x ? L(esc(x[1]), esc(x[2])) : ''; };
const refLabels = (e) => [...themesOf(e).map((k) => labOf(THEMES, k)), ...designOf(e).map((k) => labOf(DESIGN, k)), kindOf(e) ? labOf(TYPES.reference, kindOf(e)) : ''].filter(Boolean).join(' · ');
// References 줄: 날짜 | 제목 + 작업 | 세부 라벨 | 보는 사람(로그인했을 때만)
const refRow = (e) => { const ws = worksOf(e.id); return `<a class="arow rrow" href="#/e/${enc(e.id)}"><span class="ad">${esc(e.date || '')}</span><span class="at"><span class="att">${titleOf(e)}</span>${ws.length ? `<span class="av">${ws.map((w) => esc(w.name)).join(' · ')}</span>` : ''}</span><span class="ak">${refLabels(e)}</span><span class="ar">${isAdmin() ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span>` : ''}</span></a>`; };
const rview = (list) => (VIEW === 'list' ? `<div class="alist">${list.map(refRow).join('')}</div>` : `<div class="grid">${list.map(refCard).join('')}</div>`);
async function referencesPage(q) {
  await allLinks(); await works();
  // 한 번에 하나만: 첫 줄(묶음) → 둘째 줄(이름 하나). 묶음은 그 묶음에 놓인 자료만 보여 줌
  let g = q.get('f') || ''; let v = q.get('v') || '';
  if (!g) { if (q.get('w') === 'none') g = 'none'; else if (q.get('w')) { g = 'works'; v = q.get('w'); } else if (q.get('t')) { g = 'themes'; v = q.get('t'); } else if (q.get('d')) { g = 'design'; v = q.get('d'); } }
  let list = (await all()).filter((e) => e.kind === 'reference').sort(sortDate);
  const sqv = SQ.references.trim(); if (sqv) list = list.filter((e) => hit(e, sqv));
  const hw = (e) => worksOf(e.id).length > 0;
  const bar = `<span class="gpills">${[['', 'Latest'], ['works', 'Works'], ['themes', 'Themes'], ['design', 'Materials'], ['kinds', 'Kinds'], ['none', 'Floating']].map(([k, en]) => `<a class="gp${g === k ? ' on' : ''}" href="#/references${k ? '?f=' + k : ''}">${en}</a>`).join('')}</span>`;
  const subRow = (opts) => `<div class="gsub">${opts.map(([k, label, n]) => `<a class="gs${v === k ? ' on' : ''}" href="#/references?f=${g}${v === k ? '' : '&v=' + encodeURIComponent(k)}">${label}<span class="n">${n}</span></a>`).join('')}</div>`;
  let sub = ''; let hint = ''; let shown = list;
  if (g === 'none') {
    shown = list.filter((e) => !hw(e) && !tagsOf(e).length && !kindOf(e));
    hint = `<p class="nonehint">${L('아직 어디에도 닿지 않은 자료', 'References not yet tied to anything')}</p>`;
  } else if (g === 'works') {
    const cnt = new Map(); for (const e of list) for (const x of worksOf(e.id)) cnt.set(x.key, (cnt.get(x.key) || 0) + 1);
    sub = subRow(workOrder(cnt.keys()).map((k) => [k, esc(workLabel(k)), cnt.get(k)]));
    shown = list.filter((e) => (v ? worksOf(e.id).some((x) => x.key === v) : hw(e)));
  } else if (g === 'themes' || g === 'design') {
    const arr = g === 'themes' ? THEMES : DESIGN; const of = g === 'themes' ? themesOf : designOf;
    sub = subRow(visOnly(arr).map(([k, ko, en]) => [k, L(esc(ko), esc(en)), list.filter((e) => of(e).includes(k)).length]));
    shown = list.filter((e) => (v ? of(e).includes(v) : of(e).length));
  } else if (g === 'kinds') {
    // 쓸 때 고른 형태(책·글, 개념 …)를 그대로 보여 줌
    const ks = kindList();
    sub = subRow(ks.map(([k, ko, en]) => [k, L(esc(ko), esc(en)), list.filter((e) => kindOf(e) === k).length]).filter((x) => x[2]));
    shown = list.filter((e) => (v ? kindOf(e) === v : kindOf(e)));
  }
  const empty = `<p class="empty">${sqv ? L('찾는 것이 없어요.', 'Nothing found.') : g === 'none' ? L('떠 있는 것이 없어요.', 'Nothing floating.') : L('아직 없어요.', 'Nothing yet.')}</p>`;
  return page('references', `${topbar('REFERENCES', 'references', T('찾기 — 제목, 저자, 메모', 'Search'), null)}
    <div class="gbar">${bar}${vtog()}</div>${sub}${shown.length ? hint : ''}
    ${shown.length ? rview(shown) : empty}`);
}



// 열람 신청: 메일(내용 미리 채움) · 인스타 DM(기록 주소 복사). 메일 주소는 화면에 드러내지 않음
const reqBtns = (e) => `<span class="reqbtns"><button type="button" class="btn ghost" onclick="reqMail(${e ? `'${enc(e.id)}'` : ''})">${L('메일로 신청', 'Request by email')}</button><button type="button" class="btn ghost" onclick="reqDm(${e ? `'${enc(e.id)}'` : ''})">${L('인스타 DM', 'Instagram DM')}</button></span>`;
const reqUrl = (id) => location.origin + location.pathname + (id ? '#/e/' + id : '');
window.reqMail = (id) => {
  const to = ['hwang.soohyun', 'gmail.com'].join('@');
  const e = id && (ALL || []).find((x) => enc(x.id) === id);
  const subj = T('[열람 신청] ', '[Access request] ') + (e ? (e.title || '') : 'un/archive');
  const body = T(`기록: ${reqUrl(id)}\n이름:\n소속:\n목적:\n기간: 1개월 / 3개월 / 6개월\n`, `Record: ${reqUrl(id)}\nName:\nAffiliation:\nPurpose:\nPeriod: 1 / 3 / 6 months\n`);
  location.href = `mailto:${to}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
};
window.reqDm = async (id) => {
  try { await navigator.clipboard.writeText(reqUrl(id)); toast(L('기록 주소를 복사했어요. DM에 붙여 넣어 주세요.', 'Link copied. Paste it in the DM.')); } catch {}
  window.open('https://ig.me/m/shh_works', '_blank', 'noopener');
};
async function accessPage() {
  if (isAdmin()) {
    return page('access', `<div class="access">
      <p>${L('로그인되어 있어요. 나만 보기·협업자·열람 신청 기록까지 모두 보여요.', 'You are logged in. All records, including private ones, are visible.')}</p>
      <p><a class="btn ghost" href="#/settings">${L('설정 · 백업', 'Settings · Backup')}</a> <button class="btn ghost" onclick="logout()">${L('로그아웃', 'Log out')}</button></p>
      <p id="msg" class="ok"></p></div>`);
  }
  return page('access', `<div class="access">
    <p>${L('공개된 기록은 누구나 볼 수 있어요. ‘열람 신청’ 표시가 있는 기록은 연구 목적으로 신청하면 1·3·6개월 동안 볼 수 있어요.', 'Public records are open to all. Records marked “On request” can be opened for research for 1, 3 or 6 months.')}</p>
    <p>${L('보고 싶은 기록, 기간, 목적을 함께 적어 주세요.', 'Tell me which records, for how long, and why.')}</p>
    <p>${reqBtns()}</p>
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
  if (!isAdmin() || !['draft', 'score', 'text'].includes(e.type)) return '';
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
  if (e.kind === 'practice' && e.sub !== 'performance' && !e.work && !e.locked) return activityPage(e);
  const sec = { question: 'questions', research: 'projects', practice: 'activities', term: 'glossary', reference: 'references' }[e.kind] || '';
  let backHref = '#/' + sec; let backLabel = { questions: 'Questions', projects: 'Artistic Research', activities: 'Public Practice', glossary: 'Choreographic Vocabulary', references: 'References' }[sec] || '';
  const pj = e.kind === 'research' && e.project ? projOf(e.project) : null;
  if (pj) { backHref = '#/pj/' + enc(pj.id); backLabel = titleOf(pj); }
  else if (e.kind === 'research') { backHref = '#/projects?s=fragments'; backLabel = 'Floating'; }
  else if (e.kind === 'practice' && e.work && (ALL || []).some((x) => x.id === e.work && !isPiece(x))) { const pa = ALL.find((x) => x.id === e.work); backHref = '#/e/' + enc(pa.id); backLabel = titleOf(pa); }
  else if (e.kind === 'practice' && e.work) { backHref = '#/p/' + enc(e.work); backLabel = workName(e.work); }
  else if (e.kind === 'practice' && e.sub) { const a = ACTS.find((x) => x[2].includes(e.sub)); if (a) { backHref = '#/activities?s=' + a[0]; backLabel = a[1]; } }
  else if (e.kind === 'question' && e.sub) { backHref = '#/questions?s=' + e.sub; backLabel = threadName(e.sub); }
  const edit = (isAdmin() ? `<span class="vis">${L(esc(e.visibility), esc(VIS_EN[e.visibility] || ''))}</span><button type="button" class="mvbtn" onclick="SEL.clear();SEL.add('${esc(e.id)}');MV.menu='';wlinkOpen()">${L('정리', 'Sort')}</button><a href="#/edit/${enc(e.id)}">${L('고치기', 'Edit')}</a>` : '');
  const head = `<section class="crumb"><div class="l"><a href="${backHref}">← ${backLabel}</a><span>/</span><span class="lab" style="font-size:13px">${esc(typeEn(e.type))}</span></div><div class="r">${edit}</div></section>
    <section class="dtitle${e.kind === 'question' ? ' dq' : ''}"><h1>${titleOf(e)}</h1><span>${e.kind === 'question' ? '' : esc(typeEn(e.type))}${e.date ? (e.kind === 'question' ? '' : ' · ') + esc(e.date) : ''}${e.kind === 'question' ? qWorks(e) : ''}</span></section>`;
  if (e.locked) {
    return page(sec, head + (e.preview ? `<section class="tzbig">${teaser(e)}</section>` : '') + `<div class="locked-note"><p>${e.visibility === '열람 신청' ? L('열람 신청으로 볼 수 있는 기록이에요.', 'This record is available on request.') : L(`이 기록은 ‘${esc(e.visibility)}’로 두었어요.`, `This record is “${esc(VIS_EN[e.visibility] || e.visibility)}”.`)}</p>${e.visibility === '열람 신청' ? reqBtns(e) : ''}</div>`);
  }
  const tzHtml = e.preview ? `<section class="tzbig">${teaser(e)}<span class="tzcap">${L('미리보기', 'Preview')}</span></section>` : '';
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
  return page(sec, head + tzHtml + media + notesSec + scoreBox + `<section class="dbody"><div><div class="sec-h" style="margin-bottom:16px"><span>Details</span></div><div class="det">${det}${links}</div></div>${text}</section>
    ${await revSection(e)}<section class="sec"><div class="sec-h"><span>Connections</span></div>${await linksList(e.id)}</section>${pn}`);
}

// ---------- 글쓰기 ----------
let FORM = null; // 쓰는 중인 값
function chips(name, opts, cur, onchange) {
  return `<div class="chips">${opts.map(([k, ko, en]) => `<label><input type="radio" name="${name}" value="${k}" ${k === cur ? 'checked' : ''} onchange="${onchange}('${k}')">${ko} ${en === ko ? '' : esc(en)}</label>`).join('')}</div>`;
}
function typeListFor(f) { const l = f.kind === 'practice' ? (f.sub === 'performance' ? TYPES.performance : TYPES.practice) : f.kind === 'project' ? [] : TYPES[f.kind] || []; return visOnly(l).length ? visOnly(l).concat(l.filter(([k]) => HIDDEN.has(k) && k === f.type)) : l; }

// 질문: 어느 작업에 닿는지 알약으로 바로 고르기(여러 개). 안 고르면 Floating
function wpickField(f, ws) {
  const pj = (ALL || []).filter((x) => x.kind === 'project').sort(sortDate).map((p) => ['' + p.id, p.title || p.title_en || '']);
  const wk = [...(ws || [])].sort((a, b) => String(b.year || '').localeCompare(String(a.year || ''))).map((w) => ['work~' + w.slug, lang === 'en' && w.en ? w.en : w.ko]);
  const on = new Set(f.links.map((l) => l.id));
  const pill = ([k, label]) => `<button type="button" class="wp${on.has(k) ? ' on' : ''}" data-k="${esc(k)}" data-l="${esc(label)}" onclick="F.wtog(this)">${esc(label)}</button>`;
  return `<div class="f"><span class="lab">Works</span><div class="wpk">${pj.map(pill).join('')}${pj.length ? '<span class="wpdiv"></span>' : ''}${wk.map(pill).join('')}</div><span class="hint">${L('안 고르면 Floating에 남아요', 'Leave empty to keep it Floating')}</span></div>`;
}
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
    // 작업 페이지에서 쓰면 그 작업에 바로 연결
    if (!id && q.get('w') && !links.some((l) => l.id === q.get('w'))) links.push({ id: q.get('w'), label: workLabel(q.get('w')) });
    FORM = { ...e, files: (e.fileList || []).join('\n'), links, _for: id || 'new:' + q.toString(), _ctx: !id && !!q.get('kind'), _id: id || null };
    if (FORM.type === 'piece') { if (!id) FORM.visibility = '공개'; } else if (!typeListFor(FORM).some(([k]) => k === FORM.type)) FORM.type = (typeListFor(FORM)[0] || [''])[0];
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
  // 라벨: 설정 › Labels에 있는 이름 중 하나 (다시 누르면 빼기)
  const labelField = f.kind === 'practice' && f.type !== 'piece' ? `<div class="f"><span class="lab">${L('라벨', 'Label')}</span><span class="wpicks">${Object.keys(NOTE_EN).filter((k) => !HIDDEN.has(k) || k === f.original).map((k) => `<button type="button" class="wpick${f.original === k ? ' on' : ''}" data-k="${esc(k)}" onclick="F.set('original',FORM.original===this.dataset.k?'':this.dataset.k);F.rerender()">${L(esc(k), esc(NOTE_EN[k] || k))}</button>`).join('')}</span></div>` : '';
  const subField = subOpts ? `<div class="f"><span class="lab">${f.kind === 'question' ? 'Thread' : f.kind === 'term' ? 'Who' : f.kind === 'reference' ? 'Why' : f.kind === 'project' ? 'Status' : 'Where'}</span>${chips('sub', subOpts, f.sub, 'F.sub')}</div>` : '';
  const workField = f.kind === 'practice' && f.sub === 'performance' ? `<div class="f"><label class="lab" for="work">${L('작품', 'Work')}</label><select id="work" class="in" onchange="F.set('work',this.value)"><option value="">${T('작품 고르기', 'Choose a work')}</option>${ws.map((w) => `<option value="${esc(w.slug)}" ${w.slug === f.work ? 'selected' : ''}>${esc(w.ko)} · ${esc(w.en || '')}</option>`).join('')}</select></div>` : '';
  const where = f._ctx
    ? `<div class="ctx"><span>${ctxLine.join(' <span class="g">›</span> ')}</span><button type="button" onclick="F.open()">${L('바꾸기', 'Change')}</button></div>`
    : `<div class="f"><span class="lab">Menu</span>${chips('kind', menuOpts, f.kind, 'F.kind')}</div>${subField}${labelField}${projField}${workField}`;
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
  if (f.type === 'piece') {
    return page('activities', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${id ? L('작품 고치기', 'Edit work') : L('작품 더하기', 'Add a work')}</h1><a href="${id ? '#/p/' + enc(id) : 'javascript:history.back()'}" style="color:#8A8A8A">${L('취소', 'Cancel')}</a></section>
    <form class="write" onsubmit="F.save(event)">
      <div class="f"><span class="lab">${L('작품 이름', 'Title')}</span><div class="two"><input class="in" aria-label="작품 이름" value="${esc(f.title || '')}" oninput="F.set('title',this.value)" placeholder="${T('예: For it to end', 'Title')}" required><input class="in" aria-label="Title in English" value="${esc(f.title_en || '')}" oninput="F.set('title_en',this.value)" placeholder="English (optional)"></div><span class="hint">${L('홈페이지 이력과 이름이 같으면 공연·레지던시 이력이 이 작품에 저절로 모여요', 'Matching history items gather under this work')}</span></div>
      <div class="f"><label class="lab" for="date">${L('초연', 'Premiere')}</label><input id="date" class="in" style="max-width:220px" value="${esc(f.date || '')}" oninput="F.set('date',this.value)" placeholder="2015.01.05"></div>
      <div class="f"><label class="lab" for="venue">${L('장소', 'Venue')}</label><input id="venue" class="in" value="${esc(f.keywords || '')}" oninput="F.set('keywords',this.value)" placeholder="${T('예: ST Spot, 요코하마', 'Venue')}"></div>
      ${filesField.replace(L('사진·드로잉·녹음·PDF를 여기에 끌어다 놓거나 눌러서 고르기 (여러 개 한 번에)', 'Drop photos, drawings, audio or PDFs here, or click to choose (several at once)'), L('작품 사진을 끌어다 놓거나 눌러서 고르기 (첫 장이 카드 사진)', 'Drop photos (the first one is the card image)'))}
      <div class="f"><label class="lab" for="href">${L('작업 소개 링크', 'Link')}</label><input id="href" class="in" value="${esc(f.href || '')}" oninput="F.set('href',this.value)" placeholder="${T('홈페이지 작품 페이지 주소 (선택)', 'Work page URL (optional)')}"></div>
      <div class="f bigf"><span class="lab">${L('소개 (선택)', 'About (optional)')}</span><div class="two"><textarea class="in" rows="4" oninput="F.set('body',this.value)">${esc(f.body || '')}</textarea><textarea class="in" rows="4" placeholder="English (optional)" oninput="F.set('body_en',this.value)">${esc(f.body_en || '')}</textarea></div></div>
      <div class="f"><span class="lab">Visibility</span>${vis}</div>
      <div class="actions"><button class="btn" type="submit">${L('저장', 'Save')}</button><span id="msg" class="msg"></span>${id ? `<button class="btn danger" type="button" onclick="F.del()">${L('작품 지우기', 'Delete work')}</button>` : ''}</div>
    </form>`);
  }
  return page('', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${id ? L('기록 고치기', 'Edit record') : L('새 기록 쓰기', 'New record')}</h1><a href="${id ? '#/e/' + enc(id) : 'javascript:history.back()'}" style="color:#8A8A8A">${L('취소', 'Cancel')}</a></section>
    
    <form class="write" onsubmit="F.save(event)">
      ${where}
      ${typeField}
      <div class="f"><span class="lab">${f.kind === 'question' ? L('질문', 'Question') : 'Title'}</span><div class="two">${f.kind === 'question' && !f.id ? `<textarea class="in qarea" aria-label="질문" rows="3" oninput="F.set('title',this.value)" placeholder="${T('질문을 쓰세요. 여러 줄을 쓰면 줄마다 질문이 되고 한 묶음으로 저장돼요.', 'Write a question. Several lines become one bundle.')}" required>${esc(f.title || '')}</textarea>` : `<input class="in" aria-label="제목" value="${esc(f.title || '')}" oninput="F.set('title',this.value)" placeholder="${f.kind === 'question' ? T('질문 한 줄', 'One question') : '제목'}" required>`}<input class="in" aria-label="Title in English" value="${esc(f.title_en || '')}" oninput="F.set('title_en',this.value)" placeholder="English (optional)"></div></div>
      ${authorField}
      ${f.kind === 'term' ? originField : `<div class="f"><label class="lab" for="date">Date</label><input id="date" class="in" style="max-width:220px" value="${esc(f.date || '')}" oninput="F.set('date',this.value)" placeholder="2026.11.29"></div>`}
      ${f.kind === 'question' ? wpickField(f, ws) : ''}
      ${f.kind === 'question' ? noteField : ''}
      ${f.kind === 'term' ? '' : filesField}
      ${['rvideo', 'video'].includes(f.type) ? `<div class="f"><span class="lab">${L('미리보기 (3~5초)', 'Preview (3–5 s)')}</span>${f.preview ? `<div class="tzform">${teaser(f)}<button type="button" class="btn ghost" onclick="F.prevDel()">${L('빼기', 'Remove')}</button></div>` : `<label class="drop"><input type="file" accept="video/*" hidden onchange="F.prevUp(this.files)">${L('짧게 자른 영상을 골라 주세요 (10MB까지). 소리 없이 반복되고, 위에 이름이 표시돼요.', 'Choose a short clip (up to 10MB). Plays muted on loop with your name over it.')}</label>`}<span class="hint">${L('전체 영상은 Files에 링크로 넣고, 공개 범위를 “열람 신청”으로 두면 미리보기만 보여요.', 'Put the full video as a link and set visibility to “On request”: only the preview is shown.')}</span><span id="upmsg3" class="msg"></span></div>` : ''}
      ${['term', 'question'].includes(f.kind) ? '' : `<div class="f"><span class="lab">Size</span><div class="szrows"><div><span class="szl">${L('기록 페이지', 'Record page')}</span>${chips('szd', SIZES, sizeOf(f).d, 'F.szd')}</div><div><span class="szl">${L('첫 화면', 'Home')}</span>${chips('szh', SIZES, sizeOf(f).h, 'F.szh')}<label class="pin"><input type="checkbox" ${sizeOf(f).pin ? 'checked' : ''} onchange="F.pin(this.checked)">${L('첫 화면에 올리기', 'Show on home')}</label></div></div></div>`}
      ${scoreField}
      <div class="f bigf"><span class="lab">${f.kind === 'question' ? L('덧붙인 글 (선택)', 'Note (optional)') : 'Text'} <button type="button" class="bigbtn" onclick="bigWrite(this)">${L('⤢ 크게 쓰기', '⤢ Expand')}</button><button type="button" class="bigbtn" onclick="F.tr(this)">${L('EN 자동 번역', 'Auto-translate EN')}</button></span><div class="two"><textarea class="in" rows="7" aria-label="본문" oninput="F.set('body',this.value)">${esc(f.body || '')}</textarea><textarea class="in" rows="7" aria-label="Text in English" placeholder="English (optional)" oninput="F.set('body_en',this.value)">${esc(f.body_en || '')}</textarea></div><span class="hint">${L('짧은 글은 두 언어를 함께 적어요. 긴 글의 영어판은 기록을 따로 만들어 연결해요', 'Write short texts in both languages. For long texts, add the English version as a separate record and connect it')}</span></div>
      ${['term', 'question'].includes(f.kind) ? `<div class="f"><span class="lab">${L('연결된 작업', 'Works')}</span>${conn}<span class="hint">${L('작품이나 프로젝트 이름으로 찾기', 'Search works or projects')}</span></div>` : ''}
      ${f.kind === 'reference' ? `<div class="f"><span class="lab">Themes · Materials</span><div class="chips">${visOnly(THEMES).map(([k, ko, en]) => `<button type="button" class="chip${themesOf(f).includes(k) ? ' on' : ''}" onclick="fTheme(this,'${k}')">${L(ko, en)}</button>`).join('')}<span class="thdiv"></span>${visOnly(DESIGN).map(([k, ko, en]) => `<button type="button" class="chip${designOf(f).includes(k) ? ' on' : ''}" onclick="fTheme(this,'${k}')">${L(ko, en)}</button>`).join('')}</div><span class="hint">${L('선택 · 여러 개 가능 · 나중에 골라도 돼요', 'Optional · several allowed')}</span></div>` : ''}<div class="f"><span class="lab">Visibility</span>${vis}</div>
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
  wtog(b) { const k = b.dataset.k; const i = FORM.links.findIndex((l) => l.id === k); if (i >= 0) FORM.links.splice(i, 1); else FORM.links.push({ id: k, label: b.dataset.l }); F.rerender(); },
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
  async prevUp(list) {
    const f = (list || [])[0]; if (!f) return; const msg = document.getElementById('upmsg3');
    if (!/^video\//.test(f.type)) { msg.textContent = T('영상 파일을 골라 주세요.', 'Please choose a video file.'); return; }
    if (f.size > 10 * 1024 * 1024) { msg.textContent = T('10MB보다 커요. 3~5초로 더 짧게 잘라 주세요.', 'Larger than 10MB — please trim it shorter.'); return; }
    msg.textContent = T('올리는 중…', 'Uploading…');
    try { const r = await fetch(API + '/upload?name=' + encodeURIComponent(f.name), { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': f.type }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); FORM.preview = j.ref; F.rerender(); }
    catch (err) { msg.textContent = T('올리지 못했어요: ', 'Upload failed: ') + (err.message || err); }
  },
  prevDel() { FORM.preview = null; F.rerender(); },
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
      const texts = await trTexts(pairs.map(([k]) => f[k]), ctl.signal);
      clearTimeout(tm); if (!texts) return 0;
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
  // 여러 줄 질문 = 한 묶음(같은 날짜): 첫 줄이 큰 질문, 다음 줄들이 이어진 질문
  async saveBundle(msg) {
    const f = FORM; const items = parseQs(f.title); const d = f.date || today();
    try {
      let i = 0;
      for (const x of items) {
        let en = null; try { const t = await trTexts([x.t]); en = t && t[0] ? t[0] : null; } catch {}
        const r = await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'question', type: 'question', sub: '', title: x.t, title_en: en, date: d, files: '[]', visibility: f.visibility || '나만 보기' }) });
        const ls = (f.links || []).filter((l) => l.id).map((l) => ({ id: l.id }));
        if (ls.length) await api('/entries/' + enc(r.id) + '/links', { method: 'PUT', body: JSON.stringify({ items: ls }) });
        msg.textContent = `${++i} / ${items.length}`;
      }
      FORM = null; refresh(); location.hash = '#/questions';
    } catch (e) { msg.textContent = T('저장하지 못했어요: ', 'Could not save: ') + (e.message || e); }
  },
  async save(ev) {
    ev.preventDefault();
    const msg = document.getElementById('msg'); msg.className = 'msg'; msg.textContent = T('저장하는 중…', 'Saving…');
    const f = FORM;
    if (f.kind === 'question' && !f.id && parseQs(f.title).length > 1) return F.saveBundle(msg);
    const files = String(f.files || '').split('\n').map((s) => s.trim()).filter(Boolean);
    await F.fillEn(true);
    const body = { kind: f.kind, sub: f.kind === 'research' ? null : f.sub || null, work: f.kind === 'practice' ? f.work || null : null, project: f.kind === 'research' ? f.project || null : null, type: f.kind === 'project' ? 'project' : f.type || null, title: f.title || '', title_en: f.title_en || null, body: f.body || '', body_en: f.body_en || null, date: f.kind === 'term' ? f.origin || today() : f.date || today(), files: JSON.stringify(files), href: f.type === 'piece' ? f.href || null : f.kind === 'reference' && f.href && !files.length ? f.href : files[0] || null, keywords: f.type === 'piece' ? f.keywords || null : f.keywords || null, thumb: f.kind === 'reference' ? f.thumb || null : null, author: ['term', 'reference'].includes(f.kind) ? (f.author || '').trim() || null : f.author || null, origin: f.kind === 'term' ? f.origin || today() : f.origin || null, origin_files: f.origin_files || null, preview: ['rvideo', 'video'].includes(f.type) ? f.preview || null : null, rights: f.rights || null, score: ['score', 'task'].includes(f.type) ? f.score || null : null, score_en: ['score', 'task'].includes(f.type) ? f.score_en || null : null, follow: null, size: f.size || null, original: f.kind === 'practice' && f.type !== 'piece' ? f.original || null : undefined, visibility: f.visibility || '나만 보기' };
    if (body.kind === 'practice' && body.sub === 'performance' && !body.work && body.type !== 'piece') { msg.textContent = T('공연이면 작품을 골라 주세요.', 'Please choose the work.'); return; }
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

// ---------- 설정: 분류 목록을 화면에서 고치기 (서버 settings에 저장) ----------
// 항목 = [key, 한국어, English, 숨김]. key는 바뀌지 않아서, 이름을 바꿔도 이미 분류된 자료는 그대로 따라감
// 첫 화면 소개 글: 설정에서 그때그때 고침 (비워 두면 처음 문장)
const INTRO0 = { ko: '극장의 시각 중심 관람을 흔들고, 몸 감각의 공동성을 실험해 온 과정의 기록. 공개된 결과는 홈페이지에, 그 뒤의 과정은 여기에.', en: 'A record of processes that unsettle the visual regime of the theatre and test a shared sense of the body. Finished works live on the homepage; what lies behind them lives here.' };
const introText = () => { const o = (SETTINGS && SETTINGS.intro) || {}; return L(esc(o.ko || INTRO0.ko), esc(o.en || o.ko || INTRO0.en)); };

// 번역 전에 작품·프로젝트 이름을 내가 정한 영어 이름으로 먼저 바꿔 둠 (예: 히히히스토리 → hihihistory)
function nameMap() {
  const m = [];
  for (const w of WORKS || []) if (w.ko && w.en && w.ko !== w.en) m.push([w.ko, w.en]);
  for (const p of ALL || []) if (p.kind === 'project' && p.title && p.title_en && p.title !== p.title_en) m.push([p.title, p.title_en]);
  return m.sort((a, b) => b[0].length - a[0].length);
}
async function trTexts(texts, signal) {
  const nm = nameMap();
  const pre = texts.map((t) => nm.reduce((acc, [ko, en]) => acc.split(ko).join(en), String(t || '')));
  const r = await fetch(API + '/translate', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ texts: pre }) });
  if (!r.ok) return null;
  const out = (await r.json()).texts || [];
  // 이름만 있는 칸은 번역 없이 그대로
  return out.map((t, i) => (nm.some(([, en]) => en === pre[i].trim()) ? pre[i].trim() : t));
}
const SETGROUPS = [
  ['process', 'Process', 'Artistic Research › 프로젝트 › Process', () => TYPES.research.filter(([k]) => k !== 'task'), 'Artistic Research'],
  ['practice', 'Categories', 'Public Practice 칸 (Performances 다음)', () => PRACT0, 'Public Practice'],
  ['presented', 'Presented', 'Public Practice › 작품 › Presented', () => TYPES.performance],
  ['activity', 'Activity records', 'Public Practice › 워크숍·토크 등 › 기록 칸', () => TYPES.practice],
  ['labels', 'Labels', '목록·작품 이력의 이름표 (한국어 → English)', () => Object.entries(NOTE_EN).map(([k, en]) => [k, k, en])],
  ['themes', 'Themes', 'References › Themes', () => THEMES, 'References'],
  ['design', 'Materials', 'References › Materials (재료)', () => DESIGN],
];
// Public Practice 칸: 기본 칸은 원래 묶음(sub)을 그대로, 새로 만든 칸은 자기 이름이 곧 묶음
const PRACT0 = [['exhibition', '전시', 'Exhibitions'], ['workshop', '워크숍', 'Workshops'], ['residency', '개발', 'Development'], ['talk', '토크', 'Talks'], ['writing', '글', 'Writings'], ['film', '영상', 'Films']];
const PRACT_SUBS = { exhibition: [['pr-exhibition', 'Exhibitions']], workshop: [['workshop', 'Workshops']], residency: [['residency', 'Residencies'], ['lab', 'Labs']], talk: [['lecture', 'Talks']], writing: [['text', 'Writings'], ['publication', 'Publications']], film: [['film', 'Films']] };
let SETTINGS = {}; let HIDDEN = new Set();
function applySettings(o) {
  SETTINGS = o || {}; HIDDEN = new Set();
  const take = (k) => (Array.isArray(SETTINGS[k]) ? SETTINGS[k].filter((x) => Array.isArray(x) && x[0]) : null);
  const vis = (list) => { for (const x of list) if (x[3]) HIDDEN.add(x[0]); return list.map(([k, ko, en]) => [k, ko || k, en || ko || k]); };
  const th = take('themes'); if (th) THEMES = vis(th);
  const de = take('design'); if (de) DESIGN = vis(de);
  const pr = take('process'); if (pr) TYPES.research = [...vis(pr), ['task', '태스크', 'Task']];
  const pe = take('presented'); if (pe) TYPES.performance = vis(pe);
  const ac = take('activity'); if (ac) TYPES.practice = vis(ac);
  let pr2 = take('practice');
  if (pr2) { pr2 = pr2.map((x) => (x[0] === 'residency' && /Labs/.test(x[2] || '') ? ['residency', '개발', 'Development', x[3]] : x[0] === 'film' && x[1] === '필름' ? ['film', '영상', x[2], x[3]] : x)); if (!pr2.some((x) => x[0] === 'exhibition')) pr2.unshift(['exhibition', '전시', 'Exhibitions', false]); }
  if (pr2) {
    const items = vis(pr2).filter(([k]) => !HIDDEN.has(k));
    ACTS.splice(1, ACTS.length - 1, ...items.map(([k, ko, en]) => [k, en, (PRACT_SUBS[k] || [[k]]).map(([sub]) => sub), ko]));
    ACT_SUBS.splice(1, ACT_SUBS.length - 1, ...items.flatMap(([k, ko, en]) => (PRACT_SUBS[k] || [[k, en]]).map(([sub, lab]) => [sub, PRACT_SUBS[k] ? lab : en])));
    for (const [k, ko, en] of vis(pr2)) if (!PRACT_SUBS[k]) { SUB_EN[k] = en.replace(/s$/, ''); if (!SUBS.some(([x]) => x === k)) SUBS.push([k, ko, en]); }
  }
  const lb = take('labels'); if (lb) for (const [k, , en] of lb) if (en) NOTE_EN[k] = en;
  reTypes();
}
const visOnly = (list) => list.filter(([k]) => !HIDDEN.has(k));
async function loadSettings() { try { applySettings(await fetch(API + '/settings', { cache: 'no-cache' }).then((r) => r.json())); } catch {} }
let SG = null; // 고치는 중인 사본
async function settingsPage() {
  if (!isAdmin()) return page('access', `<p class="empty" style="padding-top:40px">${L('로그인이 필요해요.', 'Please log in.')}</p>`);
  await all(); await works(); const nu = new Set(); const nleft = (await news()).filter((x) => { const r = newsRecOf(x, nu); if (r) nu.add(r.id); return !r; }).length;
  if (!SG) { SG = Object.fromEntries(SETGROUPS.map(([k, , , get]) => [k, (Array.isArray(SETTINGS[k]) ? SETTINGS[k] : get().map(([a, b, c]) => [a, b, c, false])).map((x) => [...x])])); const io = SETTINGS.intro || {}; SG.intro = { ko: io.ko || INTRO0.ko, en: io.en || INTRO0.en }; SG.wm = SETTINGS.watermark || '© Hwang Soo Hyun'; }
  const item = (g, x, i, n) => `<div class="sitem${x[3] ? ' hid' : ''}"><input class="in" value="${esc(x[1] || '')}" oninput="SG.${g}[${i}][1]=this.value" aria-label="한국어"><input class="in sen" value="${esc(x[2] || '')}" oninput="SG.${g}[${i}][2]=this.value" aria-label="English"><span class="sbtn"><button type="button" ${i ? '' : 'disabled'} onclick="sMove('${g}',${i},-1)" aria-label="${T('앞으로', 'Earlier')}">←</button><button type="button" ${i < n - 1 ? '' : 'disabled'} onclick="sMove('${g}',${i},1)" aria-label="${T('뒤로', 'Later')}">→</button><button type="button" onclick="sHide('${g}',${i})">${x[3] ? L('보이기', 'Show') : L('숨기기', 'Hide')}</button></span></div>`;
  const groups = SETGROUPS.map(([k, name, where, , menu]) => `${menu ? `<h2 class="smenu">${menu}</h2>` : ''}<section class="sgrp"><div class="hh"><span class="lab">${name}</span><span class="muted" style="font-size:12px">${where}</span></div><div class="sitems">${SG[k].map((x, i) => item(k, x, i, SG[k].length)).join('')}<button type="button" class="sadd" onclick="sAdd('${k}')">+ ${L('더하기', 'Add')}</button></div></section>`).join('');
  return page('access', `
    <section class="ptitle" style="padding-top:28px"><h1 style="font-size:28px">${L('설정', 'Settings')}</h1></section>
    <p class="nonehint">${L('이름을 바꿔도 이미 분류된 자료는 그대로 따라가요. 숨기면 고르는 목록에서만 빠지고 자료와 분류는 남아요.', 'Renaming keeps existing items. Hidden items disappear from pickers only.')}</p>
    <h2 class="smenu">Home</h2>
    <section class="sgrp"><div class="hh"><span class="lab">${L('소개 글', 'Intro')}</span><span class="muted" style="font-size:12px">${L('첫 화면 이름 아래', 'Under the name on the home page')}</span></div>
      <div class="two" style="padding:12px 0 4px"><textarea class="in" rows="3" oninput="SG.intro.ko=this.value">${esc(SG.intro.ko)}</textarea><textarea class="in" rows="3" oninput="SG.intro.en=this.value">${esc(SG.intro.en)}</textarea></div>
      <div class="f" style="padding:8px 0 4px"><span class="lab">${L('영상 위 이름 표시', 'Watermark')}</span><input class="in" style="max-width:320px" value="${esc(SG.wm)}" oninput="SG.wm=this.value"></div></section>
    ${groups}
    <div class="actions"><button class="btn" type="button" onclick="sSave()">${L('저장', 'Save')}</button><span id="smsg" class="msg"></span></div>
    <h2 class="smenu" style="margin-top:56px">News</h2>
    <section class="sgrp"><div class="hh"><span class="lab">${L('뉴스 가져오기', 'Import news')}</span><span class="muted" style="font-size:12px">${L('홈페이지 뉴스 → Public Practice 기록 (공개)', 'Homepage news → Public Practice records')}</span></div>
      <div class="bkrow">${nleft ? `<button class="btn ghost" type="button" onclick="newsImport(this)">${L(`뉴스 ${nleft}개 가져오기`, `Import ${nleft} items`)}</button>` : `<span class="muted">${L('모두 가져왔어요.', 'All imported.')}</span>`}<span id="nimsg" class="msg"></span></div></section>
    <h2 class="smenu" style="margin-top:56px">Backup</h2>
    <section class="sgrp"><div class="hh"><span class="lab">Backup</span><span class="muted" style="font-size:12px">${L('한 달에 한 번 자동으로도 저장돼요', 'Also saved automatically once a month')}</span></div>
      <div class="bkrow"><button class="btn ghost" type="button" onclick="bkNow()">${L('지금 백업하기', 'Back up now')}</button><button class="btn ghost" type="button" onclick="exportAll()">${L('글 전체 내려받기 (JSON)', 'Download all records (JSON)')}</button><button class="btn ghost" type="button" onclick="exportZip()">${L('파일까지 모두 내려받기 (ZIP)', 'Download everything with files (ZIP)')}</button><span id="msg" class="ok"></span></div>
      <div id="bklist" class="bklist"></div></section>`);
}
window.sMove = async (g, i, d) => { const a = SG[g]; const j = i + d; [a[i], a[j]] = [a[j], a[i]]; await route(); sSave(); };
window.sHide = async (g, i) => { SG[g][i][3] = !SG[g][i][3]; await route(); sSave(); };
window.sAdd = (g) => { SG[g].push([g.slice(0, 2) + '-' + Math.random().toString(36).slice(2, 7), '', '', false]); route().then(() => { const ins = document.querySelectorAll('.sgrp .sitems'); const box = ins[SETGROUPS.findIndex(([k]) => k === g)]; box?.querySelectorAll('.sitem input')[box.querySelectorAll('.sitem input').length - 2]?.focus(); }); };
window.sSave = async () => {
  const m = document.getElementById('smsg');
  try {
    const body = Object.fromEntries(Object.entries(SG).filter(([k]) => k !== 'intro' && k !== 'wm').map(([k, list]) => [k, list.filter((x) => (x[1] || x[2] || '').trim()).map(([a, b, c, h]) => [k === 'labels' && /^la-/.test(a) ? (b || '').trim() : a, (b || '').trim(), (c || '').trim(), !!h])]));
    // 영어 칸이 비어 있으면 저장할 때 자동 번역
    const miss = []; for (const [k, list] of Object.entries(body)) if (k !== 'labels') list.forEach((x) => { if (x[1] && !x[2]) miss.push(x); });
    if (miss.length) { m.textContent = T('영어 칸을 채우는 중…', 'Filling English…'); try { const out = await trTexts(miss.map((x) => x[1])); if (out) miss.forEach((x, i) => { if (out[i]) x[2] = String(out[i]).replace(/^./, (c) => c.toUpperCase()); }); } catch {} }
    body.intro = { ko: (SG.intro.ko || '').trim(), en: (SG.intro.en || '').trim() }; body.watermark = (SG.wm || '').trim() || '© Hwang Soo Hyun';
    await api('/settings', { method: 'PUT', body: JSON.stringify(body) });
    applySettings(body); SG = null; await route(); toast(L('설정을 저장했어요.', 'Settings saved.'));
  } catch (err) { m.textContent = err.message; }
};
async function bkList() {
  const el = document.getElementById('bklist'); if (!el) return;
  try { const xs = await api('/backups'); el.innerHTML = xs.length ? xs.map((x) => `<a href="${fileUrl('r2:' + x.key)}" download>${esc(x.key.replace('backups/', '').replace('.json', ''))}<span class="n">${Math.max(1, Math.round(x.size / 1024))} KB</span></a>`).join('') : `<span class="muted">${L('아직 없어요.', 'Nothing yet.')}</span>`; } catch { el.innerHTML = ''; }
}
window.bkNow = async () => { const m = document.getElementById('msg'); m.textContent = T('저장하는 중…', 'Saving…'); try { const r = await api('/backup', { method: 'POST' }); m.textContent = T(`저장했어요 · 기록 ${r.entries} · 파일 ${r.files}`, `Saved · ${r.entries} records · ${r.files} files`); bkList(); } catch (err) { m.textContent = err.message; } };
window.exportZip = async () => {
  const m = document.getElementById('msg');
  try {
    m.textContent = T('준비하는 중…', 'Preparing…');
    if (!window.JSZip) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    const data = await api('/export'); const zip = new window.JSZip();
    zip.file('archive.json', JSON.stringify(data, null, 2));
    let i = 0; const fs = data.files || [];
    for (const f of fs) {
      i++; m.textContent = T(`파일 ${i} / ${fs.length}`, `File ${i} / ${fs.length}`);
      try { const r = await fetch(fileUrl('r2:' + f.key), { headers: token ? { Authorization: 'Bearer ' + token } : {} }); if (r.ok) zip.file('files/' + f.key, await r.blob()); } catch {}
    }
    m.textContent = T('묶는 중…', 'Zipping…');
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'un-archive-' + today() + '.zip'; a.click();
    m.textContent = T(`내려받았어요 · 기록 ${data.entries.length} · 파일 ${fs.length}`, 'Downloaded.');
  } catch (err) { m.textContent = err.message || String(err); }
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
    await api('/entries', { method: 'POST', body: JSON.stringify({ kind: 'research', type: 'note', title: text.split('\n')[0].slice(0, 40), body: text, date: today(), files: '[]', project: null, visibility: '나만 보기' }) });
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
  bar.innerHTML = `<span>${L(`${SEL.size}개`, `${SEL.size} selected`)}</span><button type="button" class="btn" onclick="MV.menu='';wlinkOpen()">${L('정리', 'Sort')}</button><button type="button" class="x" aria-label="${T('고르기 취소', 'Clear')}" onclick="selClear()">×</button>`;
}
// 고른 자료에 주제 붙이기 (모두 이미 있으면 빼기) — 되돌리기 가능
window.themeAdd = async (k) => {
  const A = ALL || []; const ids = [...SEL]; const before = ids.map((id) => [id, (A.find((x) => x.id === id) || {}).keywords || '']);
  const all = ids.every((id) => tagsOf(A.find((x) => x.id === id)).includes(k));
  for (const [id, kw] of before) { const cur = kwOf({ keywords: kw }); const next = all ? cur.filter((x) => x !== k) : [...new Set([...cur, k])]; await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify({ keywords: next.join(',') || null }) }); }
  const T6 = [...THEMES, ...DESIGN].find(([t]) => t === k);
  refresh(); await route(); selBar(); if (document.getElementById('mvpop')) wlinkOpen();
  toast(L(`${ids.length}개${all ? '에서 뺌' : '에 붙임'}: ${T6[1]}`, `${all ? 'Removed' : 'Added'} ${T6[2]} · ${ids.length}`), async () => { for (const [id, kw] of before) await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify({ keywords: kw || null }) }); refresh(); await route(); selBar(); });
};
// Kinds: 하나만 고름. 이미 고른 것을 다시 누르면 빼기(원래 형식으로)
window.kindSet = async (k) => {
  const A = ALL || []; const ids = [...SEL]; const before = ids.map((id) => { const e = A.find((x) => x.id === id) || {}; return [id, e.type || 'link']; });
  const all = ids.every((id) => kindOf(A.find((x) => x.id === id)) === k);
  for (const [id, t] of before) { const e = A.find((x) => x.id === id) || {}; const back = KIND_SKIP.includes(t) ? t : (isImg(e.thumb) || (e.fileList || []).some(isImg) ? 'image' : 'link'); await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify({ type: all ? back : k }) }); }
  const lab = (TYPES.reference.find(([x]) => x === k) || [, k, k]);
  refresh(); await route(); selBar(); if (document.getElementById('mvpop')) wlinkOpen();
  toast(L(`${ids.length}개${all ? '에서 뺌' : '에 붙임'}: ${lab[1]}`, `${all ? 'Removed' : 'Set'} ${lab[2]} · ${ids.length}`), async () => { for (const [id, t] of before) await api('/entries/' + enc(id), { method: 'PUT', body: JSON.stringify({ type: t }) }); refresh(); await route(); selBar(); });
};
window.fTheme = (el, k) => { const cur = kwOf(FORM); const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]; FORM.keywords = next.join(','); el.classList.toggle('on'); };
// 고른 기록들에 작업(작품·프로젝트·활동) 연결 — 여러 개 이어서, 다시 누르면 빼기, 되돌리기 가능
window.wlinkOpen = () => {
  let pop = document.getElementById('mvpop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'mvpop'; document.body.appendChild(pop); }
  const ids = [...SEL];
  const has = (k) => ids.every((id) => worksOf(id).some((w) => w.key === k));
  const isRef = ids.every((id) => ((ALL || []).find((x) => x.id === id) || {}).kind === 'reference');
  const tagOn = (k) => ids.every((id) => tagsOf((ALL || []).find((x) => x.id === id)).includes(k));
  const rowT = (name, G) => `<div class="wlrow"><span class="lab">${name}</span><div class="wpicks">${G.map(([k, ko, en]) => `<button type="button" class="wpick${tagOn(k) ? ' on' : ''}" onclick="themeAdd('${k}')">${L(ko, en)}</button>`).join('')}</div></div>`;
  const kOn = (k) => ids.every((id) => kindOf((ALL || []).find((x) => x.id === id)) === k);
  const rowK = () => `<div class="wlrow"><span class="lab">Kinds</span><div class="wpicks">${kindList().map(([k, ko, en]) => `<button type="button" class="wpick${kOn(k) ? ' on' : ''}" onclick="kindSet('${k}')">${L(ko, en)}</button>`).join('')}</div></div>`;
  pop.innerHTML = `<div class="mvbox wlbox"><div class="mvh"><span>${L('정리', 'Sort')} · ${L(`${ids.length}개`, `${ids.length} selected`)}</span><button type="button" class="x" aria-label="${T('닫기', 'Close')}" onclick="moveClose()">×</button></div><div class="wlrows"><div class="wlrow"><span class="lab">Menu</span><div class="wpicks">${MENU.map(([k, en]) => `<button type="button" class="wpick${MV.menu === k ? ' on' : ''}" onclick="MV.menu=MV.menu==='${k}'?'':'${k}';wlinkOpen()">${en}</button>`).join('')}</div></div>${MV.menu ? `<div class="wlrow mvto"><span class="lab">→</span><div class="wpicks">${moveTargets(MV.menu).map(([label], i) => `<button type="button" class="wpick" onclick="MV.ids=[...SEL];moveTo(${i})">${esc(label)}</button>`).join('')}</div></div>` : ''}${MV.menu ? '' : `<div class="wlrow"><span class="lab">Works</span><div class="wpicks">${allWorkKeys().map((k) => `<button type="button" class="wpick${has(k) ? ' on' : ''}" onclick="wlinkTo('${esc(k)}')">${esc(workLabel(k))}</button>`).join('')}</div></div>`}${isRef ? rowT('Themes', visOnly(THEMES)) + rowT('Materials', visOnly(DESIGN)) + rowK() : ''}</div></div>`;
  pop.onclick = (ev) => { if (ev.target === pop) moveClose(); };
};
window.wlinkTo = async (k) => {
  const ids = [...SEL]; const before = [];
  const on = ids.every((id) => worksOf(id).some((w) => w.key === k));
  for (const id of ids) {
    let cur = []; try { cur = await api('/entries/' + enc(id) + '/links'); } catch {}
    const items = cur.map((x) => (x.url ? { url: x.url, label: x.label } : x.workLink ? { id: 'work~' + x.workLink } : { id: x.id }));
    before.push([id, items]);
    const key = (it) => it.id || it.url;
    const next = on ? items.filter((it) => key(it) !== k) : items.some((it) => key(it) === k) ? items : [...items, { id: k }];
    await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items: next }) });
  }
  refresh(); await route(); selBar(); wlinkOpen();
  toast(L(`${ids.length}개${on ? '에서 뺌' : '에 연결'}: ${esc(workLabel(k))}`, `${on ? 'Unlinked' : 'Linked'} ${esc(workLabel(k))} · ${ids.length}`), async () => { for (const [id, items] of before) await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items }) }); refresh(); await route(); selBar(); });
};
window.selClear = () => { SEL.clear(); document.querySelectorAll('.card.sel').forEach((c) => { c.classList.remove('sel'); c.querySelector('.pick')?.classList.remove('on'); }); selBar(); };

// 옮길 곳: 왼쪽 메뉴 → 오른쪽 세부
function moveTargets(menu) {
  const A = ALL || [];
  const wt = (base) => [['Floating', base], ...allWorkKeys().map((k) => [workLabel(k), { ...base, link: k }])];
  if (menu === 'questions') return wt({ kind: 'question', type: 'question', sub: '' });
  if (menu === 'projects') return [['Floating', { kind: 'research', project: null }], ...A.filter((x) => x.kind === 'project').sort(sortDate).map((x) => [(x.title || x.title_en || '') + (x.sub === 'past' ? ' · Past' : ''), { kind: 'research', project: x.id }])];
  if (menu === 'activities') return [...ACT_SUBS.filter(([k]) => k !== 'performance').map(([k, en]) => [en, { kind: 'practice', sub: k }]), ...(WORKS || []).map((w) => [`Performances › ${w.ko}`, { kind: 'practice', sub: 'performance', work: w.slug }])];
  if (menu === 'glossary') return wt({ kind: 'term', type: 'term', sub: 'mine' });
  if (menu === 'references') return wt({ kind: 'reference', sub: 'curiosity' });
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
    if (tgt.link) { let cur = []; try { cur = await api('/entries/' + enc(id) + '/links'); } catch {} const items = cur.map((x) => (x.url ? { url: x.url, label: x.label } : x.workLink ? { id: 'work~' + x.workLink } : { id: x.id })); if (!items.some((it) => it.id === tgt.link)) await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items: [...items, { id: tgt.link }] }) }); }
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
  for (const a of (ALL || []).filter((e) => e.kind === 'practice' && e.sub !== 'performance' && !e.work)) ks.push(a.id);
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


// Memo: 어디서든 먼저 쓰고(글·사진·링크), 다 쓴 뒤 왼쪽 메뉴 이름으로 둘 곳을 고름. 연 자리를 기억함
let JOT = { text: '', dest: '', picked: false, works: [], project: '', themes: [], mats: [], kind: '', files: [], link: '' };
const JOT_TO = [['question', 'Questions'], ['research', 'Artistic Research'], ['term', 'Choreographic Vocabulary'], ['reference', 'References']];
const jotGuess = (t) => { const s = String(t || '').trim(); if (!s) return ''; if (/https?:\/\/\S+/.test(s)) return 'reference'; if (/[?？]\s*$/.test(s.split('\n')[0]) || /[?？]\s*$/.test(s)) return 'question'; if (!/\n/.test(s) && s.length <= 24) return 'term'; return 'research'; };
window.jotFrom = () => {
  const h = location.hash; const fresh = !JOT.text && !JOT.files.length;
  if (fresh) {
    JOT = { text: '', dest: '', picked: false, works: [], project: '', themes: [], mats: [], kind: '', files: [], link: '' };
    let m;
    if ((m = h.match(/^#\/pj\/([^?]+)/))) { JOT.dest = 'research'; JOT.project = decodeURIComponent(m[1]); JOT.picked = true; }
    else if (h.startsWith('#/projects')) { JOT.dest = 'research'; JOT.picked = true; }
    else if (h.startsWith('#/questions')) { JOT.dest = 'question'; JOT.picked = true; }
    else if (h.startsWith('#/glossary')) { JOT.dest = 'term'; JOT.picked = true; }
    else if (h.startsWith('#/references')) { JOT.dest = 'reference'; JOT.picked = true; }
    else if ((m = h.match(/^#\/p\/([^?]+)/))) JOT.works = ['work~' + decodeURIComponent(m[1])];
    else if ((m = h.match(/^#\/e\/([^?]+)/))) { const e = (ALL || []).find((x) => x.id === decodeURIComponent(m[1])); if (e && e.kind === 'practice' && e.sub !== 'performance') JOT.works = [e.id]; }
  }
  location.hash = '#/jot';
};
function jotExtra() {
  const pill = (on, fn, label) => `<button type="button" class="wpick${on ? ' on' : ''}" onclick="${fn}">${esc(label)}</button>`;
  const row = (lab, html) => `<div class="wlrow"><span class="lab">${lab}</span><div class="wpicks">${html}</div></div>`;
  const works = row('Works', allWorkKeys().map((k) => pill(JOT.works.includes(k), `jotTog('works','${esc(k)}')`, workLabel(k))).join(''));
  if (JOT.dest === 'question' || JOT.dest === 'term') return works;
  if (JOT.dest === 'research') return row('Project', (ALL || []).filter((x) => x.kind === 'project').sort(sortDate).map((p) => pill(JOT.project === p.id, `jotProj('${esc(p.id)}')`, lang === 'en' && p.title_en ? p.title_en : p.title || p.title_en || '')).join('')) ;
  if (JOT.dest === 'reference') return row('Themes', visOnly(THEMES).map(([k, ko, en]) => pill(JOT.themes.includes(k), `jotTog('themes','${k}')`, T(ko, en))).join('')) + row('Materials', visOnly(DESIGN).map(([k, ko, en]) => pill(JOT.mats.includes(k), `jotTog('mats','${k}')`, T(ko, en))).join('')) + row('Kinds', kindList().map(([k, ko, en]) => pill(JOT.kind === k, `jotKind('${k}')`, T(ko, en))).join('')) + (JOT.works.length ? works : '');
  return '';
}
function jotPage() {
  if (!isAdmin()) return page('access', `<p class="empty" style="padding-top:40px">${L('로그인이 필요해요.', 'Please log in.')}</p>`);
  const d = JOT.dest || jotGuess(JOT.text);
  const ok = d && (JOT.text.trim() || JOT.files.length || JOT.link.trim());
  return page('jot', `<section class="jot">
    <textarea id="jott" class="in" rows="8" placeholder="${T('떠오른 것을 먼저 적으세요. 어디에 둘지는 다 쓰고 나서 골라요.', 'Write first. Choose where it goes afterwards.')}" oninput="jotType(this.value)">${esc(JOT.text)}</textarea>
    <div class="jatt"><label class="btn ghost">${L('사진 · 파일', 'Photo · File')}<input type="file" multiple accept="image/*,audio/*,application/pdf" hidden onchange="jotUp(this.files)"></label><input class="in jlink" placeholder="${T('링크 (유튜브 · 비메오 · 웹)', 'Link')}" value="${esc(JOT.link)}" oninput="JOT.link=this.value;jotBtn()"><span id="upmsg" class="msg">${JOT.files.length ? L(`${JOT.files.length}개 올림`, `${JOT.files.length} attached`) : ''}</span></div>
    ${JOT.files.length ? `<div class="jthumbs">${JOT.files.map((u, i) => `<span class="jth">${isImg(u) ? `<img src="${esc(thumbOf(u) || fileUrl(u))}" alt="">` : esc(String(u).split('/').pop())}<button type="button" onclick="jotRm(${i})">×</button></span>`).join('')}</div>` : ''}
    <div class="jlab">${L('어디에 둘까요', 'Where does it go')}</div>
    <div class="jotto" id="jotto">${JOT_TO.map(([k, en]) => `<button type="button" class="jb${d === k ? ' on' : ''}" onclick="jotDest('${k}')">${en}</button>`).join('')}</div>
    <div class="wlrows jextra">${d ? jotExtra() : ''}</div>
    <div class="actions"><button type="button" id="jgo" class="btn" onclick="jotSave()" ${ok ? '' : 'disabled'}>${L('저장', 'Save')}</button><span class="jh">${L('분류는 안 골라도 돼요 — 나중에 [정리]에서', 'Tags are optional — sort later')}</span></div>
    <p id="msg" class="msg"></p></section>`);
}
window.jotType = (v) => { JOT.text = v; if (!JOT.picked) { const g = jotGuess(v); if (g !== JOT.dest) { JOT.dest = g; const y = window.scrollY; route().then(() => { const t = document.getElementById('jott'); if (t) { t.focus(); t.setSelectionRange(v.length, v.length); } window.scrollTo(0, y); }); return; } } jotBtn(); };
window.jotBtn = () => { const b = document.getElementById('jgo'); if (b) b.disabled = !((JOT.dest || jotGuess(JOT.text)) && (JOT.text.trim() || JOT.files.length || JOT.link.trim())); };
window.jotDest = (k) => { JOT.dest = k; JOT.picked = true; route(); };
window.jotTog = (f, k) => { const a = JOT[f]; const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); route(); };
window.jotProj = (id) => { JOT.project = JOT.project === id ? '' : id; route(); };
window.jotKind = (k) => { JOT.kind = JOT.kind === k ? '' : k; route(); };
window.jotRm = (i) => { JOT.files.splice(i, 1); route(); };
window.jotUp = async (list) => {
  const msg = document.getElementById('upmsg');
  for (const raw of [...(list || [])]) {
    if (/^video\//.test(raw.type)) { msg.textContent = T('영상은 링크 칸에 유튜브·비메오 주소로 넣어 주세요.', 'Add videos as a link.'); continue; }
    msg.textContent = T('올리는 중…', 'Uploading…');
    try { const file = await F.shrink(raw); const r = await fetch(API + '/upload?name=' + encodeURIComponent(file.name), { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': file.type || 'application/octet-stream' }, body: file }); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); JOT.files.push(j.ref); }
    catch (e) { msg.textContent = T('올리지 못했어요: ', 'Upload failed: ') + (e.message || e); return; }
  }
  route();
};
async function jotLink(id, keys) { if (!keys.length) return; await api('/entries/' + enc(id) + '/links', { method: 'PUT', body: JSON.stringify({ items: keys.map((k) => ({ id: k })) }) }); }
window.jotSave = async () => {
  const k = JOT.dest || jotGuess(JOT.text); const s = JOT.text.trim(); const msg = document.getElementById('msg');
  if (!k) { msg.textContent = T('어디에 둘지 골라 주세요.', 'Choose where it goes.'); return; }
  const lines = s.split('\n'); const first = (lines[0] || '').trim(); const rest = lines.slice(1).join('\n').trim();
  const url = JOT.link.trim() || (s.match(/https?:\/\/\S+/) || [])[0] || '';
  const base = { date: today(), files: JSON.stringify(JOT.files), visibility: '나만 보기' };
  const tr1 = async (t) => { try { const r = await trTexts([t]); return (r && r[0]) || null; } catch { return null; } };
  document.getElementById('jgo').disabled = true; msg.textContent = T('저장하는 중…', 'Saving…');
  let go = '#/';
  try {
    if (k === 'question') {
      const qs = parseQs(s); if (!qs.length) throw new Error(T('질문을 적어 주세요', 'Write a question'));
      for (let i = 0; i < qs.length; i++) { const r = await api('/entries', { method: 'POST', body: JSON.stringify({ ...base, files: i ? '[]' : base.files, kind: 'question', type: 'question', sub: '', title: qs[i].t, title_en: await tr1(qs[i].t), href: i ? null : url || null }) }); await jotLink(r.id, JOT.works); }
      go = '#/questions';
    } else if (k === 'term') {
      const r = await api('/entries', { method: 'POST', body: JSON.stringify({ ...base, kind: 'term', sub: 'mine', author: ME, title: first, title_en: await tr1(first), body: rest, href: url || null }) }); await jotLink(r.id, JOT.works);
      go = '#/glossary';
    } else if (k === 'reference') {
      const t = !first || first === url ? (url ? url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : T('사진', 'Image')) : first;
      const r = await api('/entries', { method: 'POST', body: JSON.stringify({ ...base, kind: 'reference', sub: 'curiosity', type: JOT.kind || (url ? 'link' : 'image'), keywords: [...JOT.themes, ...JOT.mats].join(',') || null, title: t, body: first && first !== t ? s : rest, href: url || null }) }); await jotLink(r.id, JOT.works);
      go = '#/references';
    } else {
      const onlyImg = !s && JOT.files.length && JOT.files.every(isImg);
      const r = await api('/entries', { method: 'POST', body: JSON.stringify({ ...base, kind: 'research', type: onlyImg ? 'rimage' : 'note', project: JOT.project || null, title: (first || T('사진', 'Image')).slice(0, 80), body: s, href: url || null }) }); await jotLink(r.id, JOT.works);
      go = JOT.project ? '#/pj/' + enc(JOT.project) : '#/projects?s=fragments';
    }
    JOT = { text: '', dest: '', picked: false, works: [], project: '', themes: [], mats: [], kind: '', files: [], link: '' }; refresh();
    location.hash = go; toast(L('저장했어요', 'Saved'));
  } catch (e) { msg.textContent = T('저장하지 못했어요: ', 'Could not save: ') + (e.message || e); document.getElementById('jgo').disabled = false; }
};
// 공개 범위별 기록 목록 (왼쪽 아래 숫자를 누르면)
async function visPage(q) {
  const v = q.get('v') || '공개';
  const A = (await all()).filter((e) => (v === '나만 보기' ? ['나만 보기', '협업자'].includes(e.visibility) : e.visibility === v) && (isAdmin() || v !== '나만 보기'));
  const where = (e) => ({ question: 'Questions', research: 'Artistic Research', project: 'Artistic Research', practice: 'Public Practice', term: 'Choreographic Vocabulary', reference: 'References' })[e.kind] || '';
  const rows = A.sort(sortDate).map((e) => `<a class="arow vrow" href="${e.kind === 'project' ? '#/pj/' : '#/e/'}${enc(e.id)}"><span class="ad">${esc(e.date || '')}</span><span class="at"><span class="att">${titleOf(e)}</span></span><span class="ak">${esc(where(e))}</span></a>`).join('');
  const tabs = [['공개', 'Open'], ['열람 신청', 'On request'], ...(isAdmin() ? [['나만 보기', 'Only me']] : [])].map(([k, en]) => `<a class="gp${v === k ? ' on' : ''}" href="#/vis?v=${encodeURIComponent(k)}">${L(k, en)}</a>`).join('');
  return page('vis', `<div class="gtop"><span class="gt">RECORDS</span></div><div class="gbar"><span class="gpills">${tabs}</span></div>${A.length ? `<div class="alist">${rows}</div>` : `<p class="empty">${L('아직 없어요.', 'Nothing yet.')}</p>`}`);
}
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
  if (parts[0] === 'e' && isPiece((ALL || []).find((x) => x.id === parts[1]))) { location.replace('#/p/' + enc(parts[1])); return; }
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
    case 'settings': html = await settingsPage(); break;
    case 'note': html = notePage(); break;
    case 'jot': html = jotPage(); break;
    case 'vis': html = await visPage(q); break;
    case 'qpaste': location.replace('#/write?kind=question' + (q.get('w') ? '&w=' + enc(q.get('w')) : '')); return;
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
  if (parts[0] === 'settings') bkList();
}
window.addEventListener('hashchange', () => { if (!/^#\/(write|edit)/.test(location.hash)) FORM = null; SEL.clear(); document.getElementById('mvpop')?.remove(); selBar(); route().then(() => window.scrollTo(0, 0)); });
if (/[?&]note\b/.test(location.search) && !location.hash) location.replace('#/note');
Promise.all([fileToken(), loadSettings()]).finally(() => route());
