# MCP 보안 탐지 규칙과 조치 방법

[English](../rules.md) · **한국어** · [日本語](../ja/rules.md) · [简体中文](../zh-CN/rules.md) · [Español](../es/rules.md)

[한국어 가이드](README.md) · [복합 위험](#복합-위험-탐지) · [인증정보](#인증정보) · [도구 목록](#mcp-도구-목록) · [접근 권한](#접근-권한과-자동-승인) · [실행](#실행-명령) · [연결](#연결과-컨테이너) · [패키지](#패키지와-공급망) · [권한 변경](#기준선과-비교한-변경)

보고서의 규칙 ID로 해당 행을 찾으세요. 설정을 바꾼 뒤에는 같은 옵션으로 다시 검사하고, 원래 서버가 여전히 검사 대상에 있는지 확인하세요. 한 설정에 여러 규칙이 적용될 수 있습니다.

## 복합 위험 탐지

같은 서버에 선언된 설정이 아래 조합에 해당하면 기존 경고에 근거와 권장 조치를 덧붙입니다. JSON과 SARIF에서는 `riskContext`로 조합을 구분합니다. 경고 수와 위치, 규칙 ID, 심각도, CI 종료 코드, 기준선 식별자는 그대로 유지됩니다.

| 조합 | 함께 확인하는 설정 | 권장 조치 |
| --- | --- | --- |
| `BROAD_FILE_APPROVAL` | 공식 파일시스템 서버가 넓거나 민감한 경로를 포함하고 파일 내용을 읽거나 변경하는 도구를 자동 승인합니다. 클라이언트의 제외 설정과 서버의 읽기 전용 설정을 고려합니다. | [접근 경로](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md)와 자동 승인 범위를 줄이세요. |
| `BROAD_DIRECTORY_APPROVAL` | 넓거나 민감한 경로에서 파일 내용을 읽거나 실제 쓰기를 허용하는 도구는 자동 승인하지 않지만, 디렉터리 목록·트리·검색·메타데이터 조회 도구를 자동 승인합니다. 서버가 읽기 전용이어도 적용됩니다. | 접근 경로와 자동 승인할 디렉터리 조회 도구를 줄이세요. |
| `UNPINNED_WRITE` | 버전이 고정되지 않은 실행 대상에 쓰기 가능한 경로가 있습니다. 파일시스템 서버 폴더, Deno 쓰기 권한, 호스트 바인드 마운트를 확인하세요. 호스트의 현재 폴더(`.`)나 부모 폴더(`..`)를 마운트해도 포함됩니다. | 패키지 버전이나 이미지 다이제스트를 고정하고 필요한 경로에만 쓰기를 허용하세요. |
| `UNPINNED_PRIVILEGED` | Docker 또는 Podman 이미지 버전이 고정되지 않았고, 마지막 유효한 `--privileged` 옵션이 특권 모드를 켭니다. `latest` 이외의 태그나 SHA-256 다이제스트가 있는 이미지는 제외합니다. | 이미지 다이제스트를 고정하고 꼭 필요하지 않다면 `--privileged`를 제거하세요. |
| `TLS_DISABLED_CREDENTIAL` | MCP 브리지의 HTTPS 연결에서 인증정보를 설정했으며 TLS 인증서 검증을 명시적으로 껐습니다. 예를 들어 Python `mcp-proxy`의 검증 해제 옵션 또는 Node의 `mcp-remote`·Supergateway에서 `NODE_TLS_REJECT_UNAUTHORIZED=0`을 설정한 경우입니다. | 인증서 검증을 다시 켜고 신뢰할 인증서를 설정하세요. 브리지 옵션은 [인증정보 검사 안내](../scanning.md#bridge-credentials)를 참고하세요. |
| `CLEARTEXT_CREDENTIAL` | 루프백 외부의 HTTP·WS MCP 주소나 확인된 브리지의 HTTP 연결 대상에 인증정보가 설정돼 있습니다. URL에 직접 적은 비밀값과 인증 헤더 또는 변수 참조를 포함합니다. | HTTPS·WSS를 사용하고 [토큰 전송 요건](https://www.rfc-editor.org/rfc/rfc6750#section-5.2)을 확인하세요. 브리지별 옵션은 [인증정보 검사 안내](../scanning.md#bridge-credentials)를 참고하세요. |
| `NEW_TARGET_CREDENTIAL` | 기준선 비교에서 새 직접 연결 대상 또는 확인된 브리지 원격 대상이나 추가 인스턴스에 인증정보가 설정된 것을 발견했습니다. HTTPS 대상도 포함합니다. | 기준선 갱신 전 새 대상과 인증정보 수신 범위가 맞는지 확인하세요. |

여러 경고가 같은 설정에서 비롯되면 [조치 우선순위](../reporting.md#shared-action-priorities)에서 먼저 바꿀 설정을 안내합니다. 직접 줄일 수 있는 HIGH 경고가 많은 조치부터 보여 줍니다. 예를 들어 HTTPS로 전환하면 전송 중 노출 위험이 줄어듭니다. 헤더에 직접 적은 토큰은 설정에서 따로 제거해야 합니다. JSON과 SARIF는 조치 대상(`addresses`)과 조치 후에도 남을 수 있는 관련 경고(`related`)를 구분합니다. 심각도와 종료 코드는 그대로입니다.

같은 서버에서 클라이언트가 허용한 도구와 자동 승인하는 도구를 구분해 확인하세요. 사용자 확인을 요구하면 무인 호출을 줄일 수 있습니다. 읽기 전용 경로에서도 정보가 노출될 수 있고, 도구를 호출할 때마다 승인받아도 컨테이너의 호스트 권한은 유지됩니다. [설정별 효과와 남는 위험](../scanning.md#review-tool-and-host-access)을 참고하세요.

`NEW_SERVER`는 현재 선언에서 MCP 직접 연결 대상 또는 브리지의 원격 대상과 함께 확인할 인증 설정을 알려줍니다. 전송 보안 문제가 표시되면 먼저 해결하고, 요청 헤더나 토큰이 그 대상에 사용하도록 발급됐는지 확인하세요. OAuth 클라이언트와 토큰 발급 주소, `mcpo`의 수신 연결을 보호하는 리스너 키는 별도로 검토합니다. 이들만 있으면 `NEW_TARGET_CREDENTIAL`을 붙이지 않습니다. [새 대상 검토 예시](../policy.md#review-authentication-for-a-new-target)를 참고하세요.

예를 들어 홈 디렉터리가 읽기 전용이어도 `read_text_file`을 자동 승인하면 읽기 위험이 남습니다. 쓰기 전용 도구만 자동 승인했다면 같은 경로에 이 설명을 붙이지 않습니다.

서버 이름이 같아도 서로 다른 선언을 합치지 않습니다. 브리지의 인증정보 판단은 확인된 원격 URL과 해당 브리지 헤더 또는 인증 설정에 한정합니다. OAuth 클라이언트 비밀값, 수신 측 리스너 키, 관련 없는 명령 인자, 다른 서버의 인증 설정은 원격 MCP 서버에 인증정보를 전달한다는 근거에서 제외합니다. RAGFlow에서 헤더 설정을 생략하면 별도 인증 토큰을 사용합니다. 빈 헤더 객체를 지정하면 이 대체 동작이 꺼집니다. LibreChat은 인증 방식과 함께 지정한 관리자 API 키도 확인합니다. 스캐너는 서버를 실행하거나 참조 값을 읽지 않으므로 실제 파일 접근이나 인증정보 전송 여부는 확인할 수 없습니다. 기존 기준선 예외와 심각도 정책은 그대로 적용됩니다.

## MCP 도구 목록

MCP 클라이언트나 Inspector에서 미리 저장한 `tools/list` 결과를 지정하세요. 첫 명령은 예제에서 WARN 2건을 찾습니다. 두 번째는 같은 서버와 권한 범위에서 받은 완전한 사본 두 개를 비교합니다.

```sh
node scanner/check-mcp-posture.mjs --tools-list tests/fixtures/tools-list.json
node scanner/check-mcp-posture.mjs --tools-list current.json --previous-tools-list reviewed.json
```

기본 설정 검사와 별도로 실행하며 서버에 연결하지 않습니다. 사본에 다음 페이지가 남아 있거나 입력에 오류가 있으면 종료 코드 2를 반환합니다. 비교가 불가능하면 변경 건수를 표시하지 않습니다. [입력 형식과 제한](../scanning.md#tool-list-snapshots)을 확인하세요.

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `TOOL_INSTRUCTION` | WARN | 도구 제목·설명, `annotations.title`, 중첩된 입력·출력 스키마의 제목·설명에서 영어·한국어·일본어·중국어 간체·스페인어의 일부 지시 패턴을 찾습니다. 비밀번호·접근 토큰·개인 키 등 비밀정보를 직접 공개하라는 지시도 확인합니다. draft-07 `dependencies`에 포함된 스키마도 검사합니다. 예시로 인용된 문구와 금지 표현은 문맥에 따라 제외합니다. 같은 설명에 별도 지시가 있으면 경고할 수 있습니다. 보고서에 원문이 표시되지 않으므로 원래 정의에서 의도를 확인하세요. |
| `TOOL_NAME_COLLISION` | WARN | 하나 이상의 도구 목록에서 대소문자까지 같은 이름을 찾았습니다. 클라이언트가 어느 서버의 도구를 호출할지 확인하고, 지원된다면 이름 충돌을 해소하세요. 대소문자를 구분하며 실제 호출 대상을 판정하지 않습니다. |
| `TOOL_HEADER_EXPOSURE` | WARN | 비밀번호·토큰 등 민감한 입력 필드가 `x-mcp-header`로 HTTP 헤더 전달을 선언합니다. 필요성을 확인하고 비밀정보의 헤더 전달을 피하세요. 실제 값 제공이나 전송 여부는 확인하지 않습니다. |
| `TOOL_DEFINITION_CHANGE` | WARN | 이전 목록과 비교해 도구가 추가·삭제됐거나 같은 이름의 도구 정의가 변경됐습니다. 클라이언트에서 원본 변경을 검토한 뒤 새 사본을 승인하세요. 같은 서버·권한 범위의 완전한 목록끼리 비교해야 합니다. 변경 자체는 악의성이나 유효 권한을 증명하지 않습니다. |

도구 정의가 바뀌면 인증정보로 보이는 입력이 생겼는지, 필수 입력 목록(`required`)이 바뀌었는지, HTTP 헤더 매핑이 추가·변경·삭제됐는지 먼저 확인하세요. 단순 설명 수정과 헤더 이름의 대소문자 변경은 새 매핑으로 표시하지 않습니다. 매핑이 사라져도 다른 경로로 값이 전달될 수 있습니다. 보고서에는 도구명·입력명·헤더명이 표시되지 않습니다. [입력 변경 검토 예시](../scanning.md#review-tool-input-changes)를 참고하세요.

## 인증정보

로컬 Notion 서버의 [`OPENAPI_MCP_HEADERS` 설정](../scanning.md#notion-headers-in-environment-values)에 평문 인증정보가 있으면 `REMOTE_SECRET`(HIGH)으로 경고합니다. 일반 헤더와 완전한 변수 참조에는 이 경고가 발생하지 않습니다. JSON이나 헤더 형식이 잘못되면 확인한 경고를 유지하고 `PARTIAL`과 종료 코드 2를 반환합니다. `env.NOTION_TOKEN`은 기존대로 INFO로 안내합니다.

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `DB_PASSWORD` | HIGH | 실행 인자 또는 환경변수에 들어 있는 DB·메시지 브로커 연결 문자열에 평문 비밀번호가 있습니다. 변수 이름과 관계없이 연결 문자열을 검사합니다. 비밀번호를 제거하고 서버가 지원하는 인증정보 제공 방식을 사용하세요. 같은 환경변수는 `ENV_CREDENTIALS`로 중복 집계하지 않습니다. |
| `ARG_SECRET` | HIGH | `--token` 같은 인자, 인증 헤더, 토큰 할당값은 프로세스 목록에 노출될 수 있습니다. Supergateway의 `--oauth2Bearer`·`--oauthClientSecret`, mcpo의 `-k`와 원격 연결용 `--header` JSON, mcp-remote의 `--header NAME:VALUE`와 `--static-oauth-client-info` JSON 안의 `client_secret`, mcp-proxy-for-aws·mcp-proxy-for-aws-cli의 `--header NAME=VALUE`도 검사합니다. 인식된 `mcp-proxy`의 `--headers NAME VALUE`와 `-H NAME VALUE`도 해당합니다. 완전한 헤더·JSON 변수 참조는 평문으로 세지 않습니다. | 인증정보를 명령행 밖으로 옮기세요. 토큰이나 비밀값을 직접 받는 옵션은 변수 참조도 HIGH로 경고합니다. 실행 시 실제 값으로 확장되어 인자에 남을 수 있기 때문입니다. 헤더와 JSON 참조는 클라이언트가 지원하는 경우에만 사용하세요. |
| `REMOTE_SECRET` | HIGH | 원격 URL, HTTP 헤더, Continue의 `apiKey`, [RAGFlow의 `authorization_token`이나 헤더가 참조하는 변수](../scanning.md#ragflow-and-weknora), Codex `oauth.client_secret`, Gemini CLI·Qwen Code `oauth.clientSecret`, OpenCode 원격 설정의 `oauth.clientSecret`·`oauth.client_secret`, LibreChat의 `oauth.client_secret`·`oauth_headers`·관리자 제공 `apiKey.key`에 평문 인증정보가 있습니다. 값을 제거하고 클라이언트가 지원하는 비밀 참조를 사용하세요. OpenCode의 `{env:NAME}`·`{file:PATH}` 전체 참조는 헤더와 OAuth 비밀 필드에서 참조로 처리합니다. LibreChat 일반 헤더에서는 `customUserVars`에 선언한 `{{TOKEN}}` 같은 변수와 [OpenID·Microsoft Graph 토큰 참조](../scanning.md#librechat-token-references)를 평문으로 보고하지 않습니다. 토큰을 받는 서버를 신뢰할 수 있는지 확인하세요. 스캐너는 참조 값을 조회하지 않으며 알 수 없는 이름에는 계속 경고합니다. |
| `ENV_CREDENTIALS` | INFO | 인증정보를 담을 가능성이 있는 환경변수입니다. `literalCount`를 확인하고 직접 적은 값이 있다면 안전한 참조 방식으로 바꾸세요. 변수 이름은 보고서에 남을 수 있습니다. |

스캐너는 자격증명의 유효성을 확인하거나 변수에 저장된 비밀 값을 가져오지 않습니다.

## 접근 권한과 자동 승인

[홈 경로 판정](../scanning.md#home-directories-in-local-and-ci-scans)은 검사 계정에 따라 달라질 수 있습니다. 현재 홈이나 `~`, `$HOME`은 HIGH입니다. 다른 계정으로 검사할 때 `/home/alex`, `/Users/alex`, `C:\Users\alex`처럼 홈 전체로 추정되는 경로는 WARN입니다. 일반 프로젝트 하위 폴더는 제외하고 `.ssh` 등 민감한 경로는 HIGH를 유지합니다.

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `FILESYSTEM_SCOPE` | HIGH 또는 WARN | 루트, 홈 전체, `~/.ssh`, Git 자격증명이 저장될 수 있는 `~/.git-credentials` 또는 `~/.config/git` 경로가 포함됩니다. [지원되는 클라이언트 형식의 XDG 참조](../scanning.md#xdg-git-credential-paths)가 `/git` 또는 `/git/credentials`로 끝나는 경우도 검사합니다. 필요한 작업 폴더만 허용하세요. |
| `GIT_SCOPE` | HIGH | `mcp-server-git`에 저장소 범위가 없습니다. `--repository ./checkout`처럼 대상 저장소를 명시하세요. |
| `MEMORY_PATH` | HIGH | 메모리 서버의 `MEMORY_FILE_PATH`가 비어 있거나 없습니다. 직접 관리하는 전용 절대 경로를 지정하고 실제 파일 권한도 점검하세요. 상대 경로는 서버 설치 폴더를 기준으로 해석됩니다. 검사기는 경로의 실제 존재 여부나 공개 권한을 확인하지 않습니다. |
| `AUTO_APPROVE` | HIGH / WARN | 클라이언트별 `autoApprove`·`alwaysAllow`, Gemini CLI·Qwen Code의 `trust: true`, Codex의 `approve`를 확인합니다. 전체 승인이나 `writeFile` 같은 위험 도구는 HIGH이고 일반 도구만 승인하면 WARN입니다. 허용 목록과 차단 목록을 반영하며 Roo Code는 `disabledTools`로 비활성화한 도구를 제외합니다. 폴더 신뢰와 Roo의 전역 자동 승인 설정은 실제로 확인하지 않습니다. [도구별 허용·차단·승인 판정](../scanning.md#tool-approval-settings)을 확인하세요. |
| `UNSAFE_CAPABILITY` | HIGH / WARN | Deno 전체 권한이나 `--no-sandbox` 등은 HIGH, 광범위한 쓰기 권한 등은 WARN입니다. 격리를 유지하고 필요한 권한만 남기세요. |

## 실행 명령

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `TEMP_EXECUTABLE` | HIGH | 임시 폴더나 다운로드 폴더에서 프로그램 또는 시작 스크립트를 실행합니다. 파일을 검토한 뒤 보호되는 위치로 옮기세요. |
| `INLINE_CODE` | WARN | `node -e`, `python -c` 등으로 코드를 직접 실행합니다. 검토와 버전 관리가 가능한 파일로 분리하세요. |
| `SHELL_WRAPPER` | WARN | `sh -c`, `powershell -Command` 등이 실제 명령을 감쌉니다. 실행 파일은 `command`에, 인자는 `args`에 분리해 지정하세요. |
| `REMOTE_CODE_PIPE` | HIGH | 다운로드한 내용을 바로 인터프리터에 전달합니다. 시작 과정에서 다운로드 단계를 제거하고 검증한 로컬 파일을 실행하세요. 이 경고는 `SHELL_WRAPPER`보다 우선합니다. 직접 연결한 파이프에서 Python이 표준 입력을 코드로 실행하는 경우도 포함합니다. 파일·모듈·`-c`로 실행해 데이터를 읽는 경우에는 셸 경고를 유지합니다. |
| `ENV_WRAPPER` | WARN | `env -S` 등으로 묶인 명령을 명확히 해석하기 어렵습니다. 실행 파일과 각 인자를 분리해 적으세요. |
| `UNPINNED` | WARN | 패키지 버전이나 컨테이너 이미지가 고정되지 않았습니다. 검토한 정확한 버전 또는 이미지 다이제스트를 지정하세요. |

Deno `-W`는 `--allow-write`의 별칭입니다. 쓰기 권한이 제한되지 않으면 WARN이며, 특정 경로로 제한하면 광범위 권한 경고를 내지 않습니다. Bun의 `-e`, `--eval`, `-p`, `--print` 인라인 코드는 WARN입니다. 임시 폴더나 다운로드 폴더의 Bun 시작 파일은 HIGH입니다. 시작 파일 뒤의 인자는 앱 인자로 취급하며, `package.json` 스크립트에서 실행 대상을 추론하지 않습니다.

## 연결과 컨테이너

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `INSECURE_REMOTE_URL` | HIGH | 루프백 이외의 MCP 주소에 HTTP·WS를 사용하거나 [OAuth 승인·토큰 주소](../scanning.md#oauth-endpoints)에 비루프백 HTTP를 사용하면 경고합니다. Gemini CLI, Qwen Code, LibreChat의 승인·토큰 주소에는 HTTPS를, MCP 연결에는 HTTPS 또는 WSS를 사용하세요. URL에 평문 인증정보를 적으면 `REMOTE_SECRET`도 발생합니다. 로그인 콜백은 OAuth 주소 검사에서 제외합니다. |
| `TLS_DISABLED` | HIGH | `NODE_TLS_REJECT_UNAUTHORIZED=0`, `PYTHONHTTPSVERIFY=0`, `GIT_SSL_NO_VERIFY` 지정, `--insecure`, `--no-check-certificate`, mcp-proxy 원격 접속의 `--no-verify-ssl`·`--verify-ssl false`, Playwright MCP의 `--ignore-https-errors`, Docker·Podman에 명시적으로 전달한 관련 환경변수 등이 TLS 검증을 끕니다. 해당 설정을 제거하고 신뢰할 인증서를 구성하세요. |
| `PROXY_REVIEW` | WARN | [`--require-proxy`의 환경변수 누락 검사](../scanning.md#proxy-checks)는 지정된 Node 도구와 사용자 정의 Node 실행에 적용합니다. Python 스크립트 직접 실행에서도 `NO_PROXY=*` 우회는 경고합니다. Node에서는 명령행 옵션이 `NODE_OPTIONS`보다 우선하고, `NODE_OPTIONS`가 `NODE_USE_ENV_PROXY`보다 우선합니다. 따라서 `--no-use-env-proxy`는 프록시 사용을 끕니다. 목록에 단독 `*`가 있으면 모든 주소를 우회하며, 소문자 `no_proxy`가 우선합니다. `--enable-proxy`는 mcp-remote에만 인정합니다. 설정만으로 실제 통신 경로를 알 수 없습니다. |
| `WILDCARD_BIND` | WARN | [수신 모드](../scanning.md#listeners-bridges-and-tls-settings)의 mcp-proxy·mcpo·Playwright MCP·Supergateway가 `0.0.0.0` 또는 `::`로 모든 인터페이스에서 연결을 받도록 요청합니다. 로컬 연결만 필요하면 `127.0.0.1` 또는 `::1`을 사용하세요. 기존 기준선에는 수신 범위가 없을 수 있어 첫 비교에서 확대 경고가 나올 수 있습니다. 실제 외부 접속 가능 여부나 인증 상태는 판정하지 않습니다. |
| `DOCKER_PRIVILEGED` | HIGH 또는 WARN | Docker·Podman이 특권 모드, 호스트 PID, 강한 권한, 민감한 호스트 경로 또는 Podman API 소켓(예: `/run/podman/podman.sock`)을 요청합니다. 이미지 앞의 [마지막 유효한 `--privileged` 설정](../scanning.md#runtime-and-container-option-boundaries)이 특권 모드를 켜면 해당 옵션에 한 번만 경고합니다. Git 자격증명 파일과 이를 포함하는 디렉터리, 지원되는 XDG Git 자격증명 경로는 읽기 전용 연결도 포함합니다. 불필요한 권한을 제거하고 필요한 폴더만 연결하세요. 호스트 원본 경로가 홈 전체로 추정되면 읽기 전용 연결도 WARN입니다. |
| `DOCKER_HOST_NET` | WARN | 컨테이너가 호스트 네트워크를 사용합니다. 독립된 네트워크로 실행할 수 있는지 검토하세요. |
| `DOCKER_SECURITY_PROFILE` | HIGH | `--security-opt`에서 `seccomp=unconfined`, `apparmor=unconfined`, `label=disable`을 찾습니다. 격리를 유지하고 필요한 경우 범위를 제한한 프로필을 검토하세요. 호스트의 실제 프로필 적용 상태는 확인하지 않습니다. |
| `DOCKER_DEVICE` | WARN | `--device`로 호스트 장치 연결을 요청합니다. 불필요하면 제거하고, 필요하면 장치와 접근 모드를 제한하세요. 실제 장치나 접근 가능 여부는 검사하지 않습니다. |
| `DOCKER_HOST_IPC` | WARN | `--ipc=host`로 호스트 IPC 공간을 공유합니다. 기본 사설 IPC 공간을 유지하세요. |
| `DOCKER_CAPABILITY` | WARN | `--cap-add`로 `NET_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `SYS_RAWIO`, `DAC_READ_SEARCH` 중 하나를 추가합니다. 필요한 권한만 부여하세요. 기존 `ALL`과 `SYS_ADMIN`은 HIGH입니다. |
| `DOCKER_ENV_PASSTHROUGH` | INFO / WARN | `--env-file`은 INFO, Podman의 `--env-host` 또는 `--env '*'` 전체 전달은 WARN입니다. 이 규칙은 파일을 열거나 환경변수 값을 조회하지 않습니다. 필요한 변수만 전달하세요. 단일 `--env KEY=value`는 이 규칙에 해당하지 않습니다. |

Docker와 Podman의 `run`과 `container run`을 지원합니다. 전역 연결 옵션과 `--cpuset-cpus`, `--health-cmd` 같은 일부 실행 옵션은 이미지 앞에서 확인합니다. 이미지 뒤의 인자는 서버에 전달되는 값으로 봅니다.

`GIT_SSL_NO_VERIFY`는 값이 `0`이나 `false`여도 Git의 인증서 검증을 끕니다. 검증을 복원하려면 변수를 제거하세요.

[기준선](../policy.md#how-changes-are-matched)은 Unix 장치의 호스트 경로와 요청 권한(`r`, `w`, `m`, 기본값 `rwm`)을 비교합니다. 그 밖의 장치 식별자와 환경 파일 경로는 입력한 문자열을 기준으로 비교합니다. Podman의 `--env-host`와 `--env '*'`는 같은 권한입니다. 권한 정보는 솔트를 적용한 해시로 저장합니다. 이전 v1 기준선에 없던 권한은 설정을 바꾸지 않아도 확대 경고가 나올 수 있으므로, 설정을 검토한 후 기준선을 갱신하세요.

바인드 마운트의 명시적 읽기 전용·쓰기 가능 모드는 기준선 비교에 반영합니다. 민감한 호스트 경로는 읽기 전용이어도 HIGH입니다. 컨테이너 루트 파일시스템을 읽기 전용으로 해도 호스트 바인드 마운트까지 읽기 전용이 되지는 않습니다. 자세한 내용은 [실행 환경과 컨테이너 옵션](../scanning.md#runtime-and-container-option-boundaries)을 참고하세요.

## 패키지와 공급망

[npm 별칭과 Git 주소](../supply-chain.md#npm-aliases-and-git-sources)를 검사할 때는 별칭이 가리키는 실제 패키지로 권고를 대조합니다. 지원하는 Git 주소에 40자리 커밋 ID를 지정하면 고정으로 판단합니다. Git 주소만으로는 패키지 권고를 확인할 수 없습니다. `uvx --version`은 실행기 버전을 표시합니다. 도구 버전은 `uvx tool@1.2.3`처럼 지정하세요.

| 규칙 | 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `RETIRED` | HIGH | `@modelcontextprotocol/server-postgres`처럼 지원 종료 목록에 있는 패키지입니다. 유지보수되는 대체 수단을 검토하세요. 버전을 고정해도 이 경고는 남습니다. |
| `UNMAINTAINED` | WARN | 로컬 `@notionhq/notion-mcp-server`의 유지보수 상태에 대한 경고입니다. 지원되는 연동 방식으로 전환할 수 있는지 확인하세요. |
| `BROWSER_SCOPE` | WARN | Playwright MCP가 브라우저 기능을 제공합니다. 전용 `--user-data-dir`를 사용하고 프로필 격리와 허용 도구를 확인하세요. `--isolated` 세션에도 `--storage-state`로 쿠키와 로컬 저장소를 불러올 수 있어 경고는 유지됩니다. |
| `RUNTIME_INSTALL` | WARN | `mcp-server-fetch`가 처음 HTML을 처리할 때 의존성을 설치할 수 있습니다. 기능상 문제가 없다면 `--no-readability-js`를 추가하세요. |
| `PACKAGE_ADVISORY` | HIGH / WARN | `--supply-chain` 검사에서 선언 버전이 높은 위험도의 권고에 해당하면 HIGH, 중간 위험도이거나 잠금 파일에서만 발견되면 WARN입니다. 권고의 적용 조건과 두 버전을 확인하세요. |

npm 잠금 파일의 패키지와 버전이 실행 요청과 정확히 일치하면 [의존 경로](../supply-chain.md#trace-an-npm-dependency)를 따라갑니다. 전이 의존성이 내장 권고에 해당하면 WARN을 표시합니다. `dependencyPath`의 숫자는 각 상위 패키지의 의존 목록에서 1부터 센 순서입니다. 상위 패키지의 버전 조건을 검토하고 잠금 파일을 갱신하세요. 직접 실행하는 패키지에 일치하는 권고가 없어도 `dependencyReview`에서 검사 범위를 확인하세요.

내장 목록의 범위와 만료일은 [공급망 기술 문서](../supply-chain.md)를 참고하세요. 설정에 나온 버전과 실제 설치된 버전은 다를 수 있습니다.

스캐너는 `npx`·`npm exec`·`npm x`의 `--workspace`와 `uvx`·`uv tool run`의 `--index` 등 [실행 옵션](../supply-chain.md#two-sources-of-evidence)의 값을 패키지명에서 제외합니다. PyPI 패키지명의 대소문자와 구분자(`-`, `_`, `.`)를 통일해 인벤토리와 규칙에 반영합니다. 예를 들어 `mcp-server-sqlite`의 `RETIRED` 경고는 PyPI 패키지에 적용하며, 이름이 같은 npm 패키지에는 적용하지 않습니다.

## 기준선과 비교한 변경

| 규칙 | 기본 심각도 | 확인할 설정과 조치 |
| --- | --- | --- |
| `NEW_SERVER` | WARN | 새로운 실행 대상이나 추가 인스턴스입니다. 제공자와 실행 명령, 요청 권한을 확인하세요. |
| `PERMISSION_EXPANSION` | WARN | 서버 활성화, 디렉터리 범위 확대, 파일시스템 서버의 읽기 전용 제한 해제, 사용 가능한 MCP 도구 확대(`MCP_TOOLS`), 전달할 환경변수 추가 등이 있습니다. 변경 목적에 필요한 항목만 남기세요. 이전 v1 기준선은 읽기 전용 제한을 기록하지 않았으므로 검토한 설정에서 기준선을 다시 만드세요. |
| `AMBIGUOUS_SERVER` | WARN | 기존 서버와 현재 서버의 대응 관계를 확정하기 어렵습니다. 설정을 개별 검토하세요. 정책 예외로 숨길 수 없습니다. |

[변경 정책](../policy.md)으로 세 규칙의 심각도를 높일 수 있습니다. `SERVER_REMOVED`는 삭제를 기록하는 변경 항목이며 자체 경고는 발생시키지 않습니다. [영문 규칙 문서](../rules.md)에 규칙별 비교 예제와 세부 한계가 있습니다.
