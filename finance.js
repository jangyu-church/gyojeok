/* 교적·재정 관리 — 재정 화면
 *
 * app.js 가 재정 권한이 있는 분에게만 이 파일을 불러옵니다.
 * 화면은 지금까지 쓰던 재정 프로그램(왼쪽 메뉴 + 오른쪽 작업 화면)과 같은 모양을 따릅니다.
 *
 * 읽고 쓰는 곳 (보안 규칙으로 막힘)
 *   financeDirectory/{memberId}  교인 이름부 (읽기만) — 교적 원본(members)은 읽지 않음
 *   financeRoles/{이메일}         재정 권한 (담임목사만 관리)
 *   finance/**                    재정 기록 (3단계부터)
 */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const BOOKS = ['일반회계', '건축회계', '장학회계', '선교회계'];      // 3단계에서 finance/{회계} 문서로 옮김
  const MENU_MAIN = [
    ['income', '5.수입(헌금)기록'], ['incomeSearch', '6.수입검색'], ['expense', '7.지출기록 및 검색'],
    ['period', '기간단위검색(결산)'], ['journal', '분개장검색'], ['cashbook', '현금출납장'],
    ['family', '가족단위검색(기부금증명서)'], ['sign', '결재란설정']
  ];
  const MENU_YEAR = [['closeMonth', '1.결산월설정'], ['incomeItems', '2.수입항목설정'], ['expenseItems', '3.지출항목설정'], ['budget', '4.예산']];
  const MENU_ADMIN = [['dir', '교인 이름부 찾기'], ['roles', '재정 권한 관리', 'owner'], ['security', '보안 점검'], ['install', '휴대폰 홈 화면에 추가']];
  const STAGE = { income: 3, incomeSearch: 3, period: 4, closeMonth: 4, incomeItems: 3, expenseItems: 6, budget: 4, family: 5, expense: 6, journal: 6, cashbook: 6, sign: 4 };

  let O = null;          // start() 에서 받은 것: me, churchName, fb, ui, onBack, onLogout
  let FS = null;         // { F, db, email }
  const st = { view: 'dir', book: BOOKS[0], dir: null, dirAt: 0, showGone: false, q: '' };
  try { st.view = localStorage.getItem('gj_fin_view') || 'dir'; st.book = localStorage.getItem('gj_fin_book') || BOOKS[0]; } catch (e) { /* 무시 */ }

  const esc = s => O.ui.esc(s);
  const toast = m => O.ui.toast(m);
  const isOwner = () => O.me.finRole === 'owner';
  const roleName = r => ({ owner: '담임목사', manager: '재정부장', clerk: '회계' })[r] || '재정';
  const digits = s => String(s || '').replace(/\D/g, '');
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, '');

  async function fs() { if (!FS) FS = await O.fb.fs(); return FS; }
  function denied(e) { return (e && e.code || '').includes('permission'); }

  /* ---------- 교인 이름부 ---------- */
  async function loadDir(force) {
    if (st.dir && !force && Date.now() - st.dirAt < 10 * 60 * 1000) return st.dir;
    const { F, db } = await fs();
    try {
      const snap = await F.getDocs(F.collection(db, 'financeDirectory'));
      st.dir = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      st.dirAt = Date.now();
    } catch (e) {
      throw new Error(denied(e) ? '재정용 교인 이름부를 읽을 수 없습니다. (financeDirectory 보안 규칙이 아직 없거나, 이 계정에 재정 권한이 없습니다)' : '이름부를 읽지 못했습니다: ' + e.message);
    }
    return st.dir;
  }
  // 이름(띄어쓰기 무시) · 기존 ID(숫자 그대로) · 세대주 이름으로 찾기. 지난 교인(active:false)은 새 입력 목록에서 숨김
  function findPeople(q, { includeGone = false } = {}) {
    const qs = norm(q), qd = digits(q);
    if (!qs) return [];
    return (st.dir || []).filter(p => (includeGone || p.active !== false) && (
      (qd && qd === qs ? String(p.legacyId || '') === qd : false) || norm(p.name).includes(qs)
    )).sort((a, b) => (b.active !== false) - (a.active !== false) || String(a.name).localeCompare(String(b.name), 'ko'));
  }

  /* ---------- 화면 틀 ---------- */
  function shell() {
    document.body.classList.add('fin-mode');
    document.title = `${O.churchName} 교적·재정 — 재정`;
    const item = ([k, label, need]) => need === 'owner' && !isOwner() ? '' :
      `<li><a href="#" data-go="${k}" class="${st.view === k ? 'on' : ''}">${esc(label)}</a></li>`;
    $('#root').innerHTML = `
      <div class="fin">
        <aside class="fin-side">
          <div class="fin-box fin-user">
            <div><b>${esc(O.me.name)}</b>님, 로그인하셨습니다.<div class="fin-role">${esc(roleName(O.me.finRole))}</div></div>
            <div class="fin-btns">
              ${O.onBack ? '<button class="fb fb-blue" data-back>교적으로</button>' : ''}
              <button class="fb fb-blue" data-out>로그아웃</button>
            </div>
            <button class="fb fb-gray" data-newtab>새탭에서 열기</button>
            <label class="fin-book">재정종류 :
              <select data-book>${BOOKS.map(b => `<option ${b === st.book ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
            </label>
          </div>
          <div class="fin-box">
            <div class="fin-h"># 주요 메뉴</div>
            <ul class="fin-menu">${MENU_MAIN.map(item).join('')}</ul>
            <div class="fin-h"># 1년에 1회 설정</div>
            <ul class="fin-menu">${MENU_YEAR.map(item).join('')}</ul>
            <div class="fin-h"># 관리</div>
            <ul class="fin-menu">${MENU_ADMIN.map(item).join('')}</ul>
          </div>
        </aside>
        <main class="fin-main" id="finMain"></main>
      </div>`;
    $('[data-back]')?.addEventListener('click', back);
    $('[data-out]').addEventListener('click', () => { leave(); O.onLogout(); });
    $('[data-newtab]').addEventListener('click', () => window.open(location.href, '_blank', 'noopener'));
    $('[data-book]').addEventListener('change', e => { st.book = e.target.value; try { localStorage.setItem('gj_fin_book', st.book); } catch (x) { /* 무시 */ } render(); });
    $$('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.dataset.go); }));
    render();
  }
  function leave() { document.body.classList.remove('fin-mode'); }
  function back() { leave(); O.onBack(); }
  function go(v) {
    st.view = v;
    try { localStorage.setItem('gj_fin_view', v); } catch (e) { /* 무시 */ }
    $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === v));
    render();
    window.scrollTo(0, 0);
  }
  const footer = () => `<div class="fin-foot">Copyrights® ${esc(O.churchName)} · 교적·재정 관리</div>`;
  const title = t => `<h2 class="fin-title">${esc(t)}</h2>`;

  function render() {
    const m = $('#finMain');
    if (!m) return;
    const all = MENU_MAIN.concat(MENU_YEAR, MENU_ADMIN);
    const label = (all.find(x => x[0] === st.view) || all[0])[1];
    if (st.view === 'dir') return viewDir(m);
    if (st.view === 'roles' && isOwner()) return viewRoles(m);
    if (st.view === 'security') return viewSecurity(m);
    if (st.view === 'install') return viewInstall(m);
    const n = STAGE[st.view];
    m.innerHTML = `${title(label.replace(/^\d+\./, ''))}
      <div class="fin-panel fin-soon">
        <b>${esc(st.book)} · ${esc(label.replace(/^\d+\./, ''))}</b>
        <p>이 화면은 ${n ? `<b>${n}단계</b>에서` : '다음 단계에서'} 지금 쓰시는 프로그램과 같은 모양으로 만듭니다.</p>
        <p class="fin-muted">지금(2단계)은 교인 이름부 찾기 · 재정 권한 · 보안 점검이 됩니다.</p>
      </div>${footer()}`;
  }

  /* ---------- 교인 이름부 찾기 (이름 · 기존 ID) ---------- */
  async function viewDir(m) {
    m.innerHTML = `${title('교인 이름부 찾기')}
      <div class="fin-note">※ 재정 화면은 교적 원본 대신 <b>이름 · 세대 · 세대주 이름 · 관계 · 기존 ID</b>만 봅니다. 이름이나 기존 ID(예: 256)로 찾습니다.</div>
      <table class="fin-form"><tr>
        <th>헌금인</th>
        <td><input class="fi" data-q placeholder="이름 또는 ID" value="${esc(st.q)}" style="width:220px"> <button class="fb fb-red" data-search>검색</button>
          <label class="fin-chk"><input type="checkbox" data-gone ${st.showGone ? 'checked' : ''}> 지난 교인(이탈·전출·별세) 포함</label></td>
        <td class="fin-right"><button class="fb fb-gray" data-reload>이름부 새로 읽기</button></td>
      </tr></table>
      <div data-res><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const res = $('[data-res]', m);
    try { await loadDir(); } catch (e) { res.innerHTML = `<div class="fin-panel fin-err">${esc(e.message)}</div>`; return; }
    const draw = () => {
      const list = st.q ? findPeople(st.q, { includeGone: st.showGone }) : [];
      const total = st.dir.length, act = st.dir.filter(p => p.active !== false).length;
      res.innerHTML = `<div class="fin-count">이름부 ${total}명 (새 입력 목록 ${act}명) ${st.q ? `| <b>검색결과 ${list.length}명</b>` : ''}</div>
        <table class="fin-list"><thead><tr><th>No.</th><th>ID</th><th>이 름</th><th>신앙세대주</th><th>관계</th><th>상태</th></tr></thead><tbody>
        ${list.length ? list.map((p, i) => `<tr class="${p.active === false ? 'gone' : ''}"><td>${i + 1}</td><td>${esc(p.legacyId || '')}</td><td>${esc(p.name)}</td><td>${esc(p.headName || '')}</td><td>${esc(p.relation || '')}</td><td>${p.active === false ? '지난 교인' : ''}</td></tr>`).join('')
          : `<tr><td colspan="6" class="fin-empty">${st.q ? '찾는 분이 없습니다.' : '이름이나 ID를 넣고 검색을 눌러 주세요.'}</td></tr>`}
        </tbody></table>`;
    };
    const run = () => { st.q = $('[data-q]', m).value.trim(); draw(); };
    $('[data-search]', m).addEventListener('click', run);
    $('[data-q]', m).addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    $('[data-gone]', m).addEventListener('change', e => { st.showGone = e.target.checked; draw(); });
    $('[data-reload]', m).addEventListener('click', async () => { O.ui.busy(true); try { await loadDir(true); draw(); toast('이름부를 새로 읽었습니다'); } catch (e) { toast(e.message); } finally { O.ui.busy(false); } });
    draw();
    $('[data-q]', m).focus();
  }

  /* ---------- 재정 권한 관리 (담임목사만) ---------- */
  async function viewRoles(m) {
    m.innerHTML = `${title('재정 권한 관리')}
      <div class="fin-note">※ 여기 등록한 구글 계정은 <b>재정만</b> 쓸 수 있습니다. 교적(교인·세대·심방·메모)은 보안 규칙이 막습니다.
        교역자가 교적과 재정을 함께 쓰려면, 파이어베이스 규칙의 교적 이메일 목록에도 있어야 합니다.</div>
      <table class="fin-form">
        <tr><th>구글 이메일</th><td><input class="fi" data-email placeholder="example@gmail.com" style="width:260px"></td>
            <th>이름</th><td><input class="fi" data-name placeholder="예: 홍길동" style="width:140px"></td></tr>
        <tr><th>권한</th><td><label class="fin-chk"><input type="radio" name="frole" value="clerk" checked> 회계 (입력·조회)</label>
              <label class="fin-chk"><input type="radio" name="frole" value="manager"> 재정부장 (항목·예산·결재란 설정까지)</label></td>
            <th>사용</th><td><label class="fin-chk"><input type="checkbox" data-active checked> 사용</label></td></tr>
      </table>
      <div class="fin-actions"><button class="fb fb-blue fb-big" data-save>저장</button></div>
      <div data-list><div class="fin-panel">불러오는 중…</div></div>${footer()}`;
    const { F, db } = await fs();
    const list = $('[data-list]', m);
    const draw = async () => {
      let rows = [];
      try { rows = (await F.getDocs(F.collection(db, 'financeRoles'))).docs.map(d => ({ ...d.data(), id: d.id })); }
      catch (e) { list.innerHTML = `<div class="fin-panel fin-err">${esc(denied(e) ? '재정 권한 목록을 읽을 수 없습니다. (financeRoles 보안 규칙이 아직 없습니다)' : e.message)}</div>`; return; }
      list.innerHTML = `<table class="fin-list"><thead><tr><th>이메일</th><th>이름</th><th>권한</th><th>사용</th><th>수정</th></tr></thead><tbody>
        ${rows.length ? rows.map(r => `<tr class="${r.active === false ? 'gone' : ''}"><td>${esc(r.id)}</td><td>${esc(r.name || '')}</td><td>${esc(roleName(r.role))}</td><td>${r.active === false ? '중지' : '사용'}</td>
          <td><button class="fb fb-gray fb-sm" data-edit="${esc(r.id)}">수정</button></td></tr>`).join('')
          : '<tr><td colspan="5" class="fin-empty">아직 등록한 재정부가 없습니다.</td></tr>'}</tbody></table>`;
      $$('[data-edit]', list).forEach(b => b.addEventListener('click', () => {
        const r = rows.find(x => x.id === b.dataset.edit);
        $('[data-email]', m).value = r.id; $('[data-name]', m).value = r.name || '';
        $(`input[name=frole][value=${r.role === 'manager' ? 'manager' : 'clerk'}]`, m).checked = true;
        $('[data-active]', m).checked = r.active !== false;
        window.scrollTo(0, 0);
      }));
    };
    $('[data-save]', m).addEventListener('click', async () => {
      const email = $('[data-email]', m).value.trim().toLowerCase();
      const name = $('[data-name]', m).value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name) { toast('구글 이메일과 이름을 정확히 넣어 주세요'); return; }
      const role = $('input[name=frole]:checked', m).value;
      const active = $('[data-active]', m).checked;
      O.ui.busy(true);
      try {
        await F.setDoc(F.doc(db, 'financeRoles', email), { name, role, active, updatedAt: new Date().toISOString(), updatedBy: FS.email });
        toast('저장했습니다');
        $('[data-email]', m).value = ''; $('[data-name]', m).value = '';
        await draw();
      } catch (e) { toast(denied(e) ? '저장할 수 없습니다 (financeRoles 보안 규칙 확인)' : e.message); }
      finally { O.ui.busy(false); }
    });
    draw();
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
        ['교인 명단 (members)', () => F.getDocs(F.collection(db, 'members'))],
        ['교인 한 분 (members/…)', () => F.getDoc(F.doc(db, 'members', 'zz-test'))],
        ['세대·주소 (households)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'households'))],
        ['심방 (visits)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'visits'))],
        ['메모 (notes)', () => F.getDocs(F.collection(db, 'members', '_gyojeok', 'notes'))],
        ['교적 설정·관리자 (config)', () => F.getDoc(F.doc(db, 'members', '_gyojeok', 'config', 'owner'))],
        ['교인 앱 사본 목록 (memberCards)', () => F.getDocs(F.collection(db, 'memberCards'))],
        ['다른 앱 자료 (users)', () => F.getDocs(F.collection(db, 'users'))]
      ];
      const out = $('[data-out]', m);
      out.innerHTML = '<div class="fin-panel">점검 중…</div>';
      const rows = [];
      let open = 0;
      for (const [name, fn] of tests) {
        let ok;
        try { await fn(); ok = false; } catch (e) { ok = denied(e); }
        if (!ok) open++;
        rows.push(`<tr><td>${esc(name)}</td><td class="${ok ? 'fin-ok' : 'fin-bad'}">${ok ? '막힘 ✔' : '읽힘 ✘'}</td></tr>`);
      }
      let dirOk = false;
      try { await F.getDocs(F.collection(db, 'financeDirectory')); dirOk = true; } catch (e) { dirOk = false; }
      rows.push(`<tr><td>재정용 이름부 (financeDirectory)</td><td class="${dirOk ? 'fin-ok' : 'fin-bad'}">${dirOk ? '읽힘 ✔ (정상)' : '막힘 ✘'}</td></tr>`);
      out.innerHTML = `<div class="fin-panel ${open && fin ? 'fin-err' : ''}"><b>${open === 0 ? '교적 원본은 모두 막혀 있습니다.' : fin ? `주의: 교적 원본 ${open}곳이 이 계정에 열려 있습니다. 규칙을 확인해 주세요.` : `교역자 계정이라 교적 ${open}곳이 열려 있습니다 (정상).`}</b></div>
        <table class="fin-list"><thead><tr><th>읽어 본 곳</th><th>결과</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    });
  }

  function viewInstall(m) {
    m.innerHTML = `${title('휴대폰 홈 화면에 추가')}<div class="fin-panel fin-install">${O.ui.installCard()}</div>${footer()}`;
    O.ui.bindInstallCard(m, render);
  }

  window.GyojeokFinance = {
    start(opts) { O = opts; FS = null; shell(); },
    refresh() { if (O && $('#finMain')) render(); }
  };
})();
