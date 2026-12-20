# MCP 扫描规则

[English](../rules.md) · [한국어](../ko/rules.md) · [日本語](../ja/rules.md) · **简体中文** · [Español](../es/rules.md)

[简体中文使用指南](README.md) · [组合风险](#组合风险说明) · [MCP 工具列表](#mcp-工具列表) · [English reference](../rules.md)

本页按规则 ID 说明触发条件和建议处理方式。扫描器读取本地配置或指定的工具列表，不启动服务器。实际行为仍需在可信环境中单独验证。

## 配置变化

| 规则 | 默认级别 | 触发条件与建议 |
| --- | --- | --- |
| `NEW_SERVER` | WARN | 基线中没有的新服务器或额外实例。核实来源、启动目标和权限后再更新基线。 |
| `PERMISSION_EXPANSION` | WARN | 已识别服务器获得更大的目录范围、文件系统服务器取消只读限制、新增可用的 MCP 工具（`MCP_TOOLS`）、环境变量或能力。旧版 v1 基线不记录只读限制。请从已审核的配置重新创建基线。 |
| `AMBIGUOUS_SERVER` | WARN | 目标无法安全匹配，或多个实例存在多种匹配方式。逐项人工检查。策略例外不能关闭此规则。 |

## 组合风险说明

同一服务器声明中的多项设置形成有意义的组合时，现有发现可能附带 `riskContext`。它只为现有发现补充证据和建议，不改变发现数量、规则 ID、级别、位置、CI 结果或基线标识。

| 说明 | 一起考虑的证据 | 建议措施 |
| --- | --- | --- |
| `BROAD_FILE_APPROVAL` | 已识别的 MCP 文件系统服务器使用宽泛或敏感路径，并自动批准读取文件内容或修改文件的工具。会考虑客户端排除项和服务器声明的只读模式。 | 缩小路径和自动批准范围。请查阅官方[文件系统服务器访问选项](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md)。 |
| `BROAD_DIRECTORY_APPROVAL` | 没有自动批准读取文件内容或实际写入的工具，但在宽泛或敏感路径上自动批准了目录列表、目录树、文件搜索或元数据查询工具。服务器即使声明为只读也会触发。 | 缩小路径，并减少自动批准的目录查询工具。 |
| `UNPINNED_WRITE` | 未固定版本的启动配置同时声明文件系统服务器可写目录、Deno 写权限或可写的主机 bind 挂载。挂载主机当前目录（`.`）或父目录（`..`）也包括在内。 | 固定软件包版本或镜像摘要，并将写入限制在专用目录。 |
| `UNPINNED_PRIVILEGED` | Docker 或 Podman 使用未固定版本的镜像，且最后一个有效的 `--privileged` 选项开启了特权模式。精确标签或镜像摘要固定的镜像不在此列。 | 固定镜像摘要；如果不需要，请移除 `--privileged`。 |
| `TLS_DISABLED_CREDENTIAL` | MCP 桥接器为 HTTPS 连接配置了认证信息，同时显式关闭 TLS 证书验证。例如 Python `mcp-proxy` 的跳过验证选项，或 Node 中运行 `mcp-remote`、Supergateway 时设置 `NODE_TLS_REJECT_UNAUTHORIZED=0`。 | 重新启用证书验证并配置可信证书。桥接器选项请参阅[认证信息检查说明](../scanning.md#bridge-credentials)。 |
| `CLEARTEXT_CREDENTIAL` | 非本机 HTTP 或 WS MCP 地址，或已识别桥接器的远程上游地址配置了认证信息。包括 URL 中的明文秘密、认证请求头和变量引用。 | 使用 HTTPS 或 WSS 并核实凭据接收方。桥接器选项请参阅[认证信息检查说明](../scanning.md#bridge-credentials)。 |
| `NEW_TARGET_CREDENTIAL` | 基线比较发现新的直接目标、已识别桥接器的远程上游目标或额外实例，并配置了认证信息。也包括 HTTPS 目标。 | 接受基线变化前核实新目标及凭据的接收范围。 |

多条警告有共同原因时，[处理优先级](../reporting.md#shared-action-priorities)会提示先修改哪项设置。能直接处理更多 HIGH 警告的措施排在前面。例如，改用 HTTPS 可以保护传输中的数据。直接写在请求头里的令牌仍需从配置中移除。JSON 和 SARIF 会区分直接处理的警告（`addresses`）和处理后可能仍然存在的相关警告（`related`）。严重级别和退出码保持不变。

检查同一服务器上客户端允许调用的工具和自动批准的工具。要求用户确认可减少无人值守的调用。只读目录中的数据仍可能泄露，即使客户端每次都要求确认，容器对宿主机的权限也不会改变。请参阅[各项设置的作用和剩余风险](../scanning.md#review-tool-and-host-access)。

`NEW_SERVER` 会指出当前声明中需要针对 MCP 直连目标或桥接器上游检查的凭据来源。先解决报告中的传输安全问题，再确认目标是否应接收请求头中的凭据或令牌。请单独检查 OAuth 客户端、令牌端点和用于保护入站连接的 `mcpo` 监听密钥。仅有这些设置不会触发 `NEW_TARGET_CREDENTIAL`。参见[新目标检查示例](../policy.md#review-authentication-for-a-new-target)。

这些说明只描述配置声明。桥接器认证仅关联已识别的远程 URL 与该桥接器的请求头或认证配置。OAuth 客户端密钥、接收端监听密钥、无关命令参数和其他服务器的认证配置不会被当作该 MCP 上游的认证信息。RAGFlow 的专用令牌仅在未提供请求头时作为后备值。LibreChat 还支持管理员 API 密钥。扫描器不会启动服务器或解析秘密变量，也无法证明凭据确实发送给某个接收方或文件访问实际有效。不会按别名关联服务器声明。现有基线例外和严重级别策略继续适用。

## MCP 工具列表

以下四条 WARN 规则仅在通过 `--tools-list` 明确选择已保存列表时运行。请阅读[输入、比较与隐私限制](../scanning.md#tool-list-snapshots)。

| 规则 | 检测和建议 |
| --- | --- |
| `TOOL_INSTRUCTION` · WARN | 检查工具标题和描述、`annotations.title`，以及嵌套输入/输出架构中的标题和描述，查找部分英语、韩语、日语、简体中文和西班牙语指令模式。也会检查直接要求公开密码、访问令牌或私钥等凭据的指令，以及 draft-07 `dependencies` 中的架构值。符合已支持上下文模式的引用性说明和否定表达会被排除，但附近单独的直接指令仍可能触发警告。请复核原始定义。此模式检查不判断意图，报告不会包含匹配文本。 |
| `TOOL_NAME_COLLISION` · WARN | 同一选定服务器列表或多个列表中存在完全相同的工具名。请确认客户端会调用哪个服务器。名称区分大小写，规则不会判定实际调用目标。 |
| `TOOL_HEADER_EXPOSURE` · WARN | 密码、令牌等敏感认证输入声明了可将值写入 HTTP 请求头的 `x-mcp-header`。请检查是否确有必要。扫描器不会确认是否提供了该值，也不会确认客户端是否发送。 |
| `TOOL_DEFINITION_CHANGE` · WARN | 与可信旧列表相比，工具被添加或删除，或同名工具的定义发生了变化。请确保两个完整列表来自同一服务器和授权范围，并复核变化后再接受。变化本身不能证明恶意行为或实际权限。 |

[检查输入变更](../scanning.md#review-tool-input-changes)时，请优先确认是否新增疑似凭据的输入、是否调整必填项（`required`），以及 HTTP 请求头映射是否新增、更改或删除。仅修改描述或请求头名称的大小写不会被视为新增映射。即使删除了映射，值仍可能通过其他途径发送。报告不会显示工具名、输入字段名或请求头名称。

## 认证信息和权限

如果本地 Notion 服务器的 [`OPENAPI_MCP_HEADERS`](../scanning.md#notion-headers-in-environment-values) 中存在明文凭据，扫描器会报告 `REMOTE_SECRET`（HIGH）。普通请求头和完整的变量引用不会触发该警告。JSON 或请求头格式有误时，扫描器会保留已发现的警告，报告 `PARTIAL` 并返回退出码 2。`env.NOTION_TOKEN` 仍按 INFO 级别报告。

[主目录判定](../scanning.md#home-directories-in-local-and-ci-scans)取决于运行扫描的账号。当前主目录和 `~`、`$HOME` 触发 HIGH。使用其他账号时，`/home/alex`、`/Users/alex`、`C:\Users\alex` 这类可能指向整个主目录的路径触发 WARN。普通项目子目录不会触发此警告。`.ssh` 等敏感路径仍触发 HIGH。

| 规则 | 级别 | 触发条件与建议 |
| --- | --- | --- |
| `DB_PASSWORD` | HIGH | 启动参数或环境变量中的数据库或消息服务 URI 含有明文密码。无论环境变量名称如何，都会检查连接字符串。请移除密码并使用服务支持的凭据提供程序。同一环境变量不会重复计入 `ENV_CREDENTIALS`。 |
| `ARG_SECRET` | HIGH | 命令参数中的令牌、密钥或授权头可能出现在进程列表中。还检查 Supergateway 的 `--oauth2Bearer`、`--oauthClientSecret`，mcpo 的 `-k` 和远程连接的 `--header` JSON，mcp-remote 的 `--header NAME:VALUE` 和 `--static-oauth-client-info` JSON 中的 `client_secret`，以及 mcp-proxy-for-aws、mcp-proxy-for-aws-cli 的 `--header NAME=VALUE`。扫描器识别为 `mcp-proxy` 的命令若使用独立参数 `--headers NAME VALUE` 或 `-H NAME VALUE` 传递凭据，也会触发此规则。完整的请求头或内嵌 JSON 变量引用不按明文凭据处理。 | 不要通过命令参数传递秘密。直接接收密钥的选项即使使用变量引用也会触发 HIGH，因为客户端启动时可能将其展开到参数中。请求头和 JSON 中的引用仅在客户端支持时才可用。 |
| `REMOTE_SECRET` | HIGH | 远程 URL、HTTP 头、Continue 的 `apiKey`、[RAGFlow 的 `authorization_token` 或请求头引用变量](../scanning.md#ragflow-and-weknora)、Codex `oauth.client_secret`、Gemini CLI 和 Qwen Code 的 `oauth.clientSecret`、OpenCode 远程配置中的 `oauth.clientSecret` 或 `oauth.client_secret`，以及 LibreChat 的 `oauth.client_secret`、`oauth_headers`、管理员来源 `apiKey.key` 中含有明文凭据。移除明文并使用客户端支持的凭据引用。OpenCode 请求头和 OAuth 秘密字段中的完整 `{env:NAME}` 或 `{file:PATH}` 会按引用处理。LibreChat 普通请求头中的 `customUserVars` 变量（如 `{{TOKEN}}`）以及 [OpenID 和 Microsoft Graph 令牌引用](../scanning.md#librechat-token-references)也会被识别。请确认接收令牌的服务器可信。未知引用仍会触发警告。扫描器不会解析引用值。 |
| `ENV_CREDENTIALS` | INFO | 环境变量名称像是凭据，值可能为字面量。确认来源，并使用客户端支持的凭据引用。报告会显示变量名，因此分享前应复核。 |
| `AUTO_APPROVE` | HIGH / WARN | 检查各客户端对应的 `autoApprove`、`alwaysAllow`，Gemini CLI 和 Qwen Code 的 `trust: true`，以及 Codex 的 `approve`。全局批准或批准 `writeFile` 等高风险操作时为 HIGH，仅批准普通工具时为 WARN。先应用允许和拒绝列表，Roo Code 的 `disabledTools` 项不计入批准风险。实际工作区信任状态和 Roo 的全局批准开关无法从配置文件确认。请查看[客户端工具可用性和批准优先级](../scanning.md#tool-approval-settings)。 |
| `FILESYSTEM_SCOPE` | HIGH 或 WARN | 路径包含根目录、整个用户目录、SSH 密钥，以及可能保存 Git 凭据的 `~/.git-credentials` 或 `~/.config/git`。也检查[支持的客户端语法](../scanning.md#xdg-git-credential-paths)中以 `/git` 或 `/git/credentials` 结尾的 XDG 引用。只授予必要的项目子目录。 |
| `GIT_SCOPE` | HIGH | Git 服务器未指定仓库范围。显式设置受限的仓库路径。 |
| `MEMORY_PATH` | HIGH | Memory 服务器没有非空 `MEMORY_FILE_PATH`。请指定自己管理的专用绝对路径，并单独检查文件权限。相对路径按服务器安装目录解析。扫描器不会检查该路径的实际文件或权限。 |

## 执行与隔离

| 规则 | 级别 | 触发条件与建议 |
| --- | --- | --- |
| `UNSAFE_CAPABILITY` | HIGH / WARN | Deno 全权限、关闭沙箱等为 HIGH。宽泛写入等权限为 WARN。保持隔离，只授予需要的权限。 |
| `TEMP_EXECUTABLE` | HIGH | 从临时目录或下载目录执行入口脚本。核实文件后放到受保护的位置运行。 |
| `INLINE_CODE` | WARN | 使用 `node -e`、`python -c` 等直接执行内联代码。改为审查并版本控制的脚本文件。 |
| `SHELL_WRAPPER` | WARN | 用 `sh -c`、PowerShell 命令等包装实际启动命令。直接指定程序及参数。若同时命中 `REMOTE_CODE_PIPE`，优先报告后者。 |
| `REMOTE_CODE_PIPE` | HIGH | 将下载内容通过管道交给解释器执行。移除启动时下载，使用已审查的本地入口文件。 包括 Python 直接执行管道中标准输入的代码。向脚本、模块或 `-c` 传递数据时保留 shell 警告。 |
| `ENV_WRAPPER` | WARN | `env -S` 等包装器使实际命令难以识别。将程序和参数分别写入配置。 |

Deno 的 `-W` 是 `--allow-write` 的别名。不受限的写入权限为 WARN；限定到具体路径时，不会触发此广泛权限警告。Bun 的 `-e`、`--eval`、`-p` 和 `--print` 内联代码为 WARN。临时目录或 Downloads 中的 Bun 入口文件为 HIGH。入口文件之后的参数属于应用参数；扫描器不会根据 `package.json` 脚本推断执行文件。

## 版本与连接

| 规则 | 级别 | 触发条件与建议 |
| --- | --- | --- |
| `UNPINNED` | WARN | 包版本或容器目标未固定。使用精确版本，优先核验镜像摘要。固定版本仍需定期更新。 |
| `INSECURE_REMOTE_URL` | HIGH | MCP 使用非回环 HTTP 或 WS，或 Gemini CLI、Qwen Code、LibreChat 的 [OAuth 授权或令牌地址](../scanning.md#oauth-endpoints)使用非回环 HTTP。OAuth 使用 HTTPS，MCP 使用 HTTPS 或 WSS。URL 中的明文凭据也会触发 `REMOTE_SECRET`。登录回调不属于 OAuth 端点。 |
| `TLS_DISABLED` | HIGH | 检查 Node、Python、Git，mcp-proxy 的 `--no-verify-ssl` / `--verify-ssl false`，Playwright MCP 的 `--ignore-https-errors`，以及 Docker 或 Podman 明确传入的 TLS 环境变量。移除设置并配置可信证书。扫描器不执行 TLS 握手。 |
| `PROXY_REVIEW` | WARN | [`--require-proxy` 的代理变量缺失检查](../scanning.md#proxy-checks)适用于指定的 Node 工具和自定义 Node 启动。直接运行 Python 脚本时仍会对 `NO_PROXY=*` 发出警告。在 Node 中，命令行选项优先于 `NODE_OPTIONS`，而 `NODE_OPTIONS` 优先于 `NODE_USE_ENV_PROXY`；因此 `--no-use-env-proxy` 会禁用环境代理。独立的 `*` 条目会绕过所有目标，小写 `no_proxy` 优先。`--enable-proxy` 仅对 mcp-remote 生效。配置不能证明实际通信路径。 |
| `WILDCARD_BIND` | WARN | 支持的监听模式显式绑定到 `0.0.0.0` 或 `::`。仅本机访问时使用 `127.0.0.1` 或 `::1`。旧基线可能没有监听范围，首次比较时会报告权限扩大。该规则不能判断端口是否可从其他机器访问，也不验证认证状态。 |

监听地址规则只检查受支持模式中明确声明的通配地址。不会推断默认监听地址，也不会读取其他配置文件或检查防火墙、代理及认证。

## 容器

| 规则 | 级别 | 触发条件与建议 |
| --- | --- | --- |
| `DOCKER_PRIVILEGED` | HIGH 或 WARN | 容器请求 privileged、主机 PID、高危能力、敏感主机挂载或 Podman API 套接字挂载（例如 `/run/podman/podman.sock`）。如果镜像名前[最后一个有效的 `--privileged` 选项](../scanning.md#runtime-and-container-option-boundaries)开启了特权模式，该选项只触发一次警告。只读挂载 Git 凭据文件、父目录或受支持的 XDG Git 凭据路径也会触发此规则。不要向 MCP 服务器暴露容器引擎 API 套接字。 如果主机上的挂载源可能是整个主目录，即使为只读挂载也会触发 WARN。 |
| `DOCKER_HOST_NET` | WARN | 容器使用主机网络。优先使用隔离网络，并确认其满足服务需求。 |
| `DOCKER_SECURITY_PROFILE` | HIGH | 检测 `seccomp=unconfined`、`apparmor=unconfined` 或 `label=disable`。保持容器隔离配置启用；如需例外，请审查范围受限的配置。扫描器不检查主机上的实际配置。 |
| `DOCKER_DEVICE` | WARN | `--device` 请求访问主机设备。无需时删除映射；需要时限制设备和访问模式。扫描器不检查硬件或实际权限。 |
| `DOCKER_HOST_IPC` | WARN | `--ipc=host` 共享主机 IPC 命名空间。除非有明确需求，否则使用默认的私有 IPC 命名空间。 |
| `DOCKER_CAPABILITY` | WARN | 检测通过 `--cap-add` 添加的 `NET_ADMIN`、`SYS_PTRACE`、`SYS_MODULE`、`SYS_RAWIO` 或 `DAC_READ_SEARCH`。仅授予必要权限。已有的 `ALL` 和 `SYS_ADMIN` 仍为 HIGH。 |
| `DOCKER_ENV_PASSTHROUGH` | INFO / WARN | 声明 `--env-file` 为 INFO；Podman 的 `--env-host` 或 `--env '*'` 转发整个主机环境，为 WARN。此规则不会打开文件或查询主机环境变量的值。仅传递所需变量。单个 `--env KEY=value` 不触发此规则。 |

容器规则检查镜像之前选定的 Docker 和 Podman `run` 选项，并将独立的选项值与对应选项关联。镜像之后的参数属于服务器参数，选项值不会作为服务器标志扫描。

权限基线按主机路径和请求的权限（默认为 `rwm`）比较 Unix 设备。其他设备标识符和环境文件引用按声明值比较。权限信息以加盐摘要保存。Podman 的 `--env-host` 与 `--env '*'` 表示同一主机环境权限。旧 v1 基线不包含这些权限。替换前应审查可信配置及权限扩展警告。详见[变更策略](../policy.md)。

Docker 和 Podman 检查镜像之前的 `run`、`container run`、可识别的全局连接选项，以及 `--cpuset-cpus`、`--health-cmd` 等部分运行选项。基线比较会记录 bind mount 明确指定的只读或可写模式。敏感主机路径即使只读仍为 HIGH。将容器根文件系统设为只读不会使主机 bind mount 变为只读。详见[运行环境与容器选项边界](../scanning.md#runtime-and-container-option-boundaries)。

## 包状态与已知风险

检查 [npm 别名和 Git 地址](../supply-chain.md#npm-aliases-and-git-sources) 时，扫描器使用别名指向的实际包匹配安全公告。支持的 Git 地址指定完整的 40 位十六进制提交 ID 时，扫描器会将其视为已固定版本。仅凭 Git 地址无法匹配注册表公告。`uvx --version` 显示启动器版本。请用 `uvx tool@1.2.3` 指定工具版本。

| 规则 | 级别 | 触发条件与建议 |
| --- | --- | --- |
| `PACKAGE_ADVISORY` | HIGH / WARN | `--supply-chain` 找到精选公告范围内的版本。HIGH 或 CRITICAL 为 HIGH，中等严重度或仅 lockfile 命中为 WARN。检查公告并更新声明和 lockfile。 |
| `RETIRED` | HIGH | 配置了已列入退役清单的包。选择经过审查且仍维护的替代方案。 |
| `UNMAINTAINED` | WARN | 命中本地启动器的维护状态提醒。评估受支持的替代集成。此规则不是漏洞判断。 |
| `BROWSER_SCOPE` | WARN | 配置 Playwright MCP 浏览器能力。使用专用 `--user-data-dir` 并检查配置文件和可调用工具。隔离会话仍可通过 `--storage-state` 加载 Cookie 和本地存储，因此提醒仍会显示。 |
| `RUNTIME_INSTALL` | WARN | Fetch MCP 未设置 `--no-readability-js`，首次使用时可能安装依赖。确认此行为是否符合部署要求。 |

当启动请求中的 npm 包名和确切版本与锁文件一致时，扫描器会[追踪依赖路径](../supply-chain.md#trace-an-npm-dependency)。若传递依赖命中内置公告，则报告 WARN。`dependencyPath` 中的数字表示各父包依赖项的位置，从 1 开始计数。请检查父包的版本要求，并通过 `dependencyReview` 确认检查范围。

具体的命令解析边界、规则示例和近似对照案例见[英文完整规则指南](../rules.md)。规则 ID 和严重级别属于机器可读输出的一部分，应在报告与工单中保留原样。

扫描器会区分包名与[启动选项](../supply-chain.md#two-sources-of-evidence)的值，例如 `npx`、`npm exec` 和 `npm x` 的 `--workspace`，以及 `uvx` 和 `uv tool run` 的 `--index`。在生成清单和应用规则时，扫描器会统一 PyPI 包名的大小写和分隔符（`-`、`_`、`.`）。例如，`mcp-server-sqlite` 的 `RETIRED` 警告适用于 PyPI 包，不适用于同名的 npm 包。
