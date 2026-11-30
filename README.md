# 📒 학교 길라잡이

혼자 쓰는 온라인 교무수첩. 결재라인 · 내선번호 · 사이트 계정(암호화) · 비품 · 업무 기록(한글·PDF 첨부) · 다이어리를 한곳에서 보고, 컴퓨터와 휴대폰에서 같이 써요.

- 화면: Vite + React, GitHub Pages 배포
- 저장: Supabase (로그인, DB, 파일). 모든 표는 본인 행만 읽고 쓸 수 있어요(RLS).
- 사이트 계정의 아이디·비밀번호는 브라우저에서 잠금 비밀번호로 암호화(PBKDF2 + AES-GCM)한 뒤 저장해요.

설치는 [docs/설치안내.md](docs/설치안내.md) 를 따라 하세요.

```
npm install
npm test        # 테스트
npm run dev     # .env.local 에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 필요
npm run build
```
