/**
 * 교적·재정 관리 — 교회 캘린더 중계 (Google Apps Script 웹 앱)
 *
 * 하는 일
 *   - 교회 구글 캘린더의 일정을 읽어 교적 앱의 '오늘'·'심방' 화면에 보내 줍니다.
 *   - 교적 앱에서 잡은 심방을 교회 캘린더에 올리고, 고치고, 지웁니다.
 *     (이 앱이 올린 일정에만 표시(tag)를 붙이며, 그 표시가 있는 일정만 고치거나 지웁니다)
 *
 * 누가 쓸 수 있나
 *   - 교적 앱에 로그인한 사람의 증표(파이어베이스 ID 토큰)로 교적 원본(members)을 실제로 읽어 봐서,
 *     읽을 수 있는 사람(담임목사·교역자·보기 권한)만 받아 줍니다. 재정부만 있는 계정은 거절됩니다.
 *   - '보기만' 권한은 일정 읽기만, 쓰기는 안 됩니다.
 *
 * 설치 (자세한 순서는 docs/교회캘린더-연동-안내.md)
 *   1) 교회 캘린더를 가진 구글 계정으로 script.google.com → 새 프로젝트 → 이 내용을 붙여 넣기
 *   2) 아래 CALENDAR_ID 를 교회 캘린더 ID 로 (기본 캘린더면 그 계정의 gmail 주소)
 *   3) 배포 → 새 배포 → 웹 앱 → 실행: 나 / 액세스: 모든 사용자 → 배포 → 권한 허용
 *   4) 나온 웹 앱 주소(…/exec)를 교적 앱 설정 → 교회 캘린더 연동 에 넣기
 */
const CALENDAR_ID = '교회캘린더ID@gmail.com';     // ← 교회 캘린더 ID 로 바꾸기 (기본 캘린더면 그 계정의 gmail 주소)
const FIREBASE_PROJECT = 'pastoral-compass-plan';
const TZ = 'Asia/Seoul';
const TAG = 'gyojeokVisit';

function doGet() {
  return ContentService.createTextOutput('교적·재정 관리 — 교회 캘린더 중계가 동작 중입니다.');
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const who = checkUser_(req.idToken);
    out = { ok: true, data: handle_(req, who) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function cal_() {
  const c = CalendarApp.getCalendarById(CALENDAR_ID);
  if (!c) throw new Error('교회 캘린더(' + CALENDAR_ID + ')를 열 수 없습니다. 중계를 만든 계정에 이 캘린더의 편집 권한이 있는지 확인해 주세요.');
  return c;
}

/* ---------- 로그인 확인: 그 사람의 증표로 교적 원본을 직접 읽어 봄 (파이어베이스 보안 규칙이 판정) ---------- */
function checkUser_(idToken) {
  if (!idToken || String(idToken).split('.').length !== 3) throw new Error('로그인 정보가 없습니다. 교적 앱에 다시 로그인해 주세요.');
  const cache = CacheService.getScriptCache();
  const key = 'u_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 43);
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const base = 'https://firestore.googleapis.com/v1/projects/' + FIREBASE_PROJECT + '/databases/(default)/documents/';
  const opt = { headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true };
  const r = UrlFetchApp.fetch(base + 'members/_gyojeok/config/owner', opt);
  if (r.getResponseCode() !== 200) throw new Error('교적 권한이 있는 계정만 교회 캘린더를 쓸 수 있습니다.');
  const email = String(payload_(idToken).email || '').toLowerCase();
  let canWrite = true;
  const a = UrlFetchApp.fetch(base + 'appUsers/' + encodeURIComponent(email), opt);
  if (a.getResponseCode() === 200) {
    const f = (JSON.parse(a.getContentText()).fields || {});
    if (f.gyojeok && f.gyojeok.stringValue === 'viewer') canWrite = false;
  }
  const who = { email: email, canWrite: canWrite };
  cache.put(key, JSON.stringify(who), 20 * 60);          // 20분 동안 다시 묻지 않음 (증표는 1시간 유효)
  return who;
}
function payload_(jwt) {
  let s = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return JSON.parse(Utilities.newBlob(Utilities.base64Decode(s)).getDataAsString('UTF-8'));
}

/* ---------- 요청 처리 ---------- */
function handle_(req, who) {
  switch (req.action) {
    case 'ping': return { calendar: cal_().getName(), canWrite: who.canWrite };
    case 'list': return { events: list_(req.from, req.to) };
    case 'upsert': if (!who.canWrite) throw new Error('보기 권한만 있어 교회 캘린더에 올릴 수 없습니다.'); return upsert_(req);
    case 'remove': if (!who.canWrite) throw new Error('보기 권한만 있어 교회 캘린더를 고칠 수 없습니다.'); return remove_(req.eventId);
    default: throw new Error('알 수 없는 요청: ' + req.action);
  }
}
const day_ = s => Utilities.parseDate(String(s), TZ, 'yyyy-MM-dd');
const fmt_ = (d, p) => Utilities.formatDate(d, TZ, p);

function list_(from, to) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error('날짜 범위가 잘못되었습니다.');
  const end = new Date(day_(to).getTime() + 24 * 3600 * 1000);
  return cal_().getEvents(day_(from), end).slice(0, 1500).map(ev => {
    const all = ev.isAllDayEvent();
    return all
      ? { id: ev.getId(), title: ev.getTitle(), location: ev.getLocation(), allDay: true,
          start: fmt_(ev.getAllDayStartDate(), 'yyyy-MM-dd'), endDay: fmt_(ev.getAllDayEndDate(), 'yyyy-MM-dd'), visitId: ev.getTag(TAG) || '' }
      : { id: ev.getId(), title: ev.getTitle(), location: ev.getLocation(), allDay: false,
          start: fmt_(ev.getStartTime(), "yyyy-MM-dd'T'HH:mm"), end: fmt_(ev.getEndTime(), "yyyy-MM-dd'T'HH:mm"), visitId: ev.getTag(TAG) || '' };
  });
}

function upsert_(r) {
  if (!r.visitId || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) throw new Error('심방 정보가 부족합니다.');
  const c = cal_();
  const title = String(r.title || '심방').slice(0, 200), location = String(r.location || '').slice(0, 300);
  let ev = r.eventId ? c.getEventById(r.eventId) : null;
  if (ev && ev.getTag(TAG) !== r.visitId) ev = null;                 // 이 앱이 올린 그 심방 일정만 고침
  if (r.time && /^\d{2}:\d{2}$/.test(r.time)) {
    const start = Utilities.parseDate(r.date + ' ' + r.time, TZ, 'yyyy-MM-dd HH:mm'), end = new Date(start.getTime() + 60 * 60 * 1000);
    if (ev) ev.setTime(start, end); else ev = c.createEvent(title, start, end, { location: location });
  } else {
    if (ev) ev.setAllDayDate(day_(r.date)); else ev = c.createAllDayEvent(title, day_(r.date), { location: location });
  }
  ev.setTitle(title);
  ev.setLocation(location);
  ev.setDescription('교적·재정 관리에서 잡은 심방입니다. (심방 기록은 교적 앱에만 있습니다)');
  ev.setTag(TAG, r.visitId);
  return { eventId: ev.getId() };
}

function remove_(eventId) {
  if (!eventId) return {};
  const ev = cal_().getEventById(eventId);
  if (ev && ev.getTag(TAG)) ev.deleteEvent();                        // 이 앱이 올린 일정만 지움
  return {};
}

/* 처음 한 번: 편집기에서 이 함수를 실행해 캘린더·외부 접속 권한을 허용합니다. */
function authorize() {
  Logger.log('캘린더: ' + cal_().getName());
  UrlFetchApp.fetch('https://firestore.googleapis.com/', { muteHttpExceptions: true });
}
