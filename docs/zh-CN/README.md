# MCP Security Audit 使用指南

[English](../../README.md) · [한국어](../ko/README.md) · [日本語](../ja/README.md) · **简体中文** · [Español](../es/README.md)

**在启动 MCP 服务器前，了解 AI 开发工具会运行什么程序、授予哪些权限，以及哪些设置值得检查。**

MCP Security Audit 是一款面向开发者和安全团队的开源静态扫描器。它检查本机 MCP 配置中的认证信息、文件权限、启动命令、远程连接、软件包版本和声明权限的变化。

- 扫描器本身离线运行，不联网、不写入文件，也不会启动配置中的命令或 MCP 服务器。
- 默认报告会遮蔽密钥值，并省略服务器别名、私人路径和配置的 URL。启用 GitHub 文件位置后，文件名和行号会出现在报告中。
- 每条发现都带有规则 ID、配置位置、严重级别和修复建议。
- 单文件支持 Node.js 18 及以上版本，可在 Linux、macOS 和 Windows 上运行。新安装建议使用仍受支持的 LTS 版本，无需安装额外软件包。

## 快速开始

运行单文件扫描器无需注册账户或申请 API 密钥。项目不会发布到 npm registry。

**[v1.0.0-rc.1 候选版本](https://github.com/yamongsecurity/mcp-security-audit/releases/tag/v1.0.0-rc.1)** 仅供试用，包含 11 个客户端配置档案和 28 条规则，不含当前代码中的 `--list-clients`、`--client` 和 `--tools-list`。下载 `check-mcp-posture.mjs` 与 `LICENSE`，先[验证文件完整性](../reporting.md#verify-a-github-release)，再运行 `node check-mcp-posture.mjs --help`。以下完整功能示例请在源码检出目录中运行。

单文件和本地 npm 包的安装和升级方法请参阅[安装指南](../reporting.md#install-and-upgrade)。

克隆仓库并进入仓库根目录，然后执行命令。先检查仓库提供的合成示例，避免读取自己的配置文件。

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

此示例会返回退出码 `1`，因为其中包含 HIGH 发现。比如 `DB_PASSWORD` 会指向 `mcpServers[1].args[2]`，即第一个服务器的第三个启动参数。示例中的数据库 URI 含有密码。请改用凭据提供程序，并从命令行参数中移除密码。原始密钥值不会出现在报告中。

克隆仓库后，始终从仓库根目录运行上面的命令。若把[单文件扫描器](../../scanner/check-mcp-posture.mjs)复制到其他位置，请相应调整脚本路径。

## 选择扫描目标

当前源码提供 [111 个客户端配置档案](../clients.md#what-to-prepare)。只要文件在预期位置，默认扫描就能直接检查其中 95 个，无需额外设置。89 个使用已知路径，6 个使用共享项目文件。每个共享文件只检查一次，无法据此判断哪些应用正在使用它。

`auto` 的 90 个档案中还包括 [llama.cpp](../scanning.md#llamacpp-deployments-and-web-ui)。只要扫描器进程能读取环境变量 `LLAMA_ARG_MCP_SERVERS_CONFIG` 或 `LLAMA_ARG_UI_CONFIG_FILE` 中的文件路径，就会自动检查。也可用 `--client llama-cpp --path FILE` 直接指定文件。配置档案列表在 v1.0.0-rc.1 之后加入。

默认扫描会查找 [VS Code 和 Insiders 各配置文件下的 `mcp.json` 以及 Continue 设置](../scanning.md#vs-code-and-continue)。Continue 的用户设置目录为 `CONTINUE_GLOBAL_DIR` 或 `~/.continue`。使用 `--workspace` 也能检查项目下的 `.continue/mcpServers/`。对于 [Chat UI 和 Sim](../scanning.md#chat-ui-and-sim)，请指定仅包含 MCP 设置的 JSON 文件。

将[导出的配置](../clients.md#prepared-exports)保存到 `~/.mcp-security-audit/clients/<id>.json`，下次扫描即可自动找到。项目专用文件放在 `./.mcp-security-audit/clients/`。应用设置变更后，请更新导出的文件。

单独运行 `--client-info cherry-studio`，即可查看英文版输入格式、准备步骤、命令示例和已知限制。此命令不会读取配置文件或环境变量值。

在 15 个 `export` 档案中，mcpo 和 [Browser Use WebUI](../scanning.md#browser-use-webui-and-mcpo) 需要选择现有的配置文件。其余 13 个需要选择或准备 MCP 配置 JSON 或导出文件。对于 Cherry Studio、DeepChat 和 ChatWise，扫描器只检查所选 JSON 中的 MCP 设置。应用数据库和浏览器存储不在扫描范围内。扫描器不会索取账户凭据。详见[客户端目录](../clients.md#prepared-exports)。

运行 `--list-clients` 查看 ID 和查找方式。指定客户端时只能选择一个文件，例如 `--client opencode --path ./opencode.jsonc --inventory`。扫描结果无法证明客户端实际加载了哪些配置。导出文件可能包含凭据，请勿公开。YAML 仅支持不超过 512 KiB 的单个文档，不支持锚点、别名和标签。

使用 `--path` 指定配置文件。可重复使用此选项来检查多个文件。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json
```

使用 `--workspace` 扫描项目工作区。

```sh
node scanner/check-mcp-posture.mjs --workspace .
```

`--path` 和 `--workspace` 会替代自动发现。工作区扫描最多深入 5 层，每个根目录最多访问 2,000 个目录，并跳过常见依赖目录和链接目录。遇到范围限制时，请查看 coverage，并用 `--path` 检查特定文件。支持 JSON、JSONC、TOML 和 YAML。扫描器不会合并不同配置层级，也不会展开环境变量或解析客户端运行时行为。

加上 `--inventory` 可以列出所有已检查的服务器，包括没有触发告警的服务器。

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --inventory --json
```

JSON 报告会附带 `inventory`，其中包含扫描器识别到的声明、传输类型、启动方式和发现数量。版本字段只来自配置文本，不是已安装版本。

## 解读发现与退出码

严重级别表示需要采取的行动，不代表漏洞利用的确定性。

| 级别 | 建议 |
| --- | --- |
| `HIGH` | 尽快检查并修复，或记录经过审查的处置决定。 |
| `WARN` | 核实设置是否必要，确认实际部署与预期一致。 |
| `INFO` | 参考信息，辅助人工复核。 |

| 退出码 | 含义 |
| --- | --- |
| `0` | 没有 HIGH 发现或输入错误。仍要检查 coverage 和 WARN。 |
| `1` | 至少一条 HIGH 发现。 |
| `2` | 命令用法或输入错误。 |

CI 中应同时检查退出码和 `coverage.status`。空输入、无服务器、无识别配置或不完整扫描可能仍返回 `0`。若工作流期望检查服务器，应确认 coverage 为 `COMPLETE`，并核对预期的文件和服务器数量。文本消息和 CLI 输出目前为英文，方便命令、规则 ID 和搜索结果保持一致。

## 配置变化审查

为一个可信的文件或工作区使用 `--emit-baseline`，按照[安全保存步骤](../policy.md#create-and-compare-a-baseline)创建私有基线。即使发现 HIGH，扫描器仍会输出基线并返回 `1`。请先检查退出码和发现项，确认可以接受后再使用。

保存基线后，可用以下命令比较配置变化。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --inventory
```

扫描器会报告新增服务器、权限扩大和无法可靠匹配的服务器。比较只覆盖部分声明权限，不代表有效权限或运行时行为。基线含随机盐和若干哈希，知道文件的人仍可能对常见配置猜值。应限制访问，不要将真实基线和报告上传到公开位置。

`NEW_SERVER`、`PERMISSION_EXPANSION` 和 `AMBIGUOUS_SERVER` 默认级别为 WARN。使用 `--policy .mcp-policy.json` 可以将严重级别提高至 HIGH。只有新增服务器或权限扩大可以针对单项变化设置限时例外。例外不会屏蔽原有的配置告警。CI 必须从可信来源读取基线和策略，避免未信任 PR 替换它们。

[基线与策略说明](../policy.md)

升级旧基线时，请先保留原来的扫描器、基线和策略。使用可信的变更前配置，以相同的扫描方式和客户端配置档案生成新基线，检查差异并重新批准需要保留的例外。若无法恢复变更前配置，请勿直接将当前配置作为新基线批准。详细步骤见[基线升级指南](../policy.md#upgrade-a-baseline)。

## 软件包风险检查

使用 `--supply-chain` 将可识别版本与内置的精选安全公告进行比对。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain
```

对于 npm 项目，也可以指定对应的 `package-lock.json` 文件（v2 或 v3）。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain --lockfile package-lock.json --json
```

此检查只覆盖内置清单中的部分 npm 和 PyPI 包及明确版本范围。目前包含 4 个包的 8 条 GitHub Reviewed 公告记录。如果 npm 锁文件中的包名和版本与启动请求完全一致，扫描器会[追踪依赖路径](../supply-chain.md#trace-an-npm-dependency)，对命中内置公告的传递依赖报告 WARN。扫描器不会下载包或读取已安装的文件。`NO_MATCH` 仅表示未匹配当前清单，并不证明安全。检查快照的来源、日期和到期状态。

[软件供应链检查详情](../supply-chain.md)

## JSON、SARIF 与 GitHub Actions

使用 `--json` 输出带 `schemaVersion: 1` 的 JSON。读取方应检查版本，并允许同一版本中增加字段。`--sarif` 输出 SARIF 2.1.0。默认位置采用逻辑索引，不暴露本机路径。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --json
node scanner/check-mcp-posture.mjs --path .mcp.json --sarif
```

若选择 `--repository-root`，SARIF 会包含仓库相对路径和行号。启用 GitHub Action 注释或 Code Scanning 上传时，GitHub 会看到这些位置。Code Scanning 上传需要工作流授予 `security-events: write`。对不可信 PR 使用只读权限，并确保基线和策略受信任。

使用 `annotations: 'true'` 最多显示 10 条行级提示，使用 `upload-sarif: 'true'` 将 SARIF 上传到仓库的 Security → Code scanning。上传和注释默认关闭。Action 要求扫描无 HIGH、输入无错误且覆盖状态为 `COMPLETE`。启用供应链检查时，内置公告快照也必须在有效期内。

[报告格式与 GitHub Actions](../reporting.md)

## 能够与不能够说明什么

扫描器分析配置中声明的内容，例如启动命令、目录、工具审批和已识别包版本。它无法确认进程实际读取了哪些文件、实际连接到哪里、依赖包里是否有漏洞，或某项权限最终是否生效。代理设置的告警是复核提示，只有隔离环境中的运行观测才能说明特定条件下的通信路径。

[公开基准 v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) 检查警告对应的配置、建议的处理顺序以及处理后仍然存在的风险。100 个合成案例的结果均符合预期，其中 7 个案例验证了多项措施的优先顺序。在源码目录中运行 `npm run benchmark -- --v3 --check` 即可复现。

[公开基准 v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) 覆盖 38 条规则和 4 种组合风险说明。164 个合成案例中有 158 个符合预设标签。6 个差异中有 5 个源于标注错误，另 1 个源于代理检查范围的差异。[补充评估](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement) 的 63 个案例全部符合预期。两组结果均不能代表生产环境的实际检出率。在源码仓库分别执行 `npm run benchmark -- --v2 --check` 和 `npm run benchmark -- --supplement --check` 可复现结果。仓库另有 Docker 与 `strace` 研究记录，运行观测和离线配置扫描是不同证据。

[基准数据和测量方法](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark) · [网络行为研究与复现](https://github.com/yamongsecurity/mcp-security-audit/tree/main/audit)

Docker 复现实验会下载并运行第三方代码，部分实验需要访问外部服务。请使用没有真实凭据或敏感挂载的隔离环境。

## 继续了解

- [38 条规则说明](rules.md)
- [离线检查已保存的 MCP 工具列表](../scanning.md#tool-list-snapshots)
- [报告、SARIF 和 GitHub Actions](../reporting.md)
- [安全策略与漏洞私下报告](../../SECURITY.md)
- [贡献指南](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md)

[客户端路径和排查方法](../scanning.md)等技术参考文档为英文。CLI 提示、规则 ID 和报告字段名保留英文，便于对照 CI 日志。
