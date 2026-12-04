/* 교적·재정 관리 — 재정 화면
 *
 * app.js 가 재정 권한이 있는 분에게만 이 파일을 불러옵니다.
 * 화면은 지금까지 쓰던 재정 프로그램(왼쪽 메뉴 + 오른쪽 작업 화면)과 같은 모양을 따릅니다.
 *
 * 읽고 쓰는 곳 (보안 규칙으로 막힘)
 *   financeDirectory/{memberId}        교인 명단 (읽기만) — 교적 원본(members)은 읽지 않음
 *   appUsers/{로그인 이메일}            사용자 권한 (담임목사만 관리, 교적·재정 함께)
 *   financeRoles/{이메일}               예전 방식 재정 권한 (새 방식으로 옮기면 지워짐)
 *   finance/_settings                  결산월·결재란 등
 *   finance/_settings/donors/{번호}     교인 외 헌금자 (9001번부터)
 *   finance/{회계}                      회계 (일반·건축·장학·선교 …)
 *   finance/{회계}/years/{회계연도}      그해 수입·지출 항목표 (+ 예산)
 *   finance/{회계}/entries/{ID}         수입·지출 기록 (지우기 = deleted 표시)
 *   finance/{회계}/log/{ID}             고친·지운 기록
 */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- 기본값 ---------- */
  // 일반회계 기본 항목: 지금 쓰는 결산서의 코드·항목 그대로 (금액은 없음). [코드, 단계, 이름, 수입in/지출out]
  const GENERAL_ITEMS = [["100010",0,"일반재정","in"],["100020",1,"주정헌금","in"],["100030",1,"십일조","in"],["100040",1,"감사헌금","in"],["100050",2,"일반감사","in"],["100060",2,"생일감사","in"],["100070",2,"심방감사","in"],["100080",2,"자녀감사","in"],["100090",2,"신년감사","in"],["100100",1,"절기헌금","in"],["100110",2,"부활절","in"],["100120",2,"맥추절","in"],["100130",2,"추수감사절","in"],["100140",2,"성탄절","in"],["100160",1,"이자수입 외","in"],
    ["200010",0,"목회비","out"],["200020",1,"사례비","out"],["200030",2,"담임목사사례비","out"],["200031",2,"도서비","out"],["200032",2,"활동비","out"],["200033",2,"퇴직적립금","out"],["200034",2,"심방사례비","out"],["200040",2,"부목사 사례비","out"],["200041",2,"도서비","out"],["200042",2,"활동비","out"],["200043",2,"퇴직적립금","out"],["200050",2,"사례비(3)","out"],["200060",1,"연금","out"],["200070",2,"담임목사 연금","out"],["200080",2,"부목사 총회 연금","out"],["200090",2,"사모 연금","out"],["200100",1,"의료보험료","out"],["200110",2,"의료보험료(1)","out"],["200120",2,"의료보험료(2)","out"],["200130",0,"예배비","out"],["200140",1,"성례비","out"],["200150",1,"강단장식","out"],["200160",1,"성가대","out"],["200170",1,"찬양대","out"],["200180",1,"3040","out"],["200190",1,"업드림","out"],["200200",1,"방송사역","out"],["200210",0,"행정비","out"],["200220",1,"사무관리비","out"],["200230",1,"달력제작비","out"],["200240",1,"선물비","out"],["200250",1,"간사사례비","out"],["200260",0,"전도비/선교비","out"],["200270",1,"스포츠전도","out"],["200280",1,"해외선교지원비","out"],["200290",1,"새가족부","out"],["200300",0,"교육비","out"],["200320",1,"유초등부","out"],["200330",1,"청소년부","out"],["200340",1,"청년부","out"],["200350",1,"교육비","out"],["200351",1,"목장사역","out"],["200360",0,"회우비","out"],["200370",1,"경조비","out"],["200380",1,"상회비(노회)","out"],["200390",1,"연합/시찰회비","out"],["200400",1,"당회비","out"],["200410",1,"총회생활보장헌금","out"],["200420",1,"참가/교통비","out"],["200430",1,"상회비(총회)","out"],["200440",0,"관리비","out"],["200450",1,"비품/시설관리비","out"],["200470",2,"시설관리","out"],["200480",2,"주방/청소관리","out"],["200481",1,"식대","out"],["200482",2,"주일식대","out"],["200483",2,"직원식대","out"],["200484",2,"김장","out"],["200490",1,"전기요금","out"],["200500",2,"은혜관(교회)","out"],["200510",2,"심야","out"],["200520",2,"디모데관(구관)","out"],["200530",2,"만나관(1층)","out"],["200540",2,"사무실(2층)","out"],["200550",1,"통신요금","out"],["200580",1,"상하수도요금","out"],["200590",1,"연료비","out"],["200600",1,"사택관리비","out"],["200610",1,"차량유지비","out"],["200620",2,"차량보험료","out"],["200630",2,"자동차세","out"],["200640",2,"정비,유류비","out"],["200650",2,"도로비","out"],["200660",0,"행사비","out"],["200670",1,"추수감사절","out"],["200680",1,"성탄절","out"],["200690",1,"야외예배 및 수련회","out"],["200691",1,"총동원전도","out"],["200700",0,"기타","out"],["200740",1,"휴가비","out"],["200770",1,"접대비","out"],["200780",1,"외부강사 사례비","out"],["200800",1,"목회자자녀교육비","out"],["200810",1,"예비비","out"]];
  // 다른 회계: 캡처에서 본 항목 이름. 코드는 수입 목록에 보인 것(건축 101010, 선교 103010)을 기준으로 짐작 → 수입항목설정에서 고칠 수 있음
  const DEFAULT_BOOKS = [
    { id: 'general', name: '일반회계', order: 1, items: GENERAL_ITEMS },
    { id: 'building', name: '건축회계', order: 2, items: [['101000', 0, '건축재정', 'in'], ['101010', 1, '건축헌금', 'in'], ['101020', 1, '특별건축헌금', 'in'], ['101030', 1, '기타', 'in']] },
    { id: 'scholar', name: '장학회계', order: 3, items: [['102000', 0, '장학재정', 'in'], ['102010', 1, '장학헌금', 'in'], ['202000', 0, '장학재정', 'out'], ['202020', 1, '장학금', 'out'], ['202030', 2, '교내장학금', 'out']] },
    { id: 'mission', name: '선교회계', order: 4, items: [['103000', 0, '선교헌금', 'in'], ['103010', 1, '일반선교', 'in'], ['103020', 1, '기타부수입', 'in'], ['103100', 0, '목적헌금', 'in'], ['103110', 1, '특별헌금(1)', 'in'], ['103120', 1, '특별헌금(2)', 'in'],
      ['203000', 0, '선교재정', 'out'], ['203010', 1, '일반선교', 'out'], ['203011', 2, '선교후원', 'out'], ['203012', 2, '기타', 'out']] }
  ];
  const CHANNELS = ['오프라인', '온라인'];
  const DONOR_START = 9001;

  const MENU_MAIN = [
    ['income', '5.수입(헌금)기록'], ['incomeSearch', '6.수입검색'], ['expense', '7.지출기록 및 검색'],
    ['period', '기간단위검색(결산)'], ['journal', '분개장검색'], ['cashbook', '현금출납장'], ['weekly', '월간주별집계표'], ['monthly', '년간월별집계표'],
    ['family', '가족단위검색(기부금증명서)'], ['sign', '결재란설정']
  ];
  const MENU_YEAR = [['closeMonth', '1.결산월설정'], ['incomeItems', '2.수입항목설정'], ['expenseItems', '3.지출항목설정'], ['budget', '4.예산']];
  const MENU_ADMIN = [['guide', '📖 사용 설명서'], ['dir', '교인 찾기'], ['import', '옛 자료 가져오기', 'manage'], ['roles', '사용자 권한 관리', 'owner'], ['password', '비밀번호 바꾸기', 'idlogin'], ['security', '보안 점검'], ['theme', '화면 테마'], ['install', '휴대폰 홈 화면에 추가']];
  const STAGE = {};
  const PAY_CHANNELS = ['계좌이체', '현금', '카드', '자동이체'];
  const SIGN_DEFAULT = ['담임목사', '재정부장', '회계', '결제자'];

  let O = null;          // start() 에서 받은 것: me, churchName, fb, ui, onBack, onLogout
  let FS = null;         // { F, db, email }
  const st = {
    view: 'income', books: [], book: 'general', settings: { closeMonth: 12 }, years: {},
    dir: null, dirAt: 0, donors: null, showGone: false, q: '',
    rec: null, srch: null
  };
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } } };
  st.view = ls.get('gj_fin_view', 'income'); st.book = ls.get('gj_fin_book2', 'general');

  const esc = s => O.ui.esc(s);
  const toast = m => O.ui.toast(m);
  const busy = b => O.ui.busy(b);
  const isOwner = () => O.me.finRole === 'owner';
  const canManage = () => O.me.finRole === 'owner' || O.me.finRole === 'manager';
  const roleName = r => ({ owner: '담임목사', manager: '재정부장', clerk: '회계' })[r] || '재정';
  const digits = s => String(s || '').replace(/\D/g, '');
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, '');
  const won = n => (Number(n) || 0).toLocaleString('ko-KR');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const compact = s => String(s || '').replace(/-/g, '');                       // 2026-12-02 → 20261202
  const parseDay = s => { const t = digits(s); if (t.length !== 8) return ''; const d = new Date(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)); return isNaN(d) || ymd(d) !== `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` ? '' : ymd(d); };
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const nowIso = () => new Date().toISOString();
  const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // 몇째 주: 그 날짜가 속한 주의 주일이 그달 몇 번째 주일인가 (11/29 주일 → 5, 12/2 수 → 그 주 주일 11/29 → 5)
  function weekOf(s) {
    if (!s) return '';
    const d = toDate(s);
    d.setDate(d.getDate() - d.getDay());
    return Math.ceil(d.getDate() / 7);
  }
  // 회계연도: 결산월이 12월이면 그해, 11월이면 12월부터 다음 해
  const fyOf = s => { if (!s) return ''; const [y, m] = s.split('-').map(Number); const cm = Number(st.settings.closeMonth) || 12; return m > cm ? y + 1 : y; };
  const fyRange = fy => { const cm = Number(st.settings.closeMonth) || 12; const end = new Date(fy, cm, 0); const start = new Date(fy - 1, cm, 1); return [ymd(start), ymd(end)]; };

  async function fs() { if (!FS) FS = await O.fb.fs(); return FS; }
  const denied = e => (e && e.code || '').includes('permission');
  const fail = (e, what) => new Error(denied(e) ? `${what} 권한이 없습니다. (보안 규칙을 확인해 주세요)` : `${what} 하지 못했습니다: ${e.message}`);

  /* ====================== 자료 ====================== */
  async function loadBooks() {
    const { F, db } = await fs();
    let snap;
    try { snap = await F.getDocs(F.collection(db, 'finance')); } catch (e) { throw fail(e, '재정 자료를 읽을'); }
    const docs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    const set = docs.find(d => d.id === '_settings');
    if (set) st.settings = { closeMonth: 12, ...set };
    st.books = docs.filter(d => !d.id.startsWith('_')).sort((a, b) => (a.order || 99) - (b.order || 99));
    if (!st.books.length && canManage()) await createDefaults();
    if (!st.books.find(b => b.id === st.book) && st.books[0]) st.book = st.books[0].id;
  }
  // 처음 한 번: 회계 4개 + 올해 항목표 (재정부장·담임목사만)
  async function createDefaults() {
    const { F, db } = await fs();
    const fy = fyOf(today());
    const b = F.writeBatch(db);
    b.set(F.doc(db, 'finance', '_settings'), { closeMonth: 12, createdAt: nowIso(), updatedBy: FS.email }, { merge: true });
    DEFAULT_BOOKS.forEach(bk => {
      b.set(F.doc(db, 'finance', bk.id), { name: bk.name, order: bk.order, createdAt: nowIso(), updatedBy: FS.email });
      b.set(F.doc(db, 'finance', bk.id, 'years', String(fy)), { items: bk.items.map(([code, level, name, kind]) => ({ code, level, name, kind })), budget: {}, updatedAt: nowIso(), updatedBy: FS.email });
    });
    try { await b.commit(); } catch (e) { throw fail(e, '기본 회계를 만들'); }
    st.books = DEFAULT_BOOKS.map(x => ({ id: x.id, name: x.name, order: x.order }));
    toast('기본 회계(일반·건축·장학·선교)와 항목을 만들었습니다');
  }
  const bookName = id => (st.books.find(b => b.id === id) || {}).name || id;

  // 그해 항목표. 없으면 가장 가까운 지난해 것을 씀(재정부장은 그대로 저장)
  async function loadYear(book, fy) {
    const key = book + '/' + fy;
    if (st.years[key]) return st.years[key];
    const { F, db } = await fs();
    const d = await F.getDoc(F.doc(db, 'finance', book, 'years', String(fy))).catch(e => { throw fail(e, '항목을 읽을'); });
    let data = d.exists() ? d.data() : null;
    if (!data) {
      for (let y = fy - 1; y >= fy - 5 && !data; y--) {
        const p = await F.getDoc(F.doc(db, 'finance', book, 'years', String(y))).catch(() => null);
        if (p && p.exists()) data = { ...p.data(), budget: {}, copiedFrom: y };
      }
      if (!data) { const def = DEFAULT_BOOKS.find(x => x.id === book); data = { items: def ? def.items.map(([code, level, name, kind]) => ({ code, level, name, kind })) : [], budget: {} }; }
      if (canManage()) await F.setDoc(F.doc(db, 'finance', book, 'years', String(fy)), { items: data.items, budget: data.budget || {}, updatedAt: nowIso(), updatedBy: FS.email }).catch(() => {});
    }
    data.items = (data.items || []).map((it, i, arr) => ({ ...it, parent: !!(arr[i + 1] && arr[i + 1].kind === it.kind && arr[i + 1].level > it.level) }));
    st.years[key] = data;
    return data;
  }
  const itemsOf = (yr, kind) => ((yr && yr.items) || []).filter(it => it.kind === kind);
  // 상위 항목을 고르면 그 아래 항목들까지
  function codesUnder(yr, code) {
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return [code];
    const out = [code];
    for (let j = i + 1; j < list.length && list[j].level > list[i].level && list[j].kind === list[i].kind; j++) out.push(list[j].code);
    return out;
  }
  const itemPath = (yr, code) => {        // '일반재정 주정헌금' 처럼 맨 위 항목 이름을 붙여 보여 줌
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return '';
    const names = [list[i].name];
    let lv = list[i].level;
    for (let j = i - 1; j >= 0 && lv > 0; j--) if (list[j].level < lv) { names.unshift(list[j].name); lv = list[j].level; }
    return names.length > 1 ? names[0] + ' ' + names[names.length - 1] : names[0];
  };

  async function loadDir(force) {
    if (st.dir && !force && Date.now() - st.dirAt < 10 * 60 * 1000) return st.dir;
    const { F, db } = await fs();
    try {
      const snap = await F.getDocs(F.collection(db, 'financeDirectory'));
      st.dir = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      st.dirAt = Date.now();
    } catch (e) {
      throw new Error(denied(e) ? '재정용 교인 명단을 읽을 수 없습니다. (financeDirectory 보안 규칙이 아직 없거나, 이 계정에 재정 권한이 없습니다)' : '교인 명단을 읽지 못했습니다: ' + e.message);
    }
    return st.dir;
  }
  async function loadDonors(force) {
    if (st.donors && !force) return st.donors;
    const { F, db } = await fs();
    try {
      const snap = await F.getDocs(F.collection(db, 'finance', '_settings', 'donors'));
      st.donors = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.no || 0) - (b.no || 0));
    } catch (e) { st.donors = []; if (!denied(e)) throw e; }
    return st.donors;
  }
  async function loadPeople() { await Promise.all([loadDir(), loadDonors()]); }

  /* ---------- 사람 (교인 + 교인 외) ---------- */
  const memberById = id => (st.dir || []).find(p => p.id === id);
  const donorById = id => (st.donors || []).find(d => d.id === String(id));
  function person(kind, x) {
    if (!x) return null;
    return kind === 'm'
      ? { kind: 'm', id: x.id, shownId: x.legacyId || '', name: x.name, headName: x.headName || '', relation: x.relation || '', householdId: x.householdId || '', active: x.active !== false }
      : { kind: 'd', id: x.id, shownId: String(x.no || x.id), name: x.name, headName: '', relation: '교인 외', householdId: '', active: x.active !== false };
  }
  // 이름(띄어쓰기 무시) · ID(숫자 그대로)로 찾기. 지난 교인은 새 입력 목록에서 숨김
  function findPeople(q, { includeGone = false } = {}) {
    const qs = norm(q), qd = digits(q);
    if (!qs) return [];
    const byId = qd && qd === qs;
    const ms = (st.dir || []).map(x => person('m', x)), ds = (st.donors || []).map(x => person('d', x));
    return ms.concat(ds).filter(p => (includeGone || p.active) && (byId ? p.shownId === qd : norm(p.name).includes(qs)))
      .sort((a, b) => (b.active - a.active) || ((norm(a.name) === qs ? 0 : 1) - (norm(b.name) === qs ? 0 : 1)) || String(a.name).localeCompare(String(b.name), 'ko'));
  }
  function spouseOf(p) {
    if (!p || p.kind !== 'm' || !p.householdId) return null;
    const fam = (st.dir || []).filter(x => x.householdId === p.householdId && x.id !== p.id);
    const want = p.relation === '세대주' ? '배우자' : p.relation === '배우자' ? '세대주' : '';
    const s = want && fam.find(x => x.relation === want);
    return s ? person('m', s) : null;
  }
  // 기록에 보일 이름 · ID (교적에서 이름이 바뀌면 따라감)
  function whoOf(e) {
    if (e.memberId) { const m = memberById(e.memberId); return { id: m ? (m.legacyId || '') : '', name: m ? m.name : '(교적에서 지워진 분)' }; }
    if (e.donorId) { const d = donorById(e.donorId); return { id: d ? String(d.no) : e.donorId, name: d ? d.name : '(교인 외)' }; }
    return { id: '0', name: e.nameText || '' };
  }
  const spouseName = e => e.spouseId ? ((memberById(e.spouseId) || {}).name || '') : '';

  /* ---------- 기록 ---------- */
  async function queryEntries(book, from, to, kind = 'in') {
    const { F, db } = await fs();
    const col = F.collection(db, 'finance', book, 'entries');
    let snap;
    try { snap = await F.getDocs(F.query(col, F.where('date', '>=', from), F.where('date', '<=', to))); }
    catch (e) { throw fail(e, '기록을 읽을'); }
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted && (e.kind || 'in') === kind)
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  const strip = e => { const o = {}; ['date', 'fy', 'week', 'code', 'memberId', 'donorId', 'nameText', 'spouseId', 'amount', 'channel', 'memo', 'deleted'].forEach(k => { if (e[k] !== undefined) o[k] = e[k]; }); return o; };
  async function saveEntry(book, e, before) {
    const { F, db } = await fs();
    const id = e.id || newId('E');
    const data = { ...e, book, updatedAt: nowIso(), updatedBy: FS.email };
    delete data.id;
    if (!before) { data.createdAt = data.updatedAt; data.createdBy = FS.email; data.deleted = false; }
    const b = F.writeBatch(db);
    b.set(F.doc(db, 'finance', book, 'entries', id), data);
    if (before) b.set(F.doc(db, 'finance', book, 'log', newId('L')), { at: data.updatedAt, by: FS.email, action: data.deleted ? 'delete' : 'update', entryId: id, before: strip(before), after: strip(data) });
    try { await b.commit(); } catch (x) { throw fail(x, '저장'); }
    return { ...data, id };
  }
  async function saveMany(book, list, onProgress) {
    const { F, db } = await fs();
    for (let i = 0; i < list.length; i += 400) {
      if (onProgress) onProgress(i, list.length);
      const b = F.writeBatch(db);
      list.slice(i, i + 400).forEach(e => {
        const t = nowIso();
        b.set(F.doc(db, 'finance', book, 'entries', newId('E')), { ...e, book, createdAt: t, createdBy: FS.email, updatedAt: t, updatedBy: FS.email, deleted: false });
      });
      try { await b.commit(); } catch (x) { throw fail(x, '저장'); }
    }
  }

  /* ---------- 증빙서류 (지출 영수증 사진·파일) ----------
   * finance/{회계}/attach/{ID} 에 파일 하나씩 (data = base64). 지출 기록에는 files:[{id,name,type,size}] 만 둠.
   * 사진은 긴 변 1600px JPEG 로 줄여 500KB 안쪽, 그 밖의 파일은 512KB 이하 (옛 프로그램과 같은 기준)
   */
  const ATT_MAX = 4, ATT_FILE_MAX = 512 * 1024, ATT_IMG_MAX = 500 * 1024;
  const ATT_EXT = ['jpg', 'jpeg', 'gif', 'png', 'webp', 'heic', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'hwp', 'hwpx', 'pdf', 'zip'];
  const ATT_ACCEPT = 'image/*,' + ATT_EXT.map(x => '.' + x).join(',');
  const kb = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
  const b64Size = b => Math.floor(b.length * 3 / 4);
  const fileB64 = f => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => rej(new Error('파일을 읽지 못했습니다')); fr.readAsDataURL(f); });
  // 사진 → 줄인 JPEG (못 읽는 사진이면 null)
  function shrinkImage(f) {
    return new Promise(res => {
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let q = 0.85, out = c.toDataURL('image/jpeg', q);
        while (b64Size(out.split(',')[1]) > ATT_IMG_MAX && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        if (b64Size(out.split(',')[1]) > ATT_IMG_MAX) {             // 그래도 크면 크기를 더 줄임
          const c2 = document.createElement('canvas'); c2.width = Math.round(c.width * 0.7); c2.height = Math.round(c.height * 0.7);
          c2.getContext('2d').drawImage(c, 0, 0, c2.width, c2.height); out = c2.toDataURL('image/jpeg', 0.6);
        }
        res(out.split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  // 고른 파일 → 저장할 모양 { name, type, size, data } (안 되면 오류)
  async function prepAttach(f) {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (/^image\//.test(f.type) || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'].includes(ext)) {
      const data = await shrinkImage(f);
      if (data) return { name: f.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', size: b64Size(data), data };
    }
    if (!ATT_EXT.includes(ext)) throw new Error(`${f.name}: 이 종류의 파일은 넣을 수 없습니다 (사진, pdf, 한글, 워드, 엑셀, 파워포인트, zip)`);
    if (f.size > ATT_FILE_MAX) throw new Error(`${f.name}: 파일이 ${kb(f.size)}입니다. 512KB 이하만 넣을 수 있습니다 (사진은 자동으로 줄여 줌)`);
    return { name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: await fileB64(f) };
  }
  async function uploadAttach(book, entryId, a) {
    const { F, db } = await fs();
    const id = newId('A');
    try {
      await F.setDoc(F.doc(db, 'finance', book, 'attach', id), { entryId, name: a.name, type: a.type, size: a.size, data: a.data, createdAt: nowIso(), createdBy: FS.email });
    } catch (e) {
      throw new Error(denied(e) ? '증빙서류를 저장할 권한이 없습니다. (보안 규칙에 attach 묶음이 아직 없습니다. 담임목사님께 말씀해 주세요)' : '증빙서류를 올리지 못했습니다: ' + e.message);
    }
    return { id, name: a.name, type: a.type, size: a.size };
  }
  async function openAttach(book, meta) {
    const { F, db } = await fs();
    const d = await F.getDoc(F.doc(db, 'finance', book, 'attach', meta.id));
    if (!d.exists()) throw new Error('증빙서류를 찾지 못했습니다');
    const v = d.data(), bin = atob(v.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u8], { type: v.type || 'application/octet-stream' }));
  }
  // 증빙서류 보기 창
  function showAttach(book, e) {
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-attview">
      <h3>증빙서류 <span class="fin-muted">${esc(compact(e.date))} · ${esc(e.payee || e.itemName || '')} · ${won(e.amount)}원</span></h3>
      <div data-alist>${(e.files || []).map((f, i) => `<div class="fin-attitem" data-ai="${i}"><div class="fin-attname">${/^image\//.test(f.type) ? '🖼' : '📄'} ${esc(f.name)} <span class="fin-muted">${kb(f.size || 0)}</span></div><div class="fin-attbody">불러오는 중…</div></div>`).join('')}</div>
      <div class="fin-actions"><button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const urls = [];
    const close = () => { urls.forEach(u => URL.revokeObjectURL(u)); box.remove(); };
    $('[data-close]', box).addEventListener('click', close);
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    (e.files || []).forEach(async (f, i) => {
      const body = $(`[data-ai="${i}"] .fin-attbody`, box);
      try {
        const url = await openAttach(book, f); urls.push(url);
        body.innerHTML = /^image\//.test(f.type)
          ? `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${esc(f.name)}"></a>`
          : `<a class="fb fb-blue" href="${url}" target="_blank" rel="noopener">열기</a> <a class="fb fb-gray" href="${url}" download="${esc(f.name)}">내려받기</a>`;
      } catch (x) { body.innerHTML = `<span class="fin-bad">${esc(x.message)}</span>`; }
    });
  }

  /* ====================== 화면 틀 ====================== */
  function shell() {
    document.body.classList.add('fin-mode');
    document.title = `${O.churchName} 교적·재정 — 재정`;
    const item = ([k, label, need]) => (need === 'owner' && !isOwner()) || (need === 'manage' && !canManage()) || (need === 'idlogin' && !(O.fb.isIdLogin && O.fb.isIdLogin())) ? '' :
      `<li><a href="#" data-go="${k}" class="${st.view === k ? 'on' : ''}">${esc(label)}</a></li>`;
    $('#root').innerHTML = `
      <div class="fin" data-ftheme="${finTheme()}">
        <aside class="fin-side">
          <div class="fin-box fin-user">
            <div><b>${esc(O.me.name)}</b>님, 로그인하셨습니다.<div class="fin-role">${esc(roleName(O.me.finRole))}</div></div>
            <div class="fin-btns">
              ${O.onBack ? '<button class="fb fb-blue" data-back>교적으로</button>' : ''}
              <button class="fb fb-blue" data-out>로그아웃</button>
            </div>
            <div class="fin-btns fin-wideonly"><button class="fb fb-gray" data-newtab>새탭에서 열기</button><button class="fb fb-gray" data-go="guide">📖 설명서</button></div>
            <label class="fin-book">재정종류 : <select data-book></select></label>
          </div>
          <button class="fin-menubtn" data-menutoggle aria-expanded="false"><span class="fin-burger">☰</span> 메뉴<span class="fin-cur" data-curlabel>${esc(menuLabel(st.view))}</span><span class="fin-caret">▾</span></button>
          <div class="fin-box fin-navbox">
            <div class="fin-h"># 주요 메뉴</div>
            <ul class="fin-menu">${MENU_MAIN.map(item).join('')}</ul>
            <div class="fin-h"># 1년에 1회 설정</div>
            <ul class="fin-menu">${MENU_YEAR.map(item).join('')}</ul>
            <div class="fin-h"># 관리</div>
            <ul class="fin-menu">${MENU_ADMIN.map(item).join('')}</ul>
          </div>
        </aside>
        <main class="fin-main" id="finMain"><div class="fin-panel">불러오는 중…</div></main>
      </div>`;
    $('[data-back]')?.addEventListener('click', back);
    $('[data-out]').addEventListener('click', () => { leave(); O.onLogout(); });
    $('[data-newtab]').addEventListener('click', () => window.open(location.href, '_blank', 'noopener'));
    $('[data-book]').addEventListener('change', e => { st.book = e.target.value; ls.set('gj_fin_book2', st.book); if (st.rec) { st.rec.list = []; st.rec.searched = false; st.rec.code = ''; st.rec.editing = null; } if (st.srch) { st.srch.list = []; st.srch.searched = false; st.srch.code = ''; } render(); });
    $$('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.dataset.go); }));
    slimWatch();
    $('[data-menutoggle]').addEventListener('click', () => menuOpen(!$('.fin').classList.contains('menu-open')));
    boot();
  }
  async function boot() {
    try { await loadBooks(); }
    catch (e) { $('#finMain').innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    fillBookSelect();
    render();
  }
  function fillBookSelect() {
    const sel = $('[data-book]');
    if (!sel) return;
    sel.innerHTML = st.books.length ? st.books.map(b => `<option value="${esc(b.id)}" ${b.id === st.book ? 'selected' : ''}>${esc(b.name)}</option>`).join('') : '<option>(회계 없음)</option>';
  }
  function leave() { document.body.classList.remove('fin-mode'); }
  function back() { leave(); O.onBack(); }
  /* 휴대폰: 내역 표는 기본 칸(날짜·항목·이름·금액·수정·삭제)만, [자세히 보기]를 켜면 모두 */
  const XCOLS = new Set(['No.', '회계년도', '주', 'CODE', '코드', 'ID', '배우자', '입금구분', '지급구분', '비 고', '재정', '구분', '적요', '발급번호', '발급자', '기간']);
  const NUMCOLS = new Set(['금 액', '금액', '수입', '지출', '잔액', '합계']);
  const ITEMCOLS = new Set(['항 목', '항목', '계정과목', '분류항목']);
  const topNames = () => { const out = new Set(); Object.values(st.years || {}).forEach(y => ((y && y.items) || []).forEach(it => { if (!it.level) out.add(it.name); })); return out; };
  const showAll = () => ls.get('gj_fin_showall', false) === true;
  function slimTable(t) {
    if (t.dataset.slim) return;
    t.dataset.slim = '1';
    const ths = [...t.querySelectorAll('thead th')], hs = ths.map(th => th.dataset.keep ? '#' + th.textContent.trim() : th.textContent.trim());
    const kind = h => h[0] === '#' ? 'c-txt' : XCOLS.has(h) ? 'fx' : h === '날짜' ? 'c-date' : h === '건수' ? 'c-cnt' : NUMCOLS.has(h) ? 'c-num' : /^(수 ?정|삭 ?제|증빙)$/.test(h) ? 'c-ico' : ITEMCOLS.has(h) ? 'c-item' : 'c-txt';
    const tops = topNames();
    t.querySelectorAll('tr').forEach(tr => [...tr.children].forEach((c, i) => {
      if (i >= hs.length) return;
      const k = kind(hs[i]); c.classList.add(k);
      if (c.tagName !== 'TD') return;
      const v = c.textContent.trim();
      if (k === 'c-date' && /^\d{8}$/.test(v)) c.innerHTML = `<span class="fd-long">${v}</span><span class="fd-short">${Number(v.slice(4, 6))}.${Number(v.slice(6))}</span>`;
      if (k === 'c-item') { const sp = v.indexOf(' '); if (sp > 0 && tops.has(v.slice(0, sp))) c.innerHTML = `<span class="fd-long">${esc(v)}</span><span class="fd-short">${esc(v.slice(sp + 1))}</span>`; }
      if (k !== 'c-ico' && v) c.title = v;
    }));
    if (t.dataset.nobar) return;
    const bar = document.createElement('label');
    bar.className = 'fin-slimbar';
    bar.innerHTML = `<input type="checkbox" data-showall ${showAll() ? 'checked' : ''}> 자세히 보기 <small>(코드·구분·비고 등 모든 칸)</small>`;
    t.before(bar);
  }
  function slimWatch() {
    const f = $('.fin'); if (!f) return;
    f.classList.toggle('fin-showall', showAll());
    const run = () => $$('table.fin-entries', f).forEach(slimTable);
    new MutationObserver(run).observe(f, { childList: true, subtree: true });
    f.addEventListener('change', e => {
      if (!e.target.matches('[data-showall]')) return;
      ls.set('gj_fin_showall', e.target.checked);
      f.classList.toggle('fin-showall', e.target.checked);
      $$('[data-showall]', f).forEach(x => { x.checked = e.target.checked; });
    });
  }
  function menuLabel(v) {
    const all = MENU_MAIN.concat(MENU_YEAR, MENU_ADMIN);
    return ((all.find(x => x[0] === v) || all[0])[1]).replace(/^📖\s*/, '');
  }
  function menuOpen(on) {
    const f = $('.fin'); if (!f) return;
    f.classList.toggle('menu-open', on);
    $('[data-menutoggle]')?.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function go(v) {
    st.view = v; ls.set('gj_fin_view', v);
    $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === v));
    const cl = $('[data-curlabel]'); if (cl) cl.textContent = menuLabel(v);
    menuOpen(false);
    render();
    window.scrollTo(0, 0);
  }
  const footer = () => `<div class="fin-foot">Copyrights® ${esc(O.churchName)} · 교적·재정 관리</div>`;
  const title = t => `<h2 class="fin-title">${esc(t)}</h2>`;

  function render() {
    const m = $('#finMain');
    if (!m) return;
    if (!st.books.length && !['dir', 'roles', 'password', 'guide', 'theme', 'security', 'install', 'donors'].includes(st.view)) {
      m.innerHTML = `${title('재정')}<div class="fin-panel">아직 회계가 만들어지지 않았습니다. 재정부장이나 담임목사가 재정 화면을 한 번 열면 기본 회계가 만들어집니다.</div>${footer()}`;
      return;
    }
    const views = { import: viewImport, expense: viewExpense, journal: m2 => viewLedger(m2, 'journal'), cashbook: m2 => viewLedger(m2, 'cash'), weekly: m2 => viewAgg(m2, 'week'), monthly: m2 => viewAgg(m2, 'month'), family: viewFamily, period: viewReport, budget: viewBudget, sign: viewSign, income: viewIncome, incomeSearch: viewSearch, incomeItems: m2 => viewItems(m2, 'in'), expenseItems: m2 => viewItems(m2, 'out'), closeMonth: viewCloseMonth, password: viewPassword, guide: viewGuide, theme: viewTheme, dir: viewDir, donors: viewDonors, security: viewSecurity, install: viewInstall };
    if (st.view === 'roles' && isOwner()) return viewRoles(m);
    if (views[st.view]) return views[st.view](m);
    const all = MENU_MAIN.concat(MENU_YEAR, MENU_ADMIN);
    const label = ((all.find(x => x[0] === st.view) || all[0])[1]).replace(/^\d+\./, '');
    m.innerHTML = `${title(label)}
      <div class="fin-panel fin-soon"><b>${esc(bookName(st.book))} · ${esc(label)}</b>
        <p>이 화면은 <b>${STAGE[st.view] || '다음'}단계</b>에서 지금 쓰시는 프로그램과 같은 모양으로 만듭니다.</p></div>${footer()}`;
  }

  /* ---------- 공용: 항목 고르기 ---------- */
  function itemOptions(yr, kind, cur, { leafOnly = true, blank = true } = {}) {
    return (blank ? '<option value=""></option>' : '') + itemsOf(yr, kind).map(it =>
      `<option value="${esc(it.code)}" ${it.code === cur ? 'selected' : ''} ${leafOnly && it.parent ? 'disabled' : ''}>${'　　'.repeat(it.level)}${esc(it.name)}</option>`).join('');
  }
  function fySelect(cur) {
    const now = fyOf(today());
    const ys = [];
    for (let y = now + 1; y >= now - 6; y--) ys.push(y);
    return ys.map(y => `<option ${y === Number(cur) ? 'selected' : ''}>${y}</option>`).join('');
  }
  // 기간 빠르게 고르기
  function periodOf(kind) {
    const t = new Date(), d0 = new Date(t);
    if (kind === 'today') return [today(), today()];
    if (kind === 'week') { d0.setDate(t.getDate() - t.getDay()); return [ymd(d0), today()]; }
    if (kind === 'lastweek') { d0.setDate(t.getDate() - t.getDay() - 7); const e = new Date(d0); e.setDate(d0.getDate() + 6); return [ymd(d0), ymd(e)]; }
    if (kind === 'month') return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), today()];
    if (kind === 'lastmonth') return [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))];
    if (kind === 'fy') return fyRange(fyOf(today()));
    if (kind === 'lastfy') return fyRange(fyOf(today()) - 1);
    return [today(), today()];
  }
  const PERIODS = [['today', '오늘'], ['week', '이번 주'], ['lastweek', '지난 주'], ['month', '이번 달'], ['lastmonth', '지난 달'], ['fy', '올해(회계연도)'], ['lastfy', '지난해']];
  function bindPeriod(m, onPick) {
    const btn = $('[data-pbtn]', m), menu = $('[data-pmenu]', m);
    btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; if (!menu.hidden) document.addEventListener('click', () => { menu.hidden = true; }, { once: true }); });
    $$('[data-p]', menu).forEach(b => b.addEventListener('click', () => { menu.hidden = true; onPick(periodOf(b.dataset.p)); }));
  }
  const segHtml = t => t.split(' · ').map(x => { const m = x.match(/^(\D+?) (-?[\d,]+)$/); return m ? `<span class="fin-nw" data-k="${esc(m[1])}"><small>${esc(m[1])}</small> <b>${esc(m[2])}</b></span>` : `<span class="fin-nw">${esc(x)}</span>`; }).join('');
  const periodHtml = () => `<i class="fin-br"></i><span class="fin-pwrap"><button class="fb fb-blue" data-pbtn>기간선택</button>
    <span class="fin-pmenu" data-pmenu hidden>${PERIODS.map(([k, l]) => `<button type="button" data-p="${k}">${l}</button>`).join('')}</span></span>`;

  /* ---------- 공용: 엑셀·CSV 내려받기 ---------- */
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // 지금 쓰는 프로그램처럼 HTML 표 형식의 .xls (엑셀에서 그대로 열림)
  function downloadXls(name, head, rows, caption) {
    const cell = (v, num) => `<td${num ? ' style="mso-number-format:\\#\\,0;text-align:right"' : ''}>${esc(v)}</td>`;
    const html = `<meta http-equiv=Content-Type content="text/html; charset=utf-8"><style>td{mso-number-format:\\@;}</style>${caption ? `<p>${esc(caption)}</p>` : ''}
<table border="1"><tr>${head.map(h => `<td style="background:#eeeeee;text-align:center">${esc(h.t)}</td>`).join('')}</tr>
${rows.map(r => `<tr>${r.map((v, i) => cell(head[i].num ? (Number(v) || 0) : v, head[i].num)).join('')}</tr>`).join('\n')}</table>`;
    download(name + '.xls', '﻿' + html, 'application/vnd.ms-excel;charset=utf-8');
  }
  function downloadCsv(name, head, rows) {
    const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    download(name + '.csv', '﻿' + [head.map(h => h.t)].concat(rows).map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  /* ====================== 5. 수입(헌금)기록 ====================== */
  function recState() {
    if (!st.rec) {
      const [from, to] = periodOf('week');
      st.rec = { from, to, date: today(), week: weekOf(today()), fy: fyOf(today()), code: '', channel: '오프라인', unit: 1,
        who: null, nameText: '', amount: '', memo: '', spouseOn: true, keepMemo: false, keepAmount: false, keepName: false,
        quickSave: false, live: true, idMode: false, list: [], searched: false, last: '', editing: null };
    }
    return st.rec;
  }
  async function viewIncome(m) {
    const r = recState();
    m.innerHTML = `${title('수입헌금기록')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { [yr] = await Promise.all([loadYear(st.book, r.fy), loadPeople()]); }
    catch (e) { m.innerHTML = `${title('수입헌금기록')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const unitTxt = u => u === 1 ? '₩0' : u === 1000 ? '₩1,000' : '₩10,000';
    m.innerHTML = `${title('수입헌금기록')}
      <div class="fin-note fin-kbdnote">※ 금액 입력시 키보드입력 R : 숫자*100 , T : 숫자*1000 , Y : 숫자*10000 으로 입력 입니다.</div>
      <table class="fin-form fin-rec">
        <tr><th>기간검색</th>
          <td><input class="fi fi-date" data-from value="${compact(r.from)}"> ~ <input class="fi fi-date" data-to value="${compact(r.to)}"> ${periodHtml()} <button class="fb fb-red" data-search>검색</button></td>
          <td colspan="2" class="fin-bookcell"><span class="fin-booklbl">재정종류 :</span> <span class="fin-bookname">${esc(bookName(st.book))}</span>
            <button class="fb fb-sky" data-multi>다중 입력하기</button></td></tr>
        <tr><th>날짜</th><td><input class="fi fi-date fi-yellow" data-date value="${compact(r.date)}"></td>
          <th>예배시간</th><td><select class="fi" data-week><option value=""></option>${[1, 2, 3, 4, 5].map(w => `<option ${Number(r.week) === w ? 'selected' : ''}>${w}</option>`).join('')}</select> 주
            <span class="fin-hint">※ 날짜를 넣으면 몇째 주가 자동으로 들어갑니다. 직접 바꿀 수도 있습니다.</span></td></tr>
        <tr><th>수입항목</th>
          <td><select class="fi" data-fy>${fySelect(r.fy)}</select>
            <select class="fi fi-item" data-code>${itemOptions(yr, 'in', r.code)}</select>
            <input class="fi fi-yellow" data-iname placeholder="항목명을 입력하세요" style="width:140px">
            <input class="fi" data-icode placeholder="코드를 입력하세요" style="width:120px"></td>
          <th>입금(은행)구분</th><td><select class="fi" data-channel>${CHANNELS.map(c => `<option ${c === r.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th><label><input type="radio" name="idm" value="id" ${r.idMode ? 'checked' : ''}>ID</label> <label><input type="radio" name="idm" value="name" ${r.idMode ? '' : 'checked'}>이름</label></th>
          <td class="fin-who"><input class="fi fi-gray" data-pid placeholder="아이디" style="width:80px" value="${esc(r.who ? r.who.shownId : (r.nameText ? '0' : ''))}">
            <input class="fi" data-pname placeholder="이름" style="width:130px" value="${esc(r.who ? r.who.name : r.nameText)}"><button class="fb fb-gray fb-sm" data-psearch>검색</button>
            <label class="fin-chk"><input type="checkbox" data-quick ${r.quickSave ? 'checked' : ''}>이름 선택 후 바로 저장</label>
            <div class="fin-pop" data-pop hidden></div></td>
          <th>금 액</th><td><input class="fi fi-amt" data-amt value="${esc(r.amount)}"> <input class="fi fi-gray fi-amt2" data-amt2 readonly tabindex="-1">
            ${[1, 1000, 10000].map(u => `<label class="fin-chk fin-unit"><input type="radio" name="unit" value="${u}" ${r.unit === u ? 'checked' : ''}>${unitTxt(u)}</label>`).join('')}</td></tr>
        <tr><th>비 고</th>
          <td><input class="fi" data-memo style="width:100%;max-width:420px" value="${esc(r.memo)}"></td>
          <th>배 우 자</th><td><input class="fi" data-spouse readonly tabindex="-1" style="width:120px"> <label class="fin-chk" title="체크하면 배우자를 함께 적습니다"><input type="checkbox" data-spon ${r.spouseOn ? 'checked' : ''}>함께</label></td></tr>
        <tr><td colspan="4" class="fin-keeps">
          <label class="fin-chk"><input type="checkbox" data-keep="keepMemo" ${r.keepMemo ? 'checked' : ''}><b>비고 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepAmount" ${r.keepAmount ? 'checked' : ''}><b>금액 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepName" ${r.keepName ? 'checked' : ''}><b>이름 입력값 유지</b></label></td></tr>
      </table>
      <table class="fin-form fin-savebar"><tr>
        <td class="fin-savecell"><button class="fb fb-save" data-save>💾 ${r.editing ? '수정 저장' : '저장'}</button>
          ${r.editing ? '<button class="fb fb-gray" data-cancel>수정 취소</button>' : ''}
          <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-blue" data-bulk>엑셀일괄입력</button></td>
        <td class="fin-lastcell"><span class="fin-lastline">최종입력 : <span data-last>${esc(r.last || '-')}</span></span>
          <label class="fin-chk"><input type="checkbox" data-live ${r.live ? 'checked' : ''}>입력 내용 실시간 보기</label> <span class="fin-sep">|</span> <b data-count class="fin-cnt"></b></td>
      </tr></table>
      <div data-list></div>${footer()}`;

    const el = s => $(s, m);
    const curYr = () => st.years[st.book + '/' + r.fy];
    // 날짜 → 주 · 회계연도 자동
    const onDate = () => {
      const d = parseDay(el('[data-date]').value);
      if (!d) return;
      const changed = d !== r.date;
      r.date = d;
      if (changed || r.week === '') { r.week = weekOf(d); el('[data-week]').value = String(r.week); }
      const fy = fyOf(d);
      if (fy !== r.fy) { r.fy = fy; el('[data-fy]').value = String(fy); reloadItems(); }
    };
    el('[data-date]').addEventListener('change', onDate);
    el('[data-date]').addEventListener('keyup', () => { if (digits(el('[data-date]').value).length === 8) onDate(); });
    el('[data-week]').addEventListener('change', e => { r.week = e.target.value ? Number(e.target.value) : ''; });
    const reloadItems = async () => {
      const y = await loadYear(st.book, r.fy).catch(err => { toast(err.message); return null; });
      if (!y) return;
      el('[data-code]').innerHTML = itemOptions(y, 'in', r.code);
    };
    el('[data-fy]').addEventListener('change', e => { r.fy = Number(e.target.value); reloadItems(); });
    el('[data-code]').addEventListener('change', e => { r.code = e.target.value; el('[data-icode]').value = r.code; el('[data-iname]').value = ''; });
    el('[data-iname]').addEventListener('input', e => {
      const q = norm(e.target.value); if (!q) return;
      const it = itemsOf(curYr(), 'in').find(x => !x.parent && norm(x.name) === q) || itemsOf(curYr(), 'in').find(x => !x.parent && norm(x.name).includes(q));
      if (it) { r.code = it.code; el('[data-code]').value = it.code; el('[data-icode]').value = it.code; }
    });
    el('[data-icode]').addEventListener('input', e => {
      const it = itemsOf(curYr(), 'in').find(x => x.code === e.target.value.trim());
      if (it && !it.parent) { r.code = it.code; el('[data-code]').value = it.code; }
    });
    if (r.code) el('[data-icode]').value = r.code;
    el('[data-channel]').addEventListener('change', e => { r.channel = e.target.value; });
    $$('input[name=idm]', m).forEach(x => x.addEventListener('change', () => { r.idMode = x.value === 'id' && x.checked; (r.idMode ? el('[data-pid]') : el('[data-pname]')).focus(); }));
    // 금액: 단위 · R/T/Y
    const showAmt = () => { const n = Number(digits(el('[data-amt]').value)) * r.unit; el('[data-amt2]').value = n ? won(n) : ''; };
    el('[data-amt]').addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; r.amount = e.target.value; showAmt(); });
    el('[data-amt]').addEventListener('keydown', e => {
      const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()];
      if (mul) { e.preventDefault(); const v = Number(digits(e.target.value)) || 0; e.target.value = v ? won(v * mul) : ''; r.amount = e.target.value; showAmt(); }
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    });
    $$('input[name=unit]', m).forEach(x => x.addEventListener('change', () => { r.unit = Number(x.value); showAmt(); }));
    showAmt();
    el('[data-memo]').addEventListener('input', e => { r.memo = e.target.value; });
    el('[data-memo]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $$('[data-keep]', m).forEach(x => x.addEventListener('change', () => { r[x.dataset.keep] = x.checked; }));
    el('[data-quick]').addEventListener('change', e => { r.quickSave = e.target.checked; });
    el('[data-live]').addEventListener('change', e => { r.live = e.target.checked; });
    el('[data-spon]').addEventListener('change', e => { r.spouseOn = e.target.checked; showSpouse(); });
    const showSpouse = () => { const s = r.spouseOn && r.who ? spouseOf(r.who) : null; el('[data-spouse]').value = s ? s.name : ''; };
    showSpouse();

    // 사람 고르기
    const pop = el('[data-pop]');
    const pick = p => {
      r.who = p; r.nameText = '';
      el('[data-pid]').value = p.shownId; el('[data-pname]').value = p.name;
      pop.hidden = true; showSpouse();
      if (r.quickSave) save(); else el('[data-amt]').focus();
    };
    const setNameOnly = () => {
      r.who = null; r.nameText = el('[data-pname]').value.trim();
      el('[data-pid]').value = '0'; pop.hidden = true; showSpouse(); el('[data-amt]').focus();
    };
    const search = () => {
      const q = r.idMode ? el('[data-pid]').value.trim() : el('[data-pname]').value.trim();
      if (!q) return;
      if (r.idMode && q === '0') { el('[data-pname]').focus(); return; }
      const list = findPeople(q).slice(0, 30);
      if (list.length === 1 && (r.idMode || norm(list[0].name) === norm(q))) { pick(list[0]); return; }
      pop.innerHTML = (list.length ? list.map((p, i) => `<button type="button" data-i="${i}" class="${p.kind === 'd' ? 'donor' : ''}"><b>${esc(p.name)}</b>
          <span>ID ${esc(p.shownId || '-')}</span><span>${p.kind === 'd' ? '교인 외' : `세대주 ${esc(p.headName || '-')} · ${esc(p.relation || '-')}`}</span></button>`).join('')
        : `<div class="fin-pop-empty">‘${esc(q)}’ 교인을 찾지 못했습니다.</div>`) +
        (r.idMode ? '' : `<div class="fin-pop-foot"><button type="button" class="fb fb-blue fb-sm" data-zero>무아이디(0번)로 이름만 적기</button>
          <span class="fin-muted">교인이 아닌 분은 0번으로 저장합니다. 나중에 교인으로 등록되면 가족단위검색의 [무ID검색]으로 새 ID에 연결합니다.</span></div>`);
      pop.hidden = false;
      $$('[data-i]', pop).forEach(b => b.addEventListener('click', () => pick(list[Number(b.dataset.i)])));
      $('[data-zero]', pop)?.addEventListener('click', setNameOnly);
    };
    el('[data-psearch]').addEventListener('click', search);
    el('[data-pname]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    el('[data-pid]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); r.idMode = true; $('input[name=idm][value=id]', m).checked = true; search(); } });
    el('[data-pname]').addEventListener('input', () => { if (r.who) { r.who = null; el('[data-pid]').value = ''; showSpouse(); } r.nameText = ''; });

    // 저장
    const save = async () => {
      onDate();
      const amount = Number(digits(el('[data-amt]').value)) * r.unit;
      const it = itemsOf(curYr(), 'in').find(x => x.code === r.code);
      if (!r.date) return toast('날짜를 확인해 주세요 (예: 20261202)');
      if (!it || it.parent) return toast('수입항목을 골라 주세요');
      if (!r.who && !el('[data-pname]').value.trim()) return toast('이름을 넣어 주세요');
      if (!r.who && !r.nameText) { if (el('[data-pid]').value.trim() !== '0') return toast('이름 옆 [검색]으로 교인을 고르거나, ID 0으로 이름만 적어 주세요'); r.nameText = el('[data-pname]').value.trim(); }
      if (!amount) return toast('금액을 넣어 주세요');
      const sp = r.spouseOn && r.who ? spouseOf(r.who) : null;
      const e = {
        kind: 'in', fy: r.fy, week: r.week === '' ? weekOf(r.date) : Number(r.week), date: r.date, code: r.code, itemName: it.name,
        memberId: r.who && r.who.kind === 'm' ? r.who.id : '', donorId: r.who && r.who.kind === 'd' ? r.who.id : '',
        nameText: r.who ? '' : r.nameText, householdId: r.who ? r.who.householdId : '', spouseId: sp ? sp.id : '',
        amount, channel: r.channel, memo: el('[data-memo]').value.trim()
      };
      busy(true);
      try {
        const before = r.editing;
        const saved = await saveEntry(st.book, before ? { ...before, ...e } : e, before);
        r.last = `${compact(saved.date)} ${it.name} ${whoOf(saved).name} ${won(saved.amount)}`;
        toast(before ? '고쳤습니다' : '저장했습니다');
        r.editing = null;
        if (!r.keepMemo) r.memo = '';
        if (!r.keepAmount) r.amount = '';
        if (!r.keepName) { r.who = null; r.nameText = ''; }
        if (r.live) {
          if (saved.date < r.from) r.from = saved.date;
          if (saved.date > r.to) r.to = saved.date;
          r.list = await queryEntries(st.book, r.from, r.to);
        }
        await viewIncome(m);
        const f = r.keepName ? '[data-amt]' : (r.idMode ? '[data-pid]' : '[data-pname]');
        $(f, m)?.focus();
      } catch (x) { toast(x.message); }
      finally { busy(false); }
    };
    el('[data-save]').addEventListener('click', save);
    el('[data-cancel]')?.addEventListener('click', () => { r.editing = null; r.who = null; r.nameText = ''; r.amount = ''; r.memo = ''; viewIncome(m); });

    // 검색 · 목록
    const runSearch = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요 (예: 20261129 ~ 20261202)');
      r.from = a; r.to = b;
      busy(true);
      try { r.list = await queryEntries(st.book, a, b); r.searched = true; drawList(); } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-search]').addEventListener('click', runSearch);
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); runSearch(); });
    const HEAD = [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: 'ID' }, { t: '이 름' }, { t: '금 액', num: true }, { t: '배우자' }, { t: '입금구분' }, { t: '비 고' }];
    const rowsOf = () => r.list.map((e, i) => { const w = whoOf(e); return [r.list.length - i, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || curYr(), e.code) || e.itemName || '', w.id, w.name, e.amount, spouseName(e), e.channel, e.memo || '']; });
    const drawList = () => {
      const total = r.list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      el('[data-count]').textContent = `검색결과 (${r.list.length}건, 합계 : ${won(total)})`;
      el('[data-list]').innerHTML = r.list.length ? `<table class="fin-list fin-entries"><thead><tr>${HEAD.map(h => `<th>${h.t}</th>`).join('')}<th>수 정</th><th>삭 제</th></tr></thead><tbody>
        ${rowsOf().map((row, i) => `<tr class="${r.editing && r.editing.id === r.list[i].id ? 'editing' : ''}">${row.map((v, j) => `<td class="${j === 8 ? 'num' : j === 5 || j === 11 ? 'left' : ''}">${esc(j === 8 ? won(v) : v)}</td>`).join('')}
          <td><button class="fin-ico ok" data-edit="${i}" title="수정">✔</button></td><td><button class="fin-ico del" data-del="${i}" title="삭제">✖</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel"><b>검색된 수입기록이 없습니다.</b></div>';
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const e = r.list[Number(b.dataset.edit)];
        r.editing = e; r.date = e.date; r.week = e.week; r.fy = e.fy; r.code = e.code; r.channel = e.channel || '오프라인';
        r.who = e.memberId ? person('m', memberById(e.memberId)) : e.donorId ? person('d', donorById(e.donorId)) : null;
        r.nameText = e.nameText || ''; r.unit = 1; r.amount = won(e.amount); r.memo = e.memo || ''; r.spouseOn = !!e.spouseId || !r.who;
        viewIncome(m).then(() => window.scrollTo(0, 0));
      }));
      $$('[data-del]', m).forEach(b => b.addEventListener('click', async () => {
        const e = r.list[Number(b.dataset.del)];
        if (!confirm(`${compact(e.date)} ${whoOf(e).name} ${won(e.amount)}원 기록을 삭제할까요?`)) return;
        busy(true);
        try { await saveEntry(st.book, { ...e, deleted: true, deletedAt: nowIso(), deletedBy: FS.email }, e); r.list = r.list.filter(x => x.id !== e.id); drawList(); toast('삭제했습니다'); }
        catch (x) { toast(x.message); } finally { busy(false); }
      }));
    };
    el('[data-xls]').addEventListener('click', () => downloadXls(`수입헌금기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`, HEAD, rowsOf(), `${bookName(st.book)} 수입헌금기록 · 기간 : ${compact(r.from)}~${compact(r.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(`수입헌금기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`, HEAD, rowsOf()));
    el('[data-multi]').addEventListener('click', () => openMulti(m));
    el('[data-bulk]').addEventListener('click', () => openBulk(m));
    if (!r.searched) { r.searched = true; try { r.list = await queryEntries(st.book, r.from, r.to); } catch (x) { toast(x.message); } }
    drawList();
  }

  /* ---------- 교인 외 헌금자 등록 ---------- */
  async function addDonor(name, memo = '') {
    name = String(name || '').trim();
    if (!name) { toast('이름을 먼저 넣어 주세요'); return null; }
    await loadDonors(true);
    const same = st.donors.filter(d => norm(d.name) === norm(name));
    if (same.length && !confirm(`교인 외 헌금자에 ‘${name}’(${same.map(d => d.no).join(', ')}번)이 이미 있습니다. 그래도 새로 등록할까요?`)) return null;
    if (!same.length && !confirm(`‘${name}’ 님을 교인 외 헌금자로 등록할까요?\n(교적에는 들어가지 않고 재정에만 등록됩니다)`)) return null;
    const { F, db } = await fs();
    busy(true);
    try {
      for (let t = 0; t < 5; t++) {
        const no = Math.max(DONOR_START - 1, ...st.donors.map(d => Number(d.no) || 0)) + 1 + t;
        const ref = F.doc(db, 'finance', '_settings', 'donors', String(no));
        const ok = await F.runTransaction(db, async tx => {
          const cur = await tx.get(ref);
          if (cur.exists()) return false;
          tx.set(ref, { no, name, memo, active: true, createdAt: nowIso(), createdBy: FS.email, updatedBy: FS.email });
          return true;
        });
        if (ok !== false) { await loadDonors(true); toast(`${name} 님을 ${no}번으로 등록했습니다`); return st.donors.find(d => d.no === no) || { id: String(no), no, name, active: true }; }
      }
      throw new Error('번호를 정하지 못했습니다. 다시 눌러 주세요.');
    } catch (e) { toast(denied(e) ? '등록 권한이 없습니다 (보안 규칙에 donors 줄이 있는지 확인해 주세요)' : e.message); return null; }
    finally { busy(false); }
  }
  async function viewDonors(m) {
    m.innerHTML = `${title('교인 외 헌금자')}
      <div class="fin-note">※ 교적에 없는 분(타교인·가족 중 비교인·단체 등)을 재정에만 등록합니다. ${DONOR_START}번부터 번호가 붙고, 기부금 영수증도 교인과 똑같이 발급됩니다.</div>
      <table class="fin-form"><tr><th>이름</th><td><input class="fi" data-dname style="width:180px"> 비고 <input class="fi" data-dmemo style="width:260px" placeholder="예: 타교인, 단체"></td>
        <td class="fin-right"><button class="fb fb-blue" data-dadd>등록</button></td></tr></table>
      <div data-dlist><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const draw = async () => {
      try { await loadDonors(true); } catch (e) { $('[data-dlist]', m).innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
      $('[data-dlist]', m).innerHTML = `<div class="fin-count">교인 외 헌금자 ${st.donors.length}명</div>
        <table class="fin-list"><thead><tr><th>ID</th><th>이 름</th><th>비 고</th><th>등록일</th><th>사용</th></tr></thead><tbody>
        ${st.donors.length ? st.donors.map(d => `<tr class="${d.active === false ? 'gone' : ''}"><td>${esc(d.no)}</td><td>${esc(d.name)}</td><td class="left">${esc(d.memo || '')}</td><td>${esc(String(d.createdAt || '').slice(0, 10))}</td>
          <td><button class="fb fb-gray fb-sm" data-tog="${esc(d.id)}">${d.active === false ? '다시 쓰기' : '그만 쓰기'}</button></td></tr>`).join('')
          : '<tr><td colspan="5" class="fin-empty">아직 등록한 분이 없습니다.</td></tr>'}</tbody></table>`;
      $$('[data-tog]', m).forEach(b => b.addEventListener('click', async () => {
        const d = st.donors.find(x => x.id === b.dataset.tog);
        const { F, db } = await fs();
        const { id, ...rest } = d;
        try { await F.setDoc(F.doc(db, 'finance', '_settings', 'donors', id), { ...rest, active: d.active === false, updatedAt: nowIso(), updatedBy: FS.email }); draw(); }
        catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
      }));
    };
    $('[data-dadd]', m).addEventListener('click', async () => { if (await addDonor($('[data-dname]', m).value, $('[data-dmemo]', m).value.trim())) { $('[data-dname]', m).value = ''; $('[data-dmemo]', m).value = ''; draw(); } });
    draw();
  }

  /* ---------- 다중 입력하기: 날짜·항목·구분은 같고, 사람·금액만 여러 줄 ---------- */
  async function openMulti(m) {
    const r = recState();
    const yr = st.years[st.book + '/' + r.fy];
    const it = itemsOf(yr, 'in').find(x => x.code === r.code && !x.parent);
    if (!it) { toast('먼저 위에서 수입항목을 골라 주세요'); return; }
    const box = document.createElement('div');
    box.className = 'fin-modal';
    const N = 15;
    box.innerHTML = `<div class="fin-modal-in">
      <h3>다중 입력하기 <span class="fin-muted">${esc(bookName(st.book))} · ${compact(r.date)} (${r.week}주) · ${esc(it.name)} · ${esc(r.channel)}</span></h3>
      <div class="fin-hint">이름 또는 ID를 넣고 Tab을 누르면 교인을 찾습니다. 금액은 R·T·Y 단축키를 쓸 수 있습니다. 찾지 못한 이름은 ID 0(이름만)으로 저장됩니다.</div>
      <table class="fin-list fin-multi"><thead><tr><th>No.</th><th>ID / 이름</th><th>찾은 분</th><th>금액</th><th>비고</th></tr></thead><tbody>
      ${Array.from({ length: N }, (_, i) => `<tr data-row="${i}"><td>${i + 1}</td><td><input class="fi" data-q></td><td class="left" data-found></td><td><input class="fi fi-amt" data-a></td><td><input class="fi" data-memo></td></tr>`).join('')}
      </tbody></table>
      <div class="fin-actions"><button class="fb fb-save" data-ok>모두 저장</button> <button class="fb fb-gray" data-close>닫기</button> <b data-sum></b></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const rows = $$('[data-row]', box).map(tr => ({ tr, who: null, name: '' }));
    const sum = () => { const t = rows.reduce((s, x) => s + (Number(digits($('[data-a]', x.tr).value)) || 0), 0); $('[data-sum]', box).textContent = `합계 ${won(t)}원`; };
    rows.forEach(x => {
      const q = $('[data-q]', x.tr), a = $('[data-a]', x.tr), f = $('[data-found]', x.tr);
      q.addEventListener('change', () => {
        const v = q.value.trim(); x.who = null; x.name = '';
        if (!v) { f.textContent = ''; return; }
        const byId = digits(v) === norm(v);
        const exact = findPeople(v).filter(p => byId || norm(p.name) === norm(v));
        if (exact.length === 1) { x.who = exact[0]; f.innerHTML = `${esc(x.who.name)} <span class="fin-muted">ID ${esc(x.who.shownId || '-')} · ${esc(x.who.kind === 'd' ? '교인 외' : '세대주 ' + (x.who.headName || '-'))}</span>`; }
        else if (exact.length > 1) { f.innerHTML = `<select class="fi" data-dup>${exact.map((p, i) => `<option value="${i}">${esc(p.name)} (ID ${esc(p.shownId || '-')} · 세대주 ${esc(p.headName || '-')})</option>`).join('')}</select>`; x.who = exact[0]; $('[data-dup]', f).addEventListener('change', e => { x.who = exact[Number(e.target.value)]; }); }
        else if (byId) { f.innerHTML = `<span class="fin-bad">ID ${esc(v)} 없음</span>`; }
        else { x.name = v; f.innerHTML = `<span class="fin-muted">ID 0 · ${esc(v)} (이름만)</span>`; }
      });
      a.addEventListener('input', () => { const v = digits(a.value); a.value = v ? won(v) : ''; sum(); });
      a.addEventListener('keydown', e => { const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()]; if (mul) { e.preventDefault(); const v = Number(digits(a.value)) || 0; a.value = v ? won(v * mul) : ''; sum(); } });
    });
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-ok]', box).addEventListener('click', async () => {
      const list = rows.map(x => ({ x, amount: Number(digits($('[data-a]', x.tr).value)) || 0, memo: $('[data-memo]', x.tr).value.trim() })).filter(y => y.amount && (y.x.who || y.x.name));
      if (!list.length) { toast('저장할 줄이 없습니다'); return; }
      if (!confirm(`${list.length}건을 저장합니다. 계속할까요?`)) return;
      const entries = list.map(({ x, amount, memo }) => {
        const sp = x.who ? spouseOf(x.who) : null;
        return { kind: 'in', fy: r.fy, week: Number(r.week) || weekOf(r.date), date: r.date, code: it.code, itemName: it.name,
          memberId: x.who && x.who.kind === 'm' ? x.who.id : '', donorId: x.who && x.who.kind === 'd' ? x.who.id : '', nameText: x.who ? '' : x.name,
          householdId: x.who ? x.who.householdId : '', spouseId: sp ? sp.id : '', amount, channel: r.channel, memo };
      });
      busy(true);
      try {
        await saveMany(st.book, entries);
        toast(`${entries.length}건을 저장했습니다`);
        close();
        if (r.date < r.from) r.from = r.date;
        if (r.date > r.to) r.to = r.date;
        r.list = await queryEntries(st.book, r.from, r.to);
        viewIncome(m);
      } catch (e) { toast(e.message); } finally { busy(false); }
    });
    $('[data-q]', rows[0].tr).focus();
  }

  /* ---------- 엑셀일괄입력 ---------- */
  async function openBulk(m) {
    const r = recState();
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>엑셀일괄입력 <span class="fin-muted">${esc(bookName(st.book))}</span></h3>
      <div class="fin-hint">엑셀 첫 줄에 칸 제목을 넣어 주세요: <b>날짜 · 코드(또는 항목) · ID · 이름 · 금액 · 입금구분 · 비고</b> (주·회계년도는 날짜로 자동). ID가 있으면 ID로, 없으면 이름으로 교인을 찾습니다.</div>
      <div class="fin-actions"><input type="file" accept=".xls,.xlsx,.csv" data-file> <button class="fb fb-gray" data-sample>보기 파일 내려받기</button></div>
      <div data-prev></div>
      <div class="fin-actions"><button class="fb fb-save" data-ok disabled>저장</button> <button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-sample]', box).addEventListener('click', () => downloadXls('엑셀일괄입력_보기', ['날짜', '코드', 'ID', '이름', '금액', '입금구분', '비고'].map(t => ({ t })), [[compact(today()), '100020', '', '홍길동', '10000', '오프라인', '']]));
    let ready = [];
    $('[data-file]', box).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      busy(true);
      try {
        const grids = await O.ui.readGrids(file);
        const grid = grids.find(g => g.some(row => row.some(c => /금액/.test(String(c))))) || grids[0] || [];
        const hi = grid.findIndex(row => row.some(c => /금액/.test(String(c))));
        if (hi < 0) throw new Error('‘금액’ 칸 제목을 찾지 못했습니다.');
        const H = grid[hi].map(h => norm(h).toLowerCase());
        const col = (...names) => H.findIndex(h => names.some(n => h === n || h.includes(n)));
        const c = { date: col('날짜', '일자'), code: col('코드', 'code'), item: col('항목'), id: col('id', '아이디'), name: col('이름', '성명'), amt: col('금액'), ch: col('입금구분', '구분'), memo: col('비고', '메모') };
        const out = [];
        for (const row of grid.slice(hi + 1)) {
          const get = k => c[k] >= 0 ? String(row[c[k]] ?? '').trim() : '';
          const amount = Number(digits(get('amt')));
          if (!amount) continue;
          const date = parseDay(get('date')) || r.date;
          const fy = fyOf(date);
          const yr = await loadYear(st.book, fy);
          let it = itemsOf(yr, 'in').find(x => x.code === get('code') && !x.parent) || itemsOf(yr, 'in').find(x => !x.parent && get('item') && norm(x.name) === norm(get('item').split(' ').pop()));
          if (!it && !get('code') && !get('item') && r.code) it = itemsOf(yr, 'in').find(x => x.code === r.code && !x.parent);
          let who = null, nameText = '', note = '';
          const id = digits(get('id'));
          if (id && id !== '0') { const l = findPeople(id, { includeGone: true }); if (l.length === 1) who = l[0]; else note = `ID ${id} 없음`; }
          if (!who && get('name')) {
            const l = findPeople(get('name'), { includeGone: true }).filter(p => norm(p.name) === norm(get('name')));
            if (l.length === 1) who = l[0]; else { nameText = get('name'); note = note || (l.length > 1 ? `같은 이름 ${l.length}명 → 이름만` : '교인 아님 → ID 0'); }
          }
          const sp = who ? spouseOf(who) : null;
          out.push({ ok: !!it && !!(who || nameText), note: it ? note : '항목 코드 없음', who, e: { kind: 'in', fy, week: weekOf(date), date, code: it ? it.code : '', itemName: it ? it.name : '',
            memberId: who && who.kind === 'm' ? who.id : '', donorId: who && who.kind === 'd' ? who.id : '', nameText, householdId: who ? who.householdId : '', spouseId: sp ? sp.id : '',
            amount, channel: /온라인|계좌|이체/.test(get('ch')) ? '온라인' : '오프라인', memo: get('memo') } });
        }
        ready = out.filter(x => x.ok).map(x => x.e);
        const total = ready.reduce((s, x) => s + x.amount, 0);
        $('[data-prev]', box).innerHTML = `<div class="fin-count">읽은 줄 ${out.length} · 저장할 줄 <b>${ready.length}</b> (합계 ${won(total)}원)${out.length - ready.length ? ` · <span class="fin-bad">빠지는 줄 ${out.length - ready.length}</span>` : ''}</div>
          <div class="fin-scroll"><table class="fin-list"><thead><tr><th>날짜</th><th>주</th><th>코드</th><th>항목</th><th>ID</th><th>이름</th><th>금액</th><th>구분</th><th>비고</th><th>확인</th></tr></thead><tbody>
          ${out.map(x => `<tr class="${x.ok ? '' : 'bad'}"><td>${compact(x.e.date)}</td><td>${x.e.week}</td><td>${esc(x.e.code)}</td><td>${esc(x.e.itemName)}</td><td>${esc(x.who ? x.who.shownId : '0')}</td><td>${esc(x.who ? x.who.name : x.e.nameText)}</td><td class="num">${won(x.e.amount)}</td><td>${esc(x.e.channel)}</td><td class="left">${esc(x.e.memo)}</td><td class="left">${esc(x.ok ? x.note : (x.note || '저장 안 됨'))}</td></tr>`).join('')}</tbody></table></div>`;
        $('[data-ok]', box).disabled = !ready.length;
      } catch (x) { $('[data-prev]', box).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });
    $('[data-ok]', box).addEventListener('click', async () => {
      if (!ready.length || !confirm(`${ready.length}건을 저장합니다. 계속할까요?`)) return;
      busy(true);
      try {
        await saveMany(st.book, ready);
        toast(`${ready.length}건을 저장했습니다`);
        const ds = ready.map(x => x.date).sort();
        if (ds[0] < r.from) r.from = ds[0];
        if (ds[ds.length - 1] > r.to) r.to = ds[ds.length - 1];
        r.list = await queryEntries(st.book, r.from, r.to);
        close(); viewIncome(m);
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
  }

  /* ====================== 6. 수입검색 ====================== */
  const GROUPS = [['list', '목록'], ['item', '항목별 합계'], ['person', '개인별 합계'], ['week', '주별 합계'], ['month', '월별 합계'], ['channel', '입금구분별 합계']];
  // 수입검색 정렬: 날짜 · 코드 · 이름(ㄱㄴㄷ) · 금액 · 항목(이름) · 입력순
  const SORT_KEYS = [['date', '날짜'], ['code', '코드'], ['name', '이름'], ['amount', '금액'], ['item', '항목'], ['input', '입력순']];
  const tsOf = e => { const c = e.createdAt; return !c ? 0 : typeof c.toMillis === 'function' ? c.toMillis() : c.seconds ? c.seconds * 1000 : (typeof c === 'number' ? c : Date.parse(c) || 0); };
  function sortEntries(list, keys, yr) {
    const ko = (a, b) => a === b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b, 'ko');
    const val = {
      date: e => e.date || '', code: e => String(e.code || ''), amount: e => Number(e.amount) || 0, input: e => tsOf(e),
      name: e => whoOf(e).name || '', item: e => itemPath(st.years[st.book + '/' + e.fy] || yr, e.code) || e.itemName || ''
    };
    const cmp = {
      date: (a, b) => a.localeCompare(b), code: (a, b) => a.localeCompare(b), amount: (a, b) => a - b, input: (a, b) => a - b, name: ko, item: ko
    };
    const ks = (keys || []).filter(k => k[0] && val[k[0]]);
    const memo = new Map(list.map(e => [e, ks.map(([k]) => val[k](e))]));
    list.sort((a, b) => {
      const va = memo.get(a), vb = memo.get(b);
      for (let i = 0; i < ks.length; i++) {
        const [k, d] = ks[i];
        let r = cmp[k](va[i], vb[i]);
        // 이름·항목이 빈 것은 오름·내림 상관없이 맨 뒤
        if ((k === 'name' || k === 'item') && (!va[i] || !vb[i])) { if (r) return r; continue; }
        if (r) return d === 'desc' ? -r : r;
      }
      return tsOf(a) - tsOf(b) || String(a.id).localeCompare(String(b.id));
    });
    return list;
  }
  async function viewSearch(m) {
    if (!st.srch) { const [from, to] = periodOf('month'); st.srch = { from, to, code: '', q: '', channel: '', memo: '', group: 'list', list: [], searched: false, fy: fyOf(today()) }; }
    const s = st.srch;
    if (!s.sort) s.sort = ls.get('gj_fin_sort', null) || [['date', 'desc'], ['input', 'desc'], ['', 'asc']];
    m.innerHTML = `${title('수입검색')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { [yr] = await Promise.all([loadYear(st.book, s.fy), loadPeople()]); } catch (e) { m.innerHTML = `${title('수입검색')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    m.innerHTML = `${title('수입검색')}
      <table class="fin-form fin-rec">
        <tr><th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}"> ${periodHtml()}</td>
          <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr>
        <tr><th>수입항목</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select> <select class="fi fi-item" data-code>${itemOptions(yr, 'in', s.code, { leafOnly: false })}</select>
            <span class="fin-hint">위 항목을 고르면 그 아래 항목까지 함께 찾습니다</span></td>
          <th>입금구분</th><td><select class="fi" data-ch><option value="">전체</option>${CHANNELS.map(c => `<option ${c === s.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th>이름·ID</th><td><input class="fi" data-q value="${esc(s.q)}" placeholder="이름 또는 ID (비우면 전체)" style="width:200px"> <span class="fin-lbl">비고</span> <input class="fi" data-memo value="${esc(s.memo)}" style="width:180px"></td>
          <th>보기</th><td><select class="fi" data-group>${GROUPS.map(([k, l]) => `<option value="${k}" ${k === s.group ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr>
        <tr data-sortrow><th>정렬</th><td colspan="3"><span class="fin-sortbar">${s.sort.map((x, i) => `<span class="fin-sortone"><b>${i + 1}</b><select class="fi" data-sk="${i}">${(i ? [['', '(없음)']] : []).concat(SORT_KEYS).map(([k, l]) => `<option value="${k}" ${k === x[0] ? 'selected' : ''}>${l}</option>`).join('')}</select><select class="fi" data-sd="${i}"><option value="asc" ${x[1] === 'asc' ? 'selected' : ''}>▲</option><option value="desc" ${x[1] === 'desc' ? 'selected' : ''}>▼</option></select></span>`).join('')}</span>
          <span class="fin-hint">▲ 작은 것·ㄱ부터, ▼ 큰 것·최근부터. 1번이 같으면 2번, 그다음 3번으로 정렬합니다</span></td></tr>
      </table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-gray" data-print>인쇄</button> <b data-count></b></div>
      <div data-out></div>${footer()}`;
    const el = x => $(x, m);
    el('[data-fy]').addEventListener('change', async e => { s.fy = Number(e.target.value); const y = await loadYear(st.book, s.fy); el('[data-code]').innerHTML = itemOptions(y, 'in', s.code, { leafOnly: false }); });
    let table = { head: [], rows: [] };
    const draw = () => {
      const y = st.years[st.book + '/' + s.fy];
      const codes = s.code ? new Set(codesUnder(y, s.code)) : null;
      const qs = norm(s.q), qd = digits(s.q);
      const list = s.list.filter(e => (!codes || codes.has(e.code)) && (!s.channel || e.channel === s.channel) && (!s.memo || String(e.memo || '').includes(s.memo)) &&
        (!qs || (() => { const w = whoOf(e); return qd && qd === qs ? w.id === qd : norm(w.name).includes(qs); })()));
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-count]').textContent = `검색결과 (${list.length}건, 합계 : ${won(total)})`;
      el('[data-sortrow]').hidden = s.group !== 'list';
      if (s.group === 'list') sortEntries(list, s.sort, y);
      const groupBy = (keyFn, labelFn) => {
        const mp = new Map();
        list.forEach(e => { const k = keyFn(e); const g = mp.get(k) || { k, n: 0, sum: 0, e }; g.n++; g.sum += Number(e.amount) || 0; mp.set(k, g); });
        return [...mp.values()].map(g => ({ ...g, label: labelFn(g) }));
      };
      if (s.group === 'list') {
        table = { head: [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: 'ID' }, { t: '이 름' }, { t: '금 액', num: true }, { t: '배우자' }, { t: '입금구분' }, { t: '비 고' }],
          rows: list.map((e, i) => { const w = whoOf(e); return [i + 1, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || y, e.code) || e.itemName, w.id, w.name, e.amount, spouseName(e), e.channel, e.memo || '']; }) };
      } else {
        let gs = [];
        if (s.group === 'item') gs = groupBy(e => e.code, g => [g.k, itemPath(y, g.k) || g.e.itemName]).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'person') gs = groupBy(e => e.memberId || (e.donorId ? 'D' + e.donorId : 'T' + e.nameText), g => { const w = whoOf(g.e); return [w.id, w.name]; }).sort((a, b) => b.sum - a.sum);
        if (s.group === 'week') gs = groupBy(e => e.date.slice(0, 7) + '-' + e.week, g => [g.k.slice(0, 7).replace('-', '년 ') + '월', g.e.week + '주']).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'month') gs = groupBy(e => e.date.slice(0, 7), g => [g.k.replace('-', '년 ') + '월', '']).sort((a, b) => a.k.localeCompare(b.k));
        if (s.group === 'channel') gs = groupBy(e => e.channel || '-', g => [g.k, '']);
        const h2 = { item: ['코드', '항목'], person: ['ID', '이름'], week: ['월', '주'], month: ['월', ''], channel: ['입금구분', ''] }[s.group];
        table = { head: [{ t: h2[0] }, { t: h2[1] }, { t: '건수', num: true }, { t: '합계', num: true }, { t: '비율' }],
          rows: gs.map(g => [g.label[0], g.label[1], g.n, g.sum, total ? (g.sum / total * 100).toFixed(1) + '%' : '']) };
        if (gs.length) table.rows.push(['합 계', '', list.length, total, '100%']);
      }
      el('[data-out]').innerHTML = table.rows.length ? `<table class="fin-list${s.group === 'list' ? ' fin-entries' : ''}"><thead><tr>${table.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
        ${table.rows.map((row, i) => `<tr class="${s.group !== 'list' && i === table.rows.length - 1 ? 'total' : ''}">${row.map((v, j) => `<td class="${table.head[j].num ? 'num' : ''}">${esc(table.head[j].num ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel"><b>검색된 수입기록이 없습니다.</b></div>';
    };
    const run = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      Object.assign(s, { from: a, to: b, code: el('[data-code]').value, q: el('[data-q]').value.trim(), channel: el('[data-ch]').value, memo: el('[data-memo]').value.trim(), group: el('[data-group]').value });
      busy(true);
      try { s.list = await queryEntries(st.book, a, b); s.searched = true; draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    el('[data-q]').addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    el('[data-group]').addEventListener('change', () => { s.group = el('[data-group]').value; if (s.searched) draw(); });
    $$('[data-sk], [data-sd]', m).forEach(x => x.addEventListener('change', () => {
      s.sort = s.sort.map((_, i) => [el(`[data-sk="${i}"]`).value, el(`[data-sd="${i}"]`).value]);
      ls.set('gj_fin_sort', s.sort);
      if (s.searched) draw();
    }));
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); run(); });
    const fname = () => `수입검색_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}`;
    el('[data-xls]').addEventListener('click', () => downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} 수입검색 · 기간 : ${compact(s.from)}~${compact(s.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(fname(), table.head, table.rows));
    el('[data-print]').addEventListener('click', () => window.print());
    if (s.searched) draw();
  }

  /* ====================== 기간단위검색(결산) ======================
   * 지금 쓰는 결산서와 같은 계산
   *   예산 · 이전결산누계(회계연도 시작 ~ 기간 전날) · 기간결산 · 결산누계 · 달성률(수입)/집행률(지출) · 차액
   *   차액: 수입 = 결산누계 − 예산, 지출 = 예산 − 결산누계
   *   위 항목은 아래 항목의 합. 수입부총계/지출부총계 = 맨 위(0단계) 항목의 합
   *   전기이월: 기간결산 = 기간이 시작될 때 남은 돈, 결산누계 = 그해 처음 넘어온 돈(예산 화면에서 넣음)
   *   차기이월: 기간결산 = 기간이 끝날 때 남은 돈,   결산누계 = 지금까지 남은 돈
   *   총액(수입) = 수입부총계 + 전기이월, 총액(지출) = 지출부총계 + 차기이월 → 두 총액이 같아야 함
   */
  async function queryAll(book, from, to) {
    const { F, db } = await fs();
    let snap;
    try { snap = await F.getDocs(F.query(F.collection(db, 'finance', book, 'entries'), F.where('date', '>=', from), F.where('date', '<=', to))); }
    catch (e) { throw fail(e, '기록을 읽을'); }
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted);
  }
  const pct = (a, b) => { if (!b) return '0%'; const v = Math.round(a / b * 1000) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)) + '%'; };
  // 항목별 합계 → 위 항목은 아래 항목 합 (자기 코드로 직접 들어간 금액도 더함)
  function rollUp(items, own) {
    const out = items.map(it => ({ ...it, v: own[it.code] || 0 }));
    for (let i = out.length - 1; i >= 0; i--) {
      for (let j = i + 1; j < out.length && out[j].level > out[i].level; j++) if (out[j].level === out[i].level + 1) out[i].v += out[j].v;
    }
    return out;
  }
  function budgetOf(yr, items) {
    const b = (yr && yr.budget) || {};
    const leaf = {}; items.forEach(it => { if (!it.parent) leaf[it.code] = Number(b[it.code]) || 0; });
    const rolled = rollUp(items, leaf);
    // 아래 항목에 예산이 하나도 없으면 위 항목에 직접 넣은 예산을 씀
    return Object.fromEntries(rolled.map(it => [it.code, it.parent && !it.v ? (Number(b[it.code]) || 0) : it.v]));
  }
  async function buildReport(book, fy, from, to) {
    const yr = await loadYear(book, fy);
    const [fyStart] = fyRange(fy);
    const list = await queryAll(book, fyStart, to);
    const sumBy = (kind, a, b) => { const o = {}; list.forEach(e => { if ((e.kind || 'in') === kind && e.date >= a && e.date <= b) o[e.code] = (o[e.code] || 0) + (Number(e.amount) || 0); }); return o; };
    const dayBefore = d => { const x = toDate(d); x.setDate(x.getDate() - 1); return ymd(x); };
    const prevEnd = dayBefore(from);
    const side = kind => {
      const items = itemsOf(yr, kind);
      const bud = budgetOf(yr, items);
      const prev = rollUp(items, from > fyStart ? sumBy(kind, fyStart, prevEnd) : {});
      const cur = rollUp(items, sumBy(kind, from, to));
      const rows = items.map((it, i) => {
        const B = bud[it.code] || 0, P = prev[i].v, C = cur[i].v, T = P + C;
        return { code: it.code, name: it.name, level: it.level, B, P, C, T, rate: pct(T, B), diff: kind === 'in' ? T - B : B - T };
      });
      const tops = rows.filter(r => r.level === 0);
      const sub = ['B', 'P', 'C', 'T'].reduce((o, k) => { o[k] = tops.reduce((s2, r) => s2 + r[k], 0); return o; }, {});
      return { rows, sub, kind, items };
    };
    const inc = side('in'), exp = side('out');
    const carryIn = Number(yr.carryIn) || 0;                                     // 그해 처음 넘어온 돈
    const startBal = carryIn + inc.sub.P - exp.sub.P;                            // 기간 시작 때 남은 돈
    const endBal = startBal + inc.sub.C - exp.sub.C;                             // 기간 끝 남은 돈
    const nowBal = carryIn + inc.sub.T - exp.sub.T;                              // 누계로 남은 돈 (= endBal)
    const special = (code, name, B, P, C, T, kind) => ({ code, name, level: 0, B, P, C, T, rate: pct(T, B), diff: kind === 'in' ? T - B : B - T, special: true });
    inc.rows.push(special('999901', '수입부총계', inc.sub.B, inc.sub.P, inc.sub.C, inc.sub.T, 'in'));
    inc.rows.push({ ...special('999902', '전기이월', 0, null, startBal, carryIn, 'in'), diff: 0, rate: '0%' });
    inc.rows.push({ ...special('999903', '총액', inc.sub.B, null, inc.sub.C + startBal, inc.sub.T + carryIn, 'in') });
    exp.rows.push(special('999901', '지출부총계', exp.sub.B, exp.sub.P, exp.sub.C, exp.sub.T, 'out'));
    exp.rows.push({ ...special('999902', '차기이월', 0, null, endBal, nowBal, 'out'), rate: '0%', diff: -nowBal });
    exp.rows.push(special('999903', '총액', exp.sub.B, null, exp.sub.C + endBal, exp.sub.T + nowBal, 'out'));
    return { fy, from, to, prevEnd, fyStart, list, inc, exp, count: list.length, ok: inc.rows[inc.rows.length - 1].T === exp.rows[exp.rows.length - 1].T };
  }
  const signLabels = () => (Array.isArray(st.settings.sign) && st.settings.sign.length ? st.settings.sign : SIGN_DEFAULT);
  const signBox = () => `<div id='signBox' align='right' class="fin-sign"><table border='1'><tr height='22' align='center'>${signLabels().map(l => `<td width='70'>${esc(l)}</td>`).join('')}</tr><tr height='80' align='center'>${signLabels().map(() => '<td></td>').join('')}</tr></table></div>`;
  const BG = ['#8b9dc3', '#dfe3ee', '#f7f7f7', '#ffffff'];
  // 화면 · 인쇄 · 엑셀이 모두 이 한 가지 모양을 씀
  function reportHtml(R, { forExcel = false, screen = false } = {}) {
    const n = v => v === null || v === undefined ? '' : won(v);
    const numTd = (v, c, dk) => `<td class="${c}${dk && v ? ' fin-dk' : ''}"${dk && v ? ` data-dk="${dk}" title="누르면 내역을 봅니다"` : ''} align="right" style="mso-number-format:\#\,0;text-align:right;">${n(v)}</td>`;
    // 휴대폰: 처음부터 본 결산이면 '예산·결산누계·달성률', 기간만 본 결산이면 '기간결산·결산누계·달성률'
    const fromStart = R.from === fyRange(R.fy)[0];
    const dk = (side, r, col) => screen && !r.special && side.kind ? `${side.kind}|${r.code}|${col}` : '';
    const name = r => screen ? `<td class="rn fin-lv" style="--lv:${r.level};text-align:left;white-space:nowrap;">${esc(r.name)}</td>`
      : `<td style="padding-left:5px;text-align:left;white-space:nowrap;">&nbsp;&nbsp;${'　　'.repeat(r.level)}${esc(r.name)}</td>`;
    const table = (side, rateLabel) => `<table width='100%' border='1' cellpadding='0' cellspacing='0' class="fin-rep${screen ? ` rep-slim ${fromStart ? 'rs-year' : 'rs-period'}` : ''}">
      <tr align="center" style="height:20px;"><td class="th cd" style="width:60px;">코드</td><td class="th rn" style="width:150px;">분류항목</td><td class="th rb" style="width:80px;">예산</td><td class="th rp" style="width:80px;">이전결산누계</td><td class="th rc" style="width:80px;">기간결산</td><td class="th rt" style="width:80px;">결산누계</td><td class="th rr" style="width:60px;">${rateLabel}</td><td class="th rd" style="width:80px;">차액</td></tr>
      ${side.rows.map(r => `<tr style="height:20px;background-color:${r.special ? BG[0] : BG[Math.min(r.level, 3)]};">
        <td class="cd" style="padding-left:5px;text-align:left;">${esc(r.code)}</td>
        ${name(r)}
        ${numTd(r.B, 'rb')}${numTd(r.P, 'rp', dk(side, r, 'P'))}${numTd(r.C, 'rc', dk(side, r, 'C'))}${numTd(r.T, 'rt', dk(side, r, 'T'))}<td class="rr" align="right">${esc(r.rate)}</td>${numTd(r.diff, 'rd')}</tr>`).join('')}
    </table>`;
    const bar = screen ? `<label class="fin-slimbar"><input type="checkbox" data-showall ${showAll() ? 'checked' : ''}> 자세히 보기 <small>(이전결산누계·${fromStart ? '기간결산' : '예산'}·차액까지)</small></label>` : '';
    const cap = `<p>회계년도 : ${R.fy}년, 기간 : ${compact(R.from)}~${compact(R.to)}</p>`;
    const sub = t => screen ? `<h3 class="fin-sub rep-sub">${t}</h3>` : '';
    const body = `${cap}${bar}${signBox()}<p></p>${sub('수입')}${table(R.inc, '달성률')}
      <div class="fin-pagebreak"></div>${forExcel ? '<p></p>' : ''}${signBox()}<p></p>${sub('지출')}${table(R.exp, '집행률')}`;
    return forExcel ? `<meta http-equiv=Content-Type content="text/html; charset=utf-8"><style>td { mso-number-format:\@; } .th{background:#eeeeee;}</style>${body}` : body;
  }
  // 결산표 금액을 누르면: 그 항목(아래 항목 포함)의 기록을 날짜 순으로
  async function showDrill(R, key) {
    try { await loadPeople(); } catch (x) { /* 이름 없이 보여 줌 */ }
    const [kind, code, col] = key.split('|');
    const side = kind === 'in' ? R.inc : R.exp;
    const items = side.items || [];
    const i = items.findIndex(it => it.code === code);
    if (i < 0) return;
    const codes = new Set([code]);
    for (let j = i + 1; j < items.length && items[j].level > items[i].level; j++) codes.add(items[j].code);
    const nameOf = Object.fromEntries(items.map(it => [it.code, it.name]));
    const [a, b] = col === 'P' ? [R.fyStart, R.prevEnd] : col === 'C' ? [R.from, R.to] : [R.fyStart, R.to];
    const list = (R.list || []).filter(e => (e.kind || 'in') === kind && codes.has(e.code) && e.date >= a && e.date <= b)
      .sort((x, y) => x.date.localeCompare(y.date) || (Number(x.amount) || 0) - (Number(y.amount) || 0));
    const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
    const who = e => kind === 'in' ? whoOf(e).name : (e.payee || '');
    const sig = e => [e.date, Number(e.amount) || 0, e.code, e.memberId || e.donorId || e.nameText || e.payee || '', e.memo || ''].join('|');
    const cnt = {}; list.forEach(e => { const k = sig(e); cnt[k] = (cnt[k] || 0) + 1; });
    const dup = list.filter(e => cnt[sig(e)] > 1).length;
    const multi = codes.size > 1;
    const colName = { P: '이전결산누계', C: '기간결산', T: '결산누계' }[col];
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in fin-drill">
      <div class="fin-drillhead"><h3>${esc(nameOf[code] || code)} <span class="fin-muted">${colName} · ${compact(a)}~${compact(b)}</span></h3><button class="fb fb-gray fin-x" data-close aria-label="닫기">✕ 닫기</button></div>
      <p class="fin-drillsum">${list.length}건 · 합계 <b>${won(total)}</b>원${dup ? ` · <span class="fin-bad">같은 날·같은 금액·같은 내용 ${dup}건 (중복인지 확인해 주세요)</span>` : ''}</p>
      <div class="fin-aggwrap"><table class="fin-list fin-drilltab"><thead><tr><th>번호</th><th>날짜</th><th>금액</th><th>내역</th></tr></thead><tbody>
      ${list.map((e, n) => { const w = who(e); const t = [multi ? nameOf[e.code] || e.itemName || e.code : '', w, e.memo || ''].filter(Boolean).join(' · ');
        return `<tr class="${cnt[sig(e)] > 1 ? 'fin-dup' : ''}"><td>${n + 1}</td><td>${compact(e.date)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(t)}</td></tr>`; }).join('') || '<tr><td colspan="4">기록이 없습니다.</td></tr>'}
      </tbody><tfoot><tr class="total"><td colspan="2">합계</td><td class="num">${won(total)}</td><td></td></tr></tfoot></table></div>
      <div class="fin-actions"><button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector('.fin') || document.body).appendChild(box);
    const esc2 = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { box.remove(); document.removeEventListener('keydown', esc2); };
    $$('[data-close]', box).forEach(x => x.addEventListener('click', close));
    box.addEventListener('click', ev => { if (ev.target === box) close(); });
    document.addEventListener('keydown', esc2);
  }
  async function viewReport(m) {
    if (!st.rep) { const fy = fyOf(today()); const [a] = fyRange(fy); st.rep = { fy, from: a, to: today(), R: null }; }
    const s = st.rep;
    m.innerHTML = `${title('기간단위검색(결산)')}
      <table class="fin-form"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select></td>
        <th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}">
          <i class="fin-br"></i><span class="fin-pwrap"><button class="fb fb-blue" data-pbtn>기간선택</button><span class="fin-pmenu" data-pmenu hidden>
          ${[['all', '회계연도 전체'], ['m', '이번 달'], ['lm', '지난 달'], ['q1', '1분기'], ['q2', '2분기'], ['q3', '3분기'], ['q4', '4분기'], ['h1', '상반기'], ['h2', '하반기']].map(([k, l]) => `<button type="button" data-p="${k}">${l}</button>`).join('')}</span></span></td>
        <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button> <b data-msg></b></div>
      <div class="fin-report" data-out>${s.R ? '' : '<div class="fin-panel">회계년도와 기간을 고르고 [검색]을 눌러 주세요.</div>'}</div>${footer()}`;
    const el = x => $(x, m);
    const fixFy = () => { s.fy = Number(el('[data-fy]').value); };
    el('[data-fy]').addEventListener('change', () => { fixFy(); const [a, b] = fyRange(s.fy); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b < today() ? b : (a > today() ? b : today())); });
    // 기간 빠르게: 회계연도 안에서
    const btn = el('[data-pbtn]'), menu = el('[data-pmenu]');
    btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; if (!menu.hidden) document.addEventListener('click', () => { menu.hidden = true; }, { once: true }); });
    $$('[data-p]', menu).forEach(b => b.addEventListener('click', () => {
      menu.hidden = true; fixFy();
      const [a, z] = fyRange(s.fy), A = toDate(a);
      const mon = k => { const d = new Date(A); d.setMonth(A.getMonth() + k); return d; };
      const span = (k, len) => [ymd(mon(k)), ymd(new Date(mon(k + len).getFullYear(), mon(k + len).getMonth(), 0))];
      const t = new Date();
      const r = { all: [a, z], m: [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0))], lm: [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))],
        q1: span(0, 3), q2: span(3, 3), q3: span(6, 3), q4: span(9, 3), h1: span(0, 6), h2: span(6, 6) }[b.dataset.p];
      el('[data-from]').value = compact(r[0]); el('[data-to]').value = compact(r[1]); run();
    }));
    const draw = () => {
      el('[data-out]').innerHTML = reportHtml(s.R, { screen: true });
      el('[data-out]').onclick = ev => { const td = ev.target.closest('[data-dk]'); if (td) showDrill(s.R, td.dataset.dk).catch(x => toast(x.message)); };
      el('[data-msg]').innerHTML = s.R.ok ? '' : '<span class="fin-bad">수입 총액과 지출 총액이 맞지 않습니다. 이월 금액을 확인해 주세요.</span>';
    };
    const run = async () => {
      fixFy();
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      const [fa, fz] = fyRange(s.fy);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      if (a < fa || b > fz) return toast(`기간은 ${s.fy} 회계연도(${compact(fa)}~${compact(fz)}) 안에서 골라 주세요`);
      s.from = a; s.to = b;
      busy(true);
      try { s.R = await buildReport(st.book, s.fy, a, b); s.book = st.book; draw(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    el('[data-print]').addEventListener('click', () => { if (!s.R) return toast('먼저 [검색]을 눌러 주세요'); printHtml(`${bookName(st.book)} 결산서`, reportHtml(s.R)); });
    el('[data-xls]').addEventListener('click', () => { if (!s.R) return toast('먼저 [검색]을 눌러 주세요'); download(`결산서_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}.xls`, '﻿' + reportHtml(s.R, { forExcel: true }), 'application/vnd.ms-excel;charset=utf-8'); });
    if (s.R && s.book === st.book) draw();
  }
  // 인쇄: 결산서만 새 창에 같은 모양으로
  function printHtml(t, html) {
    const w = window.open('', '_blank');
    if (!w) { toast('팝업이 막혀 있습니다. 화면에서 Ctrl+P 로 인쇄해 주세요.'); window.print(); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(t)}</title><style>.fd-short,.fin-slimbar{display:none!important}.fin-lv{padding-left:calc(8px + var(--lv,0)*28px)} 
      body{font-family:'Malgun Gothic',sans-serif;font-size:12px;margin:16px;color:#000;background:#fff}
      table{border-collapse:collapse} .fin-rep td{border:1px solid #888;padding:2px 4px} .fin-rep td.th{background:#eeeeee;text-align:center}
      .fin-sign table{border-collapse:collapse;margin-left:auto} .fin-sign td{border:1px solid #888}
      .fin-pagebreak{page-break-before:always;break-before:page}
      @page{size:A4;margin:12mm} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    </style></head><body>${html}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => { try { w.print(); } catch (e) { /* 무시 */ } }, 300);
  }

  /* ====================== 옛 자료 가져오기 (지금 쓰던 재정 프로그램의 엑셀) ======================
   * 받는 파일 (여러 개 한꺼번에)
   *   ① 기간단위검색 '상세' 결산 파일: 수입(날짜·분류항목·ID·이름·금액·비고) + 지출(날짜·분류항목·금액·비고)
   *   ② 지출검색 파일: 코드·날짜·분류항목·금액·비고 → 지출은 이 파일의 코드를 그대로 씀 (같은 이름 항목도 정확)
   *   ③ 수입검색 파일: 이름이 없어 가져오지 않고, 합계 확인에만 씀
   * 분류항목 글자(예: '일반재정 주정헌금')를 이 회계의 항목표와 맞춰 코드로 바꿈. ID 는 교적의 기존 ID 로 교인과 연결.
   * 같은 줄을 두 번 넣지 않도록 줄마다 importKey 를 남기고, 이미 있는 것은 건너뜀.
   */
  const htxt = x => String(x || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  function parseOld(text, fname) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const cap = (doc.body.textContent || '').match(/회계년도\s*:\s*(\d{4})년\s*,\s*기간\s*:\s*(\d{8})\s*~\s*(\d{8})/);
    const out = { name: fname, fy: cap ? Number(cap[1]) : 0, inc: [], out: [], code: [], items: [], incList: [] };
    let mode = '', gkind = '', L = null;
    const money = x => { const v = parseFloat(String(x).replace(/[^\d.-]/g, '')); return isNaN(v) ? 0 : Math.round(v); };
    doc.querySelectorAll('tr').forEach(tr => {
      if (tr.querySelector('table')) return;                           // 바깥 표 줄은 건너뜀
      const c = Array.from(tr.children).map(td => htxt(td.textContent));
      const h = c.map(x => x.replace(/\s/g, '').toLowerCase()).join('|');
      if (h === '날짜|분류항목|id|이름|금액|비고') { mode = 'in'; return; }
      if (h === '날짜|분류항목|금액|비고') { mode = 'out'; return; }
      if (h === '코드|날짜|분류항목|금액|비고') { mode = 'code'; return; }
      // 목록 파일: 칸 이름으로 찾음
      if (/(^|\|)code(\||$)/.test(h) && h.includes('날짜') && h.includes('금액') && h.includes('항목')) {
        const H = c.map(x => x.replace(/\s/g, '').toLowerCase());
        const at = (...ns) => H.findIndex(x => ns.includes(x));
        L = { date: at('날짜'), code: at('code'), week: at('주'), path: at('항목'), id: at('id'), name: at('이름'), amount: at('금액'), spouse: at('배우자'),
          ich: at('입금구분'), och: at('출금구분'), rcv: at('수령인'), acct: at('예금주/거래처'), memo: at('비고', '적요') };
        mode = L.och >= 0 || L.rcv >= 0 ? 'olist' : 'ilist';
        return;
      }
      if ((mode === 'olist' || mode === 'ilist') && L) {
        const g = k => L[k] >= 0 ? (c[L[k]] || '') : '';
        if (!/^\d{8}$/.test(g('date')) || !/^\d{3,8}$/.test(g('code'))) return;
        const base = { code: g('code'), date: parseDay(g('date')), path: g('path'), amount: money(g('amount')), memo: g('memo'), week: Number(g('week')) || '' };
        if (mode === 'olist') out.code.push({ ...base, payee: [g('rcv'), g('acct')].filter(Boolean).join(' · '), channel: g('och') });
        else out.incList.push({ ...base, id: g('id'), name: g('name'), channel: g('ich') });
        return;
      }
      if (/^코드\|분류항목\|예산\|이전결산누계\|기간결산\|결산누계\|(달성률|집행률)\|차액$/.test(h)) { mode = 'gyeol'; gkind = h.includes('집행률') ? 'out' : 'in'; return; }
      if (mode === 'gyeol' && c.length === 8 && /^\d{3,8}$/.test(c[0])) {
        if (/^9999/.test(c[0])) {                                         // 부총계·이월·총액 줄은 계산 줄 (전기이월만 가져옴)
          if (gkind === 'in' && c[1].replace(/\s/g, '') === '전기이월') out.carryIn = Number(String(c[5]).replace(/[^\d-]/g, '')) || 0;
          return;
        }
        const raw = String(tr.children[1].textContent || '').replace(/\u00a0/g, ' ').replace(/^[ \t\r\n]+/, '');
        const lvl = Math.floor((raw.match(/^\u3000*/) || [''])[0].length / 2);
        out.items.push({ code: c[0], level: lvl, name: c[1].replace(/^\u3000+/, '').trim(), kind: gkind, budget: Number(String(c[2]).replace(/[^\d-]/g, '')) || 0, total: Number(String(c[5]).replace(/[^\d-]/g, '')) || 0 });
        return;
      }
      const amt = x => Number(String(x).replace(/[^\d-]/g, '')) || 0;
      if (mode === 'in' && c.length === 6 && /^\d{8}$/.test(c[0])) out.inc.push({ date: parseDay(c[0]), path: c[1], id: c[2], name: c[3], amount: amt(c[4]), memo: c[5] });
      else if (mode === 'out' && c.length === 4 && /^\d{8}$/.test(c[0])) out.out.push({ date: parseDay(c[0]), path: c[1], amount: amt(c[2]), memo: c[3] });
      else if (mode === 'code' && c.length === 5 && /^\d{3,8}$/.test(c[0]) && /^\d{8}$/.test(c[1])) out.code.push({ code: c[0], date: parseDay(c[1]), path: c[2], amount: amt(c[3]), memo: c[4] });
    });
    return out;
  }
  // 항목표 → '맨위 … 맨아래' 전체 경로
  function fullPaths(yr, kind) {
    const map = new Map(), stack = [];
    itemsOf(yr, kind).forEach(it => {
      stack.length = it.level; stack[it.level] = it.name;
      const pth = norm(stack.slice(0, it.level + 1).join(' '));
      map.set(pth, (map.get(pth) || []).concat(it.code));
    });
    return map;
  }
  // ['선교재정','일반선교','선교후원'] 을 항목표에 더함. 이미 있는 위 항목은 그대로 쓰고, 없는 것만 만듦
  function addPath(items, kind, segs, leafCode) {
    const used = new Set(items.map(i => i.code));
    const free = c => c && /^\d{3,8}$/.test(c) && !used.has(c);
    const newCode = (near) => {                                        // 가까운 코드 근처의 빈 번호, 없으면 같은 종류 맨 끝 + 10
      if (near) for (const c of [near.slice(0, -1) + '0', near.slice(0, -2) + '00', near.slice(0, -3) + '000']) if (free(c)) return c;
      const mine = items.filter(i => i.kind === kind).map(i => Number(i.code)).filter(Boolean);
      const other = items.find(i => i.kind !== kind && /^\d{6}$/.test(i.code));          // 같은 회계의 수입 101xxx → 지출 201000 부터
      let c = mine.length ? Math.max(...mine) + 10 : other ? Number((kind === 'out' ? '2' : '1') + other.code.slice(1, 3) + '000') : (kind === 'in' ? 100010 : 200010);
      while (used.has(String(c))) c += 10;
      return String(c);
    };
    let parentIdx = -1;
    segs.forEach((name, lvl) => {
      // 같은 위 항목 아래(또는 맨 위)에서 같은 이름 찾기
      const start = parentIdx + 1;
      let end = items.length;
      if (parentIdx >= 0) { end = start; while (end < items.length && items[end].level > items[parentIdx].level) end++; }
      let found = -1;
      for (let j = start; j < end; j++) if (items[j].kind === kind && items[j].level === lvl && norm(items[j].name) === norm(name)) { found = j; break; }
      if (found < 0) {
        const isLeaf = lvl === segs.length - 1;
        const code = isLeaf && free(leafCode) ? leafCode : newCode(isLeaf ? null : leafCode);
        used.add(code);
        // 넣을 자리: 위 항목 묶음 끝, 맨 위면 같은 종류 묶음 끝
        let at = end;
        if (parentIdx < 0) { at = items.length; for (let j = items.length - 1; j >= 0; j--) if (items[j].kind === kind) { at = j + 1; break; } if (kind === 'in' && !items.some(i => i.kind === 'in')) at = 0; }
        items.splice(at, 0, { code, level: lvl, name, kind });
        found = at;
      }
      parentIdx = found;
    });
  }
  const pathMap = new Map();          // '회계|수입or지출|분류항목' → 코드  (옛 이름 → 지금 항목)
  const pmKey = (kind, path) => st.book + '|' + kind + '|' + norm(path);
  // 이름이 비슷한 형제 항목 찾기 (예: '사랑관(구관)' ↔ '디모데관(구관)')
  function guessItem(yr, kind, path) {
    const segs = path.split(' ').filter(Boolean), last = norm(segs[segs.length - 1]), parent = norm(segs.slice(0, -1).join(' '));
    const all = []; const stack = [];
    itemsOf(yr, kind).forEach(it => { stack.length = it.level; stack[it.level] = it.name; if (!it.parent) all.push({ code: it.code, path: stack.slice(0, it.level + 1).join(' ') }); });
    const score = (a, b) => { let best = 0; for (let i = 0; i < a.length; i++) for (let j = i + 2; j <= a.length; j++) if (b.includes(a.slice(i, j))) best = Math.max(best, j - i); return best; };
    const sib = all.filter(x => norm(x.path.split(' ').slice(0, -1).join(' ')) === parent).map(x => ({ ...x, s: score(last, norm(x.path.split(' ').pop())) })).sort((a, b) => b.s - a.s);
    return { all, pick: sib.length && sib[0].s >= 2 && (sib.length === 1 || sib[0].s > sib[1].s) ? sib[0].code : '' };
  }
  async function viewImport(m) {
    m.innerHTML = `${title('옛 자료 가져오기')}
      <div class="fin-note">※ 지금까지 쓰던 재정 프로그램에서 내려받은 엑셀을 넣으면 <b>${esc(bookName(st.book))}</b>에 기록으로 옮깁니다. (왼쪽 위 재정종류를 먼저 맞춰 주세요)<br>
        넣을 파일: ① 기간단위검색의 <b>상세 결산</b> 파일(수입·지출 모두) ② <b>지출검색</b> 파일(지출 코드가 정확해짐) ③ 수입검색 파일(합계 확인용). 여러 개를 한꺼번에 골라도 됩니다.<br>
        같은 파일을 두 번 넣어도 이미 옮긴 줄은 건너뜁니다. 저장 전에 미리보기로 확인합니다.</div>
      ${isOwner() && !st.settings.liveSince ? `<div class="fin-panel" style="text-align:left;border:2px solid #d32f2f"><b>[시험 운용 기간에만] 한 해를 처음부터 다시 넣기</b> — 담임목사만 보입니다<br>
        <span class="fin-muted">옛 프로그램과 함께 쓰는 동안, 옛 프로그램의 최종 자료로 통째로 바꿀 때 씁니다. 이 회계의 그 해 기록을 모두 비운 뒤 아래에서 파일을 넣습니다.
          비운 기록은 ‘지움’ 표시로 남고 결산·검색에서는 빠집니다. 시험 삼아 직접 넣은 기록도 함께 비워집니다.</span><br>
        <select class="fi" data-cfy>${fySelect(fyOf(today()))}</select> 회계연도 <button class="fb fb-red" data-clear>${esc(bookName(st.book))}의 이 해 기록 비우기</button> <span data-cprog></span>
        <hr style="border:0;border-top:1px solid #ddd;margin:12px 0">
        <b>정식 운용 시작</b> — 옛 자료를 모두 맞춰 넣고 새 프로그램만 쓰기 시작할 때 누릅니다. <b>누르면 위 ‘비우기’ 기능이 영구히 사라집니다.</b>
        <button class="fb fb-blue" data-golive>정식 운용 시작</button></div>` : ''}
      <div class="fin-actions"><input type="file" accept=".xls,.html,.htm" multiple data-files></div>
      <div data-prev></div>${footer()}`;
    let plan = null;
    $('[data-golive]', m)?.addEventListener('click', async () => {
      const typed = prompt('정식 운용을 시작합니다.\n\n이제부터 ‘한 해 기록 비우기’는 어느 회계에서도, 누구도 쓸 수 없게 됩니다.\n옛 자료(2026년 최종 자료 등)를 모두 맞춰 넣으셨는지 확인해 주세요.\n\n계속하려면 ‘정식 운용’이라고 적어 주세요.');
      if (typed === null) return;
      if (typed.replace(/\s/g, '') !== '정식운용') return toast('‘정식 운용’이라고 적어야 합니다. 아무것도 바꾸지 않았습니다');
      const { F, db } = await fs();
      busy(true);
      try {
        const t = nowIso();
        await F.setDoc(F.doc(db, 'finance', '_settings'), { liveSince: t, liveBy: FS.email, updatedAt: t, updatedBy: FS.email }, { merge: true });
        st.settings.liveSince = t;
        toast('정식 운용을 시작했습니다'); viewImport(m);
      } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
    });
    $('[data-clear]', m)?.addEventListener('click', async () => {
      if (!isOwner() || st.settings.liveSince) return toast('정식 운용 중에는 쓸 수 없습니다');
      const fy = Number($('[data-cfy]', m).value), [from, to] = fyRange(fy), book = st.book, prog = $('[data-cprog]', m);
      const { F, db } = await fs();
      busy(true);
      let list;
      try {
        const snap = await F.getDocs(F.query(F.collection(db, 'finance', book, 'entries'), F.where('date', '>=', from), F.where('date', '<=', to)));
        list = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted);
      } catch (x) { busy(false); toast(denied(x) ? '권한이 없습니다' : x.message); return; }
      busy(false);
      if (!list.length) return toast(`${bookName(book)} ${fy} 회계연도에는 비울 기록이 없습니다`);
      const sum = k => list.filter(e => (e.kind || 'in') === k).reduce((t, e) => t + (Number(e.amount) || 0), 0);
      const n = k => list.filter(e => (e.kind || 'in') === k).length;
      const typed = prompt(`${bookName(book)} ${fy} 회계연도 (${compact(from)} ~ ${compact(to)}) 기록을 모두 비웁니다.\n\n수입 ${n('in').toLocaleString()}건 ${won(sum('in'))}원\n지출 ${n('out').toLocaleString()}건 ${won(sum('out'))}원\n\n비운 뒤에는 옛 자료 파일을 다시 넣어야 결산이 맞습니다.\n계속하려면 아래 칸에 ‘비우기’라고 적어 주세요.`);
      if (typed === null) return;
      if (typed.trim() !== '비우기') return toast('‘비우기’라고 적어야 비웁니다. 아무것도 바꾸지 않았습니다');
      busy(true);
      try {
        const t = nowIso();
        for (let i = 0; i < list.length; i += 400) {
          prog.textContent = `비우는 중… ${i.toLocaleString()} / ${list.length.toLocaleString()}`;
          const b = F.writeBatch(db);
          list.slice(i, i + 400).forEach(e => { const d = { ...e }; delete d.id; b.set(F.doc(db, 'finance', book, 'entries', e.id), { ...d, deleted: true, clearedFor: 'reimport', updatedAt: t, updatedBy: FS.email }); });
          await b.commit();
        }
        await F.setDoc(F.doc(db, 'finance', book, 'log', newId('L')), { at: t, by: FS.email, action: 'clearYear', fy, from, to, count: list.length, sumIn: sum('in'), sumOut: sum('out') });
        prog.innerHTML = `<span class="fin-ok">✔ ${list.length.toLocaleString()}건을 비웠습니다. 이제 아래에서 ${fy} 파일들을 넣어 주세요.</span>`;
        st.rec = null; st.srch = null; st.rep = null; st.exp = null;
        toast('비웠습니다');
      } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); prog.textContent = '일부만 비워졌을 수 있습니다. 같은 단추를 한 번 더 눌러 주세요.'; }
      finally { busy(false); }
    });
    $('[data-files]', m).addEventListener('change', async e => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      busy(true);
      try {
        await loadPeople();
        const parsed = [];
        for (const f of files) {
          const buf = new Uint8Array(await f.arrayBuffer());
          let text = new TextDecoder('utf-8').decode(buf);
          if ((text.match(/�/g) || []).length > 2) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (x) { /* 그대로 */ } }
          parsed.push(parseOld(text, f.name));
        }
        plan = await makePlan(parsed);
        drawPlan();
      } catch (x) { $('[data-prev]', m).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });

    async function makePlan(parsed) {
      const incList = parsed.flatMap(x => x.incList);
      const inc = incList.length ? incList : parsed.flatMap(x => x.inc), outDetail = parsed.flatMap(x => x.out), codeRows = parsed.flatMap(x => x.code);
      const itemFiles = parsed.filter(x => x.items.length);
      const fys = [...new Set(inc.concat(outDetail, codeRows).map(r => fyOf(r.date)).filter(Boolean))].sort();
      if (!fys.length && !itemFiles.length) throw new Error('파일에서 기록 줄을 찾지 못했습니다. 기간단위검색 상세 결산 파일, 지출·수입검색 파일, 결산서 파일인지 확인해 주세요.');
      const years = {};
      for (const fy of fys) years[fy] = await loadYear(st.book, fy);
      const kindOf = (fy, code) => (itemsOf(years[fy], 'in').some(it => it.code === code) ? 'in' : itemsOf(years[fy], 'out').some(it => it.code === code) ? 'out' : '');
      const codeOut = codeRows.filter(r => kindOf(fyOf(r.date), r.code) === 'out');
      const codeIn = codeRows.filter(r => kindOf(fyOf(r.date), r.code) === 'in');
      const codeUnknown = codeRows.filter(r => !kindOf(fyOf(r.date), r.code));
      const unknownCodes = [...new Map(codeUnknown.map(r => [r.code, r.path])).entries()];
      const P = { in: {}, out: {} };
      fys.forEach(fy => { P.in[fy] = fullPaths(years[fy], 'in'); P.out[fy] = fullPaths(years[fy], 'out'); });
      const unknownPath = new Map(), amb = new Map(), people = { linked: 0, zero: 0, missing: new Map() };
      const missing = new Map();                                        // 'kind|fy|경로' → { kind, fy, path }
      const knownCode = new Map(codeRows.map(r => [(/^2/.test(r.code) ? 'out' : 'in') + '|' + norm(r.path), r.code]));   // 분개장·지출검색 파일이 알려 주는 코드
      const miss = (kind, fy, path) => missing.set(kind + '|' + fy + '|' + norm(path), { kind, fy, path });
      codeUnknown.forEach(r => miss(/^2/.test(r.code) ? 'out' : 'in', fyOf(r.date), r.path));
      const entries = [];
      const seenKey = new Map();
      const keyOf = parts => { const k = parts.join('|'); const n = (seenKey.get(k) || 0) + 1; seenKey.set(k, n); return 'old|' + k + '|' + n; };
      // 수입 (상세 결산)
      inc.forEach(r => {
        const fy = fyOf(r.date), codes = r.code && itemsOf(years[fy], 'in').some(it => it.code === r.code) ? [r.code] : pathMap.has(pmKey('in', r.path)) ? [pathMap.get(pmKey('in', r.path))] : (P.in[fy].get(norm(r.path)) || []);
        if (codes.length !== 1) { unknownPath.set('수입 · ' + r.path, (unknownPath.get('수입 · ' + r.path) || 0) + 1); if (!codes.length) miss('in', fy, r.path); return; }
        let who = null, nameText = '';
        const id = digits(r.id);
        if (id && id !== '0') { who = (st.dir || []).find(x => String(x.legacyId || '') === id); who = who ? person('m', who) : null; if (!who) { people.missing.set(id + ' ' + r.name, (people.missing.get(id + ' ' + r.name) || 0) + 1); nameText = r.name; } else people.linked++; }
        else { nameText = r.name; people.zero++; }
        const sp = who ? spouseOf(who) : null;
        const it = itemsOf(years[fy], 'in').find(x => x.code === codes[0]);
        entries.push({ kind: 'in', fy, week: r.week || weekOf(r.date), date: r.date, code: codes[0], itemName: it.name, memberId: who ? who.id : '', donorId: '', nameText, householdId: who ? who.householdId : '', spouseId: sp ? sp.id : '',
          amount: r.amount, channel: r.channel || '', memo: r.memo, importKey: keyOf(['in', r.date, codes[0], id, r.name, r.amount, r.memo]) });
      });
      // 지출: 지출검색 파일이 있으면 그 코드, 없으면 상세 결산의 분류항목으로
      const outSrc = codeOut.length ? codeOut.map(r => ({ ...r, codes: [r.code] })) : outDetail.map(r => ({ ...r, codes: pathMap.has(pmKey('out', r.path)) ? [pathMap.get(pmKey('out', r.path))] : (P.out[fyOf(r.date)].get(norm(r.path)) || []) }));
      outSrc.forEach(r => {
        const fy = fyOf(r.date);
        if (!r.codes.length) { unknownPath.set('지출 · ' + r.path, (unknownPath.get('지출 · ' + r.path) || 0) + 1); miss('out', fy, r.path); return; }
        entries.push({ kind: 'out', fy, week: r.week || '', date: r.date, code: r.codes.length === 1 ? r.codes[0] : '', ambKey: r.codes.length > 1 ? fy + '|' + r.path : '', ambCodes: r.codes.length > 1 ? r.codes : null, pick: '', itemName: '', memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '',
          payee: r.payee || '', amount: r.amount, channel: r.channel || '', memo: r.memo, importKey: keyOf(['out', r.date, r.path, r.amount, r.memo]) });
      });
      // 이미 옮긴 줄
      const ds = entries.map(x => x.date).sort();
      const have = new Set();
      if (ds.length) {
        const { F, db } = await fs();
        const snap = await F.getDocs(F.query(F.collection(db, 'finance', st.book, 'entries'), F.where('date', '>=', ds[0]), F.where('date', '<=', ds[ds.length - 1])));
        snap.docs.forEach(d => { const v = d.data(); if (v.importKey && !v.deleted) have.add(v.importKey); });
      }
      const fresh = entries.filter(x => !have.has(x.importKey));
      // 같은 이름 항목(도서비·활동비·퇴직적립금 등): 결산서 항목별 합계로 금액 묶음을 나눠 봄 → 안 되면 줄마다 고르게
      const totals = {};
      parsed.forEach(x => (x.items || []).forEach(it => { if (x.fy) totals[x.fy + '|' + it.kind + '|' + it.code] = it.total; }));
      fresh.filter(e => e.ambKey).forEach(e => {
        const a = amb.get(e.ambKey) || { key: e.ambKey, fy: e.fy, path: e.ambKey.split('|').slice(1).join('|'), codes: e.ambCodes, list: [], auto: false };
        a.list.push(e); amb.set(e.ambKey, a);
      });
      amb.forEach(a => {
        a.target = a.codes.map(c => totals[a.fy + '|out|' + c]);
        const groups = [...a.list.reduce((mp, e) => mp.set(e.amount, (mp.get(e.amount) || 0) + e.amount), new Map())];
        if (a.codes.length === 2 && a.target.every(t => t !== undefined) && groups.length <= 12) {
          const sols = [];
          for (let mask = 0; mask < (1 << groups.length); mask++) {
            const s0 = groups.reduce((t, g, i) => t + (mask >> i & 1 ? g[1] : 0), 0);
            if (s0 === a.target[0] && groups.reduce((t, g) => t + g[1], 0) - s0 === a.target[1]) sols.push(mask);
          }
          if (sols.length === 1) { const on = new Set(groups.filter((g, i) => sols[0] >> i & 1).map(g => g[0])); a.list.forEach(e => { e.pick = on.has(e.amount) ? a.codes[0] : a.codes[1]; }); a.auto = true; return; }
        }
        // 미리 채움: 금액이 큰 쪽을 첫 코드로 (줄마다 바꿀 수 있음)
        const amts = [...new Set(a.list.map(e => e.amount))].sort((x, y) => y - x);
        a.list.forEach(e => { e.pick = a.codes[Math.min(amts.indexOf(e.amount), a.codes.length - 1)]; });
      });
      // 합계 확인 (수입검색 파일과)
      const sumIn = inc.reduce((t, r) => t + r.amount, 0), sumCodeIn = codeIn.reduce((t, r) => t + r.amount, 0);
      return { incFrom: incList.length ? 'list' : 'detail', missing: [...missing.values()], knownCode, unknownCodes, itemFiles, files: parsed.map(x => x.name), years, entries, fresh, dup: entries.length - fresh.length, unknownPath, amb, people, codeIn, codeUnknown, sumIn, sumCodeIn, usedCodeOut: codeOut.length > 0, outDetailN: outDetail.length };
    }

    function drawPlan() {
      const p = plan, ins = p.fresh.filter(e => e.kind === 'in'), outs = p.fresh.filter(e => e.kind === 'out');
      const sum = l => l.reduce((t, e) => t + e.amount, 0);
      const ambList = [...p.amb.values()];
      const ambSum = a => a.codes.map(c => a.list.filter(e => e.pick === c).reduce((t, e) => t + e.amount, 0));
      const ambOk = a => a.target.every(t => t !== undefined) && ambSum(a).every((v, i) => v === a.target[i]);
      const yrOf = e => p.years[e.fy];
      const groups = new Map();
      p.fresh.forEach(e => { const code = e.code || e.pick || ''; const k = e.kind + '|' + code; const g = groups.get(k) || { kind: e.kind, code, name: code ? itemPath(yrOf(e), code) : '(아래에서 골라 주세요)', n: 0, sum: 0 }; g.n++; g.sum += e.amount; groups.set(k, g); });
      const gl = [...groups.values()].sort((a, b) => (a.kind + a.code).localeCompare(b.kind + b.code));
      const itemBox = p.itemFiles.map((f, i) => {
        const ins = f.items.filter(x => x.kind === 'in'), outs = f.items.filter(x => x.kind === 'out');
        const bud = f.items.reduce((t, x) => t + x.budget, 0);
        return `<div class="fin-panel" style="text-align:left"><b>결산서 파일: ${esc(f.name)}</b> (${f.fy || '?'} 회계연도) — 수입 항목 ${ins.length}개 · 지출 항목 ${outs.length}개 · 예산 적힌 칸 ${f.items.filter(x => x.budget).length}개<br>
          <span class="fin-muted">${esc(ins.slice(0, 4).map(x => x.code + ' ' + x.name).join(', '))}${ins.length > 4 ? ' …' : ''} / ${esc(outs.slice(0, 4).map(x => x.code + ' ' + x.name).join(', '))}${outs.length > 4 ? ' …' : ''}</span><br>
          <label class="fin-chk"><input type="checkbox" data-wbud="${i}" checked> 예산도 함께</label>
          ${f.carryIn !== undefined ? `<label class="fin-chk"><input type="checkbox" data-wcar="${i}" checked> 전기이월 ${won(f.carryIn)}원도 함께</label>` : ''}
          <button class="fb fb-blue" data-items="${i}" ${f.fy ? '' : 'disabled'}>${esc(bookName(st.book))} ${f.fy} 항목표${bud ? '·예산' : ''}을 이 결산서대로 바꾸기</button></div>`;
      }).join('');
      $('[data-prev]', m).innerHTML = `${itemBox}
        <table class="fin-form"><tr><th>읽은 파일</th><td>${p.files.map(esc).join('<br>')}</td></tr>
          <tr><th>수입</th><td>${ins.length.toLocaleString()}건 · 합계 <b>${won(sum(ins))}</b>원 (교인 연결 ${p.people.linked.toLocaleString()}건 · ID 0 이름만 ${p.people.zero}건)${p.incFrom === 'list' ? ' · 수입헌금기록 파일(입금구분·주 포함) 사용' : ''}
            ${p.codeIn.length && p.sumIn ? `<br>수입검색 파일 합계 ${won(p.sumCodeIn)}원 → ${p.sumCodeIn === p.sumIn ? '<span class="fin-ok">상세 결산과 같음 ✔</span>' : `<span class="fin-bad">상세 결산(${won(p.sumIn)})과 다름</span>`} (이름이 없어 이 파일은 확인에만 씀)` : ''}</td></tr>
          <tr><th>지출</th><td>${outs.length.toLocaleString()}건 · 합계 <b>${won(sum(outs))}</b>원 ${p.usedCodeOut ? (outs.some(e => e.payee || e.channel) ? '(지출기록 파일의 코드·주·수령인·출금구분 사용)' : '(지출검색 파일의 코드 사용)') : p.outDetailN ? '(상세 결산의 분류항목으로 맞춤)' : ''}</td></tr>
          ${p.dup ? `<tr><th>건너뜀</th><td>이미 옮긴 줄 ${p.dup.toLocaleString()}건</td></tr>` : ''}
          ${p.unknownPath.size ? `<tr><th class="fin-bad">못 맞춘 항목</th><td class="fin-bad">${[...p.unknownPath].map(([k, n]) => `${esc(k)} (${n}건)`).join('<br>')}<br>→ 아래 [모르는 항목을 항목표에 더하기]를 누르거나, [수입·지출 항목설정]에서 만든 뒤 다시 넣어 주세요. 그전에는 이 줄들을 옮기지 않습니다.</td></tr>` : ''}
          ${p.people.missing.size ? `<tr><th>교적에 없는 ID</th><td>${[...p.people.missing].map(([k, n]) => `${esc(k)} (${n}건)`).join(', ')} → 이름만(ID 0)으로 옮깁니다</td></tr>` : ''}
          ${p.codeUnknown.length ? `<tr><th class="fin-bad">항목표에 없는 코드</th><td>${p.codeUnknown.length}줄 — ${p.unknownCodes.map(([c, pth]) => `${esc(c)} ${esc(pth)}`).join(', ')}<br>→ 재정종류가 맞는지 확인하고, 맞다면 이 회계의 <b>결산서 파일</b>을 함께 넣어 항목표를 먼저 맞춰 주세요. 이 줄들은 옮기지 않습니다.</td></tr>` : ''}
          ${p.codeIn.length && !p.sumIn ? `<tr><th>수입검색 파일</th><td>이름이 없는 파일이라 수입은 옮기지 않습니다. 이 회계의 <b>상세 결산</b> 파일(이름·ID가 있는 것)을 넣어 주세요.</td></tr>` : ''}
        </table>
        ${ambList.length ? `<h3 class="fin-sub">같은 이름 항목 구분</h3>
          ${ambList.map((a, i) => { const sum = ambSum(a), good = ambOk(a), yr = p.years[a.fy];
            const head = a.codes.map((c, j) => `${esc(itemPath(yr, c) || c)} (${c}): <b>${won(sum[j])}</b>${a.target[j] !== undefined ? ` / 결산서 ${won(a.target[j])}` : ''}`).join(' · ');
            return `<div class="fin-panel" style="text-align:left"><b>${esc(a.path)}</b> ${a.list.length}건 — ${a.auto ? '<span class="fin-ok">결산서 금액으로 자동 구분 ✔</span>' : good ? '<span class="fin-ok">결산서와 맞음 ✔</span>' : a.target.every(t => t !== undefined) ? '<span class="fin-bad">결산서와 아직 다름 — 아래에서 줄마다 골라 주세요</span>' : '<span class="fin-muted">결산서가 없어 금액으로 미리 골라 두었습니다. 확인해 주세요</span>'}<br><span class="fin-muted">${head}</span>
              ${a.auto ? '' : `<div class="fin-scroll" style="max-height:260px;margin-top:6px"><table class="fin-list"><thead><tr><th>날짜</th><th>금액</th><th>비고</th><th>어느 항목인가요?</th></tr></thead><tbody>
                ${a.list.map((e, k) => `<tr><td>${compact(e.date)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(e.memo || '')}</td><td><select class="fi" data-ambrow="${i}:${k}">${a.codes.map(c => `<option value="${c}" ${e.pick === c ? 'selected' : ''}>${esc(itemPath(yr, c) || c)} (${c})</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`}</div>`; }).join('')}` : ''}
        ${p.missing.length && canManage() ? `<div class="fin-panel" style="text-align:left"><b>항목표에 없는 분류항목 ${p.missing.length}개</b> — 이름이 바뀐 항목이면 지금 항목을 고르고, 새 항목이면 그대로 두세요.
          <table class="fin-list" style="margin-top:6px"><thead><tr><th>구분</th><th>파일의 분류항목</th><th>건수</th><th>어느 항목인가요?</th></tr></thead><tbody>
          ${p.missing.map((x, i) => { const g = guessItem(p.years[x.fy], x.kind, x.path); x.choice = x.choice !== undefined ? x.choice : g.pick; const kc = p.knownCode.get(x.kind + '|' + norm(x.path));
            const n = p.unknownPath.get((x.kind === 'in' ? '수입 · ' : '지출 · ') + x.path) || '';
            return `<tr><td>${x.kind === 'in' ? '수입' : '지출'}</td><td class="left">${esc(x.path)}</td><td>${n}</td><td class="left"><select class="fi" data-mapsel="${i}" style="max-width:420px">
              <option value="">새 항목으로 더하기${kc ? ` (코드 ${esc(kc)})` : ' (코드 새로 붙임)'}</option>
              ${g.all.map(o => `<option value="${o.code}" ${x.choice === o.code ? 'selected' : ''}>= ${esc(o.path)} (${o.code})</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table>
          <div class="fin-actions"><button class="fb fb-blue" data-addmiss>고른 대로 맞추기</button></div></div>` : ''}
        <h3 class="fin-sub">항목별 합계 (옛 결산서와 비교해 보세요)</h3>
        <table class="fin-list"><thead><tr><th>구분</th><th>코드</th><th>항목</th><th>건수</th><th>합계</th></tr></thead><tbody>
          ${gl.map(g => `<tr><td>${g.kind === 'in' ? '수입' : '지출'}</td><td>${esc(g.code)}</td><td class="left">${esc(g.name)}</td><td>${g.n}</td><td class="num">${won(g.sum)}</td></tr>`).join('')}</tbody></table>
        <div class="fin-actions"><button class="fb fb-save" data-go3 ${p.fresh.length ? '' : 'disabled'}>${p.fresh.length.toLocaleString()}건 옮기기</button> <span data-prog></span></div>`;
      $$('[data-ambrow]', m).forEach(sel => sel.addEventListener('change', () => { const [i, k] = sel.dataset.ambrow.split(':').map(Number); ambList[i].list[k].pick = sel.value; const y = window.scrollY; drawPlan(); window.scrollTo(0, y); }));
      $$('[data-mapsel]', m).forEach(sel => sel.addEventListener('change', () => { p.missing[Number(sel.dataset.mapsel)].choice = sel.value; }));
      $('[data-addmiss]', m)?.addEventListener('click', async () => {
        const mapped = p.missing.filter(x => x.choice), added = p.missing.filter(x => !x.choice);
        if (!confirm(`${mapped.length ? `이름이 바뀐 항목 ${mapped.length}개는 고른 항목으로 맞추고` : ''}${mapped.length && added.length ? ', ' : ''}${added.length ? `새 항목 ${added.length}개는 ${bookName(st.book)} 항목표에 더합니다` : ''}. 계속할까요?`)) return;
        mapped.forEach(x => pathMap.set(pmKey(x.kind, x.path), x.choice));
        const { F, db } = await fs();
        busy(true);
        try {
          const byFy = new Map();
          added.forEach(x => byFy.set(x.fy, (byFy.get(x.fy) || []).concat(x)));
          for (const [fy, list] of byFy) {
            const yr = await loadYear(st.book, fy);
            const items = (yr.items || []).map(({ code, level, name, kind }) => ({ code, level, name, kind }));
            list.forEach(x => addPath(items, x.kind, x.path.split(' ').filter(Boolean), p.knownCode.get(x.kind + '|' + norm(x.path))));
            await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { items, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
            delete st.years[st.book + '/' + fy];
          }
          toast('맞췄습니다. 미리보기를 새로 만듭니다.');
          const again = $('[data-files]', m); if (again.files.length) again.dispatchEvent(new Event('change'));
        } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
      });
      $$('[data-items]', m).forEach(btn => btn.addEventListener('click', async () => {
        const f = p.itemFiles[Number(btn.dataset.items)], withBud = $(`[data-wbud="${btn.dataset.items}"]`, m).checked;
        const withCar = f.carryIn !== undefined && !!$(`[data-wcar="${btn.dataset.items}"]`, m)?.checked;
        if (!confirm(`${bookName(st.book)} ${f.fy} 회계연도의 항목표${withBud ? '·예산' : ''}${withCar ? '·전기이월' : ''}을 이 결산서대로 바꿉니다.\n(이미 입력한 기록은 그대로 남고, 같은 코드면 새 이름으로 보입니다)`)) return;
        const items = f.items.map(({ code, level, name, kind }) => ({ code, level, name, kind }));
        // 예산은 아래 항목 것만 (위 항목은 자동 합계)
        const budget = {};
        if (withBud) f.items.forEach((x, i) => { const next = f.items[i + 1]; const parent = next && next.kind === x.kind && next.level > x.level; if (!parent && x.budget) budget[x.code] = x.budget; });
        const { F, db } = await fs();
        busy(true);
        try {
          const data = { items, updatedAt: nowIso(), updatedBy: FS.email };
          if (withBud) data.budget = budget;
          if (withCar) data.carryIn = f.carryIn;
          await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(f.fy)), data, { merge: true });
          delete st.years[st.book + '/' + f.fy];
          toast('항목표를 바꿨습니다. 미리보기를 새로 만듭니다.');
          btn.disabled = true; btn.textContent = '✔ 바꿨습니다';
          const again = $('[data-files]', m); if (again.files.length) setTimeout(() => again.dispatchEvent(new Event('change')), 50);
        } catch (x) { toast(denied(x) ? '권한이 없습니다' : x.message); } finally { busy(false); }
      }));
      $('[data-go3]', m).addEventListener('click', async () => {
        const bad = ambList.filter(a => a.target.every(t => t !== undefined) && !ambOk(a));
        if (bad.length && !confirm(`같은 이름 항목 ${bad.map(a => a.path).join(', ')}의 합계가 결산서와 다릅니다. 그래도 옮길까요?`)) return;
        const list = p.fresh.map(e => { const x = { ...e }; if (!x.code) x.code = x.pick; delete x.ambKey; delete x.ambCodes; delete x.pick; const it = [...itemsOf(p.years[x.fy], x.kind)].find(i => i.code === x.code); x.itemName = it ? it.name : ''; return x; });
        if (!confirm(`${bookName(st.book)}에 ${list.length.toLocaleString()}건을 옮깁니다. 계속할까요?`)) return;
        const prog = $('[data-prog]', m);
        busy(true);
        try {
          await saveMany(st.book, list, (d, n) => { prog.textContent = `옮기는 중… ${d.toLocaleString()} / ${n.toLocaleString()}`; });
          prog.innerHTML = `<span class="fin-ok">✔ ${list.length.toLocaleString()}건을 옮겼습니다. [기간단위검색(결산)]에서 같은 기간 결산서를 뽑아 옛 결산서와 비교해 주세요.</span>`;
          toast('옮겼습니다');
          st.rec = null; st.srch = null; st.rep = null; st.exp = null;
          plan.dup += list.length; plan.fresh = [];
        } catch (x) { toast(x.message); prog.textContent = ''; } finally { busy(false); }
      });
    }
  }

  /* ====================== 7. 지출기록 및 검색 ======================
   * 수입헌금기록과 같은 모양. 주(週)는 자동으로 채우지 않고 손으로 넣음. 이름 대신 지급처(글자).
   */
  function expState() {
    if (!st.exp) {
      const [from, to] = periodOf('month');
      st.exp = { from, to, date: today(), week: '', fy: fyOf(today()), code: '', channel: '계좌이체', unit: 1, payee: '', amount: '', memo: '',
        keepMemo: false, keepAmount: false, keepPayee: false, live: true, list: [], searched: false, last: '', editing: null, fcode: '', fq: '', group: 'list' };
    }
    return st.exp;
  }
  async function viewExpense(m) {
    const r = expState();
    m.innerHTML = `${title('지출기록 및 검색')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, r.fy); } catch (e) { m.innerHTML = `${title('지출기록 및 검색')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const unitTxt = u => u === 1 ? '₩0' : u === 1000 ? '₩1,000' : '₩10,000';
    const outItems = itemsOf(yr, 'out');
    m.innerHTML = `${title('지출기록 및 검색')}
      <div class="fin-note fin-kbdnote">※ 금액 입력시 키보드입력 R : 숫자*100 , T : 숫자*1000 , Y : 숫자*10000 으로 입력 입니다. 지출의 ‘주’는 직접 고릅니다.</div>
      ${outItems.length ? '' : `<div class="fin-panel fin-err">${esc(bookName(st.book))}에는 아직 지출 항목이 없습니다. [3.지출항목설정]에서 먼저 넣어 주세요.</div>`}
      <table class="fin-form fin-rec">
        <tr><th>기간검색</th>
          <td><input class="fi fi-date" data-from value="${compact(r.from)}"> ~ <input class="fi fi-date" data-to value="${compact(r.to)}"> ${periodHtml()} <button class="fb fb-red" data-search>검색</button></td>
          <td colspan="2" class="fin-bookcell"><span class="fin-booklbl">재정종류 :</span> <span class="fin-bookname">${esc(bookName(st.book))}</span></td></tr>
        <tr><th>날짜</th><td><input class="fi fi-date fi-yellow" data-date value="${compact(r.date)}"></td>
          <th>주</th><td><select class="fi" data-week><option value=""></option>${[1, 2, 3, 4, 5].map(w => `<option ${Number(r.week) === w ? 'selected' : ''}>${w}</option>`).join('')}</select> 주 <span class="fin-hint">※ 지출은 직접 고릅니다</span></td></tr>
        <tr><th>지출항목</th>
          <td><select class="fi" data-fy>${fySelect(r.fy)}</select>
            <select class="fi fi-item" data-code>${itemOptions(yr, 'out', r.code)}</select>
            <input class="fi fi-yellow" data-iname placeholder="항목명을 입력하세요" style="width:140px">
            <input class="fi" data-icode placeholder="코드를 입력하세요" style="width:120px" value="${esc(r.code)}"></td>
          <th>지급구분</th><td><select class="fi" data-channel>${PAY_CHANNELS.map(c => `<option ${c === r.channel ? 'selected' : ''}>${c}</option>`).join('')}</select></td></tr>
        <tr><th>지급처</th><td><input class="fi" data-payee value="${esc(r.payee)}" placeholder="예: 한국전력, ○○문구" style="width:240px"></td>
          <th>금 액</th><td><input class="fi fi-amt" data-amt value="${esc(r.amount)}"> <input class="fi fi-gray fi-amt2" data-amt2 readonly tabindex="-1">
            ${[1, 1000, 10000].map(u => `<label class="fin-chk fin-unit"><input type="radio" name="unit" value="${u}" ${r.unit === u ? 'checked' : ''}>${unitTxt(u)}</label>`).join('')}</td></tr>
        <tr><th>비 고</th><td colspan="3"><input class="fi" data-memo style="width:100%;max-width:520px" value="${esc(r.memo)}"></td></tr>
        <tr><th>증빙서류</th><td colspan="3"><label class="fb fb-gray fin-filebtn">📎 영수증 사진·파일 추가<input type="file" multiple accept="${ATT_ACCEPT}" data-files></label>
          <span class="fin-hint">최대 ${ATT_MAX}개 · 사진은 자동으로 줄여 저장 · 그 밖의 파일(pdf·한글·엑셀 등)은 512KB 이하</span>
          <div class="fin-files" data-flist></div></td></tr>
        <tr><td colspan="4" class="fin-keeps">
          <label class="fin-chk"><input type="checkbox" data-keep="keepMemo" ${r.keepMemo ? 'checked' : ''}><b>비고 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepAmount" ${r.keepAmount ? 'checked' : ''}><b>금액 입력값 유지</b></label>
          <label class="fin-chk"><input type="checkbox" data-keep="keepPayee" ${r.keepPayee ? 'checked' : ''}><b>지급처 입력값 유지</b></label></td></tr>
      </table>
      <table class="fin-form fin-savebar"><tr>
        <td class="fin-savecell"><button class="fb fb-save" data-save ${outItems.length ? '' : 'disabled'}>💾 ${r.editing ? '수정 저장' : '저장'}</button>
          ${r.editing ? '<button class="fb fb-gray" data-cancel>수정 취소</button>' : ''}
          <button class="fb fb-green" data-xls>엑셀실행</button> <button class="fb fb-gray" data-csv>CSV</button> <button class="fb fb-blue" data-bulk>엑셀일괄입력</button></td>
        <td class="fin-lastcell"><span class="fin-lastline">최종입력 : <span data-last>${esc(r.last || '-')}</span></span>
          <label class="fin-chk"><input type="checkbox" data-live ${r.live ? 'checked' : ''}>입력 내용 실시간 보기</label> <span class="fin-sep">|</span> <b data-count class="fin-cnt"></b></td>
      </tr></table>
      <table class="fin-form fin-rec fin-filter"><tr><th>목록 거르기</th><td><select class="fi fi-item" data-fcode>${itemOptions(yr, 'out', r.fcode, { leafOnly: false })}</select>
        <span class="fin-lbl">지급처·비고</span> <input class="fi" data-fq value="${esc(r.fq)}" style="width:160px">
        <span class="fin-lbl">보기</span> <select class="fi" data-group>${[['list', '목록'], ['item', '항목별 합계'], ['month', '월별 합계'], ['payee', '지급처별 합계']].map(([k, l]) => `<option value="${k}" ${k === r.group ? 'selected' : ''}>${l}</option>`).join('')}</select></td></tr></table>
      <div data-list></div>${footer()}`;

    const el = x => $(x, m);
    const curYr = () => st.years[st.book + '/' + r.fy];
    const onDate = () => { const d = parseDay(el('[data-date]').value); if (!d) return; r.date = d; const fy = fyOf(d); if (fy !== r.fy) { r.fy = fy; el('[data-fy]').value = String(fy); reloadItems(); } };
    const reloadItems = async () => { const y = await loadYear(st.book, r.fy).catch(err => { toast(err.message); return null; }); if (y) el('[data-code]').innerHTML = itemOptions(y, 'out', r.code); };
    el('[data-date]').addEventListener('change', onDate);
    el('[data-date]').addEventListener('keyup', () => { if (digits(el('[data-date]').value).length === 8) onDate(); });
    el('[data-week]').addEventListener('change', e => { r.week = e.target.value ? Number(e.target.value) : ''; });
    el('[data-fy]').addEventListener('change', e => { r.fy = Number(e.target.value); reloadItems(); });
    el('[data-code]').addEventListener('change', e => { r.code = e.target.value; el('[data-icode]').value = r.code; el('[data-iname]').value = ''; });
    el('[data-iname]').addEventListener('input', e => {
      const q = norm(e.target.value); if (!q) return;
      const it = itemsOf(curYr(), 'out').find(x => !x.parent && norm(x.name) === q) || itemsOf(curYr(), 'out').find(x => !x.parent && norm(x.name).includes(q));
      if (it) { r.code = it.code; el('[data-code]').value = it.code; el('[data-icode]').value = it.code; }
    });
    el('[data-icode]').addEventListener('input', e => { const it = itemsOf(curYr(), 'out').find(x => x.code === e.target.value.trim()); if (it && !it.parent) { r.code = it.code; el('[data-code]').value = it.code; } });
    el('[data-channel]').addEventListener('change', e => { r.channel = e.target.value; });
    el('[data-payee]').addEventListener('input', e => { r.payee = e.target.value; });
    const showAmt = () => { const n = Number(digits(el('[data-amt]').value)) * r.unit; el('[data-amt2]').value = n ? won(n) : ''; };
    el('[data-amt]').addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; r.amount = e.target.value; showAmt(); });
    el('[data-amt]').addEventListener('keydown', e => {
      const mul = { r: 100, t: 1000, y: 10000 }[String(e.key).toLowerCase()];
      if (mul) { e.preventDefault(); const v = Number(digits(e.target.value)) || 0; e.target.value = v ? won(v * mul) : ''; r.amount = e.target.value; showAmt(); }
      if (e.key === 'Enter') { e.preventDefault(); save(); }
    });
    $$('input[name=unit]', m).forEach(x => x.addEventListener('change', () => { r.unit = Number(x.value); showAmt(); }));
    showAmt();
    el('[data-memo]').addEventListener('input', e => { r.memo = e.target.value; });
    el('[data-memo]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $$('[data-keep]', m).forEach(x => x.addEventListener('change', () => { r[x.dataset.keep] = x.checked; }));
    el('[data-live]').addEventListener('change', e => { r.live = e.target.checked; });
    // 증빙서류: r.files = [{ id?(이미 올린 것), name, type, size, data?(새로 고른 것) }]
    if (!r.files) r.files = [];
    const drawFiles = () => {
      el('[data-flist]').innerHTML = r.files.map((f, i) => `<span class="fin-filechip">${/^image\//.test(f.type) ? '🖼' : '📄'} <a href="#" data-fview="${i}">${esc(f.name)}</a> <small>${kb(f.size || 0)}${f.id ? '' : ' · 새 파일'}</small> <button type="button" class="fin-ico del" data-frm="${i}" title="빼기">✖</button></span>`).join('');
      $$('[data-frm]', m).forEach(b => b.addEventListener('click', () => { r.files.splice(Number(b.dataset.frm), 1); drawFiles(); }));
      $$('[data-fview]', m).forEach(a => a.addEventListener('click', async ev => {
        ev.preventDefault();
        const f = r.files[Number(a.dataset.fview)];
        if (f.id) return showAttach(st.book, { ...(r.editing || {}), files: [f] });
        const bin = atob(f.data), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
        window.open(URL.createObjectURL(new Blob([u8], { type: f.type })), '_blank');
      }));
    };
    drawFiles();
    el('[data-files]').addEventListener('change', async ev => {
      const picked = Array.from(ev.target.files || []); ev.target.value = '';
      if (!picked.length) return;
      if (r.files.length + picked.length > ATT_MAX) return toast(`증빙서류는 한 건에 ${ATT_MAX}개까지입니다`);
      busy(true);
      try { for (const f of picked) r.files.push(await prepAttach(f)); }
      catch (x) { toast(x.message); } finally { busy(false); drawFiles(); }
    });

    const save = async () => {
      onDate();
      const amount = Number(digits(el('[data-amt]').value)) * r.unit;
      const it = itemsOf(curYr(), 'out').find(x => x.code === r.code);
      if (!r.date) return toast('날짜를 확인해 주세요 (예: 20261202)');
      if (!it || it.parent) return toast('지출항목을 골라 주세요');
      if (!amount) return toast('금액을 넣어 주세요');
      const e = { kind: 'out', fy: r.fy, week: r.week === '' ? '' : Number(r.week), date: r.date, code: r.code, itemName: it.name,
        memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '', payee: el('[data-payee]').value.trim(), amount, channel: r.channel, memo: el('[data-memo]').value.trim() };
      busy(true);
      try {
        const before = r.editing;
        const entryId = before ? before.id : newId('E');
        const files = [];
        for (const f of r.files) files.push(f.id ? { id: f.id, name: f.name, type: f.type, size: f.size } : await uploadAttach(st.book, entryId, f));
        e.files = files;
        if (!before) e.id = entryId;
        const saved = await saveEntry(st.book, before ? { ...before, ...e } : e, before);
        r.last = `${compact(saved.date)} ${it.name} ${saved.payee || ''} ${won(saved.amount)}${files.length ? ` 📎${files.length}` : ''}`;
        toast(before ? '고쳤습니다' : '저장했습니다');
        r.editing = null; r.files = [];
        if (!r.keepMemo) r.memo = '';
        if (!r.keepAmount) r.amount = '';
        if (!r.keepPayee) r.payee = '';
        if (r.live) { if (saved.date < r.from) r.from = saved.date; if (saved.date > r.to) r.to = saved.date; r.list = await queryEntries(st.book, r.from, r.to, 'out'); }
        await viewExpense(m);
        $('[data-payee]', m)?.focus();
      } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-save]').addEventListener('click', save);
    el('[data-cancel]')?.addEventListener('click', () => { r.editing = null; r.payee = ''; r.amount = ''; r.memo = ''; r.files = []; viewExpense(m); });

    const HEAD = [{ t: 'No.' }, { t: '회계년도' }, { t: '주' }, { t: '날짜' }, { t: 'CODE' }, { t: '항 목' }, { t: '지급처' }, { t: '금 액', num: true }, { t: '지급구분' }, { t: '비 고' }, { t: '증빙' }];
    let table = { head: HEAD, rows: [] };
    const filtered = () => {
      const codes = r.fcode ? new Set(codesUnder(curYr(), r.fcode)) : null;
      const q = norm(r.fq);
      return r.list.filter(e => (!codes || codes.has(e.code)) && (!q || norm((e.payee || '') + (e.memo || '')).includes(q)));
    };
    const drawList = () => {
      const list = filtered();
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-count]').textContent = `검색결과 (${list.length}건, 합계 : ${won(total)})`;
      if (r.group === 'list') {
        table = { head: HEAD, rows: list.map((e, i) => [list.length - i, e.fy, e.week, compact(e.date), e.code, itemPath(st.years[st.book + '/' + e.fy] || curYr(), e.code) || e.itemName, e.payee || '', e.amount, e.channel || '', e.memo || '', (e.files || []).length || '']) };
        el('[data-list]').innerHTML = list.length ? `<table class="fin-list fin-entries"><thead><tr>${HEAD.map(h => `<th>${h.t}</th>`).join('')}<th>수 정</th><th>삭 제</th></tr></thead><tbody>
          ${table.rows.map((row, i) => `<tr class="${r.editing && r.editing.id === list[i].id ? 'editing' : ''}">${row.map((v, j) => j === 10 ? `<td>${v ? `<button class="fin-ico att" data-att="${i}" title="증빙서류 ${v}개 보기">📎${v > 1 ? `<small>${v}</small>` : ''}</button>` : ''}</td>` : `<td class="${j === 7 ? 'num' : j === 5 || j === 6 || j === 9 ? 'left' : ''}">${esc(j === 7 ? won(v) : v)}</td>`).join('')}
            <td><button class="fin-ico ok" data-edit="${i}" title="수정">✔</button></td><td><button class="fin-ico del" data-del="${i}" title="삭제">✖</button></td></tr>`).join('')}</tbody></table>`
          : '<div class="fin-panel"><b>검색된 지출기록이 없습니다.</b></div>';
      } else {
        const mp = new Map();
        const keyOf2 = e => r.group === 'item' ? e.code : r.group === 'month' ? e.date.slice(0, 7) : (e.payee || '(지급처 없음)');
        list.forEach(e => { const k = keyOf2(e); const g = mp.get(k) || { k, n: 0, sum: 0, e }; g.n++; g.sum += Number(e.amount) || 0; mp.set(k, g); });
        const gs = [...mp.values()].sort((a, b) => r.group === 'payee' ? b.sum - a.sum : a.k.localeCompare(b.k));
        const h2 = { item: ['코드', '항목'], month: ['월', ''], payee: ['지급처', ''] }[r.group];
        table = { head: [{ t: h2[0] }, { t: h2[1] }, { t: '건수', num: true }, { t: '합계', num: true }, { t: '비율' }],
          rows: gs.map(g => [r.group === 'month' ? g.k.replace('-', '년 ') + '월' : g.k, r.group === 'item' ? itemPath(curYr(), g.k) || g.e.itemName : '', g.n, g.sum, total ? (g.sum / total * 100).toFixed(1) + '%' : '']) };
        if (gs.length) table.rows.push(['합 계', '', list.length, total, '100%']);
        el('[data-list]').innerHTML = table.rows.length ? `<table class="fin-list"><thead><tr>${table.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
          ${table.rows.map((row, i) => `<tr class="${i === table.rows.length - 1 ? 'total' : ''}">${row.map((v, j) => `<td class="${table.head[j].num ? 'num' : ''}">${esc(table.head[j].num ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          : '<div class="fin-panel"><b>검색된 지출기록이 없습니다.</b></div>';
      }
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const e = filtered()[Number(b.dataset.edit)];
        Object.assign(r, { editing: e, date: e.date, week: e.week, fy: e.fy, code: e.code, channel: e.channel || '계좌이체', payee: e.payee || '', unit: 1, amount: won(e.amount), memo: e.memo || '', files: (e.files || []).map(f => ({ ...f })) });
        viewExpense(m).then(() => window.scrollTo(0, 0));
      }));
      $$('[data-att]', m).forEach(b => b.addEventListener('click', () => showAttach(st.book, filtered()[Number(b.dataset.att)])));
      $$('[data-del]', m).forEach(b => b.addEventListener('click', async () => {
        const e = filtered()[Number(b.dataset.del)];
        if (!confirm(`${compact(e.date)} ${e.itemName} ${e.payee || ''} ${won(e.amount)}원 지출 기록을 삭제할까요?`)) return;
        busy(true);
        try { await saveEntry(st.book, { ...e, deleted: true, deletedAt: nowIso(), deletedBy: FS.email }, e); r.list = r.list.filter(x => x.id !== e.id); drawList(); toast('삭제했습니다'); }
        catch (x) { toast(x.message); } finally { busy(false); }
      }));
    };
    const runSearch = async () => {
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      r.from = a; r.to = b;
      busy(true);
      try { r.list = await queryEntries(st.book, a, b, 'out'); r.searched = true; drawList(); } catch (x) { toast(x.message); } finally { busy(false); }
    };
    el('[data-search]').addEventListener('click', runSearch);
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); runSearch(); });
    el('[data-fcode]').addEventListener('change', e => { r.fcode = e.target.value; drawList(); });
    el('[data-fq]').addEventListener('input', e => { r.fq = e.target.value; drawList(); });
    el('[data-group]').addEventListener('change', e => { r.group = e.target.value; drawList(); });
    const fname = () => `지출기록_${bookName(st.book)}_${compact(r.from)}-${compact(r.to)}`;
    el('[data-xls]').addEventListener('click', () => downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} 지출기록 · 기간 : ${compact(r.from)}~${compact(r.to)}`));
    el('[data-csv]').addEventListener('click', () => downloadCsv(fname(), table.head, table.rows));
    el('[data-bulk]').addEventListener('click', () => openBulkOut(m));
    if (!r.searched) { r.searched = true; try { r.list = await queryEntries(st.book, r.from, r.to, 'out'); } catch (x) { toast(x.message); } }
    drawList();
  }
  // 지출 엑셀일괄입력: 날짜 · 코드(또는 항목) · 지급처 · 금액 · 지급구분 · 비고 (· 주)
  function openBulkOut(m) {
    const r = expState();
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>지출 엑셀일괄입력 <span class="fin-muted">${esc(bookName(st.book))}</span></h3>
      <div class="fin-hint">엑셀 첫 줄 칸 제목: <b>날짜 · 코드(또는 항목) · 지급처 · 금액 · 지급구분 · 비고</b> (주 칸이 있으면 그대로 씀)</div>
      <div class="fin-actions"><input type="file" accept=".xls,.xlsx,.csv" data-file> <button class="fb fb-gray" data-sample>보기 파일 내려받기</button></div>
      <div data-prev></div>
      <div class="fin-actions"><button class="fb fb-save" data-ok disabled>저장</button> <button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-sample]', box).addEventListener('click', () => downloadXls('지출일괄입력_보기', ['날짜', '코드', '지급처', '금액', '지급구분', '비고'].map(t => ({ t })), [[compact(today()), '200490', '한국전력', '150000', '자동이체', '11월분']]));
    let ready = [];
    $('[data-file]', box).addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      busy(true);
      try {
        const grids = await O.ui.readGrids(file);
        const grid = grids.find(g => g.some(row => row.some(c => /금액/.test(String(c))))) || grids[0] || [];
        const hi = grid.findIndex(row => row.some(c => /금액/.test(String(c))));
        if (hi < 0) throw new Error('‘금액’ 칸 제목을 찾지 못했습니다.');
        const H = grid[hi].map(h => norm(h).toLowerCase());
        const col = (...names) => H.findIndex(h => names.some(n => h === n || h.includes(n)));
        const c = { date: col('날짜', '일자'), code: col('코드', 'code'), item: col('항목'), payee: col('지급처', '거래처', '사용처'), amt: col('금액'), ch: col('지급구분', '구분'), memo: col('비고', '메모', '적요'), week: col('주') };
        const out = [];
        for (const row of grid.slice(hi + 1)) {
          const get = k => c[k] >= 0 ? String(row[c[k]] ?? '').trim() : '';
          const amount = Number(digits(get('amt'))); if (!amount) continue;
          const date = parseDay(get('date')) || r.date, fy = fyOf(date);
          const yr = await loadYear(st.book, fy);
          const it = itemsOf(yr, 'out').find(x => x.code === get('code') && !x.parent) || itemsOf(yr, 'out').find(x => !x.parent && get('item') && norm(x.name) === norm(get('item').split(' ').pop()));
          const ch = PAY_CHANNELS.find(x => get('ch').includes(x)) || (get('ch') ? get('ch') : '계좌이체');
          out.push({ ok: !!it, e: { kind: 'out', fy, week: Number(digits(get('week'))) || '', date, code: it ? it.code : '', itemName: it ? it.name : '', memberId: '', donorId: '', nameText: '', householdId: '', spouseId: '', payee: get('payee'), amount, channel: ch, memo: get('memo') } });
        }
        ready = out.filter(x => x.ok).map(x => x.e);
        $('[data-prev]', box).innerHTML = `<div class="fin-count">읽은 줄 ${out.length} · 저장할 줄 <b>${ready.length}</b> (합계 ${won(ready.reduce((t, x) => t + x.amount, 0))}원)${out.length - ready.length ? ` · <span class="fin-bad">항목을 못 찾아 빠지는 줄 ${out.length - ready.length}</span>` : ''}</div>
          <div class="fin-scroll"><table class="fin-list"><thead><tr><th>날짜</th><th>주</th><th>코드</th><th>항목</th><th>지급처</th><th>금액</th><th>구분</th><th>비고</th></tr></thead><tbody>
          ${out.map(x => `<tr class="${x.ok ? '' : 'bad'}"><td>${compact(x.e.date)}</td><td>${esc(x.e.week)}</td><td>${esc(x.e.code || '없음')}</td><td>${esc(x.e.itemName)}</td><td>${esc(x.e.payee)}</td><td class="num">${won(x.e.amount)}</td><td>${esc(x.e.channel)}</td><td class="left">${esc(x.e.memo)}</td></tr>`).join('')}</tbody></table></div>`;
        $('[data-ok]', box).disabled = !ready.length;
      } catch (x) { $('[data-prev]', box).innerHTML = `<div class="fin-panel fin-err">${esc(x.message)}</div>`; }
      finally { busy(false); }
    });
    $('[data-ok]', box).addEventListener('click', async () => {
      if (!ready.length || !confirm(`${ready.length}건을 저장합니다. 계속할까요?`)) return;
      busy(true);
      try {
        await saveMany(st.book, ready); toast(`${ready.length}건을 저장했습니다`);
        const ds = ready.map(x => x.date).sort(); if (ds[0] < r.from) r.from = ds[0]; if (ds[ds.length - 1] > r.to) r.to = ds[ds.length - 1];
        r.list = await queryEntries(st.book, r.from, r.to, 'out'); close(); viewExpense(m);
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
  }

  /* ====================== 분개장검색 · 현금출납장 ======================
   * 분개장: 기간 안의 수입·지출을 날짜순으로 한 장에
   * 현금출납장: 기간 시작 때 남은 돈(전기이월)에서 출발해 줄마다 잔액. 건별 또는 일별 합계
   */
  async function viewLedger(m, mode) {
    const key = mode === 'cash' ? 'cashS' : 'jrnS';
    if (!st[key]) { const fy = fyOf(today()); const [a] = fyRange(fy); st[key] = { fy, from: periodOf('month')[0] < a ? a : periodOf('month')[0], to: today(), kind: 'all', view: 'each', R: null }; }
    const s = st[key];
    const label = mode === 'cash' ? '현금출납장' : '분개장검색';
    m.innerHTML = `${title(label)}
      <table class="fin-form"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select></td>
        <th>기간</th><td><input class="fi fi-date" data-from value="${compact(s.from)}"> ~ <input class="fi fi-date" data-to value="${compact(s.to)}"> ${periodHtml()}</td>
        <th>${mode === 'cash' ? '보기' : '구분'}</th><td>${mode === 'cash'
          ? `<select class="fi" data-view><option value="each" ${s.view === 'each' ? 'selected' : ''}>건별</option><option value="day" ${s.view === 'day' ? 'selected' : ''}>일별 합계</option></select>`
          : `<select class="fi" data-kind><option value="all" ${s.kind === 'all' ? 'selected' : ''}>수입·지출</option><option value="in" ${s.kind === 'in' ? 'selected' : ''}>수입만</option><option value="out" ${s.kind === 'out' ? 'selected' : ''}>지출만</option></select>`}</td>
        <th>재정종류</th><td><b>${esc(bookName(st.book))}</b></td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button> <button class="fb fb-gray" data-csv>CSV</button> <b data-count class="fin-sumgrid"></b></div>
      <div class="fin-report" data-out><div class="fin-panel">기간을 고르고 [검색]을 눌러 주세요.</div></div>${footer()}`;
    const el = x => $(x, m);
    let table = null;
    el('[data-fy]').addEventListener('change', () => { const fy = Number(el('[data-fy]').value); const [a, b] = fyRange(fy); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b < today() ? b : today() < a ? b : today()); });
    bindPeriod(m, ([a, b]) => { el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); run(); });
    const run = async () => {
      s.fy = Number(el('[data-fy]').value);
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      const [fa, fz] = fyRange(s.fy);
      if (!a || !b || a > b) return toast('기간을 확인해 주세요');
      if (a < fa || b > fz) return toast(`기간은 ${s.fy} 회계연도(${compact(fa)}~${compact(fz)}) 안에서 골라 주세요`);
      s.from = a; s.to = b;
      if (mode === 'cash') s.view = el('[data-view]').value; else s.kind = el('[data-kind]').value;
      busy(true);
      try {
        const yr = await loadYear(st.book, s.fy);
        await loadPeople();
        const all = await queryAll(st.book, fa, b);
        const before = all.filter(e => e.date < a), inP = all.filter(e => e.date >= a).sort((x, y) => x.date.localeCompare(y.date) || ((x.kind || 'in') === 'in' ? -1 : 1) || String(x.createdAt || '').localeCompare(String(y.createdAt || '')));
        const sumK = (l, k) => l.filter(e => (e.kind || 'in') === k).reduce((t, e) => t + (Number(e.amount) || 0), 0);
        const open = (Number(yr.carryIn) || 0) + sumK(before, 'in') - sumK(before, 'out');
        const desc = e => (e.kind || 'in') === 'in' ? [whoOf(e).name, e.memo].filter(Boolean).join(' · ') : [e.payee, e.memo].filter(Boolean).join(' · ');
        const yrOf = e => st.years[st.book + '/' + e.fy] || yr;
        const inS = sumK(inP, 'in'), outS = sumK(inP, 'out');
        if (mode === 'journal') {
          const list = inP.filter(e => s.kind === 'all' || (e.kind || 'in') === s.kind);
          const head = [{ t: 'No.' }, { t: '날짜' }, { t: '구분' }, { t: '코드' }, { t: '계정과목' }, { t: '적요' }, { t: '수입', num: true }, { t: '지출', num: true }];
          const rows = list.map((e, i) => [i + 1, compact(e.date), (e.kind || 'in') === 'in' ? '수입' : '지출', e.code, itemPath(yrOf(e), e.code) || e.itemName, desc(e), (e.kind || 'in') === 'in' ? e.amount : '', (e.kind || 'in') === 'out' ? e.amount : '']);
          const tIn = list.reduce((t, e) => t + ((e.kind || 'in') === 'in' ? Number(e.amount) || 0 : 0), 0), tOut = list.reduce((t, e) => t + ((e.kind || 'in') === 'out' ? Number(e.amount) || 0 : 0), 0);
          rows.push(['', '', '', '', '합 계', '', tIn, tOut]);
          table = { head, rows };
          el('[data-count]').innerHTML = segHtml(`${list.length}건 · 수입 ${won(tIn)} · 지출 ${won(tOut)}`);
        } else {
          const head = [{ t: '날짜' }, { t: '구분' }, { t: '코드' }, { t: '계정과목' }, { t: '적요' }, { t: '수입', num: true }, { t: '지출', num: true }, { t: '잔액', num: true }];
          const rows = [['', '', '', '전기이월', '기간 시작 때 남은 돈', '', '', open]];
          let bal = open;
          if (s.view === 'day') {
            const days = [...new Set(inP.map(e => e.date))];
            days.forEach(d => { const l = inP.filter(e => e.date === d); const i1 = sumK(l, 'in'), o1 = sumK(l, 'out'); bal += i1 - o1; rows.push([compact(d), '', '', '', `${l.length}건`, i1 || '', o1 || '', bal]); });
          } else {
            inP.forEach(e => { const isIn = (e.kind || 'in') === 'in'; bal += isIn ? Number(e.amount) || 0 : -(Number(e.amount) || 0); rows.push([compact(e.date), isIn ? '수입' : '지출', e.code, itemPath(yrOf(e), e.code) || e.itemName, desc(e), isIn ? e.amount : '', isIn ? '' : e.amount, bal]); });
          }
          rows.push(['', '', '', '합계 · 차기이월', '기간 끝 남은 돈', inS, outS, bal]);
          table = { head, rows };
          el('[data-count]').innerHTML = segHtml(`${inP.length}건 · 전기이월 ${won(open)} · 수입 ${won(inS)} · 지출 ${won(outS)} · 잔액 ${won(bal)}`);
        }
        const mobAt = h => mode === 'cash' && h.t === '잔액' ? '<th class="mobcol">금액</th>' : '';
        el('[data-out]').innerHTML = `<p>회계년도 : ${s.fy}년, 기간 : ${compact(a)}~${compact(b)} · ${esc(bookName(st.book))} ${label.replace('검색', '')}</p>
          <table class="fin-list fin-ledger fin-entries fl-${mode}"><thead><tr>${table.head.map(h => mobAt(h) + `<th${['수입', '지출'].includes(h.t) ? ' class="ldx"' : ''}${mode === 'journal' && h.t === '적요' ? ' data-keep="1"' : ''}>${h.t}</th>`).join('')}${mode === 'journal' ? '<th class="mobcol">금액</th>' : ''}</tr></thead><tbody>
          ${table.rows.map((row, i) => { const last = i === table.rows.length - 1, inV = row[table.head.findIndex(h => h.t === '수입')], outV = row[table.head.findIndex(h => h.t === '지출')];
            const has = v => v !== '' && v != null, net = (Number(inV) || 0) - (Number(outV) || 0);
            const mob = (last && mode === 'journal') || (!has(inV) && !has(outV)) ? '' : net >= 0 ? `<span class="amt-in">+${won(net)}</span>` : `<span class="amt-out">−${won(-net)}</span>`;
            const mobTd = `<td class="mobcol num">${mob}</td>`;
            return `<tr class="${last || (mode === 'cash' && i === 0) ? 'total' : ''}${last && mode === 'journal' ? ' jtotal' : ''}">${row.map((v, j) => (mode === 'cash' && table.head[j].t === '잔액' ? mobTd : '') + `<td class="${table.head[j].num ? 'num' : ['계정과목', '적요'].includes(table.head[j].t) ? 'left' : ''}${['수입', '지출'].includes(table.head[j].t) ? ' ldx' : ''}">${esc(table.head[j].num && v !== '' ? won(v) : v)}</td>`).join('')}${mode === 'journal' ? mobTd : ''}</tr>`; }).join('')}</tbody></table>`;
      } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    const fname = () => `${label}_${bookName(st.book)}_${compact(s.from)}-${compact(s.to)}`;
    el('[data-print]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); printHtml(label, table ? `${el('[data-out] p')?.outerHTML || ''}<table class="fin-rep"><tr>${table.head.map(h => `<td class="th">${h.t}</td>`).join('')}</tr>${table.rows.map(row => `<tr>${row.map((v, j) => `<td${table.head[j].num ? ' align="right"' : ''}>${esc(table.head[j].num && v !== '' ? won(v) : v)}</td>`).join('')}</tr>`).join('')}</table>` : ''); });
    el('[data-xls]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); downloadXls(fname(), table.head, table.rows, `${bookName(st.book)} ${label} · 기간 : ${compact(s.from)}~${compact(s.to)}`); });
    el('[data-csv]').addEventListener('click', () => { if (!table) return toast('먼저 [검색]을 눌러 주세요'); downloadCsv(fname(), table.head, table.rows); });
  }

  /* ====================== 월간주별집계표 · 년간월별집계표 ======================
   * 항목(맨 아래 항목)별로 주(1~5주) 또는 달(회계연도 12달) 합계. 수입 / 지출 / 수입+지출
   * 주: 기록에 적힌 주를 쓰고, 비어 있으면(지출) 날짜로 셈
   */
  const fullPath = (yr, code) => {
    const list = (yr && yr.items) || [];
    const i = list.findIndex(it => it.code === code);
    if (i < 0) return '';
    const names = [list[i].name];
    let lv = list[i].level;
    for (let j = i - 1; j >= 0 && lv > 0; j--) if (list[j].level < lv) { names.unshift(list[j].name); lv = list[j].level; }
    return names.join(' ');
  };
  async function viewAgg(m, mode) {
    const key = mode === 'week' ? 'aggW' : 'aggM';
    if (!st[key]) { const fy = fyOf(today()); st[key] = { fy, mon: Number(today().slice(5, 7)), kind: 'in' }; }
    const s = st[key];
    const label = mode === 'week' ? '월간주별집계표' : '년간월별집계표';
    const cm = Number(st.settings.closeMonth) || 12;
    const months = Array.from({ length: 12 }, (_, i) => ((cm + i) % 12) + 1);          // 회계연도 달 순서
    const kinds = mode === 'week' ? [['in', '수입'], ['out', '지출'], ['all', '수입 + 지출']] : [['in', '수입'], ['out', '지출']];
    if (mode === 'month' && s.kind === 'all') s.kind = 'in';
    m.innerHTML = `${title(label)}
      <table class="fin-form fin-rec"><tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(s.fy)}</select>
          ${mode === 'week' ? `<span class="fin-lbl">달</span> <select class="fi" data-mon>${months.map(x => `<option value="${x}" ${x === s.mon ? 'selected' : ''}>${x}월</option>`).join('')}</select>` : ''}</td></tr>
        <tr><th>항목선택</th><td>${kinds.map(([k, l]) => `<label class="fin-chk"><input type="radio" name="aggk" value="${k}" ${s.kind === k ? 'checked' : ''}> ${l}</label>`).join(' ')}</td></tr></table>
      <div class="fin-actions"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-gray" data-print>인쇄</button> <button class="fb fb-green" data-xls>엑셀 저장</button></div>
      <div class="fin-report" data-out><div class="fin-panel">[검색]을 눌러 주세요.</div></div>${footer()}`;
    const el = x => $(x, m);
    let tables = [], cap = '';
    // 금액이 클수록 진하게 (그 표에서 가장 큰 칸 기준). 총계 줄 · 합계 칸 · 차액 표는 칠하지 않음
    const heat = (t, i, j, v) => !t.max || i === t.rows.length - 1 || j === t.rows[i].length - 1 || !(v > 0) ? '' : ` ag-heat" style="--h:${(0.06 + 0.5 * v / t.max).toFixed(3)}`;
    const run = async () => {
      s.fy = Number(el('[data-fy]').value);
      if (mode === 'week') s.mon = Number(el('[data-mon]').value);
      s.kind = ($('input[name=aggk]:checked', m) || {}).value || 'in';
      const [fa, fz] = fyRange(s.fy);
      let a = fa, b = fz;
      if (mode === 'week') { const y = s.mon > cm ? s.fy - 1 : s.fy; a = ymd(new Date(y, s.mon - 1, 1)); b = ymd(new Date(y, s.mon, 0)); }
      busy(true);
      try {
        const yr = await loadYear(st.book, s.fy);
        const all = await queryAll(st.book, a, b);
        const cols = mode === 'week' ? [1, 2, 3, 4, 5] : months;
        const colOf = e => mode === 'week' ? Math.min(5, Math.max(1, Number(e.week) || weekOf(e.date) || 1)) : Number(e.date.slice(5, 7));
        const colName = c => mode === 'week' ? c + '주' : pad(c) + '월';
        const build = k => {
          const list = all.filter(e => (e.kind || 'in') === k);
          const order = itemsOf(yr, k).map(it => it.code);
          const mp = new Map();
          list.forEach(e => { const g = mp.get(e.code) || { code: e.code, name: fullPath(yr, e.code) || e.itemName || e.code, v: {} }; const c = colOf(e); g.v[c] = (g.v[c] || 0) + (Number(e.amount) || 0); mp.set(e.code, g); });
          const gs = [...mp.values()].sort((x, y) => { const i = order.indexOf(x.code), j = order.indexOf(y.code); return (i < 0 ? 9999 : i) - (j < 0 ? 9999 : j) || String(x.code).localeCompare(String(y.code)); });
          const head = [{ t: '항목' }].concat(cols.map(c => ({ t: colName(c), num: true })), [{ t: '합계', num: true }]);
          const rows = gs.map(g => [g.name].concat(cols.map(c => g.v[c] || 0), [cols.reduce((t, c) => t + (g.v[c] || 0), 0)]));
          const tot = ['총계'].concat(cols.map(c => gs.reduce((t, g) => t + (g.v[c] || 0), 0)), [gs.reduce((t, g) => t + cols.reduce((u, c) => u + (g.v[c] || 0), 0), 0)]);
          rows.push(tot);
          return { k, title: k === 'in' ? '수입' : '지출', head, rows, n: gs.length };
        };
        tables = s.kind === 'all' ? [build('in'), build('out')] : [build(s.kind)];
        if (s.kind === 'all') {                                                         // 수입 − 지출
          const ti = tables[0].rows[tables[0].rows.length - 1], to = tables[1].rows[tables[1].rows.length - 1];
          tables.push({ k: 'net', title: '수입 − 지출', head: tables[0].head, rows: [['차액'].concat(ti.slice(1).map((v, i) => v - to[i + 1]))], n: 1 });
        }
        tables.forEach(t => { t.max = t.k === 'net' ? 0 : Math.max(0, ...t.rows.slice(0, -1).flatMap(r => r.slice(1, -1))); });
        cap = `${bookName(st.book)} ${label} · 회계년도 ${s.fy}${mode === 'week' ? ` · ${s.mon}월` : ''} · ${compact(a)}~${compact(b)}`;
        el('[data-out]').innerHTML = `<p>${esc(cap)}</p>` + tables.map(t => `${tables.length > 1 ? `<h4 class="fin-aggh">${t.title}</h4>` : ''}
          ${t.n || t.k === 'net' ? `<div class="fin-aggwrap"><table class="fin-list fin-agg fin-agg-${mode}"><thead><tr>${t.head.map(h => `<th>${h.t}</th>`).join('')}</tr></thead><tbody>
          ${t.rows.map((r, i) => `<tr class="${i === t.rows.length - 1 ? 'total' : ''}">${r.map((v, j) => j === 0 ? `<td class="left" title="${esc(v)}"><span class="ag-long">${esc(v)}</span><span class="ag-short">${esc(String(v).split(' ').pop())}</span></td>` : `<td class="num${v < 0 ? ' fin-bad' : v === 0 ? ' ag-zero' : ''}${heat(t, i, j, v)}">${won(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          : `<div class="fin-panel">${t.title} 기록이 없습니다.</div>`}`).join('');
      } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    $$('input[name=aggk]', m).forEach(x => x.addEventListener('change', () => { if (tables.length) run(); }));
    const asTable = t => `${tables.length > 1 ? `<h4 style="margin:10px 0 4px">${t.title}</h4>` : ''}<table class="fin-rep" style="width:100%"><tr>${t.head.map(h => `<td class="th">${h.t}</td>`).join('')}</tr>${t.rows.map((r, i) => `<tr${i === t.rows.length - 1 ? ' style="font-weight:700;background:#f3f3f3"' : ''}>${r.map((v, j) => j === 0 ? `<td>${esc(v)}</td>` : `<td style="text-align:right">${won(v)}</td>`).join('')}</tr>`).join('')}</table>`;
    el('[data-print]').addEventListener('click', () => {
      if (!tables.length) return toast('먼저 [검색]을 눌러 주세요');
      printHtml(label, `${mode === 'month' ? '<style>@page{size:A4 landscape;margin:10mm} body{font-size:11px}</style>' : ''}<h3 style="margin:0 0 6px">${esc(label)}</h3><p style="margin:0 0 8px">${esc(cap)}</p>${tables.map(asTable).join('')}`);
    });
    el('[data-xls]').addEventListener('click', () => {
      if (!tables.length) return toast('먼저 [검색]을 눌러 주세요');
      const rows = [];
      tables.forEach((t, i) => { if (tables.length > 1) rows.push(['[' + t.title + ']'].concat(t.head.slice(1).map(() => ''))); rows.push(...t.rows); if (i < tables.length - 1) rows.push(t.head.map(() => '')); });
      downloadXls(`${label}_${bookName(st.book)}_${s.fy}${mode === 'week' ? '_' + s.mon + '월' : ''}`, tables[0].head, rows, cap);
    });
    run();
  }

  /* ====================== 가족단위검색(기부금증명서) ======================
   * 헌금인 한 분을 고르면 개인 / 배우자포함 / 가족포함(지금 교적의 같은 세대) 합계를 함께 보여 줌
   * 기부금 영수증의 주민등록번호·주소는 인쇄할 때만 넣고 어디에도 저장하지 않음
   * 발급 대장(finance/_settings/receipts)에는 발급번호·이름·기간·금액·발급일만 남김
   */
  const SHORT = [['all', '전체(연간)'], ['h1', '상반기'], ['h2', '하반기'], ['q1', '1분기'], ['q2', '2분기'], ['q3', '3분기'], ['q4', '4분기']].concat(Array.from({ length: 12 }, (_, i) => ['m' + (i + 1), (i + 1) + '월']));
  function shortRange(fy, k) {
    const [a, z] = fyRange(fy), A = toDate(a);
    const mon = n => { const d = new Date(A); d.setMonth(A.getMonth() + n); return d; };
    const span = (n, len) => [ymd(mon(n)), ymd(new Date(mon(n + len).getFullYear(), mon(n + len).getMonth(), 0))];
    if (k === 'all') return [a, z];
    if (k === 'h1') return span(0, 6); if (k === 'h2') return span(6, 6);
    if (/^q\d$/.test(k)) return span((Number(k[1]) - 1) * 3, 3);
    if (/^m\d+$/.test(k)) { const mo = Number(k.slice(1)); const y = mo > (Number(st.settings.closeMonth) || 12) ? fy - 1 : fy; return [ymd(new Date(y, mo - 1, 1)), ymd(new Date(y, mo, 0))]; }
    return [a, z];
  }
  async function loadReceipts() {
    const { F, db } = await fs();
    try { const snap = await F.getDocs(F.collection(db, 'finance', '_settings', 'receipts')); return snap.docs.map(d => ({ ...d.data(), id: d.id })); }
    catch (e) { if (denied(e)) return []; throw e; }
  }
  async function viewFamily(m) {
    if (!st.fam) { const fy = fyOf(today()); const [a, z] = fyRange(fy); st.fam = { fy, short: 'all', from: a, to: z, who: null, scope: 'member', memo: '', allBooks: false, kind: 'self', print: 'normal', sort: 'date', rsort: 'no', hideVoid: true, list: [], noId: [], searched: false }; }
    const f = st.fam;
    m.innerHTML = `${title('가족단위 검색(기부금증명서)')}<div class="fin-panel">불러오는 중…</div>`;
    try { await loadPeople(); } catch (e) { m.innerHTML = `${title('가족단위 검색(기부금증명서)')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const head = f.who && f.who.kind === 'm' ? (st.dir.find(x => x.householdId === f.who.householdId && x.relation === '세대주') || null) : null;
    m.innerHTML = `${title('가족단위 검색(기부금증명서)')}
      <div class="fin-redline">※헌금 내역이 안 나올 때는 <b>무ID 헌금 내역</b>을 일괄 수정해주세요! ([무ID검색]으로 이름만 적힌 기록을 찾아 이 분께 연결합니다)</div>
      <table class="fin-form fin-fam">
        <tr><th>회계년도</th><td><select class="fi" data-fy>${fySelect(f.fy)}</select></td>
          <th>단기</th><td><select class="fi" data-short>${SHORT.map(([k, l]) => `<option value="${k}" ${k === f.short ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <th>기 간</th><td><input class="fi fi-date" data-from value="${compact(f.from)}"> ~ <input class="fi fi-date" data-to value="${compact(f.to)}"></td></tr>
        <tr><th>헌금인</th><td colspan="3" class="fin-who"><input class="fi fi-gray" data-pid readonly style="width:70px" value="${esc(f.who ? f.who.shownId : '0')}">
            <input class="fi" data-pname placeholder="이름" style="width:130px" value="${esc(f.who ? f.who.name : '')}"><button class="fb fb-gray fb-sm" data-psearch>검색</button>
            <label class="fin-chk"><input type="radio" name="fscope" value="member" ${f.scope === 'member' ? 'checked' : ''}>교인</label>
            <label class="fin-chk" title="교인이 아닌 분: 무아이디(0번)로 적힌 기록을 이름으로 모음"><input type="radio" name="fscope" value="noid" ${f.scope === 'noid' ? 'checked' : ''}>보류(무ID)</label>
            <button class="fb fb-blue" data-reset>헌금인 초기화</button>
            <div class="fin-pop" data-pop hidden></div></td>
          <th>신앙세대주ID</th><td class="fam-head"><input class="fi fi-gray" readonly style="width:80px" value="${esc(head ? (head.legacyId || '') : '0')}"> ${head ? esc(head.name) : ''}</td></tr>
        <tr class="fam-optbtn"><td colspan="6"><button type="button" class="fin-optbtn" data-famopt><span>⚙ 증명서·인쇄 설정</span><small data-famsum></small><i>▾</i></button></td></tr>
        <tr class="fam-opt"><th>비고</th><td colspan="5"><input class="fi" data-memo style="width:100%;max-width:560px" value="${esc(f.memo)}" placeholder="증명서 비고란에 들어갑니다 (예: 연말정산용)"></td></tr>
        <tr class="fam-opt"><th>재정선택구분</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fbooks" value="all" ${f.allBooks ? 'checked' : ''}>모든재정</label> <label class="fin-chk"><input type="radio" name="fbooks" value="one" ${f.allBooks ? '' : 'checked'}>선택재정만 (${esc(bookName(st.book))})</label></td>
          <th>기부금납입증명서 :</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fkind" value="family" ${f.kind === 'family' ? 'checked' : ''}>가족포함</label> <label class="fin-chk"><input type="radio" name="fkind" value="self" ${f.kind === 'self' ? 'checked' : ''}>개인</label> <label class="fin-chk"><input type="radio" name="fkind" value="spouse" ${f.kind === 'spouse' ? 'checked' : ''}>배우자포함</label></td></tr>
        <tr class="fam-opt"><th>인쇄조건</th><td colspan="2"><label class="fin-chk"><input type="radio" name="fprint" value="normal" ${f.print === 'normal' ? 'checked' : ''}>일반</label> <label class="fin-chk"><input type="radio" name="fprint" value="monthly" ${f.print === 'monthly' ? 'checked' : ''}>년간월별</label></td>
          <td colspan="3"><span class="fin-lbl">헌금 내역 정렬</span><select class="fi" data-sort><option value="date" ${f.sort === 'date' ? 'selected' : ''}>날짜순</option><option value="item" ${f.sort === 'item' ? 'selected' : ''}>항목순</option></select>
            <span class="fin-lbl">기부금 발급내역 정렬</span> <select class="fi" data-rsort><option value="no" ${f.rsort === 'no' ? 'selected' : ''}>발급번호</option><option value="name" ${f.rsort === 'name' ? 'selected' : ''}>이름</option><option value="date" ${f.rsort === 'date' ? 'selected' : ''}>발급일</option></select>
            <button class="fb fb-gray" data-rsortgo>정렬</button> <label class="fin-chk">폐기제외 <input type="checkbox" data-hidevoid ${f.hideVoid ? 'checked' : ''}></label></td></tr>
        <tr><td colspan="6" class="fin-btnrow"><button class="fb fb-red" data-go2>검색</button> <button class="fb fb-blue" data-noid>무ID검색</button> <button class="fb fb-dark" data-print>인쇄</button>
          <button class="fb fb-gray2" data-head>세대주맞추기</button> <button class="fb fb-dark" data-cert>기부금납입증명서 인쇄</button></td></tr>
      </table>
      <table class="fin-form fin-totals"><tr><th>총 계(가족포함)</th><td data-t="family"></td><th>총 계(개인)</th><td data-t="self"></td><th>총 계(배우자포함)</th><td data-t="spouse"></td></tr></table>
      <h3 class="fin-sub">분류항목별 합계</h3><div data-sum></div>
      <div data-detail></div>
      <h3 class="fin-sub">기부금 발급내역</h3><div data-rec></div>${footer()}`;
    const el = x => $(x, m);
    const famSum = () => {
      const k = $('input[name=fkind]:checked', m), b = $('input[name=fbooks]:checked', m), pr = $('input[name=fprint]:checked', m);
      el('[data-famsum]').textContent = [k && { family: '가족포함', self: '개인', spouse: '배우자포함' }[k.value], b && (b.value === 'all' ? '모든재정' : bookName(st.book)), pr && (pr.value === 'monthly' ? '년간월별' : '일반')].filter(Boolean).join(' · ');
    };
    famSum();
    $$('.fam-opt input', m).forEach(x => x.addEventListener('change', famSum));
    el('[data-famopt]').addEventListener('click', () => el('.fin-fam').classList.toggle('opt-open'));
    const readForm = () => {
      f.fy = Number(el('[data-fy]').value); f.short = el('[data-short]').value;
      f.memo = el('[data-memo]').value.trim();
      f.scope = $('input[name=fscope]:checked', m).value; f.allBooks = $('input[name=fbooks]:checked', m).value === 'all';
      f.kind = $('input[name=fkind]:checked', m).value; f.print = $('input[name=fprint]:checked', m).value;
      f.sort = el('[data-sort]').value; f.rsort = el('[data-rsort]').value; f.hideVoid = el('[data-hidevoid]').checked;
      const a = parseDay(el('[data-from]').value), b = parseDay(el('[data-to]').value);
      if (a && b && a <= b) { f.from = a; f.to = b; }
    };
    const setRange = () => { const [a, b] = shortRange(Number(el('[data-fy]').value), el('[data-short]').value); el('[data-from]').value = compact(a); el('[data-to]').value = compact(b); };
    el('[data-fy]').addEventListener('change', setRange);
    el('[data-short]').addEventListener('change', setRange);
    // 헌금인 고르기: 지난 교인도 찾음 (예전 헌금 증명이 필요할 수 있으므로)
    const pop = el('[data-pop]');
    const pick = p => { f.who = p; f.list = []; f.searched = false; readForm(); viewFamily(m).then(() => run()); };
    const search = () => {
      const q = el('[data-pname]').value.trim(); if (!q) return;
      const scope = $('input[name=fscope]:checked', m).value;
      if (scope === 'noid') return pick({ kind: 't', id: norm(q), shownId: '0', name: q, headName: '', relation: '무아이디', householdId: '', active: true });
      const list = findPeople(q, { includeGone: true }).filter(p => p.kind === 'm' || p.kind === 'd').slice(0, 30);
      if (list.length === 1) return pick(list[0]);
      pop.innerHTML = list.length ? list.map((p, i) => `<button type="button" data-i="${i}" class="${p.kind === 'd' ? 'donor' : ''}"><b>${esc(p.name)}</b><span>ID ${esc(p.shownId || '-')}</span>
          <span>${p.kind === 'd' ? '교인 외' : `세대주 ${esc(p.headName || '-')} · ${esc(p.relation || '-')}`}${p.active ? '' : ' · 지난 교인'}</span></button>`).join('')
        : `<div class="fin-pop-empty">‘${esc(q)}’ 교인을 찾지 못했습니다. 교인이 아닌 분이면 ‘보류(무ID)’를 고르고 다시 [검색]을 눌러 주세요.</div>`;
      pop.hidden = false;
      $$('[data-i]', pop).forEach(b => b.addEventListener('click', () => pick(list[Number(b.dataset.i)])));
    };
    el('[data-psearch]').addEventListener('click', search);
    el('[data-pname]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    el('[data-reset]').addEventListener('click', () => { f.who = null; f.list = []; f.noId = []; f.searched = false; viewFamily(m); });

    // 대상 사람들
    const people = () => {
      if (!f.who) return { self: [], spouse: [], family: [] };
      const self = [f.who.kind === 'm' ? 'm:' + f.who.id : f.who.kind === 't' ? 't:' + f.who.id : 'd:' + f.who.id];
      if (f.who.kind !== 'm') return { self, spouse: self, family: self };
      const sp = spouseOf(f.who);
      const fam = f.who.householdId ? st.dir.filter(x => x.householdId === f.who.householdId).map(x => 'm:' + x.id) : self;
      return { self, spouse: sp ? self.concat('m:' + sp.id) : self, family: fam.length ? fam : self };
    };
    const keyOf = e => e.memberId ? 'm:' + e.memberId : e.donorId ? 'd:' + e.donorId : 't:' + norm(e.nameText);
    const books = () => f.allBooks ? st.books.map(b => b.id) : [st.book];
    let years = {};
    const pathOf = (e) => itemPath(years[e.book + '/' + e.fy] || null, e.code) || e.itemName || e.code;
    const totals = () => {
      const P = people(), sum = keys => f.list.filter(e => keys.includes(keyOf(e))).reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-t="family"]').textContent = f.who ? won(sum(P.family)) : '';
      el('[data-t="self"]').textContent = f.who ? won(sum(P.self)) : '';
      el('[data-t="spouse"]').textContent = f.who ? won(sum(P.spouse)) : '';
    };
    const chosen = () => { const P = people(); const keys = P[f.kind]; return f.list.filter(e => keys.includes(keyOf(e))); };
    const drawResult = () => {
      totals();
      const list = chosen().slice().sort((a, b) => f.sort === 'item' ? (a.book + a.code).localeCompare(b.book + b.code) || a.date.localeCompare(b.date) : a.date.localeCompare(b.date));
      const g = new Map();
      list.forEach(e => { const k = e.book + '|' + e.code; const x = g.get(k) || { book: e.book, code: e.code, name: pathOf(e), n: 0, sum: 0 }; x.n++; x.sum += Number(e.amount) || 0; g.set(k, x); });
      const gs = [...g.values()].sort((a, b) => (a.book + a.code).localeCompare(b.book + b.code));
      const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
      el('[data-sum]').innerHTML = gs.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr>${f.allBooks ? '<th>재정</th>' : ''}<th>코드</th><th>분류항목</th><th>건수</th><th>합계</th></tr></thead><tbody>
        ${gs.map(x => `<tr>${f.allBooks ? `<td>${esc(bookName(x.book))}</td>` : ''}<td>${esc(x.code)}</td><td class="left">${esc(x.name)}</td><td>${x.n}</td><td class="num">${won(x.sum)}</td></tr>`).join('')}
        <tr class="total">${f.allBooks ? '<td></td>' : ''}<td></td><td class="left">합 계</td><td>${list.length}</td><td class="num">${won(total)}</td></tr></tbody></table>`
        : `<div class="fin-panel">${f.who ? '이 기간에 헌금 기록이 없습니다. 이름만 적힌 기록이 있는지 [무ID검색]으로 확인해 보세요.' : '헌금인을 고르고 [검색]을 눌러 주세요.'}</div>`;
      el('[data-detail]').innerHTML = list.length ? `<h3 class="fin-sub">헌금 내역 (${{ self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind]})</h3>
        <table class="fin-list fin-entries"><thead><tr><th>No.</th>${f.allBooks ? '<th>재정</th>' : ''}<th>날짜</th><th>주</th><th>코드</th><th>항 목</th><th>ID</th><th>이 름</th><th>금 액</th><th>입금구분</th><th>비 고</th></tr></thead><tbody>
        ${list.map((e, i) => { const w = whoOf(e); return `<tr><td>${i + 1}</td>${f.allBooks ? `<td>${esc(bookName(e.book))}</td>` : ''}<td>${compact(e.date)}</td><td>${esc(e.week)}</td><td>${esc(e.code)}</td><td class="left">${esc(pathOf(e))}</td><td>${esc(w.id)}</td><td>${esc(w.name)}</td><td class="num">${won(e.amount)}</td><td>${esc(e.channel || '')}</td><td class="left">${esc(e.memo || '')}</td></tr>`; }).join('')}</tbody></table>` : '';
      if (f.noId.length) drawNoId();
    };
    const fetchList = async () => {
      readForm();
      const bs = books();
      const all = await Promise.all(bs.map(b => queryEntries(b, f.from, f.to).then(l => l.map(e => ({ ...e, book: b })))));
      f.list = all.flat();
      years = {};
      for (const b of bs) for (const fy of [...new Set(f.list.filter(e => e.book === b).map(e => e.fy))]) years[b + '/' + fy] = await loadYear(b, fy).catch(() => null);
    };
    const run = async () => {
      if (!f.who) return toast('헌금인을 먼저 골라 주세요 (이름 넣고 [검색])');
      busy(true);
      try { await fetchList(); f.searched = true; f.noId = []; drawResult(); } catch (e) { toast(e.message); } finally { busy(false); }
    };
    el('[data-go2]').addEventListener('click', run);
    ['fkind', 'fbooks'].forEach(n => $$(`input[name=${n}]`, m).forEach(x => x.addEventListener('change', () => { readForm(); if (f.searched) (n === 'fbooks' ? run() : drawResult()); })));
    el('[data-sort]').addEventListener('change', () => { readForm(); if (f.searched) drawResult(); });

    // 무ID검색: 이름 글자로만 적힌(ID 0) 기록을 찾아 이 헌금인에게 연결
    const drawNoId = () => {
      const box = el('[data-detail]');
      const html = `<h3 class="fin-sub">무ID 헌금 내역 — ‘${esc(f.noIdName)}’ (${f.noId.length}건)</h3>
        ${f.noId.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr><th><input type="checkbox" data-allx checked></th>${f.allBooks ? '<th>재정</th>' : ''}<th>날짜</th><th>항 목</th><th>이름(글자)</th><th>금 액</th><th>비 고</th></tr></thead><tbody>
        ${f.noId.map((e, i) => `<tr><td><input type="checkbox" data-x="${i}" checked></td>${f.allBooks ? `<td>${esc(bookName(e.book))}</td>` : ''}<td>${compact(e.date)}</td><td class="left">${esc(pathOf(e))}</td><td>${esc(e.nameText)}</td><td class="num">${won(e.amount)}</td><td class="left">${esc(e.memo || '')}</td></tr>`).join('')}</tbody></table>
        <div class="fin-actions">${f.who && f.who.kind !== 't' ? `<button class="fb fb-blue" data-link>체크한 기록을 ${esc(f.who.name)} (ID ${esc(f.who.shownId || '-')}) 님께 연결</button>` : '<span class="fin-hint">교인으로 등록된 분을 위(교인)에서 고르면, 체크한 0번 기록을 그분 ID로 바꿀 수 있습니다.</span>'}</div>` : '<div class="fin-panel">이름만 적힌 기록이 없습니다.</div>'}`;
      box.innerHTML = html;
      el('[data-allx]')?.addEventListener('change', e => $$('[data-x]', box).forEach(x => { x.checked = e.target.checked; }));
      el('[data-link]')?.addEventListener('click', async () => {
        const pick2 = $$('[data-x]', box).filter(x => x.checked).map(x => f.noId[Number(x.dataset.x)]);
        if (!pick2.length) return toast('연결할 기록을 체크해 주세요');
        if (!confirm(`${pick2.length}건을 ${f.who.name} 님의 헌금으로 연결할까요?\n(이름 글자 대신 교인 번호로 바뀝니다. 고친 기록이 남습니다)`)) return;
        const sp = f.who.kind === 'm' ? spouseOf(f.who) : null;
        busy(true);
        try {
          for (const e of pick2) {
            const { book, ...rest } = e;
            await saveEntry(book, { ...rest, memberId: f.who.kind === 'm' ? f.who.id : '', donorId: f.who.kind === 'd' ? f.who.id : '', nameText: '', householdId: f.who.householdId || '', spouseId: sp ? sp.id : '' }, e);
          }
          toast(`${pick2.length}건을 연결했습니다`);
          await run();
        } catch (x) { toast(x.message); } finally { busy(false); }
      });
    };
    el('[data-noid]').addEventListener('click', async () => {
      const name = (f.who ? f.who.name : el('[data-pname]').value.trim());
      if (!name) return toast('찾을 이름을 넣어 주세요');
      busy(true);
      try {
        readForm();
        const bs = books();
        const all = await Promise.all(bs.map(b => queryEntries(b, f.from, f.to).then(l => l.map(e => ({ ...e, book: b })))));
        f.noIdName = name;
        f.noId = all.flat().filter(e => !e.memberId && !e.donorId && norm(e.nameText).includes(norm(name))).sort((a, b) => a.date.localeCompare(b.date));
        years = years || {};
        for (const b of bs) for (const fy of [...new Set(f.noId.filter(e => e.book === b).map(e => e.fy))]) years[b + '/' + fy] = await loadYear(b, fy).catch(() => null);
        drawNoId();
      } catch (x) { toast(x.message); } finally { busy(false); }
    });
    // 세대주맞추기: 이 가족 기록의 세대 번호를 지금 교적의 세대로 맞춤
    el('[data-head]').addEventListener('click', async () => {
      if (!f.who || f.who.kind !== 'm') return toast('교인을 먼저 고르고 [검색]을 눌러 주세요');
      if (!f.searched) await run();
      const P = people();
      const fix = f.list.filter(e => P.family.includes(keyOf(e)) && e.memberId && (memberById(e.memberId) || {}).householdId && e.householdId !== memberById(e.memberId).householdId);
      if (!fix.length) return toast('맞출 기록이 없습니다. 이 가족의 기록은 모두 지금 세대와 같습니다.');
      if (!confirm(`세대가 다르게 적힌 ${fix.length}건을 지금 교적의 세대로 맞출까요?`)) return;
      busy(true);
      try { for (const e of fix) { const { book, ...rest } = e; await saveEntry(book, { ...rest, householdId: memberById(e.memberId).householdId }, e); } toast(`${fix.length}건을 맞췄습니다`); await run(); }
      catch (x) { toast(x.message); } finally { busy(false); }
    });
    // 인쇄(내역)
    el('[data-print]').addEventListener('click', () => {
      if (!f.searched) return toast('먼저 [검색]을 눌러 주세요');
      readForm();
      printHtml(`가족단위 헌금 내역 ${f.who.name}`, `<p>${esc(O.churchName)} · ${f.allBooks ? '모든재정' : esc(bookName(st.book))} · 기간 : ${compact(f.from)}~${compact(f.to)} · 헌금인 : ${esc(f.who.name)} (${{ self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind]})</p>${el('[data-sum]').innerHTML}${el('[data-detail]').innerHTML}`);
    });
    // 기부금 영수증
    el('[data-cert]').addEventListener('click', () => { if (!f.searched) return toast('먼저 [검색]을 눌러 주세요'); readForm(); openCert(m, f, chosen(), people); });

    // 발급내역
    const drawRec = async () => {
      let rs = await loadReceipts().catch(() => []);
      if (f.hideVoid) rs = rs.filter(r => !r.voided);
      rs.sort((a, b) => f.rsort === 'name' ? String(a.name).localeCompare(String(b.name), 'ko') : f.rsort === 'date' ? String(b.issuedAt).localeCompare(String(a.issuedAt)) : String(b.no).localeCompare(String(a.no)));
      el('[data-rec]').innerHTML = rs.length ? `<table class="fin-list fin-entries" data-nobar="1"><thead><tr><th>발급번호</th><th>이름</th><th>구분</th><th>기간</th><th>금액</th><th>발급일</th><th>발급자</th><th>폐기</th></tr></thead><tbody>
        ${rs.map(r => `<tr class="${r.voided ? 'gone' : ''}"><td>${esc(r.no)}</td><td>${esc(r.name)}</td><td>${esc(r.scopeLabel || '')}</td><td>${compact(r.from)}~${compact(r.to)}</td><td class="num">${won(r.amount)}</td><td>${esc(String(r.issuedAt || '').slice(0, 10))}</td><td>${esc(r.by || '')}</td>
          <td>${r.voided ? '폐기됨' : (canManage() ? `<button class="fb fb-gray fb-sm" data-void="${esc(r.id)}">폐기</button>` : '')}</td></tr>`).join('')}</tbody></table>`
        : '<div class="fin-panel">발급한 증명서가 없습니다.</div>';
      $$('[data-void]', m).forEach(b => b.addEventListener('click', async () => {
        if (!confirm(`발급번호 ${b.dataset.void} 증명서를 폐기할까요? (기록은 남고 ‘폐기됨’으로 표시됩니다)`)) return;
        const { F, db } = await fs();
        try { await F.setDoc(F.doc(db, 'finance', '_settings', 'receipts', b.dataset.void), { voided: true, voidedAt: nowIso(), voidedBy: FS.email }, { merge: true }); drawRec(); }
        catch (e) { toast(denied(e) ? '재정부장·담임목사만 폐기할 수 있습니다' : e.message); }
      }));
    };
    el('[data-rsortgo]').addEventListener('click', () => { readForm(); drawRec(); });
    el('[data-hidevoid]').addEventListener('change', () => { readForm(); drawRec(); });
    f._drawRec = drawRec;
    drawRec();
    if (f.searched) drawResult();
  }

  /* ---------- 기부금 영수증 (소득세법 시행규칙 별지 제45호의2서식 모양) ---------- */
  function openCert(m, f, list, people) {
    const set = st.settings.org || {};
    if (!list.length) { toast('증명할 헌금 기록이 없습니다'); return; }
    const total = list.reduce((t, e) => t + (Number(e.amount) || 0), 0);
    const scopeLabel = { self: '개인', spouse: '배우자포함', family: '가족포함' }[f.kind];
    const box = document.createElement('div');
    box.className = 'fin-modal';
    box.innerHTML = `<div class="fin-modal-in">
      <h3>기부금납입증명서 인쇄 <span class="fin-muted">${esc(f.who.name)} · ${scopeLabel} · ${compact(f.from)}~${compact(f.to)} · ${won(total)}원</span></h3>
      <div class="fin-note">※ <b>주민등록번호와 주소는 인쇄할 때만 쓰고 어디에도 저장하지 않습니다.</b> 창을 닫으면 지워집니다. 발급 대장에는 발급번호·이름·기간·금액·발급일만 남습니다.</div>
      <table class="fin-form">
        <tr><th>기부자 성명</th><td><input class="fi" data-n value="${esc(f.who.name)}" style="width:140px"></td><th>주민등록번호</th><td><input class="fi" data-rrn placeholder="000000-0000000" autocomplete="off" style="width:150px"></td></tr>
        <tr><th>주소</th><td colspan="3"><input class="fi" data-addr autocomplete="off" style="width:100%"></td></tr>
        <tr><th>단체명</th><td><input class="fi" data-org value="${esc(set.name || O.churchName)}"></td><th>고유번호</th><td><input class="fi" data-orgno value="${esc(set.no || '')}" placeholder="000-00-00000"></td></tr>
        <tr><th>소재지</th><td colspan="3"><input class="fi" data-orgaddr value="${esc(set.addr || '')}" style="width:100%"></td></tr>
        <tr><th>대표자</th><td><input class="fi" data-orgrep value="${esc(set.rep || '')}"></td><th>발급일</th><td><input class="fi fi-date" data-day value="${compact(today())}"></td></tr>
      </table>
      <div class="fin-hint">단체 정보는 [결재란설정] 화면의 ‘기부금 영수증 단체 정보’에 한 번 넣어 두면 자동으로 채워집니다.</div>
      <div class="fin-actions"><button class="fb fb-dark fb-big" data-go3>발급하고 인쇄</button> <button class="fb fb-gray" data-close>닫기</button></div></div>`;
    (document.querySelector(".fin") || document.body).appendChild(box);
    const close = () => box.remove();
    $('[data-close]', box).addEventListener('click', close);
    $('[data-go3]', box).addEventListener('click', async () => {
      const v = k => $(`[data-${k}]`, box).value.trim();
      const rrn = v('rrn');
      if (rrn && !/^\d{6}-?\d{7}$/.test(rrn)) return toast('주민등록번호 모양을 확인해 주세요 (13자리)');
      const day = parseDay(v('day')) || today();
      // 발급번호: 회계연도-0001
      const { F, db } = await fs();
      busy(true);
      let no = '';
      try {
        const rs = await loadReceipts();
        const fy = f.fy;
        let n = Math.max(0, ...rs.filter(r => String(r.no).startsWith(fy + '-')).map(r => Number(String(r.no).split('-')[1]) || 0));
        for (let t = 0; t < 5 && !no; t++) {
          n++;
          const cand = `${fy}-${String(n).padStart(4, '0')}`;
          const ref = F.doc(db, 'finance', '_settings', 'receipts', cand);
          const okk = await F.runTransaction(db, async tx => { const c = await tx.get(ref); if (c.exists()) return false;
            tx.set(ref, { no: cand, fy, name: v('n'), memberId: f.who.kind === 'm' ? f.who.id : '', donorId: f.who.kind === 'd' ? f.who.id : '', scope: f.kind, scopeLabel, from: f.from, to: f.to, books: f.allBooks ? 'all' : st.book, amount: total, issuedAt: day, by: FS.email, voided: false });
            return true; });
          if (okk !== false) no = cand;
        }
        if (!no) throw new Error('발급번호를 정하지 못했습니다. 다시 눌러 주세요.');
      } catch (e) { busy(false); return toast(denied(e) ? '발급 권한이 없습니다 (보안 규칙의 receipts 줄 확인)' : e.message); }
      busy(false);
      // 기부 내용: 일반 = 한 줄(기간), 년간월별 = 달마다 한 줄
      const rowsOut = [];
      if (f.print === 'monthly') {
        const byM = new Map(); list.forEach(e => { const k = e.date.slice(0, 7); byM.set(k, (byM.get(k) || 0) + (Number(e.amount) || 0)); });
        [...byM.keys()].sort().forEach(k => rowsOut.push([k.replace('-', '.'), byM.get(k)]));
      } else rowsOut.push([`${compact(f.from).slice(0, 4)}.${compact(f.from).slice(4, 6)} ~ ${compact(f.to).slice(0, 4)}.${compact(f.to).slice(4, 6)}`, total]);
      const D = day.split('-');
      const html = `<div class="cert">
        <div class="c-no">발급번호 ${esc(no)}</div>
        <h1>기 부 금 영 수 증</h1>
        <table class="c-t"><tr><th colspan="4" class="c-h">① 기부자</th></tr>
          <tr><th>성명(법인명)</th><td>${esc(v('n'))}</td><th>주민등록번호<br>(사업자등록번호)</th><td>${esc(rrn)}</td></tr>
          <tr><th>주소(소재지)</th><td colspan="3">${esc(v('addr'))}</td></tr></table>
        <table class="c-t"><tr><th colspan="4" class="c-h">② 기부금 단체</th></tr>
          <tr><th>단 체 명</th><td>${esc(v('org'))}</td><th>사업자등록번호<br>(고유번호)</th><td>${esc(v('orgno'))}</td></tr>
          <tr><th>소 재 지</th><td>${esc(v('orgaddr'))}</td><th>기부금공제대상<br>기부금단체 근거법령</th><td>${esc(set.law || '')}</td></tr></table>
        <table class="c-t"><tr><th colspan="7" class="c-h">③ 기부내용</th></tr>
          <tr><th>코드</th><th>구분</th><th>연월일</th><th colspan="3">내 용</th><th>금 액</th></tr>
          <tr><th></th><th></th><th></th><th>품명</th><th>수량</th><th>단가</th><th></th></tr>
          ${rowsOut.map(([d, a]) => `<tr><td>41</td><td>헌금</td><td>${esc(d)}</td><td>금전</td><td></td><td></td><td class="r">${won(a)}</td></tr>`).join('')}
          <tr><th colspan="6">합 계</th><td class="r"><b>${won(total)}</b></td></tr>
          ${f.memo ? `<tr><th>비고</th><td colspan="6">${esc(f.memo)}</td></tr>` : ''}</table>
        <p class="c-p">「소득세법」 제34조, 「조세특례제한법」 제76조ㆍ제88조의4 및 「법인세법」 제24조에 따른 기부금을 위와 같이 기부하였음을 증명하여 주시기 바랍니다.</p>
        <p class="c-d">${D[0]}년 ${Number(D[1])}월 ${Number(D[2])}일</p>
        <p class="c-s">신청인 &nbsp;&nbsp;&nbsp;&nbsp; ${esc(v('n'))} &nbsp;&nbsp;&nbsp;&nbsp; (서명 또는 인)</p>
        <p class="c-p">위와 같이 기부금을 기부받았음을 증명합니다.</p>
        <p class="c-d">${D[0]}년 ${Number(D[1])}월 ${Number(D[2])}일</p>
        <p class="c-s">기부금 수령인 &nbsp;&nbsp; ${esc(v('org'))} &nbsp; 대표 ${esc(v('orgrep'))} &nbsp;&nbsp;&nbsp;&nbsp; (서명 또는 인)</p>
      </div>`;
      close();                               // 주민등록번호·주소가 담긴 입력창은 바로 닫음
      printCert(html);
      toast(`발급번호 ${no}로 발급했습니다`);
      if (st.fam && st.fam._drawRec) st.fam._drawRec();
    });
  }
  function printCert(html) {
    const w = window.open('', '_blank');
    if (!w) { toast('팝업이 막혀 있습니다. 브라우저의 팝업 허용 후 다시 눌러 주세요.'); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>기부금 영수증</title><style>
      body{font-family:'Malgun Gothic',sans-serif;color:#000;background:#fff;margin:0}
      .cert{width:180mm;margin:10mm auto;font-size:12.5px}
      .c-no{text-align:left;font-size:12px;margin-bottom:6px}
      h1{text-align:center;font-size:24px;letter-spacing:6px;margin:6px 0 14px}
      .c-t{width:100%;border-collapse:collapse;margin-bottom:8px}
      .c-t th,.c-t td{border:1px solid #000;padding:6px 6px;text-align:center}
      .c-t th{background:#f2f2f2;font-weight:600}
      .c-t .c-h{text-align:left;background:#e4e4e4}
      .c-t td.r{text-align:right}
      .c-p{margin:16px 4px 6px;line-height:1.7}
      .c-d{text-align:center;margin:8px 0}
      .c-s{text-align:right;margin:8px 10px 18px}
      @page{size:A4;margin:10mm} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    </style></head><body>${html}<script>setTimeout(function(){window.print();},300);<\/script></body></html>`);
    w.document.close();
  }

  /* ====================== 4. 예산 (+ 전기이월) ====================== */
  async function viewBudget(m) {
    const fy = st.budgetFy || fyOf(today());
    m.innerHTML = `${title('예산')}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, fy); } catch (e) { m.innerHTML = `${title('예산')}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const ro = !canManage();
    const bud = { ...(yr.budget || {}) };
    let carry = Number(yr.carryIn) || 0;
    m.innerHTML = `${title('예산')}
      <div class="fin-note">※ ${esc(bookName(st.book))} · ${fy} 회계연도. 맨 아래 항목에 예산을 넣으면 위 항목은 자동으로 더해집니다. <b>전기이월</b>은 지난 회계연도에서 넘어온 돈입니다.
        ${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>회계연도</th><td><select class="fi" data-fy>${fySelect(fy)}</select></td>
        <th>전기이월</th><td><input class="fi fi-amt" data-carry value="${won(carry)}" ${ro ? 'readonly' : ''}> 원
          ${ro ? '' : '<button class="fb fb-gray fb-sm" data-calc>지난해 결산으로 계산</button>'}</td></tr></table>
      <div class="fin-budtabs"><button data-bt="in"><small>수입 예산</small><b data-bti></b></button><button data-bt="out"><small>지출 예산</small><b data-bto></b></button></div>
      <div class="fin-budline" data-budline></div>
      <div class="fin-budget-grid" data-bgrid><div data-in></div><div data-out></div></div>
      ${ro ? '' : '<div class="fin-actions fin-budsave"><button class="fb fb-blue fb-big" data-save>저장</button> <b data-tot></b></div>'}${footer()}`;
    // 휴대폰: 수입·지출 예산을 탭으로 나눠 보기
    const tab = k => { st.budTab = k; $('[data-bgrid]', m).dataset.tab = k; $$('[data-bt]', m).forEach(b => b.classList.toggle('on', b.dataset.bt === k)); };
    $$('[data-bt]', m).forEach(b => b.addEventListener('click', () => tab(b.dataset.bt)));
    tab(st.budTab || 'in');
    const draw = () => {
      ['in', 'out'].forEach(kind => {
        const items = itemsOf(yr, kind), b = budgetOf({ budget: bud }, items);
        const total = items.filter(it => it.level === 0).reduce((s2, it) => s2 + (b[it.code] || 0), 0);
        $(kind === 'in' ? '[data-in]' : '[data-out]', m).innerHTML = `<table class="fin-list fin-items"><thead><tr><th class="cd">코드</th><th>${kind === 'in' ? '수입' : '지출'} 항목</th><th>예산</th></tr></thead><tbody>
          ${items.map(it => `<tr style="background:${BG[Math.min(it.level, 3)]}"><td class="cd">${esc(it.code)}</td><td class="left fin-lv" style="--lv:${it.level}">${esc(it.name)}</td>
            <td class="num">${it.parent ? `<b>${won(b[it.code])}</b>` : `<input class="fi fi-amt" data-b="${esc(it.code)}" value="${bud[it.code] ? won(bud[it.code]) : ''}" ${ro ? 'readonly' : ''}>`}</td></tr>`).join('')}
          <tr class="total"><td class="cd"></td><td class="left">${kind === 'in' ? '수입부총계' : '지출부총계'}</td><td class="num">${won(total)}</td></tr></tbody></table>`;
      });
      $$('[data-b]', m).forEach(inp => inp.addEventListener('change', () => { const v = Number(digits(inp.value)) || 0; if (v) bud[inp.dataset.b] = v; else delete bud[inp.dataset.b]; setTimeout(redraw, 0); }));
      $$('[data-b]', m).forEach(inp => inp.addEventListener('input', () => { const v = digits(inp.value); inp.value = v ? won(v) : ''; }));
      const tin = itemsOf(yr, 'in').filter(it => it.level === 0).reduce((s2, it) => s2 + (budgetOf({ budget: bud }, itemsOf(yr, 'in'))[it.code] || 0), 0);
      const tout = itemsOf(yr, 'out').filter(it => it.level === 0).reduce((s2, it) => s2 + (budgetOf({ budget: bud }, itemsOf(yr, 'out'))[it.code] || 0), 0);
      const tot = $('[data-tot]', m);
      if (tot) tot.innerHTML = `수입 예산 ${won(tin)} · 지출 예산 ${won(tout)} ${tin === tout ? '' : `<span class="fin-bad">(차이 ${won(tin - tout)})</span>`}`;
      $('[data-bti]', m).textContent = won(tin); $('[data-bto]', m).textContent = won(tout);
      $('[data-budline]', m).innerHTML = `<span>전기이월 <b>${won(carry)}</b></span>${tin === tout ? '<span class="fin-ok">수입·지출 예산이 맞습니다</span>' : `<span class="fin-bad">수입−지출 ${tin > tout ? '+' : '−'}${won(Math.abs(tin - tout))}</span>`}`;
    };
    // 다시 그린 뒤에도 입력하던 칸에 그대로 있도록
    const redraw = () => { const a = document.activeElement; const f = a && a.dataset ? a.dataset.b : null; draw(); if (f) { const x = $('[data-b="' + f + '"]', m); if (x) x.focus(); } };
    draw();
    $('[data-fy]', m).addEventListener('change', e => { st.budgetFy = Number(e.target.value); viewBudget(m); });
    $('[data-carry]', m).addEventListener('input', e => { const v = digits(e.target.value); e.target.value = v ? won(v) : ''; carry = Number(v) || 0; });
    $('[data-carry]', m).addEventListener('change', () => draw());
    $('[data-calc]', m)?.addEventListener('click', async () => {
      busy(true);
      try {
        const R = await buildReport(st.book, fy - 1, ...fyRange(fy - 1));
        const v = R.exp.rows.find(r => r.code === '999902').T;
        carry = v; $('[data-carry]', m).value = won(v);
        toast(`${fy - 1} 회계연도 차기이월 ${won(v)}원을 넣었습니다. [저장]을 눌러 주세요.`);
      } catch (e) { toast(e.message); } finally { busy(false); }
    });
    $('[data-save]', m)?.addEventListener('click', async () => {
      const { F, db } = await fs();
      busy(true);
      try {
        await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { budget: bud, carryIn: carry, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
        delete st.years[st.book + '/' + fy];
        toast('예산을 저장했습니다'); viewBudget(m);
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 결재란설정 ====================== */
  function viewSign(m) {
    const labels = signLabels().slice();
    const ro = !canManage();
    m.innerHTML = `${title('결재란설정')}
      <div class="fin-note">※ 결산서 위쪽 결재란의 칸 이름입니다. 칸은 2~6개까지 둘 수 있습니다.${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>결재란</th><td data-labels></td></tr></table>
      ${ro ? '' : '<div class="fin-actions"><button class="fb fb-gray" data-add>칸 더하기</button> <button class="fb fb-gray" data-rm>마지막 칸 빼기</button> <button class="fb fb-gray" data-def>처음대로</button> <button class="fb fb-blue fb-big" data-save>저장</button></div>'}
      <h3 class="fin-sub">미리 보기</h3><div data-prev></div>
      <h3 class="fin-sub">기부금 영수증 단체 정보</h3>
      <table class="fin-form">
        <tr><th>단체명</th><td><input class="fi" data-o="name" value="${esc((st.settings.org || {}).name || O.churchName)}" style="width:220px" ${ro ? 'readonly' : ''}></td>
          <th>고유번호</th><td><input class="fi" data-o="no" value="${esc((st.settings.org || {}).no || '')}" placeholder="000-00-00000" ${ro ? 'readonly' : ''}></td></tr>
        <tr><th>소재지</th><td colspan="3"><input class="fi" data-o="addr" value="${esc((st.settings.org || {}).addr || '')}" style="width:100%" ${ro ? 'readonly' : ''}></td></tr>
        <tr><th>대표자</th><td><input class="fi" data-o="rep" value="${esc((st.settings.org || {}).rep || '')}" style="width:160px" ${ro ? 'readonly' : ''}></td>
          <th>근거법령</th><td><input class="fi" data-o="law" value="${esc((st.settings.org || {}).law || '')}" placeholder="지금 영수증에 적힌 그대로" style="width:260px" ${ro ? 'readonly' : ''}></td></tr>
      </table>
      <div class="fin-hint">지금 쓰시는 기부금 영수증에 적힌 내용을 그대로 옮겨 넣어 주세요. (근거법령 등은 세무 서식에 맞게)</div>
      ${ro ? '' : '<div class="fin-actions"><button class="fb fb-blue" data-osave>단체 정보 저장</button></div>'}${footer()}`;
    const draw = () => {
      $('[data-labels]', m).innerHTML = labels.map((l, i) => `<input class="fi" data-l="${i}" value="${esc(l)}" style="width:110px" ${ro ? 'readonly' : ''}>`).join(' ');
      $$('[data-l]', m).forEach(x => x.addEventListener('input', () => { labels[Number(x.dataset.l)] = x.value.trim(); preview(); }));
      preview();
    };
    const preview = () => { const keep = st.settings.sign; st.settings.sign = labels; $('[data-prev]', m).innerHTML = signBox(); st.settings.sign = keep; };
    draw();
    $('[data-add]', m)?.addEventListener('click', () => { if (labels.length < 6) { labels.push(''); draw(); } });
    $('[data-rm]', m)?.addEventListener('click', () => { if (labels.length > 2) { labels.pop(); draw(); } });
    $('[data-def]', m)?.addEventListener('click', () => { labels.splice(0, labels.length, ...SIGN_DEFAULT); draw(); });
    $('[data-save]', m)?.addEventListener('click', async () => {
      if (labels.some(l => !l)) return toast('빈 칸 이름이 있습니다');
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { sign: labels, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.sign = labels.slice(); toast('저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
    $('[data-osave]', m)?.addEventListener('click', async () => {
      const org = {}; $$('[data-o]', m).forEach(x => { org[x.dataset.o] = x.value.trim(); });
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { org, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.org = org; toast('단체 정보를 저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 1. 결산월설정 ====================== */
  function booksBox() {
    return `<h3 class="fin-sub">재정종류(회계) 목록</h3>
      <table class="fin-list"><thead><tr><th>순서</th><th>이름</th>${canManage() ? '<th>바꾸기</th>' : ''}</tr></thead><tbody>
      ${st.books.map((b, i) => `<tr><td>${i + 1}</td><td>${canManage() ? `<input class="fi" data-bname="${esc(b.id)}" value="${esc(b.name)}" style="width:200px">` : esc(b.name)}</td>${canManage() ? `<td><button class="fb fb-gray fb-sm" data-bsave="${esc(b.id)}">이름 저장</button></td>` : ''}</tr>`).join('')}
      </tbody></table>
      ${canManage() ? `<div class="fin-actions"><input class="fi" data-bnew placeholder="새 회계 이름 (예: 기타회계)" style="width:220px"> <button class="fb fb-blue" data-badd>회계 더하기</button></div>` : ''}`;
  }
  function bindBooks(m, again) {
    $$('[data-bsave]', m).forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.bsave, name = $(`[data-bname="${id}"]`, m).value.trim();
      if (!name) return toast('이름을 넣어 주세요');
      const { F, db } = await fs();
      try { await F.setDoc(F.doc(db, 'finance', id), { name, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.books.find(b => b.id === id).name = name; fillBookSelect(); toast('저장했습니다'); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
    }));
    $('[data-badd]', m)?.addEventListener('click', async () => {
      const name = $('[data-bnew]', m).value.trim();
      if (!name) return toast('새 회계 이름을 넣어 주세요');
      if (st.books.some(b => b.name === name)) return toast('같은 이름의 회계가 있습니다');
      const id = 'b' + Date.now().toString(36);
      const { F, db } = await fs();
      try {
        await F.setDoc(F.doc(db, 'finance', id), { name, order: st.books.length + 1, createdAt: nowIso(), updatedBy: FS.email });
        st.books.push({ id, name, order: st.books.length + 1 }); fillBookSelect();
        toast(`${name}을(를) 더했습니다. 왼쪽 위 재정종류에서 고른 뒤 항목표를 넣어 주세요.`); again();
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); }
    });
  }
  function viewCloseMonth(m) {
    const cm = Number(st.settings.closeMonth) || 12;
    const fy = fyOf(today()), [a, b] = fyRange(fy);
    m.innerHTML = `${title('결산월설정')}
      <div class="fin-note">※ 회계연도가 끝나는 달입니다. 12월이면 1월~12월, 11월이면 지난해 12월~올해 11월이 한 회계연도입니다. 해마다 바꾸지 마시고 처음에 한 번만 정해 주세요.</div>
      <table class="fin-form"><tr><th>결산월</th><td><select class="fi" data-cm ${canManage() ? '' : 'disabled'}>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === cm ? 'selected' : ''}>${i + 1}월</option>`).join('')}</select>
        <span class="fin-hint">지금 회계연도 ${fy} : ${compact(a)} ~ ${compact(b)}</span></td></tr></table>
      ${canManage() ? '<div class="fin-actions"><button class="fb fb-blue fb-big" data-save>저장</button></div>' : '<div class="fin-hint">재정부장·담임목사만 바꿀 수 있습니다.</div>'}
      ${booksBox()}${footer()}`;
    bindBooks(m, () => viewCloseMonth(m));
    $('[data-save]', m)?.addEventListener('click', async () => {
      const v = Number($('[data-cm]', m).value);
      if (!confirm(`결산월을 ${v}월로 저장할까요?\n(이미 입력한 기록의 회계연도는 바뀌지 않습니다)`)) return;
      const { F, db } = await fs();
      busy(true);
      try { await F.setDoc(F.doc(db, 'finance', '_settings'), { closeMonth: v, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true }); st.settings.closeMonth = v; st.rec = null; st.srch = null; toast('저장했습니다'); viewCloseMonth(m); }
      catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 2·3. 수입·지출 항목설정 ====================== */
  async function viewItems(m, kind) {
    const label = kind === 'in' ? '수입항목설정' : '지출항목설정';
    const fy = st.itemsFy || fyOf(today());
    m.innerHTML = `${title(label)}<div class="fin-panel">불러오는 중…</div>`;
    let yr;
    try { yr = await loadYear(st.book, fy); } catch (e) { m.innerHTML = `${title(label)}<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const rows = itemsOf(yr, kind).map(({ code, level, name }) => ({ code, level, name }));
    const ro = !canManage();
    m.innerHTML = `${title(label)}
      <div class="fin-note">※ ${esc(bookName(st.book))} · ${fy} 회계연도. 단계 0 = 큰 항목, 1·2 = 아래 항목(들여쓰기). 아래 항목이 있는 항목은 입력 때 고를 수 없고 결산서에서 합계로 나옵니다.
        ${yr.copiedFrom ? `<br>올해 항목표가 없어 ${yr.copiedFrom}년 것을 가져왔습니다.` : ''}${ro ? '<br>재정부장·담임목사만 고칠 수 있습니다.' : ''}</div>
      <table class="fin-form"><tr><th>회계연도</th><td><select class="fi" data-fy>${fySelect(fy)}</select></td></tr></table>
      <table class="fin-list fin-items"><thead><tr><th>순서</th><th>코드</th><th>단계</th><th>항목명</th><th>보기</th>${ro ? '' : '<th>옮기기</th><th>삭제</th>'}</tr></thead><tbody data-rows></tbody></table>
      ${ro ? '' : `<div class="fin-actions"><button class="fb fb-gray" data-add>줄 더하기</button> <button class="fb fb-blue fb-big" data-save>저장</button></div>`}${footer()}`;
    const draw = () => {
      $('[data-rows]', m).innerHTML = rows.map((it, i) => `<tr data-i="${i}"><td>${i + 1}</td>
        <td><input class="fi" data-k="code" value="${esc(it.code)}" style="width:90px" ${ro ? 'readonly' : ''}></td>
        <td><select class="fi" data-k="level" ${ro ? 'disabled' : ''}>${[0, 1, 2, 3].map(l => `<option ${l === Number(it.level) ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
        <td class="left"><input class="fi" data-k="name" value="${esc(it.name)}" style="width:240px" ${ro ? 'readonly' : ''}></td>
        <td class="left">${'　　'.repeat(Number(it.level) || 0)}${esc(it.name)}</td>
        ${ro ? '' : `<td><button class="fb fb-gray fb-sm" data-up>▲</button> <button class="fb fb-gray fb-sm" data-down>▼</button></td><td><button class="fin-ico del" data-rm>✖</button></td>`}</tr>`).join('');
      $$('[data-i]', m).forEach(tr => {
        const i = Number(tr.dataset.i);
        $$('[data-k]', tr).forEach(inp => inp.addEventListener('change', () => { rows[i][inp.dataset.k] = inp.dataset.k === 'level' ? Number(inp.value) : inp.value.trim(); setTimeout(draw, 0); }));
        $('[data-up]', tr)?.addEventListener('click', () => { if (i > 0) { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); } });
        $('[data-down]', tr)?.addEventListener('click', () => { if (i < rows.length - 1) { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; draw(); } });
        $('[data-rm]', tr)?.addEventListener('click', () => { if (confirm(`‘${rows[i].name}’ 항목을 지울까요? (이미 이 코드로 입력한 기록은 그대로 남습니다)`)) { rows.splice(i, 1); draw(); } });
      });
    };
    draw();
    $('[data-fy]', m).addEventListener('change', e => { st.itemsFy = Number(e.target.value); viewItems(m, kind); });
    $('[data-add]', m)?.addEventListener('click', () => { const last = rows[rows.length - 1]; rows.push({ code: last ? String(Number(last.code) + 10) : (kind === 'in' ? '100010' : '200010'), level: last ? last.level : 0, name: '새 항목' }); draw(); });
    $('[data-save]', m)?.addEventListener('click', async () => {
      const codes = rows.map(x => x.code);
      if (codes.some(c => !/^\d{3,8}$/.test(c))) return toast('코드는 숫자로 넣어 주세요');
      if (new Set(codes).size !== codes.length) return toast('같은 코드가 두 번 있습니다');
      if (rows.some(x => !x.name)) return toast('항목명이 빈 줄이 있습니다');
      const other = (yr.items || []).filter(it => it.kind !== kind).map(({ code, level, name, kind: k }) => ({ code, level, name, kind: k }));
      const mine = rows.map(({ code, level, name }) => ({ code, level: Number(level), name, kind }));
      const items = kind === 'in' ? mine.concat(other) : other.concat(mine);
      const { F, db } = await fs();
      busy(true);
      try {
        await F.setDoc(F.doc(db, 'finance', st.book, 'years', String(fy)), { items, updatedAt: nowIso(), updatedBy: FS.email }, { merge: true });
        delete st.years[st.book + '/' + fy];
        toast('저장했습니다'); viewItems(m, kind);
      } catch (e) { toast(denied(e) ? '권한이 없습니다' : e.message); } finally { busy(false); }
    });
  }

  /* ====================== 교인 찾기 (이름 · 기존 ID) ====================== */
  async function viewDir(m) {
    m.innerHTML = `${title('교인 찾기')}
      <div class="fin-note">※ 재정 화면에서는 교인의 <b>이름 · 세대주 · 관계 · ID</b>만 보입니다 (전화·주소 등은 보이지 않습니다). 이름이나 ID(예: 256)로 찾습니다.</div>
      <table class="fin-form"><tr>
        <th>이름·ID</th>
        <td><input class="fi" data-q placeholder="이름 또는 ID" value="${esc(st.q)}" style="width:220px"> <button class="fb fb-red" data-search>검색</button>
          <label class="fin-chk"><input type="checkbox" data-gone ${st.showGone ? 'checked' : ''}> 지난 교인(이탈·전출·별세) 포함</label></td>
        <td class="fin-right"><button class="fb fb-gray" data-reload>명단 새로 읽기</button></td>
      </tr></table>
      <div data-res><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const res = $('[data-res]', m);
    try { await loadPeople(); } catch (e) { res.innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const draw = () => {
      const list = st.q ? findPeople(st.q, { includeGone: st.showGone }) : [];
      const total = st.dir.length, act = st.dir.filter(p => p.active !== false).length;
      res.innerHTML = `<div class="fin-count">전체 ${total}명 (현재 교인 ${act}명)${st.donors.length ? ` · 교인 외 ${st.donors.length}명` : ''} ${st.q ? `| <b>검색결과 ${list.length}명</b>` : ''}</div>
        <table class="fin-list"><thead><tr><th>No.</th><th>ID</th><th>이 름</th><th>신앙세대주</th><th>관계</th><th>상태</th></tr></thead><tbody>
        ${list.length ? list.map((p, i) => `<tr class="${p.active ? '' : 'gone'}"><td>${i + 1}</td><td>${esc(p.shownId)}</td><td>${esc(p.name)}</td><td>${esc(p.headName)}</td><td>${esc(p.relation)}</td><td>${p.active ? '' : '지난 교인'}</td></tr>`).join('')
          : `<tr><td colspan="6" class="fin-empty">${st.q ? '찾는 분이 없습니다.' : '이름이나 ID를 넣고 검색을 눌러 주세요.'}</td></tr>`}
        </tbody></table>`;
    };
    const run = () => { st.q = $('[data-q]', m).value.trim(); draw(); };
    $('[data-search]', m).addEventListener('click', run);
    $('[data-q]', m).addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    $('[data-gone]', m).addEventListener('change', e => { st.showGone = e.target.checked; draw(); });
    $('[data-reload]', m).addEventListener('click', async () => { busy(true); try { await loadDir(true); await loadDonors(true); draw(); toast('명단을 새로 읽었습니다'); } catch (e) { toast(e.message); } finally { busy(false); } });
    draw();
    $('[data-q]', m).focus();
  }

  /* ---------- 재정 권한 관리 (담임목사만) ---------- */
  /* ---------- 사용자 권한 관리 (담임목사만): 교인 이름에 권한을 주고, 구글 또는 아이디·비밀번호로 들어오게 ---------- */
  const GJ_ROLE = { '': '없음', staff: '교역자 (보기·수정)', viewer: '보기만' };
  const FIN_ROLE = { '': '없음', clerk: '회계 (입력·조회)', manager: '재정부장 (설정까지)' };
  async function viewRoles(m) {
    const FB = O.fb;
    const appUrl = location.origin + location.pathname;
    const f = { id: '', name: '', memberId: '', login: 'id', email: '', loginId: '', pw: '', gyojeok: '', finance: 'clerk', active: true };
    let rows = [], legacy = [], made = null;
    const newPw = () => { const a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789'; let s = ''; for (let i = 0; i < 3; i++) s += a[Math.floor(Math.random() * a.length)]; for (let i = 0; i < 4; i++) s += d[Math.floor(Math.random() * d.length)]; return s; };
    const radios = (name, obj, val) => Object.entries(obj).map(([k, l]) => `<label class="fin-chk"><input type="radio" name="${name}" value="${k}" ${val === k ? 'checked' : ''}> ${esc(l)}</label>`).join(' ');
    try { await loadDir(); } catch (e) { /* 이름 찾기만 못 함 */ }

    function draw() {
      const editing = !!f.id;
      m.innerHTML = `${title('사용자 권한 관리')}
        <div class="fin-note">※ 교인 이름을 골라 권한을 줍니다. <b>교역자</b>는 교적과 재정을 함께, <b>재정부</b>는 재정만 씁니다. 여기 없는 사람은 로그인해도 아무것도 볼 수 없습니다.<br>
          구글 계정이 있는 분은 <b>구글</b>로, 없거나 어려운 분은 <b>아이디·비밀번호</b>로 들어오게 하세요. 한 번 로그인하면 그 기기에서는 다음부터 바로 들어가집니다.</div>
        ${made ? `<div class="fin-panel" style="text-align:left;border:2px solid #1b7a3a"><b class="fin-ok">아이디를 만들었습니다.</b> ${esc(made.name)}님께 아래 내용을 알려 드리세요. (이 화면을 벗어나면 비밀번호는 다시 볼 수 없습니다)
            <pre data-slip style="background:#f7f7f7;padding:8px;margin:6px 0;white-space:pre-wrap">${esc(made.slip)}</pre>
            <div class="fin-actions" style="justify-content:flex-start"><button class="fb fb-blue" data-copy>알림 글 복사</button> <button class="fb fb-gray" data-closeslip>닫기</button></div></div>` : ''}
        <table class="fin-form">
          <tr><th>교인 이름</th><td colspan="3"><input class="fi" data-who value="${esc(f.name)}" placeholder="이름을 넣으면 교인 명단에서 찾습니다" style="width:220px" ${editing ? 'readonly' : ''}>
            ${f.memberId ? `<span class="fin-muted">교인 연결됨</span>` : ''}<div data-wholist></div></td></tr>
          <tr><th>로그인 방법</th><td colspan="3">${editing ? `<b>${f.login === 'id' ? '아이디·비밀번호' : '구글'}</b> · ${esc(f.login === 'id' ? '아이디 ' + f.loginId : f.email)}`
            : radios('flogin', { id: '아이디·비밀번호', google: '구글 계정' }, f.login)}</td></tr>
          ${editing ? '' : f.login === 'google'
            ? `<tr><th>구글 이메일</th><td colspan="3"><input class="fi" data-email value="${esc(f.email)}" placeholder="example@gmail.com" style="width:260px" autocapitalize="none" spellcheck="false"></td></tr>`
            : `<tr><th>아이디</th><td><input class="fi" data-lid value="${esc(f.loginId)}" placeholder="예: 김재원" style="width:160px" autocapitalize="none" spellcheck="false"></td>
               <th>처음 비밀번호</th><td><input class="fi" data-pw value="${esc(f.pw)}" style="width:120px" autocomplete="off"> <button class="fb fb-gray fb-sm" data-genpw>새로 만들기</button></td></tr>
               <tr><td colspan="4" class="fin-muted" style="text-align:left">아이디는 한글 이름도 됩니다. 같은 이름이 있으면 ‘김재원2’처럼 정하세요. 비밀번호는 6자 이상이며, 그분이 로그인한 뒤 ‘비밀번호 바꾸기’에서 바꿀 수 있습니다.</td></tr>`}
          <tr><th>교적 권한</th><td colspan="3">${radios('fgj', GJ_ROLE, f.gyojeok)}</td></tr>
          <tr><th>재정 권한</th><td colspan="3">${radios('ffin', FIN_ROLE, f.finance)}</td></tr>
          <tr><th>사용</th><td colspan="3"><label class="fin-chk"><input type="checkbox" data-active ${f.active ? 'checked' : ''}> 사용 (끄면 바로 못 들어옵니다. 입력한 기록은 남습니다)</label></td></tr>
        </table>
        <div class="fin-actions"><button class="fb fb-blue fb-big" data-save>${editing ? '고친 대로 저장' : f.login === 'id' ? '아이디 만들고 저장' : '저장'}</button>${editing ? ' <button class="fb fb-gray fb-big" data-new>새로 등록</button>' : ''}</div>
        ${editing && f.login === 'id' ? `<div class="fin-note">비밀번호를 잊으셨으면: 담임목사도 남의 비밀번호는 바꿀 수 없습니다. 이 아이디의 <b>사용</b>을 끄고, <b>새로 등록</b>에서 새 아이디(예: ${esc(f.loginId)}2)를 만들어 드리세요. 입력해 둔 재정 기록은 그대로 남습니다.</div>` : ''}
        <div data-list>${listHtml()}</div>${footer()}`;
      bind();
    }
    function listHtml() {
      const body = rows.length ? rows.sort((a, b) => (b.active !== false) - (a.active !== false) || String(a.name).localeCompare(String(b.name), 'ko')).map(r => `<tr class="${r.active === false ? 'gone' : ''}">
          <td>${esc(r.name || '')}</td><td>${r.login === 'id' ? '아이디' : '구글'}</td><td class="left">${esc(r.login === 'id' ? r.loginId : r.id)}</td>
          <td>${esc((GJ_ROLE[r.gyojeok || ''] || '없음').split(' ')[0])}</td><td>${esc((FIN_ROLE[r.finance || ''] || '없음').split(' ')[0])}</td>
          <td>${r.active === false ? '중지' : '사용'}</td><td><button class="fb fb-gray fb-sm" data-edit="${esc(r.id)}">수정</button></td></tr>`).join('')
        : '<tr><td colspan="7" class="fin-empty">아직 등록한 사용자가 없습니다.</td></tr>';
      return `<table class="fin-list"><thead><tr><th>이름</th><th>로그인</th><th>구글 이메일 / 아이디</th><th>교적</th><th>재정</th><th>사용</th><th>수정</th></tr></thead><tbody>${body}</tbody></table>
        ${legacy.length ? `<h3 class="fin-sub">예전 방식으로 등록한 재정 권한 ${legacy.length}명</h3>
          <div class="fin-note">예전 ‘재정 권한 관리’에 넣은 분들입니다. 지금도 그대로 들어올 수 있습니다. [새 방식으로 옮기기]를 누르면 위 목록으로 옮겨집니다.</div>
          <table class="fin-list"><tbody>${legacy.map(r => `<tr class="${r.active === false ? 'gone' : ''}"><td>${esc(r.name || '')}</td><td class="left">${esc(r.id)}</td><td>${esc(roleName(r.role))}</td><td>${r.active === false ? '중지' : '사용'}</td></tr>`).join('')}</tbody></table>
          <div class="fin-actions"><button class="fb fb-blue" data-movelegacy>새 방식으로 옮기기</button></div>` : ''}`;
    }
    function readForm() {
      const v = s => $(s, m) ? $(s, m).value.trim() : '';
      if (!f.id) {
        f.name = v('[data-who]') || f.name;
        if ($('[data-email]', m)) f.email = v('[data-email]').toLowerCase();
        if ($('[data-lid]', m)) f.loginId = v('[data-lid]');
        if ($('[data-pw]', m)) f.pw = v('[data-pw]');
      }
      f.gyojeok = ($('input[name=fgj]:checked', m) || {}).value || '';
      f.finance = ($('input[name=ffin]:checked', m) || {}).value || '';
      f.active = $('[data-active]', m).checked;
    }
    function bind() {
      const who = $('[data-who]', m);
      if (!f.id) who.addEventListener('input', () => {
        f.memberId = '';
        const list = findPeople(who.value).filter(p => p.kind === 'm').slice(0, 8);
        $('[data-wholist]', m).innerHTML = list.map((p, i) => `<button class="fb fb-gray fb-sm" data-pick="${i}" style="margin:4px 4px 0 0">${esc(p.name)}${p.shownId ? ' (' + esc(p.shownId) + ')' : ''}${p.headName && p.headName !== p.name ? ' · 세대주 ' + esc(p.headName) : ''}</button>`).join('');
        $$('[data-pick]', m).forEach(b => b.addEventListener('click', () => {
          const p = list[Number(b.dataset.pick)]; readForm();
          f.name = p.name; f.memberId = p.id; if (!f.loginId) f.loginId = p.name; draw();
        }));
      });
      $$('input[name=flogin]', m).forEach(r => r.addEventListener('change', () => { readForm(); f.login = r.value; if (f.login === 'id' && !f.pw) f.pw = newPw(); draw(); }));
      $('[data-genpw]', m)?.addEventListener('click', () => { $('[data-pw]', m).value = newPw(); });
      $('[data-new]', m)?.addEventListener('click', () => { Object.assign(f, { id: '', name: '', memberId: '', login: 'id', email: '', loginId: '', pw: newPw(), gyojeok: '', finance: 'clerk', active: true }); draw(); });
      $('[data-copy]', m)?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(made.slip); toast('복사했습니다'); } catch (e) { toast('복사하지 못했습니다. 글을 직접 골라 복사해 주세요'); } });
      $('[data-closeslip]', m)?.addEventListener('click', () => { made = null; draw(); });
      $$('[data-edit]', m).forEach(b => b.addEventListener('click', () => {
        const r = rows.find(x => x.id === b.dataset.edit);
        Object.assign(f, { id: r.id, name: r.name || '', memberId: r.memberId || '', login: r.login === 'id' ? 'id' : 'google', email: r.login === 'id' ? '' : r.id, loginId: r.loginId || '', pw: '', gyojeok: r.gyojeok || '', finance: r.finance || '', active: r.active !== false, uid: r.uid || '' });
        made = null; draw(); window.scrollTo(0, 0);
      }));
      $('[data-movelegacy]', m)?.addEventListener('click', async () => {
        if (!confirm(`예전 재정 권한 ${legacy.length}명을 새 방식으로 옮깁니다. 계속할까요?`)) return;
        const { F, db } = await fs();
        busy(true);
        try {
          for (const r of legacy) {
            const have = rows.find(x => x.id === r.id);
            await FB.saveAppUser(r.id, { name: r.name || (have && have.name) || r.id, gyojeok: have ? have.gyojeok : '', finance: r.role === 'manager' ? 'manager' : 'clerk', active: r.active !== false, memberId: have ? have.memberId : '' });
            await F.deleteDoc(F.doc(db, 'financeRoles', r.id));
          }
          toast('옮겼습니다'); await load();
        } catch (e) { toast(denied(e) ? '옮기지 못했습니다 (보안 규칙의 appUsers 묶음을 먼저 게시해 주세요)' : e.message); }
        finally { busy(false); }
      });
      $('[data-save]', m).addEventListener('click', save);
    }
    async function save() {
      readForm();
      if (!f.name) return toast('교인 이름을 넣어 주세요');
      if (f.active && !f.gyojeok && !f.finance) return toast('교적 권한이나 재정 권한 중 하나는 골라 주세요');
      busy(true);
      try {
        if (f.id) {
          const r = rows.find(x => x.id === f.id) || {};
          await FB.saveAppUser(f.id, { ...r, name: f.name, gyojeok: f.gyojeok, finance: f.finance, active: f.active });
          toast('저장했습니다');
        } else if (f.login === 'google') {
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { toast('구글 이메일을 정확히 넣어 주세요'); return; }
          if (FB.isIdEmail(f.email)) { toast('이 주소는 쓸 수 없습니다'); return; }
          if (rows.some(x => x.id === f.email)) { toast('이미 등록된 이메일입니다. 목록에서 [수정]을 눌러 주세요'); return; }
          await FB.saveAppUser(f.email, { name: f.name, memberId: f.memberId, gyojeok: f.gyojeok, finance: f.finance, active: f.active });
          toast('저장했습니다. 그분이 그 구글 계정으로 로그인하면 됩니다');
        } else {
          if (!f.loginId) { toast('아이디를 정해 주세요'); return; }
          if (f.pw.length < 6) { toast('처음 비밀번호는 6자 이상으로 정해 주세요'); return; }
          if (rows.some(x => x.id === FB.idEmail(f.loginId))) { toast('이미 있는 아이디입니다. 다른 아이디를 정해 주세요 (예: ' + f.loginId + '2)'); return; }
          const u = await FB.createIdUser(f.loginId, f.pw);
          await FB.saveAppUser(u.email, { name: f.name, memberId: f.memberId, loginId: u.loginId, uid: u.uid, gyojeok: f.gyojeok, finance: f.finance, active: f.active });
          const what = [f.gyojeok ? '교적' : '', f.finance ? '재정' : ''].filter(Boolean).join('·');
          made = { name: f.name, slip: `[${O.churchName} 교적·재정 관리]\n주소: ${appUrl}\n아이디: ${u.loginId}\n처음 비밀번호: ${f.pw}\n쓸 수 있는 것: ${what}\n\n주소를 열고 ‘아이디로 로그인’에 넣으세요. 들어간 뒤 ‘비밀번호 바꾸기’에서 비밀번호를 꼭 바꿔 주세요.` };
        }
        Object.assign(f, { id: '', name: '', memberId: '', email: '', loginId: '', pw: f.login === 'id' ? newPw() : '', gyojeok: '', finance: 'clerk', active: true });
        await load(true);
      } catch (e) { toast(denied(e) ? '저장할 수 없습니다. 보안 규칙의 appUsers 묶음을 먼저 게시해 주세요' : e.message); }
      finally { busy(false); }
    }
    async function load(keep) {
      try { rows = await FB.listAppUsers(); }
      catch (e) { rows = []; if (!keep) toast(denied(e) ? '사용자 목록을 읽을 수 없습니다. 보안 규칙의 appUsers 묶음을 먼저 게시해 주세요' : e.message); }
      try { const { F, db } = await fs(); legacy = (await F.getDocs(F.collection(db, 'financeRoles'))).docs.map(d => ({ ...d.data(), id: d.id })); }
      catch (e) { legacy = []; }
      draw();
    }
    if (!f.pw) f.pw = newPw();
    m.innerHTML = `${title('사용자 권한 관리')}<div class="fin-panel">불러오는 중…</div>`;
    load();
  }

  /* ---------- 비밀번호 바꾸기 (아이디로 들어온 분) ---------- */
  function viewPassword(m) {
    m.innerHTML = `${title('비밀번호 바꾸기')}
      <table class="fin-form">
        <tr><th>지금 비밀번호</th><td><input class="fi" type="password" data-old autocomplete="current-password"></td></tr>
        <tr><th>새 비밀번호 (6자 이상)</th><td><input class="fi" type="password" data-n1 autocomplete="new-password"></td></tr>
        <tr><th>새 비밀번호 한 번 더</th><td><input class="fi" type="password" data-n2 autocomplete="new-password"></td></tr>
      </table>
      <div class="fin-actions"><button class="fb fb-blue fb-big" data-save>바꾸기</button></div>${footer()}`;
    $('[data-save]', m).addEventListener('click', async () => {
      const o = $('[data-old]', m).value, a = $('[data-n1]', m).value, b = $('[data-n2]', m).value;
      if (a !== b) return toast('새 비밀번호가 서로 다릅니다');
      if (a.length < 6) return toast('새 비밀번호는 6자 이상으로 정해 주세요');
      busy(true);
      try { await O.fb.changeIdPassword(o, a); toast('비밀번호를 바꿨습니다'); $$('input', m).forEach(i => { i.value = ''; }); }
      catch (e) { toast(e.message); }
      finally { busy(false); }
    });
  }

  /* ---------- 화면 테마 (이 기기에만) ---------- */
  const FIN_THEMES = [
    ['classic', '기본 (예전 프로그램)', '#337ab7'], ['navy', '남색', '#1f3a68'], ['forest', '숲 (초록)', '#2e7d4f'],
    ['wine', '와인 (자주)', '#8e2a4a'], ['sunset', '노을 (갈색)', '#b5651d'], ['slate', '차분한 회색', '#4a5868']
  ];
  const finTheme = () => { const t = ls.get('gj_fin_theme', 'classic'); return FIN_THEMES.some(x => x[0] === t) ? t : 'classic'; };
  function applyTheme() { const f = $('.fin'); if (f) f.dataset.ftheme = finTheme(); }
  function viewTheme(m) {
    const cur = finTheme();
    m.innerHTML = `${title('화면 테마')}
      <div class="fin-note">※ 메뉴·단추·표 머리의 색만 바뀝니다. 결산서와 인쇄물의 색은 그대로입니다. 테마는 <b>이 기기에만</b> 적용됩니다.</div>
      <div class="fin-themes">${FIN_THEMES.map(([k, l, c]) => `<button class="fin-theme ${cur === k ? 'on' : ''}" data-ft="${k}">
        <span class="fin-theme-sw" style="background:${c}"></span><b>${esc(l)}</b>${cur === k ? '<span class="fin-ok">✔ 지금 쓰는 테마</span>' : ''}</button>`).join('')}</div>${footer()}`;
    $$('[data-ft]', m).forEach(b => b.addEventListener('click', () => { ls.set('gj_fin_theme', b.dataset.ft); applyTheme(); viewTheme(m); toast('테마를 바꿨습니다'); }));
  }

  /* ---------- 사용 설명서 ---------- */
  function viewGuide(m) {
    const T = [
      ['g-start', '1. 처음 들어가기'], ['g-look', '2. 화면 둘러보기'], ['g-income', '3. 헌금(수입) 입력하기'], ['g-fix', '4. 잘못 넣은 것 고치기·지우기'],
      ['g-search', '5. 수입 찾아보기'], ['g-out', '6. 지출 입력하기'], ['g-report', '7. 결산서·분개장·현금출납장'], ['g-family', '8. 가족단위검색·기부금 영수증'],
      ['g-noid', '9. 교인이 아닌 분의 헌금 (무아이디 0번)'], ['g-year', '10. 1년에 한 번 하는 설정 (재정부장)'], ['g-users', '11. 사용자 권한 관리 (담임목사)'],
      ['g-phone', '12. 휴대폰·테마·로그아웃'], ['g-faq', '13. 자주 묻는 질문']
    ];
    const badge = t => `<span class="fin-gbadge">${t}</span>`;
    m.innerHTML = `${title('사용 설명서')}
      <div class="fin-actions" style="justify-content:flex-start"><button class="fb fb-blue" data-gprint>설명서 인쇄</button></div>
      <div class="fin-guide">
        <div class="fin-gbox"><b>이 프로그램은 지금까지 쓰던 재정 프로그램(디모데)과 같은 모양으로 만들었습니다.</b><br>
          메뉴 이름과 입력 순서가 거의 같으니, 하던 대로 하시면 됩니다. 다른 점만 잘 읽어 주세요.
          <ul><li><b>로그인</b>: 담임목사님께 받은 <b>아이디·비밀번호</b> 또는 <b>구글 계정</b>으로 들어옵니다.</li>
          <li><b>이름으로 입력</b>합니다. 교인 번호(ID)를 외울 필요가 없습니다.</li>
          <li>저장하면 <b>바로 서버에 올라가서</b>, 다른 분의 컴퓨터·휴대폰에서도 같은 내용이 보입니다.</li></ul></div>
        <div class="fin-gtoc"><b>차례</b>${T.map(([id, t]) => `<a href="#" data-gto="${id}">${esc(t)}</a>`).join('')}</div>

        <h3 id="g-start">1. 처음 들어가기</h3>
        <ol><li>담임목사님께 받은 <b>앱 주소</b>를 엽니다. (크롬·삼성 인터넷 권장. 카카오톡 안에서 열리면 오른쪽 위 ⋮ → <b>다른 브라우저로 열기</b>)</li>
          <li><b>아이디</b>와 <b>비밀번호</b>를 넣고 [아이디로 로그인]을 누릅니다.<br>구글 계정을 받으신 분은 아래 [Google 계정으로 로그인]을 누릅니다.</li>
          <li>처음 들어오면 왼쪽 메뉴 아래 <b>비밀번호 바꾸기</b>에서 나만 아는 비밀번호로 바꿉니다. (6자 이상)</li>
          <li><b>한 번 로그인하면 그 기기에서는 다음부터 바로 들어가집니다.</b> 교회 사무실처럼 여럿이 쓰는 컴퓨터에서는 다 쓰고 꼭 <b>로그아웃</b>을 누르세요.</li></ol>
        <p class="fin-gtip">권한에 따라 보이는 메뉴가 다릅니다. <b>회계</b>는 입력·조회, <b>재정부장</b>은 설정까지, <b>담임목사</b>는 사용자 관리까지 보입니다.</p>

        <h3 id="g-look">2. 화면 둘러보기</h3>
        <ul><li><b>왼쪽 위 ‘재정종류’</b>: 일반회계·건축회계·선교회계·장학회계·특별회계 중 지금 다룰 회계를 고릅니다. <b>입력하기 전에 꼭 확인하세요.</b></li>
          <li><b># 주요 메뉴</b>: 수입기록, 수입검색, 지출기록, 결산(기간단위검색), 분개장, 현금출납장, 가족단위검색(기부금 영수증), 결재란</li>
          <li><b># 1년에 1회 설정</b>: 결산월, 수입·지출 항목, 예산 ${badge('재정부장')}</li>
          <li><b># 관리</b>: 교인 찾기, 사용 설명서, 화면 테마, 휴대폰 홈 화면에 추가 등</li>
          <li><b>휴대폰</b>에서는 메뉴가 접혀 있습니다. 맨 위 <b>☰ 단추</b>(지금 화면 이름이 적힘)를 누르면 메뉴가 펼쳐지고, 메뉴를 고르면 다시 접힙니다. 자세한 내용은 <a href="#" data-gto="g-phone">12. 휴대폰</a>을 보세요.</li></ul>

        <h3 id="g-income">3. 헌금(수입) 입력하기 — <small>5.수입(헌금)기록</small></h3>
        <ol><li><b>날짜</b>: 노란 칸에 <b>20261206</b>처럼 8자리로 넣습니다. 오늘 날짜가 미리 들어 있습니다.<br>
            날짜를 넣으면 <b>몇째 주</b>가 자동으로 들어갑니다. (그 주의 주일이 그 달 몇째 주일인지로 셈) 필요하면 직접 바꿀 수 있습니다.</li>
          <li><b>수입항목</b>: 목록에서 고르거나, 노란 칸에 항목명(예: 십일조)이나 코드를 치면 자동으로 골라집니다.</li>
          <li><b>입금구분</b>: 오프라인(헌금함·현금) / 온라인(계좌) 중 고릅니다.</li>
          <li><b>이름</b>: 이름 칸에 이름을 치고 <b>Enter</b>(또는 [검색])를 누르면 아래에 사람 목록이 뜹니다. 맞는 분을 누릅니다.<br>
            같은 이름이 여럿이면 <b>ID 번호와 세대주 이름</b>을 보고 고르세요. ID를 아시면 ‘ID’를 고르고 번호로 찾아도 됩니다.</li>
          <li><b>금액</b>: 숫자를 넣습니다. 빨리 넣는 방법이 예전과 같습니다.<br>
            <span class="fin-gkey">5 R</span> → 500 · <span class="fin-gkey">5 T</span> → 5,000 · <span class="fin-gkey">5 Y</span> → 50,000<br>
            금액 옆 ₩1,000 / ₩10,000 단위를 고르면 ‘5’만 쳐도 5,000 / 50,000이 됩니다.</li>
          <li><b>배우자 ‘함께’</b>를 체크하면 부부 이름으로 함께 적힙니다. 비고는 필요할 때만 씁니다.</li>
          <li><b>💾 저장</b>을 누르거나 금액 칸에서 <b>Enter</b>를 누르면 저장됩니다. 아래 목록에 바로 나타납니다.</li></ol>
        <p class="fin-gtip"><b>빨리 넣는 요령</b><br>
          · <b>비고·금액·이름 입력값 유지</b>를 체크하면 저장한 뒤에도 그 칸이 지워지지 않습니다. (같은 금액을 여러 분 넣을 때)<br>
          · <b>이름 선택 후 바로 저장</b>을 체크하면 이름을 고르는 순간 저장됩니다. (금액을 유지해 둘 때 편함)<br>
          · <b>다중 입력하기</b>: 날짜·항목이 같은 헌금을 여러 줄로 한꺼번에 넣고 [모두 저장]합니다.<br>
          · <b>엑셀일괄입력</b>: 온라인 헌금처럼 엑셀로 받은 목록을 한꺼번에 넣습니다. [보기 파일 내려받기]로 모양을 확인하세요.</p>
        <p class="fin-gtip"><b>휴대폰에서 넣을 때</b><br>
          · 입력칸이 <b>‘이름표 | 칸’</b> 두 줄 모양으로 정리되어 나옵니다. 위에서 아래로 차례대로 채우면 됩니다.<br>
          · 키보드 단축키(R·T·Y) 안내처럼 PC에서만 쓰는 설명은 휴대폰에서 감춰집니다. 단축키 자체는 그대로 됩니다.<br>
          · 입력 칸 아래에 <b>최종입력</b>(마지막으로 넣은 내용)과 <b>건수·합계</b>가 한 줄로 보입니다. 저장이 잘 됐는지 여기서 확인하세요.</p>

        <h3 id="g-fix">4. 잘못 넣은 것 고치기·지우기</h3>
        <ol><li>수입기록 화면 위쪽 <b>기간검색</b>에 날짜를 넣고 [검색]을 누르면 그 기간의 입력 목록이 나옵니다.</li>
          <li>고칠 줄의 <b>✔(수정)</b>을 누르면 위 입력칸으로 올라옵니다. 고친 뒤 <b>💾 수정 저장</b>을 누릅니다. 그만두려면 [수정 취소].</li>
          <li>지울 줄의 <b>✖(삭제)</b>를 누르고 확인합니다.</li></ol>
        <p class="fin-gtip">고치거나 지운 기록은 <b>누가 언제 했는지</b> 따로 남습니다. 지운 줄도 완전히 사라지지 않고 ‘지움’ 표시만 되므로 안심하셔도 됩니다.</p>

        <h3 id="g-search">5. 수입 찾아보기 — <small>6.수입검색</small></h3>
        <ul><li>기간·수입항목·입금구분·이름(ID)으로 찾습니다. 비워 두면 전체입니다.</li>
          <li><b>보기</b>에서 항목별·사람별·주별·달별·입금구분별 합계로 묶어 볼 수 있습니다.</li>
          <li><b>정렬</b>: 목록 보기일 때 1·2·3번 기준을 고릅니다(날짜·코드·이름·금액·항목·입력순, ▲/▼). 고르는 즉시 표 순서가 바뀌고, 다음에도 기억합니다. 주보에 옮길 때는 <b>1 항목 ▲ · 2 이름 ▲</b>처럼 두면 항목별로 ㄱㄴㄷ 순서가 됩니다. 인쇄·엑셀도 이 순서로 나옵니다.</li>
          <li>[엑셀실행]·[CSV]로 내려받고, [인쇄]로 뽑습니다.</li>
          <li><b>휴대폰</b>에서는 찾는 조건이 ‘이름표 | 칸’ 모양으로 정리되고, 결과 표는 <b>날짜·항목·이름·금액</b> 같은 기본 칸만 보입니다. 나머지 칸은 표 위 <b>☐ 자세히 보기</b>를 체크하면 나옵니다.</li></ul>

        <h3 id="g-out">6. 지출 입력하기 — <small>7.지출기록 및 검색</small></h3>
        <ol><li>날짜를 넣습니다. 지출은 <b>‘주’를 직접 고릅니다.</b></li>
          <li>지출항목, 지급구분(계좌이체·현금·카드·자동이체), 지급처, 금액, 비고를 넣고 <b>💾 저장</b>.</li>
          <li><b>증빙서류</b>: [📎 영수증 사진·파일 추가]로 영수증 사진이나 파일을 <b>한 건에 4개까지</b> 붙입니다. 휴대폰에서는 바로 사진을 찍어 붙일 수 있습니다.
            사진은 자동으로 줄여 저장하고, pdf·한글·엑셀 같은 파일은 512KB 이하만 됩니다. 붙인 기록은 목록에 <b>📎</b>가 보이고, 누르면 볼 수 있습니다.
            이미 저장한 기록에 붙이려면 ✔(수정)을 눌러 추가한 뒤 [수정 저장]합니다.</li>
          <li>고치기·지우기와 엑셀일괄입력은 수입과 같습니다.</li></ol>
        <p class="fin-gtip">아래 목록의 <b>조회 조건</b>(기간·항목·지급구분)도 휴대폰에서는 ‘이름표 | 칸’ 모양으로 정리됩니다. 목록은 날짜·항목·지급처·금액만 보이고, 지급구분·비고 등은 <b>☐ 자세히 보기</b>로 봅니다.</p>

        <h3 id="g-report">7. 결산서·분개장·현금출납장</h3>
        <ul><li><b>기간단위검색(결산)</b>: 회계년도와 기간을 고르고 [검색]. 예전 결산서와 같은 모양·같은 계산(이전결산누계·기간결산·결산누계·예산 대비 %·차액·전기이월·차기이월)으로 나옵니다.
            [기간선택]을 누르면 이번 달·지난 달·분기·상반기 같은 기간을 한 번에 고를 수 있습니다.</li>
          <li><b>분개장검색</b>: 날짜 순서로 수입·지출을 한 줄씩 봅니다.</li>
          <li><b>현금출납장</b>: 날짜별 들어온 돈, 나간 돈, 남은 돈(잔액)을 봅니다.</li>
          <li><b>결산 내역 보기</b>: 기간단위검색(결산)에서 이전결산누계·기간결산·결산누계 금액을 누르면 그 금액을 이루는 기록이 날짜 순으로 나옵니다. 빠진 달, 두 번 들어간 기록을 바로 찾을 수 있고, 같은 날·같은 금액·같은 내용이 두 번 있으면 빨갛게 표시합니다.</li>
          <li><b>월간주별집계표</b>: 달을 고르면 항목마다 1주~5주 합계를 봅니다. 수입 / 지출 / 수입+지출(차액 포함)을 고를 수 있습니다. 주는 입력할 때 적힌 주를 쓰고, 비어 있으면 날짜로 셉니다.</li>
          <li><b>년간월별집계표</b>: 회계연도를 고르면 항목마다 12달 합계를 봅니다. 수입 / 지출을 고를 수 있고, 인쇄는 가로 방향으로 나옵니다.</li>
          <li>모두 [인쇄]와 [엑셀 저장]이 됩니다. 결산서에는 <b>결재란</b>이 함께 나옵니다. (결재란설정에서 칸 이름을 정함)</li></ul>
        <p class="fin-gtip"><b>휴대폰에서 볼 때</b><br>
          · <b>결산</b>: 한 화면에 들어오도록 꼭 필요한 칸만 보입니다. <b>1년 전체</b>를 보면 ‘예산 · 결산누계 · 달성률’, <b>기간</b>을 골라 보면 ‘기간결산 · 결산누계 · 달성률’이 나옵니다. 항목 코드와 결재란은 화면에서만 감추고, <b>인쇄하면 원래 결산서 모양 그대로</b> 나옵니다.<br>
          · <b>분개장·현금출납장</b>: 위쪽에 <b>수입·지출·잔액</b>이 작은 카드로 먼저 보입니다. 표에서는 수입·지출 두 칸 대신 <b>금액</b> 한 칸으로 줄여, 들어온 돈은 <span class="amt-in">+파란색</span>, 나간 돈은 <span class="amt-out">−빨간색</span>으로 보입니다.<br>
          · 날짜는 ‘12.6’처럼 짧게, 항목은 맨 위 분류 이름을 빼고 짧게 보입니다. 원래 모양이 필요하면 <b>☐ 자세히 보기</b>를 체크하세요.</p>

        <h3 id="g-family">8. 가족단위검색·기부금 영수증</h3>
        <ol><li>회계년도(또는 기간)를 고르고 <b>헌금인</b>에 이름을 넣어 찾습니다.</li>
          <li>개인 / 배우자 포함 / 가족 포함 합계가 함께 나옵니다. 신앙세대주가 다르게 묶였으면 [세대주맞추기]를 씁니다.</li>
          <li>[기부금납입증명서 인쇄]를 누르면 영수증 양식이 나옵니다. <b>주민등록번호와 주소는 인쇄할 때만 그 자리에서 넣습니다.</b> 서버 어디에도 저장되지 않습니다.</li>
          <li>발급한 영수증은 번호와 함께 목록에 남습니다. 잘못 발급한 것은 ${badge('재정부장')}이 폐기할 수 있습니다.</li></ol>
        <p class="fin-gtip"><b>휴대폰에서 볼 때</b><br>
          · 비고·재정선택구분·인쇄조건 같은 설정은 <b>⚙ 증명서·인쇄 설정</b> 줄 안에 접혀 있습니다. 오른쪽에 지금 설정(예: 가족포함 · 모든재정 · 일반)이 요약되어 보이고, 누르면 펼쳐집니다.<br>
          · [검색] 단추가 맨 위 한 줄에 크게, 나머지 단추는 두 개씩 나란히 놓입니다.<br>
          · 개인 / 배우자 포함 / 가족 포함 합계는 세 칸 카드로 한눈에 보입니다. 아래 표는 기본 칸만 보입니다.</p>

        <h3 id="g-noid">9. 교인이 아닌 분의 헌금 (무아이디 0번)</h3>
        <ul><li>이름을 찾았는데 목록에 없으면, 목록 아래 <b>[무아이디(0번)로 이름만 적기]</b>를 누릅니다. 이름만 적힌 채로 저장됩니다.</li>
          <li>나중에 그분이 교인으로 등록되면, 교적에서 ID가 자동으로 붙습니다. 그 뒤 가족단위검색에서 <b>‘보류(무ID)’</b> 또는 <b>[무ID검색]</b>으로 그 이름의 기록을 찾아 새 ID로 고쳐 주면 됩니다.</li></ul>

        <h3 id="g-year">10. 1년에 한 번 하는 설정 ${badge('재정부장')}</h3>
        <ul><li><b>1.결산월설정</b>: 회계년도가 끝나는 달 (보통 12월). 회계를 새로 만들거나 이름을 바꾸는 것도 여기서 합니다.</li>
          <li><b>2.수입항목설정 / 3.지출항목설정</b>: 항목을 더하고, 이름을 바꾸고, ▲▼로 순서를 옮깁니다. 이미 쓴 항목은 지우지 말고 이름만 바꾸세요.</li>
          <li><b>4.예산</b>: 항목마다 예산을 넣습니다. [지난해 결산으로 계산]을 누르면 지난해 실제 금액으로 미리 채워집니다. 전기이월(지난해에서 넘어온 돈)도 여기서 넣습니다.<br>
            · 예산은 <b>맨 아래 항목</b>에 넣습니다. 위 항목(소계)은 아래 항목의 합이 <b>자동으로 더해집니다.</b> (예: 감사헌금 안의 여러 감사 항목에 넣으면 ‘감사헌금’ 합계가 저절로 나옴)<br>
            · <b>휴대폰</b>에서는 위쪽 <b>[수입 예산] [지출 예산]</b> 탭으로 나눠 봅니다. 탭마다 합계가 보이고, 그 아래에 전기이월과 ‘수입·지출 예산이 맞는지’가 한 줄로 나옵니다. <b>저장</b> 단추는 화면 맨 아래에 늘 붙어 있어 스크롤을 내리다가도 바로 누를 수 있습니다.</li>
          <li>새 해가 되면 지난해 항목표가 그대로 복사되어 시작됩니다.</li></ul>

        <h3 id="g-users">11. 사용자 권한 관리 ${badge('담임목사')}</h3>
        <p>설정 → <b>사용자 관리</b> (또는 재정 왼쪽 메뉴 → <b>사용자 권한 관리</b>)에서 합니다.</p>
        <ol><li><b>교인 이름</b>에 이름을 치면 아래에 교인 단추가 뜹니다. 그 단추를 눌러 교인을 고릅니다. (‘교인 연결됨’이 보이면 됨)</li>
          <li><b>로그인 방법</b>을 고릅니다.<br>
            · <b>아이디·비밀번호</b>: 아이디는 이름으로 자동으로 채워집니다. (같은 이름이 있으면 ‘김재원2’처럼) 처음 비밀번호도 자동으로 만들어지며, [새로 만들기]로 바꿀 수 있습니다.<br>
            · <b>구글 계정</b>: 그분의 구글 이메일(gmail)을 넣습니다.</li>
          <li><b>권한</b>을 고릅니다.
            <table class="fin-list fin-gtable"><thead><tr><th>맡은 일</th><th>교적 권한</th><th>재정 권한</th></tr></thead><tbody>
              <tr><td>재정부 회계</td><td>없음</td><td>회계</td></tr><tr><td>재정부장</td><td>없음</td><td>재정부장</td></tr>
              <tr><td>교역자</td><td>교역자</td><td>회계 또는 재정부장 (재정을 안 보면 없음)</td></tr></tbody></table></li>
          <li><b>[아이디 만들고 저장]</b>을 누릅니다. 그 순간 아이디가 만들어지고, 화면 위에 초록 테두리로 <b>알림 글</b>(주소·아이디·처음 비밀번호)이 나옵니다.</li>
          <li><b>[알림 글 복사]</b>를 눌러 카카오톡으로 그분께 보냅니다. <b>이 화면을 벗어나면 비밀번호는 다시 볼 수 없으니</b> 꼭 먼저 보내세요.</li></ol>
        <ul><li>권한을 바꾸려면 아래 목록에서 [수정] → 고친 뒤 [고친 대로 저장].</li>
          <li>그만두신 분은 [수정] → <b>사용</b> 체크를 끄고 저장. 바로 못 들어오며, 입력한 기록은 그대로 남습니다.</li>
          <li><b>비밀번호를 잊으셨을 때</b>: 담임목사도 남의 비밀번호를 바꿀 수 없습니다. 옛 아이디의 사용을 끄고, 새 아이디(예: 김재원2)를 만들어 드리세요.</li></ul>

        <h3 id="g-phone">12. 휴대폰·테마·로그아웃</h3>
        <ul><li><b>휴대폰 홈 화면에 추가</b> 메뉴의 안내대로 하면 앱처럼 아이콘이 생깁니다.</li>
          <li><b>화면 테마</b>에서 메뉴·단추 색을 6가지 중에 고릅니다. (이 기기에만 적용)</li>
          <li><b>새탭에서 열기</b>로 화면을 두 개 띄워 하나는 입력, 하나는 검색에 쓸 수 있습니다.</li>
          <li>왼쪽 위 <b>로그아웃</b>. 공용 컴퓨터에서는 꼭 누르세요.</li></ul>
        <h4>휴대폰에서 볼 때 달라지는 점</h4>
        <p>휴대폰은 화면이 좁아서, <b>PC와 똑같이 보이기보다 한눈에 들어오도록</b> 정리해서 보여 줍니다. 자료는 똑같습니다.</p>
        <table class="fin-list fin-gtable"><thead><tr><th>무엇이</th><th>휴대폰에서는</th></tr></thead><tbody>
          <tr><td>메뉴</td><td>맨 위 <b>☰ 단추</b> 안에 접혀 있음. 단추에 지금 화면 이름이 적혀 있음</td></tr>
          <tr><td>입력칸</td><td>‘이름표 | 칸’ 모양으로 위에서 아래로 정리. 단추들은 양쪽 끝이 맞게 정렬</td></tr>
          <tr><td>목록 표</td><td>날짜·항목·이름·금액 같은 <b>기본 칸만</b> 보임. No.·코드·ID·비고처럼 몰라도 되는 칸은 감춤</td></tr>
          <tr><td>☐ 자세히 보기</td><td>표 위에 있는 체크. 켜면 감춘 칸까지 모두 보임. <b>한 번 켜면 다른 표에도 그대로</b> 적용되고, 다음에 열어도 기억함</td></tr>
          <tr><td>날짜·항목 이름</td><td>‘2026-12-06’ → ‘12.6’, ‘감사헌금 &gt; 추수감사’ → ‘추수감사’처럼 짧게</td></tr>
          <tr><td>합계·요약</td><td>작은 카드 모양으로 표 위에 먼저 보임</td></tr>
          <tr><td>인쇄·엑셀</td><td>휴대폰에서 눌러도 <b>모든 칸이 다 들어간 원래 모양</b>으로 나옴</td></tr>
        </tbody></table>
        <p class="fin-gtip">‘새탭에서 열기’처럼 PC에서만 쓸모 있는 단추는 휴대폰에서 보이지 않습니다.</p>

        <h3 id="g-faq">13. 자주 묻는 질문</h3>
        <dl class="fin-gfaq">
          <dt>Q. 아이디나 비밀번호가 맞지 않는다고 나와요.</dt><dd>아이디는 띄어쓰기 없이 받은 그대로(한글이면 한글로) 넣습니다. 여러 번 틀리면 몇 분간 막히니 잠시 뒤 다시 하세요. 그래도 안 되면 담임목사님께 새 아이디를 받으세요.</dd>
          <dt>Q. ‘허락되어 있지 않습니다’라고 나와요.</dt><dd>권한이 아직 없거나 사용이 중지된 계정입니다. 담임목사님께 말씀해 주세요.</dd>
          <dt>Q. 디모데처럼 [기간결산]을 따로 눌러야 숫자가 맞나요?</dt><dd>아닙니다. 새 프로그램에는 결산 계산 단추가 따로 없습니다. <b>기간단위검색(결산)</b>에서 기간을 고르고 <b>[검색]</b>을 누르는 순간, 서버에 있는 기록으로 바로 계산합니다. 방금 넣은 헌금·지출도 바로 들어갑니다. 결산서가 필요하면 [검색] 뒤 <b>[인쇄]</b>만 누르면 결재란까지 붙어 나옵니다.</dd>
          <dt>Q. 사람을 찾았는데 안 나와요.</dt><dd>성이나 이름 일부만 쳐 보세요. 그래도 없으면 교인 등록이 안 된 분이니 ‘무아이디(0번)로 이름만 적기’를 씁니다.</dd>
          <dt>Q. 다른 회계에 잘못 넣었어요.</dt><dd>그 회계를 ‘재정종류’에서 고른 뒤 그 줄을 ✖로 지우고, 맞는 회계로 바꿔 다시 넣습니다.</dd>
          <dt>Q. 인터넷이 잠깐 끊겼는데 저장됐나요?</dt><dd>목록에 보이면 저장된 것입니다. 연결이 돌아오면 서버에 자동으로 올라갑니다. 걱정되면 화면을 새로고침해서 목록을 확인하세요.</dd>
          <dt>Q. 시험 운용 중에 넣은 자료를 옛 프로그램의 최종 자료로 통째로 바꾸고 싶어요. ${badge('담임목사')}</dt><dd><b>시험 운용 기간에만</b> 되는 일입니다. 재정종류를 고르고 <b>옛 자료 가져오기</b> 맨 위 빨간 상자에서 연도를 골라 <b>[이 해 기록 비우기]</b> → ‘비우기’라고 적고 확인 → 그 해 파일들을 다시 넣습니다. 회계마다 한 번씩 하고, 오후 5시 이후에 하면 좋습니다.
            모두 맞춘 뒤 <b>[정식 운용 시작]</b>을 누르면 이 기능은 영구히 사라집니다. 그 뒤로는 새 프로그램에만 입력하므로 다시 넣을 일이 없습니다.</dd>
          <dt>Q. 휴대폰에서 코드·비고·입금구분이 안 보여요.</dt><dd>한눈에 보이도록 기본 칸만 보여 주기 때문입니다. 표 위 <b>☐ 자세히 보기</b>를 체크하면 모두 나옵니다. 인쇄와 엑셀에는 처음부터 모든 칸이 들어 있습니다.</dd>
          <dt>Q. 휴대폰에서 메뉴가 안 보여요.</dt><dd>맨 위 <b>☰ 단추</b>(지금 화면 이름이 적힌 단추)를 누르면 펼쳐집니다.</dd>
          <dt>Q. 예산에서 ‘감사헌금’ 같은 위 항목에는 왜 금액을 못 넣나요?</dt><dd>위 항목은 아래 항목들의 합계 칸이라 자동으로 더해집니다. 그 안의 맨 아래 항목에 나눠 넣으세요.</dd>
          <dt>Q. 화면이 이상하거나 새 기능이 안 보여요.</dt><dd>새로고침(PC는 Ctrl+Shift+R)을 해 보세요.</dd>
        </dl>
      </div>${footer()}`;
    $$('[data-gto]', m).forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.gto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    $('[data-gprint]', m).addEventListener('click', () => window.print());
  }

  /* ---------- 보안 점검: 교적 원본이 정말 막혀 있는지 직접 읽어 봄 ---------- */
  async function viewSecurity(m) {
    const fin = !O.onBack;      // 재정만 쓰는 계정
    m.innerHTML = `${title('보안 점검')}
      <div class="fin-note">※ 이 계정으로 교적 원본을 <b>실제로 읽어 봅니다</b>. 재정부 계정이라면 모두 <b>막힘</b>이어야 정상입니다.
        ${fin ? '' : '<br>지금은 교역자 계정이라 교적이 열려 있는 것이 정상입니다. 재정부 시험 계정으로 로그인해서 점검해 주세요.'}</div>
      <div class="fin-actions"><button class="fb fb-red fb-big" data-run>점검 시작</button></div>
      <div data-out></div>${footer()}`;
    $('[data-run]', m).addEventListener('click', async () => {
      const { F, db } = await fs();
      const tests = [
        ['교인 명단 (members)', () => F.getDocs(F.collection(db, 'members')), true],
        ['교인 한 분 (members/…)', () => F.getDoc(F.doc(db, 'members', 'zz-test')), true],
        ['세대·주소 (households)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'households')), true],
        ['심방 (visits)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'visits')), true],
        ['메모 (notes)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'notes')), true],
        ['교적 설정·관리자 (config)', () => F.getDoc(F.doc(db, 'members', '_gyojeok', 'config', 'owner')), true],
        ['교인 앱 사본 목록 (memberCards)', () => F.getDocs(F.collection(db, 'memberCards'))],
        ['다른 앱 자료 (users)', () => F.getDocs(F.collection(db, 'users'))]
      ];
      const out = $('[data-out]', m);
      out.innerHTML = '<div class="fin-panel">점검 중…</div>';
      const rows = [];
      let open = 0, gyoOpen = 0;
      for (const [name, fn, gyo] of tests) {
        let ok;
        try { await fn(); ok = false; } catch (e) { ok = denied(e); }
        if (!ok) { if (!fin && gyo) gyoOpen++; else open++; }
        // 교역자 계정은 교적(members 아래)이 열려 있어야 정상 → 초록 '읽힘 (정상)'
        const res = ok ? ['fin-ok', '막힘 ✔'] : !fin && gyo ? ['fin-ok', '읽힘 ✔ (정상)'] : ['fin-bad', '읽힘 ✘'];
        rows.push(`<tr><td>${esc(name)}</td><td class="${res[0]}">${res[1]}</td></tr>`);
      }
      let dirOk = false;
      try { await F.getDocs(F.collection(db, 'financeDirectory')); dirOk = true; } catch (e) { dirOk = false; }
      rows.push(`<tr><td>재정용 교인 명단 (financeDirectory)</td><td class="${dirOk ? 'fin-ok' : 'fin-bad'}">${dirOk ? '읽힘 ✔ (정상)' : '막힘 ✘'}</td></tr>`);
      out.innerHTML = `<div class="fin-panel ${open ? 'fin-err' : ''}"><b>${fin ? (open === 0 ? '교적 원본은 모두 막혀 있습니다.' : `주의: 교적 원본 ${open}곳이 이 계정에 열려 있습니다. 규칙을 확인해 주세요.`) : open ? `주의: 교역자 계정에도 열리면 안 되는 곳 ${open}곳이 열려 있습니다. 규칙을 확인해 주세요.` : `교역자 계정이라 교적 ${gyoOpen}곳이 열려 있습니다 (정상). 나머지는 막혀 있습니다.`}</b></div>
        <table class="fin-list fin-sec"><thead><tr><th>읽어 본 곳</th><th>결과</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    });
  }

  function viewInstall(m) {
    m.innerHTML = `${title('휴대폰 홈 화면에 추가')}<div class="fin-panel fin-install">${O.ui.installCard()}</div>${footer()}`;
    O.ui.bindInstallCard(m, render);
  }

  window.GyojeokFinance = {
    start(opts) { O = opts; FS = null; st.years = {}; st.dir = null; st.donors = null; st.rec = null; st.srch = null; st.rep = null; st.fam = null; st.exp = null; st.cashS = null; st.jrnS = null; if (opts.view) { st.view = opts.view; ls.set('gj_fin_view', opts.view); } shell(); },
    refresh() { if (O && $('#finMain') && st.view === 'install') render(); },
    _t: { weekOf, fyOf, parseDay }      // 시험용
  };
})();
