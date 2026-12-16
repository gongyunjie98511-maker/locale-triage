import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const file = fileURLToPath(new URL('./check.mjs', import.meta.url))
const page = readFileSync(new URL('./docs/index.html', import.meta.url), 'utf8')
const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML id')
for (const [,id] of page.matchAll(/<use href="#([^"]+)"/g)) assert.ok(ids.includes(id))
const root = mkdtempSync(join(tmpdir(), 'locale-triage-'))
const messages = join(root, 'messages')
const reviews = join(root, 'reviews')
const before = join(root, 'before')
for (const dir of [messages, reviews, before]) mkdirSync(dir)
const put = (dir, name, obj) => writeFileSync(join(dir, name + '.json'), JSON.stringify(obj))
const record = (value, status = 'reviewed') => ({
  sourceHash: createHash('sha256').update(value).digest('hex'), status
})
let runs = 0
function cli(status, ...flags) {
  const res = spawnSync(process.execPath, [file, messages, ...flags], { encoding: 'utf8' })
  assert.equal(res.status, status, [flags.join(' '), res.stderr, res.stdout].join('\n'))
  assert.doesNotMatch(res.stdout + res.stderr, /PRIVATE_TEXT/)
  runs++
  if (status === 2) {
    assert.equal(res.stdout, '')
    assert.ok(res.stderr)
  } else {
    assert.equal(res.stderr, '')
    return flags.includes('--json') ? JSON.parse(res.stdout) : res.stdout
  }
}

try {
  const source = { a: { title: 'PRIVATE_TEXT' }, label: 'Open' }
  const fr = { a: { title: 'Bonjour' }, label: 'Ouvrir' }
  put(messages, 'en', source)
  cli(2)
  put(messages, 'fr', fr)
  assert.equal(cli(0, '--json').findings, 0)
  cli(2, '--expect', 'fr,de')
  put(messages, 'de', { a: { title: ' ' }, label: 'Öffnen' })
  put(messages, 'fr', { label: 'Ouvrir' })
  const grouped = cli(1, '--json', '--expect', 'de,fr')
  assert.equal(grouped.findings, 2)
  assert.equal(grouped.affectedKeys, 1)
  assert.deepEqual(grouped.rows[0].reasons, { missingOrEmpty: ['de', 'fr'] })
  assert.match(cli(1), /missingOrEmpty \[all\]/)
  assert.match(cli(1, '--markdown'), /\| 2\/2 \| missingOrEmpty \[all\]/)
  cli(2, '--json', '--markdown')
  cli(2, '--source', 'en', '--source', 'de')
  cli(2, '--expect', 'fr,')
  const checkReviews = () => cli(1, '--reviews', reviews, '--json')
  assert.deepEqual(checkReviews().counts, { missingOrEmpty: 2, noReview: 2 })
  put(messages, 'fr', fr)
  put(messages, 'de', { a: { title: 'Hallo' }, label: 'Öffnen' })
  put(reviews, 'fr', { 'a.title': record('before'), label: record('Open', 'draft') })
  put(reviews, 'de', { 'a.title': {}, label: record('Open', 'locked') })
  assert.deepEqual(checkReviews().counts, { staleReview: 1, pendingReview: 1, invalidReview: 1 })
  const ok = { 'a.title': record(source.a.title), label: record('Open', 'locked') }
  for (const lang of ['fr','de']) put(reviews, lang, ok)
  assert.equal(cli(0, '--reviews', reviews, '--json').affectedKeys, 0)
  cli(2, '--reviews', reviews, '--base', before)
  put(before, 'en', { a: { title: 'Old' }, label: 'Open' })
  put(before, 'fr', fr)
  put(before, 'de', { a: { title: 'Tag' }, label: 'Öffnen' })
  const diff = cli(1, '--base', before, '--json')
  assert.deepEqual(diff.rows[0].reasons, { unchangedAfterSourceEdit: ['fr'] })
  assert.deepEqual(cli(1, '--base', before, '--json'), diff)
  put(before, 'fr', { a: { title: 'Ancien' }, label: 'Ouvrir' })
  assert.equal(cli(0, '--base', before, '--json').findings, 0)
  put(before, 'nl', {})
  cli(2, '--base', before)
  cli(2, '--source', '../en')
  cli(2, '--unknown')
  cli(2, '--reviews')
  put(messages, 'fr', { 'a.title': 'Hello' })
  cli(2)
  put(messages, 'fr', { a: [1] })
  cli(2)
  writeFileSync(join(messages, 'fr.json'), '{"bad":PRIVATE_TEXT}')
  cli(2)
  writeFileSync(join(messages, 'fr.json'), Buffer.from([123,34,97,34,58,34,255,34,125]))
  cli(2)
  writeFileSync(join(messages, 'fr.json'), '\uFEFF' + JSON.stringify(fr))
  cli(0)
  put(reviews, 'fr', { 'a.title': null, label: { status: 'reviewed', sourceHash: 'xyz' } })
  assert.equal(checkReviews().counts.invalidReview, 2)
  put(messages, 'en', { 'note|<br>\n@user': 'PRIVATE_TEXT', 'other': 'PRIVATE_TEXT' })
  const md = cli(1, '--markdown')
  assert.doesNotMatch(md, /<br>|@user/)
  assert.equal(md.trim().split('\n').length, 6)
  assert.ok(md.includes('&#124;'))
  put(messages, 'fr', fr)
  put(messages, 'en', {})
  cli(2)
  put(messages, 'en', { a: ' ' })
  cli(2)
  for (const lang of ['fr','en','de']) put(messages, lang, JSON.parse('{"__proto__":"ok","constructor":"ok"}'))
  assert.equal(cli(0, '--source', 'de', '--json').sourceKeys, 2)
  put(messages, 'en', { title: '{a} / {{ b }}', hello: '{a} {a}', link: 'Go' })
  put(messages, 'fr', { title: '{{b}} {a}', hello: '{a}', link: 'Go', old: 'old' })
  put(messages, 'de', { title: '{a} {b}', hello: '{a} {a}', link: 'Go {id}', old: 'alt' })
  assert.equal(cli(0, '--json').findings, 0)
  assert.deepEqual(cli(1, '--extra', '--json').counts, { extraKey: 2 })
  const vars = cli(1, '--placeholders', '--json')
  assert.deepEqual(vars.counts, { placeholderMismatch: 3 })
  assert.deepEqual(vars.rows.find(r => r.key === 'title').reasons.placeholderMismatch, ['de'])
  assert.doesNotMatch(JSON.stringify(vars), /\{a\}/)
  const all = cli(1, '--placeholders', '--extra', '--json')
  assert.deepEqual(all.rows[0], { key: 'old', affected: 2, reasons: { extraKey: ['de','fr'] } })
  assert.equal(all.findings, 5)
  assert.equal(all.affectedKeys, 4)
  assert.match(cli(1, '--placeholders', '--markdown'), /placeholderMismatch/)
  put(messages, 'de', { title: '', hello: '{a} {a}', link: 'Go' })
  assert.deepEqual(cli(1, '--placeholders', '--json').counts, { missingOrEmpty: 1, placeholderMismatch: 1 })
  cli(2, '--extra', '--extra')
  const usage = spawnSync(process.execPath, [file, '--help'], { encoding: 'utf8' })
  assert.equal(usage.status, 0)
  assert.match(usage.stdout, /--markdown/)
  assert.equal(spawnSync(process.execPath, [file]).status, 2)
  console.log('Passed ' + runs + ' CLI checks')
} finally {
  rmSync(root, { recursive: true, force: true })
}
