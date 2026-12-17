# MCP Security Audit

[English](../../README.md) · [한국어](../ko/README.md) · **日本語** · [简体中文](../zh-CN/README.md) · [Español](../es/README.md)

MCP Security Audit は、AI 開発ツールに接続された Model Context Protocol（MCP）サーバーの設定を、起動前に点検するオープンソースのセキュリティスキャナーです。開発者がサーバーの起動方法や宣言された権限を把握し、認証情報の露出、過剰なアクセス、危険な実行設定などを早い段階で見つけられるようにします。

## 特長

- **ローカルで動作** — 設定を読み取って静的に解析します。検査対象のコマンドや MCP サーバーを起動せず、スキャナー自身もネットワークへ接続しません。
- **読み取り専用** — 設定ファイルを書き換えません。レポートでは秘密値をマスクし、標準出力ではサーバー名、URL、個人パスを原則として表示しません。
- **開発者向け** — Node.js 18 以降で動作する単一ファイルです。実行時の追加パッケージをインストールする必要はありません。
- **自動化に対応** — 終了コード、バージョン付き JSON、SARIF 2.1.0、GitHub Actions を利用できます。

スキャナーは JSON、JSONC、Codex TOML の MCP 設定を調べます。設定から分かる内容と、実行時の実際の通信や挙動は別です。詳しい境界は[解析方法と限界](scanning.md)を参照してください。コマンドの表示文や診断メッセージは英語です。

## すぐ試す

リポジトリを取得し、リポジトリのルートで Node.js 18 以降を実行します。

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

この例は意図的に危険な架空設定を使い、終了コード `1` になります。例えば、データベース接続文字列のパスワードは `[HIGH] DB_PASSWORD` として `mcpServers[1].args[2]` に示されます。サーバーの起動引数からパスワードを取り除き、対応している秘密情報プロバイダーを使ってください。インベントリを含む合成例の設定は共有して構いません。実際の設定を共有する前には必ず内容を確認してください。

終了コードをそのままシェルで確認する場合、`set -e` を使うスクリプトでは HIGH をエラー扱いにしてください。

## 自分の設定を調べる

引数を省略すると、既知の設定場所を検索します。現在の対応クライアントは Claude Desktop、Claude Code、Cursor、VS Code、Windsurf、Cline、Roo Code、Zed、Continue、Gemini CLI、Codex です。

```sh
node scanner/check-mcp-posture.mjs
```

入力を明示した場合は自動検索を行いません。

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --inventory
node scanner/check-mcp-posture.mjs --workspace .
```

`--path` は JSON、JSONC または Codex TOML のファイルを指定します。複数のファイルを調べるにはこのオプションを繰り返します。`--workspace` はプロジェクト内の対応する設定を深さ5、ディレクトリ数2,000まで検索します。リンク先や一般的な依存関係・ビルド用フォルダーは検索しません。調べる場所を確実に限定したいときは `--path` を使ってください。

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

GitHub の PR 上にファイル名と行番号を表示するには、明示した対象に `--sarif --repository-root .` を追加します。このモードではソースの場所が共有されるため、対象ファイルを確認してください。詳細は[レポートと GitHub Actions の技術ガイド](../reporting.md)を参照してください。

## オプション機能

### 設定変更の比較

信頼できる設定から非公開の基準線を作り、後の設定と比べます。

```sh
umask 077
node scanner/check-mcp-posture.mjs --path .mcp.json --emit-baseline > .mcp-baseline.json
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --json
```

比較では新しいサーバー、選択された権限の拡大、安全に識別できない変更を報告します。ポリシーで比較結果を HIGH に引き上げたり、変更 ID に紐づく期限付き例外を設けたりできます。基準線にはソルトとハッシュが含まれますが、推測しやすい値を照合できる場合があります。基準線とポリシーを公開せず、信頼できるレビュー後に更新してください。詳しくは[基準線とポリシー](../policy.md)を参照してください。

### 選択型の供給網チェック

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain --lockfile package-lock.json
```

設定中の対応パッケージと、スキャナーに同梱された選択済みの npm / PyPI 脆弱性情報を照合します。`--lockfile` は明示した1つの設定ファイルと npm v2/v3 ロックファイルを比較します。レジストリーやインストール済みファイルを検査する機能ではなく、すべてのパッケージや推移的依存関係も対象ではありません。スナップショットの日付、有効期限、判定対象の範囲を確認してください。[供給網チェックの詳細](../supply-chain.md)に対象と限界を記載しています。

## CI と開発ワークフロー

GitHub Actions は、明示した設定ファイルまたはワークスペースを検査し、カバレッジが完全で HIGH がないことを要求できます。オプションで Actions のログに警告を表示したり、信頼できるワークフローから SARIF を GitHub Code Scanning に送信したりできます。スキャン自体はオフラインですが、GitHub への送信を有効にした場合はレポートが GitHub に共有されます。未信頼の PR に書き込み権限や秘密情報を渡さず、アクションを確認済みコミット SHA に固定してください。[Actions の設定例と権限](../reporting.md)を参照してください。

開発者は[貢献ガイド](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md)に従って、架空の最小設定を使って修正や報告を行えます。脆弱性は公開 Issue に記載せず、[非公開の脆弱性報告](../../SECURITY.md)を利用してください。

## ベンチマークと研究

公開ベンチマークは合成されたルール評価用データを使い、回帰、検出、偽陽性、マスキングを測定します。初回の評価データは68ケースです。測定結果を本番環境での精度保証として扱わないでください。データと評価方法は[ベンチマークガイド](https://github.com/yamongsecurity/mcp-security-audit/blob/main/benchmark/README.md)を参照してください。

別の `audit/` には、コンテナ内で MCP サーバーの実通信を記録した研究データと再現用ハーネスがあります。これは通常のスキャンやベンチマークとは別です。再現実験はサードパーティーのコードをダウンロード・実行するため、使い捨ての隔離環境が必要です。[実験手順と安全上の注意](https://github.com/yamongsecurity/mcp-security-audit/blob/main/audit/README.md)を読んでから実行してください。

## 対応範囲と限界

このツールは設定から読み取れるリスクの手掛かりを報告します。実行中のプロセス、実効権限、接続先、実際のパッケージ内容、全脆弱性を確認するものではありません。検出結果を確認し、設定を変更したあと、同じ範囲を再スキャンしてください。

- Node.js 18 以降。Linux、macOS、Windows で利用できます。
- JSON、JSONC、Codex TOML の MCP 設定を対象にします。
- 設定で指定されたコマンドや MCP サーバーを起動しません。
- ネットワーク通信、テレメトリー、設定の変更は行いません。
- スキャン実行時に必要な追加 npm パッケージはありません。

## ライセンス

MIT ライセンスです。脆弱性報告や最新の対応方針は[セキュリティポリシー](../../SECURITY.md)を参照してください。
