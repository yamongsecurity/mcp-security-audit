# MCP Security Audit 한국어 가이드

[English](../../README.md) · **한국어** · [日本語](../ja/README.md) · [简体中文](../zh-CN/README.md) · [Español](../es/README.md)

**AI 개발 도구가 어떤 MCP 서버를 실행할 수 있고, 어디까지 접근을 허용했는지 실행 전에 확인하세요.**

MCP Security Audit은 내 컴퓨터와 프로젝트에 있는 MCP(Model Context Protocol) 설정을 읽습니다. 비밀번호가 실행 인자에 남아 있는지, 서버에 너무 넓은 권한을 주었는지, 동료가 올린 변경에 새 서버가 추가됐는지 확인할 수 있습니다.

- **오프라인 검사** — 설정된 명령을 실행하거나 서버에 연결하지 않습니다. 설정 파일은 읽기만 합니다.
- **민감정보 보호** — 보고서에서 비밀 값을 가리고 서버 별칭, 설정 URL, 개인 경로를 생략합니다. 인식한 패키지 이름이나 환경변수 이름이 남을 수 있으니 공유 전에 확인하세요.
- **조치 방법 안내** — 보고서의 규칙 ID를 [38개 탐지 규칙과 조치 방법](rules.md)에서 찾으면 무엇을 바꾸고 다시 확인할지 알 수 있습니다.

[빠른 시작](#빠른-시작) · [검사 대상](#검사-대상-선택) · [클라이언트별 준비](#클라이언트별-준비-방법) · [결과 해석](#결과-읽기) · [권한 변경](#서버와-권한-변경-비교) · [공급망](#패키지-버전과-보안-권고-대조) · [CI 연동](#github-actions-연동)

서버가 AI에 제공하는 도구 설명과 스키마는 저장한 `tools/list` 사본으로 오프라인 검사할 수 있습니다. [도구 목록 검사 예제](rules.md#mcp-도구-목록)를 참고하세요.

## 빠른 시작

Linux, macOS, Windows에서 사용할 수 있습니다. 최소 요구 버전은 Node.js 18이며, 새 설치에는 현재 지원되는 LTS 버전을 권장합니다. 단일 실행 파일에는 별도 패키지 설치, 계정 또는 API 키가 필요하지 않습니다. npm 레지스트리에는 게시하지 않습니다.

**[v1.0.0-rc.1 사전 릴리스](https://github.com/yamongsecurity/mcp-security-audit/releases/tag/v1.0.0-rc.1)**는 시험용입니다. 클라이언트 프로필 11개와 규칙 28개가 들어 있으며, 현재 체크아웃의 `--list-clients`, `--client`, `--tools-list` 기능은 포함하지 않습니다. `check-mcp-posture.mjs`와 `LICENSE`를 받고 [무결성을 검증](../reporting.md#verify-a-github-release)한 뒤 `node check-mcp-posture.mjs --help`를 실행하세요. 아래 예제는 최신 저장소에서 실행하세요. 단일 파일과 로컬 npm 패키지의 설치·업그레이드 방법은 [설치 안내](../reporting.md#install-and-upgrade)를 참고하세요.

저장소를 내려받은 뒤 루트 디렉터리에서 예제 파일을 검사합니다. 이미 저장소가 있다면 마지막 명령만 실행하세요. `--path`를 지정했으므로 개인 설정은 읽지 않습니다.

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

예제에는 의도적으로 위험한 설정이 들어 있어 **종료 코드가 `1`**입니다. 다음은 실제 출력 중 한 건입니다. CLI 메시지와 규칙 ID는 영어로 표시됩니다.

```text
[HIGH] DB_PASSWORD | Custom #1 mcpServers[1].args[2] | @modelcontextprotocol/server-postgres
  Database password in process arguments. Use a credential provider. <redacted>
```

`mcpServers[1].args[2]`는 **첫 번째 서버의 세 번째 실행 인자**를 가리킵니다. 서버 번호는 1부터, 인자 번호는 0부터 시작합니다. 이 예제는 데이터베이스 연결 문자열에 비밀번호를 넣어 프로세스 목록에 노출될 수 있습니다. 인증정보를 별도로 제공하도록 바꾸고 같은 명령으로 다시 검사하세요. 이 서버의 `RETIRED` 경고는 패키지 지원 종료에 관한 별도 항목입니다.

## 검사 대상 선택

프로젝트에서 [단일 스크립트](../../scanner/check-mcp-posture.mjs)만 사용해도 됩니다. 아래 예제는 저장소 루트 기준입니다. 다른 위치에서 실행한다면 스크립트와 입력 파일의 경로를 조정하세요.

```sh
node scanner/check-mcp-posture.mjs --inventory
```

`--inventory`는 경고가 없는 서버까지 보여 줍니다. 연결 방식, 실행 도구, 설정에서 확인한 패키지와 버전, 명시된 활성화 여부, 경고 수를 확인하세요. 비활성화된 서버도 검사하므로 경고가 종료 코드에 반영될 수 있습니다.

| 검사할 대상 | 명령에 추가할 옵션 |
| --- | --- |
| 사용자·관리자·현재 프로젝트의 알려진 설정 | 별도 경로 지정 없이 실행 |
| 특정 JSON, JSONC, TOML 또는 YAML 파일 | `--path .mcp.json` 또는 `--path .codex/config.toml` |
| 여러 설정 파일 | `--path .mcp.json --path .cursor/mcp.json` |
| 프로젝트 하위의 알려진 설정 | `--workspace .` |
| [일부 Node 실행에서 프록시 환경변수 누락 확인](../scanning.md#proxy-checks) | `--require-proxy` |

### 클라이언트별 준비 방법

현재 `main`에는 [MCP 설정 프로필 111개](../clients.md#what-to-prepare)가 있습니다. 프로필 목록과 입력 안내는 사전 릴리스 v1.0.0-rc.1 이후에 추가됐습니다. **95개는 설정 파일이 정해진 위치에 있다면 추가 준비 없이 기본 명령 한 번으로 검사합니다.**

| 사용자가 준비할 것 | 프로필 수 | CLI 표시 | 검사 방법 |
| --- | ---: | --- | --- |
| [제품별 기본 경로](../clients.md#automatic-discovery)에 있는 설정 | 89 | `auto` | 파일을 지정하지 않고 실행합니다. |
| [공유 프로젝트 파일](../clients.md#shared-project-files) | 6 | `shared` | `.mcp.json`, `mcp.json`, `mcp_servers.json` 중 해당 파일이 있는 폴더에서 같은 명령을 실행합니다. |
| [llama.cpp 설정 경로](../scanning.md#llamacpp-deployments-and-web-ui) | 1 | `auto` | 아래 환경 변수가 전달된 상태로 실행하거나 파일을 직접 지정합니다. |
| [기존 설정 파일 선택](../scanning.md#browser-use-webui-and-mcpo) | 2 | `export` | mcpo의 `--config` 파일이나 Browser Use WebUI의 MCP 업로드 파일 또는 저장한 UI 설정을 선택합니다. |
| [MCP JSON 선택 또는 준비](../clients.md#prepared-exports) | 13 | `export` | 제품별 형식에 맞는 내보내기 파일이나 MCP 설정 부분만 담은 JSON을 지정합니다. |

예를 들어 FastMCP CLI와 Apify mcpc가 같은 `mcp.json`을 쓰면 한 번만 검사합니다. 파일만으로 앱의 설치 여부나 실제 사용 여부를 판단할 수 없습니다.

**llama.cpp**는 스캐너가 실행되는 환경에서 `LLAMA_ARG_MCP_SERVERS_CONFIG`로 서버 설정 경로를, `LLAMA_ARG_UI_CONFIG_FILE`로 웹 UI 기본 설정 경로를 찾습니다. 경로가 이미 전달된다면 별도 작업은 없습니다. 서비스나 컨테이너 안에만 변수가 있다면 스캐너에서 읽을 수 있는 파일을 직접 지정하세요. CLI의 `auto` 90개에는 이 조건부 프로필이 포함됩니다. 개인 브라우저 설정은 웹 UI에서 내보내야 하며 기본 내보내기에는 사용자 지정 헤더가 빠집니다.

`--list-clients`로 ID를 찾고 `--client-info ID`를 단독 실행하면 입력 형식과 예시, 검사 한계를 영어로 확인할 수 있습니다. 안내 명령은 설정 파일이나 환경 변수 값을 읽지 않습니다. 아래의 검사 명령 중 해당하는 것을 골라 예시 경로를 실제 파일 경로로 바꾸세요.

```sh
node scanner/check-mcp-posture.mjs --list-clients
node scanner/check-mcp-posture.mjs --client-info cherry-studio
node scanner/check-mcp-posture.mjs --client llama-cpp --path ./server-config.json --inventory
node scanner/check-mcp-posture.mjs --client mcpo --path ./mcpo-config.json --inventory
node scanner/check-mcp-posture.mjs --client browser-use --path ./ui-settings.json --inventory
node scanner/check-mcp-posture.mjs --client cherry-studio --path ./mcp-servers.json --inventory
```

내보내기에 로그인이 필요하면 원래 앱에서 진행하세요. 스캐너는 계정 정보를 요청하지 않으며 앱 데이터베이스나 브라우저 저장소를 검사하지 않습니다. Cherry Studio, DeepChat, ChatWise는 선택한 JSON에 있는 설정만 검사합니다.

### 사본과 사용자 지정 경로

기본 검사는 [VS Code와 Insiders의 프로필별 `mcp.json` 및 Continue 설정](../scanning.md#vs-code-and-continue)을 찾습니다. Continue는 사용자 설정 폴더(`CONTINUE_GLOBAL_DIR` 또는 `~/.continue`)와 프로젝트의 `.continue/mcpServers/`에서 JSON과 YAML을 읽습니다. `--workspace`에서는 프로젝트 위치만 검사합니다. 프로필에 남은 설정만으로 현재 사용 여부를 판단하지 않습니다.

[Hugging Face Chat UI와 Sim](../scanning.md#chat-ui-and-sim)은 MCP 설정만 담은 JSON 파일을 각각 `--client huggingchat-ui --path FILE`, `--client sim --path FILE`로 지정하세요. 브라우저 저장소나 계정에 접근하지 않습니다.

Chatbox Desktop의 사용자 지정 서버와 QwenPaw 기본 워크스페이스의 MCP 설정은 [원본 파일](../clients.md#automatic-discovery)에서 찾습니다. 기존 사본이 남아 있으면 원본과 사본이 각각 집계됩니다. QwenPaw의 다른 워크스페이스는 `--client qwenpaw --path FILE`로 서버별 YAML을 지정하세요. 별도 자격 증명 파일은 읽지 않습니다.

예를 들어 Msty Studio의 도구 한 개를 담은 JSON 객체를 `~/.mcp-security-audit/clients/msty.json`에 저장하면 이후 `--inventory` 실행 시 자동으로 찾습니다. 프로젝트 전용 사본은 `./.mcp-security-audit/clients/<id>.json`에 둡니다. [프로필별 입력 형식](../clients.md#prepared-exports)을 확인하세요. 내보낸 파일에 인증 정보가 남을 수 있으니 버전 관리에서 제외하고 접근을 제한하세요. 스캐너가 사본을 자동으로 갱신하지 않으므로 원본을 바꿀 때 사본도 갱신하세요.

다른 위치의 설정 파일 하나를 검사하려면 `--client`와 `--path`를 함께 사용합니다.

`--path`나 `--workspace`를 지정하면 기본 자동 탐색을 생략합니다. `--workspace`는 각 루트에서 최대 5단계, 2,000개 디렉터리까지 [목록](../clients.md#automatic-discovery)의 프로젝트 설정을 찾습니다. 링크와 일반적인 의존성·빌드 디렉터리는 건너뜁니다.

로컬의 일반 파일만 사용하세요. 텍스트 파일은 최대 8 MiB이고, YAML은 최대 512 KiB이며 앵커, 별칭, 태그가 없는 단일 문서만 지원합니다. `SYMLINK` 오류가 나오면 링크 대상을 먼저 검토하고 실제 파일 경로를 `--path`로 지정하세요. [클라이언트별 설정 위치와 입력 제한](../scanning.md#auto-discovered-client-locations)에서 세부 조건을 확인할 수 있습니다.

## 결과 읽기

`HIGH`는 우선 조치가 필요한 설정, `WARN`은 의도와 범위를 검토할 설정, `INFO`는 판단에 도움이 되는 정보입니다. 별도로 **어디까지 검사했는지** 확인하세요.

| 종료 코드 | 의미와 다음 조치 |
| --- | --- |
| `0` | HIGH와 입력 오류가 없습니다. 검사 범위와 예상한 서버 수가 맞는지 확인하세요. |
| `1` | HIGH가 하나 이상 있습니다. 해당 설정을 확인하고 다시 검사하세요. |
| `2` | 입력 또는 사용법에 오류가 있습니다. 다른 파일의 경고가 표시돼도 오류부터 해결하세요. |

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --inventory --json
```

예제는 서버 2개를 검사합니다. JSON의 `schemaVersion`이 `1`인지 확인하고 `coverage.status`와 `servers`를 함께 읽으세요.

- `COMPLETE`는 선택한 범위에서 서버를 하나 이상 검사했고 보고된 누락이 없다는 뜻입니다. HIGH가 있을 수도 있습니다.
- `NO_INPUTS`는 대상 파일을 찾지 못한 경우, `NO_SERVERS`는 인식한 목록이 빈 경우, `UNSUPPORTED`는 설정 구조를 인식하지 못한 경우입니다.
- `PARTIAL`은 일부만 검사한 경우, `ERROR`는 입력 오류로 유효한 목록을 검사할 수 없었던 경우입니다. `errors`와 `coverage.limits`를 확인하세요.

## 서버와 권한 변경 비교

검토한 설정을 기준선으로 보관하면 이후에 추가된 서버나 확대된 권한을 찾을 수 있습니다. 예를 들어 같은 서버의 읽기 범위가 `/docs/public`에서 `/docs`로 넓어지면 권한 확대로 표시됩니다.

1. 신뢰할 수 있는 파일이나 워크스페이스 하나를 검토하고 `--emit-baseline`으로 기준선을 생성합니다. [안전하게 저장하는 예제](../policy.md#create-and-compare-a-baseline)처럼 성공 여부를 확인한 뒤 보관하세요. HIGH가 있어도 기준선이 출력될 수 있습니다.
2. 변경한 설정을 기존 기준선과 비교합니다. 아래 명령은 두 파일을 준비한 뒤 실행합니다.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --inventory
```

3. 신규 서버(`NEW_SERVER`), 권한 확대(`PERMISSION_EXPANSION`), 대응 관계가 불분명한 서버(`AMBIGUOUS_SERVER`)를 검토합니다. 기본 심각도는 WARN입니다. `--policy .mcp-policy.json`을 추가하면 규칙별로 HIGH를 적용할 수 있습니다.

[정책 예외](../policy.md#policy-format)는 신규 서버나 권한 확대 중 특정 변경 한 건에만 사유와 만료일을 지정합니다. 기존 보안 경고는 유지됩니다. 기준선을 새로 만들면 변경 ID도 달라집니다. 기준선의 해시로 흔한 경로 등을 추측할 수 있으므로 기준선과 변경 ID가 담긴 보고서는 비공개로 관리하세요.

업그레이드 전에는 기존 스캐너, 기준선, 정책을 함께 보관하세요. 신뢰할 수 있는 변경 전 설정에서 같은 검사 방식과 클라이언트 프로필로 새 기준선을 만드세요. 차이를 검토한 뒤 필요한 예외만 다시 승인하세요. 이전 설정을 복구할 수 없다면 현재 설정을 곧바로 새 기준선으로 승인하지 마세요. 자세한 순서는 [기준선 업그레이드 안내](../policy.md#upgrade-a-baseline)에 있습니다.

## 패키지 버전과 보안 권고 대조

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/supply-chain.json --supply-chain --lockfile tests/fixtures/npm-evidence.json
```

예제에서는 `mcp-remote`의 두 버전 기록이 같은 보안 권고에 해당합니다. Playwright는 설정과 잠금 파일의 버전이 다르고 잠금 파일만 권고에 해당합니다. 어떤 버전이 실제로 쓰이는지 확인한 뒤 두 파일을 검토하세요.

`--supply-chain`은 일부 npm·PyPI 패키지의 정확한 버전을 [내장 보안 권고 목록](../supply-chain.md#included-advisories)과 대조합니다. `--lockfile`은 `--path` 하나에 npm 잠금 파일 v2 또는 v3을 직접 지정할 때 사용합니다. 실행 요청과 패키지·버전이 정확히 일치하면 [의존 경로](../supply-chain.md#trace-an-npm-dependency)를 추적해 내장 권고에 해당하는 전이 의존성을 WARN으로 알립니다. 설치된 파일은 읽지 않습니다.

`NO_MATCH`는 수록된 범위와 일치하지 않는 경우이고 `NO_DATA`는 해당 패키지의 권고가 없는 경우입니다. 내장 자료는 자동 갱신되지 않습니다. 검토 날짜와 만료 상태를 확인하세요.

## GitHub Actions 연동

[워크플로 예제](../reporting.md#github-actions)를 사용하면 CLI 종료 코드가 `0`이고 검사 범위가 `COMPLETE`일 때만 기본 검사를 통과합니다. 공급망 검사를 켜면 유효한 권고 자료도 필요합니다.

| 선택 기능 | 설정 | 결과 |
| --- | --- | --- |
| PR 경고 | `annotations: 'true'` | GitHub Actions에 최대 10개 위치를 표시합니다. PR에서는 변경 줄과 일치하는 경고를 볼 수 있습니다. |
| Code Scanning | `upload-sarif: 'true'` | `Security → Code scanning`에 SARIF를 전송합니다. 신뢰하는 작업에만 `security-events: write` 권한을 부여하세요. |

두 기능 모두 기본값은 꺼짐입니다. 켜면 저장소 상대 경로와 줄 번호가 포함됩니다. 외부 PR 검사에는 읽기 권한만 사용하고, PR 작성자가 기준선이나 정책을 바꿀 수 없도록 별도로 제공하세요.

다른 도구와 연동할 때는 [JSON v1 또는 SARIF 2.1.0](../reporting.md)을 사용하세요. `--sarif`는 `--inventory` 또는 `--json`과 함께 쓸 수 없습니다. 기본 SARIF는 논리적 위치만 표시합니다.

## 관련 자료와 문의

- [공개 벤치마크 v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3)는 경고가 어느 설정에 해당하는지, 무엇을 먼저 바꿔야 하는지, 어떤 위험이 남는지 확인합니다. 합성 사례 100건이 모두 기대 결과와 일치했습니다. 이 중 7건은 여러 조치의 순서를 평가합니다. 소스 저장소에서 `npm run benchmark -- --v3 --check`로 재현할 수 있습니다.
- [공개 벤치마크 v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2)는 규칙 38개와 복합 위험 설명 4종을 평가합니다. 164건 중 158건이 사전 기대값과 일치했습니다. [남은 차이 6건](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2#what-the-seven-differences-mean)은 라벨 오류 5건과 프록시 검사 범위 차이 1건입니다. [추가 평가](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement)는 63건 모두 일치했습니다. 두 결과로 실환경 탐지율을 추정할 수 없습니다. 소스 저장소에서 `npm run benchmark -- --v2 --check`와 `npm run benchmark -- --supplement --check`로 각각 재현할 수 있습니다.
- [네트워크 실험](https://github.com/yamongsecurity/mcp-security-audit/tree/main/audit)은 특정 조건에서 관찰한 실제 통신 기록입니다. Docker 재현은 외부 코드를 실행하고 네트워크를 사용할 수 있습니다.
- 오탐과 누락은 가상의 값으로 재현해 [이슈로 알려 주세요](https://github.com/yamongsecurity/mcp-security-audit/issues/new?template=scanner-feedback.yml). 보안 취약점은 [비공개로 신고](../../SECURITY.md)하세요.
- [문서 목록](../README.md) · [빌드 검증](../reporting.md#package-verification) · [기여 방법](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md) · [MIT 라이선스](../../LICENSE)

세부 기술 명세와 기여 문서는 영어로 제공합니다.
