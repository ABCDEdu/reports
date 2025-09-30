# ABCDEdu Project 생기부 — Static App + Cloudflare Pages Functions

## 배포 (Cloudflare Pages)
1. 새 Pages 프로젝트 생성 후 이 폴더를 연결합니다.
2. Build command: 없음, Output dir: `/`.
3. 환경변수(Project → Settings → Environment Variables) 추가:
   - `OPENAI_API_KEY`: OpenAI API 키
   - `ACCESS_CODE`: 접속 코드 (예: `abcdedu01!`)
4. Functions 활성화 확인 (`functions/api/chat.js` 사용).

## 로컬 실행
Functions 호출이 필요하므로 `wrangler`로 미리보기 실행을 권장합니다.

```bash
npx wrangler pages dev . --compatibility-date=2024-10-01
```

환경변수는 프로젝트 루트의 `.dev.vars` 파일로 설정하세요(커밋 금지):

```
OPENAI_API_KEY=sk-...
ACCESS_CODE=abcdedu01!
```

## 사용법
- 상단에서 접속 코드를 입력한 뒤, 학생/과목/활동을 작성하고 “생기부 작성” 클릭.
- 선택한 수업(공통문구)은 결과의 첫 문장으로 자동 삽입됩니다.
- 결과는 스트리밍으로 표시되며 복사/다운로드/중지 가능.

## 보안
- OpenAI 키는 클라이언트에 노출되지 않으며 서버(Functions) 환경변수만 사용합니다.
- 접속 코드는 간단한 게이트로 필요 시 대시보드에서 즉시 변경하세요.
# reports
# reports
