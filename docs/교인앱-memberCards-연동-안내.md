# 교인 앱 ↔ 교적부 연동 안내 (교인 앱 쪽 작업자에게)

> 이 문서는 **교인 앱**(`jangyujungang/jjc-app` 저장소의 `gyoin/` 폴더, 주소 `https://jangyujungang.github.io/jjc-app/gyoin/`)에서
> 일하는 Claude Code 에게 넘기는 작업 지시서입니다. 교적부(`jangyujungang/gyojeok`) 쪽 작업은 모두 끝나 있습니다.

## 1. 하려는 일 (한 줄)
교인이 교인 앱에서 **이름 + 본인 휴대폰 번호 뒤 4자리**를 넣으면, 파이어베이스의 `memberCards`에서 **자기 이름과 작은 사진만** 불러와 보여 준다.

## 2. 지켜야 할 것 (꼭)
- **읽기만** 합니다. `memberCards`·`members`·`users` 어느 곳에도 **쓰지 마세요.** (규칙상으로도 막혀 있습니다)
- **`getDoc` 한 건만** 씁니다. `getDocs`·`query`·`collection` 목록 읽기는 **규칙에서 거절**됩니다(`list` 불가).
- **파이어베이스 보안 규칙은 건드리지 마세요.** 목사님이 콘솔에서 직접 관리합니다. 규칙 파일을 만들거나 `firebase deploy` 하지 마세요.
- 교인이 입력한 **전화번호 4자리는 저장하지 마세요**(localStorage 포함). 불러온 **이름·사진**만 그 기기에 기억해 두는 것은 괜찮습니다.
- 교인 앱은 **로그인이 필요 없습니다.** 파이어베이스 인증(Auth)을 붙이지 마세요.

## 3. 파이어베이스 설정 (교적부와 같은 프로젝트)
웹페이지에 공개되는 값이라 코드에 넣어도 됩니다.
```js
const firebaseConfig = {
  apiKey: "AIzaSyBYm3i5AjPnpjUMOLByKuUCK_yHHCja0-8",
  authDomain: "pastoral-compass-plan.firebaseapp.com",
  projectId: "pastoral-compass-plan",
  storageBucket: "pastoral-compass-plan.firebasestorage.app",
  messagingSenderId: "842426448257",
  appId: "1:842426448257:web:f8ed6c0d926ef7770c5080"
};
```
SDK 는 교적부와 같은 **v10.12.2 모듈판**(gstatic)을 권합니다. 교인 앱에 이미 다른 파이어베이스 앱이 있다면 `initializeApp(config, 'gyojeok-cards')` 처럼 **이름을 붙인 앱**으로 따로 만드세요.

## 4. 자료 약속 (계약)
**보관함:** 최상위 `memberCards`

**문서 ID** = 아래 문자열의 **SHA-256, 소문자 16진수(64자)**
```
정규화한 이름 + "|" + 휴대폰 뒤 4자리
```
| 부분 | 만드는 법 |
|---|---|
| 정규화한 이름 | `name.normalize('NFC')` 한 뒤 **모든 공백 제거** (`/\s+/g` → `''`) |
| 휴대폰 뒤 4자리 | 입력에서 **숫자만** 남기고(하이픈·공백 제거) **마지막 4자리**. 숫자가 4개 미만이면 조회하지 않음 |

순서가 중요합니다: **NFC 정규화 → 공백 제거**. (맥·아이폰은 한글을 NFD로 넘길 수 있어 NFC 정규화가 꼭 필요합니다)

**필드** (기본 세 개 — 2026-12 부터 `mokjang`(목장 이름, 없을 수 있음)이 더해짐. `docs/교인앱-첫로그인-목장-안내.md` 참고)
| 필드 | 형식 | 비고 |
|---|---|---|
| `name` | 문자열 (1~50자) | 교적에 적힌 이름 그대로(띄어쓰기 포함일 수 있음) |
| `photo` | 문자열 | `data:image/jpeg;base64,…` (가로 150px 안팎, 20KB 안팎) 또는 **빈 문자열 `""`**(사진 없음) |
| `updatedAt` | 문자열 | ISO 8601 (예: `2026-12-02T03:15:00.000Z`) |

전화번호·주소·세대·메모·생일 등은 **사본에 없습니다.**

## 5. 시험용 정답값 (ID 계산이 맞는지 확인)
| 입력 이름 / 입력 번호 | 해시할 문자열 | 문서 ID |
|---|---|---|
| `홍길동` / `010-1234-5678` | `홍길동\|5678` | `8371ad5beaf2b4743ae5eab813aea628aa39f81808bf1a5bac98721d563899f5` |
| ` 홍 길 동 ` / `01012345678` | `홍길동\|5678` | 위와 같음 |
| NFD로 들어온 `홍길동` / `5678` | `홍길동\|5678` | 위와 같음 |

(실제 교인 문서는 아닙니다. 계산이 맞는지만 확인하는 값입니다.)

## 6. 참고 구현 (그대로 써도 됩니다)
```js
// 교인 앱: 이름 + 휴대폰 뒤 4자리 → memberCards 에서 이름·사진 읽기
const V = '10.12.2';
let _db = null;
async function cardsDb() {
  if (_db) return _db;
  const { initializeApp, getApps, getApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const { getFirestore } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const app = getApps().find(a => a.name === 'gyojeok-cards') || initializeApp(firebaseConfig, 'gyojeok-cards');
  _db = getFirestore(app);
  return _db;
}
async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));   // https 또는 localhost 에서만 동작
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function findMyCard(nameInput, phoneInput) {
  const name = String(nameInput || '').normalize('NFC').replace(/\s+/g, '');
  const digits = String(phoneInput || '').replace(/\D/g, '');
  if (!name || digits.length < 4) return { ok: false, reason: 'input' };
  const id = await sha256hex(name + '|' + digits.slice(-4));
  const { doc, getDoc } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  try {
    const snap = await getDoc(doc(await cardsDb(), 'memberCards', id));
    if (!snap.exists()) return { ok: false, reason: 'notfound' };
    const d = snap.data();
    return { ok: true, name: d.name, photo: d.photo || '' };
  } catch (e) {
    return { ok: false, reason: (e.code || '').includes('unavailable') ? 'offline' : 'error' };
  }
}
```

## 7. 화면에서 지켜 주실 것
- 입력칸 두 개: **이름**, **휴대폰 뒤 4자리**(숫자 자판 `inputmode="numeric"`, 4자리). 전체 번호를 넣어도 위 계산대로 뒤 4자리만 씁니다.
- **못 찾았을 때 안내는 하나로**: "이름과 번호 뒤 4자리를 다시 확인해 주세요. 계속 안 되면 교회 사무실에 문의해 주세요."
  (이름이 있는지 없는지 따로 알려 주지 마세요 — 교인 명단을 알아내는 데 쓰일 수 있습니다)
- **사진이 빈 문자열이면** 이름 첫 글자 동그라미 등 기본 모양을 보여 주세요.
- 연속 실패가 많으면(예: 5번) 잠깐 기다리게 하면 좋습니다(화면 쪽 가벼운 방지).
- 찾은 뒤 이름·사진을 그 기기에 기억해 두고, "내 정보 다시 찾기"로 지울 수 있게 해 주세요.

## 8. 사본이 없는 경우 (정상)
교적부는 다음 분의 사본을 **만들지 않습니다.** 교인 앱에서는 "찾을 수 없음"으로 보입니다.
- 교적에 **본인 휴대폰 번호가 없는 분**(대부분 어린이) — 현재 약 68명
- **이름과 뒤 4자리가 같은 분이 둘 이상**인 경우(남의 사진이 보이지 않도록) — 현재 0명
- 번호가 나중에 교적에 들어가면 그 순간 사본이 자동으로 생깁니다. 교인 앱 쪽에서 할 일은 없습니다.

## 9. 보안 규칙 (참고만 — 이미 목사님이 관리)
`memberCards`: **누구나 get**, **list 불가**, 쓰기는 교적부 허용 이메일만, 필드는 `name`·`photo`·`updatedAt`만, `photo` 40,000자 이하.
교적부 저장소의 `firebase/memberCards.rules.txt` 에 같은 문장이 있습니다.

## 10. 끝났을 때 확인할 것
1. 5번의 정답값과 같은 ID 를 만드는지 (콘솔에 찍어 비교)
2. 실제 교인 한 분(목사님께 여쭤 시험) 이름 + 뒤 4자리로 이름·사진이 뜨는지
3. 틀린 4자리로는 "다시 확인" 안내만 나오는지
4. 네트워크 탭에서 `memberCards` **문서 하나 get** 외의 파이어베이스 요청(목록·쓰기)이 없는지
5. 카카오톡 안 브라우저·아이폰 사파리에서도 되는지 (crypto.subtle 은 https 에서 동작)
