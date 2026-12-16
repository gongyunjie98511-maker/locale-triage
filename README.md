# Locale Triage

[简体中文](README.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

If a new label is missing in 30 languages, review it once. Locale Triage groups findings by source key and keeps every affected locale and reason in the report.

Run a single file with **Node.js 22+**. No package installation, network calls or changes to your dictionaries.

## Try the example

Clone this repository or download its source archive. From the folder containing `check.mjs`, run

```sh
node check.mjs examples/messages --base examples/before
```

```text
3 source keys, 2 targets, 3 findings across 2 keys
"menu.undo"  missingOrEmpty [all]
"tip"  unchangedAfterSourceEdit [es]
```

The sample deliberately exits with code 1. Both translations lack the Undo label. The English tip changed while the Spanish translation stayed the same. A translator can decide whether it still fits.

Add `--markdown` to produce a review table.

| Key | Affected | Review details |
| --- | ---: | --- |
| `"menu.undo"` | 2/2 | missingOrEmpty [all] |
| `"tip"` | 1/2 | unchangedAfterSourceEdit [es] |

Run `node test.mjs` for the automated checks. The tests use disposable local fixtures. Run `node check.mjs --help` for the option list.

## Check your project

Keep one UTF-8 JSON dictionary per locale in a directory, for example `en.json`, `fr.json` and `zh-Hant.json`. Each dictionary is a nested object with string leaves. Avoid literal dots and empty names in dictionary keys. A path like `menu.undo` represents a nested key. Locale names accept letters, digits, hyphens and underscores.

| Command | What it checks |
| --- | --- |
| `node check.mjs messages --source en --expect fr,es` | Missing and blank translations, plus required dictionary files. Every target in the directory is checked. |
| `node check.mjs messages --base previous/messages` | Also flag unchanged translations after a source edit. The previous directory must include the old source. A target present only in the old directory is treated as a missing file. |
| `node check.mjs messages --reviews reviews --json` | Check translation coverage and the review records described below. Return the full list grouped by key as JSON. |

The default source is `en`. Use one of `--base` and `--reviews` at a time. Pass `--expect` when a target file could be missing entirely. In baseline mode the tool compares only keys present in both source snapshots and targets present in both directories. It checks coverage for all current targets, including new languages.

The source dictionary defines the scope. Extra target keys, grammar, placeholder integrity and translation accuracy are outside this check. Use unique JSON object keys. The JSON parser keeps the last occurrence of a repeated property.

## Review format

This mode is optional. Store a flat object in a matching file for each target, such as `reviews/fr.json`. The following record corresponds to the exact source string `hello`.

```json
{
  "intro.title": {
    "status": "reviewed",
    "sourceHash": "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
  }
}
```

Each language and key gets at most one finding, in the following order.

1. `missingOrEmpty` indicates missing or whitespace-only text.
2. `noReview` indicates a missing record, including a missing language review file.
3. `invalidReview` indicates a malformed record or a hash that is not 64 lowercase hexadecimal digits.
4. `staleReview` indicates a different SHA-256 hash of the exact UTF-8 source string, using lowercase hex.
5. `pendingReview` indicates a status other than `reviewed` or `locked`.

A matching source hash cannot establish who reviewed a translation, or whether someone later edited the translation. Keep a human review process. The checker never changes records.

## Use in CI

Copy `check.mjs` into your project's `scripts` directory. With Node.js on the runner, add the following step to a GitHub Actions job after checkout. Adjust the paths and expected languages first.

```yaml
- name: Check translations
  shell: bash
  run: node scripts/check.mjs messages --expect es,fr --markdown >> "$GITHUB_STEP_SUMMARY"
```

Exit code 0 means no findings, 1 means review is needed, and 2 means the inputs or options need fixing. Choose plain text, `--json` or `--markdown`. Reports include locale names and key paths but omit message values. Keep reports private if key names contain sensitive information.

For programmatic use, the JSON report contains `sourceKeys`, `targets`, `findings`, `affectedKeys`, totals by reason in `counts`, and one entry per affected key in `rows`. Rows are sorted by descending affected locale count, then key. Each row includes `key`, `affected` and a `reasons` object mapping each reason to its locale list.
