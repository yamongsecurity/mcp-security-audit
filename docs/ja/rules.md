# 検出ルール一覧

[English](../rules.md) · [한국어](../ko/rules.md) · **日本語** · [简体中文](../zh-CN/rules.md) · [Español](../es/rules.md)

[日本語ガイド](README.md) · [複合リスク](#複合リスクの補足情報) · [MCP ツール一覧](#mcp-ツール一覧) · [English reference](../rules.md)

各ルールは設定上の兆候を示します。実際のアクセス、実行結果、通信を証明するものではありません。修正後は同じ対象とオプションで再スキャンしてください。コマンド表示と診断文は英語です。

## 基準線との比較

| ルール | 既定の深刻度 | 検出と対応 |
|---|---|---|
| `NEW_SERVER` | WARN | 基準線にないサーバーまたは追加インスタンスを検出します。提供元、起動先、権限を確認してから基準線を更新します。 |
| `PERMISSION_EXPANSION` | WARN | 有効化、アクセス範囲の拡大、ファイルシステムサーバーの読み取り専用制限の解除、利用可能な MCP ツールの追加（`MCP_TOOLS`）、転送環境変数や機能の追加など、宣言された権限の拡大を検出します。以前の v1 ベースラインは読み取り専用制限を記録しません。確認済みの設定からベースラインを再作成してください。 |
| `AMBIGUOUS_SERVER` | WARN | 変更前後のサーバーを安全に対応付けられない場合に報告します。別名や並び順で推測せず、宣言を手動で比較します。 |

## 複合リスクの補足情報

同じサーバー宣言内で複数の設定が組み合わさる場合、既存の検出結果に `riskContext` を付けることがあります。既存の結果に根拠と対応策を補足します。検出件数、ルール ID、深刻度、位置、CI 結果、基準線の識別子は変わりません。

| 文脈 | 組み合わせて確認する設定 | 対応策 |
| --- | --- | --- |
| `BROAD_FILE_APPROVAL` | 認識済み MCP ファイルシステムサーバーの広範または機密性の高いパスに対し、ファイル内容の読み取りまたは変更ツールを自動承認します。クライアントの除外設定とサーバーの読み取り専用設定を考慮します。 | パスと自動承認の範囲を絞ります。公式の[ファイルシステムサーバーのアクセス設定](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md)を確認してください。 |
| `BROAD_DIRECTORY_APPROVAL` | ファイル内容の読み取りや実際の書き込みを許す自動承認はない一方、広範または機密性の高いパスでディレクトリ一覧、ツリー、検索、メタデータ取得を自動承認します。サーバーが読み取り専用でも対象です。 | パスとディレクトリ参照ツールの自動承認範囲を絞ります。 |
| `UNPINNED_WRITE` | 固定されていない起動と、同じ宣言内の書き込み可能なファイルシステム用ディレクトリ、Deno の書き込み権限、または書き込み可能なホスト bind mount。ホストの現在のディレクトリ（`.`）や親ディレクトリ（`..`）のマウントも含みます。 | コードまたはイメージを固定し、専用ディレクトリだけに書き込みを許可します。 |
| `UNPINNED_PRIVILEGED` | Docker または Podman のイメージが固定されていない状態で、最後の有効な `--privileged` 指定が特権モードを有効にしています。正確なタグまたはイメージダイジェストで固定されたイメージは対象外です。 | イメージダイジェストを指定し、不要なら `--privileged` を外します。 |
| `TLS_DISABLED_CREDENTIAL` | MCP ブリッジの HTTPS 接続で認証情報が設定され、TLS 証明書検証が明示的に無効です。Python `mcp-proxy` の検証無効オプションや、Node の `mcp-remote`・Supergateway での `NODE_TLS_REJECT_UNAUTHORIZED=0` などが該当します。 | 証明書検証を有効にし、信頼する証明書を設定します。ブリッジの項目は[認証情報検査の説明](../scanning.md#bridge-credentials)を確認してください。 |
| `CLEARTEXT_CREDENTIAL` | ループバック以外の HTTP / WS MCP URL または確認対象のブリッジ上流 URL に認証情報を設定しています。URL のリテラル値や認証ヘッダー、変数参照を含みます。 | HTTPS / WSS を使い、[OAuth bearer token の転送要件](https://www.rfc-editor.org/rfc/rfc6750#section-5.2)を確認します。ブリッジの項目は[認証情報検査の説明](../scanning.md#bridge-credentials)を参照してください。 |
| `NEW_TARGET_CREDENTIAL` | 基準線比較で新しい直接接続先、確認対象のブリッジ上流、または追加インスタンスに認証情報が設定されています。HTTPS 接続先も含みます。 | 基準線を更新する前に、新しい接続先と認証情報の送信範囲を確認します。 |

複数の警告に共通の原因がある場合、[対処の優先順位](../reporting.md#shared-action-priorities)で最初に変更する設定を確認できます。直接対処できる HIGH の警告が多い順に表示します。例えば HTTPS に切り替えると通信中の情報を保護できます。ヘッダーに直接書いたトークンは別途設定から削除してください。JSON と SARIF では、直接の対象（`addresses`）と対処後も残り得る関連警告（`related`）を区別します。重大度と終了コードは変わりません。

同じサーバーで、クライアントが許可するツールと自動承認するツールを確認してください。確認を求めると、ユーザーの介入なしに実行される呼び出しを減らせます。読み取り専用でも情報が漏れる可能性があります。呼び出し時に確認を求めても、コンテナがホストに対して持つ権限は変わりません。[設定ごとの効果と残るリスク](../scanning.md#review-tool-and-host-access)を参照してください。

`NEW_SERVER` は、MCP の直接の接続先またはブリッジの上流に対し、現在の設定で確認すべき認証情報を示します。通信の保護に関する警告を先に解消し、ヘッダーやトークンの送信先が適切かを確認します。OAuth クライアントとトークンエンドポイント、受信側のアクセスを保護する `mcpo` のリスナーキーは別に確認します。これらの設定だけでは `NEW_TARGET_CREDENTIAL` は付きません。[新しい接続先の確認例](../policy.md#review-authentication-for-a-new-target)を参照してください。

これらは宣言された設定の組み合わせを説明します。ブリッジの認証情報判定は、確認済みの上流 URL とそのブリッジのヘッダーまたは認証設定に限ります。OAuth クライアントシークレット、受信側リスナーキー、無関係なコマンド引数、別サーバーの認証設定は上流 MCP 接続の認証と見なしません。RAGFlow の専用認証トークンはヘッダーがない場合に限り代替値として扱い、LibreChat では管理者 API キーを対象にします。スキャナーはサーバーを起動せず、秘密情報の参照値を解決しません。認証情報が特定の接続先に届くことや、実際のファイルアクセスを証明するものではありません。別名でサーバー宣言を結び付けません。既存の基準線例外と深刻度ポリシーは引き続き適用されます。

## MCP ツール一覧

次の4件の WARN ルールは、保存したツール一覧を `--tools-list` で明示した場合だけ実行されます。[入力方法、比較と個人情報の制約](../scanning.md#tool-list-snapshots)を確認してください。

| ルール | 検出内容と確認 |
| --- | --- |
| `TOOL_INSTRUCTION` · WARN | ツールのタイトルと説明、`annotations.title`、入れ子の入出力スキーマにあるタイトルと説明について、英語・韓国語・日本語・簡体字中国語・スペイン語の一部の指示パターンを検査します。パスワード、アクセストークン、秘密鍵などの開示を直接求める指示や、draft-07 の `dependencies` にあるスキーマ値も対象です。説明目的の引用や否定表現は、対応する文脈パターンで除外します。近くに別の直接的な指示があれば警告することがあります。元の定義を確認してください。意図を判定する機能ではなく、一致した文章はレポートに含めません。 |
| `TOOL_NAME_COLLISION` · WARN | 選択した同一サーバーまたは複数の一覧で、完全に同じ名前が重複しています。クライアントがどのサーバーを呼び出すか確認してください。名前の大文字・小文字は区別し、実際の呼び出し先は判定しません。 |
| `TOOL_HEADER_EXPOSURE` · WARN | パスワードやトークンなどの機密入力に、HTTP ヘッダーへ転送できる `x-mcp-header` が指定されています。必要性を確認してください。値が指定されたか、クライアントが実際に送ったかは判定しません。 |
| `TOOL_DEFINITION_CHANGE` · WARN | 以前の一覧と比べて、ツールが追加・削除されたか、同名のツールの定義が変更されました。同じサーバーと認可範囲の完全な一覧を比較していることを確認し、実際の変更を調べてから承認してください。変更だけでは悪意や実効権限を証明できません。 |

[入力の変更を確認する](../scanning.md#review-tool-input-changes)際は、認証情報と思われる入力の追加、必須項目（`required`）の変更、HTTP ヘッダーへの割り当ての追加・変更・削除を優先します。説明文の編集やヘッダー名の大文字と小文字の違いだけでは、新しい割り当てとして扱いません。割り当てを削除しても、別の経路で値が送信される可能性があります。ツール名、入力名、ヘッダー名は表示しません。

## 供給網

[npm の別名と Git URL](../supply-chain.md#npm-aliases-and-git-sources) を調べる際は、別名が指すパッケージを勧告と照合します。対応する Git URL に 40 桁のコミット ID があれば固定済みと判定します。Git URL だけでは勧告を照合できません。`uvx --version` はランチャーのバージョンを表示します。ツールのバージョンは `uvx tool@1.2.3` のように指定します。

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `PACKAGE_ADVISORY` | HIGH / WARN | `--supply-chain` で、選択された npm / PyPI 版が同梱勧告に一致する場合に報告します。宣言版で High / Critical は HIGH、Moderate または lockfile のみの一致は WARN です。修正版とスナップショットの有効期限を確認します。 |

起動時に指定した npm パッケージとバージョンがロックファイルに一致すると、[依存経路](../supply-chain.md#trace-an-npm-dependency)を調べます。推移的依存先が同梱の勧告に該当すると WARN を表示します。`dependencyPath` の番号は各親パッケージの依存項目を 1 から数えた位置です。親のバージョン要件と `dependencyReview` の検査範囲を確認してください。

## 認証情報

ローカルの Notion サーバーの [`OPENAPI_MCP_HEADERS`](../scanning.md#notion-headers-in-environment-values) に認証情報が直接書かれていると、`REMOTE_SECRET`（HIGH）が出ます。通常のヘッダーや完全な変数参照は対象外です。JSON やヘッダーの形式が不正な場合は、確認できた警告を残し、`PARTIAL` と終了コード 2 を返します。`env.NOTION_TOKEN` は引き続き INFO です。

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `DB_PASSWORD` | HIGH | 起動引数または環境変数に含まれるデータベースやメッセージブローカーの接続 URI に平文パスワードがあります。環境変数名に関係なく検査します。パスワードを取り除き、対応する資格情報プロバイダーを使用します。同じ環境変数を `ENV_CREDENTIALS` として重複集計しません。 |
| `ARG_SECRET` | HIGH | `--token`、認証ヘッダー、トークン代入に加え、Supergateway の `--oauth2Bearer`・`--oauthClientSecret`、mcpo の `-k` とリモート接続用 `--header` JSON、mcp-remote の `--header NAME:VALUE` と `--static-oauth-client-info` 内の `client_secret`、mcp-proxy-for-aws・mcp-proxy-for-aws-cli の `--header NAME=VALUE` は、資格情報がプロセス一覧に表示される恐れがあります。認識した `mcp-proxy` の `--headers NAME VALUE`・`-H NAME VALUE` も検査します。ヘッダーや埋め込み JSON 内の完全な参照は平文値として扱いません。 | 認証情報を引数から移してください。秘密値を直接受け取るオプションは参照値でも HIGH になります。起動時に実値へ展開され、引数に残る可能性があるためです。ヘッダーや埋め込み JSON の参照は、クライアントが対応する場合に限り使用してください。 |
| `REMOTE_SECRET` | HIGH | URL やヘッダーの資格情報、Continue の `apiKey`、[RAGFlow の `authorization_token` やヘッダー参照変数](../scanning.md#ragflow-and-weknora)、Codex `oauth.client_secret`、Gemini CLI・Qwen Code の `oauth.clientSecret`、OpenCode のリモート設定にある `oauth.clientSecret`・`oauth.client_secret`、LibreChat の `oauth.client_secret`・`oauth_headers`・管理者指定 `apiKey.key` の平文を検出します。実値を削除してください。OpenCode の `{env:NAME}` と `{file:PATH}` の完全な参照はヘッダーと OAuth 秘密フィールドで参照として扱います。LibreChat の通常のヘッダーでは、`customUserVars` で宣言した `{{TOKEN}}` などの変数と、[OpenID および Microsoft Graph のトークン参照](../scanning.md#librechat-token-references)を認識します。トークンの送信先が信頼できるか確認してください。不明な参照を安全とはみなしません。値の解決は行いません。 |
| `ENV_CREDENTIALS` | INFO | `API_KEY=demo` など、認証情報らしい環境変数名と値を検出します。値は評価しません。クライアントが対応する秘密参照を使い、レポートに残るキー名を確認します。 |

## アクセス範囲と承認

[ホームディレクトリの判定](../scanning.md#home-directories-in-local-and-ci-scans)はスキャンを実行するアカウントによって変わります。現在のホームや `~`、`$HOME` は HIGH です。別のアカウントで検査した場合、`/home/alex`、`/Users/alex`、`C:\Users\alex` のようにホーム全体の可能性があるパスは WARN です。通常のプロジェクトのサブディレクトリは対象外で、`.ssh` などの機密パスは引き続き HIGH です。

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `FILESYSTEM_SCOPE` | HIGH または WARN | ルート全体、ホーム全体、SSH キー、Git 認証情報を保存し得る `~/.git-credentials` や `~/.config/git` へのアクセスを示すパスを検出します。[対応クライアント形式の XDG 参照](../scanning.md#xdg-git-credential-paths)が `/git` または `/git/credentials` で終わる場合も対象です。必要な専用ディレクトリだけを指定します。リンクや OS のアクセス制御は調べません。 |
| `GIT_SCOPE` | HIGH | `mcp-server-git` に対象リポジトリの制限がありません。意図したリポジトリを `--repository ./checkout` で明示します。 |
| `MEMORY_PATH` | HIGH | `@modelcontextprotocol/server-memory` に空でない保存先 `MEMORY_FILE_PATH` が見当たりません。自分で管理する専用の絶対パスを設定し、ファイル権限を別途確認します。相対パスはサーバーのインストール先を基準に解決されます。実際のファイルやアクセス権は確認しません。 |
| `AUTO_APPROVE` | HIGH / WARN | クライアント別の `autoApprove` と `alwaysAllow`、Gemini CLI・Qwen Code の `trust: true`、Codex の `approve` を検査します。全体の承認や `writeFile` などの危険な操作は HIGH、一般的なツールだけの承認は WARN です。許可・拒否リストを適用し、Roo Code では `disabledTools` のツールを除外します。ワークスペースの信頼状態と Roo のグローバル承認設定は実際に確認しません。[ツールの許可・拒否・承認判定](../scanning.md#tool-approval-settings)を確認してください。 |
| `UNSAFE_CAPABILITY` | HIGH / WARN | Deno の全権限 `-A`、`--allow-all`、`--no-sandbox`、危険な権限回避は HIGH。広範な書き込み許可などは WARN です。隔離を有効にし、必要な権限だけを付与します。 |

## コマンド実行

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `TEMP_EXECUTABLE` | HIGH | `/tmp` や Downloads 内のスクリプトを実行します。確認済みのファイルを保護された場所へ移します。単なるログファイル引数は対象外です。 |
| `INLINE_CODE` | WARN | `node -e` や `python -c` のようなインラインプログラムを検出します。レビュー可能なバージョン管理済みファイルを実行します。 |
| `SHELL_WRAPPER` | WARN | `sh -c`、`powershell -Command`、`npm exec --call` など、実際の起動内容が分かりにくいラッパーを検出します。実行ファイルと引数を個別に指定します。`REMOTE_CODE_PIPE` が優先されることがあります。 |
| `REMOTE_CODE_PIPE` | HIGH | ダウンロード内容をインタープリターに渡すシェル構文を検出します。起動時のダウンロードをやめ、確認済みのローカルファイルを指定します。 Python がパイプから標準入力をプログラムとして実行する場合も含みます。ファイル、モジュール、`-c` にデータを渡す場合はシェル警告を維持します。 |
| `ENV_WRAPPER` | WARN | `env -S` など、文字列の再分割がないと実行対象を判定しにくいラッパーを検出します。実行ファイルと引数を別々に指定します。 |
| `UNPINNED` | WARN | `demo@latest`、版が未指定のツール、タグを省略したイメージなどを検出します。パッケージは正確な版、コンテナはイメージダイジェストで固定します。固定タグだけでは内容の不変性を保証しません。 |

Deno の `-W` は `--allow-write` の別名です。制限のない書き込み権限は WARN、パスを限定した場合は広範な権限の警告になりません。Bun の `-e`、`--eval`、`-p`、`--print` によるインラインコードは WARN です。一時ディレクトリや Downloads 内の Bun エントリーファイルは HIGH です。エントリーポイント後の引数はアプリケーション引数として扱い、`package.json` のスクリプトから実行ファイルを推測しません。

## 接続とプロキシ

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `INSECURE_REMOTE_URL` | HIGH | MCP がループバック以外の宛先で HTTP / WS を使う場合、または Gemini CLI・Qwen Code・LibreChat の [OAuth 承認・トークン URL](../scanning.md#oauth-endpoints)が非ループバック HTTP の場合に警告します。MCP には HTTPS / WSS、OAuth には HTTPS を使います。URL に平文の認証情報があれば `REMOTE_SECRET` も発生します。ログインコールバックは対象外です。 |
| `TLS_DISABLED` | HIGH | Node、Python、Git の設定、mcp-proxy の `--no-verify-ssl` / `--verify-ssl false`、Playwright MCP の `--ignore-https-errors`、コンテナへ明示的に渡した関連環境変数を検出します。設定を外し、信頼する証明書を設定します。 |
| `PROXY_REVIEW` | WARN | [`--require-proxy` の環境変数の不足チェック](../scanning.md#proxy-checks)は対象の Node ツールと独自の Node 起動に適用します。Python スクリプトの直接実行でも `NO_PROXY=*` は警告します。Node では、Node のコマンドラインオプション、`NODE_OPTIONS`、`NODE_USE_ENV_PROXY` の順に優先されます。`--no-use-env-proxy` は環境プロキシを無効にします。独立した `*` は全宛先を迂回し、小文字の `no_proxy` が優先されます。`--enable-proxy` は mcp-remote に限り認識します。実際の経路は設定から断定できません。 |
| `WILDCARD_BIND` | WARN | 対応するリスナーが `0.0.0.0` または `::` へ明示的に bind します。ローカルのみなら `127.0.0.1` または `::1` を指定してください。旧 baseline に受信範囲がない場合、初回比較で権限拡大が報告されます。外部到達性や認証状態は確認しません。 |

## コンテナ

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `DOCKER_PRIVILEGED` | HIGH または WARN | Docker / Podman の特権モード、ホスト PID、広範な Capability、機密性の高いホスト bind mount、Podman API ソケット（例 `/run/podman/podman.sock`）を検出します。イメージ名の前にある[最後の有効な `--privileged` 指定](../scanning.md#runtime-and-container-option-boundaries)が特権モードを有効にすると、このオプションに対して一度だけ警告します。Git 認証情報のファイル、その親ディレクトリ、対応する XDG Git 認証情報パスは読み取り専用の mount も対象です。特権を外し、必要なディレクトリだけをマウントします。 ホスト側のマウント元がホーム全体の可能性がある場合、読み取り専用でも WARN です。 |
| `DOCKER_HOST_NET` | WARN | ホストのネットワーク名前空間を共有する設定を検出します。用途に合う場合は分離されたネットワークを使います。 |
| `DOCKER_SECURITY_PROFILE` | HIGH | `seccomp=unconfined`、`apparmor=unconfined`、`label=disable` を検出します。隔離を維持し、例外が必要な場合は範囲を限定したプロファイルを確認してください。ホストでの実際の適用状態は確認しません。 |
| `DOCKER_DEVICE` | WARN | `--device` によるホストデバイスの接続を検出します。不要なら削除し、必要なら対象とアクセスモードを限定してください。デバイスや実効アクセス権は調査しません。 |
| `DOCKER_HOST_IPC` | WARN | `--ipc=host` によるホスト IPC 名前空間の共有を検出します。必要がなければ標準のプライベート名前空間を使用してください。 |
| `DOCKER_CAPABILITY` | WARN | `--cap-add` による `NET_ADMIN`、`SYS_PTRACE`、`SYS_MODULE`、`SYS_RAWIO`、`DAC_READ_SEARCH` の追加を検出します。必要最小限を付与してください。既存の `ALL` と `SYS_ADMIN` は HIGH です。 |
| `DOCKER_ENV_PASSTHROUGH` | INFO / WARN | `--env-file` は INFO、Podman の `--env-host` または `--env '*'` によるホスト環境全体の転送は WARN です。このルールはファイルの内容やホスト環境変数を読みません。必要な変数だけを渡してください。単一の `--env KEY=value` は対象外です。 |

Docker / Podman の認識対象となる `run` オプションはイメージより前で確認します。別引数の値をサーバーフラグとして扱わず、イメージの後の引数はサーバーへの引数とします。

Unix デバイスはホストパスと要求された r/w/m ビットで比較し、省略されたビットは rwm とみなします。その他のデバイス識別子と環境ファイル参照は宣言された文字列で比較します。権限情報はソルト付きハッシュとして保存します。Podman の `--env-host` と `--env '*'` は同じホスト環境権限を表します。旧 v1 ベースラインにはこれらの権限がないため、更新前に信頼できる設定と権限拡大を確認してください。[変更ポリシー](../policy.md)を参照してください。

Docker と Podman の `run`、`container run`、認識されるグローバル接続オプション、および `--cpuset-cpus` や `--health-cmd` など一部の実行オプションをイメージより前で確認します。bind mount の明示的な読み取り専用・書き込み可能モードはベースライン比較に反映されます。機密性の高いホストパスは読み取り専用でも HIGH です。コンテナのルートファイルシステムを読み取り専用にしても、ホストの bind mount は読み取り専用になりません。詳しくは[実行環境とコンテナのオプション](../scanning.md#runtime-and-container-option-boundaries)を参照してください。

## パッケージ固有の確認

| ルール | 深刻度 | 検出と対応 |
|---|---|---|
| `RETIRED` | HIGH | 保守終了リストにあるパッケージを検出します。保守中の代替品を評価し、旧宣言を削除します。リストにないことは保守中の証明になりません。 |
| `UNMAINTAINED` | WARN | 既知の保守状況に関する注意対象を検出します。サポートされる代替手段を評価します。ホスト型サービスの運営者は確認しません。 |
| `BROWSER_SCOPE` | WARN | `@playwright/mcp` のブラウザー機能に対する確認を促します。専用の `--user-data-dir` を使い、プロファイルと利用可能なツールを確認します。`--isolated` でも `--storage-state` から cookie と local storage を読み込めるため、注意喚起は残ります。 |
| `RUNTIME_INSTALL` | WARN | `mcp-server-fetch` で `--no-readability-js` が省かれている状態を検出します。互換性があればオプションを追加し、起動時インストールを抑制します。実際にインストールが起きたかは判断しません。 |

## 解釈上の注意

この一覧は38個のルール ID を説明します。ルールの対象や同梱勧告はスキャナーのバージョンに依存します。`ENV_CREDENTIALS` は情報提供で、実際の秘密値を検証しません。ネットワーク経路や実効権限など、実行時の挙動を知るには別途計測してください。

スキャナーは `npx`・`npm exec`・`npm x` の `--workspace` や `uvx`・`uv tool run` の `--index` など、[起動オプション](../supply-chain.md#two-sources-of-evidence)の値をパッケージ名と区別します。インベントリとルール判定では PyPI パッケージ名の大文字・小文字と区切り文字（`-`、`_`、`.`）を正規化します。たとえば `mcp-server-sqlite` の `RETIRED` 警告は PyPI パッケージに適用され、同名の npm パッケージには適用されません。

詳しい解析範囲は[解析ガイド](../scanning.md)、レポート形式と CI の契約は[技術ガイド](../reporting.md)を参照してください。
