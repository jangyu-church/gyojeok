/* 교적·재정 관리 — 교회 교적·재정 관리 웹앱 (예전 이름: 교적부)
 * 화면: 교인 · 심방 · 동선 · 설정
 * 데이터: 구글 시트 (Apps Script 웹 앱 경유). API_URL 이 비어 있으면 데모 모드.
 */
(() => {
  'use strict';

  const CFG = window.GYOJEOK_CONFIG || {};
  const FIRE = !!(CFG.FIREBASE && window.GyojeokFB);   // 파이어베이스(구글 로그인) 사용
  const DEMO = !CFG.API_URL && !FIRE;
  const KAKAO_KEY = (CFG.KAKAO_JS_KEY || '').trim();

  /* ====================== 유틸 ====================== */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
  };
  const uid = p => p + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const fmtDate = s => {
    if (!s) return '';
    const d = new Date(s + 'T00:00:00');
    if (isNaN(d)) return s;
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
  };
  const fmtDay = s => {
    const d = new Date(s + 'T00:00:00');
    if (isNaN(d)) return s || '';
    const y = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}년 `;
    return `${y}${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
  };
  const fmtShort = s => {
    const d = new Date(s + 'T00:00:00');
    if (isNaN(d)) return s;
    return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`;
  };
  const digits = s => String(s || '').replace(/\D/g, '');
  const fmtPhone = s => {
    let d = digits(s);
    if (d.length === 10 && d.startsWith('1')) d = '0' + d;      // 엑셀에서 앞 0이 빠진 휴대폰
    if (d.length === 9 && /^[1-9]/.test(d) && !d.startsWith('2')) d = '0' + d;
    if (d.length === 8 && d.startsWith('2')) d = '0' + d;
    if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
    if (d.length === 10) return d.startsWith('02') ? `02-${d.slice(2, 6)}-${d.slice(6)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
    if (d.length === 9 && d.startsWith('02')) return `02-${d.slice(2, 5)}-${d.slice(5)}`;
    return s || '';
  };
  const age = birth => {
    if (!birth || !/^\d{4}/.test(birth)) return '';
    const b = new Date(birth.length === 4 ? birth + '-01-01' : birth + 'T00:00:00');
    if (isNaN(b)) return '';
    const n = new Date();
    let a = n.getFullYear() - b.getFullYear();
    if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
    return a;
  };
  // 19650302 / 1965.3.2 / 65-03-02 → 1965-03-02
  const normDate = s => {
    const t = String(s || '').trim();
    if (!t) return '';
    let m = t.match(/^(\d{4})[.\-/ ]?(\d{1,2})[.\-/ ]?(\d{1,2})$/);
    if (!m && /^\d{8}$/.test(t)) m = [t, t.slice(0, 4), t.slice(4, 6), t.slice(6)];
    if (!m) { const k = t.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?/); if (k) m = k; }
    if (!m) { const k = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); if (k) m = [t, k[3].length === 4 ? k[3] : (Number(k[3]) > new Date().getFullYear() % 100 ? '19' : '20') + k[3], k[1], k[2]]; }
    if (!m) { const k = t.match(/^(\d{2})[.\-/ ]?(\d{2})[.\-/ ]?(\d{2})$/); if (k) m = [t, (Number(k[1]) > new Date().getFullYear() % 100 ? '19' : '20') + k[1], k[2], k[3]]; }
    return m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : t;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const kakaoSearch = q => `https://map.kakao.com/link/search/${encodeURIComponent(q)}`;
  const kakaoTo = (name, lat, lng) => `https://map.kakao.com/link/to/${encodeURIComponent(String(name).replace(/,/g, ' '))},${lat},${lng}`;
  const kakaoMap = (name, lat, lng) => `https://map.kakao.com/link/map/${encodeURIComponent(String(name).replace(/,/g, ' '))},${lat},${lng}`;

  // 초성 검색
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const chosung = s => Array.from(String(s)).map(ch => {
    const c = ch.charCodeAt(0) - 0xAC00;
    return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
  }).join('');
  const isChoQuery = q => q && Array.from(q).every(ch => CHO.includes(ch));

  /* ====================== 아이콘 ====================== */
  const ICONS = {
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    sms: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    back: '<polyline points="15 18 9 12 15 6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    right: '<polyline points="9 18 15 12 9 6"/>',
    left: '<polyline points="15 18 9 12 15 6"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    cross: '<line x1="12" y1="2" x2="12" y2="22"/><line x1="5" y1="8" x2="19" y2="8"/>',
    wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 9h-5a3 3 0 0 0 0 6h5a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1z"/><circle cx="16.5" cy="12" r=".6" fill="currentColor"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  /* ====================== 상태 ====================== */
  const DEFAULT_SETTINGS = {
    churchName: CFG.CHURCH_NAME || '우리교회',
    churchAddress: '', churchLat: '', churchLng: '',
    offices: '목사,전도사,장로,권사,안수집사,집사,서리집사,성도',
    baptisms: '세례,입교,유아세례,학습,미세례',
    districts: '1구역,2구역,3구역',
    groups: '1목장,2목장,3목장',
    relations: '세대주,배우자,자녀,부모,형제자매,손자녀,기타',
    statuses: '재적,새가족,장기결석,이탈,전출,별세',
    visitTypes: '가정심방,대심방,병원심방,상담,전화심방,새가족심방',
    mokjangSheet: '',
    attendSheet: '',
    calendarUrl: '', calendarPush: '1'
  };
  const INACTIVE = ['이탈', '전출', '별세'];

  const S = {
    token: store.get('gj_token'),
    settings: { ...DEFAULT_SETTINGS },
    households: [], members: [], visits: [], notes: [], notesOk: false,
    me: { id: 'owner', name: '관리자', role: 'admin' }, users: [], visitScope: 'mine',
    view: 'home',
    filter: { q: '', district: '', group: '', office: '', status: 'active' },
    cal: null,
    mapDate: today(),
    mapOrder: 'near'
  };
  const ROLES = { admin: '관리자', staff: '교역자', viewer: '보기 전용' };
  const isAdmin = () => S.me.role === 'admin';
  const canEdit = () => S.me.role === 'admin' || S.me.role === 'staff';
  const ownerOf = r => (r && r.owner) || 'owner';
  // 지금 보이는 심방: 내 것 (관리자는 '전체 교역자'를 고르면 모두)
  const myVisits = () => S.visits.filter(v => (isAdmin() && S.visitScope === 'all') || ownerOf(v) === S.me.id);
  const list = k => String(S.settings[k] || DEFAULT_SETTINGS[k] || '').split(',').map(s => s.trim()).filter(Boolean);
  const hh = id => S.households.find(h => h.id === id);
  const mem = id => S.members.find(m => m.id === id);
  const membersOf = hid => S.members.filter(m => m.householdId === hid).sort(byRelation);
  const relRank = r => { const i = list('relations').indexOf(r); return i < 0 ? 99 : i; };
  function byRelation(a, b) { return relRank(a.relation) - relRank(b.relation) || (a.birth || '').localeCompare(b.birth || ''); }
  const headOf = hid => membersOf(hid)[0];
  const fullAddr = h => h ? [h.address, h.addressDetail].filter(Boolean).join(' ') : '';

  /* ====================== 서버 통신 ====================== */
  const API = {
    async call(action, payload = {}) {
      if (DEMO) return Demo.call(action, payload);
      if (FIRE) {
        try {
          return await window.GyojeokFB.call(action, action === 'mokjangPull' || action === 'attendPull' ? { settings: S.settings } : payload);
        } catch (e) {
          if (e && e.auth) { logout(true); throw new Error('다시 로그인해 주세요.'); }
          throw e;
        }
      }
      let res;
      try {
        res = await fetch(CFG.API_URL, {
          method: 'POST',
          body: JSON.stringify(Object.assign({ action, token: S.token }, payload))
        });
      } catch (e) {
        throw new Error('서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.');
      }
      const j = await res.json().catch(() => ({ ok: false, error: '서버 응답을 읽을 수 없습니다. Apps Script 배포 설정을 확인해 주세요.' }));
      if (!j.ok) {
        if (j.error === 'AUTH') { logout(true); throw new Error('로그인 시간이 지났습니다. 다시 로그인해 주세요.'); }
        throw new Error(j.error || '알 수 없는 오류');
      }
      return j.data;
    }
  };

  async function run(fn, okMsg) {
    busy(true);
    try {
      const r = await fn();
      if (okMsg) toast(okMsg);
      return r;
    } catch (e) {
      toast(e.message || String(e));
      throw e;
    } finally {
      busy(false);
    }
  }

  function merge(out) {
    ['households', 'members', 'visits', 'notes'].forEach(t => {
      (out[t] || []).forEach(r => {
        const i = S[t].findIndex(x => x.id === r.id);
        if (i >= 0) S[t][i] = r; else S[t].push(r);
      });
    });
  }
  /* ---------- 기존 ID: 새 교인에게 자동으로 다음 번호 ----------
   * 디모데·재정 프로그램 번호를 이어 씁니다. 교인 외 헌금자 번호(9001~9999)와는 겹치지 않게 건너뜁니다.
   */
  const DONOR_FROM = 9001, DONOR_TO = 9999;
  function nextLegacyIds(n, extraUsed = []) {
    const used = new Set(S.members.map(m => String(m.legacyId || '')).filter(Boolean).concat(extraUsed.map(String)));
    let cur = Math.max(0, ...[...used].map(Number).filter(x => x && (x < DONOR_FROM || x > DONOR_TO)));
    const out = [];
    while (out.length < n) {
      cur++;
      if (cur >= DONOR_FROM && cur <= DONOR_TO) cur = DONOR_TO + 1;
      if (!used.has(String(cur))) out.push(String(cur));
    }
    return out;
  }
  function stampLegacyIds(ops) {
    const rows = ops.filter(o => o.op === 'upsert' && o.table === 'members').flatMap(o => o.rows || []);
    // 같은 ID를 두 분이 쓰지 않게
    const owner = new Map(S.members.filter(m => m.legacyId).map(m => [String(m.legacyId), m]));
    for (const r of rows) {
      const id = String(r.legacyId || '').replace(/\D/g, '');
      r.legacyId = id;
      if (!id) continue;
      const prev = mem(r.id);
      if (prev && String(prev.legacyId || '') === id) continue;        // 원래 번호 그대로면 확인하지 않음
      const o = owner.get(id);
      if (o && o.id !== r.id) throw new Error(`기존 ID ${id}번은 이미 ${o.name} 님이 쓰고 있습니다. 다른 번호를 넣거나 비워 두세요 (비우면 자동으로 붙습니다).`);
      if (+id >= DONOR_FROM && +id <= DONOR_TO) throw new Error(`기존 ID ${DONOR_FROM}~${DONOR_TO}번은 교인 외 헌금자 번호입니다. 다른 번호를 넣거나 비워 두세요.`);
      owner.set(id, r);
    }
    const fresh = rows.filter(r => !r.legacyId && !mem(r.id));          // 새로 등록하는 분만 (이미 있는 분은 [번호 붙이기] 단추로)
    const ids = nextLegacyIds(fresh.length, rows.map(r => r.legacyId).filter(Boolean));
    fresh.forEach((r, i) => { r.legacyId = ids[i]; });
  }

  async function batch(ops) {
    stampLegacyIds(ops);
    const out = await API.call('batch', { ops });
    if (out && out.cardWarn) setTimeout(() => toast(out.cardWarn.split('\n')[0]), 2800);
    if (out && out.dirWarn && !S.dirWarned) { S.dirWarned = true; setTimeout(() => toast(out.dirWarn), out.cardWarn ? 5600 : 2800); }   // 규칙 게시 전에는 한 번만
    ops.filter(o => o.op === 'remove').forEach(o => { S[o.table] = S[o.table].filter(r => !o.ids.includes(r.id)); });
    merge(out);
    attendMemo = null;                      // 교인이 바뀌면 출석 맞춤도 다시
    refreshAll();
    return out;
  }

  /* ====================== 데모 모드 ====================== */
  const Demo = {
    KEY: 'gj_demo_db_v1',
    db() {
      let d = store.get(this.KEY);
      if (!d) { d = demoData(); store.set(this.KEY, d); }
      return d;
    },
    reset() { store.del(this.KEY); },
    async call(action, p) {
      await sleep(120);
      const db = this.db();
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      switch (action) {
        case 'login': return { token: 'demo' };
        case 'logout': return true;
        case 'bootstrap': return { ...db, me: { id: 'owner', name: '관리자(데모)', role: 'admin' }, users: db.users || [{ id: 'owner', loginId: '', name: '관리자(데모)', role: 'admin', active: '1' }] };
        case 'geocode': return null;
        case 'saveUser': {
          db.users = db.users || [{ id: 'owner', loginId: '', name: '관리자(데모)', role: 'admin', active: '1' }];
          const u = { ...p.user, loginId: String(p.user.loginId || '').toLowerCase() };
          if (!u.name || !u.loginId) throw new Error('이름과 아이디를 적어 주세요.');
          if (db.users.some(x => x.loginId === u.loginId && x.id !== u.id)) throw new Error('이미 쓰는 아이디입니다.');
          if (!u.id && !u.password) throw new Error('처음 등록할 때는 비밀번호를 정해 주세요.');
          u.id = u.id || uid('U'); delete u.password;
          const i = db.users.findIndex(x => x.id === u.id);
          if (i >= 0) db.users[i] = { ...db.users[i], ...u }; else db.users.push(u);
          store.set(this.KEY, db); return u;
        }
        case 'changePassword': return true;
        case 'mokjangPull': {
          // 데모용 가상 목장 편성
          const ms = db.members;
          return { title: '목장 편성 (데모)', at: '데모', groups: [{ name: '1목장', leader: ms[0].name }, { name: '2목장', leader: ms[3].name }, { name: '3목장', leader: ms[10].name }, { name: '새가족목장', leader: '' }],
            members: ms.map((m, i) => ({ id: 'K' + i, name: m.name, group: i === 2 ? '1목장' : i === 12 ? '2목장' : m.group, phone: m.phone, status: '' }))
              .filter((x, i) => i !== 7)
              .concat([{ id: 'KX', name: '편성만있음', group: '새가족목장', phone: '', status: '' }, { id: 'KY', name: ms[7].name, group: ms[7].group, removed: '2026-11-01', reason: '이사 · 부산으로 이주' }]) };
        }
        case 'attendPull': {
          // 데모용 가상 출석: 앞쪽 몇 분만 주일마다 출석, 한 건은 교적에 없는 이름
          const ms = db.members, rows = [];
          for (let w = 0; w < 10; w++) {
            const d = new Date(); d.setDate(d.getDate() - d.getDay() - w * 7);
            const date = d.toISOString().slice(0, 10);
            ms.slice(0, 6).forEach((m, i) => { if ((w + i) % 3) rows.push({ date, name: m.name, mokjang: m.group || '', p4: digits(m.phone).slice(-4), kind: '주일 1부' }); });
          }
          rows.push({ date: rows[0] ? rows[0].date : '', name: '방문자', mokjang: '', p4: '', kind: '주일 1부' });
          return { at: '데모', tab: '출석', found: true, columnsOk: true, rows };
        }
        case 'saveSettings': db.settings = { ...db.settings, ...p.settings }; store.set(this.KEY, db); return db.settings;
        case 'batch': {
          if (!db.notes) db.notes = [];
          const out = { households: [], members: [], visits: [], notes: [] };
          (p.ops || []).forEach(op => {
            if (op.op === 'upsert') {
              op.rows.forEach(r => {
                const row = { ...r, updated: now };
                const i = db[op.table].findIndex(x => x.id === row.id);
                if (i >= 0) db[op.table][i] = { ...db[op.table][i], ...row }; else db[op.table].push(row);
                out[op.table].push(db[op.table].find(x => x.id === row.id));
              });
            } else if (op.op === 'remove') {
              db[op.table] = db[op.table].filter(x => !op.ids.includes(x.id));
            }
          });
          store.set(this.KEY, db);
          return out;
        }
        default: throw new Error('데모에서 지원하지 않는 요청: ' + action);
      }
    }
  };

  function demoData() {
    // 모든 이름·번호·주소는 화면 확인용 가상 데이터입니다.
    const base = [35.1928, 128.8050];
    const H = (id, name, address, dLat, dLng) => ({ id, name, zip: '', address, addressDetail: '', homePhone: '', lat: (base[0] + dLat).toFixed(6), lng: (base[1] + dLng).toFixed(6), memo: '' });
    const households = [
      H('H1', '김은혜 가정', '경남 김해시 장유로 100 (가상)', 0.004, -0.006),
      H('H2', '박소망 가정', '경남 김해시 능동로 50 (가상)', -0.006, 0.004),
      H('H3', '이믿음 가정', '경남 김해시 대청로 30 (가상)', 0.008, 0.010),
      H('H4', '최사랑 가정', '경남 김해시 율하2로 20 (가상)', -0.010, 0.018),
      H('H5', '정평강 가정', '경남 김해시 관동로 10 (가상)', 0.001, 0.022),
      H('H6', '한기쁨 가정', '경남 김해시 신문로 70 (가상)', 0.014, -0.012)
    ];
    let n = 0;
    const M = (hid, name, relation, gender, birth, office, baptism, district, group, status = '재적') =>
      ({ id: 'M' + (++n), householdId: hid, name, relation, gender, birth, phone: `010-0000-${String(1000 + n * 37).slice(-4)}`, office, baptism, district, group, regDate: '2015-03-01', status, memo: '' });
    const members = [
      M('H1', '김은혜', '세대주', '여', '1962-04-12', '권사', '세례', '1구역', '1목장'),
      M('H1', '오성실', '배우자', '남', '1959-09-03', '장로', '세례', '1구역', '1목장'),
      M('H1', '오다윗', '자녀', '남', '1991-01-22', '집사', '세례', '1구역', '3목장'),
      M('H2', '박소망', '세대주', '남', '1975-06-30', '안수집사', '세례', '2구역', '2목장'),
      M('H2', '윤온유', '배우자', '여', '1978-11-08', '집사', '세례', '2구역', '2목장'),
      M('H2', '박하람', '자녀', '여', '2008-02-14', '성도', '유아세례', '2구역', '2목장'),
      M('H2', '박하준', '자녀', '남', '2012-07-19', '성도', '유아세례', '2구역', '2목장'),
      M('H3', '이믿음', '세대주', '여', '1948-12-25', '권사', '세례', '1구역', '1목장'),
      M('H4', '최사랑', '세대주', '남', '1983-03-15', '서리집사', '학습', '3구역', '3목장', '새가족'),
      M('H4', '강자비', '배우자', '여', '1985-08-01', '성도', '미세례', '3구역', '3목장', '새가족'),
      M('H5', '정평강', '세대주', '남', '1968-05-05', '장로', '세례', '3구역', '3목장'),
      M('H5', '서인내', '배우자', '여', '1970-10-10', '권사', '세례', '3구역', '3목장'),
      M('H6', '한기쁨', '세대주', '여', '1955-01-30', '권사', '세례', '2구역', '1목장')
    ];
    const t = new Date();
    const d = k => { const x = new Date(t); x.setDate(x.getDate() + k); return ymd(x); };
    const visits = [
      { id: 'V1', date: d(0), time: '10:30', type: '가정심방', householdId: 'H3', memberIds: 'M8', title: '이믿음', place: '가정', pastor: '담임목사', status: '예정', note: '', prayer: '' },
      { id: 'V2', date: d(0), time: '14:00', type: '병원심방', householdId: 'H6', memberIds: 'M13', title: '한기쁨', place: '병원', pastor: '담임목사', status: '예정', note: '', prayer: '' },
      { id: 'V3', date: d(0), time: '16:00', type: '새가족심방', householdId: 'H4', memberIds: 'M9,M10', title: '최사랑 가정', place: '가정', pastor: '담임목사', status: '예정', note: '', prayer: '' },
      { id: 'V4', date: d(2), time: '11:00', type: '대심방', householdId: 'H2', memberIds: 'M4,M5,M6,M7', title: '박소망 가정', place: '가정', pastor: '담임목사', status: '예정', note: '', prayer: '' },
      { id: 'V5', date: d(-5), time: '15:00', type: '가정심방', householdId: 'H1', memberIds: 'M1,M2,M3', title: '김은혜 가정', place: '가정', pastor: '담임목사', status: '완료', note: '시편 23편으로 예배. 장로님 무릎 수술 후 회복 중이심.', prayer: '오성실 장로 무릎 회복\n오다윗 집사 직장 문제' },
      { id: 'V6', date: d(-12), time: '19:30', type: '상담', householdId: 'H5', memberIds: 'M11', title: '정평강', place: '교회 목양실', pastor: '담임목사', status: '완료', note: '사업장 이전 문제로 상담.', prayer: '사업장 이전이 순조롭도록' }
    ];
    return {
      settings: { ...DEFAULT_SETTINGS, churchName: CFG.CHURCH_NAME || '우리교회', churchAddress: '경남 김해시 장유 (데모 출발점)', churchLat: String(base[0]), churchLng: String(base[1]) },
      households, members, visits,
      notes: [
        { id: 'N1', date: d(0), kind: 'todo', text: '목요일까지 노회 서류 제출', done: '', pinned: '1' },
        { id: 'N2', date: d(0), kind: 'memo', text: '주일 설교 예화 — 요한복음 15장 포도나무, 지난주 과수원 방문 이야기', done: '', pinned: '' },
        { id: 'N3', date: d(-1), kind: 'pray', text: '오성실 장로님 무릎 수술 회복', done: '', pinned: '' }
      ]
    };
  }

  /* ====================== 토스트 · 로딩 ====================== */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function busy(on) { $('#busy').hidden = !on; }

  /* ====================== 시트(전체 화면 패널) ====================== */
  const stack = [];
  function openSheet({ title, body, actions = '', refresh, onMount }) {
    const el = document.createElement('section');
    el.className = 'sheet';
    el.innerHTML = `
      <div class="sheet-head"><div class="sheet-head-in">
        <button class="iconbtn" data-close aria-label="뒤로">${icon('back')}</button>
        <h3>${esc(title)}</h3>${actions}
      </div></div>
      <div class="sheet-body"></div>`;
    $('.sheet-body', el).innerHTML = body;
    $('#sheets').appendChild(el);
    const entry = { el, refresh, onMount };
    stack.push(entry);
    history.pushState({ sheet: stack.length }, '');
    $('[data-close]', el).addEventListener('click', () => closeSheet());
    if (onMount) onMount(el);
    return entry;
  }
  function closeSheet() { if (stack.length) history.back(); }
  function popSheet() {
    const e = stack.pop();
    if (e) e.el.remove();
  }
  window.addEventListener('popstate', () => { if (stack.length) popSheet(); });
  function closeAllSheets() {
    const n = stack.length;
    if (n) history.go(-n);
  }
  // 저장 후 시트를 닫고 다음 일을 하기 위한 대기
  function closeSheetThen(fn) {
    if (!stack.length) { fn && fn(); return; }
    const target = stack.length - 1;
    const h = () => { if (stack.length <= target) { window.removeEventListener('popstate', h); setTimeout(() => fn && fn(), 0); } };
    window.addEventListener('popstate', h);
    history.back();
  }

  function refreshAll() {
    renderView();
    stack.forEach(e => { if (e.refresh) e.refresh(e); });
  }

  /* ====================== 앱 껍데기 ====================== */
  function renderShell() {
    document.title = `${S.settings.churchName} 교적·재정`;
    $('#root').innerHTML = `
      <div class="app">
        <header class="topbar"><div class="topbar-in">
          <h1>${esc(S.settings.churchName)}<small>교적·재정</small></h1>
          ${S.me && S.me.finRole ? `<button class="fin-chip" data-fin title="재정 관리 열기">${icon('wallet')}<span>재정</span></button>` : ''}
          ${DEMO ? '<span class="demo-badge">데모</span>' : `<span class="me-chip">${esc(S.me.name)}</span>`}
        </div></header>
        <main id="view"></main>
        <nav class="nav"><div class="nav-in">
          ${[['home', 'home', '오늘'], ['members', 'users', '교인'], ['visits', 'cal', '심방'], ['map', 'map', '동선'], ['settings', 'sliders', '설정']]
            .map(([v, ic, label]) => `<button data-view="${v}" class="${S.view === v ? 'on' : ''}">${icon(ic)}<span>${label}</span></button>`).join('')}
        </div></nav>
      </div>`;
    $$('.nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
    $('[data-fin]')?.addEventListener('click', () => openFinance());
    renderView();
  }
  function go(view) {
    S.view = view;
    S.showAll = false;
    store.set('gj_view', view);
    $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
    renderView();
    window.scrollTo(0, 0);
  }
  function renderView() {
    const v = $('#view');
    if (!v) return;
    const fn = ({ home: viewHome, members: viewMembers, visits: viewVisits, map: viewMap, settings: viewSettings })[S.view] || viewHome;
    fn(v);
  }

  /* ====================== 0. 오늘 (첫 화면) ====================== */
  const NOTE_KINDS = [['memo', '메모'], ['todo', '할 일'], ['pray', '기도']];
  const noteKindLabel = k => (NOTE_KINDS.find(x => x[0] === k) || NOTE_KINDS[0])[1];
  const notesSupported = () => DEMO || S.notesOk;

  // 앞으로 n일 안의 생일 (올해 기준 월·일)
  function upcomingBirthdays(days = 7) {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const out = [];
    S.members.forEach(m => {
      if (INACTIVE.includes(m.status) || !/^\d{4}-\d{2}-\d{2}$/.test(m.birth || '')) return;
      if (age(m.birth) < 2) return;   // 0~1세로 계산되면 생일이 잘못 들어간 경우가 대부분이라 뺌
      const [, mm, dd] = m.birth.split('-').map(Number);
      let d = new Date(t0.getFullYear(), mm - 1, dd);
      if (d < t0) d = new Date(t0.getFullYear() + 1, mm - 1, dd);
      const diff = Math.round((d - t0) / 86400000);
      if (diff < days) out.push({ m, d, diff, lunar: /음력/.test(m.memo || '') });
    });
    return out.sort((a, b) => a.diff - b.diff || a.m.name.localeCompare(b.m.name, 'ko'));
  }

  function noteItem(n) {
    const todo = n.kind === 'todo';
    return `<div class="note-item k-${esc(n.kind || 'memo')} ${n.done === '1' ? 'done' : ''}" data-note="${esc(n.id)}">
      ${todo ? `<button class="chk" data-check="${esc(n.id)}" aria-label="완료 표시">${n.done === '1' ? icon('check') : ''}</button>` : `<span class="kind-dot">${esc(noteKindLabel(n.kind).slice(0, 1))}</span>`}
      <div class="nbody">
        <div class="nt">${n.pinned === '1' ? '<span class="pin-mark">고정</span> ' : ''}${esc(n.text)}</div>
        <button class="note-edit" data-editnote="${esc(n.id)}">${icon('edit')} 수정</button>
      </div>
      <span class="nd">${esc(fmtShort(n.date))}</span>
    </div>`;
  }
  function sortedNotes(list) {
    return list.slice().sort((a, b) =>
      (b.pinned === '1') - (a.pinned === '1') ||
      (a.done === '1') - (b.done === '1') ||
      String(b.updated || b.date).localeCompare(String(a.updated || a.date)));
  }
  function bindNotes(root) {
    $$('[data-check]', root).forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      const n = S.notes.find(x => x.id === b.dataset.check);
      if (!n) return;
      await run(() => batch([{ op: 'upsert', table: 'notes', rows: [{ ...n, done: n.done === '1' ? '' : '1' }] }]));
    }));
    $$('[data-editnote]', root).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); openNote(b.dataset.editnote); }));
    $$('[data-note]', root).forEach(el => el.addEventListener('click', () => {
      const open = !el.classList.contains('open');
      $$('.note-item.open', root).forEach(x => x.classList.remove('open'));   // 한 번에 하나만 펼침
      el.classList.toggle('open', open);
    }));
  }

  function todayItems() {
    const t = today();
    const vs = myVisits().filter(x => x.date === t && x.status !== '취소').map(x => ({ k: 'v', at: x.time || '99:99', x }));
    const cs = chOn() ? churchOn(t).map(e => ({ k: 'c', at: e.allDay ? '00:00' : e.start.slice(11, 16), e })) : [];
    return vs.concat(cs).sort((a, b) => a.at.localeCompare(b.at) || (a.k === 'c' ? -1 : 1));
  }
  function todayListHtml() {
    const items = todayItems();
    if (items.length) return items.map(it => it.k === 'v' ? visitCard(it.x) : churchCard(it.e)).join('');
    const t = today();
    const week = myVisits().filter(x => x.date > t && x.status === '예정' && (new Date(x.date + 'T00:00:00') - new Date(t + 'T00:00:00')) / 86400000 <= 7).length;
    return `<div class="card empty slim"><b>오늘은 일정이 없습니다</b>${week ? `이번 주 예정 심방 ${week}건` : ''}</div>`;
  }
  const churchCard = e => `<div class="card vcard ch-card"><div class="vtop">
      <div class="vtime">${esc(e.allDay ? '종일' : e.start.slice(11, 16))}</div>
      <div class="vmain"><div class="vtitle">${esc(e.title || '(제목 없음)')}</div>${e.location ? `<div class="vsub">${esc(e.location)}</div>` : ''}</div>
      <span class="badge ch-badge">교회</span></div></div>`;
  function viewHome(v) {
    const t = today();
    const now = new Date();
    const todays = myVisits().filter(x => x.date === t && x.status !== '취소').sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const next = myVisits().filter(x => x.date > t && x.status === '예정').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const week = next.filter(x => (new Date(x.date + 'T00:00:00') - new Date(t + 'T00:00:00')) / 86400000 <= 7);
    const bdays = upcomingBirthdays(7);
    const notes = sortedNotes(S.notes);
    const openTodos = S.notes.filter(n => n.kind === 'todo' && n.done !== '1').length;
    const kind = S.noteKind || 'memo';
    v.innerHTML = `
      <div class="card today-hero">
        <div class="th-date">${now.getMonth() + 1}월 ${now.getDate()}일</div>
        <div class="th-dow">${DOW[now.getDay()]}요일</div>
        <div class="th-stats">
          <button data-go="today"><b data-todayn>${todayItems().length}</b><span>오늘 일정</span></button>
          <button data-go="todo"><b>${openTodos}</b><span>할 일</span></button>
          <button data-go="bday"><b>${bdays.length}</b><span>이번 주 생일</span></button>
        </div>
      </div>
      <div class="search home-search">${icon('search')}<input id="hq" type="search" placeholder="이름·전화로 교인 찾기" value="${esc(S.homeQ || '')}" autocomplete="off"></div>
      <ul class="mlist" id="hres"></ul>
      <div id="homeBody">

      <h2 class="sec" id="sec-today">${icon('cal')} 오늘 일정<span class="grow"></span>
        <button class="btn primary sm" data-newvisit>${icon('plus')} 심방 잡기</button></h2>
      <div class="vlist" id="todayList">${todayListHtml()}</div>

      <h2 class="sec" id="sec-todo">${icon('edit')} 메모장<span class="grow"></span>
        ${S.notes.length > 3 ? `<button class="btn soft sm" data-allnotes>${icon('search')} 메모 찾기</button>` : ''}</h2>
      <div class="card memo-box">
        ${notesSupported() ? `
        <div class="seg memo-kind">${NOTE_KINDS.map(([k, l]) => `<label><input type="radio" name="nk" value="${k}" ${kind === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <div class="memo-input">
          <textarea id="memoText" rows="1" placeholder="${kind === 'todo' ? '할 일 적기' : kind === 'pray' ? '기도제목 적기' : '메모 적기'}"></textarea>
          <button class="btn primary" data-addnote>${icon('plus')} 적기</button>
        </div>
        <div class="note-list">${notes.slice(0, S.notesMore ? notes.length : 3).map(noteItem).join('') || '<div class="muted" style="padding:6px 2px">아직 메모가 없습니다.</div>'}</div>
        ${notes.length > 3 ? `<button class="more-btn ${S.notesMore ? 'up' : ''}" data-notesmore>${S.notesMore ? '접기' : `더보기 <b>${notes.length - 3}개</b>`} ${icon('right')}</button>` : ''}`
        : `<div class="notice" style="margin:0">메모장을 쓰려면 구글 Apps Script 코드를 새 버전으로 바꿔 주세요. (README ‘서버 코드 바꾸기’ 참고)</div>`}
      </div>

      <button class="sec-toggle" id="sec-bday" data-bdtoggle aria-expanded="${S.bdayOpen ? 'true' : 'false'}">
        ${icon('users')}<span class="st-t">이번 주 생일</span><span class="count">${bdays.length}명</span>
        ${bdays.some(b => b.diff === 0) ? '<span class="badge red">오늘 있음</span>' : ''}
        <span class="grow"></span><span class="st-more">${S.bdayOpen ? '접기' : '펼치기'}</span>${icon('right')}
      </button>
      <div class="card bday-list" ${S.bdayOpen ? '' : 'hidden'}>
        ${bdays.length ? bdays.map(b => `<button class="bday" data-mid="${esc(b.m.id)}">
          <span class="bd-day ${b.diff === 0 ? 'today' : ''}">${b.diff === 0 ? '오늘' : `${b.d.getMonth() + 1}/${b.d.getDate()}`}<small>${b.diff === 0 ? '' : DOW[b.d.getDay()]}</small></span>
          <span class="bd-name">${esc(b.m.name)} <span class="muted">${esc(b.m.office || '')}</span></span>
          ${b.lunar ? '<span class="badge orange">음력</span>' : `<span class="muted bd-age">${age(b.m.birth) + (b.diff === 0 ? 0 : 1)}세</span>`}
        </button>`).join('') : '<div class="muted" style="padding:14px 16px">이번 주에는 생일이 없습니다.</div>'}
      </div>

      ${week.length ? `<h2 class="sec">${icon('clock')} 다가오는 심방 <span class="count">7일 안 ${week.length}건</span></h2>
      <div class="card up-list">${week.map(x => `<button class="up" data-open="${esc(x.id)}">
        <span class="up-d">${esc(fmtShort(x.date))}</span><span class="up-t">${esc(x.time || '')}</span>
        <span class="up-n">${esc(x.title)}</span><span class="muted up-k">${esc(x.type)}</span></button>`).join('')}</div>` : ''}
      <div style="height:8px"></div>
      </div>`;

    const hq = $('#hq', v), hres = $('#hres', v), body = $('#homeBody', v);
    const drawSearch = () => {
      const q = (S.homeQ || '').trim();
      body.hidden = !!q;
      if (!q) { hres.innerHTML = ''; return; }
      const found = S.members.filter(m => !INACTIVE.includes(m.status) && matchesQuery(m, q)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
      hres.innerHTML = found.length
        ? `<li class="muted" style="padding:0 4px;font-weight:600">${found.length}명 찾음</li>` + found.slice(0, 50).map(m => memberCard(m, { visit: true })).join('') + (found.length > 50 ? `<li class="muted" style="padding:4px">… 더 있습니다. 검색어를 조금 더 적어 주세요.</li>` : '')
        : `<li class="card empty slim"><b>찾는 분이 없습니다</b>이름 한 글자, 초성(ㄱㅇㅎ), 전화 끝 4자리로도 찾을 수 있습니다.</li>`;
      $$('.mcard', hres).forEach(li => li.addEventListener('click', e => { if (!e.target.closest('.callbtn, .visitbtn')) openMember(li.dataset.id); }));
      $$('[data-visit]', hres).forEach(bt => bt.addEventListener('click', e => { e.stopPropagation(); openVisitForm(null, { memberId: bt.dataset.visit, date: today() }); }));
    };
    hq.addEventListener('input', () => { S.homeQ = hq.value; drawSearch(); });
    drawSearch();

    $('[data-bdtoggle]', v).addEventListener('click', () => {
      S.bdayOpen = !S.bdayOpen;
      const y = window.scrollY; renderView(); window.scrollTo(0, y);
    });
    $$('[data-go]', v).forEach(b => b.addEventListener('click', () => {
      if (b.dataset.go === 'bday' && !S.bdayOpen) { S.bdayOpen = true; renderView(); v = $('#view'); }
      const el = $('#sec-' + b.dataset.go, v);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
    }));
    $('[data-newvisit]', v).addEventListener('click', () => openVisitForm(null, { date: t }));
    bindVisitCards(v);
    $$('[data-mid]', v).forEach(b => b.addEventListener('click', () => openMember(b.dataset.mid)));
    $('[data-allnotes]', v)?.addEventListener('click', openAllNotes);
    $('[data-notesmore]', v)?.addEventListener('click', () => { S.notesMore = !S.notesMore; const y = window.scrollY; renderView(); window.scrollTo(0, y); });
    $$('[name=nk]', v).forEach(r => r.addEventListener('change', () => {
      S.noteKind = r.value;
      const ta = $('#memoText', v);
      ta.placeholder = r.value === 'todo' ? '할 일 적기' : r.value === 'pray' ? '기도제목 적기' : '메모 적기';
      ta.focus();
    }));
    const add = $('[data-addnote]', v);
    if (add) {
      const ta = $('#memoText', v);
      const save = async () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); return; }
        const row = { id: uid('N'), date: today(), kind: S.noteKind || 'memo', text, done: '', pinned: '', owner: S.me.id };
        await run(() => batch([{ op: 'upsert', table: 'notes', rows: [row] }]), '적었습니다');
      };
      add.addEventListener('click', save);
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(); });
      const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 320) + 'px'; };
      ta.addEventListener('input', grow);
      bindNotes(v);
    }
    setTimeout(chRefresh, 0);
  }

  function openNote(id) {
    const n = S.notes.find(x => x.id === id);
    if (!n) return;
    openSheet({
      title: noteKindLabel(n.kind),
      body: `<form class="form" id="noteForm">
        <div class="card fieldset">
          <div class="seg">${NOTE_KINDS.map(([k, l]) => `<label><input type="radio" name="kind" value="${k}" ${n.kind === k || (!n.kind && k === 'memo') ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
          <div class="field"><label>내용</label><textarea name="text" style="min-height:200px">${esc(n.text)}</textarea></div>
          <div class="grid2">
            <label class="check-line"><input type="checkbox" name="pinned" ${n.pinned === '1' ? 'checked' : ''}> 위에 고정</label>
            <label class="check-line"><input type="checkbox" name="done" ${n.done === '1' ? 'checked' : ''}> 완료</label>
          </div>
          <div class="tip">${esc(fmtDate(n.date))} 작성${n.updated ? ` · ${esc(n.updated)} 수정` : ''}</div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn danger" data-del>${icon('trash')} 삭제</button>
          <button type="submit" class="btn primary">${icon('check')} 저장하기</button>
        </div>
      </form>`,
      onMount: el => {
        const f = $('#noteForm', el);
        f.addEventListener('submit', async e => {
          e.preventDefault();
          const text = f.text.value.trim();
          if (!text) { toast('내용을 적어 주세요.'); return; }
          await run(() => batch([{ op: 'upsert', table: 'notes', rows: [{ ...n, text, kind: f.kind.value, pinned: f.pinned.checked ? '1' : '', done: f.done.checked ? '1' : '' }] }]), '저장했습니다');
          closeSheet();
        });
        $('[data-del]', el).addEventListener('click', async () => {
          if (!confirm('이 메모를 지울까요?')) return;
          await run(() => batch([{ op: 'remove', table: 'notes', ids: [n.id] }]), '지웠습니다');
          closeSheet();
        });
      }
    });
  }

  function openAllNotes() {
    let q = '', k = '';
    openSheet({
      title: '메모장 전체',
      body: `<div class="search">${icon('search')}<input type="search" placeholder="메모 검색" data-q></div>
        <div class="seg" style="margin-bottom:12px"><label><input type="radio" name="fk" value="" checked><span>전체</span></label>${NOTE_KINDS.map(([kk, l]) => `<label><input type="radio" name="fk" value="${kk}"><span>${l}</span></label>`).join('')}</div>
        <div class="card memo-box"><div class="note-list" data-list></div></div>`,
      refresh: e => draw(e.el),
      onMount: el => {
        $('[data-q]', el).addEventListener('input', ev => { q = ev.target.value.trim(); draw(el); });
        $$('[name=fk]', el).forEach(r => r.addEventListener('change', () => { k = r.value; draw(el); }));
        draw(el);
      }
    });
    function draw(el) {
      const list = sortedNotes(S.notes).filter(n => (!k || n.kind === k) && (!q || n.text.includes(q)));
      const box = $('[data-list]', el);
      box.innerHTML = list.map(noteItem).join('') || '<div class="muted" style="padding:8px">해당하는 메모가 없습니다.</div>';
      bindNotes(box);
    }
  }

  /* ====================== 1. 교인 명단 ====================== */
  function viewMembers(v) {
    const f = S.filter;
    const opt = (arr, cur, all) => `<option value="">${all}</option>` + arr.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
    v.innerHTML = `
      <div class="search">${icon('search')}<input id="q" type="search" placeholder="이름·전화·초성 검색" value="${esc(f.q)}" autocomplete="off"></div>
      <div class="filters">
        <select data-f="district" class="${f.district ? 'set' : ''}">${opt(list('districts'), f.district, '구역 전체')}</select>
        <select data-f="group" class="${f.group ? 'set' : ''}">${opt(list('groups'), f.group, '목장 전체')}</select>
        <select data-f="office" class="${f.office ? 'set' : ''}">${opt(list('offices'), f.office, '직분 전체')}</select>
        <select data-f="status" class="${f.status !== 'active' ? 'set' : ''}">
          <option value="active" ${f.status === 'active' ? 'selected' : ''}>현재 교인</option>
          <option value="all" ${f.status === 'all' ? 'selected' : ''}>전체(전출·별세 포함)</option>
          ${list('statuses').map(s => `<option value="${esc(s)}" ${f.status === s ? 'selected' : ''}>${esc(statusLabel(s))}</option>`).join('')}
        </select>
      </div>
      <div class="list-head">
        <div class="summary" id="summary"></div>
        ${canEdit() ? `<button class="btn primary sm" id="addFamily">${icon('plus')} 가족 등록</button>` : ''}
      </div>
      <ul class="mlist" id="mlist"></ul>`;
    const q = $('#q', v);
    q.addEventListener('input', () => { f.q = q.value; renderMemberList(); });
    $$('select[data-f]', v).forEach(s => s.addEventListener('change', () => {
      f[s.dataset.f] = s.value;
      s.classList.toggle('set', s.dataset.f === 'status' ? s.value !== 'active' : !!s.value);
      renderMemberList();
    }));
    $('#addFamily', v)?.addEventListener('click', () => openFamilyForm());
    renderMemberList();
  }

  function matchesQuery(m, q) {
    if (!q) return true;
    const qd = digits(q);
    const qs = q.replace(/\s/g, '');
    if (isChoQuery(qs)) return chosung(m.name).includes(qs);
    if (m.name.replace(/\s/g, '').includes(qs)) return true;
    if (qd && qd === qs && String(m.legacyId || '') === qd) return true;     // 기존 ID(디모데·재정 번호)
    if (qd.length >= 3 && digits(m.phone).includes(qd)) return true;
    const h = hh(m.householdId);
    if (!h) return false;
    if (qd.length >= 3 && digits(h.homePhone).includes(qd)) return true;
    // 주소는 '장유로·월산마을·301동'처럼 주소다운 검색어일 때만 (‘김’ 검색에 ‘김해시’가 걸리지 않게)
    const addrLike = qs.length >= 3 || /\d|로$|길$|동$|리$|아파트|마을/.test(qs);
    return addrLike && fullAddr(h).replace(/\s/g, '').includes(qs);
  }
  function filteredMembers() {
    const f = S.filter;
    const q = f.q.trim();
    return S.members.filter(m => {
      if (f.status === 'active' && INACTIVE.includes(m.status)) return false;
      if (f.status !== 'active' && f.status !== 'all' && m.status !== f.status) return false;
      if (f.district && m.district !== f.district) return false;
      if (f.group && m.group !== f.group) return false;
      if (f.office && officeLabel(m) !== f.office) return false;
      return matchesQuery(m, q);
    }).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }

  function memberCard(m, opts = {}) {
    const h = hh(m.householdId);
    const head = h ? headOf(h.id) : null;
    const sub = [m.district, m.group, head && head.id !== m.id ? `${m.relation || '가족'} · ${head.name}` : (m.relation || '')].filter(Boolean).join(' · ');
    const statusBadge = m.status && m.status !== '재적' ? `<span class="badge ${m.status === '새가족' ? 'green' : 'gray'}">${esc(m.status)}</span>` : '';
    return `<li class="card mcard" data-id="${esc(m.id)}">
      ${avatarHtml(m)}
      <div class="info">
        <div class="name">${esc(m.name)} <span class="badge">${esc(officeLabel(m))}</span> ${statusBadge}</div>
        <div class="sub">${esc(sub) || '&nbsp;'}</div>
      </div>
      ${opts.visit ? `<button class="visitbtn" data-visit="${esc(m.id)}" aria-label="${esc(m.name)} 심방 잡기">${icon('cal')}<span>심방</span></button>` : ''}
      <a class="callbtn ${m.phone ? '' : 'off'}" href="tel:${esc(digits(m.phone))}" aria-label="${esc(m.name)}에게 전화">${icon('phone')}</a>
    </li>`;
  }

  function renderMemberList() {
    const ul = $('#mlist');
    if (!ul) return;
    const rows = filteredMembers();
    const hhCount = new Set(rows.map(m => m.householdId)).size;
    $('#summary').textContent = `${rows.length}명 · ${hhCount}세대`;
    const f = S.filter;
    const searching = f.q.trim() || f.district || f.group || f.office || f.status !== 'active' || S.showAll;
    $('#summary').style.visibility = S.members.length && !searching ? 'hidden' : '';
    if (S.members.length && !searching) {
      const act = S.members.filter(m => !INACTIVE.includes(m.status));
      const cnt = s => act.filter(m => m.status === s).length;
      const recent = act.filter(m => m.regDate).sort((a, b) => b.regDate.localeCompare(a.regDate)).slice(0, 5);
      ul.innerHTML = `<li class="card members-hint">
          <div class="mh-stats">
            <button data-stat="all"><b>${act.length}</b><span>현재 교인</span></button>
            <button data-stat="all"><b>${new Set(act.map(m => m.householdId)).size}</b><span>세대</span></button>
            <button data-stat="새가족" class="new"><b>${cnt('새가족')}</b><span>새가족</span></button>
            <button data-stat="장기결석" class="absent"><b>${cnt('장기결석')}</b><span>장기결석</span></button>
          </div>
          <div class="btn-row"><button class="btn soft" data-showall>${icon('users')} 전체 명단</button>${isAdmin() ? `<button class="btn" data-clean>${icon('sliders')} 교적 정리</button>` : ''}</div>
        </li>
        ${recent.length ? `<li><h2 class="sec" style="margin-top:18px">최근 등록</h2></li>${recent.map(memberCard).join('')}` : ''}`;
      $('[data-showall]', ul).addEventListener('click', () => { S.showAll = true; renderMemberList(); });
      // 숫자 칸을 누르면 그 명단
      $$('[data-stat]', ul).forEach(bt => bt.addEventListener('click', () => {
        if (bt.dataset.stat === 'all') { S.showAll = true; renderMemberList(); return; }
        S.filter.status = bt.dataset.stat;
        const sel = $('select[data-f=status]'); if (sel) { sel.value = bt.dataset.stat; sel.classList.add('set'); }
        renderMemberList();
      }));
      $('[data-clean]', ul)?.addEventListener('click', openCleanup);
      $$('.mcard', ul).forEach(li => li.addEventListener('click', e => { if (!e.target.closest('.callbtn')) openMember(li.dataset.id); }));
      return;
    }
    if (!S.members.length) {
      ul.innerHTML = `<li class="empty"><b>아직 등록된 교인이 없습니다</b>오른쪽 위 ‘가족 등록’으로 첫 가정을 입력해 보세요.</li>`;
      return;
    }
    ul.innerHTML = rows.length ? rows.map(memberCard).join('') : `<li class="empty"><b>찾는 분이 없습니다</b>검색어나 필터를 바꿔 보세요.</li>`;
    $$('.mcard', ul).forEach(li => li.addEventListener('click', e => {
      if (e.target.closest('.callbtn')) return;
      openMember(li.dataset.id);
    }));
  }

  /* ====================== 교인 사진 ====================== */
  // 사진을 긴 변 300px, 50KB 안팎 JPEG 로 줄여서 교인 정보 안(photo)에 저장
  const loadImg = (src, cors) => new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 열 수 없습니다.')); i.src = src; });
  async function shrinkPhoto(file) {
    const url = URL.createObjectURL(file);
    try { return canvasShrink(await loadImg(url)); } finally { URL.revokeObjectURL(url); }
  }
  // 디모데 사진: 주소에서 바로 → 안 되면 예전 구글 시트 서버를 거쳐서
  const DIMODE_BASE = CFG.DIMODE_URL || 'https://jujungangch.dimode.co.kr/WebChurch/';
  async function photoFromSrc(src) {
    if (/^data:image\//.test(src)) return canvasShrink(await loadImg(src));
    const url = new URL(src, DIMODE_BASE).href;
    try { return canvasShrink(await loadImg(url, true)); } catch (e) { /* 브라우저가 직접 못 받음 → 서버 경유 */ }
    let data;
    if (FIRE) {
      if (!window.GyojeokFB.hasLegacyToken() && !S.legacyPw) {
        S.legacyPw = prompt('디모데 사진을 받으려면 예전 교적부(구글 시트) 비밀번호가 한 번 필요합니다.') || '';
        if (!S.legacyPw) throw new Error('비밀번호를 넣지 않아 사진을 받지 못했습니다.');
      }
      data = await window.GyojeokFB.legacy('fetchImage', { url }, S.legacyPw);
    } else {
      data = await API.call('fetchImage', { url });
    }
    return canvasShrink(await loadImg(data));
  }
  function canvasShrink(img) {
    {
      const sc = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      let q = 0.86, out = c.toDataURL('image/jpeg', q);
      while (out.length * 0.75 > 52000 && q > 0.35) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
      return out;
    }
  }
  const avatarHtml = (m, cls = '') => m.photo
    ? `<div class="avatar photo ${cls}"><img src="${esc(m.photo)}" alt="${esc(m.name)}"></div>`
    : `<div class="avatar ${cls} ${m.gender === '여' ? 'f' : ''}">${esc((m.name || '?').slice(0, 1))}</div>`;
  function pickPhoto(m) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', async () => {
      const f = inp.files[0];
      if (!f) return;
      let photo;
      try { photo = await shrinkPhoto(f); } catch (e) { toast(e.message); return; }
      await run(() => batch([{ op: 'upsert', table: 'members', rows: [{ ...mem(m.id), photo }] }]), `사진을 저장했습니다 (${Math.round(photo.length * 0.75 / 1024)}KB)`);
    });
    inp.click();
  }

  /* ====================== 교인 상세 ====================== */
  function openMember(id) {
    const m = mem(id);
    if (!m) return;
    openSheet({
      title: m.name,
      actions: canEdit() ? `<button class="iconbtn" data-edit>${icon('edit')}<span>수정</span></button>` : '',
      body: '',
      onMount: el => { fillMember(el, id); $('[data-edit]', el)?.addEventListener('click', () => openMemberForm(id)); },
      refresh: e => { if (mem(id)) fillMember(e.el, id); }
    });
  }

  function visitsOf(m) {
    return S.visits.filter(v => isAdmin() || ownerOf(v) === S.me.id)
      .filter(v => String(v.memberIds || '').split(',').includes(m.id) || (!v.memberIds && v.householdId === m.householdId))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }

  function fillMember(el, id) {
    const m = mem(id);
    const h = hh(m.householdId);
    const addr = fullAddr(h);
    const fam = h ? membersOf(h.id) : [m];
    const vs = visitsOf(m);
    const a = age(m.birth);
    $('h3', el).textContent = m.name;
    const mapHref = h && h.lat ? kakaoMap(m.name + ' 댁', h.lat, h.lng) : (addr ? kakaoSearch(h.address) : '');
    $('.sheet-body', el).innerHTML = `
      <div class="card hero">
        <div class="hero-photo">${avatarHtml(m, 'lg')}
          ${canEdit() ? (m.photo ? `<button class="photo-btn" data-photo>${icon('edit')} 사진 바꾸기</button>` : `<button class="photo-btn add" data-photo>${icon('plus')} 사진 추가하기</button>`) : ''}
        </div>
        <div>
          <div class="nm">${esc(m.name)}</div>
          <div class="tags">
            <span class="badge">${esc(officeLabel(m))}</span>
            ${m.baptism ? `<span class="badge ${m.baptism === '미세례' ? 'gray' : 'green'}">${esc(m.baptism)}</span>` : ''}
            ${m.status && m.status !== '재적' ? `<span class="badge ${m.status === '새가족' ? 'green' : 'orange'}">${esc(m.status)}</span>` : ''}
          </div>
          ${m.status === '새가족' && canEdit() ? `<button class="btn soft sm" style="margin-top:10px" data-graduate>${icon('check')} 새가족 마치기</button>` : ''}
        </div>
      </div>

      <div class="quick">
        <a class="q-call ${m.phone ? '' : 'off'}" href="tel:${esc(digits(m.phone))}">${icon('phone')}전화</a>
        <a class="q-sms ${m.phone ? '' : 'off'}" href="sms:${esc(digits(m.phone))}">${icon('sms')}문자</a>
        <a class="q-map ${mapHref ? '' : 'off'}" href="${esc(mapHref)}" target="_blank" rel="noopener">${icon('pin')}지도</a>
      </div>

      <div class="card rows">
        <div class="row"><div class="k">휴대폰</div><div class="v">${m.phone ? `<a class="link" href="tel:${esc(digits(m.phone))}">${esc(fmtPhone(m.phone))}</a>` : '<span class="muted">-</span>'}</div></div>
        ${h && h.homePhone ? `<div class="row"><div class="k">집전화</div><div class="v"><a class="link" href="tel:${esc(digits(h.homePhone))}">${esc(fmtPhone(h.homePhone))}</a></div></div>` : ''}
        <div class="row"><div class="k">주소</div><div class="v">${addr ? `<a class="link" href="${esc(kakaoSearch(h.address))}" target="_blank" rel="noopener">${esc(addr)}</a><span class="hint">누르면 카카오맵이 열립니다</span>` : '<span class="muted">-</span>'}</div></div>
        <div class="row"><div class="k">생년월일</div><div class="v">${m.birth ? `${esc(m.birth)}${a !== '' ? ` <span class="muted">(만 ${a}세)</span>` : ''}` : '<span class="muted">-</span>'}</div></div>
        <div class="row"><div class="k">소그룹</div><div class="v">${esc([m.district, m.group].filter(Boolean).join(' · ')) || '<span class="muted">-</span>'}</div></div>
        <div class="row"><div class="k">등록일</div><div class="v">${esc(m.regDate) || '<span class="muted">-</span>'}</div></div>
        ${m.legacyId ? `<div class="row"><div class="k">기존 ID</div><div class="v">${esc(m.legacyId)} <span class="muted">(디모데·재정)</span></div></div>` : ''}
        ${m.memo ? `<div class="row"><div class="k">메모</div><div class="v" style="white-space:pre-wrap">${esc(m.memo)}</div></div>` : ''}
      </div>

      <h2 class="sec">${icon('home')} 가족 <span class="count">${fam.length}명</span><span class="grow"></span>
        ${canEdit() ? `<button class="btn soft sm" data-fam>${icon('edit')} 가족 수정</button>` : ''}</h2>
      <div class="family">
        ${fam.map(f => `<div class="card fam-item ${f.id === m.id ? 'me' : ''}" data-mid="${esc(f.id)}">
          <span class="rel">${esc(f.relation || '')}</span>
          <span class="nm">${esc(f.name)}</span>
          <span class="badge">${esc(officeLabel(f))}</span>
          ${f.id !== m.id ? icon('right') : ''}
        </div>`).join('')}
      </div>

      <h2 class="sec">${icon('cal')} 심방 <span class="count">${vs.length}건</span><span class="grow"></span>
        <button class="btn primary sm" data-newvisit>${icon('plus')} 심방 잡기</button></h2>
      <div class="timeline">
        ${vs.length ? vs.map(v => `<div class="card titem" data-vid="${esc(v.id)}">
          <div class="top"><span class="date">${esc(fmtDate(v.date))}</span> ${v.time ? `<span class="muted">${esc(v.time)}</span>` : ''}
            <span class="badge">${esc(v.type)}</span> ${statusBadge(v.status)}</div>
          ${v.note ? `<div class="note">${esc(v.note)}</div>` : ''}
          ${v.prayer ? `<div class="prayer">${esc(v.prayer)}</div>` : ''}
        </div>`).join('') : `<div class="card empty"><b>심방 기록이 없습니다</b>‘심방 잡기’로 약속을 잡아 보세요.</div>`}
      </div>
      ${attendHtml(m)}`;
    $('[data-attload]', el)?.addEventListener('click', async () => { try { await loadAttend(); toast(attendSummary()); } catch (e) {} fillMember(el, id); });
    $('[data-fam]', el)?.addEventListener('click', () => openFamilyForm(m.householdId));
    $('[data-graduate]', el)?.addEventListener('click', async () => {
      if (!confirm(`${m.name} 님의 새가족 표시를 마치고 일반 교인으로 바꿀까요?`)) return;
      await run(() => batch([{ op: 'upsert', table: 'members', rows: [{ ...m, status: '재적', newcomerEnd: today() }] }]), '새가족을 마쳤습니다');
    });
    $('[data-photo]', el)?.addEventListener('click', () => {
      if (m.photo && confirm('사진을 지울까요?\n(‘취소’를 누르면 새 사진을 고릅니다)')) {
        run(() => batch([{ op: 'upsert', table: 'members', rows: [{ ...m, photo: '' }] }]), '사진을 지웠습니다');
        return;
      }
      pickPhoto(m);
    });
    $('[data-newvisit]', el).addEventListener('click', () => openVisitForm(null, { memberId: m.id }));
    $$('[data-mid]', el).forEach(x => x.addEventListener('click', () => { if (x.dataset.mid !== m.id) openMember(x.dataset.mid); }));
    $$('[data-vid]', el).forEach(x => x.addEventListener('click', () => openVisitForm(x.dataset.vid)));
  }
  const statusBadge = s => `<span class="badge ${s === '완료' ? 'green' : s === '취소' ? 'gray' : 'orange'}">${esc(s || '예정')}</span>`;

  /* ====================== 2. 가족(세대) 등록·수정 ====================== */
  const statusLabel = st => st === '재적' ? '일반 교인' : st;
  const officeLabel = m => m.office || '성도';      // 직분이 비어 있으면 '성도'
  const selectHtml = (name, arr, cur, blank = '선택', label = x => x) =>
    `<select name="${name}"><option value="">${blank}</option>${arr.map(x => `<option value="${esc(x)}" ${x === cur ? 'selected' : ''}>${esc(label(x))}</option>`).join('')}${cur && !arr.includes(cur) ? `<option value="${esc(cur)}" selected>${esc(label(cur))}</option>` : ''}</select>`;

  function personBlock(p, idx) {
    return `<div class="person" data-pid="${esc(p.id || '')}">
      <div class="person-head"><span class="badge">${idx + 1}</span><span class="grow">${esc(p.name || '새 가족')}</span>
        <button type="button" class="btn danger sm" data-remove>${icon('trash')} 빼기</button></div>
      <div class="person-fields" style="display:grid;gap:12px">
        <div class="grid2">
          <div class="field"><label>이름 <span class="req">*</span></label><input class="input" name="name" value="${esc(p.name)}" autocomplete="off"></div>
          <div class="field"><label>관계</label>${selectHtml('relation', list('relations'), p.relation || (idx === 0 ? '세대주' : ''))}</div>
        </div>
        <div class="grid2">
          <div class="field"><label>휴대폰</label><input class="input" name="phone" type="tel" inputmode="tel" value="${esc(p.phone)}" placeholder="010-0000-0000"></div>
          <div class="field"><label>생년월일</label><input class="input" name="birth" inputmode="numeric" value="${esc(p.birth)}" placeholder="예: 19650302"></div>
        </div>
        <div class="grid3">
          <div class="field"><label>성별</label>${selectHtml('gender', ['남', '여'], p.gender)}</div>
          <div class="field"><label>직분</label>${selectHtml('office', list('offices'), p.office)}</div>
          <div class="field"><label>세례</label>${selectHtml('baptism', list('baptisms'), p.baptism)}</div>
        </div>
      </div>
    </div>`;
  }

  function openFamilyForm(hid) {
    const h = hid ? { ...hh(hid) } : { id: '', address: '', addressDetail: '', zip: '', homePhone: '', memo: '' };
    const people = hid ? membersOf(hid).map(m => ({ ...m })) : [{}];
    const first = people[0] || {};
    const origDistrict = first.district || '';
    const origGroup = first.group || '';
    openSheet({
      title: hid ? '가족 정보 수정' : '새 가족 등록',
      body: `<form class="form" id="famForm" autocomplete="off">
        <div class="card fieldset">
          <div class="legend">${icon('home')} 집 정보</div>
          <div class="field"><label>주소 (도로명)</label>
            <div class="addr-line"><input class="input" name="address" value="${esc(h.address)}" placeholder="주소 찾기를 눌러 주세요"><button type="button" class="btn soft" data-addr>${icon('search')} 주소 찾기</button></div>
            <input type="hidden" name="zip" value="${esc(h.zip)}">
          </div>
          <div class="field"><label>상세주소</label><input class="input" name="addressDetail" value="${esc(h.addressDetail)}" placeholder="동·호수"></div>
          <div class="grid2">
            <div class="field"><label>집전화</label><input class="input" name="homePhone" type="tel" value="${esc(h.homePhone)}"></div>
            <div class="field"><label>구역</label>${selectHtml('district', list('districts'), origDistrict)}</div>
          </div>
          <div class="field"><label>목장 (소그룹)</label>${selectHtml('group', list('groups'), origGroup)}</div>
          <div class="tip">구역·목장은 가족 모두에게 함께 적용됩니다. 한 분만 다르면 저장 후 그분 화면에서 따로 바꾸시면 됩니다.</div>
        </div>
        <div class="card fieldset">
          <div class="legend">${icon('users')} 가족 구성원<span class="grow"></span></div>
          <div id="people" style="display:grid;gap:12px">${people.map(personBlock).join('')}</div>
          <button type="button" class="btn soft block" data-addp>${icon('plus')} 가족 추가</button>
        </div>
        <div class="form-actions"><button type="submit" class="btn primary">${icon('check')} 저장하기</button></div>
      </form>`,
      onMount: el => {
        const form = $('#famForm', el);
        const peopleEl = $('#people', el);
        const bindPerson = p => {
          $('[data-remove]', p).addEventListener('click', () => {
            if (!p.dataset.pid) { p.remove(); renumber(); return; }
            p.classList.toggle('removed');
            $('[data-remove]', p).innerHTML = p.classList.contains('removed') ? '되살리기' : `${icon('trash')} 빼기`;
          });
          $('[name=name]', p).addEventListener('input', e => { $('.person-head .grow', p).textContent = e.target.value || '새 가족'; });
        };
        const renumber = () => $$('.person', peopleEl).forEach((p, i) => { $('.person-head .badge', p).textContent = i + 1; });
        $$('.person', peopleEl).forEach(bindPerson);
        $('[data-addp]', el).addEventListener('click', () => {
          const n = $$('.person', peopleEl).length;
          peopleEl.insertAdjacentHTML('beforeend', personBlock({}, n));
          const p = peopleEl.lastElementChild;
          bindPerson(p);
          $('[name=name]', p).focus();
        });
        $('[data-addr]', el).addEventListener('click', () => findAddress(r => {
          form.address.value = r.address; form.zip.value = r.zip;
          form.addressDetail.focus();
        }));
        form.addEventListener('submit', async ev => {
          ev.preventDefault();
          const blocks = $$('.person', peopleEl);
          const keep = blocks.filter(b => !b.classList.contains('removed'));
          const rows = keep.map(b => {
            const o = {};
            ['name', 'relation', 'phone', 'birth', 'gender', 'office', 'baptism'].forEach(k => { o[k] = $(`[name=${k}]`, b).value.trim(); });
            o.id = b.dataset.pid || '';
            return o;
          }).filter(o => o.name);
          if (!rows.length) { toast('가족 중 한 분 이상 이름을 입력해 주세요.'); return; }
          const removeIds = blocks.filter(b => b.classList.contains('removed') && b.dataset.pid).map(b => b.dataset.pid);
          if (removeIds.length && !confirm(`${removeIds.length}명을 교적에서 삭제합니다. 계속할까요?\n(이사·별세 등은 삭제 대신 '상태'를 바꾸는 것을 권합니다)`)) return;

          const district = form.district.value, group = form.group.value;
          const household = {
            ...h,
            id: h.id || uid('H'),
            address: form.address.value.trim(),
            addressDetail: form.addressDetail.value.trim(),
            zip: form.zip.value,
            homePhone: form.homePhone.value.trim()
          };
          if (household.address !== (hid ? hh(hid).address : '')) {
            household.lat = ''; household.lng = '';
            const g = household.address ? await kakaoGeocode(household.address) : null;
            if (g) { household.lat = g.lat; household.lng = g.lng; }
          }
          const headRow = rows.find(r => r.relation === '세대주') || rows[0];
          household.name = `${headRow.name} 가정`;
          const memberRows = rows.map(r => {
            const old = r.id ? mem(r.id) : null;
            const out = { ...(old || {}), ...r, id: r.id || uid('M'), householdId: household.id, phone: fmtPhone(r.phone), birth: normDate(r.birth) };
            if (!old) { out.status = '재적'; out.regDate = today(); out.district = district; out.group = group; }
            else {
              if (!old.district || old.district === origDistrict) out.district = district;
              if (!old.group || old.group === origGroup) out.group = group;
            }
            return out;
          });
          const ops = [{ op: 'upsert', table: 'households', rows: [household] }, { op: 'upsert', table: 'members', rows: memberRows }];
          if (removeIds.length) ops.push({ op: 'remove', table: 'members', ids: removeIds });
          await run(() => batch(ops), '저장했습니다');
          if (!hid) closeSheetThen(() => openMember(memberRows[0].id)); else closeSheet();
        });
      }
    });
  }

  /* 개인 정보 수정 */
  function openMemberForm(id) {
    const m = mem(id);
    const h = hh(m.householdId);
    openSheet({
      title: `${m.name} 정보 수정`,
      body: `<form class="form" id="memForm" autocomplete="off">
        <div class="card fieldset">
          <div class="grid2">
            <div class="field"><label>이름 <span class="req">*</span></label><input class="input" name="name" value="${esc(m.name)}"></div>
            <div class="field"><label>관계</label>${selectHtml('relation', list('relations'), m.relation)}</div>
          </div>
          <div class="grid2">
            <div class="field"><label>휴대폰</label><input class="input" name="phone" type="tel" value="${esc(m.phone)}"></div>
            <div class="field"><label>생년월일</label><input class="input" name="birth" inputmode="numeric" value="${esc(m.birth)}" placeholder="예: 19650302"></div>
          </div>
          <div class="grid3">
            <div class="field"><label>성별</label>${selectHtml('gender', ['남', '여'], m.gender)}</div>
            <div class="field"><label>직분</label>${selectHtml('office', list('offices'), m.office)}</div>
            <div class="field"><label>세례</label>${selectHtml('baptism', list('baptisms'), m.baptism)}</div>
          </div>
          <div class="grid2">
            <div class="field"><label>구역</label>${selectHtml('district', list('districts'), m.district)}</div>
            <div class="field"><label>목장</label>${selectHtml('group', list('groups'), m.group)}</div>
          </div>
          <div class="grid2">
            <div class="field"><label>상태</label>${selectHtml('status', list('statuses'), m.status || '재적', '선택', statusLabel)}</div>
            <div class="field"><label>등록일</label><input class="input" name="regDate" type="date" value="${esc(m.regDate)}"></div>
            <div class="field"><label>기존 ID</label><input class="input" name="legacyId" inputmode="numeric" value="${esc(m.legacyId || '')}" placeholder="비워 두면 자동으로 붙습니다"></div>
          </div>
          <div class="field"><label>메모</label><textarea name="memo" placeholder="직장, 건강, 특이사항 등">${esc(m.memo)}</textarea></div>
          <div class="tip">주소는 가족이 함께 쓰므로 ‘가족 수정·추가’에서 바꿉니다. (현재: ${esc(fullAddr(h)) || '없음'})</div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn danger" data-del>${icon('trash')} 삭제</button>
          <button type="submit" class="btn primary">${icon('check')} 저장하기</button>
        </div>
      </form>`,
      onMount: el => {
        const form = $('#memForm', el);
        form.addEventListener('submit', async ev => {
          ev.preventDefault();
          const fd = Object.fromEntries(new FormData(form));
          if (!fd.name.trim()) { toast('이름을 입력해 주세요.'); return; }
          const row = { ...m, ...fd, name: fd.name.trim(), phone: fmtPhone(fd.phone.trim()), birth: normDate(fd.birth) };
          const ops = [{ op: 'upsert', table: 'members', rows: [row] }];
          if (h && row.relation === '세대주') ops.push({ op: 'upsert', table: 'households', rows: [{ ...h, name: `${row.name} 가정` }] });
          await run(() => batch(ops), '저장했습니다');
          closeSheet();
        });
        $('[data-del]', el).addEventListener('click', async () => {
          if (!confirm(`${m.name} 님을 교적에서 완전히 삭제할까요?\n이사·별세는 '상태'를 바꾸는 것을 권합니다.`)) return;
          const ops = [{ op: 'remove', table: 'members', ids: [m.id] }];
          if (h && membersOf(h.id).length === 1) ops.push({ op: 'remove', table: 'households', ids: [h.id] });
          await run(() => batch(ops), '삭제했습니다');
          closeAllSheets();
        });
      }
    });
  }

  /* 도로명 주소 찾기 (카카오 우편번호 서비스, 키 필요 없음) */
  function loadScript(src) {
    return new Promise((res, rej) => {
      if ($(`script[src="${src}"]`)) { res(); return; }
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  function findAddress(cb) {
    loadScript('https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js').then(() => {
      openSheet({
        title: '도로명 주소 찾기',
        body: '<div id="postcode-wrap"></div>',
        onMount: el => {
          const body = $('.sheet-body', el);
          body.style.padding = '0'; body.style.maxWidth = 'none';
          new window.daum.Postcode({
            oncomplete: d => {
              const r = { zip: d.zonecode, address: d.roadAddress || d.address };
              closeSheetThen(() => cb(r));
            },
            width: '100%', height: '100%'
          }).embed($('#postcode-wrap', el));
        }
      });
    }).catch(() => toast('주소 검색을 불러오지 못했습니다. 직접 입력해 주세요.'));
  }

  /* ====================== 3. 심방·상담 (달력) ====================== */
  function viewVisits(v) {
    if (!S.cal) { const d = new Date(); S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: today() }; }
    const { y, m, sel } = S.cal;
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    const byDate = {};
    const VIS = myVisits();
    VIS.forEach(x => { if (x.status !== '취소') (byDate[x.date] = byDate[x.date] || []).push(x); });
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      if (i >= 35 && d.getMonth() !== m) break;
      const key = ymd(d);
      const dl = byDate[key] || [];
      const chN = chOn() ? churchOn(key).length : 0;
      const dots = dl.slice(0, 3).map(x => `<i class="dot ${x.status === '완료' ? 'done' : ''}"></i>`).join('') + (chN ? '<i class="dot ch"></i>' : '');
      cells.push(`<button class="cal-day ${d.getMonth() !== m ? 'other' : ''} ${key === today() ? 'today' : ''} ${key === sel ? 'sel' : ''} ${d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : ''}" data-d="${key}">
        <span class="n">${d.getDate()}</span><span class="dots">${dots}</span>${dl.length > 3 ? `<span class="more">+${dl.length - 3}</span>` : ''}</button>`);
    }
    const dayList = (byDate[sel] || []).concat(VIS.filter(x => x.date === sel && x.status === '취소'))
      .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const upcoming = VIS.filter(x => x.date > today() && x.status === '예정').length;
    v.innerHTML = `
      ${isAdmin() && S.users.length > 1 ? `<div class="seg" style="margin-bottom:12px">
        <label><input type="radio" name="vscope" value="mine" ${S.visitScope !== 'all' ? 'checked' : ''}><span>내 심방</span></label>
        <label><input type="radio" name="vscope" value="all" ${S.visitScope === 'all' ? 'checked' : ''}><span>전체 교역자</span></label></div>` : ''}
      <div class="card cal">
        <div class="cal-head">
          <button class="iconbtn" data-mv="-1" aria-label="이전 달">${icon('left')}</button>
          <h3>${y}년 ${m + 1}월</h3>
          <button class="iconbtn" data-mv="1" aria-label="다음 달">${icon('right')}</button>
        </div>
        <div class="cal-grid">
          ${DOW.map((d, i) => `<div class="cal-dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>
      <h2 class="sec"><span class="ttl">${esc(fmtDay(sel))}</span> <span class="count">${dayList.length}건</span><span class="grow"></span>
        ${sel !== today() ? `<button class="btn sm" data-today>오늘</button>` : ''}</h2>
      <div class="btn-row" style="margin-bottom:12px">
        <button class="btn primary" data-new>${icon('plus')} 심방 잡기</button>
        <button class="btn soft" data-route ${dayList.length ? '' : 'disabled'}>${icon('map')} 동선 보기</button>
      </div>
      ${churchBlock(sel, '이날 교회 일정')}
      <div class="vlist">
        ${dayList.length ? dayList.map(visitCard).join('') : `<div class="card empty"><b>이날은 약속이 없습니다</b>다가오는 예정 심방 ${upcoming}건</div>`}
      </div>`;
    $$('[name=vscope]', v).forEach(r => r.addEventListener('change', () => { S.visitScope = r.value; renderView(); }));
    $$('[data-mv]', v).forEach(b => b.addEventListener('click', () => {
      const d = new Date(S.cal.y, S.cal.m + Number(b.dataset.mv), 1);
      S.cal.y = d.getFullYear(); S.cal.m = d.getMonth();
      renderView();
    }));
    $$('[data-d]', v).forEach(b => b.addEventListener('click', () => {
      const d = new Date(b.dataset.d + 'T00:00:00');
      S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: b.dataset.d };
      renderView();
    }));
    $('[data-today]', v)?.addEventListener('click', () => { S.cal = null; renderView(); });
    $('[data-new]', v).addEventListener('click', () => openVisitForm(null, { date: sel }));
    $('[data-route]', v).addEventListener('click', () => { S.mapDate = sel; go('map'); });
    bindVisitCards(v);
    setTimeout(chRefresh, 0);
  }

  function visitTarget(x) {
    const ids = String(x.memberIds || '').split(',').filter(Boolean);
    const first = mem(ids[0]);
    const phone = first?.phone || '';
    return { first, phone, h: hh(x.householdId) };
  }
  function ownerName(id) { const u = S.users.find(x => x.id === id); return u ? u.name : (id === S.me.id ? S.me.name : '다른 교역자'); }
  function visitCard(x) {
    const { phone, h } = visitTarget(x);
    return `<div class="card vcard s-${esc(x.status || '예정')}">
      <div class="vtop" data-open="${esc(x.id)}">
        <div class="vtime">${esc(x.time || '--:--')}</div>
        <div class="vmain">
          <div class="vtitle">${esc(x.title)}${ownerOf(x) !== S.me.id ? ` <span class="badge gray">${esc(x.ownerName || ownerName(ownerOf(x)))}</span>` : ''}</div>
          <div class="vsub">${esc([x.type, x.place, h ? h.address : ''].filter(Boolean).join(' · '))}</div>
        </div>
        ${statusBadge(x.status)}
      </div>
      <div class="btn-row">
        ${phone ? `<a class="btn sm" href="tel:${esc(digits(phone))}">${icon('phone')} 전화</a>` : ''}
        ${x.status === '예정' ? `<button class="btn sm accent" data-open="${esc(x.id)}">${icon('edit')} 기록하기</button>` : `<button class="btn sm" data-open="${esc(x.id)}">${icon('edit')} 기록 보기</button>`}
      </div>
    </div>`;
  }
  function bindVisitCards(root) {
    $$('[data-open]', root).forEach(b => b.addEventListener('click', () => openVisitForm(b.dataset.open)));
  }

  function openVisitForm(vid, preset = {}) {
    const old = vid ? S.visits.find(x => x.id === vid) : null;
    const v = old ? { ...old } : { id: '', date: preset.date || today(), time: '', type: list('visitTypes')[0] || '심방', place: '가정', pastor: '', status: '예정', note: '', prayer: '', memberIds: '', householdId: '' };
    let target = null; // { member, scope: 'person' | 'family' }
    if (old) {
      const ids = String(old.memberIds || '').split(',').filter(Boolean);
      const m = mem(ids[0]);
      if (m) target = { member: m, scope: ids.length > 1 ? 'family' : 'person' };
    } else if (preset.memberId) {
      target = { member: mem(preset.memberId), scope: 'person' };
    }

    openSheet({
      title: old ? (old.status === '완료' ? '심방 기록' : '심방 일정') : '심방 잡기',
      body: `<form class="form" id="vForm" autocomplete="off">
        <div class="card fieldset">
          <div class="legend">${icon('users')} 누구를 만나나요?</div>
          <div id="targetBox"></div>
        </div>
        <div class="card fieldset">
          <div class="legend">${icon('cal')} 언제 · 어디서</div>
          <div class="grid2">
            <div class="field"><label>날짜 <span class="req">*</span></label><input class="input" type="date" name="date" value="${esc(v.date)}" required></div>
            <div class="field"><label>시간</label><input class="input" type="time" name="time" value="${esc(v.time)}" step="600"></div>
          </div>
          <div class="grid2">
            <div class="field"><label>구분</label>${selectHtml('type', list('visitTypes'), v.type)}</div>
            <div class="field"><label>장소</label><input class="input" name="place" value="${esc(v.place)}" placeholder="가정 / 병원 / 교회"></div>
          </div>
          <div class="field"><label>담당</label><input class="input" name="pastor" value="${esc(v.pastor)}" placeholder="예: 담임목사, ○○전도사"></div>
        </div>
        <div class="card fieldset">
          <div class="legend">${icon('edit')} 다녀온 뒤 기록</div>
          <div class="field"><label>상태</label>
            <div class="seg">${['예정', '완료', '취소'].map(s => `<label><input type="radio" name="status" value="${s}" ${v.status === s ? 'checked' : ''}><span>${s}</span></label>`).join('')}</div>
          </div>
          <div class="field"><label>심방 기록</label><textarea name="note" placeholder="나눈 말씀, 가정 형편, 다음에 챙길 일">${esc(v.note)}</textarea></div>
          <div class="field"><label>기도제목</label><textarea name="prayer" placeholder="한 줄에 하나씩 적으면 보기 좋습니다">${esc(v.prayer)}</textarea></div>
        </div>
        <div class="form-actions">
          ${old ? `<button type="button" class="btn danger" data-del>${icon('trash')} 삭제</button>` : ''}
          <button type="submit" class="btn primary">${icon('check')} 저장하기</button>
        </div>
      </form>`,
      onMount: el => {
        const form = $('#vForm', el);
        const box = $('#targetBox', el);
        const drawTarget = () => {
          if (target && target.member) {
            const m = target.member;
            const famN = membersOf(m.householdId).length;
            box.innerHTML = `
              <div class="picked"><div class="avatar ${m.gender === '여' ? 'f' : ''}">${esc(m.name[0])}</div><b>${esc(m.name)} <span class="muted" style="font-weight:600;font-size:.9rem">${esc(m.office || '')}</span></b>
                <button type="button" class="btn sm" data-change>바꾸기</button></div>
              <div class="seg" style="margin-top:10px">
                <label><input type="radio" name="scope" value="person" ${target.scope === 'person' ? 'checked' : ''}><span>이분만</span></label>
                <label><input type="radio" name="scope" value="family" ${target.scope === 'family' ? 'checked' : ''}><span>가정 전체 (${famN}명)</span></label>
              </div>`;
            $('[data-change]', box).addEventListener('click', () => { target = null; drawTarget(); $('input', box).focus(); });
            $$('[name=scope]', box).forEach(r => r.addEventListener('change', () => { target.scope = r.value; }));
          } else {
            box.innerHTML = `<div class="search" style="margin:0">${icon('search')}<input class="input" placeholder="이름이나 초성으로 찾기" data-find></div><div class="pick-list" data-picks></div>`;
            const inp = $('[data-find]', box), picks = $('[data-picks]', box);
            inp.addEventListener('input', () => {
              const q = inp.value.trim().replace(/\s/g, '');
              if (!q) { picks.innerHTML = ''; return; }
              const cho = isChoQuery(q);
              const found = S.members.filter(m => !INACTIVE.includes(m.status) && (cho ? chosung(m.name).includes(q) : m.name.includes(q))).slice(0, 8);
              picks.innerHTML = found.length ? found.map(m => `<button type="button" data-pick="${esc(m.id)}"><b>${esc(m.name)}</b><span class="muted">${esc([m.office, m.district, hh(m.householdId)?.address].filter(Boolean).join(' · '))}</span></button>`).join('') : '<div class="muted" style="padding:8px">찾는 분이 없습니다</div>';
              $$('[data-pick]', picks).forEach(b => b.addEventListener('click', () => { target = { member: mem(b.dataset.pick), scope: 'person' }; drawTarget(); }));
            });
          }
        };
        drawTarget();

        form.addEventListener('submit', async ev => {
          ev.preventDefault();
          if (!target || !target.member) { toast('만날 분을 먼저 선택해 주세요.'); return; }
          const fd = Object.fromEntries(new FormData(form));
          const m = target.member;
          const fam = membersOf(m.householdId);
          const family = target.scope === 'family' && fam.length > 1;
          const row = {
            ...v,
            id: v.id || uid('V'),
            date: fd.date, time: fd.time, type: fd.type, place: fd.place.trim(), pastor: fd.pastor.trim(),
            status: fd.status || '예정', note: fd.note.trim(), prayer: fd.prayer.trim(),
            householdId: m.householdId,
            owner: v.owner || S.me.id,
            memberIds: family ? fam.map(x => x.id).join(',') : m.id,
            title: family ? `${(headOf(m.householdId) || m).name} 가정` : m.name
          };
          await run(() => batch([{ op: 'upsert', table: 'visits', rows: [row] }]), row.status === '완료' ? '기록을 교적에 남겼습니다' : '일정을 저장했습니다');
          if (!old || ['date', 'time', 'type', 'place', 'status', 'memberIds', 'title'].some(k => (old[k] || '') !== (row[k] || '')) || (!row.calEventId && row.status !== '취소')) chPush(row);
          const d = new Date(row.date + 'T00:00:00');
          S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: row.date };
          renderView();
          closeSheet();
        });
        $('[data-del]', el)?.addEventListener('click', async () => {
          if (!confirm('이 심방 기록을 삭제할까요?')) return;
          await run(() => batch([{ op: 'remove', table: 'visits', ids: [v.id] }]), '삭제했습니다');
          chRemove(old);
          closeSheet();
        });
      }
    });
  }

  /* ====================== 교회 캘린더 (구글 캘린더 ↔ Apps Script 중계) ======================
   * 화면은 늘 이 기기에 저장해 둔 일정으로 바로 그림 → 뒤에서 조용히 새로 받아 바뀐 곳만 다시 그림.
   * 달 단위로 받아 두고 5분이 지나면 새로 받음. 오늘·심방 화면에 있을 때, 앱으로 돌아왔을 때만 받음.
   * 이 앱에서 잡은 심방은 교회 캘린더에 '구분 · 이름 직분'과 장소만 올림 (심방 기록·기도제목은 올리지 않음).
   */
  const CH_KEY = 'gj_church_cal_v1', CH_TTL = 5 * 60 * 1000;
  const CH = { months: {}, busy: false, err: '' };          // months['2026-12'] = { at, events: [...] }
  try { const c = JSON.parse(localStorage.getItem(CH_KEY) || 'null'); if (c && c.months) CH.months = c.months; } catch (e) { /* 무시 */ }
  const chOn = () => FIRE && !!(S.settings && S.settings.calendarUrl);
  const chPushOn = () => chOn() && S.settings.calendarPush !== '0';
  const monthKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  function chNeedMonths() {
    const base = S.view === 'visits' && S.cal ? new Date(S.cal.y, S.cal.m, 1) : new Date();
    return [-1, 0, 1, 2].map(k => monthKey(new Date(base.getFullYear(), base.getMonth() + k, 1)));
  }
  function chSave() {
    const keep = new Set(chNeedMonths()); const now = monthKey(new Date());
    Object.keys(CH.months).sort().forEach(k => { if (!keep.has(k) && Math.abs(Number(k.slice(0, 4)) * 12 + Number(k.slice(5)) - (Number(now.slice(0, 4)) * 12 + Number(now.slice(5)))) > 6) delete CH.months[k]; });
    try { localStorage.setItem(CH_KEY, JSON.stringify({ months: CH.months })); } catch (e) { /* 저장 공간 부족이면 이번만 메모리에 */ }
  }
  // 그날에 걸친 교회 일정 (이 앱에서 올린 심방은 빼고: 심방 목록에 이미 보임)
  function churchOn(day) {
    const seen = new Set(), out = [];
    Object.values(CH.months).forEach(b => (b.events || []).forEach(e => {
      if (e.visitId) return;
      const s = e.start.slice(0, 10), en = e.allDay ? e.endDay : e.end.slice(0, 10);
      if (!(s <= day && (e.allDay ? day < en : day <= en))) return;
      const k = e.id + '|' + e.start; if (seen.has(k)) return; seen.add(k); out.push(e);
    }));
    return out.sort((a, b) => (a.allDay ? '' : a.start.slice(11)).localeCompare(b.allDay ? '' : b.start.slice(11)) || a.title.localeCompare(b.title, 'ko'));
  }
  const chTime = e => e.allDay ? '하루' : e.start.slice(11, 16);
  const churchItem = e => `<div class="ch-item"><span class="ch-time">${esc(chTime(e))}</span><span class="ch-t">${esc(e.title || '(제목 없음)')}${e.location ? `<small>${esc(e.location)}</small>` : ''}</span></div>`;
  function churchBlock(day, label) {
    if (!chOn()) return '';
    const list = churchOn(day);
    const loading = !Object.keys(CH.months).length && CH.busy;
    return `<div class="card ch-box" data-chbox="${esc(day)}" data-chlabel="${esc(label)}"><div class="ch-head">${icon('cross')} ${esc(label)}<span class="grow"></span>${CH.err ? `<span class="muted ch-err" title="${esc(CH.err)}">연결 안 됨</span>` : ''}</div>
      ${list.length ? list.map(churchItem).join('') : `<div class="muted ch-empty">${loading ? '교회 일정을 불러오는 중…' : '교회 일정이 없습니다'}</div>`}</div>`;
  }
  async function chRefresh(force) {
    if (!chOn() || CH.busy || document.hidden) return;
    const need = chNeedMonths();
    const stale = need.filter(k => force || !CH.months[k] || Date.now() - CH.months[k].at > CH_TTL);
    if (!stale.length) return;
    const from = stale[0] + '-01', last = stale[stale.length - 1], to = ymd(new Date(Number(last.slice(0, 4)), Number(last.slice(5)), 0));
    CH.busy = true;
    try {
      const d = await window.GyojeokFB.calRelay(S.settings.calendarUrl, 'list', { from, to });
      const before = JSON.stringify(stale.map(k => (CH.months[k] || {}).events || []));
      const at = Date.now();
      stale.forEach(k => { CH.months[k] = { at, events: [] }; });
      (d.events || []).forEach(e => {
        const s = e.start.slice(0, 7), en = (e.allDay ? e.endDay : e.end).slice(0, 7);
        stale.forEach(k => { if (s <= k && k <= en) CH.months[k].events.push(e); });
      });
      CH.err = '';
      chSave();
      if (JSON.stringify(stale.map(k => CH.months[k].events)) !== before) chPaint();
    } catch (e) { CH.err = e.message || String(e); chPaint(true); }
    finally { CH.busy = false; }
  }
  // 바뀐 곳만 다시 그림. 입력 중이거나 창이 열려 있으면 건드리지 않음 (다음에 그릴 때 반영)
  function chPaint(errOnly) {
    if (S.view === 'home') {
      const box = $('#todayList'); if (box) { box.innerHTML = todayListHtml(); bindVisitCards(box); }
      const n = $('[data-todayn]'); if (n) n.textContent = todayItems().length;
      return;
    }
    if (S.view === 'visits' && errOnly) { $$('[data-chbox]').forEach(b => { const n = document.createElement('div'); n.innerHTML = churchBlock(b.dataset.chbox, b.dataset.chlabel); b.replaceWith(n.firstElementChild); }); return; }
    if (errOnly || S.view !== 'visits' || stack.length) return;
    const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    const y = window.scrollY; renderView(); window.scrollTo(0, y);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (S.view === 'home' || S.view === 'visits')) chRefresh(); });

  // 심방 → 교회 캘린더 (뒤에서. 실패해도 심방 저장은 그대로)
  function chVisitTitle(row) {
    const ids = String(row.memberIds || '').split(',').filter(Boolean);
    const m = ids.length === 1 ? mem(ids[0]) : null;
    return `${row.type || '심방'} · ${row.title}${m && m.office ? ' ' + m.office : ''}`;
  }
  async function chPush(row) {
    if (!chPushOn()) return;
    try {
      if (row.status === '취소') {
        if (!row.calEventId) return;
        await window.GyojeokFB.calRelay(S.settings.calendarUrl, 'remove', { eventId: row.calEventId });
        await chSetId(row, '');
      } else {
        const h = hh(row.householdId);
        const location = [row.place, h ? h.address : ''].filter(Boolean).join(' · ');
        const r = await window.GyojeokFB.calRelay(S.settings.calendarUrl, 'upsert', { visitId: row.id, eventId: row.calEventId || '', title: chVisitTitle(row), date: row.date, time: row.time || '', location });
        if (r && r.eventId && r.eventId !== row.calEventId) await chSetId(row, r.eventId);
      }
    } catch (e) { toast('교회 캘린더에 올리지 못했습니다: ' + (e.message || e)); }
  }
  async function chRemove(row) {
    if (!chPushOn() || !row || !row.calEventId) return;
    try { await window.GyojeokFB.calRelay(S.settings.calendarUrl, 'remove', { eventId: row.calEventId }); }
    catch (e) { toast('교회 캘린더에서 지우지 못했습니다: ' + (e.message || e)); }
  }
  async function chSetId(row, id) {       // 화면을 다시 그리지 않고 조용히 저장
    const cur = S.visits.find(x => x.id === row.id); if (!cur) return;
    const next = { ...cur, calEventId: id };
    await API.call('batch', { ops: [{ op: 'upsert', table: 'visits', rows: [next] }] });
    cur.calEventId = id;
  }

  /* ====================== 5. 그날 동선 지도 ====================== */
  let leafletMap = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
    document.head.appendChild(css);
    return loadScript('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
  }
  // 카카오 지도 SDK (config.js 의 KAKAO_JS_KEY 필요)
  let kakaoReady = null;
  function loadKakao() {
    if (!KAKAO_KEY) return Promise.reject(new Error('no key'));
    if (!kakaoReady) {
      kakaoReady = loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_KEY)}&libraries=services&autoload=false`)
        .then(() => new Promise((res, rej) => {
          if (!window.kakao || !window.kakao.maps) { rej(new Error('kakao')); return; }
          window.kakao.maps.load(res);
        }))
        .catch(e => { kakaoReady = null; throw e; });
    }
    return kakaoReady;
  }
  // 카카오 주소 검색으로 좌표 찾기 (도로명 주소에 가장 정확)
  function kakaoGeocode(address) {
    return loadKakao().then(() => new Promise(res => {
      const g = new window.kakao.maps.services.Geocoder();
      g.addressSearch(address, (r, st) => {
        if (st === window.kakao.maps.services.Status.OK && r[0]) res({ lat: Number(r[0].y).toFixed(6), lng: Number(r[0].x).toFixed(6) });
        else res(null);
      });
    })).catch(() => null);
  }
  // 좌표가 비어 있는 세대를 카카오로 채워서 시트에 저장
  async function fillMissingCoords(households) {
    if (!KAKAO_KEY) return false;
    const need = households.filter(h => h && h.address && !h.lat);
    if (!need.length) return false;
    const rows = [];
    for (const h of need) {
      const g = await kakaoGeocode(h.address);
      if (g) rows.push({ ...h, ...g });
    }
    if (!rows.length) return false;
    try { await batch([{ op: 'upsert', table: 'households', rows }]); return true; } catch (e) { return false; }
  }

  const themeColor = () => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#24477a';
  function pinHtml(label, cls = '') { return `<div class="pin ${cls}"><b>${label}</b></div>`; }

  function drawKakao(box, start, ordered) {
    const K = window.kakao.maps;
    box.innerHTML = '';
    const center = start ? new K.LatLng(start.lat, start.lng) : (ordered[0] ? new K.LatLng(ordered[0].lat, ordered[0].lng) : new K.LatLng(35.19, 128.80));
    const map = new K.Map(box, { center, level: 6 });
    map.addControl(new K.ZoomControl(), K.ControlPosition.RIGHT);
    const bounds = new K.LatLngBounds();
    const path = [];
    const add = (lat, lng, html, onClick) => {
      const pos = new K.LatLng(lat, lng);
      const el = document.createElement('div');
      el.className = 'pin-wrap';
      el.innerHTML = html;
      if (onClick) el.addEventListener('click', onClick);
      new K.CustomOverlay({ position: pos, content: el, yAnchor: 1, map });
      bounds.extend(pos); path.push(pos);
    };
    if (start) add(start.lat, start.lng, pinHtml('⛪', 'start'));
    ordered.forEach((s, i) => add(s.lat, s.lng, pinHtml(i + 1), () => openVisitForm(s.v.id)));
    if (path.length > 1) new K.Polyline({ map, path, strokeWeight: 4, strokeColor: themeColor(), strokeOpacity: 0.75, strokeStyle: 'shortdash' });
    if (path.length > 1) map.setBounds(bounds, 50, 40, 50, 40);
    else if (path.length === 1) map.setCenter(path[0]);
  }

  function drawLeaflet(box, start, ordered) {
    const L = window.L;
    if (leafletMap) { leafletMap.remove(); leafletMap = null; }
    leafletMap = L.map(box, { zoomControl: true, attributionControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(leafletMap);
    const pts = [];
    const mk = (lat, lng, html) => L.marker([lat, lng], { icon: L.divIcon({ className: '', html, iconSize: [38, 38], iconAnchor: [19, 38] }) }).addTo(leafletMap);
    if (start) { mk(start.lat, start.lng, pinHtml('⛪', 'start')); pts.push([start.lat, start.lng]); }
    ordered.forEach((s, i) => { mk(s.lat, s.lng, pinHtml(i + 1)).on('click', () => openVisitForm(s.v.id)); pts.push([s.lat, s.lng]); });
    if (pts.length > 1) L.polyline(pts, { color: themeColor(), weight: 4, opacity: .7, dashArray: '8 8' }).addTo(leafletMap);
    if (pts.length) leafletMap.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
    else leafletMap.setView([35.19, 128.80], 12);
  }

  const distKm = (a, b) => {
    const R = 6371, toR = x => x * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  };
  function nearestOrder(stops, start) {
    const rest = stops.slice();
    const out = [];
    let cur = start;
    if (!cur) { cur = rest.shift(); out.push(cur); }
    while (rest.length) {
      let bi = 0, bd = Infinity;
      rest.forEach((s, i) => { const d = distKm(cur, s); if (d < bd) { bd = d; bi = i; } });
      cur = rest.splice(bi, 1)[0];
      out.push(cur);
    }
    return out;
  }

  function viewMap(v) {
    const dayVisits = myVisits().filter(x => x.date === S.mapDate && x.status !== '취소');
    const withPos = [], noPos = [];
    dayVisits.forEach(x => {
      const h = hh(x.householdId);
      if (h && h.lat && h.lng) withPos.push({ v: x, h, lat: Number(h.lat), lng: Number(h.lng) });
      else noPos.push(x);
    });
    const start = S.settings.churchLat ? { lat: Number(S.settings.churchLat), lng: Number(S.settings.churchLng), start: true } : null;
    const ordered = S.mapOrder === 'near'
      ? nearestOrder(withPos, start)
      : withPos.slice().sort((a, b) => (a.v.time || '99').localeCompare(b.v.time || '99'));
    let total = 0, prev = start;
    const legs = ordered.map(s => { const d = prev ? distKm(prev, s) : 0; total += d; prev = s; return d; });

    v.innerHTML = `
      <div class="map-bar">
        <button class="iconbtn" data-day="-1" aria-label="전날">${icon('left')}</button>
        <input class="input" type="date" value="${esc(S.mapDate)}" data-date>
        <button class="iconbtn" data-day="1" aria-label="다음날">${icon('right')}</button>
      </div>
      <div class="seg" style="margin-bottom:12px">
        <label><input type="radio" name="ord" value="near" ${S.mapOrder === 'near' ? 'checked' : ''}><span>가까운 순 동선</span></label>
        <label><input type="radio" name="ord" value="time" ${S.mapOrder === 'time' ? 'checked' : ''}><span>약속 시간 순</span></label>
      </div>
      <div id="map"></div>
      <h2 class="sec"><span class="ttl">${esc(fmtDay(S.mapDate))}</span> <span class="count">${dayVisits.length}곳${ordered.length ? ` · 약 ${total.toFixed(1)}km` : ''}</span></h2>
      <div class="stops">
        ${start ? `<div class="card stop"><div class="num start">${icon('cross')}</div><div class="body"><div class="t">출발 · ${esc(S.settings.churchName)}</div><div class="a">${esc(S.settings.churchAddress)}</div></div></div>` : ''}
        ${ordered.map((s, i) => `<div class="card stop">
          <div class="num">${i + 1}</div>
          <div class="body" data-open="${esc(s.v.id)}" style="cursor:pointer">
            <div class="t">${esc(s.v.title)} ${s.v.time ? `<span class="muted" style="font-weight:600">${esc(s.v.time)}</span>` : ''}</div>
            <div class="a">${esc(fullAddr(s.h))}</div>
            ${legs[i] ? `<div class="km">↳ ${legs[i].toFixed(1)}km 이동</div>` : ''}
          </div>
          <a class="navbtn" href="${esc(kakaoTo(s.v.title, s.lat, s.lng))}" target="_blank" rel="noopener">${icon('nav')} 길안내</a>
        </div>`).join('')}
        ${!dayVisits.length ? `<div class="card empty"><b>이날 잡힌 심방이 없습니다</b>‘심방’ 화면에서 약속을 먼저 잡아 주세요.</div>` : ''}
      </div>
      ${noPos.length ? `<div class="notice">주소 좌표가 없는 곳 ${noPos.length}곳: ${noPos.map(x => esc(x.title)).join(', ')}<br><span style="font-weight:500">가족 정보에서 도로명 주소를 입력하면 자동으로 지도에 표시됩니다.</span></div>` : ''}
      ${!start ? `<div class="notice">‘설정’에서 교회 주소를 넣으면 교회에서 출발하는 동선으로 계산합니다.</div>` : ''}
      ${!KAKAO_KEY ? `<div class="notice" style="background:#eef2f8;color:#34495e">지금은 임시 지도입니다. config.js 에 카카오 지도 키(KAKAO_JS_KEY)를 넣으면 카카오맵으로 바뀝니다.</div>` : ''}`;

    $('[data-date]', v).addEventListener('change', e => { S.mapDate = e.target.value || today(); renderView(); });
    $$('[data-day]', v).forEach(b => b.addEventListener('click', () => {
      const d = new Date(S.mapDate + 'T00:00:00'); d.setDate(d.getDate() + Number(b.dataset.day));
      S.mapDate = ymd(d); renderView();
    }));
    $$('[name=ord]', v).forEach(r => r.addEventListener('change', () => { S.mapOrder = r.value; renderView(); }));
    bindVisitCards(v);

    const box = $('#map', v);
    const fail = () => { if (box.isConnected) box.innerHTML = '<div class="empty"><b>지도를 불러오지 못했습니다</b>아래 목록의 ‘길안내’는 그대로 쓰실 수 있습니다.</div>'; };
    if (KAKAO_KEY) {
      loadKakao().then(async () => {
        if (!box.isConnected) return;
        drawKakao(box, start, ordered);
        // 좌표 없는 집이 있으면 카카오로 찾아 저장 → 다시 그림
        if (noPos.length && await fillMissingCoords(noPos.map(x => hh(x.householdId)))) { if (S.view === 'map') renderView(); }
      }).catch(fail);
    } else {
      loadLeaflet().then(() => { if (box.isConnected) drawLeaflet(box, start, ordered); }).catch(fail);
    }
  }

  /* ====================== 엑셀로 교인 가져오기 ====================== */
  // [필드, 화면 이름, 필수, 엑셀 머리글 후보]
  const IMPORT_FIELDS = [
    ['name', '이름', true, ['이름', '성명', '교인명', '성도명', '교인이름', 'name']],
    ['familyKey', '가족번호', false, ['가족번호', '가족코드', '세대번호', '가정번호', '가구번호', '가족id', '가족no', '가족', '세대코드']],
    ['headName', '세대주', false, ['세대주', '세대주명', '세대주이름', '가장', '가족대표', '호주']],
    ['relation', '가족관계', false, ['관계', '가족관계', '세대주관계', '세대주와의관계', '세대관계']],
    ['gender', '성별', false, ['성별', '남녀', '남여', 'gender']],
    ['birth', '생년월일', false, ['생년월일', '생일', '출생일', '생년', '출생', 'birth']],
    ['phone', '휴대폰', false, ['휴대폰', '핸드폰', '휴대전화', '이동전화', '휴대폰번호', '핸드폰번호', '연락처', 'hp', '휴대번호', 'mobile']],
    ['homePhone', '집전화', false, ['집전화', '자택전화', '자택', '전화번호', '전화', '집전화번호']],
    ['zip', '우편번호', false, ['우편번호', '우편', 'zip']],
    ['address', '주소', false, ['주소', '도로명주소', '자택주소', '주소1', '기본주소', '집주소', '거주지']],
    ['addressDetail', '상세주소', false, ['상세주소', '주소2', '나머지주소', '세부주소']],
    ['office', '직분', false, ['직분', '직책', '교회직분', '직분명']],
    ['baptism', '세례', false, ['세례', '신급', '세례구분', '세례여부', '세례상태', '입교']],
    ['district', '구역', false, ['구역', '교구', '구역명', '지역', '교구구역']],
    ['group', '목장', false, ['목장', '셀', '소그룹', '목장명', '셀명', '순', '다락방', '속회', '가정교회']],
    ['regDate', '등록일', false, ['등록일', '등록일자', '교회등록일', '등록날짜', '등록년월일']],
    ['status', '교적상태', false, ['상태', '교적상태', '재적상태', '재적구분', '교인구분', '교인상태']],
    ['legacyId', '기존 ID', false, ['기존id', 'legacyid', '교인id', '재정id', '디모데id']],
    ['memo', '메모', false, ['메모', '비고', '특이사항', '참고', '기타']],
    ['photo', '사진', false, ['사진', '사진주소', 'photo']]
  ];
  const normH = s => String(s || '').replace(/[\s_\-()[\]·.:/]/g, '').toLowerCase();
  const REL_MAP = {
    본인: '세대주', 가장: '세대주', 세대주: '세대주', 호주: '세대주',
    처: '배우자', 부인: '배우자', 아내: '배우자', 남편: '배우자', 배우자: '배우자', 부: '부모', 모: '부모',
    아들: '자녀', 딸: '자녀', 자: '자녀', 녀: '자녀', 자녀: '자녀', 장남: '자녀', 장녀: '자녀', 차남: '자녀', 차녀: '자녀', 삼남: '자녀', 삼녀: '자녀', 막내: '자녀',
    아버지: '부모', 어머니: '부모', 부친: '부모', 모친: '부모', 시부: '부모', 시모: '부모', 장인: '부모', 장모: '부모', 부모: '부모',
    손자: '손자녀', 손녀: '손자녀', 손자녀: '손자녀',
    형: '형제자매', 동생: '형제자매', 누나: '형제자매', 언니: '형제자매', 오빠: '형제자매', 형제: '형제자매', 자매: '형제자매'
  };
  const normRel = r => { const t = String(r || '').trim(); return REL_MAP[t] || t; };
  const normGender = g => { const t = String(g || '').trim().toLowerCase(); if (/^(남|남자|m|male|man|1)$/.test(t)) return '남'; if (/^(여|여자|f|female|woman|2)$/.test(t)) return '여'; return ''; };

  function findHeaderRow(rows) {
    const aliases = new Set(IMPORT_FIELDS.flatMap(f => f[3].map(normH)));
    const al = [...aliases].filter(a => a.length >= 2);
    let best = -1, bestN = 1.5;
    rows.slice(0, 30).forEach((r, i) => {
      let n = 0;
      r.forEach(c => { const h = normH(c); if (!h || h.length > 20) return; if (aliases.has(h)) n += 1; else if (al.some(a => h.includes(a))) n += 0.5; });
      if (n > bestN) { best = i; bestN = n; }
    });
    return best;
  }
  function guessMap(headers) {
    const H = headers.map(normH), used = new Set(), map = {};
    const pass = exact => IMPORT_FIELDS.forEach(([k, , , al]) => {
      if (map[k] !== undefined) return;
      for (const a of al.map(normH)) {
        const i = H.findIndex((h, j) => !used.has(j) && h && (exact ? h === a : a.length >= 2 && h.includes(a)));
        if (i >= 0) { map[k] = i; used.add(i); return; }
      }
    });
    pass(true); pass(false);
    return map;
  }

  function buildImport(rows, hdr, map) {
    const get = (row, k) => (map[k] !== undefined && map[k] >= 0 ? String(row[map[k]] ?? '').trim() : '');
    const groups = new Map();
    const skipped = { noName: 0, dup: 0 };
    const seen = new Set(S.members.map(m => m.name + '|' + digits(fmtPhone(m.phone))));
    const seenBirth = new Set(S.members.filter(m => m.birth).map(m => m.name + '|' + m.birth));
    let basis = map.familyKey >= 0 && map.familyKey !== undefined ? '가족번호' : (map.headName !== undefined && map.headName >= 0 ? '세대주+주소' : '같은 주소');
    rows.slice(hdr + 1).forEach((row, i) => {
      if (!row.some(c => String(c).trim())) return;
      const name = get(row, 'name').replace(/\s+/g, '');
      if (!name) { skipped.noName++; return; }
      const phone = fmtPhone(get(row, 'phone'));
      const birth = normDate(get(row, 'birth'));
      const k1 = name + '|' + digits(phone), k2 = name + '|' + birth;
      if ((digits(phone) && seen.has(k1)) || (birth && seenBirth.has(k2))) { skipped.dup++; return; }
      if (digits(phone)) seen.add(k1);
      if (birth) seenBirth.add(k2);
      const address = get(row, 'address'), homePhone = fmtPhone(get(row, 'homePhone'));
      const fk = get(row, 'familyKey'), head = get(row, 'headName').replace(/\s+/g, '');
      const key = fk ? 'F:' + fk
        : head ? 'H:' + head + '|' + address.replace(/\s/g, '')
        : address ? 'A:' + address.replace(/\s/g, '') + '|' + get(row, 'addressDetail').replace(/\s/g, '')
        : 'P:' + i;
      if (!groups.has(key)) groups.set(key, { h: { id: uid('H'), name: '', zip: '', address: '', addressDetail: '', homePhone: '', lat: '', lng: '', memo: '' }, members: [] });
      const g = groups.get(key);
      if (!g.h.address && address) { g.h.address = address; g.h.addressDetail = get(row, 'addressDetail'); g.h.zip = get(row, 'zip'); }
      if (!g.h.homePhone && homePhone) g.h.homePhone = homePhone;
      let relation = normRel(get(row, 'relation'));
      if (!relation && head && head === name) relation = '세대주';
      g.members.push({
        id: uid('M'), householdId: g.h.id, name, relation,
        gender: normGender(get(row, 'gender')), birth, phone,
        office: get(row, 'office'), baptism: get(row, 'baptism'),
        district: get(row, 'district'), group: get(row, 'group'),
        regDate: normDate(get(row, 'regDate')), status: get(row, 'status') || '재적', memo: get(row, 'memo'),
        legacyId: digits(get(row, 'legacyId'))
      });
    });
    const households = [...groups.values()];
    households.forEach(g => {
      if (!g.members.some(m => m.relation === '세대주')) {
        const first = g.members.find(m => !m.relation) || g.members[0];
        if (!first.relation || g.members.length === 1) first.relation = '세대주';
      }
      g.members.sort(byRelation);
      g.h.name = `${(g.members.find(m => m.relation === '세대주') || g.members[0]).name} 가정`;
    });
    return { households, skipped, basis, count: households.reduce((n, g) => n + g.members.length, 0) };
  }

  function loadXLSX() {
    return window.XLSX ? Promise.resolve() : loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  }

  /* ---- 디모데 '교인정보 카드' 형식 (한 사람당 여러 줄의 이름표·값 묶음) ---- */
  const CARD_LABELS = new Set(['이름직분', '이름', '배우자', '신앙세대주', '세대주', '생년월일나이', '생년월일', '교인구분', '등록일', '연락처',
    '인도자', '이메일', '목장', '목자', '교회학교', '교사', '청년', '선교회', '주소', '최종수정일', '최종심방일', '특이사항', '사항', '구역', '직분', '성별']);
  const isCardLabel = c => CARD_LABELS.has(normH(c));
  // 도로명 주소와 상세주소 나누기: '…월산로 103 ○○아파트 1103-802' → ['…월산로 103', '○○아파트 1103-802']
  const splitAddr = a => {
    const t = String(a || '').replace(/\s+/g, ' ').trim();
    const m = t.match(/^(.*?(?:로|길)\s*\d+(?:-\d+)?)(?:[\s,]+(.+))?$/);
    return m ? [m[1].trim(), (m[2] || '').trim()] : [t, ''];
  };
  function parseCards(grid) {
    const starts = [];
    grid.forEach((row, i) => { if (row.some(c => normH(c) === '이름직분')) starts.push(i); });
    if (!starts.length) return null;
    const out = [['디모데번호', '기존ID', '성명', '직분', '성별', '생년월일', '휴대폰', '집전화', '세대주', '관계', '등록일', '세례', '구역', '목장', '주소', '상세주소', '상태', '메모', '사진']];
    starts.forEach((st, k) => {
      const end = k + 1 < starts.length ? starts[k + 1] : grid.length;
      const f = {};
      let num = '', photo = '', pid = '';
      for (let i = st; i < end; i++) {
        const row = grid[i] || [];
        if (!pid) { const pc = row.find(c => String(c).startsWith('[[PID:')); if (pc) pid = String(pc).slice(6, -2); }
        if (!num) { const c0 = [row[0], row[1]].map(x => String(x || '').trim()).find(x => /^\d+$/.test(x)); if (c0) num = c0; }
        if (!photo) { const pc = row.find(c => String(c).startsWith('[[IMG:')); if (pc) photo = String(pc).slice(6, -2); }
        row.forEach((c, j) => {
          const key = normH(c);
          if (!CARD_LABELS.has(key) || f[key] !== undefined) return;
          let v = '', col = -1;
          for (let x = j + 1; x < row.length; x++) {
            const t = String(row[x] || '').trim();
            if (!t) continue;
            if (isCardLabel(t)) break;
            v = t; col = x; break;
          }
          // '○○○' 다음 줄에 '의 처' 처럼 이어지는 값
          if (col >= 0 && grid[i + 1]) {
            const nx = String(grid[i + 1][col] || '').trim();
            if (/^의\s/.test(nx)) v += ' ' + nx;
          }
          f[key] = v.replace(/\s+/g, ' ').trim();
        });
      }
      // 이름 (직분) 성별
      const nm = (f['이름직분'] || f['이름'] || '').match(/^(.+?)\s*(?:\(([^)]*)\))?\s*(남|여)?$/);
      if (!nm) return;
      const name = nm[1].trim();
      const offs = (nm[2] || '').trim().split(/\s+/).filter(Boolean);
      const office = offs[0] || '';
      const gender = nm[3] || f['성별'] || '';
      // 생년월일 (음력)
      const bRaw = f['생년월일나이'] || f['생년월일'] || '';
      const birth = (bRaw.match(/\d{4}[-./]\d{1,2}[-./]\d{1,2}/) || [''])[0];
      const lunar = /(^|\s)음/.test(bRaw.replace(birth, ''));
      // 연락처: 휴대폰 / 집전화
      const tels = (f['연락처'] || '').split(/[,/]/).map(x => x.trim()).filter(x => digits(x).length >= 7);
      const phone = tels.find(x => /^01/.test(digits(x))) || '';
      const home = tels.find(x => x !== phone) || '';
      // 신앙세대주: '○○○ 의 처'
      const hm = (f['신앙세대주'] || f['세대주'] || '').match(/^(\S+)\s*(?:의\s*(.+))?$/);
      const head = hm ? hm[1] : '';
      const relation = hm && hm[2] ? hm[2].trim() : '';
      // 등록일 (세례)
      const rRaw = f['등록일'] || '';
      const regDate = (rRaw.match(/\d{4}[-./]\d{1,2}[-./]\d{1,2}/) || [''])[0];
      const baptism = ((rRaw.match(/\(([^)]+)\)/) || [])[1] || '').trim();
      // 목장 '1교구 > 충성'
      const gp = (f['목장'] || f['구역'] || '').split('>').map(x => x.trim()).filter(Boolean);
      const district = gp.length > 1 ? gp[0] : '';
      const group = gp.length > 1 ? gp[gp.length - 1] : (gp[0] || '');
      const [address, addressDetail] = splitAddr(f['주소']);
      const kind = f['교인구분'] || '';
      const status = /별세|소천/.test(kind) ? '별세' : /전출|이명/.test(kind) ? '전출' : /새가족|등록/.test(kind) ? '새가족' : /장기결석/.test(kind) ? '장기결석' : '재적';
      const memo = [
        offs.length > 1 ? '직분: ' + offs.slice(1).join(' ') : '',
        lunar ? '음력 생일' : '',
        kind ? '교인구분: ' + kind : '',
        f['배우자'] ? '배우자: ' + f['배우자'] : '',
        f['인도자'] ? '인도자: ' + f['인도자'] : '',
        f['이메일'] ? '이메일: ' + f['이메일'] : '',
        f['선교회'] ? '선교회: ' + f['선교회'] : '',
        f['교회학교'] ? '교회학교: ' + f['교회학교'] : '',
        f['청년'] ? '청년: ' + f['청년'] : '',
        f['최종심방일'] ? '최종심방일: ' + f['최종심방일'] : '',
        f['특이사항'] || f['사항'] ? '특이사항: ' + (f['특이사항'] || f['사항']) : '',
        num ? '디모데 번호: ' + num : ''
      ].filter(Boolean).join(' / ');
      out.push([num, pid, name, office, gender, birth, phone, home, head, relation, regDate, baptism, district, group, address, addressDetail, status, memo, photo]);
    });
    return out.length > 1 ? out : null;
  }

  // 디모데 등 국내 프로그램의 .xls 는 실제로 한글(EUC-KR) 웹 표인 경우가 많아 인코딩을 판별해 읽는다
  async function readWorkbook(file) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4B;                 // xlsx
    const isOle = bytes[0] === 0xD0 && bytes[1] === 0xCF;                 // 진짜 옛날 xls
    if (isZip || isOle) return window.XLSX.read(buf, { type: 'array', cellDates: true, codepage: 949 });
    // 글자 파일(HTML 표, CSV, 탭 구분): 인코딩 판별
    const head = new TextDecoder('latin1').decode(bytes.slice(0, 4096));
    let text = new TextDecoder('utf-8').decode(bytes);
    const broken = (text.match(/\uFFFD/g) || []).length > 2;
    if (/charset\s*=\s*["']?(euc-kr|ks_c_5601|cp949|x-windows-949)/i.test(head) || broken) {
      try { text = new TextDecoder('euc-kr').decode(bytes); } catch (e) { /* 그대로 */ }
    }
    text = text.replace(/^\uFEFF/, '');
    // 웹페이지(HTML) 표: 디모데처럼 <html> 없이 <meta>로 시작하거나 표 안에 표가 겹친 경우도 직접 풀어 읽는다
    if (/<table[\s>]/i.test(text)) {
      const grids = htmlToGrids(text);
      if (grids.length) return { grids };
    }
    return window.XLSX.read(text, { type: 'string', raw: true });  // 글자를 날짜로 멋대로 바꾸지 않게
  }

  // 표 하나 → 2차원 글자 배열 (rowspan·colspan 반영, 줄바꿈 <br> 유지)
  function cellText(td) {
    const c = td.cloneNode(true);
    c.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    c.querySelectorAll('script,style').forEach(x => x.remove());
    const txt = c.textContent.replace(/\s+/g, '');
    const img = Array.from(td.querySelectorAll('img')).find(i => { const s = i.getAttribute('src') || ''; return s && !/\.gif(\?|$)/i.test(s) && !/icon|blank|spacer|noimage|no_image|nophoto/i.test(s); });
    if (!txt && img) return '[[IMG:' + img.getAttribute('src') + ']]';
    return c.textContent.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  }
  function tableToGrid(tbl) {
    const grid = [];
    Array.from(tbl.rows).forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      Array.from(tr.cells).forEach(td => {
        while (grid[r][c] !== undefined) c++;
        const rs = Math.max(1, Number(td.getAttribute('rowspan')) || 1), cs = Math.max(1, Number(td.getAttribute('colspan')) || 1);
        const text = cellText(td);
        for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) {
          grid[r + i] = grid[r + i] || [];
          grid[r + i][c + j] = i === 0 && j === 0 ? text : '';
        }
        c += cs;
      });
    });
    return grid.map(row => Array.from(row || [], v => v ?? ''));
  }
  // 카드 표에서 교인 사진 주소 찾기
  const isIconSrc = s => /\.gif(\?|$)/i.test(s) || /(^|\/)(x|icon|ico|blank|spacer|btn|bullet|arrow|star)[^/]*\.(png|jpe?g)$/i.test(s) || /noimage|no_image|nophoto|no_photo|default_?(user|photo)/i.test(s);
  function bgUrl(el) { const m = String(el.getAttribute('style') || '').match(/background(?:-image)?\s*:[^;]*url\(\s*['"]?([^'")]+)/i) || [null, el.getAttribute('background')]; return m[1] || ''; }
  function cardPhoto(t) {
    const imgs = Array.from(t.querySelectorAll('img')).map(i => ({ src: i.getAttribute('src') || i.getAttribute('data-src') || '', cell: i.closest('td') })).filter(x => x.src && !/^javascript:/i.test(x.src));
    const inPhotoCell = imgs.find(x => x.cell && /img|photo|pic|사진/i.test(x.cell.id || x.cell.className || '') && !isIconSrc(x.src));
    if (inPhotoCell) return inPhotoCell.src;
    const firstReal = imgs.find(x => !isIconSrc(x.src));
    if (firstReal) return firstReal.src;
    const bg = Array.from(t.querySelectorAll('[style*="url"],[background]')).map(bgUrl).find(u => u && !isIconSrc(u));
    return bg || '';
  }
  function photoDiag(t) {
    const imgs = Array.from(t.querySelectorAll('img')).map(i => (i.getAttribute('src') || i.getAttribute('data-src') || '(src 없음)').slice(0, 80));
    const bgs = Array.from(t.querySelectorAll('[style*="url"],[background]')).map(bgUrl).filter(Boolean).map(u => '배경:' + u.slice(0, 80));
    return imgs.concat(bgs);
  }
  function ownCells(tbl) { return Array.from(tbl.rows).flatMap(tr => Array.from(tr.cells)); }
  function htmlToGrids(text) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    // ① 디모데 카드: 자기 칸에 '이름 (직분)'이 있는 표들을 이어 붙임 (바깥 표의 번호를 앞 칸에 붙임)
    const cards = tables.filter(t => ownCells(t).some(td => normH(td.textContent) === '이름직분'));
    if (cards.length) {
      const grid = [];
      cards.forEach(t => {
        // 카드 하나만 감싸는 가장 바깥 범위 (사진·번호가 한 겹 바깥 칸에 있는 경우)
        let scope = t;
        for (let el = t.parentElement; el && el.tagName !== 'BODY'; el = el.parentElement) {
          if (Array.from(el.querySelectorAll('td,th')).filter(td => normH(td.textContent) === '이름직분').length > 1) break;
          scope = el;
        }
        const outer = t.parentElement && t.parentElement.closest('tr');
        let num = '';
        const lbl = scope.querySelector('[id$="lblNumber"]');
        if (lbl) num = lbl.textContent.trim();
        else if (outer && !t.contains(outer)) num = Array.from(outer.cells).map(td => td.textContent.trim()).find(x => /^\d+$/.test(x)) || '';
        const photo = cardPhoto(scope);
        if (!S.photoDiag) S.photoDiag = photoDiag(scope);
        // 디모데 교인 고유 번호 (= 재정 프로그램의 ID): 사진 칸의 RigthPerosonModify('188') 또는 DisplayImage.ashx?id=188
        const html = scope.innerHTML || '';
        const pid = (html.match(/RigthPerosonModify\(\s*(?:&#39;|&apos;|['"])?(\d+)/) || html.match(/DisplayImage\.ashx\?id=(\d+)/) || [])[1] || '';
        tableToGrid(t).forEach((row, i) => {
          const r = num ? [i === 0 ? num : ''].concat(row) : row.slice();
          if (i === 1 && photo) r.push('[[IMG:' + photo + ']]');
          if (i === 1 && pid) r.push('[[PID:' + pid + ']]');
          grid.push(r);
        });
      });
      return [grid];
    }
    // ② 보통 명단표: 안에 표가 없는 표를 큰 것부터
    return tables.filter(t => !t.querySelector('table')).map(tableToGrid)
      .filter(g => g.length > 1).sort((a, b) => b.length - a.length);
  }

  /* ====================== 교인 앱 출석 (읽기만) ======================
   * 출석 기록의 성명 + 연락처 뒷자리로 교적과 맞춤. 뒷자리가 없거나 안 맞으면, 같은 이름이 교적에 한 분뿐일 때만 그분으로.
   * 기록이 없거나 시트를 못 읽어도 교적부의 다른 기능에는 영향 없음.
   */
  const ATTEND_WEEKS = 8;
  let attendMemo = null;
  function attendIndex() {
    const a = S.attend;
    if (!a) return null;
    if (attendMemo && attendMemo.a === a && attendMemo.m === S.members && attendMemo.n === S.members.length) return attendMemo.r;
    const key = n => String(n || '').normalize('NFC').replace(/\s+/g, '');
    const byName = new Map();
    S.members.forEach(m => { const k = key(m.name); if (k) (byName.get(k) || byName.set(k, []).get(k)).push(m); });
    const by = new Map(), miss = new Map();
    (a.rows || []).forEach(r => {
      const list = byName.get(key(r.name)) || [];
      let m = r.p4 ? list.filter(x => digits(x.phone).slice(-4) === r.p4) : [];
      if (m.length !== 1) { const act = list.filter(x => !INACTIVE.includes(x.status)); m = act.length === 1 ? act : list.length === 1 ? list : []; }
      if (m.length === 1) (by.get(m[0].id) || by.set(m[0].id, []).get(m[0].id)).push(r);
      else miss.set(r.name, (miss.get(r.name) || 0) + 1);
    });
    by.forEach(l => l.sort((x, y) => y.date.localeCompare(x.date)));
    const r = { by, miss, total: (a.rows || []).length, people: by.size };
    attendMemo = { a, m: S.members, n: S.members.length, r };
    return r;
  }
  const attDate = d => { const [y, mo, da] = d.split('-').map(Number); const w = '일월화수목금토'[new Date(y, mo - 1, da).getDay()]; return `${y !== new Date().getFullYear() ? String(y).slice(2) + '.' : ''}${mo}.${da}(${w})`; };
  const attendSince = () => { const d = new Date(); d.setDate(d.getDate() - ATTEND_WEEKS * 7); return d.toISOString().slice(0, 10); };
  const attendOf = m => { const ix = attendIndex(); return ix ? ix.by.get(m.id) || [] : null; };
  async function loadAttend() {
    S.attend = await run(() => API.call('attendPull'));
    attendMemo = null;
    return S.attend;
  }
  function attendSummary() {
    const ix = attendIndex();
    if (!ix) return '';
    if (!S.attend.found) return `출석 시트에 ‘${S.attend.tab}’ 탭이 없습니다. 아직 기록이 없을 수 있습니다.`;
    if (!S.attend.columnsOk) return '출석 시트의 칸 제목(날짜·성명)을 찾지 못했습니다.';
    return `최근 1년 출석 기록 ${ix.total}건 · 교적과 맞춘 분 ${ix.people}명${ix.miss.size ? ` · 맞추지 못한 이름 ${ix.miss.size}개` : ''}`;
  }
  function attendWhoHtml() {
    const ix = attendIndex();
    if (!ix) return '';
    const who = [...ix.by.entries()].map(([id, l]) => [mem(id), l]).filter(x => x[0]).sort((x, y) => y[1].length - x[1].length);
    return who.length ? `<div class="att-who"><div class="muted" style="margin:10px 2px 6px">출석 기록이 있는 분 — 누르면 그분 화면이 열립니다</div>${who.map(([m, l]) => `<button type="button" class="btn soft sm" data-attwho="${esc(m.id)}">${esc(m.name)} <b>${l.length}회</b></button>`).join('')}</div>` : '';
  }
  function attendHtml(m) {
    const l = attendOf(m);
    if (l === null) {
      if (!S.settings.attendSheet || !isAdmin()) return '';
      return `<h2 class="sec">${icon('check')} 교인 앱 출석</h2>
        <div class="card empty slim"><button class="btn soft sm" data-attload>${icon('refresh')} 출석 기록 불러오기</button></div>`;
    }
    const since = attendSince();
    const recent = l.filter(r => r.date >= since);
    const days = [...new Set(recent.map(r => r.date))];
    return `<h2 class="sec">${icon('check')} 교인 앱 출석 <span class="count">최근 ${ATTEND_WEEKS}주 ${days.length}회</span></h2>
      ${l.length ? `<div class="card att-list">${l.slice(0, 12).map(r => `<span class="att-day ${r.date >= since ? '' : 'old'}"><b>${esc(attDate(r.date))}</b>${r.kind ? ` <span class="muted">${esc(r.kind)}</span>` : ''}</span>`).join('')}</div>`
        : `<div class="card empty slim"><b>교인 앱 출석 기록이 없습니다</b>교인 앱을 쓰지 않거나 QR을 찍지 않으셨을 수 있습니다.</div>`}`;
  }

  /* ====================== 교적 정리 (허수·이탈 교인 정리) ====================== */
  function cleanRules() {
    const y = new Date().getFullYear();
    const byName = {};
    S.members.forEach(m => { if (!INACTIVE.includes(m.status)) (byName[m.name] = byName[m.name] || []).push(m); });
    return [
      ['all', '전체', () => true],
      ['nocontact', '연락처 없음', m => !digits(m.phone) && !digits(hh(m.householdId)?.homePhone)],
      ['noaddr', '주소 없음', m => !(hh(m.householdId)?.address)],
      ['nobirth', '생일 없음·이상', m => !/^\d{4}-\d{2}-\d{2}$/.test(m.birth || '') || age(m.birth) < 2],
      // 휴대폰이 있는 분(어른)인데 생일이 비었거나 0~1세로 계산됨 → 생년월일을 고쳐야 할 분
      ['birthfix', '생일 확인', m => digits(m.phone).length >= 10 && (!/^\d{4}-\d{2}-\d{2}$/.test(m.birth || '') || age(m.birth) < 2)],
      ['newcomer', '새가족', m => m.status === '새가족'],
      ['absent', '장기결석', m => m.status === '장기결석'],
      ['dup', '같은 이름', m => (byName[m.name] || []).length > 1],
      ['odd', '이름 확인', m => /관리자|테스트|test|admin|임시|[0-9]/i.test(m.name) || m.name.length < 2],
      ['novisit', '심방 기록 없음', m => !S.visits.some(v => String(v.memberIds || '').split(',').includes(m.id))],
      ...(S.mokData ? (() => {
        const p = matchMokjang(S.mokData);
        const not = new Set(p.notInMok.map(m => m.id));
        const out = new Map(p.removedIn.map(r => [r.m.id, r.x]));
        S.mokOut = out;
        return [['mokout', '편성에서 빠짐', m => out.has(m.id)], ['nomok', '편성에 없음', m => not.has(m.id)]];
      })() : (S.settings.mokjangSheet && isAdmin() ? [['mokload', '목장 편성 비교', () => false]] : [])),
      ...(S.attend ? (() => {
        const since = attendSince();
        return [['noattend', `앱 출석 없음(${ATTEND_WEEKS}주)`, m => !(attendOf(m) || []).some(r => r.date >= since)]];
      })() : (S.settings.attendSheet && isAdmin() ? [['attload', '교인 앱 출석 비교', () => false]] : [])),
      ['inactive', '정리된 교인', null]
    ];
  }

  function openCleanup(startRule) {
    let rule = startRule || 'nocontact', q = '';
    const sel = new Set();
    openSheet({
      title: '교적 정리',
      body: `
        <div class="card fieldset" style="margin-bottom:12px">
          <div class="tip" style="font-size:.95rem">연락이 끊긴 분, 떠난 분, 잘못 들어간 이름을 골라 <b>상태를 바꾸거나</b> 지웁니다.
          상태를 ‘이탈·전출·별세’로 바꾸면 명단과 생일·검색에서 빠지고, 기록은 그대로 남아 언제든 되돌릴 수 있습니다.</div>
        </div>
        <div class="chips" data-chips></div>
        <div class="search" style="margin:10px 0">${icon('search')}<input type="search" placeholder="이 목록에서 이름 찾기" data-q></div>
        <div class="clean-head"><label class="check-line" style="min-height:44px"><input type="checkbox" data-all> 모두 선택</label><span class="grow"></span><span class="muted" data-count></span></div>
        <div class="card clean-list" data-list></div>
        <div style="height:120px"></div>
        <div class="clean-bar" data-bar hidden>
          <div class="cb-in">
            <b data-selcount></b>
            <select data-to></select>
            <button class="btn primary sm" data-apply>바꾸기</button>
            <button class="btn danger sm" data-del>${icon('trash')}</button>
          </div>
        </div>`,
      onMount: el => {
        const draw = () => {
          const rules = cleanRules();
          const active = S.members.filter(m => !INACTIVE.includes(m.status));
          const inactive = S.members.filter(m => INACTIVE.includes(m.status));
          $('[data-chips]', el).innerHTML = rules.map(([k, label, fn]) => {
            const n = k === 'inactive' ? inactive.length : k === 'mokload' || k === 'attload' ? '↻' : active.filter(fn).length;
            return `<button class="chip ${rule === k ? 'on' : ''} ${k.startsWith('mok') || k.endsWith('attend') || k === 'attload' ? 'mok' : ''}" data-rule="${k}">${label} <b>${n}</b></button>`;
          }).join('');
          $$('[data-rule]', el).forEach(b => b.addEventListener('click', async () => {
            if (b.dataset.rule === 'mokload') {
              S.mokData = await run(() => API.call('mokjangPull'));
              rule = 'mokout'; sel.clear(); draw(); return;
            }
            if (b.dataset.rule === 'attload') {
              try { await loadAttend(); } catch (e) { return; }
              toast(attendSummary()); rule = 'noattend'; sel.clear(); draw(); return;
            }
            rule = b.dataset.rule; sel.clear(); draw();
          }));
          const fn = (rules.find(r => r[0] === rule) || rules[0])[2];
          const list = (rule === 'inactive' ? inactive : active.filter(fn))
            .filter(m => !q || matchesQuery(m, q))
            .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
          $('[data-count]', el).textContent = `${list.length}명`;
          $('[data-list]', el).innerHTML = list.length ? list.map(m => {
            const h = hh(m.householdId);
            const why = rule === 'mokout' && S.mokOut && S.mokOut.get(m.id);
            const last = rule === 'noattend' ? (attendOf(m) || [])[0] : null;
            const info = why ? `목장 앱에서 뺌: ${why.reason || '사유 없음'}${why.removed ? ' (' + why.removed + ')' : ''}`
              : rule === 'noattend' ? `${[m.group, m.office].filter(Boolean).join(' · ')}${m.group || m.office ? ' · ' : ''}${last ? '마지막 앱 출석 ' + fmtDate(last.date) : '앱 출석 기록 없음'}`
              : [m.office, [m.district, m.group].filter(Boolean).join('·'), m.phone || (h && h.homePhone) || '연락처 없음'].filter(Boolean).join(' · ');
            return `<label class="clean-row ${sel.has(m.id) ? 'sel' : ''}">
              <input type="checkbox" data-id="${esc(m.id)}" ${sel.has(m.id) ? 'checked' : ''}>
              <span class="cr-main"><b>${esc(m.name)}</b> ${m.status && m.status !== '재적' ? `<span class="badge ${INACTIVE.includes(m.status) ? 'gray' : 'orange'}">${esc(m.status)}</span>` : ''}
                <span class="cr-sub">${esc(info)}${h && h.address ? '' : ' · 주소 없음'}</span></span>
              <button type="button" class="btn sm" data-view="${esc(m.id)}">보기</button>
            </label>`;
          }).join('') : '<div class="muted" style="padding:18px">해당하는 분이 없습니다.</div>';
          $$('[data-id]', el).forEach(cb => cb.addEventListener('change', () => {
            cb.checked ? sel.add(cb.dataset.id) : sel.delete(cb.dataset.id);
            cb.closest('.clean-row').classList.toggle('sel', cb.checked); bar();
          }));
          $$('[data-view]', el).forEach(b => b.addEventListener('click', e => { e.preventDefault(); openMember(b.dataset.view); }));
          const all = $('[data-all]', el);
          all.checked = list.length > 0 && list.every(m => sel.has(m.id));
          all.onchange = () => { list.forEach(m => all.checked ? sel.add(m.id) : sel.delete(m.id)); draw(); };
          // 바꿀 상태 목록
          const sts = [...new Set(list_statuses())];
          $('[data-to]', el).innerHTML = sts.map(s => `<option value="${esc(s)}" ${s === (rule === 'inactive' || rule === 'newcomer' ? '재적' : '이탈') ? 'selected' : ''}>${esc(statusLabel(s))}</option>`).join('');
          bar();
        };
        const list_statuses = () => { const l = list('statuses'); ['재적', '이탈', '장기결석', '전출', '별세'].forEach(s => { if (!l.includes(s)) l.push(s); }); return l; };
        const bar = () => {
          $('[data-bar]', el).hidden = sel.size === 0;
          $('[data-selcount]', el).textContent = `${sel.size}명`;
        };
        $('[data-q]', el).addEventListener('input', e => { q = e.target.value.trim(); draw(); });

        $('[data-apply]', el).addEventListener('click', async () => {
          const to = $('[data-to]', el).value;
          const rows = [...sel].map(id => mem(id)).filter(Boolean).map(m => ({ ...m, status: to }));
          if (!rows.length) return;
          if (!confirm(`${rows.length}명의 상태를 ‘${statusLabel(to)}’(으)로 바꿉니다. 계속할까요?`)) return;
          await run(async () => {
            for (let i = 0; i < rows.length; i += 80) await batch([{ op: 'upsert', table: 'members', rows: rows.slice(i, i + 80) }]);
            if (!list('statuses').includes(to)) {
              const saved = await API.call('saveSettings', { settings: { statuses: list('statuses').concat(to).join(',') } });
              S.settings = { ...DEFAULT_SETTINGS, ...saved };
            }
          }, `${rows.length}명을 ‘${statusLabel(to)}’(으)로 바꿨습니다`);
          sel.clear(); draw();
        });
        $('[data-del]', el).addEventListener('click', async () => {
          const ids = [...sel];
          if (!ids.length) return;
          const names = ids.slice(0, 5).map(id => mem(id)?.name).join(', ') + (ids.length > 5 ? ` 외 ${ids.length - 5}명` : '');
          const ans = prompt(`${names}\n\n${ids.length}명을 교적에서 완전히 지웁니다. 되돌릴 수 없습니다.\n(떠난 분은 지우기보다 상태를 ‘이탈’로 바꾸시길 권합니다)\n\n정말 지우려면 ‘삭제’라고 적어 주세요.`);
          if ((ans || '').trim() !== '삭제') { if (ans !== null) toast('‘삭제’라고 적어야 지워집니다'); return; }
          const hids = [...new Set(ids.map(id => mem(id)?.householdId).filter(Boolean))];
          const emptyH = hids.filter(hid => S.members.filter(m => m.householdId === hid).every(m => ids.includes(m.id)));
          await run(async () => {
            for (let i = 0; i < ids.length; i += 100) await batch([{ op: 'remove', table: 'members', ids: ids.slice(i, i + 100) }]);
            if (emptyH.length) await batch([{ op: 'remove', table: 'households', ids: emptyH }]);
          }, `${ids.length}명을 지웠습니다`);
          sel.clear(); draw();
        });
        el.__redraw = draw;
        draw();
      },
      refresh: e => { if (e.el.__redraw) e.el.__redraw(); }   // 다른 화면에서 고친 내용 반영
    });
  }

  function openImport() {
    let rows = null, hdr = -1, map = {}, plan = null, cardMode = false;
    openSheet({
      title: '엑셀로 교인 가져오기',
      body: `
        <div class="card fieldset">
          <div class="legend">① 엑셀 파일 고르기</div>
          <div>디모데 등에서 내려받은 <b>교인 명단 엑셀</b>(.xls, .xlsx, .csv)을 고르세요.</div>
          <div class="tip">파일은 이 기기 안에서만 읽고, 우리 교회 구글 시트로만 저장됩니다.</div>
          <label class="btn primary block" style="cursor:pointer">${icon('plus')} 파일 선택<input type="file" accept=".xls,.xlsx,.csv,.xlsm" hidden data-file></label>
          <div data-fname class="tip"></div>
        </div>
        <div data-step2></div>`,
      onMount: el => {
        const step2 = $('[data-step2]', el);
        const pickHeader = () => {
          const cand = rows.map((r, i) => ({ r, i })).filter(x => x.r.some(Boolean)).slice(0, 15);
          step2.innerHTML = `
            <div class="card fieldset" style="margin-top:16px">
              <div class="legend">칸 제목 줄을 골라 주세요</div>
              <div class="tip">‘이름’, ‘전화’처럼 <b>칸 제목이 적힌 줄</b>을 누르세요. (파일 앞부분 ${cand.length}줄)</div>
              <div class="pick-list">${cand.map(x => `<button type="button" data-row="${x.i}"><b>${x.i + 1}줄</b><span class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.r.filter(Boolean).slice(0, 8).join(' | '))}</span></button>`).join('')}</div>
            </div>`;
          $$('[data-row]', step2).forEach(bt => bt.addEventListener('click', () => { hdr = Number(bt.dataset.row); map = guessMap(rows[hdr]); render(); }));
        };
        const render = () => {
          plan = buildImport(rows, hdr, map);
          const headers = rows[hdr].map(h => String(h).trim());
          const colName = i => { let n = i + 1, t = ''; while (n) { t = String.fromCharCode(65 + (n - 1) % 26) + t; n = Math.floor((n - 1) / 26); } return t; };
          const sampleOf = i => { const r = rows.slice(hdr + 1).find(x => String(x[i] ?? '').trim()); return r ? ' · 예: ' + String(r[i]).slice(0, 12) : ''; };
          const opts = cur => `<option value="-1">(없음)</option>` + headers.map((h, i) => `<option value="${i}" ${cur === i ? 'selected' : ''}>${esc(h || colName(i) + '열')}${esc(h ? '' : sampleOf(i))}</option>`).join('');
          const sample = plan.households.slice(0, 6);
          step2.innerHTML = `
            <div class="card fieldset" style="margin-top:16px">
              <div class="legend">② 칸 맞추기</div>
              ${cardMode ? `<div class="notice" style="margin:0;background:var(--accent-2);color:var(--accent)">디모데 ‘교인정보 카드’ 형식을 알아봤습니다. 카드 ${rows.length - 1}장을 명단으로 풀었습니다.</div>` : ''}
              <div class="tip">엑셀의 어느 칸이 무엇인지 자동으로 맞췄습니다. 틀린 곳만 고쳐 주세요. <a href="#" data-repick style="color:var(--primary);font-weight:700">칸 제목 줄 다시 고르기</a></div>
              <div class="grid2">
                ${IMPORT_FIELDS.map(([k, label, req]) => `<div class="field"><label>${label}${req ? ' <span class="req">*</span>' : ''}</label><select data-map="${k}">${opts(map[k] ?? -1)}</select></div>`).join('')}
              </div>
            </div>
            <div class="card fieldset" style="margin-top:16px">
              <div class="legend">③ 미리 보기</div>
              <div style="font-size:1.15rem;font-weight:800">${plan.count}명 · ${plan.households.length}세대</div>
              <div class="tip">가족은 <b>${plan.basis}</b> 기준으로 묶었습니다.
                ${plan.skipped.noName ? `· 이름 없는 줄 ${plan.skipped.noName}개 제외` : ''}
                ${plan.skipped.dup ? `· 이미 등록된 분 ${plan.skipped.dup}명 건너뜀` : ''}</div>
              <div style="display:grid;gap:8px">
                ${sample.map(g => `<div class="person" style="gap:4px">
                  <div style="font-weight:800">${esc(g.h.name)} <span class="muted" style="font-weight:600">${g.members.length}명</span></div>
                  <div class="tip">${esc([g.h.address, g.h.addressDetail].filter(Boolean).join(' ')) || '주소 없음'}</div>
                  <div>${g.members.map(m => `<span style="white-space:nowrap">${esc(m.name)}${[m.relation, m.office].some(Boolean) ? `<span class="muted">(${esc([m.relation, m.office].filter(Boolean).join('·'))})</span>` : ''}</span>`).join(', ')}</div>
                </div>`).join('')}
                ${plan.households.length > sample.length ? `<div class="tip">… 외 ${plan.households.length - sample.length}세대</div>` : ''}
              </div>
            </div>
            ${photoCard()}
            ${legacyCard()}
            <div class="form-actions"><button class="btn primary" data-go ${plan.count ? '' : 'disabled'}>${icon('check')} ${plan.count}명 가져오기</button></div>
            <div data-prog></div>`;
          bindPhotoCard();
          bindLegacyCard();
          $('[data-repick]', step2).addEventListener('click', e => { e.preventDefault(); pickHeader(); });
          $$('[data-map]', step2).forEach(sel => sel.addEventListener('change', () => { map[sel.dataset.map] = Number(sel.value); render(); }));
          $('[data-go]', step2).addEventListener('click', () => runImport(step2));
        };

        /* ---- 디모데 사진을 교적부에 이미 있는 분께 붙이기 ---- */
        let photoAll = false;
        const photoTargets = () => {
          const pi = map.photo;
          if (pi === undefined || pi < 0) return { list: [], found: 0, sample: '' };
          const H = rows[hdr].map(h => normH(h));
          const numIdx = H.indexOf('디모데번호');
          const get = (row, k) => (map[k] !== undefined && map[k] >= 0 ? String(row[map[k]] ?? '').trim() : '');
          const act = S.members.filter(m => !INACTIVE.includes(m.status));
          const byNum = {}, byName = {};
          act.forEach(m => {
            const n = (String(m.memo || '').match(/디모데 번호:\s*(\d+)/) || [])[1];
            if (n) byNum[n] = m;
            const k = m.name.replace(/\s/g, ''); (byName[k] = byName[k] || []).push(m);
          });
          const tail = p => digits(p).slice(-8);
          const list = []; let found = 0, sample = '';
          rows.slice(hdr + 1).forEach(row => {
            const src = String(row[pi] || '').replace(/^\[\[IMG:|\]\]$/g, '').trim();
            if (!src) return;
            found++; sample = sample || src;
            let m = numIdx >= 0 ? byNum[String(row[numIdx] || '').trim()] : null;
            if (m && m.name.replace(/\s/g, '') !== get(row, 'name').replace(/\s/g, '')) m = null;   // 번호가 같아도 이름이 다르면 버림
            if (!m) {
              let c = byName[get(row, 'name').replace(/\s/g, '')] || [];
              if (c.length > 1) c = c.filter(x => tail(x.phone) && tail(x.phone) === tail(get(row, 'phone')));
              if (c.length === 1) m = c[0];
            }
            if (m && !list.some(x => x.m.id === m.id)) list.push({ m, src });
          });
          return { list, found, sample };
        };
        const photoCard = () => {
          const t = photoTargets();
          if (!t.found) {
            if (!cardMode) return '';
            const diag = S.photoDiag || [];
            return `<div class="card fieldset" style="margin-top:16px">
              <div class="legend">${icon('users')} 디모데 사진을 찾지 못했습니다</div>
              <div class="tip">첫 카드 안에서 찾은 그림: ${diag.length ? diag.map(esc).join(' · ') : '그림이 하나도 없습니다 (사진 없이 내려받은 파일일 수 있습니다)'}</div>
              <div class="tip">이 칸을 사진으로 찍어 보내 주시면 맞춰 드립니다.</div>
            </div>`;
          }
          const todo = t.list.filter(x => photoAll || !x.m.photo);
          return `<div class="card fieldset" style="margin-top:16px" data-photocard>
            <div class="legend">${icon('users')} 디모데 사진 ${t.found}장</div>
            <div>교적부에 이미 있는 분 <b>${t.list.length}명</b>과 짝을 지었습니다. ${t.list.length - t.list.filter(x => x.m.photo).length}명은 아직 사진이 없습니다.</div>
            <label class="check-line"><input type="checkbox" data-photoall ${photoAll ? 'checked' : ''}> 이미 사진이 있는 분도 바꾸기</label>
            <div class="tip">교인은 새로 등록하지 않고 사진만 붙입니다. 짝이 안 맞은 분은 교인 화면에서 직접 넣어 주세요. (사진 주소 예: ${esc(t.sample.slice(0, 60))})</div>
            <button class="btn soft block" data-photogo ${todo.length ? '' : 'disabled'}>${icon('check')} 사진 붙이기 (${todo.length}장)</button>
            <div data-photoprog></div>
          </div>`;
        };
        const bindPhotoCard = () => {
          const card = $('[data-photocard]', step2);
          if (!card) return;
          $('[data-photoall]', card).addEventListener('change', e => { photoAll = e.target.checked; const fresh = document.createElement('div'); fresh.innerHTML = photoCard(); card.replaceWith(fresh.firstElementChild); bindPhotoCard(); });
          $('[data-photogo]', card).addEventListener('click', async () => {
            const todo = photoTargets().list.filter(x => photoAll || !x.m.photo);
            if (!todo.length || !confirm(`${todo.length}분께 디모데 사진을 붙입니다. 계속할까요?`)) return;
            const btn = $('[data-photogo]', card); btn.disabled = true;
            const prog = $('[data-photoprog]', card);
            let done = 0, fail = 0, lastErr = '';
            const ready = [], seen = new Map();
            const flush = async () => { if (ready.length) { const part = ready.splice(0); await batch([{ op: 'upsert', table: 'members', rows: part }]); } };
            for (let i = 0; i < todo.length; i += 3) {
              await Promise.all(todo.slice(i, i + 3).map(async x => {
                try { const photo = await photoFromSrc(x.src); seen.set(photo, (seen.get(photo) || 0) + 1); ready.push({ ...mem(x.m.id), photo }); done++; }
                catch (e) { fail++; lastErr = e.message; }
              }));
              // 서로 다른 분인데 사진이 모두 똑같으면 '사진 없음' 기본 그림 → 저장하지 않고 멈춤
              if (done >= 3 && seen.size === 1) {
                prog.innerHTML = `<div class="notice">디모데가 사진 대신 똑같은 기본 그림만 보냈습니다. 디모데에 로그인해야 사진을 받을 수 있는 것 같습니다. 저장하지 않고 멈췄습니다.</div>`;
                btn.disabled = false; return;
              }
              prog.innerHTML = `<div class="notice" style="background:var(--primary-2);color:var(--primary)">사진 받는 중… ${done + fail}/${todo.length}</div>`;
              if (ready.length >= 15) await flush().catch(e => { lastErr = e.message; });
            }
            await flush().catch(e => { lastErr = e.message; });
            prog.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ ${done}분께 사진을 붙였습니다.${fail ? ` ${fail}장은 받지 못했습니다: ${esc(lastErr)}` : ''}</div>`;
            toast(`${done}분께 사진을 붙였습니다`);
          });
        };
        /* ---- 기존 ID(디모데·재정 프로그램 번호)를 교적부에 이미 있는 분께 넣기 ---- */
        const legacyTargets = () => {
          const li = map.legacyId;
          if (li === undefined || li < 0) return { list: [], found: 0, same: 0, miss: [] };
          const H = rows[hdr].map(h => normH(h));
          const numIdx = H.indexOf('디모데번호');
          const get = (row, k) => (map[k] !== undefined && map[k] >= 0 ? String(row[map[k]] ?? '').trim() : '');
          const byNum = {}, byName = {};
          S.members.forEach(m => {
            const n = (String(m.memo || '').match(/디모데 번호:\s*(\d+)/) || [])[1];
            if (n) byNum[n] = m;
            const k = m.name.replace(/\s/g, ''); (byName[k] = byName[k] || []).push(m);
          });
          const tail = p => digits(p).slice(-8);
          const list = [], miss = [], used = new Set(); let found = 0, same = 0;
          rows.slice(hdr + 1).forEach(row => {
            const lid = digits(row[li]);
            if (!lid) return;
            found++;
            const nm = get(row, 'name').replace(/\s/g, '');
            let m = numIdx >= 0 ? byNum[String(row[numIdx] || '').trim()] : null;
            if (m && m.name.replace(/\s/g, '') !== nm) m = null;          // 번호가 같아도 이름이 다르면 버림
            if (!m) {
              let c = byName[nm] || [];
              if (c.length > 1) c = c.filter(x => tail(x.phone) && tail(x.phone) === tail(get(row, 'phone')));
              if (c.length === 1) m = c[0];
            }
            if (!m || used.has(m.id)) { miss.push(get(row, 'name')); return; }
            used.add(m.id);
            if (String(m.legacyId || '') === lid) { same++; return; }
            list.push({ m, lid });
          });
          return { list, found, same, miss };
        };
        const legacyCard = () => {
          const t = legacyTargets();
          if (!t.found) return '';
          return `<div class="card fieldset" style="margin-top:16px" data-legacycard>
            <div class="legend">${icon('users')} 기존 ID ${t.found}개 (디모데·재정 프로그램 번호)</div>
            <div>교적부에 이미 있는 분과 짝을 지었습니다. 새로 넣거나 바꿀 분 <b>${t.list.length}명</b>${t.same ? ` · 이미 같은 분 ${t.same}명` : ''}${t.miss.length ? ` · 짝을 못 찾은 분 ${t.miss.length}명` : ''}</div>
            ${t.miss.length ? `<details class="card-report"><summary>짝을 못 찾은 분 ${t.miss.length}명 — 교인 화면에서 ‘기존 ID’를 직접 넣어 주세요</summary><div>${t.miss.map(esc).join(', ')}</div></details>` : ''}
            <div class="tip">교인은 새로 등록하지 않고 기존 ID만 넣습니다. 재정 화면에서 이 번호로도 교인을 찾을 수 있습니다.</div>
            <button class="btn soft block" data-legacygo ${t.list.length ? '' : 'disabled'}>${icon('check')} 기존 ID 넣기 (${t.list.length}명)</button>
            <div data-legacyprog></div>
          </div>`;
        };
        const bindLegacyCard = () => {
          const card = $('[data-legacycard]', step2);
          if (!card) return;
          $('[data-legacygo]', card).addEventListener('click', async () => {
            const todo = legacyTargets().list;
            if (!todo.length || !confirm(`${todo.length}분께 기존 ID를 넣습니다. 계속할까요?`)) return;
            const btn = $('[data-legacygo]', card); btn.disabled = true;
            const prog = $('[data-legacyprog]', card);
            let done = 0;
            try {
              for (let i = 0; i < todo.length; i += 50) {
                const part = todo.slice(i, i + 50).map(x => ({ ...mem(x.m.id), legacyId: x.lid }));
                await batch([{ op: 'upsert', table: 'members', rows: part }]);
                done += part.length;
                prog.innerHTML = `<div class="notice" style="background:var(--primary-2);color:var(--primary)">넣는 중… ${done}/${todo.length}</div>`;
              }
              prog.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ ${done}분께 기존 ID를 넣었습니다.</div>`;
              toast(`${done}분께 기존 ID를 넣었습니다`);
            } catch (e) {
              prog.innerHTML = `<div class="notice">${esc(e.message)} (${done}명까지 저장됨)</div>`;
              btn.disabled = false;
            }
          });
        };
        const runImport = async box => {
          if (map.name === undefined || map.name < 0) { toast('이름 칸을 먼저 맞춰 주세요.'); return; }
          if (!confirm(`${plan.count}명(${plan.households.length}세대)을 교적에 등록합니다. 계속할까요?`)) return;
          const btn = $('[data-go]', box); btn.disabled = true;
          const prog = $('[data-prog]', box);
          const CH = 25;
          let done = 0, people = 0;
          try {
            for (let i = 0; i < plan.households.length; i += CH) {
              const part = plan.households.slice(i, i + CH);
              prog.innerHTML = `<div class="notice" style="background:var(--primary-2);color:var(--primary)">저장 중… ${people}/${plan.count}명 (주소 좌표도 함께 찾느라 조금 걸립니다)</div>`;
              const out = await API.call('batch', { ops: [
                { op: 'upsert', table: 'households', rows: part.map(g => g.h) },
                { op: 'upsert', table: 'members', rows: part.flatMap(g => g.members) }
              ] });
              merge(out);
              done += part.length; people += part.reduce((n, g) => n + g.members.length, 0);
            }
            // 새로 나온 직분·구역·목장·세례 이름을 설정 목록에 추가
            const add = {};
            [['offices', 'office'], ['baptisms', 'baptism'], ['districts', 'district'], ['groups', 'group'], ['statuses', 'status']].forEach(([sk, mk]) => {
              let cur = list(sk);
              const extra = [...new Set(plan.households.flatMap(g => g.members.map(m => m[mk])).filter(v => v && !cur.includes(v)))];
              if (!extra.length) return;
              // 구역·목장은 아무도 쓰지 않는 처음 예시 이름(1구역, 1목장…)을 정리
              if (sk === 'districts' || sk === 'groups') {
                const defaults = DEFAULT_SETTINGS[sk].split(',');
                cur = cur.filter(v => !defaults.includes(v) || S.members.some(m => m[mk] === v));
              }
              add[sk] = cur.concat(extra).join(',');
            });
            if (Object.keys(add).length) {
              const saved = await API.call('saveSettings', { settings: add });
              S.settings = { ...DEFAULT_SETTINGS, ...saved };
            }
            refreshAll();
            prog.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ ${people}명(${done}세대)을 등록했습니다.${Object.keys(add).length ? ' 새 직분·구역·목장 이름도 설정에 추가했습니다.' : ''}</div>`;
            btn.textContent = '완료';
            toast(`${people}명을 등록했습니다`);
          } catch (e) {
            refreshAll();
            prog.innerHTML = `<div class="notice">${people}명까지 저장한 뒤 멈췄습니다: ${esc(e.message)}<br>다시 ‘가져오기’를 누르면 이미 들어간 분은 건너뛰고 이어서 저장합니다.</div>`;
            btn.disabled = false;
          }
        };

        $('[data-file]', el).addEventListener('change', async ev => {
          const f = ev.target.files[0];
          if (!f) return;
          $('[data-fname]', el).textContent = f.name;
          busy(true);
          try {
            await loadXLSX();
            S.photoDiag = null;
            const wb = await readWorkbook(f);
            const grids = wb.grids || wb.SheetNames.map(name => window.XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' }));
            // 머리글을 찾을 수 있는 첫 시트 사용
            let found = false, firstRows = null;
            cardMode = false;
            for (const g of grids) {
              const r = g.map(row => Array.from(row, c => String(c ?? '').replace(/\s+/g, ' ').trim()));
              if (!firstRows && r.some(row => row.some(Boolean))) firstRows = r;
              const cards = parseCards(r);
              if (cards) { rows = cards; hdr = 0; cardMode = true; found = true; break; }
              const h = findHeaderRow(r);
              if (h >= 0) { rows = r; hdr = h; found = true; break; }
            }
            if (!found) {
              if (!firstRows) { step2.innerHTML = `<div class="notice" style="margin-top:16px">파일 안에 내용이 없습니다. 디모데에서 다른 형식(xlsx 또는 csv)으로 다시 내려받아 보세요.</div>`; return; }
              rows = firstRows; pickHeader(); return;
            }
            map = guessMap(rows[hdr]);
            render();
          } catch (e) {
            step2.innerHTML = `<div class="notice" style="margin-top:16px">파일을 읽지 못했습니다: ${esc(e.message)}</div>`;
          } finally { busy(false); ev.target.value = ''; }
        });
      }
    });
  }

  /* ====================== 설정 ====================== */
  function viewSettings(v) {
    const s = S.settings;
    const ta = (k, label, tip) => `<div class="field"><label>${label}</label><textarea name="${k}">${esc(s[k])}</textarea>${tip ? `<div class="tip">${tip}</div>` : ''}</div>`;
    const groupCounts = list('groups').map(g => `${esc(g)} ${S.members.filter(m => m.group === g && !INACTIVE.includes(m.status)).length}명`).join(' · ');
    v.innerHTML = `
      ${DEMO ? `<div class="card fieldset" style="margin-bottom:16px;background:var(--warn-2)">
        <div class="legend">지금은 데모 모드입니다</div>
        <div>화면에 보이는 교인은 모두 <b>가상 데이터</b>이며, 이 기기 안에만 저장됩니다. 실제로 쓰시려면 README 안내대로 구글 시트를 연결하고 <b>config.js</b>에 주소를 넣어 주세요.</div>
        <button class="btn" data-reset>${icon('refresh')} 데모 데이터 처음으로</button>
      </div>` : ''}
      <div class="card fieldset me-card" style="margin-bottom:16px">
        <div class="legend">${icon('users')} ${esc(S.me.name)} <span class="badge">${ROLES[S.me.role] || ''}</span></div>
        <div class="btn-row">
          ${FIRE ? (window.GyojeokFB.isIdLogin() ? `<div class="tip" style="flex-basis:100%">아이디 ${esc(window.GyojeokFB.idOf(S.me.email || ''))} 로 로그인됨</div><button class="btn soft" data-pw>${icon('edit')} 비밀번호 변경</button>`
            : `<div class="tip" style="flex-basis:100%">${esc(S.me.email || '')} 구글 계정으로 로그인됨</div>`) : `<button class="btn soft" data-pw>${icon('edit')} 비밀번호 변경</button>`}
          ${isAdmin() ? `<button class="btn soft" data-users>${icon('users')} 사용자 관리</button>` : ''}
        </div>
      </div>
      ${themeCard()}
      ${installCard()}
      ${isAdmin() ? `<div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('sliders')} 교적 정리</div>
        <div>연락처·주소가 없는 분, 오래 안 나오는 분, 잘못 들어간 이름을 골라 한꺼번에 ‘이탈’ 등으로 바꾸거나 지웁니다.</div>
        <button class="btn soft block" data-clean>${icon('sliders')} 교적 정리 열기</button>
      </div>
      ${FIRE ? `<div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('users')} 교인 앱용 사본</div>
        <div>교인 앱에서 <b>이름 + 본인 휴대폰 뒤 4자리</b>로 자기 이름과 작은 사진만 불러오도록, 교인마다 작은 사본(이름·사진만)을 만듭니다. 교인을 저장·수정할 때는 자동으로 함께 바뀝니다.</div>
        <button class="btn soft block" data-cards>${icon('refresh')} 사본 일괄 생성</button>
        <div data-cardmsg></div>
      </div>
      <div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('cross')} 재정용 교인 명단</div>
        <div>재정 화면은 교적 원본 대신 <b>이름·세대·세대주 이름·관계·기존 ID</b>만 담은 명단으로 교인을 찾습니다. 교인을 저장할 때 자동으로 함께 바뀝니다. 처음 한 번은 아래 단추로 전체를 만들어 주세요.</div>
        <button class="btn soft block" data-dir>${icon('refresh')} 재정용 명단 일괄 생성</button>
        <div data-dirmsg></div>
        ${(() => { const n = S.members.filter(m => !m.legacyId).length; return `<div class="tip" style="margin-top:10px">새로 등록하는 교인에게는 <b>기존 ID</b>(디모데·재정 번호)가 자동으로 다음 번호로 붙습니다. 지금 ID가 없는 분: <b>${n}명</b></div>
        <button class="btn soft block" data-legacyfill ${n ? '' : 'disabled'}>${icon('plus')} ID 없는 분께 번호 붙이기 (${n}명)</button>`; })()}
      </div>
      <div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('refresh')} 구글 시트에서 옮겨오기</div>
        <div>예전 교적부(구글 시트)의 교인·세대·심방·메모·설정을 파이어베이스로 옮깁니다. 교인 번호(memberId)와 목장·구역 칸은 그대로 유지되고, 이미 넣은 사진은 지워지지 않습니다. 여러 번 해도 겹치지 않습니다.</div>
        <div class="field"><label>예전 교적부 서버 주소</label><input class="input" data-legurl value="${esc(CFG.LEGACY_API_URL || '')}"></div>
        <div class="field"><label>예전 교적부 비밀번호 (담임)</label><input class="input" type="password" data-legpw autocomplete="off"></div>
        <button class="btn soft block" data-migrate>${icon('refresh')} 옮겨오기</button>
        <div data-migmsg></div>
      </div>` : ''}
      <div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('users')} 목장 앱 연동</div>
        <div>목장 앱(목장 편성 시트)의 명단과 비교해, 교적부의 목장을 편성대로 맞춥니다. 목장 앱 쪽은 읽기만 합니다.</div>
        <div class="field"><label>목장 편성 시트 주소</label><input class="input" data-mokurl value="${esc(s.mokjangSheet || '')}" placeholder="https://docs.google.com/spreadsheets/d/…"></div>
        <button class="btn soft block" data-mok>${icon('refresh')} 목장 편성과 맞추기</button>
      </div>
      ${FIRE ? `<div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('cal')} 교회 캘린더 연동</div>
        <div>교회 구글 캘린더의 사역 일정을 <b>오늘</b>·<b>심방</b> 화면에 함께 보여 주고, 여기서 잡은 심방을 교회 캘린더에도 올립니다.
          일정은 이 기기에 저장해 두고 뒤에서 조용히 새로 받으므로 화면이 기다리지 않습니다.</div>
        <div class="field"><label>중계 주소 (Apps Script 웹 앱 주소)</label><input class="input" data-calurl value="${esc(s.calendarUrl || '')}" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <label class="check-line"><input type="checkbox" data-calpush ${s.calendarPush !== '0' ? 'checked' : ''}> 심방을 잡으면 교회 캘린더에도 올리기 (구분·이름·직분·장소만. 심방 기록·기도제목은 올리지 않음)</label>
        <button class="btn soft block" data-calsave>${icon('check')} 저장하고 연결 확인</button>
        <div data-calmsg></div>
        <div class="tip">끄려면 주소를 지우고 저장하세요. 중계 만드는 법은 저장소의 <b>docs/교회캘린더-연동-안내.md</b>에 있습니다.</div>
      </div>` : ''}
      ${FIRE || DEMO ? `<div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('check')} 교인 앱 출석</div>
        <div>교인 앱의 QR 출석 기록(구글 시트)을 읽어, 교인 화면에 <b>최근 출석</b>을 보여 주고 교적 정리에 <b>‘앱 출석 없음’</b>을 띄웁니다. 시트는 읽기만 하고, 기록이 없어도 교적부는 그대로 쓰입니다.</div>
        <div class="field"><label>출석 시트 주소</label><input class="input" data-atturl value="${esc(s.attendSheet || '')}" placeholder="https://docs.google.com/spreadsheets/d/…"></div>
        <button class="btn soft block" data-att>${icon('refresh')} 출석 기록 불러오기</button>
        <div data-attmsg>${S.attend ? `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ ${esc(attendSummary())}</div>${attendWhoHtml()}` : ''}</div>
      </div>` : ''}
      <div class="card fieldset" style="margin-bottom:16px">
        <div class="legend">${icon('users')} 교인 명단 가져오기</div>
        <div>디모데 등에서 내려받은 엑셀 명단을 한 번에 등록합니다. 같은 가족은 자동으로 한 세대로 묶습니다.</div>
        <button class="btn soft block" data-import>${icon('plus')} 엑셀로 가져오기</button>
      </div>
      <form class="form settings-list" id="setForm">
        <div class="card fieldset">
          <div class="legend">${icon('cross')} 교회 정보</div>
          <div class="field"><label>교회 이름</label><input class="input" name="churchName" value="${esc(s.churchName)}"></div>
          <div class="field"><label>교회 주소 (동선 출발점)</label>
            <div class="addr-line"><input class="input" name="churchAddress" value="${esc(s.churchAddress)}"><button type="button" class="btn soft" data-addr>${icon('search')} 찾기</button></div>
            <div class="tip">${s.churchLat ? '지도 좌표 확인됨' : '저장하면 지도 좌표를 자동으로 찾습니다'}</div>
          </div>
        </div>
        <div class="card fieldset">
          <div class="legend">${icon('sliders')} 선택 목록 <span class="tip">(쉼표로 구분)</span></div>
          ${ta('offices', '직분')}
          ${ta('baptisms', '세례')}
          ${ta('districts', '구역')}
          ${ta('groups', '목장 (소그룹)', `현재 인원: ${groupCounts || '-'}`)}
          ${ta('visitTypes', '심방 구분')}
          ${ta('relations', '가족 관계')}
          ${ta('statuses', '교인 상태', '‘전출’, ‘별세’는 기본 명단에서 숨겨집니다')}
        </div>
        <div class="form-actions"><button type="submit" class="btn primary">${icon('check')} 설정 저장</button></div>
      </form>` : ''}
      <div class="btn-row" style="margin-top:8px">
        <button class="btn" data-reload>${icon('refresh')} 새로 불러오기</button>
        ${DEMO ? '' : `<button class="btn danger" data-logout>${icon('logout')} 로그아웃</button>`}
      </div>
      <p class="tip" style="text-align:center;margin-top:24px">교적부 · 데이터는 교회 구글 시트에만 저장됩니다</p>`;
    $('[data-pw]', v)?.addEventListener('click', openPassword);
    // 파이어베이스: 교적·재정 권한을 한 화면(재정 → 사용자 권한 관리)에서
    $('[data-users]', v)?.addEventListener('click', () => { if (FIRE) openFinance(S.me, 'roles'); else openUsers(); });
    $$('[data-theme-pick]', v).forEach(bt => bt.addEventListener('click', () => {
      store.set('gj_theme', bt.dataset.themePick); applyTheme(bt.dataset.themePick); renderView();
    }));
    bindInstallCard(v);
    $('[data-reset]', v)?.addEventListener('click', async () => {
      if (!confirm('데모 데이터를 처음 상태로 되돌릴까요?')) return;
      Demo.reset();
      await load();
      toast('데모 데이터를 초기화했습니다');
    });
    $('[data-reload]', v).addEventListener('click', async () => { await load(); toast('최신 데이터로 불러왔습니다'); });
    $('[data-logout]', v)?.addEventListener('click', () => { if (confirm('로그아웃할까요?')) logout(); });
    const form = $('#setForm', v);
    if (!form) return;                       // 아래는 관리자 설정
    $('[data-addr]', v).addEventListener('click', () => findAddress(r => { form.churchAddress.value = r.address; }));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const fd = Object.fromEntries(new FormData(form));
      Object.keys(fd).forEach(k => { fd[k] = k === 'churchName' || k === 'churchAddress' ? fd[k].trim() : fd[k].split(/[,\n]/).map(x => x.trim()).filter(Boolean).join(','); });
      if (fd.churchAddress !== s.churchAddress) {
        fd.churchLat = ''; fd.churchLng = '';
        const g = fd.churchAddress ? await kakaoGeocode(fd.churchAddress) : null;
        if (g) { fd.churchLat = g.lat; fd.churchLng = g.lng; }
      }
      const saved = await run(() => API.call('saveSettings', { settings: fd }), '설정을 저장했습니다');
      S.settings = { ...DEFAULT_SETTINGS, ...saved };
      renderShell();
    });
    $('[data-import]', v).addEventListener('click', openImport);
    $('[data-legacyfill]', v)?.addEventListener('click', async () => {
      const todo = S.members.filter(m => !m.legacyId).sort((a, b) => String(a.regDate || '9').localeCompare(String(b.regDate || '9')) || a.name.localeCompare(b.name, 'ko'));
      if (!todo.length) return;
      const ids = nextLegacyIds(todo.length);
      if (!confirm(`ID가 없는 ${todo.length}분께 ${ids[0]}번부터 차례로 번호를 붙입니다. 계속할까요?\n(등록일이 이른 분부터, 같은 날이면 이름순)`)) return;
      busy(true);
      try {
        for (let i = 0; i < todo.length; i += 50) {
          await batch([{ op: 'upsert', table: 'members', rows: todo.slice(i, i + 50).map((m, j) => ({ ...m, legacyId: ids[i + j] })) }]);
        }
        toast(`${todo.length}분께 번호를 붙였습니다 (${ids[0]}~${ids[ids.length - 1]})`);
        renderView();
      } catch (e) { toast(e.message); }
      finally { busy(false); }
    });
    $('[data-dir]', v)?.addEventListener('click', async () => {
      if (!confirm('등록된 교인 전체의 재정용 교인 명단(이름·세대·세대주 이름·관계·기존 ID)를 만듭니다. 계속할까요?')) return;
      const box = $('[data-dirmsg]', v);
      busy(true);
      try {
        const r = await window.GyojeokFB.buildDirectory((d, n) => { box.innerHTML = `<div class="notice" style="background:var(--primary-2);color:var(--primary)">만드는 중… ${d}/${n}</div>`; });
        box.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ 재정용 교인 명단 ${r.total}명을 만들었습니다. (현재 교인 ${r.active}명 · 기존 ID 있는 분 ${r.withLegacy}명)</div>`;
        toast('재정용 교인 명단을 만들었습니다');
      } catch (e) { box.innerHTML = `<div class="notice">${esc(e.message)}</div>`; }
      finally { busy(false); }
    });
    $('[data-cards]', v)?.addEventListener('click', async () => {
      if (!confirm('등록된 교인 전체의 교인 앱용 사본(이름·작은 사진)을 만듭니다. 계속할까요?')) return;
      const box = $('[data-cardmsg]', v);
      const show = h => { box.innerHTML = h; };
      busy(true);
      try {
        const r = await window.GyojeokFB.buildAllCards((d, n) => show(`<div class="notice" style="background:var(--primary-2);color:var(--primary)">사본 만드는 중… ${d}/${n}</div>`));
        const nm = x => `${esc(x.name)}${x.status && x.status !== '재적' ? ` <span class="muted">(${esc(x.status)})</span>` : ''}`;
        show(`<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ 교인 ${r.total}명 중 사본 <b>${r.made}개</b>를 만들었습니다.<br>
            <span style="font-weight:500">${r.withMokjang ? '목장도 함께 넣었습니다.' : '목장은 넣지 못했습니다 (보안 규칙이 아직 목장을 받지 않음).'}${r.gone ? ` 이탈·전출·별세 ${r.gone}명은 제외${r.removed ? `(예전 사본 ${r.removed}개 지움)` : ''}.` : ''}</span></div>
          ${r.skipped.length ? `<details class="card-report"><summary>건너뛴 사람 ${r.skipped.length}명 (휴대폰 번호 없음·4자리 미만)</summary><div>${r.skipped.map(x => `${nm(x)} — ${esc(x.reason)}`).join('<br>')}</div></details>` : ''}
          ${r.dups.length ? `<details class="card-report" open><summary>이름·뒤 4자리가 겹친 사람 ${r.dups.reduce((n, g) => n + g.length, 0)}명 (${r.dups.length}쌍) — 사본을 만들지 않음</summary><div>${r.dups.map(g => g.map(nm).join(' · ')).join('<br>')}</div></details>` : ''}`);
        toast(`사본 ${r.made}개를 만들었습니다`);
      } catch (e) {
        show(`<div class="notice">${esc(e.message)}</div>`);
      } finally { busy(false); }
    });
    $('[data-migrate]', v)?.addEventListener('click', async () => {
      const url = $('[data-legurl]', v).value.trim(), password = $('[data-legpw]', v).value;
      const msg = $('[data-migmsg]', v);
      if (!url || !password) { toast('예전 서버 주소와 비밀번호를 넣어 주세요'); return; }
      if (!confirm('예전 구글 시트의 교적을 파이어베이스로 옮깁니다. 계속할까요?')) return;
      busy(true);
      try {
        const r = await window.GyojeokFB.migrate({ url, password, onProgress: t => { msg.innerHTML = `<div class="notice" style="background:var(--primary-2);color:var(--primary)">${esc(t)}</div>`; } });
        const done = `✔ 교인 ${r.members}명 · 세대 ${r.households} · 심방 ${r.visits} · 메모 ${r.notes}건을 옮겼습니다.`;
        await load(); go('settings');
        const m2 = $('[data-migmsg]');
        if (m2) m2.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">${esc(done)}</div>`;
        toast(done);
      } catch (e) {
        msg.innerHTML = `<div class="notice">${esc(e.message)}</div>`;
      } finally { busy(false); }
    });
    $('[data-mok]', v).addEventListener('click', async () => {
      const url = $('[data-mokurl]', v).value.trim();
      if (!url) { toast('목장 편성 시트 주소를 넣어 주세요'); $('[data-mokurl]', v).focus(); return; }
      if (url !== (S.settings.mokjangSheet || '')) {
        const saved = await run(() => API.call('saveSettings', { settings: { mokjangSheet: url } }));
        S.settings = { ...DEFAULT_SETTINGS, ...saved };
      }
      openMokjangSync();
    });
    $('[data-attmsg]', v)?.addEventListener('click', e => { const b = e.target.closest('[data-attwho]'); if (b) openMember(b.dataset.attwho); });
    $('[data-calsave]', v)?.addEventListener('click', async () => {
      const url = $('[data-calurl]', v).value.trim(), push = $('[data-calpush]', v).checked ? '1' : '0';
      const box = $('[data-calmsg]', v);
      if (url && !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url)) { toast('Apps Script 웹 앱 주소(…/exec)를 넣어 주세요'); return; }
      const saved = await run(() => API.call('saveSettings', { settings: { calendarUrl: url, calendarPush: push } }));
      S.settings = { ...DEFAULT_SETTINGS, ...saved };
      if (!url) { CH.months = {}; chSave(); box.innerHTML = '<div class="notice">연동을 껐습니다.</div>'; return; }
      box.innerHTML = '<div class="notice">연결을 확인하는 중…</div>';
      try {
        const r = await window.GyojeokFB.calRelay(url, 'ping', {});
        box.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ 연결됨: <b>${esc(r.calendar || '')}</b> 캘린더${r.canWrite ? ' (읽기·쓰기)' : ' (읽기만)'}</div>`;
        CH.months = {}; chRefresh(true);
      } catch (e) { box.innerHTML = `<div class="notice">${esc(e.message || e)}</div>`; }
    });
    $('[data-att]', v)?.addEventListener('click', async () => {
      const url = $('[data-atturl]', v).value.trim();
      const box = $('[data-attmsg]', v);
      if (!url && !DEMO) { toast('출석 시트 주소를 넣어 주세요'); $('[data-atturl]', v).focus(); return; }
      if (url !== (S.settings.attendSheet || '')) {
        const saved = await run(() => API.call('saveSettings', { settings: { attendSheet: url } }));
        S.settings = { ...DEFAULT_SETTINGS, ...saved };
      }
      try { await loadAttend(); } catch (e) { box.innerHTML = `<div class="notice">${esc(e.message)}</div>`; return; }
      const ix = attendIndex();
      const miss = [...ix.miss.entries()].sort((a, b) => b[1] - a[1]);
      box.innerHTML = `<div class="notice" style="background:var(--accent-2);color:var(--accent)">✔ ${esc(attendSummary())}</div>
        ${attendWhoHtml()}
        ${miss.length ? `<details class="card-report"><summary>교적과 맞추지 못한 이름 ${miss.length}개 (방문자·이름 다르게 적음·같은 이름 여럿)</summary><div>${miss.map(([n, c]) => `${esc(n)} <span class="muted">${c}회</span>`).join('<br>')}</div></details>` : ''}`;
      toast('출석 기록을 불러왔습니다');
    });
    $('[data-clean]', v).addEventListener('click', openCleanup);
  }

  /* ====================== 홈 화면에 추가 (앱처럼 쓰기) ====================== */
  const UA = navigator.userAgent || '';
  const IN_KAKAO = /KAKAOTALK/i.test(UA);
  const IN_APPVIEW = IN_KAKAO || /NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(UA);
  const IS_IOS = /iPhone|iPad|iPod/i.test(UA);
  const IS_SAMSUNG = /SamsungBrowser/i.test(UA);
  const STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (S.finOpen) window.GyojeokFinance?.refresh?.(); else if (S.view === 'settings') renderView(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; toast('홈 화면에 설치했습니다'); });

  function openExternal() {
    const url = location.href;
    if (IN_KAKAO) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); return; }
    if (/Android/i.test(UA)) { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; return; }
    toast('오른쪽 아래 메뉴에서 ‘Safari로 열기’를 눌러 주세요');
  }
  function showAppViewBar() {
    if (!IN_APPVIEW || $('#appviewBar')) return;
    const bar = document.createElement('div');
    bar.id = 'appviewBar';
    bar.innerHTML = `<div class="avb-in"><span>${IN_KAKAO ? '카카오톡' : '앱'} 안에서는 ‘홈 화면에 추가’가 안 됩니다.</span><button type="button">${IS_IOS ? 'Safari로' : '크롬으로'} 열기</button></div>`;
    $('button', bar).addEventListener('click', openExternal);
    document.body.prepend(bar);
  }
  function installCard() {
    if (STANDALONE) return `<div class="card fieldset" style="margin-bottom:16px"><div class="legend">${icon('check')} 앱으로 설치되어 있습니다</div><div class="tip">홈 화면의 ‘교적·재정’ 아이콘으로 여시면 됩니다.</div></div>`;
    const how = IN_APPVIEW
      ? `지금은 ${IN_KAKAO ? '카카오톡' : '다른 앱'} 안에서 열려 있어 설치할 수 없습니다. 아래 버튼으로 ${IS_IOS ? 'Safari' : '크롬'}에서 연 뒤 다시 와 주세요.`
      : IS_IOS ? 'Safari 아래쪽 <b>공유 버튼(□↑)</b> → <b>홈 화면에 추가</b> → <b>추가</b>'
      : IS_SAMSUNG ? '아래쪽 <b>≡ 메뉴</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b>'
      : '오른쪽 위 <b>⋮ 메뉴</b> → <b>홈 화면에 추가</b> (또는 <b>앱 설치</b>) → <b>설치</b>';
    return `<div class="card fieldset" style="margin-bottom:16px">
      <div class="legend">${icon('home')} 휴대폰 홈 화면에 추가</div>
      <div>${how}</div>
      ${IN_APPVIEW ? `<button class="btn primary block" data-external>${IS_IOS ? 'Safari로' : '크롬으로'} 열기</button>`
        : installPrompt ? `<button class="btn primary block" data-install>${icon('plus')} 앱으로 설치하기</button>` : ''}
      <div class="tip">설치하면 주소창 없이 앱처럼 열리고, 아이콘 이름은 ‘교적·재정’입니다.</div>
    </div>`;
  }
  function bindInstallCard(v, after) {
    $('[data-external]', v)?.addEventListener('click', openExternal);
    $('[data-install]', v)?.addEventListener('click', async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      try { await installPrompt.userChoice; } catch (e) { /* 무시 */ }
      installPrompt = null; (after || renderView)();
    });
  }

  /* ====================== 목장 앱 연동 (목장 편성 → 교적부) ====================== */
  const mokRemoved = x => !!x.removed || /삭제|제외|빠짐|이탈|탈퇴/.test(x.status || '');
  function matchMokjang(data) {
    const act = S.members.filter(m => !INACTIVE.includes(m.status));
    const byName = {};
    act.forEach(m => { const k = m.name.replace(/\s/g, ''); (byName[k] = byName[k] || []).push(m); });
    const tail = p => digits(p).slice(-8);
    const res = { change: [], same: [], onlyMok: [], ambiguous: [], notInMok: [], removedIn: [] };
    const used = new Set(), amb = new Set();
    data.members.filter(x => !mokRemoved(x)).forEach(x => {
      const nm = String(x.name).replace(/\s/g, '');
      let c = byName[nm] || [];
      if (c.length > 1 && tail(x.phone)) { const c2 = c.filter(m => tail(m.phone) && tail(m.phone) === tail(x.phone)); if (c2.length) c = c2; }
      if (!c.length) { res.onlyMok.push(x); return; }
      if (c.length > 1) { res.ambiguous.push({ x, c }); c.forEach(m => amb.add(m.id)); return; }
      const m = c[0];
      used.add(m.id);
      ((m.group || '') === (x.group || '') ? res.same : res.change).push({ m, x });
    });
    res.notInMok = act.filter(m => m.group && !used.has(m.id) && !amb.has(m.id));
    // 목장 편성에서 삭제 처리된 목장원과 이름(·연락처)이 같은, 아직 교적부에 남아 있는 분
    const removed = data.members.filter(mokRemoved);
    act.forEach(m => {
      if (used.has(m.id)) return;
      const nm = m.name.replace(/\s/g, '');
      const hit = removed.filter(x => String(x.name).replace(/\s/g, '') === nm && (!tail(x.phone) || !tail(m.phone) || tail(x.phone) === tail(m.phone)));
      if (hit.length) res.removedIn.push({ m, x: hit[0] });
    });
    return res;
  }

  function openMokjangSync() {
    let data = null, plan = null;
    const chosen = new Set(), clear = new Set();
    openSheet({
      title: '목장 편성과 맞추기',
      body: `<div data-box><div class="card empty slim"><b>목장 편성 시트를 읽는 중…</b></div></div>`,
      onMount: async el => {
        const box = $('[data-box]', el);
        try {
          data = await API.call('mokjangPull');
          S.mokData = data;
        } catch (e) {
          box.innerHTML = `<div class="notice">${esc(e.message)}</div>`;
          return;
        }
        plan = matchMokjang(data);
        plan.change.forEach(p => chosen.add(p.m.id));
        const draw = () => {
          const row = (inner, id, set) => `<label class="clean-row ${set.has(id) ? 'sel' : ''}"><input type="checkbox" data-set="${set === chosen ? 'c' : 'x'}" data-id="${esc(id)}" ${set.has(id) ? 'checked' : ''}><span class="cr-main">${inner}</span></label>`;
          const curGroups = list('groups');
          const mokGroups = data.groups.map(g => g.name);
          const sameList = curGroups.join(',') === mokGroups.join(',');
          box.innerHTML = `
            <div class="card fieldset" style="margin-bottom:12px">
              <div class="legend">${icon('users')} ${esc(data.title)}</div>
              <div class="mh-row"><div><b>${data.groups.length}</b><span>목장</span></div><div><b>${data.members.filter(x => !mokRemoved(x)).length}</b><span>목장원</span></div><div><b>${plan.same.length}</b><span>이미 같음</span></div><div><b>${plan.change.length}</b><span>다름</span></div></div>
              <div class="tip">목장 편성 시트는 읽기만 합니다. 목장 앱에는 아무 변화가 없습니다. (${esc(data.at)} 기준)</div>
            </div>

            <h2 class="sec">목장이 다른 분 <span class="count">${plan.change.length}명</span></h2>
            <div class="tip" style="margin:-6px 4px 8px">체크한 분은 교적부 목장을 목장 편성대로 바꿉니다.</div>
            <div class="card clean-list">${plan.change.map(p => row(`<b>${esc(p.m.name)}</b> <span class="muted">${esc(p.m.office || '')}</span><span class="cr-sub">교적부 ${esc(p.m.group || '없음')} → <b style="color:var(--primary)">${esc(p.x.group || '없음')}</b></span>`, p.m.id, chosen)).join('') || '<div class="muted" style="padding:14px">없습니다.</div>'}</div>

            ${plan.notInMok.length ? `<h2 class="sec">편성에 없는 분 <span class="count">${plan.notInMok.length}명</span></h2>
            <div class="tip" style="margin:-6px 4px 8px">교적부엔 목장이 있는데 목장 편성엔 없는 분입니다. 체크하면 교적부 목장을 비웁니다.</div>
            <div class="card clean-list">${plan.notInMok.map(m => row(`<b>${esc(m.name)}</b> <span class="muted">${esc(m.office || '')}</span><span class="cr-sub">교적부 목장: ${esc(m.group)}</span>`, m.id, clear)).join('')}</div>
            <button class="btn block" style="margin-top:10px" data-toclean="nomok">${icon('sliders')} 교적 정리에서 정리하기</button>` : ''}
            ${plan.removedIn.length ? `<h2 class="sec">편성에서 빠진 분 <span class="count">${plan.removedIn.length}명</span></h2>
            <div class="tip" style="margin:-6px 4px 8px">목장 앱에서 삭제 처리했지만 교적부에는 아직 교인으로 남아 있는 분입니다.</div>
            <div class="card clean-list">${plan.removedIn.slice(0, 8).map(p => `<div class="clean-row"><span class="cr-main"><b>${esc(p.m.name)}</b> <span class="muted">${esc(p.m.office || '')}</span><span class="cr-sub">${esc(p.x.reason || '빼는 사유 없음')}${p.x.removed ? ' · ' + esc(p.x.removed) : ''}</span></span></div>`).join('')}
              ${plan.removedIn.length > 8 ? `<div class="muted" style="padding:10px 14px">… 외 ${plan.removedIn.length - 8}명</div>` : ''}</div>
            <button class="btn block" style="margin-top:10px" data-toclean="mokout">${icon('sliders')} 교적 정리에서 정리하기</button>` : ''}

            ${plan.ambiguous.length ? `<h2 class="sec">같은 이름이 여럿 <span class="count">${plan.ambiguous.length}명</span></h2>
            <div class="card clean-list">${plan.ambiguous.map(a => `<div class="clean-row"><span class="cr-main"><b>${esc(a.x.name)}</b> → 편성 ${esc(a.x.group)}<span class="cr-sub">교적부에 같은 이름 ${a.c.length}명 · 연락처로 구분이 안 됩니다. 그분 교적에서 직접 고쳐 주세요.</span></span></div>`).join('')}</div>` : ''}

            ${plan.onlyMok.length ? `<h2 class="sec">편성에만 있는 분 <span class="count">${plan.onlyMok.length}명</span></h2>
            <div class="tip" style="margin:-6px 4px 8px">교적부에 없는 이름입니다. 새가족이거나 이름이 다르게 적힌 경우입니다.</div>
            <div class="card clean-list">${plan.onlyMok.map(x => `<div class="clean-row"><span class="cr-main"><b>${esc(x.name)}</b> <span class="muted">${esc(x.kind || '')}</span><span class="cr-sub">${esc(x.group || '목장 없음')}</span></span></div>`).join('')}</div>` : ''}

            <div class="card fieldset" style="margin-top:16px">
              <label class="check-line"><input type="checkbox" data-glist ${sameList ? 'disabled' : 'checked'}> 목장 목록도 맞추기 (${mokGroups.length}개${sameList ? ', 이미 같음' : ''})</label>
            </div>
            <div class="form-actions"><button class="btn primary" data-apply>${icon('check')} 맞추기 (${chosen.size + clear.size}명)</button></div>`;
          $$('[data-set]', box).forEach(cb => cb.addEventListener('change', () => {
            const set = cb.dataset.set === 'c' ? chosen : clear;
            cb.checked ? set.add(cb.dataset.id) : set.delete(cb.dataset.id);
            draw();
          }));
          $$('[data-toclean]', box).forEach(b => b.addEventListener('click', () => openCleanup(b.dataset.toclean)));
          $('[data-apply]', box).addEventListener('click', async () => {
            const rows = [];
            plan.change.forEach(p => { if (chosen.has(p.m.id)) rows.push({ ...p.m, group: p.x.group }); });
            plan.notInMok.forEach(m => { if (clear.has(m.id)) rows.push({ ...m, group: '' }); });
            const glist = $('[data-glist]', box);
            const doList = glist && glist.checked && !glist.disabled;
            if (!rows.length && !doList) { toast('바꿀 것이 없습니다'); return; }
            if (!confirm(`${rows.length}명의 목장을 맞춥니다${doList ? '. 목장 목록도 편성 시트대로 바꿉니다' : ''}. 계속할까요?`)) return;
            await run(async () => {
              for (let i = 0; i < rows.length; i += 80) await batch([{ op: 'upsert', table: 'members', rows: rows.slice(i, i + 80) }]);
              if (doList) {
                const extra = [...new Set(S.members.map(m => m.group).filter(g => g && !mokGroups.includes(g)))];
                const saved = await API.call('saveSettings', { settings: { groups: mokGroups.concat(extra).join(',') } });
                S.settings = { ...DEFAULT_SETTINGS, ...saved };
              }
            }, `${rows.length}명의 목장을 맞췄습니다`);
            plan = matchMokjang(data); chosen.clear(); clear.clear();
            plan.change.forEach(p => chosen.add(p.m.id));
            refreshAll(); draw();
          });
        };
        draw();
      }
    });
  }

  /* ====================== 사용자·권한 ====================== */
  function openUsers() {
    openSheet({
      title: '사용자 관리',
      body: `<div class="card fieldset" style="margin-bottom:12px">
          <div class="tip" style="font-size:.95rem">교역자실에서 함께 쓸 분을 등록합니다. <b>메모와 심방 일정은 각자 본인 것만</b> 보입니다.
          (관리자는 ‘전체 교역자’ 심방을 볼 수 있지만, 남의 메모는 관리자도 볼 수 없습니다)</div>
          <div class="role-help"><b>관리자</b> 모든 기능·사용자 관리 · <b>교역자</b> 교적 보기·수정 · <b>보기 전용</b> 교적 보기만</div>
        </div>
        <div class="card user-list" data-list></div>
        <div class="form-actions"><button class="btn primary" data-add>${icon('plus')} 사용자 추가</button></div>`,
      refresh: e => draw(e.el),
      onMount: el => { $('[data-add]', el).addEventListener('click', () => openUserForm()); draw(el); }
    });
    function draw(el) {
      const users = S.users.length ? S.users : [{ id: 'owner', loginId: '', name: S.me.name, role: 'admin', active: '1' }];
      $('[data-list]', el).innerHTML = users.map(u => `<button class="user-row ${u.active === '0' ? 'off' : ''}" data-uid="${esc(u.id)}">
          <div class="avatar">${esc((u.name || '?')[0])}</div>
          <div class="ur-main"><b>${esc(u.name)}</b> ${u.id === S.me.id ? '<span class="badge green">나</span>' : ''}
            <span class="ur-sub">${u.id === 'owner' ? '아이디 없음 · 비밀번호로 로그인' : (FIRE ? '' : '아이디 ') + esc(u.loginId)}${u.active === '0' ? ' · 사용 중지' : ''}</span></div>
          <span class="badge ${u.role === 'admin' ? '' : u.role === 'staff' ? 'green' : 'gray'}">${ROLES[u.role] || u.role}</span>
        </button>`).join('');
      $$('[data-uid]', el).forEach(b => b.addEventListener('click', () => {
        if (b.dataset.uid === 'owner' || (FIRE && b.dataset.uid === S.me.id)) {
          if (FIRE) { toast('담임(관리자) 본인 계정입니다'); return; } toast('담임(관리자) 계정은 ‘비밀번호 변경’에서 비밀번호만 바꿉니다'); return; }
        openUserForm(S.users.find(u => u.id === b.dataset.uid));
      }));
    }
  }

  function openUserForm(u) {
    const isNew = !u;
    u = u || { name: '', loginId: '', role: 'staff', active: '1' };
    openSheet({
      title: isNew ? '사용자 추가' : `${u.name} 정보`,
      body: `<form class="form" id="userForm" autocomplete="off">
        <div class="card fieldset">
          <div class="grid2">
            <div class="field"><label>이름 <span class="req">*</span></label><input class="input" name="name" value="${esc(u.name)}" placeholder="예: 김은혜 전도사"></div>
            <div class="field"><label>${FIRE ? '구글 이메일' : '아이디'} <span class="req">*</span></label><input class="input" name="loginId" value="${esc(u.loginId)}" placeholder="${FIRE ? 'name@gmail.com' : '영문·숫자 (예: kim)'}" autocapitalize="none" spellcheck="false" ${FIRE ? 'type="email"' : ''}></div>
          </div>
          <div class="field"><label>권한</label>
            <div class="seg">${Object.entries(ROLES).map(([k, l]) => `<label><input type="radio" name="role" value="${k}" ${u.role === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
          </div>
          ${FIRE ? `<div class="notice" style="margin:0">구글 로그인을 쓰므로 비밀번호는 없습니다. <b>파이어베이스 보안 규칙의 이메일 목록</b>에도 이 이메일을 추가해야 들어올 수 있습니다.</div>` : ''}
          <div class="field" ${FIRE ? 'hidden' : ''}><label>${isNew ? '처음 비밀번호' : '비밀번호 새로 정하기'} ${isNew ? '<span class="req">*</span>' : ''}</label>
            <input class="input" name="password" type="text" placeholder="${isNew ? '4자 이상' : '비워 두면 그대로'}" autocomplete="new-password">
            <div class="tip">처음 비밀번호를 그분께 알려 드리고, 로그인 후 ‘설정 → 비밀번호 변경’에서 바꾸게 하세요.</div>
          </div>
          ${isNew ? '' : `<label class="check-line"><input type="checkbox" name="off" ${u.active === '0' ? 'checked' : ''}> 사용 중지 (로그인 못 하게)</label>`}
        </div>
        <div class="form-actions"><button type="submit" class="btn primary">${icon('check')} 저장하기</button></div>
      </form>`,
      onMount: el => {
        const f = $('#userForm', el);
        f.addEventListener('submit', async e => {
          e.preventDefault();
          const data = { id: u.id, name: f.name.value.trim(), loginId: f.loginId.value.trim(), role: f.role.value, active: f.off && f.off.checked ? '0' : '1', password: f.password.value };
          const saved = await run(() => API.call('saveUser', { user: data }), '저장했습니다');
          const i = S.users.findIndex(x => x.id === saved.id);
          if (i >= 0) S.users[i] = saved; else S.users.push(saved);
          if (!FIRE && !S.users.some(x => x.id === 'owner')) S.users.unshift({ id: 'owner', loginId: '', name: S.me.id === 'owner' ? S.me.name : '담임목사', role: 'admin', active: '1' });
          refreshAll();
          closeSheet();
        });
      }
    });
  }

  function openPassword() {
    openSheet({
      title: '비밀번호 변경',
      body: `<form class="form" id="pwForm">
        <div class="card fieldset">
          <div class="field"><label>지금 비밀번호</label><input class="input" type="password" name="old" autocomplete="current-password" required></div>
          <div class="field"><label>새 비밀번호 (${FIRE ? 6 : 4}자 이상)</label><input class="input" type="password" name="n1" autocomplete="new-password" required></div>
          <div class="field"><label>새 비밀번호 한 번 더</label><input class="input" type="password" name="n2" autocomplete="new-password" required></div>
        </div>
        <div class="form-actions"><button type="submit" class="btn primary">${icon('check')} 바꾸기</button></div>
      </form>`,
      onMount: el => {
        const f = $('#pwForm', el);
        f.addEventListener('submit', async e => {
          e.preventDefault();
          if (f.n1.value !== f.n2.value) { toast('새 비밀번호가 서로 다릅니다'); return; }
          if (f.n1.value.length < (FIRE ? 6 : 4)) { toast(`새 비밀번호는 ${FIRE ? 6 : 4}자 이상으로 정해 주세요`); return; }
          await run(() => API.call('changePassword', { oldPassword: f.old.value, newPassword: f.n1.value }), '비밀번호를 바꿨습니다');
          closeSheet();
        });
      }
    });
  }

  /* ---------- 화면 테마 (기기마다 저장) ---------- */
  const THEMES = [['navy', '기본', '#24477a'], ['forest', '숲', '#2f6b4f'], ['wine', '와인', '#7a2f45'], ['dark', '어두운 화면', '#1c222c']];
  function applyTheme(t) {
    const th = THEMES.some(x => x[0] === t) ? t : 'navy';
    document.documentElement.dataset.theme = th;
    const meta = $('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', th === 'dark' ? '#151a22' : THEMES.find(x => x[0] === th)[2]);
  }
  applyTheme(store.get('gj_theme'));
  function themeCard() {
    const cur = document.documentElement.dataset.theme || 'navy';
    return `<div class="card fieldset" style="margin-bottom:16px">
      <div class="legend">${icon('sliders')} 화면 테마</div>
      <div class="theme-grid">${THEMES.map(([k, l, c]) => `<button class="theme-btn ${cur === k ? 'on' : ''}" data-theme-pick="${k}">
        <span class="sw" style="background:${c}"></span><span>${l}</span></button>`).join('')}</div>
      <div class="tip">테마는 이 기기에만 적용됩니다.</div>
    </div>`;
  }

  /* ====================== 재정 (finance.js 를 필요할 때만 불러옴) ====================== */
  function loadAsset(tag, attrs) {
    return new Promise((res, rej) => {
      const el = document.createElement(tag);
      Object.assign(el, attrs);
      el.onload = res; el.onerror = () => rej(new Error('재정 화면 파일을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'));
      document.head.appendChild(el);
    });
  }
  async function openFinance(me, view) {
    busy(true);
    try {
      if (!window.GyojeokFinance) {
        const v = (document.querySelector('script[src^="app.js"]')?.getAttribute('src').split('?v=')[1]) || '1';
        await Promise.all([loadAsset('link', { rel: 'stylesheet', href: 'finance.css?v=' + v }), loadAsset('script', { src: 'finance.js?v=' + v })]);
      }
      while (stack.length) popSheet();
      S.finOpen = true;
      window.GyojeokFinance.start({
        me: me || S.me, view: view || '',
        churchName: (S.settings && S.settings.churchName) || CFG.CHURCH_NAME || '',
        fb: window.GyojeokFB,
        ui: { esc, toast, busy, icon, installCard, bindInstallCard,
          readGrids: async file => { await loadXLSX(); const wb = await readWorkbook(file); return wb.grids || wb.SheetNames.map(n => window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' })); } },
        onBack: me && me.financeOnly ? null : () => { S.finOpen = false; renderShell(); },
        onLogout: () => { S.finOpen = false; logout(); }
      });
    } catch (e) { toast(e.message); }
    finally { busy(false); }
  }

  /* ====================== 로그인 · 시작 ====================== */
  function showLogin(msg = '') {
    if (FIRE) {
      $('#root').innerHTML = `
        <div class="login"><div class="card" id="loginForm">
          <div class="logo">${icon('users')}</div>
          <h1>${esc(CFG.CHURCH_NAME || '교적·재정 관리')}</h1>
          <p class="login-sub">교적·재정 관리</p>
          <p>담임목사님께 받은 아이디 또는 구글 계정으로 들어갑니다<br><span class="tip">교역자는 교적과 재정, 재정부는 재정만 열립니다</span></p>
          <div class="err">${esc(msg)}</div>
          <form data-idform autocomplete="on">
            <input class="input" name="lid" placeholder="아이디 (예: 김재원)" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(store.get('gj_lid') || '')}">
            <input class="input" type="password" name="pw" placeholder="비밀번호" autocomplete="current-password">
            <button class="btn primary block" type="submit">아이디로 로그인</button>
          </form>
          <div class="tip" style="margin:14px 0 8px;text-align:center">또는</div>
          <button class="btn block google-btn" data-google><span class="g">G</span> Google 계정으로 로그인</button>
          <div class="tip" style="margin-top:10px">한 번 로그인하면 이 기기에서는 다음부터 바로 들어가집니다. 여럿이 쓰는 컴퓨터에서는 다 쓰고 꼭 로그아웃하세요.</div>
        </div></div>`;
      const idf = $('[data-idform]');
      idf.addEventListener('submit', async e => {
        e.preventDefault();
        busy(true);
        try { await window.GyojeokFB.signInId(idf.lid.value, idf.pw.value); store.set('gj_lid', idf.lid.value.trim()); await load(); }
        catch (err) { $('.err').textContent = err.message; }
        finally { busy(false); }
      });
      $('[data-google]').addEventListener('click', async () => {
        busy(true);
        try { await window.GyojeokFB.signIn(); await load(); }
        catch (err) { $('.err').textContent = err.message; }
        finally { busy(false); }
      });
      return;
    }
    $('#root').innerHTML = `
      <div class="login"><form class="card" id="loginForm">
        <div class="logo">${icon('users')}</div>
        <h1>${esc(CFG.CHURCH_NAME || '교적부')}</h1>
        <p>아이디와 비밀번호를 입력하세요</p>
        <input class="input" name="lid" placeholder="아이디" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(store.get('gj_lid') || '')}">
        <input class="input" type="password" name="pw" placeholder="비밀번호" autocomplete="current-password" required>
        <div class="tip" style="margin:-4px 0 10px">담임목사(관리자)는 아이디를 비우고 비밀번호만 넣으세요</div>
        <div class="err">${esc(msg)}</div>
        <button class="btn primary block" type="submit">들어가기</button>
      </form></div>`;
    const f = $('#loginForm');
    (f.lid.value ? f.pw : f.lid).focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      busy(true);
      try {
        const r = await API.call('login', { loginId: f.lid.value.trim(), password: f.pw.value });
        store.set('gj_lid', f.lid.value.trim());
        S.token = r.token;
        store.set('gj_token', r.token);
        await load();
      } catch (err) {
        $('.err', f).textContent = err.message;
      } finally { busy(false); }
    });
  }

  function logout(silent) {
    S.view = 'home';
    // 이 기기에 저장해 둔 재정 기록 지우기 (공용 컴퓨터 대비)
    try { if (window.GyojeokFinance && window.GyojeokFinance.clearCache) window.GyojeokFinance.clearCache(); else indexedDB.deleteDatabase('gj-fin-cache'); } catch (e) { /* 무시 */ }
    if (FIRE) window.GyojeokFB.signOut().catch(() => {});
    else if (!silent && S.token) API.call('logout').catch(() => {});
    S.token = null;
    store.del('gj_token');
    S.households = []; S.members = []; S.visits = []; S.notes = [];
    while (stack.length) popSheet();
    showLogin(silent ? '로그인 시간이 지났습니다. 다시 로그인해 주세요.' : '');
  }

  async function load() {
    busy(true);
    try {
      const d = await API.call('bootstrap');
      if (d.me && d.me.needsSetup) { showSetup(d.me); return; }
      if (d.me && d.me.financeOnly) { S.me = d.me; await openFinance(d.me); return; }   // 재정부: 재정만
      S.settings = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
      Object.keys(S.settings).forEach(k => { if (S.settings[k] === '' && DEFAULT_SETTINGS[k] && /s$/.test(k)) S.settings[k] = DEFAULT_SETTINGS[k]; });
      S.households = d.households || [];
      S.members = d.members || [];
      S.visits = d.visits || [];
      S.notes = d.notes || [];
      S.notesOk = Array.isArray(d.notes);
      S.me = d.me || { id: 'owner', name: '관리자', role: 'admin' };      // 예전 서버는 관리자로
      S.users = d.users || [];
      renderShell();
    } catch (e) {
      if (FIRE) { showLogin(e.message); return; }
      if (S.token || DEMO) $('#root').innerHTML = `<div class="empty" style="padding-top:30vh"><b>데이터를 불러오지 못했습니다</b>${esc(e.message)}<br><br><button class="btn primary" onclick="location.reload()">다시 시도</button></div>`;
    } finally { busy(false); }
  }

  function showSetup(me) {
    $('#root').innerHTML = `
      <div class="login"><form class="card" id="setupForm">
        <div class="logo">${icon('check')}</div>
        <h1>처음 사용 설정</h1>
        <p>${esc(me.email)} 계정을 교적·재정 관리의 <b>관리자</b>로 등록합니다.</p>
        <input class="input" name="nm" placeholder="표시할 이름 (예: 담임목사)" value="담임목사" required>
        <div class="err"></div>
        <button class="btn primary block" type="submit">관리자로 등록하고 시작</button>
        <button class="btn block" type="button" data-out style="margin-top:8px">다른 계정으로 로그인</button>
      </form></div>`;
    const f = $('#setupForm');
    $('[data-out]', f).addEventListener('click', () => logout());
    f.addEventListener('submit', async e => {
      e.preventDefault();
      busy(true);
      try { await window.GyojeokFB.claimOwner(f.nm.value.trim()); await load(); }
      catch (err) { $('.err', f).textContent = err.message; }
      finally { busy(false); }
    });
  }

  async function start() {
    showAppViewBar();
    if (FIRE) {
      try {
        const u = await window.GyojeokFB.ready();
        if (u) load(); else showLogin(window.GyojeokFB.loginError ? window.GyojeokFB.loginError() : '');
      } catch (e) { showLogin('파이어베이스에 연결하지 못했습니다: ' + e.message); }
      return;
    }
    if (DEMO || S.token) load(); else showLogin();
  }
  start();
})();
