# 장편서재 — 별도 백엔드 버전 (Supabase)

`../artifact.html`(화면 시안)과 같은 화면을 **진짜 서버(Supabase: PostgreSQL + 로그인 + 실시간)** 위에서 돌리는 버전입니다.
아티팩트의 공유 DB는 '기여자' 권한이 있는 사람만 쓸 수 있어서 일반 독자에게 열 수 없지만, 이 버전은 누구나 읽고 로그인하면 쓸 수 있습니다.

```
backend/
├─ supabase/schema.sql   테이블 · 권한(RLS) · 한도(트리거) · 구매(RPC)   ← 핵심
├─ web/                  정적 사이트 (빌드 불필요)
│   ├─ index.html        화면 (build_web.py가 ../artifact.html에서 생성)
│   ├─ supa-db.js        화면 ↔ Supabase 변환 어댑터
│   └─ config.js         Supabase URL / anon 키 입력
├─ build_web.py          artifact.html → web/index.html 변환 (화면 코드를 한 벌만 유지)
└─ test/                 스키마·권한 시험(rls.test.mjs) + 화면까지 포함한 종단 시험(e2e.test.mjs)
```

## 켜는 방법 (약 10분)
1. [supabase.com](https://supabase.com)에서 프로젝트를 만듭니다.
2. **SQL Editor**에 `supabase/schema.sql` 전체를 붙여넣고 실행합니다. (다시 실행하면 데이터가 지워지니 처음 한 번만)
3. **Authentication → Providers → Email** 을 켭니다. 이 앱은 이메일로 받은 **6자리 코드**로 로그인합니다.
   **Authentication → Email Templates → Magic Link** 본문에 `{{ .Token }}` 을 넣어 코드가 메일에 보이게 하세요.
4. **Settings → API** 의 *Project URL* 과 *anon public* 키를 `web/config.js` 에 넣습니다. (**service_role 키는 절대 넣지 마세요**)
5. `web/` 폴더를 Netlify / Cloudflare Pages / Vercel / GitHub Pages 아무 곳에나 올리면 끝입니다. 로컬 확인은 `python3 -m http.server -d web`.
6. 화면을 고치면 `python3 build_web.py` 로 `web/index.html` 을 다시 만듭니다.

`config.js` 가 비어 있으면 화면은 이 브라우저에만 저장하는 로컬 모드로 동작합니다.

## 서버가 지키는 규칙 (화면을 우회해도 안 뚫림)
| 규칙 | 구현 |
|---|---|
| 가격 0~15,000원, 1화 최대 10,000자 | `check` 제약 |
| 내 작품·회차·본문만 수정/삭제, 남의 이름으로 글·댓글 불가 | RLS 정책 |
| 유료 본문은 무료 화·구매자·작가만 읽음 | `chapter_bodies` RLS (목차 메타 `chapters`는 공개) |
| 구매 가격은 서버 값으로 기록, `sales` 직접 insert 불가 | `purchase_work()` RPC |
| 새 작품 하루 1개, AI 생성·편집 작품 7일 2개 | `works` 트리거 (한국 시간 0시 기준) |
| 이어 올리는 회차 하루 3개(AI 생성·편집 1개). 등록 후 1시간 안의 분량·완결작은 제한 없음 | `chapters` 트리거 |
| 구매자 개인정보 비공개, 판매·신고 **숫자**만 공개 | `works_view` |

## ⚠️ 실제 돈을 받기 전에 반드시 할 일
- **`purchase_work()` 는 모의 결제입니다.** 지금은 로그인한 누구나 무료로 호출해 작품을 '구매'할 수 있습니다.
  결제를 붙일 때는 `revoke execute on function purchase_work(text) from authenticated;` 로 막고,
  PG(토스페이먼츠 등)의 결제 승인 검증 뒤 **Edge Function(service_role)** 에서만 판매를 기록하세요.
- 통신판매중개업 신고, 작가 정산·세금(사업소득 3.3%), 환불 규정은 별도로 정리해야 합니다.
- 복사·캡처 방지는 웹에서 한계가 있습니다(억제·추적 목적). 본문이 브라우저에 내려오는 순간 완전한 차단은 불가능합니다.
- 목록 조회는 Supabase 기본 한도(1,000행)에서 잘립니다. 작품이 늘면 페이지 단위 조회로 바꾸세요.
- 예시 작품 6개는 화면에 내장된 가짜 데이터라 서버에 없습니다. 실서비스 전에 `SEED` 를 지우세요.

## 시험
```bash
cd test && npm install
node rls.test.mjs   # 스키마·권한·한도 37개 시나리오 (PGlite = WASM 포스트그레스)
node e2e.test.mjs   # 화면 + 어댑터 + 실제 스키마 종단 18개 시나리오 (Playwright 필요)
```
`e2e.test.mjs` 는 브라우저의 `supabase` 클라이언트를 얇은 대역으로 바꾸고 모든 요청을 PGlite의 RLS 역할로 실행합니다.
**실제 Supabase 서버(PostgREST·Auth·Realtime)에는 아직 붙여 보지 않았습니다.** 첫 배포 때 로그인(이메일 코드)과 실시간 갱신을 직접 확인하세요.
