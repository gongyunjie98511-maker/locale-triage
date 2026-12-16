# Locale Triage

[Open the playground](https://gongyunjie98511-maker.github.io/locale-triage/?lang=en) · [简体中文](README.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

If a new label is missing in 30 languages, review it once. Locale Triage groups findings by source key and keeps every affected locale and reason in the report.

Try the browser demo with the included sample, or open several locale files together. The demo checks coverage, extra keys and simple placeholders on your device. Files stay in memory. The CLI also supports historical comparisons and review hashes. Both use the same checker.

## Add it to a project

With **Node.js 22+** installed, use the tagged GitHub release from npm. The CLI has no runtime dependencies and runs offline after installation.

```sh
npm install --save-dev https://github.com/gongyunjie98511-maker/locale-triage/archive/refs/tags/v0.2.0.tar.gz
npx locale-triage messages --source en --placeholders --extra
```

Use a folder containing one JSON file per locale. Start with just the directory to check missing and blank translations.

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
| `node check.mjs messages --placeholders --extra` | Flag variable mismatches and target-only keys in addition to missing translations. |
| `node check.mjs messages --base previous/messages` | Also flag unchanged translations after a source edit. The previous directory must include the old source. A target present only in the old directory is treated as a missing file. |
| `node check.mjs messages --reviews reviews --json` | Check translation coverage and the review records described below. Return the full list grouped by key as JSON. |

The default source is `en`. Use one of `--base` and `--reviews` at a time. Pass `--expect` when a target file could be missing entirely. In baseline mode the tool compares only keys present in both source snapshots and targets present in both directories. It checks coverage for all current targets, including new languages.

The optional `--placeholders` check compares simple `{name}` and `{{ name }}` tokens with ASCII letters, digits, underscores, dots or dashes. It allows reordering, checks repeated names and distinguishes the two brace styles. Escapes, plural branches and full ICU syntax need manual review. `--extra` reports keys present only in a translation. Neither option changes files. Use unique JSON keys. The JSON parser keeps the last occurrence of a repeated property.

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

Each language and key gets at most one finding. Optional placeholder mismatches take priority over review and baseline findings for nonblank translations. When using reviews alone the order is as follows.

1. `missingOrEmpty` indicates missing or whitespace-only text.
2. `noReview` indicates a missing record, including a missing language review file.
3. `invalidReview` indicates a malformed record or a hash that is not 64 lowercase hexadecimal digits.
4. `staleReview` indicates a different SHA-256 hash of the exact UTF-8 source string, using lowercase hex.
5. `pendingReview` indicates a status other than `reviewed` or `locked`.

A matching source hash cannot establish who reviewed a translation, or whether someone later edited the translation. Keep a human review process. The checker never changes records.

## Use in CI

Install the development dependency above. After checkout and `npm ci`, add this step to a GitHub Actions job. Adjust the paths and expected languages first. When running from source, keep `check.mjs`, `package.json` and `docs/core.js` together in their original layout.

```yaml
- name: Check translations
  shell: bash
  run: npx --no-install locale-triage messages --expect es,fr --placeholders --markdown >> "$GITHUB_STEP_SUMMARY"
```

Exit code 0 means no findings, 1 means review is needed, and 2 means the inputs or options need fixing. Choose plain text, `--json` or `--markdown`. Reports include locale names and key paths but omit message values. Keep reports private if key names contain sensitive information.

For programmatic use, the JSON report contains `sourceKeys`, `targets`, `findings`, `affectedKeys`, totals by reason in `counts`, and one entry per affected key in `rows`. Rows are sorted by descending affected locale count, then key. Each row includes `key`, `affected` and a `reasons` object mapping each reason to its locale list.

## Why we built this

Locale Triage grew out of localization work on [PixelMind AI](https://www.mypixelmind.com/), our studio for generating and editing images and videos. When a new interface label appeared in dozens of languages, we wanted one review task per key. That workflow also inspired the editor and export examples in the playground. The tool works independently of PixelMind.
