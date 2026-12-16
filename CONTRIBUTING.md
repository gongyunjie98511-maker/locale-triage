# Contributing

Use Node.js 22 or newer. Run `node test.mjs` from the repository root. No dependency installation is required.

## Report a problem

Open an issue in English or Chinese. Include the operating system, Node.js version, command, expected result and actual exit code. A small source dictionary and one target dictionary usually suffice. Replace private strings, key names and paths with synthetic values. Do not post credentials, customer data or full internal reports.

## Submit a change

Reproduce the problem with a small fixture in `test.mjs`. Test the CLI exit code and the relevant report fields. Keep the default command offline and read-only. If you change the report format, options or exit codes, update both README files and explain compatibility in the pull request.

## 中文说明

欢迎使用中文提交问题或改进。请附上系统、Node.js 版本、复现命令、预期结果和实际退出码。请使用虚构的最小字典，避免贴出真实业务文案、内部键名或私人路径。

修改后执行 `node test.mjs`，给修复增加回归用例。若变更参数、输出格式或退出码，请同步更新中英文说明，并解释对旧用法的影响。
