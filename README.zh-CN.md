# Locale Triage

[English](README.md) · [参与贡献](CONTRIBUTING.md) · [MIT 许可证](LICENSE)

一条新文案漏译了 30 种语言，审核清单里只显示一行。每一行都能看到涉及的语言和原因。

只需 **Node.js 22 或更高版本**。检查器只在本地读取 JSON 文件，不联网、不改写字典，无需安装依赖。

## 一分钟试用

下载源码并解压，在包含 `check.mjs` 的目录里运行以下命令。

```sh
node check.mjs examples/messages --base examples/before --markdown
```

| 文案键 | 受影响语言 | 原因 |
| --- | ---: | --- |
| `menu.undo` | 2/2 | 西班牙语为空，法语缺少此键 |
| `tip` | 1/2 | 英文原文变更后，西班牙语译文仍与旧版相同 |

示例故意留下了 3 条提示，归并为 2 行，预期退出码为 1。原文修改后译文可能仍合适，交给译者复核即可。执行 `node test.mjs` 运行自动化测试，执行 `node check.mjs --help` 查看参数。

## 用于自己的项目

字典目录下每种语言放一个 UTF-8 文件，如 `en.json`、`fr.json` 和 `zh-Hant.json`。每份字典都是由对象和字符串组成的 JSON。不要使用数组、空键名、带点的键名或重复的属性。解析器只会保留同名属性的最后一个值。

```json
{
  "menu": {
    "save": "保存",
    "undo": "撤销"
  }
}
```

| 命令 | 适用场景 |
| --- | --- |
| `node check.mjs messages --source zh --expect en,fr` | 以中文为源文，要求英语和法语文件存在，并检查目录中所有目标语言的缺译和空值 |
| `node check.mjs messages --base previous/messages` | 默认以英文为源文，对比上一个版本。原文改变而译文未变时提示复核 |
| `node check.mjs messages --reviews reviews --json` | 对照每种语言的审核记录，输出可供程序处理的报告 |

`--base` 和 `--reviews` 只能选其一。旧目录必须有源语言文件。如果旧版有某种语言而新版没有，工具会报输入错误。新增语言照常检查缺译。工具只跟踪源文中存在的键，不评判语法、翻译质量或占位符，也不检查多余的译文键。

## 审核记录

如团队已有审核流程，可为每种目标语言准备一个同名记录文件，例如 `reviews/fr.json`。审核文件使用完整键名。以下记录对应源文 `hello`，哈希取自原始 UTF-8 字符串，包含所有空格和换行。

```json
{
  "intro.title": {
    "status": "reviewed",
    "sourceHash": "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
  }
}
```

每个文案键在每种目标语言中只显示一种原因，按以下优先级判断。

1. `missingOrEmpty` 表示缺译或仅含空白。
2. `noReview` 表示没有相应的审核记录或审核文件。
3. `invalidReview` 表示记录格式错误，或 SHA-256 哈希未使用 64 位小写十六进制字符。
4. `staleReview` 表示审核时使用的源文与当前源文不同。
5. `pendingReview` 表示审核状态未达到 `reviewed` 或 `locked`。

源文哈希一致无法证明译文在审核后没有更改，也无法证明审核人身份。

## 接入自动检查

将 `check.mjs` 放进项目的 `scripts` 目录，在 GitHub Actions 获取源码并准备好 Node.js 后加入下列步骤。按实际目录和语言调整命令。

```yaml
- name: Check translations
  shell: bash
  run: node scripts/check.mjs messages --expect es,fr --markdown >> "$GITHUB_STEP_SUMMARY"
```

退出码 0 表示未发现问题，1 表示有待复核项，2 表示参数或输入有误。默认输出纯文本，`--markdown` 与 `--json` 二选一。报告不含译文内容，但会保留键名和语言，分享前请检查键名是否含有内部信息。
