# 학교 길라잡이 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 선생님 한 명이 컴퓨터·휴대폰에서 결재라인, 내선번호, 사이트 계정(암호화), 비품, 업무 기록(파일 첨부), 다이어리를 관리하는 개인 웹앱을 GitHub Pages에 배포한다.

**Architecture:** Vite + React SPA(HashRouter)를 GitHub Pages에 정적 배포하고, 로그인·DB·파일은 Supabase(무료)에 둔다. 모든 테이블은 RLS로 본인 행만 접근한다. 사이트 계정의 아이디·비밀번호·메모는 브라우저에서 Web Crypto(PBKDF2 + AES-GCM)로 암호화한 뒤 저장한다.

**Tech Stack:** Node 24, Vite, React 18, TypeScript, react-router-dom 6 (HashRouter), @supabase/supabase-js 2, jszip, Vitest + @testing-library/react + jsdom.

**Spec:** `docs/superpowers/specs/2026-11-30-school-guide-design.md`

## Global Constraints

- UI 문구는 모두 한국어.
- 비용 0원, 신용카드 불필요. Supabase 무료 플랜 + GitHub Pages(공개 저장소).
- 저장소는 공개된다. 저장소에 학교 데이터, 비밀번호, `.env*` 파일을 절대 커밋하지 않는다. Supabase URL·anon key는 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 환경변수로만 넣는다.
- 모든 테이블: `id uuid pk default gen_random_uuid()`, `user_id uuid not null default auth.uid()`, `created_at`, `updated_at timestamptz default now()`. RLS 켜고 `user_id = auth.uid()` 정책 하나.
- 라우팅은 HashRouter, Vite `base: './'` (저장소 이름과 무관하게 동작).
- 화면 폭 768px 이상: 왼쪽 고정 메뉴. 768px 미만: 아래 탭(홈 · 결재 · 내선 · 계정 · 더보기).
- 메뉴 순서와 이름: 🏠 홈 · 📝 결재라인 · 📞 내선번호 · 🔑 사이트 계정 · 📦 비품 · 🗂 업무 기록 · 📔 다이어리 (+ 설정).
- 잠금은 풀고 10분 뒤, 또는 새로고침하면 다시 잠긴다. 잠금 비밀번호는 저장하지 않는다.
- 첨부파일 최대 20MB.
- 날짜는 항상 **한국 현지 날짜**(`YYYY-MM-DD`)로 다룬다. `toISOString()`으로 날짜를 만들지 않는다.

## Review Focus

1. **오전 9시 이전의 "오늘":** `toISOString()`은 UTC라 한국 오전 0~9시에 하루 전 날짜가 된다. 다이어리·업무 기록 기본 날짜가 현지 날짜여야 한다. → Task 3 `todayLocal` 테스트.
2. **한글 파일명 업로드:** Supabase Storage는 한글 등 비ASCII 경로를 거부한다. `계획서.hwp`도 올라가고, 내려받을 때 원래 이름으로 저장돼야 한다. → Task 10 `makeStoragePath` 테스트.
3. **엑셀에서 붙여넣은 내선표:** 머리글 줄, `\r\n` 줄바꿈, 빈 줄, 칸이 모자란 줄이 섞여 온다. 머리글은 건너뛰고 잘못된 줄은 몇 번째 줄인지 알려줘야 한다. → Task 7 파서 테스트.
4. **잠금 비밀번호를 틀림:** 에러 메시지만 보이고, 저장된 데이터나 확인값이 바뀌면 안 된다. → Task 5 vault 테스트, Task 8 화면 테스트.
5. **Supabase가 잠들었거나 인터넷이 끊김:** 빈 화면이 아니라 "불러오지 못했어요" 메시지와 다시 시도 버튼이 보여야 한다. → Task 4 `useTable` 에러 테스트.

---

## File Structure

```
.github/workflows/deploy.yml      GitHub Pages 배포
.github/workflows/keepalive.yml   3일마다 Supabase 깨우기
supabase/schema.sql               테이블, RLS, Storage 버킷·정책
docs/설치안내.md                   사용자용 설치 안내
src/
  main.tsx, App.tsx               진입점, 라우트
  lib/supabase.ts                 Supabase 클라이언트
  lib/types.ts                    모든 행 타입
  lib/date.ts                     현지 날짜 유틸
  lib/useTable.ts                 테이블 CRUD 훅
  lib/vault.ts                    암호화/복호화
  lib/seed.ts                     처음 데이터
  lib/search.ts                   통합 검색
  lib/exportAll.ts                전체 내보내기
  auth/AuthGate.tsx, LoginPage.tsx
  layout/Layout.tsx, nav.ts, layout.css
  features/approval/ApprovalPage.tsx, formatSteps.ts
  features/contacts/ContactsPage.tsx, parsePaste.ts
  features/accounts/AccountsPage.tsx, VaultContext.tsx
  features/supplies/SuppliesPage.tsx
  features/worklogs/WorkLogsPage.tsx, files.ts, filterLogs.ts
  features/diary/DiaryPage.tsx, monthGrid.ts
  features/home/HomePage.tsx
  features/settings/SettingsPage.tsx
  ui/                             공용 컴포넌트(Modal, ErrorBox, EmptyState 등) — 빌더 재량
tests/                            src와 같은 구조로 *.test.ts(x)
```

---

### Task 1: 프로젝트 뼈대 + 레이아웃

**Files:**
- Create: Vite 프로젝트 전체, `.gitignore`, `src/layout/Layout.tsx`, `src/layout/nav.ts`, `src/layout/layout.css`, `src/App.tsx`, 각 기능 폴더에 빈 `XxxPage.tsx`(제목만)
- Test: `tests/layout/Layout.test.tsx`

**Interfaces:**
- Produces: `NAV_ITEMS: { path: string; label: string; icon: string; mobileTab: boolean }[]` (`src/layout/nav.ts`). 경로: `/`, `/approval`, `/contacts`, `/accounts`, `/supplies`, `/worklogs`, `/diary`, `/settings`. `mobileTab`은 홈·결재·내선·계정만 true.
- Produces: `<Layout>` — `<Outlet/>`을 감싸고 사이드바와 하단 탭을 렌더.

- [ ] **Step 1:** `git init`, `npm create vite@latest . -- --template react-ts`, 의존성 설치: `react-router-dom@6 @supabase/supabase-js@2 jszip`, 개발: `vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. `vite.config.ts`에 `base: './'`, `test: { environment: 'jsdom', setupFiles: ['tests/setup.ts'] }`. `package.json`의 `"test": "vitest run"`.
- [ ] **Step 2:** `.gitignore`에 `node_modules`, `dist`, `.env*`, `.superpowers/` 추가.
- [ ] **Step 3: 실패하는 테스트 작성** — `tests/layout/Layout.test.tsx`
  - `renders all menu labels`: MemoryRouter 안에서 `<Layout/>` 렌더 → `홈`, `결재라인`, `내선번호`, `사이트 계정`, `비품`, `업무 기록`, `다이어리` 텍스트가 모두 있음.
  - `mobile tabs include more`: 하단 탭 영역(`data-testid="bottom-tabs"`)에 `더보기`가 있고 `비품`은 없음.
  - `more menu reveals rest`: `더보기` 클릭 → `비품`, `업무 기록`, `다이어리`, `설정` 링크가 보임.
- [ ] **Step 4:** `npm test` → FAIL 확인.
- [ ] **Step 5:** `nav.ts`, `Layout.tsx`, `layout.css`(768px 미디어쿼리로 사이드바/하단탭 전환), `App.tsx`(HashRouter + 라우트 + 빈 페이지) 구현.
- [ ] **Step 6:** `npm test` PASS, `npm run build` 성공.
- [ ] **Step 7:** Commit `chore: scaffold app with layout`.

---

### Task 2: Supabase 스키마

**Files:**
- Create: `supabase/schema.sql`, `src/lib/types.ts`, `src/lib/supabase.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `ApprovalStep = { role: string; type: '결재' | '협조' }`
  - `ApprovalLine = { id; name: string; steps: ApprovalStep[]; memo: string; favorite: boolean; sort_order: number }`
  - `Contact = { id; department; name; role; extension; memo: string; favorite: boolean }`
  - `Account = { id; site_name: string; url: string; secret: string; iv: string }` (`secret`/`iv`는 base64)
  - `Supply = { id; name; location; manager; manager_ext; memo: string }`
  - `WorkLog = { id; date: string; title: string; memo: string; tags: string[] }`
  - `WorkFile = { id; work_log_id: string; file_name: string; storage_path: string; size: number }`
  - `DiaryEntry = { id; date: string; content: string }`
  - `UserSettings = { user_id: string; seeded: boolean; vault_salt: string | null; vault_verifier: string | null; vault_iv: string | null }`
  - 모든 행에 `id: string`, `created_at: string`, `updated_at: string` 공통.
- Produces: `supabase` 클라이언트 (`src/lib/supabase.ts`), `import.meta.env.VITE_SUPABASE_URL/ANON_KEY` 사용.

- [ ] **Step 1:** `schema.sql` 작성. 테이블: `approval_lines`, `contacts`, `accounts`, `supplies`, `work_logs`, `work_files`(`work_log_id` → `work_logs(id) on delete cascade`), `diary`(`unique(user_id, date)`), `user_settings`(`user_id` pk). 설계 문서 9절의 `vault_meta`는 `user_settings`에 합쳤다. 각 테이블에 Global Constraints의 공통 열·RLS 정책. `updated_at` 자동 갱신 트리거 하나를 모든 테이블에 건다.
- [ ] **Step 2:** 같은 파일에 Storage: 비공개 버킷 `work-files` 생성(`insert into storage.buckets (id, name, public) values ('work-files','work-files',false)`), `storage.objects`에 select/insert/delete 정책 `bucket_id = 'work-files' and (storage.foldername(name))[1] = auth.uid()::text`.
- [ ] **Step 3:** `types.ts`, `supabase.ts` 작성. `npx tsc --noEmit` 통과.
- [ ] **Step 4:** Commit `feat: add supabase schema and types`.

(스키마 검증은 Task 14의 배포 점검에서 실제 Supabase로 한다.)

---

### Task 3: 현지 날짜 유틸

**Files:**
- Create: `src/lib/date.ts`
- Test: `tests/lib/date.test.ts`

**Interfaces:**
- Produces: `toLocalDateString(d: Date): string` (`YYYY-MM-DD`, 로컬 시간 기준), `todayLocal(): string`, `formatKoreanDate(s: string): string` (`2026-11-30` → `11/30 (월)`).

- [ ] **Step 1: 실패하는 테스트**
  - `uses local date not UTC`: `process.env.TZ = 'Asia/Seoul'` 상태에서 `toLocalDateString(new Date('2026-11-29T16:30:00Z'))` → `'2026-11-30'`. (vitest 설정의 `env: { TZ: 'Asia/Seoul' }`로 고정)
  - `pads month and day`: `new Date(2026, 0, 5)` → `'2026-01-05'`.
  - `formatKoreanDate`: `'2026-11-30'` → `'11/30 (월)'`.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** Commit `feat: local date utils`.

---

### Task 4: 로그인 + 테이블 훅 + 처음 데이터

**Files:**
- Create: `src/auth/AuthGate.tsx`, `src/auth/LoginPage.tsx`, `src/lib/useTable.ts`, `src/lib/seed.ts`, `src/ui/ErrorBox.tsx`
- Modify: `src/App.tsx` (Layout을 AuthGate로 감쌈)
- Test: `tests/auth/AuthGate.test.tsx`, `tests/lib/useTable.test.tsx`, `tests/lib/seed.test.ts`

**Interfaces:**
- Consumes: `supabase`, 타입들.
- Produces: `useTable<T>(table: string, opts?: { orderBy?: string; ascending?: boolean }): { rows: T[]; loading: boolean; error: string | null; reload(): Promise<void>; add(v: Partial<T>): Promise<T>; update(id: string, v: Partial<T>): Promise<void>; remove(id: string): Promise<void> }`
- Produces: `useSession(): { session: Session | null; userId: string | null }` (AuthGate가 컨텍스트로 제공)
- Produces: `SEED_APPROVAL_LINES: Omit<ApprovalLine, 'id'|'created_at'|'updated_at'>[]`, `seedIfNeeded(): Promise<void>`
- Produces: `<ErrorBox message onRetry/>` — "불러오지 못했어요" + 메시지 + "다시 시도" 버튼.

- [ ] **Step 1: 실패하는 테스트** (`vi.mock('../../src/lib/supabase')`로 대체)
  - AuthGate `shows login when no session`: `getSession` → null → `이메일`, `비밀번호` 입력칸과 `로그인` 버튼.
  - AuthGate `shows children when session`: 세션 있음 → 자식 렌더.
  - LoginPage `shows error on wrong password`: `signInWithPassword` 에러 → `이메일 또는 비밀번호가 맞지 않아요`.
  - useTable `exposes error`: select가 `{ error: { message: 'Failed to fetch' } }` → `error`가 null이 아님, `loading` false. 이 상태의 페이지에 `ErrorBox`가 뜨고 `다시 시도` 클릭 시 select가 다시 호출됨.
  - seed `SEED_APPROVAL_LINES`: 정확히 5개, 순서와 내용이 설계 문서와 같음 — 예: 4번째는 `{ name: '학급 운영물품', steps: [{role:'행정실장',type:'협조'},{role:'학년부장',type:'결재'},{role:'교감',type:'결재'}] }`, 5번째 `초과근무: 교감 → 교장`, 모두 `favorite: true`, `sort_order` 0~4.
  - seed `seedIfNeeded skips when seeded`: `user_settings.seeded = true`이면 insert 호출 없음. 행이 없으면 결재라인 5개 insert 후 `user_settings`에 `seeded: true` upsert.
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3:** 구현. 로그인 상태는 supabase-js 기본(localStorage 유지). 회원가입 화면은 만들지 않는다. 로그인 직후 `seedIfNeeded()` 한 번 호출. Layout 사이드바 아래에 `로그아웃` 버튼.
- [ ] **Step 4:** PASS → **Step 5:** Commit `feat: auth gate, table hook, seed data`.

---

### Task 5: 암호화 모듈 (vault)

**Files:**
- Create: `src/lib/vault.ts`
- Test: `tests/lib/vault.test.ts`

**Interfaces:**
- Produces:
  - `deriveKey(password: string, saltB64: string): Promise<CryptoKey>` — PBKDF2-SHA256, 310000회, AES-GCM 256.
  - `newSalt(): string` (16바이트 base64)
  - `encryptJson(key: CryptoKey, data: unknown): Promise<{ secret: string; iv: string }>` — iv 12바이트 랜덤.
  - `decryptJson<T>(key: CryptoKey, secret: string, iv: string): Promise<T>`
  - `makeVerifier(key): Promise<{ verifier: string; iv: string }>` — 고정 문자열 `'school-guide-vault-v1'` 암호화.
  - `checkKey(key, verifier, iv): Promise<boolean>` — 복호화 실패 시 false(예외 던지지 않음).
  - `AccountSecret = { username: string; password: string; memo: string }`

- [ ] **Step 1: 실패하는 테스트** (Node 24의 `globalThis.crypto.subtle` 사용)
  - `round trips`: `{username:'school01', password:'P@ss!한글', memo:''}` 암호화 → 복호화 결과가 같음.
  - `ciphertext hides plaintext`: `secret`에 `'P@ss'`가 포함되지 않음.
  - `fresh iv each time`: 같은 데이터 두 번 암호화 → `iv`가 다름.
  - `wrong password rejected`: 비밀번호 A로 verifier 생성 → B로 만든 키로 `checkKey` → `false`, A → `true`.
  - `decrypt with wrong key throws`: B 키로 `decryptJson` → reject.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** Commit `feat: client-side vault crypto`.

---

### Task 6: 결재라인 화면

**Files:**
- Create: `src/features/approval/formatSteps.ts`, `src/features/approval/ApprovalPage.tsx`
- Test: `tests/features/approval/formatSteps.test.ts`, `tests/features/approval/ApprovalPage.test.tsx`

**Interfaces:**
- Consumes: `useTable<ApprovalLine>('approval_lines', { orderBy: 'sort_order', ascending: true })`
- Produces: `formatSteps(steps: ApprovalStep[]): string` — 홈 화면도 사용.

- [ ] **Step 1: 실패하는 테스트**
  - `formatSteps` 일반: 공가 단계 → `'학년부장 → 교감 → 교장'`.
  - `formatSteps` 협조: 학급 운영물품 → `'[협조] 행정실장 → 학년부장 → 교감'`.
  - `formatSteps` 빈 배열 → `''`.
  - 페이지 `lists lines in order`: useTable 모킹(시드 5개) → 표의 행 순서가 공가, 41조, 조퇴, 학급 운영물품, 초과근무.
  - 페이지 `toggles favorite`: ⭐ 클릭 → `update(id, { favorite: false })` 호출.
  - 페이지 `add line`: `+ 결재라인 추가` → 이름 `출장`, 단계 `교무부장`(결재), `교감`(결재) 입력 → 저장 → `add`가 `{ name:'출장', steps:[...], sort_order: 5 }`로 호출.
  - 페이지 `move up`: 두 번째 행 `▲` → 두 행의 `sort_order`가 맞바뀌는 `update` 두 번.
- [ ] **Step 2:** FAIL → **Step 3:** 구현. 편집 폼에서 단계마다 직위 입력칸 + `결재/협조` 선택 + 위아래·삭제 버튼, `+ 단계 추가`. 메모 한 줄. 삭제는 `confirm`으로 확인.
- [ ] **Step 4:** PASS → **Step 5:** Commit `feat: approval lines page`.

---

### Task 7: 내선번호 화면 + 붙여넣기 등록

**Files:**
- Create: `src/features/contacts/parsePaste.ts`, `src/features/contacts/ContactsPage.tsx`
- Test: `tests/features/contacts/parsePaste.test.ts`, `tests/features/contacts/ContactsPage.test.tsx`

**Interfaces:**
- Produces: `parseContactPaste(text: string): { rows: Pick<Contact,'department'|'name'|'role'|'extension'>[]; errors: { line: number; text: string }[] }` — 열 순서 부서·이름·직위·내선, 탭으로 구분(엑셀 복사 형식).
- Produces: `groupByDepartment(contacts: Contact[]): { department: string; items: Contact[] }[]` — 부서는 처음 나온 순서, 부서 안은 내선번호 오름차순.

- [ ] **Step 1: 실패하는 테스트**
  - `parses tab rows`: `'교무실\t박○○\t교감\t100\n3학년\t최○○\t3-1 담임\t231'` → 2행.
  - `handles CRLF and blank lines`: `\r\n` 줄바꿈 + 빈 줄 + 끝 공백 → 빈 줄 무시, 값 trim.
  - `skips header`: 첫 줄이 `부서\t이름\t직위\t내선`이면 건너뜀(첫 칸이 `부서`일 때).
  - `reports bad lines`: 칸이 3개 미만인 줄 → `errors`에 `{ line: 2, ... }`(1부터 세는 원본 줄 번호), 나머지는 정상 처리.
  - `role optional`: 칸 3개(`부서\t이름\t내선`)면 role `''`, 마지막 칸을 내선으로.
  - `groupByDepartment` 순서 확인.
  - 페이지 `search filters`: `김`을 입력하면 이름·부서·직위에 `김`이 들어간 행만 남음.
  - 페이지 `tel link`: 내선 `110`은 `href="tel:110"`.
  - 페이지 `paste preview adds only`: 붙여넣기 → 미리보기 2행 + 오류 1줄 안내 → `등록` → `add` 2번, `remove`·`update` 호출 없음.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** Commit `feat: contacts page with paste import`.

---

### Task 8: 사이트 계정 화면 + 잠금

**Files:**
- Create: `src/features/accounts/VaultContext.tsx`, `src/features/accounts/AccountsPage.tsx`
- Test: `tests/features/accounts/VaultContext.test.tsx`, `tests/features/accounts/AccountsPage.test.tsx`

**Interfaces:**
- Consumes: `vault.ts` 전부, `useTable<Account>('accounts')`, `user_settings` 행.
- Produces: `useVault(): { status: 'loading' | 'needs-setup' | 'locked' | 'unlocked'; setup(pw: string): Promise<void>; unlock(pw: string): Promise<boolean>; lock(): void; encrypt(d: AccountSecret); decrypt(a: Account): Promise<AccountSecret> }` — 키는 메모리(React state)에만 둔다. 잠금을 풀고 10분(`AUTO_LOCK_MS = 10 * 60 * 1000`) 뒤 `lock()`.

- [ ] **Step 1: 실패하는 테스트**
  - `needs setup when no verifier`: `user_settings.vault_verifier` null → `needs-setup`.
  - 설정 화면에 경고 문구 `잠금 비밀번호를 잊으면 저장된 계정 정보는 복구할 수 없어요`가 보이고, 비밀번호 확인칸이 다르면 저장 버튼이 비활성.
  - `unlock wrong password`: `unlock('틀림')` → false, status `locked`, `user_settings` update 호출 없음, 화면에 `잠금 비밀번호가 맞지 않아요`.
  - `auto locks after 10 minutes`: `vi.useFakeTimers()`, unlock 성공 → 9분 59초엔 `unlocked`, 10분 지나면 `locked`.
  - 페이지 `locked hides secrets`: 잠김 상태에서 사이트 이름·주소는 보이고 아이디·비밀번호 칸은 `🔒`.
  - 페이지 `copy password`: 풀린 상태에서 `복사` → `navigator.clipboard.writeText`가 복호화된 비밀번호로 호출. 비밀번호는 기본 `••••••`, `보기` 누르면 표시.
  - 페이지 `save encrypts`: 새 계정 저장 시 `add`에 넘어간 객체에 평문 비밀번호가 없고 `secret`, `iv`가 있음.
- [ ] **Step 2:** FAIL → **Step 3:** 구현. 잠금 비밀번호 변경 기능은 만들지 않는다(YAGNI).
- [ ] **Step 4:** PASS → **Step 5:** Commit `feat: encrypted site accounts`.

---

### Task 9: 비품 화면

**Files:**
- Create: `src/features/supplies/SuppliesPage.tsx`
- Test: `tests/features/supplies/SuppliesPage.test.tsx`

**Interfaces:**
- Consumes: `useTable<Supply>('supplies', { orderBy: 'name', ascending: true })`

- [ ] **Step 1: 실패하는 테스트**
  - `lists supplies`: `실물화상기 — 교무실 캐비닛 2번 — 이○○ (120)` 형태로 표시.
  - `search`: `캐비닛` 입력 → 위치에 그 말이 있는 행만.
  - `add`: 이름·있는 곳·담당자·담당 내선·메모 입력 후 저장 → `add` 호출.
  - `empty`: 행이 없으면 `아직 등록한 비품이 없어요`.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** Commit `feat: supplies page`.

---

### Task 10: 업무 기록 + 첨부파일

**Files:**
- Create: `src/features/worklogs/files.ts`, `src/features/worklogs/filterLogs.ts`, `src/features/worklogs/WorkLogsPage.tsx`
- Test: `tests/features/worklogs/files.test.ts`, `tests/features/worklogs/filterLogs.test.ts`, `tests/features/worklogs/WorkLogsPage.test.tsx`

**Interfaces:**
- Produces: `MAX_FILE_BYTES = 20 * 1024 * 1024`
- Produces: `makeStoragePath(userId: string, logId: string, fileName: string): string` — `${userId}/${logId}/${uuid}.${ext}` (확장자는 소문자 ASCII만, 없으면 생략).
- Produces: `uploadWorkFile(userId, logId, file: File): Promise<WorkFile>` — 크기 초과 시 `Error('20MB가 넘는 파일은 올릴 수 없어요')`.
- Produces: `downloadWorkFile(f: WorkFile): Promise<void>` — `createSignedUrl(path, 60, { download: f.file_name })`로 받아 새 창/다운로드.
- Produces: `filterWorkLogs(logs: WorkLog[], query: string, tag: string | null): WorkLog[]` — 제목·메모·태그 검색, 최신 날짜순.
- Produces: `allTags(logs: WorkLog[]): string[]` — 중복 없이 가나다순.

- [ ] **Step 1: 실패하는 테스트**
  - `storage path is ascii`: `makeStoragePath('u1','l1','체험학습 계획서.HWP')` → `/^u1\/l1\/[0-9a-f-]{36}\.hwp$/`.
  - `path without extension`: `'메모'` → `.`로 끝나지 않음.
  - `rejects big file`: 20MB + 1바이트 `File` → reject, storage upload 호출 없음.
  - `keeps original name`: 업로드 후 insert된 `work_files.file_name`이 `'체험학습 계획서.HWP'`.
  - `filterWorkLogs`: 검색어 `' 체험 '`(앞뒤 공백) → 제목에 `체험` 있는 것만; 태그 `방과후` → 그 태그만; 둘 다 → 교집합; 결과는 date 내림차순.
  - 페이지 `new log defaults to today`: `+ 새 기록` → 날짜 칸 값이 `todayLocal()`.
  - 페이지 `tag click filters`: 태그 칩 클릭 → 필터 적용, 다시 클릭 → 해제.
  - 페이지 `delete log removes files`: 기록 삭제 → storage `remove`에 그 기록의 모든 `storage_path`.
- [ ] **Step 2:** FAIL → **Step 3:** 구현. 파일 선택은 `multiple`, `accept` 제한 없음. 태그는 쉼표나 Enter로 입력.
- [ ] **Step 4:** PASS → **Step 5:** Commit `feat: work logs with attachments`.

---

### Task 11: 다이어리

**Files:**
- Create: `src/features/diary/monthGrid.ts`, `src/features/diary/DiaryPage.tsx`
- Test: `tests/features/diary/monthGrid.test.ts`, `tests/features/diary/DiaryPage.test.tsx`

**Interfaces:**
- Consumes: `useTable<DiaryEntry>('diary')`, `todayLocal`, `toLocalDateString`.
- Produces: `buildMonthGrid(year: number, month: number): (string | null)[][]` — month는 1~12, 일요일 시작 주 단위, 빈 칸 null, 날짜는 `YYYY-MM-DD`.

- [ ] **Step 1: 실패하는 테스트**
  - `nov 2026 grid`: `buildMonthGrid(2026, 11)` → 첫 줄 첫 칸 `'2026-11-01'`(일요일), 5주, 마지막 날 `'2026-11-30'`은 다섯째 주 월요일 칸.
  - `feb 2026 grid`: 28일, 앞 빈 칸 0개(2026-02-01은 일요일), 4주.
  - 페이지 `opens today by default`: 오늘 날짜가 선택된 상태.
  - 페이지 `dot on days with entry`: 내용 있는 날 칸에 `data-has-entry="true"`.
  - 페이지 `save upserts by date`: 내용 입력 후 저장 → 그 날짜 행이 없으면 `add`, 있으면 `update`. 내용을 비우고 저장하면 `remove`.
- [ ] **Step 2:** FAIL → **Step 3:** 구현(이전/다음 달 버튼). → **Step 4:** PASS → **Step 5:** Commit `feat: diary calendar`.

---

### Task 12: 홈 + 통합 검색

**Files:**
- Create: `src/lib/search.ts`, `src/features/home/HomePage.tsx`
- Test: `tests/lib/search.test.ts`, `tests/features/home/HomePage.test.tsx`

**Interfaces:**
- Consumes: 모든 테이블의 `useTable`, `formatSteps`, `todayLocal`, `formatKoreanDate`.
- Produces: `SearchHit = { kind: 'approval' | 'contact' | 'account' | 'supply' | 'worklog' | 'diary'; id: string; title: string; detail: string; path: string }`
- Produces: `searchAll(data: { approval: ApprovalLine[]; contacts: Contact[]; accounts: Account[]; supplies: Supply[]; worklogs: WorkLog[]; diary: DiaryEntry[] }, query: string): SearchHit[]`

- [ ] **Step 1: 실패하는 테스트**
  - `empty query`: `''`, `'   '` → `[]`.
  - `finds approval`: `'체험'` → 이름에 체험이 든 결재라인 hit, `detail`은 `formatSteps` 결과, `path` `/approval`.
  - `finds contact by name and ext`: `'김'` → 이름 hit; `'110'` → 내선 hit.
  - `account matches site name only`: account의 `site_name` `'나이스'` → `'나이스'`로 찾아짐; `secret` 문자열 일부로는 찾아지지 않음.
  - `worklog by tag`: 태그 `방과후` → hit.
  - `ordering`: 결과는 kind 순서 approval → contact → account → supply → worklog → diary.
  - `case insensitive latin`: `'NEIS'`와 `'neis'` 같은 결과.
  - 홈 `favorites`: favorite인 결재라인·내선만 각 칸에 표시.
  - 홈 `today box`: 오늘 다이어리 내용 + 최근 업무 기록 3개(date 내림차순).
  - 홈 `typing shows dropdown`: 검색창에 `체험` → 결과 목록, 항목 클릭 → 해당 경로로 이동.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** Commit `feat: home with global search`.

---

### Task 13: 설정 + 전체 내보내기

**Files:**
- Create: `src/lib/exportAll.ts`, `src/features/settings/SettingsPage.tsx`
- Test: `tests/lib/exportAll.test.ts`

**Interfaces:**
- Produces: `buildExportZip(data: { tables: Record<string, unknown[]>; files: { path: string; name: string; blob: Blob }[] }): Promise<Blob>` — zip 안에 `data.json`(모든 테이블, accounts는 암호화된 그대로)과 `files/<work_log_id>/<원래 파일명>`.
- Produces: `exportAll(): Promise<void>` — 모든 테이블 select + 파일 다운로드 → zip → `학교길라잡이-백업-YYYY-MM-DD.zip` 저장.

- [ ] **Step 1: 실패하는 테스트**
  - `zip contains data.json`: jszip으로 다시 열어 `data.json`의 `accounts[0].secret`이 입력값 그대로(복호화 안 됨).
  - `zip keeps korean file names`: `files/l1/계획서.hwp` 항목 존재.
  - `duplicate names`: 같은 기록에 같은 이름 두 개 → 두 번째는 `계획서 (2).hwp`.
- [ ] **Step 2:** FAIL → **Step 3:** 구현. 설정 화면: `전체 내보내기` 버튼(진행 중 표시), `로그아웃`, 안내 문구 `학기마다 한 번 백업해 두세요`.
- [ ] **Step 4:** PASS → **Step 5:** Commit `feat: settings and full export`.

---

### Task 14: 배포 + 잠들기 방지 + 설치 안내

**Files:**
- Create: `.github/workflows/deploy.yml`, `.github/workflows/keepalive.yml`, `docs/설치안내.md`, `README.md`(짧게)

- [ ] **Step 1:** `deploy.yml` — `main` push와 수동 실행에서 Node 24로 `npm ci`, `npm test`, `npm run build`(env `VITE_SUPABASE_URL: ${{ vars.SUPABASE_URL }}`, `VITE_SUPABASE_ANON_KEY: ${{ vars.SUPABASE_ANON_KEY }}`), `actions/upload-pages-artifact` + `actions/deploy-pages`.
- [ ] **Step 2:** `keepalive.yml` — `schedule: cron '0 0 */3 * *'` + 수동 실행. `curl -fsS "$SUPABASE_URL/rest/v1/approval_lines?select=id&limit=1" -H "apikey: $KEY"` (RLS 때문에 빈 배열이 정상). 실패하면 작업이 실패로 표시되도록.
- [ ] **Step 3:** `docs/설치안내.md` — 사용자가 따라 할 순서:
  1. Supabase 가입 → 새 프로젝트(지역 Northeast Asia (Seoul)) → SQL Editor에 `supabase/schema.sql` 붙여넣고 실행
  2. Authentication → Users → Add user(이메일·비밀번호, Auto Confirm) → Sign In / Providers에서 "Allow new users to sign up" 끄기
  3. Project Settings → API에서 Project URL과 anon(public) key 복사
  4. GitHub 공개 저장소 만들기 → 코드 올리기 → Settings → Secrets and variables → Actions → **Variables**에 `SUPABASE_URL`, `SUPABASE_ANON_KEY` → Settings → Pages → Source: GitHub Actions
  5. Actions 탭에서 배포 완료 확인 → 주소 열기 → 로그인 → 사이트 계정에서 잠금 비밀번호 정하기
  6. 휴대폰 브라우저에서 같은 주소 → "홈 화면에 추가"
  7. 로컬에서 돌려보고 싶을 때: `.env.local`에 두 값 넣고 `npm run dev`
- [ ] **Step 4: 배포 점검** (사용자와 함께, 실제 Supabase로)
  - 시크릿 창에서 주소 열기 → 로그인 화면만 보임.
  - `curl "<URL>/rest/v1/contacts?select=*" -H "apikey: <anon>"` → `[]` (로그인 없이 데이터 안 나옴).
  - 로그인 → 결재라인 5개가 보임 → 하나 고치고 휴대폰에서 바뀐 것 확인.
  - 업무 기록에 한글 이름 `.hwp` 올리고 내려받기 → 원래 이름으로 받아짐.
  - 사이트 계정 하나 저장 → Supabase Table Editor에서 `accounts.secret`이 알아볼 수 없는 문자열인지 확인.
  - Actions → keepalive 수동 실행 → 성공.
- [ ] **Step 5:** Commit `chore: deploy, keepalive, setup guide`.
