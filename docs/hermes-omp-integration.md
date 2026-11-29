# Hermes에서 OMP로 코딩 작업 위임하기

Hermes는 사용자 요청을 해석하고 작업을 위임한 뒤 결과를 검증합니다. MCP 브리지는 작업 디렉터리와 완료 기준을 OMP에 전달하고, OMP는 한 번의 실행으로 분석이나 수정을 수행합니다.

## 연결

[README의 설정 예시](../README.md#hermes-config-example)를 활성 Hermes 프로필에 적용합니다. `mcp_servers`에 브리지를 등록하고, `skills.external_dirs`에 저장소의 `skills` 디렉터리를 추가합니다. 서버 키는 `oh-my-pi`를 사용합니다.

```bash
hermes mcp test oh-my-pi
hermes chat
```

첫 명령에서 `delegate_coding_task`와 `doctor`가 발견되는지 확인합니다. 새 채팅에서 사용자의 실제 작업을 요청하거나, `/omp-delegation`으로 스킬을 직접 불러올 수 있습니다.

## 위임 요청 예시

| 사용자 요청 | Hermes의 작업 |
|---|---|
| “`/work/example`에서 설정 파일을 찾고 읽는 경로를 추적해줘.” | `inspect`로 위임합니다. 관련 파일과 진입점을 요청하고 핵심 근거를 직접 확인합니다. |
| “`/work/example`에서 빈 설정값 처리 오류를 고쳐줘.” | 기존 변경을 확인하고 `edit`로 위임합니다. 수정 후 diff와 관련 테스트를 확인합니다. |

분석 위임의 MCP 인자 예시는 다음과 같습니다.

```json
{
  "cwd": "/work/example",
  "intent": "inspect",
  "task": "Trace configuration loading and identify which file handles empty values.",
  "acceptanceCriteria": "Cite the entry point and the function that applies defaults."
}
```

`inspect`는 OMP의 읽기·검색 도구를 사용합니다. `edit`은 파일 편집 도구를 추가합니다. 셸 명령과 테스트는 Hermes가 실행합니다. `cwd`는 MCP 서버가 접근할 수 있는 절대 경로이며 OMP는 MCP 서버 계정의 권한으로 실행됩니다.

## 오류가 발생했을 때

- **도구가 목록에 없음** — 활성 프로필의 MCP 설정과 `tools.include`를 확인합니다. `hermes mcp test oh-my-pi`로 연결을 확인한 뒤 새 채팅을 엽니다.
- **`omp_unavailable`** — `doctor`를 호출해 OMP 실행 경로를 확인합니다. Bun이 필요한 설치라면 `BUN_BIN`에 실제 실행 파일의 절대 경로를 지정합니다.
- **`invalid_workspace`** — Hermes의 터미널과 MCP 서버가 같은 체크아웃을 볼 수 있는지 확인합니다.
- **`omp_failed`** — 반환된 메시지에서 실행 또는 모델 오류를 확인합니다. `doctor`는 실행기만 확인하므로 모델 인증이나 모델 설정은 별도로 확인합니다.
- **`workspaceNeedsReview: true`** — 파일 수정 중 중단됐을 수 있습니다. 현재 상태와 diff를 먼저 확인하고 남은 작업만 이어갑니다.
- **`timeout`** — 필요한 경우 `OMP_TIMEOUT_MS`를 조정합니다. Hermes의 `timeout`은 초 단위이며 브리지의 제한보다 몇 초 길게 설정합니다.

원시 응답이 필요한 MCP 클라이언트는 기존 `prompt` 도구에서 `mode: "text"` 또는 `mode: "json"`을 선택할 수 있습니다.
