# MCP Security Audit

[English](../../README.md) · [한국어](../ko/README.md) · **日本語** · [简体中文](../zh-CN/README.md) · [Español](../es/README.md)

MCP Security Audit は、AI 開発ツールに接続された Model Context Protocol（MCP）サーバーの設定を、起動前に点検するオープンソースのセキュリティスキャナーです。開発者がサーバーの起動方法や宣言された権限を把握し、認証情報の露出、過剰なアクセス、危険な実行設定などを早い段階で見つけられるようにします。

## 特長

- **ローカルで動作** — 設定を読み取って静的に解析します。検査対象のコマンドや MCP サーバーを起動せず、スキャナー自身もネットワークへ接続しません。
- **読み取り専用** — 設定ファイルを書き換えません。レポートでは秘密値をマスクし、標準出力ではサーバー名、URL、個人パスを原則として表示しません。
- **開発者向け** — Node.js 18 以降で動作する単一ファイルです。実行時の追加パッケージをインストールする必要はありません。
- **自動化に対応** — 終了コード、バージョン付き JSON、SARIF 2.1.0、GitHub Actions を利用できます。

スキャナーは JSON、JSONC、TOML、YAML の MCP 設定を調べます。設定から分かる内容と、実行時の実際の通信や挙動は別です。対象となる設定ファイルは[解析方法と限界](../scanning.md)を参照してください。CLI の出力と技術仕様書は英語です。

保存した `tools/list` の一覧を指定すると、ツールの説明やスキーマもオフラインで確認できます。詳しくは[ツール一覧の入力と比較](../scanning.md#tool-list-snapshots)を参照してください。

## すぐ試す

Linux、macOS、Windows で利用できます。最小要件は Node.js 18 です。新規導入にはサポート中の LTS を推奨します。単一ファイルの実行に、追加パッケージ、アカウント、API キーは必要ありません。npm レジストリには公開していません。

**[v1.0.0-rc.1 リリース候補](https://github.com/yamongsecurity/mcp-security-audit/releases/tag/v1.0.0-rc.1)** は試用版です。クライアントプロファイルは 11 件、ルールは 28 件で、現在のチェックアウトにある `--list-clients`、`--client`、`--tools-list` は含まれません。`check-mcp-posture.mjs` と `LICENSE` をダウンロードし、[整合性を検証](../reporting.md#verify-a-github-release)してから `node check-mcp-posture.mjs --help` を実行してください。以下の全機能を使う例はソースチェックアウトから実行します。

単一ファイルとローカル npm パッケージの導入と更新方法は[インストールガイド](../reporting.md#install-and-upgrade)を参照してください。

リポジトリを取得し、ルートディレクトリで次のコマンドを実行します。

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

この例は意図的に危険な架空設定を使い、終了コード `1` になります。例えば、データベース接続文字列のパスワードは `[HIGH] DB_PASSWORD` として `mcpServers[1].args[2]` に示されます。サーバーの起動引数からパスワードを取り除き、対応している秘密情報プロバイダーを使ってください。レポートにパッケージ名や環境変数名が残ることがあるため、共有前に確認してください。

単体で使うには、確認済みのコミットから[スクリプト](../../scanner/check-mcp-posture.mjs)をコピーし、コマンドのパスを調整してください。

## 自分の設定を調べる

現行のソースには [111 件のクライアント設定プロファイル](../clients.md#what-to-prepare)があります。通常のスキャンでは、既知の場所に設定がある 89 件と共通のプロジェクトファイルを使う 6 件の計 95 件を、追加設定なしで検査できます。共通ファイルは一度だけ読み取ります。アプリが実際にそのファイルを使っているかは判定できません。

`auto` の 90 件には [llama.cpp](../scanning.md#llamacpp-deployments-and-web-ui) も含まれます。スキャナーの環境に `LLAMA_ARG_MCP_SERVERS_CONFIG` または `LLAMA_ARG_UI_CONFIG_FILE` が渡されていれば、自動で検査します。渡されていない場合は `--client llama-cpp --path FILE` で指定してください。プロファイル一覧は v1.0.0-rc.1 の後に追加されました。

通常のスキャンでは [VS Code と Insiders のプロファイル別の `mcp.json`、Continue の設定](../scanning.md#vs-code-and-continue)を検索します。Continue のユーザー設定は `CONTINUE_GLOBAL_DIR` または `~/.continue` にあります。プロジェクトの `.continue/mcpServers/` は `--workspace` でも検索します。[Chat UI と Sim](../scanning.md#chat-ui-and-sim) は MCP 設定の JSON ファイルを指定してください。

[エクスポートした設定](../clients.md#prepared-exports)を `~/.mcp-security-audit/clients/<id>.json` に保存すると、次回から自動で検出されます。プロジェクト用の保存先は `./.mcp-security-audit/clients/` です。アプリの設定を変更したら、保存したファイルも更新してください。

`--client-info cherry-studio` のように単独で実行すると、入力形式、準備方法、実行例、既知の制限を英語で表示します。設定ファイルや環境変数の値は読み取りません。

`export` の 15 件のうち、mcpo と [Browser Use WebUI](../scanning.md#browser-use-webui-and-mcpo) では既存の設定ファイルを指定します。残りの 13 件では MCP 設定の JSON またはエクスポートを用意します。Cherry Studio、DeepChat、ChatWise では選択した JSON に含まれる MCP 設定だけを検査します。アプリのデータベースやブラウザーの保存領域は検査対象外です。アカウント情報も要求しません。詳しくは[クライアント一覧](../clients.md#prepared-exports)を参照してください。

`--list-clients` で ID と検出方法を確認できます。`--client opencode --path ./opencode.jsonc --inventory` のように、プロファイルを指定するときはファイルを 1 つだけ選びます。エクスポートに認証情報が含まれる場合があるため、公開しないでください。YAML は 512 KiB 以下の単一文書に限定し、アンカー、エイリアス、タグには対応していません。

```sh
node scanner/check-mcp-posture.mjs
```

入力を明示した場合は自動検索を行いません。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --inventory
node scanner/check-mcp-posture.mjs --workspace .
```

`--path` は JSON、JSONC、TOML または YAML のファイルを指定します。複数のファイルを調べるにはこのオプションを繰り返します。`--workspace` はプロジェクト内の対応する設定を深さ5、ディレクトリ数2,000まで検索します。リンク先や一般的な依存関係・ビルド用フォルダーは検索しません。調べる場所を確実に限定したいときは `--path` を使ってください。

`--inventory` を付けると、警告がないサーバーも含めて、スキャン対象になったサーバーの一覧が表示されます。JSON レポートではインベントリ配列が追加されます。パッケージ名と簡単なバージョンは認識できる場合にだけ表示され、インストール済みの内容を調べることはありません。

## 結果を読む

| 深刻度 | 意味 |
|---|---|
| `HIGH` | 対応を優先して検討する重大な設定リスク |
| `WARN` | 用途、設定、環境を確認する必要がある項目 |
| `INFO` | セキュリティ上の確認に役立つ参考情報 |

終了コードは次のとおりです。

| コード | 意味 |
|---|---|
| `0` | HIGH がなく、入力エラーも報告されていない |
| `1` | HIGH が少なくとも1件ある |
| `2` | 引数または入力にエラーがある |

終了コード `0` だけで検査が十分だったとは判断できません。JSON の `coverage.status` を確認し、期待したファイルとサーバーが含まれていることも確かめてください。対象が見つからない場合や未対応形式の場合に、終了コードが `0` でもカバレッジが不足していることがあります。各ルールの例と改善方法は[ルール一覧](rules.md)を参照してください。

### レポート形式

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --json > report.json
node scanner/check-mcp-posture.mjs --path .mcp.json --sarif > report.sarif
```

JSON レポートの契約は `schemaVersion: 1` です。コンシューマーは未知の形式バージョンを受け入れないようにしてください。SARIF は既定で論理的な設定位置を示し、実際のファイルパスを含めません。

SARIF にリポジトリ内の相対パスと行番号を含めるには、明示した対象に `--sarif --repository-root .` を追加します。このコマンドはレポートを作成するだけです。GitHub で共有する前に対象ファイルを確認してください。詳細は[レポートと GitHub Actions の技術ガイド](../reporting.md)を参照してください。

## オプション機能

### 設定変更の比較

信頼できる設定を `--emit-baseline` で出力し、[安全な保存手順](../policy.md#create-and-compare-a-baseline)に従って非公開の基準線を保存します。HIGH があっても基準線は出力されるため、採用する前に終了コードと指摘内容を確認してください。保存後に次のコマンドで変更を比較します。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --json
```

比較では新しいサーバー、選択された権限の拡大、安全に識別できない変更を報告します。`--policy .mcp-policy.json` で比較結果を WARN から HIGH に変更できます。新規サーバーと権限の拡大にのみ、変更 ID ごとの期限付き例外を設定できます。基準線にはソルトとハッシュが含まれますが、推測しやすい値を照合できる場合があります。基準線とポリシーを公開せず、信頼できるレビュー後に更新してください。詳しくは[基準線とポリシー](../policy.md)を参照してください。

古い基準線を更新するときは、以前のスキャナー、基準線、ポリシーを一緒に保管してください。信頼できる変更前の設定に同じ入力方法とクライアントプロファイルを適用して新しい基準線を作り、差分を確認して必要な例外を再承認します。変更前の設定を復元できない場合、現在の設定をそのまま新しい基準線として承認しないでください。詳しくは[基準線の更新](../policy.md#upgrade-a-baseline)を参照してください。

### サプライチェーンの検査

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain --lockfile package-lock.json
```

設定中の対応パッケージと、スキャナーに同梱された選択済みの npm / PyPI 脆弱性情報を照合します。`--lockfile` は明示した1つの設定ファイルと npm v2/v3 ロックファイルを比較します。指定したパッケージとバージョンが完全に一致すると、[依存経路](../supply-chain.md#trace-an-npm-dependency)を調べ、同梱勧告に該当する推移的依存先を WARN で報告します。レジストリーへの接続やインストール済みファイルの読み取りは行いません。スナップショットの日付、有効期限、判定対象の範囲を確認してください。[サプライチェーン検査の詳細](../supply-chain.md)に対象と限界を記載しています。

## CI と開発ワークフロー

[GitHub Actions](../reporting.md#github-actions) では終了コード `0` と `COMPLETE` の両方を要求します。サプライチェーンを検査する場合は、有効期限内の情報も必要です。

- `annotations: 'true'` でファイル名と行番号を含む注釈を最大 10 件表示します。PR の変更行にも表示される場合があります。
- `upload-sarif: 'true'` は SARIF を GitHub Code Scanning に送信します。`security-events: write` は信頼できるワークフローにのみ付与してください。

どちらも既定では無効です。外部からの PR では読み取り専用の権限を使い、アクションを確認済みのコミット SHA に固定します。PR 作成者が基準線やポリシーを書き換えられないようにしてください。

開発者は[貢献ガイド](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md)に従って、架空の最小設定を使って修正や報告を行えます。脆弱性は公開 Issue に記載せず、[非公開の脆弱性報告](../../SECURITY.md)を利用してください。

## ベンチマークと研究

[公開ベンチマーク v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) では、警告の対象、推奨する対処の順序、対処後に残るリスクを確認します。合成した100件すべてが事前の想定と一致し、うち7件で複数の対処の順序を検証しました。ソースツリーで `npm run benchmark -- --v3 --check` を実行すると再現できます。

[公開ベンチマーク v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) は38のルールと4種類の複合リスクの説明を評価します。合成ケース164件のうち158件が事前の判定と一致しました。差が出た6件の内訳はラベルの誤り5件とプロキシ検査の対象範囲の違い1件です。[追加評価](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement) は63件すべて一致しました。本番環境での検出率は推定できません。ソースから `npm run benchmark -- --v2 --check` と `npm run benchmark -- --supplement --check` で個別に再現できます。

別の `audit/` には、コンテナ内で MCP サーバーの実通信を記録した研究データと再現用ハーネスがあります。これは通常のスキャンやベンチマークとは別です。再現実験はサードパーティーのコードをダウンロード・実行するため、使い捨ての隔離環境が必要です。[実験手順と安全上の注意](https://github.com/yamongsecurity/mcp-security-audit/blob/main/audit/README.md)を読んでから実行してください。

## 対応範囲と限界

このツールは設定から読み取れるリスクの手掛かりを報告します。実行中のプロセス、実効権限、接続先、実際のパッケージ内容、全脆弱性を確認するものではありません。検出結果を確認し、設定を変更したあと、同じ範囲を再スキャンしてください。

- Node.js 18 以降。Linux、macOS、Windows で利用できます。
- JSON、JSONC、TOML、YAML の MCP 設定を対象にします。
- 設定で指定されたコマンドや MCP サーバーを起動しません。
- ネットワーク通信、テレメトリー、設定の変更は行いません。
- スキャン実行時に必要な追加 npm パッケージはありません。

## ライセンス

MIT ライセンスです。脆弱性報告や最新の対応方針は[セキュリティポリシー](../../SECURITY.md)を参照してください。
