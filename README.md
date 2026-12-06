# zenn

[Zenn](https://zenn.dev/) の記事を管理するリポジトリです。
GitHub 連携により、`main` ブランチへの push で記事が Zenn に反映されます。

- [Zenn CLI で記事・本を管理する方法](https://zenn.dev/zenn/articles/zenn-cli-guide)

## セットアップ

```sh
npm install
```

## コマンド

| 用途 | コマンド |
| --- | --- |
| 記事を作成 | `npx zenn new:article` |
| スラッグ・タイトルを指定して記事を作成 | `npx zenn new:article --slug <slug> --title "<タイトル>" --type tech` |
| 本を作成 | `npx zenn new:book` |
| プレビュー（http://localhost:8000） | `npx zenn preview` |

- `--type` は `tech`（技術記事）か `idea`（アイデア記事）を指定します。
- 記事の front matter が `published: false` の間は下書きとして扱われ、公開されません。

## ディレクトリ構成

```
.
├── articles/   # 記事（1 記事 = 1 Markdown ファイル）
├── books/      # 本
├── images/     # 記事で使う画像（/images/... で参照）
├── package.json
└── README.md
```

## Zenn CLI のアップデート

```sh
npm install zenn-cli@latest
```
