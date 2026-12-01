/**
 * 교적부 — Google Apps Script 서버
 * ------------------------------------------------------------
 * 이 파일은 교인 데이터가 저장된 구글 시트에 붙여 넣어 사용합니다.
 * (시트 메뉴: 확장 프로그램 → Apps Script)
 *
 * 1) 이 코드를 붙여 넣고 저장
 * 2) 상단에서 함수 'setup' 선택 → 실행 (시트 4개가 자동 생성됨, 권한 허용)
 * 3) 프로젝트 설정(톱니바퀴) → 스크립트 속성 → APP_PASSWORD 추가 (앱 로그인 비밀번호)
 *    (선택) CALENDAR_ID  : 심방 일정을 구글 캘린더에도 등록하려면 캘린더 ID
 *    (선택) GROUPS_KEY   : 다른 앱(목장관리 등)에서 목장 명단을 읽어 갈 때 쓰는 열쇠
 * 4) 배포 → 새 배포 → 유형: 웹 앱 / 실행: 나 / 액세스 권한: 모든 사용자 → 배포
 * 5) 나온 웹 앱 URL을 config.js 의 API_URL 에 붙여 넣기
 */

const TABLES = {
  households: {
    sheet: '세대',
    cols: [
      ['id', '세대ID'], ['name', '세대명'], ['zip', '우편번호'], ['address', '도로명주소'],
      ['addressDetail', '상세주소'], ['homePhone', '집전화'], ['lat', '위도'], ['lng', '경도'],
      ['memo', '메모'], ['updated', '수정일시']
    ]
  },
  members: {
    sheet: '교인',
    cols: [
      ['id', '교인ID'], ['householdId', '세대ID'], ['name', '이름'], ['relation', '관계'],
      ['gender', '성별'], ['birth', '생년월일'], ['phone', '휴대폰'], ['office', '직분'],
      ['baptism', '세례'], ['district', '구역'], ['group', '목장'], ['regDate', '등록일'],
      ['status', '상태'], ['memo', '메모'], ['updated', '수정일시']
    ]
  },
  visits: {
    sheet: '심방',
    cols: [
      ['id', '심방ID'], ['date', '날짜'], ['time', '시간'], ['type', '구분'],
      ['householdId', '세대ID'], ['memberIds', '대상교인ID'], ['title', '대상'],
      ['place', '장소'], ['pastor', '담당'], ['status', '상태'], ['note', '기록'],
      ['prayer', '기도제목'], ['calEventId', '캘린더ID'], ['owner', '작성자'], ['updated', '수정일시']
    ]
  },
  notes: {
    sheet: '메모',
    cols: [
      ['id', '메모ID'], ['date', '날짜'], ['kind', '구분'], ['text', '내용'],
      ['done', '완료'], ['pinned', '고정'], ['owner', '작성자'], ['updated', '수정일시']
    ]
  },
  users: {
    sheet: '사용자',
    cols: [
      ['id', '사용자ID'], ['loginId', '아이디'], ['name', '이름'], ['role', '권한'],
      ['pwHash', '비밀번호(암호화)'], ['active', '사용'], ['updated', '수정일시']
    ]
  }
};
// 권한: admin(관리자) · staff(교역자) · viewer(보기 전용)
const OWNER = { id: 'owner', loginId: '', role: 'admin' };

const SETTINGS_SHEET = '설정';
const SETTINGS = [
  ['churchName', '교회이름', '우리교회'],
  ['churchAddress', '교회주소', ''],
  ['churchLat', '교회위도', ''],
  ['churchLng', '교회경도', ''],
  ['offices', '직분목록', '목사,전도사,장로,권사,안수집사,집사,서리집사,성도'],
  ['baptisms', '세례목록', '세례,입교,유아세례,학습,미세례'],
  ['districts', '구역목록', '1구역,2구역,3구역'],
  ['groups', '목장목록', '1목장,2목장,3목장'],
  ['relations', '관계목록', '세대주,배우자,자녀,부모,형제자매,손자녀,기타'],
  ['statuses', '상태목록', '재적,새가족,장기결석,이탈,전출,별세'],
  ['visitTypes', '심방구분', '가정심방,대심방,병원심방,상담,전화심방,새가족심방'],
  ['mokjangSheet', '목장편성시트', '']
];

/* ---------------- 최초 설정 ---------------- */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABLES).forEach(function (key) {
    const t = TABLES[key];
    let sh = ss.getSheetByName(t.sheet);
    if (!sh) sh = ss.insertSheet(t.sheet);
    const headers = t.cols.map(function (c) { return c[1]; });
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground('#e8eef7');
    sh.setFrozenRows(1);
    // 전화번호 앞자리 0, 날짜가 자동 변환되지 않도록 전체를 '일반 텍스트'로
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
  });

  let st = ss.getSheetByName(SETTINGS_SHEET);
  if (!st) st = ss.insertSheet(SETTINGS_SHEET, 0);
  const existing = readSettings_();
  const rows = [['항목', '값']].concat(SETTINGS.map(function (s) {
    return [s[1], existing[s[0]] !== undefined ? existing[s[0]] : s[2]];
  }));
  st.clear();
  st.getRange(1, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
  st.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#e8eef7');
  st.setColumnWidth(1, 140);
  st.setColumnWidth(2, 520);

  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('시트1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);

  // Maps(주소→좌표) 권한을 미리 받아 두기 위해 한 번 호출
  try { Maps.newGeocoder(); } catch (e) {}

  Logger.log('설정 완료. 프로젝트 설정 → 스크립트 속성에 APP_PASSWORD 를 추가하세요.');
}

/* ---------------- 요청 처리 ---------------- */

function doGet() {
  return json_({ ok: true, data: '교적부 서버가 동작 중입니다.' });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: '잘못된 요청입니다.' });
  }
  try {
    const action = req.action;
    if (action === 'login') return json_({ ok: true, data: login_(req.loginId, req.password) });
    if (action === 'groups' && validGroupsKey_(req.key)) return json_({ ok: true, data: groups_() });
    const me = session_(req.token);
    if (!me) return json_({ ok: false, error: 'AUTH' });

    switch (action) {
      case 'bootstrap': return json_({ ok: true, data: bootstrap_(me) });
      case 'batch': return json_({ ok: true, data: withLock_(function () { return batch_(req.ops || [], me); }) });
      case 'saveSettings': need_(me, 'admin'); return json_({ ok: true, data: withLock_(function () { return saveSettings_(req.settings || {}); }) });
      case 'saveUser': need_(me, 'admin'); return json_({ ok: true, data: withLock_(function () { return saveUser_(req.user || {}); }) });
      case 'fetchImage': need_(me, 'staff'); return json_({ ok: true, data: fetchImage_(req.url) });
      case 'mokjangPull': need_(me, 'admin'); return json_({ ok: true, data: mokjangPull_() });
      case 'changePassword': return json_({ ok: true, data: withLock_(function () { return changePassword_(me, req.oldPassword, req.newPassword); }) });
      case 'geocode': return json_({ ok: true, data: geocode_(req.address) });
      case 'groups': return json_({ ok: true, data: groups_() });
      case 'logout': CacheService.getScriptCache().remove('tk_' + req.token); return json_({ ok: true, data: true });
      default: return json_({ ok: false, error: '알 수 없는 요청: ' + action });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------------- 로그인 ---------------- */

function hash_(loginId, password) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'gyojeok|' + String(loginId).toLowerCase() + '|' + String(password), Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function ownerName_() {
  return PropertiesService.getScriptProperties().getProperty('OWNER_NAME') || '담임목사';
}

function login_(loginId, password) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('login_fails') || 0);
  if (fails >= 10) throw new Error('로그인 시도가 너무 많습니다. 10분 뒤에 다시 시도해 주세요.');
  const id = String(loginId || '').trim().toLowerCase();
  let me = null;
  if (!id) {
    // 아이디 없이 비밀번호만: 관리자(담임) 계정
    const real = PropertiesService.getScriptProperties().getProperty('APP_PASSWORD');
    if (!real) throw new Error('서버에 비밀번호(APP_PASSWORD)가 설정되지 않았습니다.');
    if (String(password || '') === real) me = { id: OWNER.id, name: ownerName_(), role: 'admin' };
  } else {
    const u = readTable_('users').filter(function (x) { return String(x.loginId).toLowerCase() === id; })[0];
    if (u && u.active !== '0' && u.pwHash && u.pwHash === hash_(id, password)) me = { id: u.id, name: u.name, role: u.role || 'viewer' };
  }
  if (!me) {
    cache.put('login_fails', String(fails + 1), 600);
    throw new Error(id ? '아이디 또는 비밀번호가 맞지 않습니다.' : '비밀번호가 맞지 않습니다.');
  }
  const token = Utilities.getUuid().replace(/-/g, '');
  cache.put('tk_' + token, JSON.stringify(me), 21600); // 6시간
  return { token: token, me: me };
}

function session_(token) {
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  const v = cache.get('tk_' + token);
  if (!v) return null;
  cache.put('tk_' + token, v, 21600); // 사용할 때마다 연장
  let me;
  try { me = JSON.parse(v); } catch (e) { me = null; }
  if (!me || !me.id) me = { id: OWNER.id, name: ownerName_(), role: 'admin' };   // 예전 방식 토큰
  if (me.id !== OWNER.id) {
    // 사용 중지·권한 변경을 바로 반영
    const u = readTable_('users').filter(function (x) { return x.id === me.id; })[0];
    if (!u || u.active === '0') { cache.remove('tk_' + token); return null; }
    me = { id: u.id, name: u.name, role: u.role || 'viewer' };
  }
  return me;
}

function need_(me, role) {
  const rank = { viewer: 0, staff: 1, admin: 2 };
  if ((rank[me.role] || 0) < rank[role]) throw new Error('이 일을 할 권한이 없습니다.');
}

// 작성자 확인: 비어 있으면 담임(owner) 것으로 본다
function ownerOf_(row) { return row && row.owner ? row.owner : OWNER.id; }

function saveUser_(u) {
  const loginId = String(u.loginId || '').trim().toLowerCase();
  if (!u.name || !loginId) throw new Error('이름과 아이디를 적어 주세요.');
  if (!/^[a-z0-9._-]{2,20}$/.test(loginId)) throw new Error('아이디는 영문 소문자·숫자 2~20자로 적어 주세요.');
  const all = readTable_('users');
  if (all.some(function (x) { return String(x.loginId).toLowerCase() === loginId && x.id !== u.id; })) throw new Error('이미 쓰는 아이디입니다.');
  const cur = all.filter(function (x) { return x.id === u.id; })[0] || {};
  const row = {
    id: u.id || ('U' + Utilities.getUuid().slice(0, 8)),
    loginId: loginId, name: String(u.name).trim(),
    role: ['admin', 'staff', 'viewer'].indexOf(u.role) >= 0 ? u.role : 'staff',
    active: u.active === '0' ? '0' : '1',
    pwHash: u.password ? hash_(loginId, u.password) : (cur.loginId && String(cur.loginId).toLowerCase() !== loginId ? '' : cur.pwHash || '')
  };
  if (!row.pwHash) throw new Error('처음 등록하거나 아이디를 바꿀 때는 비밀번호를 정해 주세요.');
  if (u.password && String(u.password).length < 4) throw new Error('비밀번호는 4자 이상으로 정해 주세요.');
  const saved = upsert_('users', [row])[0];
  return publicUser_(saved);
}

function publicUser_(u) { return { id: u.id, loginId: u.loginId, name: u.name, role: u.role, active: u.active }; }

function changePassword_(me, oldPw, newPw) {
  if (!newPw || String(newPw).length < 4) throw new Error('새 비밀번호는 4자 이상으로 정해 주세요.');
  if (me.id === OWNER.id) {
    const props = PropertiesService.getScriptProperties();
    if (String(oldPw) !== props.getProperty('APP_PASSWORD')) throw new Error('지금 비밀번호가 맞지 않습니다.');
    props.setProperty('APP_PASSWORD', String(newPw));
    return true;
  }
  const u = readTable_('users').filter(function (x) { return x.id === me.id; })[0];
  if (!u || u.pwHash !== hash_(u.loginId, oldPw)) throw new Error('지금 비밀번호가 맞지 않습니다.');
  upsert_('users', [{ id: u.id, pwHash: hash_(u.loginId, newPw) }]);
  return true;
}

function validGroupsKey_(key) {
  const real = PropertiesService.getScriptProperties().getProperty('GROUPS_KEY');
  return !!(real && key && key === real);
}

/* ---------------- 읽기 ---------------- */

function sheetOf_(table) {
  const t = TABLES[table];
  if (!t) throw new Error('알 수 없는 표: ' + table);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(t.sheet);
  if (!sh) {
    // 새 버전에서 추가된 표(예: 메모)는 처음 쓸 때 자동으로 만든다
    sh = ss.insertSheet(t.sheet);
    const headers = t.cols.map(function (c) { return c[1]; });
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#e8eef7');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
  }
  return sh;
}

function headerMap_(sh, table) {
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  const map = {};
  let width = lastCol;
  TABLES[table].cols.forEach(function (c) {
    const idx = headers.indexOf(c[1]);
    if (idx >= 0) map[c[0]] = idx;
  });
  if (map.id === undefined) throw new Error("'" + TABLES[table].sheet + "' 시트 첫 줄 머리글이 바뀌었습니다.");
  TABLES[table].cols.forEach(function (c) {
    if (map[c[0]] !== undefined) return;
    sh.getRange(1, width + 1).setValue(c[1]).setFontWeight('bold').setBackground('#e8eef7');
    sh.getRange(1, width + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    map[c[0]] = width;
    width++;
  });
  return { map: map, width: width };
}

function readTable_(table) {
  const sh = sheetOf_(table);
  const hm = headerMap_(sh, table);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, hm.width).getDisplayValues();
  const out = [];
  values.forEach(function (row) {
    const obj = {};
    Object.keys(hm.map).forEach(function (k) { obj[k] = row[hm.map[k]]; });
    if (obj.id) out.push(obj);
  });
  return out;
}

function readSettings_() {
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
  const out = {};
  if (!st || st.getLastRow() < 2) return out;
  const rows = st.getRange(2, 1, st.getLastRow() - 1, 2).getDisplayValues();
  const byLabel = {};
  rows.forEach(function (r) { byLabel[r[0]] = r[1]; });
  SETTINGS.forEach(function (s) { if (byLabel[s[1]] !== undefined) out[s[0]] = byLabel[s[1]]; });
  return out;
}

function bootstrap_(me) {
  const users = readTable_('users');
  const names = {};
  names[OWNER.id] = ownerName_();
  users.forEach(function (u) { names[u.id] = u.name; });
  // 심방: 본인 것 (관리자는 전체), 메모: 본인 것만 (관리자도 남의 메모는 못 봄)
  const visits = readTable_('visits').filter(function (v) { return me.role === 'admin' || ownerOf_(v) === me.id; })
    .map(function (v) { v.ownerName = names[ownerOf_(v)] || ''; return v; });
  const notes = readTable_('notes').filter(function (n) { return ownerOf_(n) === me.id; });
  return {
    me: me,
    settings: readSettings_(),
    households: readTable_('households'),
    members: readTable_('members'),
    visits: visits,
    notes: notes,
    users: me.role === 'admin' ? [publicUser_({ id: OWNER.id, loginId: '', name: ownerName_(), role: 'admin', active: '1' })].concat(users.map(publicUser_)) : []
  };
}

/* ---------------- 쓰기 ---------------- */

function batch_(ops, me) {
  const out = { households: [], members: [], visits: [], notes: [] };
  ops.forEach(function (op) {
    if (['households', 'members', 'visits', 'notes'].indexOf(op.table) < 0) throw new Error('이 표는 바꿀 수 없습니다: ' + op.table);
    if (op.table === 'households' || op.table === 'members') need_(me, 'staff');
    if (op.table === 'visits' || op.table === 'notes') {
      // 남의 심방은 관리자만, 남의 메모는 아무도 고칠 수 없음
      const cur = {};
      readTable_(op.table).forEach(function (r) { cur[r.id] = r; });
      const ids = op.op === 'remove' ? (op.ids || []) : (op.rows || []).map(function (r) { return r.id; });
      ids.forEach(function (id) {
        if (!cur[id]) return;
        const owner = ownerOf_(cur[id]);
        if (owner !== me.id && !(op.table === 'visits' && me.role === 'admin')) throw new Error('다른 사람의 ' + (op.table === 'notes' ? '메모는' : '심방은') + ' 고칠 수 없습니다.');
      });
      if (op.op === 'upsert') op.rows = (op.rows || []).map(function (r) {
        r.owner = cur[r.id] ? ownerOf_(cur[r.id]) : me.id;
        delete r.ownerName;
        return r;
      });
    }
    if (op.op === 'upsert') {
      let rows = op.rows || [];
      if (op.table === 'households') rows = rows.map(fillCoords_);
      if (op.table === 'visits') rows = rows.map(syncCalendar_);
      out[op.table] = out[op.table].concat(upsert_(op.table, rows));
    } else if (op.op === 'remove') {
      if (op.table === 'visits') removeCalendarEvents_(op.ids || []);
      remove_(op.table, op.ids || []);
    }
  });
  return out;
}

function upsert_(table, rows) {
  if (!rows.length) return [];
  const sh = sheetOf_(table);
  const hm = headerMap_(sh, table);
  const last = sh.getLastRow();
  const ids = last >= 2 ? sh.getRange(2, hm.map.id + 1, last - 1, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const appended = [];
  const saved = [];

  rows.forEach(function (r) {
    if (!r.id) throw new Error('ID 없는 행은 저장할 수 없습니다.');
    r.updated = now;
    const idx = ids.indexOf(r.id);
    let line;
    if (idx >= 0) {
      const range = sh.getRange(idx + 2, 1, 1, hm.width);
      line = range.getDisplayValues()[0];
      Object.keys(hm.map).forEach(function (k) { if (r[k] !== undefined) line[hm.map[k]] = String(r[k]); });
      range.setNumberFormat('@').setValues([line]);
    } else {
      line = new Array(hm.width).fill('');
      Object.keys(hm.map).forEach(function (k) { if (r[k] !== undefined) line[hm.map[k]] = String(r[k]); });
      appended.push(line);
      ids.push(r.id);
    }
    const obj = {};
    Object.keys(hm.map).forEach(function (k) { obj[k] = line[hm.map[k]]; });
    saved.push(obj);
  });

  if (appended.length) {
    sh.getRange(sh.getLastRow() + 1, 1, appended.length, hm.width).setNumberFormat('@').setValues(appended);
  }
  return saved;
}

function remove_(table, ids) {
  if (!ids.length) return;
  const sh = sheetOf_(table);
  const hm = headerMap_(sh, table);
  const last = sh.getLastRow();
  if (last < 2) return;
  const col = sh.getRange(2, hm.map.id + 1, last - 1, 1).getDisplayValues();
  for (let i = col.length - 1; i >= 0; i--) {
    if (ids.indexOf(col[i][0]) >= 0) sh.deleteRow(i + 2);
  }
}

function saveSettings_(incoming) {
  const cur = readSettings_();
  const next = {};
  SETTINGS.forEach(function (s) {
    next[s[0]] = incoming[s[0]] !== undefined ? String(incoming[s[0]]) : (cur[s[0]] !== undefined ? cur[s[0]] : s[2]);
  });
  if (next.churchAddress && !next.churchLat) {
    const g = geocode_(next.churchAddress);
    if (g) { next.churchLat = g.lat; next.churchLng = g.lng; }
  }
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
  const rows = [['항목', '값']].concat(SETTINGS.map(function (s) { return [s[1], next[s[0]]]; }));
  st.clear();
  st.getRange(1, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
  st.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#e8eef7');
  return next;
}

/* ---------------- 주소 → 좌표 ---------------- */

function geocode_(address) {
  if (!address) return null;
  try {
    const r = Maps.newGeocoder().setRegion('kr').setLanguage('ko').geocode(address);
    if (r.status === 'OK' && r.results && r.results.length) {
      const loc = r.results[0].geometry.location;
      return { lat: loc.lat.toFixed(6), lng: loc.lng.toFixed(6) };
    }
  } catch (e) {}
  return null;
}

function fillCoords_(h) {
  if (h.address && !h.lat) {
    const g = geocode_(h.address);
    if (g) { h.lat = g.lat; h.lng = g.lng; }
  }
  return h;
}

/* ---------------- 구글 캘린더 연동 (선택) ---------------- */

function calendar_() {
  const id = PropertiesService.getScriptProperties().getProperty('CALENDAR_ID');
  if (!id) return null;
  try { return CalendarApp.getCalendarById(id); } catch (e) { return null; }
}

function syncCalendar_(v) {
  const cal = calendar_();
  if (!cal || !v.date) return v;
  try {
    let ev = v.calEventId ? cal.getEventById(v.calEventId) : null;
    if (v.status === '취소') {
      if (ev) ev.deleteEvent();
      v.calEventId = '';
      return v;
    }
    const time = v.time || '10:00';
    const start = new Date(v.date + 'T' + time + ':00');
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const title = '[' + (v.type || '심방') + '] ' + (v.title || '');
    const desc = [v.place ? '장소: ' + v.place : '', v.pastor ? '담당: ' + v.pastor : '', v.note || ''].filter(String).join('\n');
    if (ev) {
      ev.setTitle(title); ev.setTime(start, end); ev.setDescription(desc);
    } else {
      ev = cal.createEvent(title, start, end, { description: desc, location: v.place || '' });
      v.calEventId = ev.getId();
    }
  } catch (e) {}
  return v;
}

function removeCalendarEvents_(ids) {
  const cal = calendar_();
  if (!cal) return;
  readTable_('visits').forEach(function (v) {
    if (ids.indexOf(v.id) >= 0 && v.calEventId) {
      try { const ev = cal.getEventById(v.calEventId); if (ev) ev.deleteEvent(); } catch (e) {}
    }
  });
}

/* ---------------- 목장(소그룹) 명단 — 다른 앱 연동용 ---------------- */

/* ---------------- 디모데 사진 대신 받아 주기 (브라우저가 직접 못 받는 경우) ---------------- */
function fetchImage_(url) {
  if (!/^https?:\/\//i.test(String(url || ''))) throw new Error('잘못된 사진 주소입니다.');
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) throw new Error('사진을 받지 못했습니다 (' + r.getResponseCode() + ')');
  const b = r.getBlob();
  const t = b.getContentType() || 'image/jpeg';
  if (!/^image\//.test(t)) throw new Error('사진 파일이 아닙니다.');
  const bytes = b.getBytes();
  if (bytes.length > 3000000) throw new Error('사진이 너무 큽니다.');
  return 'data:' + t + ';base64,' + Utilities.base64Encode(bytes);
}

/* ---------------- 목장 앱(목장 편성 시트) 연동: 읽기만 ---------------- */

function sheetIdFrom_(url) {
  const m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : String(url || '').trim();
}

function mokjangPull_() {
  const id = sheetIdFrom_(readSettings_().mokjangSheet);
  if (!id) throw new Error('설정에서 목장 편성 시트 주소를 먼저 넣어 주세요.');
  let ss;
  try { ss = SpreadsheetApp.openById(id); }
  catch (e) { throw new Error('목장 편성 시트를 열 수 없습니다. 주소를 확인하고, Apps Script에서 authorize 를 한 번 실행해 권한을 허용해 주세요.'); }
  const read = function (name) {
    const sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
    const h = v[0];
    return v.slice(1).filter(function (r) { return r.some(String); }).map(function (r) {
      const o = {}; h.forEach(function (k, i) { o[k] = r[i]; }); return o;
    });
  };
  const groups = read('목장').map(function (r) { return { order: r['순서'] || '', name: r['목장'] || '', leader: r['목자'] || '' }; })
    .filter(function (g) { return g.name; });
  const members = read('목장원').map(function (r) {
    return { id: r['ID'] || '', name: r['이름'] || '', group: r['목장'] || '', kind: r['구분'] || '', phone: r['연락처'] || '', status: r['상태'] || '', removed: r['삭제일'] || '', reason: [r['삭제사유'], r['삭제메모']].filter(String).join(' · ') };
  }).filter(function (m) { return m.name; });
  return { title: ss.getName(), groups: groups, members: members, at: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') };
}

// Apps Script 편집기에서 한 번 실행: 다른 시트(목장 편성)를 읽을 권한 허용
function authorize() {
  const id = sheetIdFrom_(readSettings_().mokjangSheet) || SpreadsheetApp.getActiveSpreadsheet().getId();
  Logger.log('권한 확인: ' + SpreadsheetApp.openById(id).getName());
}

function groups_() {
  const members = readTable_('members').filter(function (m) {
    return m.status !== '전출' && m.status !== '별세' && m.status !== '이탈';
  });
  const out = {};
  members.forEach(function (m) {
    const g = m.group || '(미배정)';
    if (!out[g]) out[g] = [];
    out[g].push({ id: m.id, name: m.name, office: m.office, phone: m.phone, district: m.district, householdId: m.householdId });
  });
  return out;
}
