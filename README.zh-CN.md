# Locale Triage

[打开在线演示](https://gongyunjie98511-maker.github.io/locale-triage/?lang=zh) · [English](README.md) · [参与贡献](CONTRIBUTING.md) · [MIT 许可证](LICENSE)

一条新文案漏译了 30 种语言，审核清单里只显示一行。每一行都能看到涉及的语言和原因。

在浏览器里可以编辑示例或同时打开多份 JSON，检查缺译、变量差异和多余键，数据只在浏览器内存中处理。命令行还支持历史对比和审核记录。两者共用同一套规则。

## 安装到项目

使用 **Node.js 22 或更高版本**，通过 npm 安装 GitHub 上的指定版本。工具没有运行时依赖，安装后可以离线使用。

```sh
npm install --save-dev https://github.com/gongyunjie98511-maker/locale-triage/archive/refs/tags/v0.2.0.tar.gz
npx locale-triage messages --source en --placeholders --extra
```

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

`--base` 和 `--reviews` 只能选其一。旧目录必须有源语言文件。如果旧版有某种语言而新版没有，工具会报输入错误。新增语言照常检查缺译。

可选的 `--placeholders` 检查简单的 `{name}` 和 `{{ name }}` 变量。变量名支持英文字母、数字、下划线、点和连字符，允许调换顺序，核对重复次数和括号形式。转义、复数和复杂 ICU 语法需要人工复核。`--extra` 检查只出现在译文中的键。同一键优先报告缺译，其次是变量不符，再次是历史变化或审核状态。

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

安装上述开发依赖后，在 GitHub Actions 获取源码并执行 `npm ci` 后加入以下步骤。按实际目录和语言调整命令。直接运行源码时请保持 `check.mjs`、`package.json` 和 `docs/core.js` 的相对位置。

```yaml
- name: Check translations
  shell: bash
  run: npx --no-install locale-triage messages --expect es,fr --placeholders --markdown >> "$GITHUB_STEP_SUMMARY"
```

退出码 0 表示未发现问题，1 表示有待复核项，2 表示参数或输入有误。默认输出纯文本，`--markdown` 与 `--json` 二选一。报告不含译文内容，但会保留键名和语言，分享前请检查键名是否含有内部信息。

## 为什么开发这个工具

我们在为自己的 AI 图片和视频创作网站 [PixelMind AI](https://www.mypixelmind.com/) 维护多语言界面时，发现一条新增文案会在几十种语言中重复报错。Locale Triage 将这些提示归到同一个键下，方便按文案安排复核。在线演示中的编辑器和视频导出示例就取材于这个场景。工具本身可独立使用。
