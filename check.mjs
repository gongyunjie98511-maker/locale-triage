#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const usage = 'node check.mjs MESSAGES [--source en] [--base OLD_MESSAGES | --reviews REVIEWS] [--expect fr,es] [--json | --markdown]'
const help = [
  'Locale Triage  |  Find translation issues by source key',
  usage, '',
  'MESSAGES     Directory of <locale>.json files with nested string values',
  '--source     Reference locale (default en)',
  '--expect     Comma-separated list of required dictionaries',
  '--base       Compare against a previous directory of dictionaries',
  '--reviews    Check per-locale review records against source hashes',
  '--json       Write a structured report',
  '--markdown   Write a Markdown summary table',
  '', 'Exit codes: 0 clean, 1 findings, 2 bad input'
].join('\n')
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const sha = text => createHash('sha256').update(text, 'utf8').digest('hex')

function options(args) {
  const opts = { source: 'en' }
  const seen = new Set()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-') && !opts.dir) { opts.dir = arg; continue }
    if (seen.has(arg)) throw Error('Repeated option. ' + usage)
    seen.add(arg)
    if (arg === '--json' || arg === '--markdown') { opts[arg.slice(2)] = true; continue }
    if (!['--base', '--source', '--reviews', '--expect'].includes(arg) ||
        !args[i+1] || args[i+1].startsWith('-')) throw Error(usage)
    opts[arg.slice(2)] = args[++i]
  }
  if (!opts.dir || (opts.reviews && opts.base) || (opts.json && opts.markdown)) throw Error(usage)
  return opts
}

function localeNames(dir) {
  return readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort()
}

function read(dir, lang) {
  const file = lang + '.json'
  const bytes = readFileSync(join(dir, file))
  let data
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
  catch { throw Error('Invalid UTF-8 or JSON in ' + file) }
  if (!isObject(data)) throw Error('Expected a JSON object in ' + file)
  return data
}

function dictionary(dir, lang) {
  const out = new Map()
  function walk(obj, prefix) {
    for (const [name, value] of Object.entries(obj)) {
      if (!name || name.includes('.')) throw Error('Empty or dotted key in ' + lang + '.json')
      const key = prefix + name
      if (typeof value === 'string') out.set(key, value)
      else if (isObject(value)) walk(value, key + '.')
      else throw Error('Expected a string or nested object at ' + lang + ' ' + JSON.stringify(key))
    }
  }
  walk(read(dir, lang), '')
  return out
}

function run(opts) {
  const { dir, source, base, reviews } = opts
  const names = localeNames(dir)
  const previous = base ? localeNames(base) : []
  const required = opts.expect ? opts.expect.split(',') : []
  for (const lang of [source, ...names, ...previous, ...required]) {
    if (!/^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/.test(lang)) throw Error('Invalid locale name')
  }
  for (const lang of [source, ...previous, ...required]) {
    if (!names.includes(lang)) throw Error('Missing current dictionary for ' + lang)
  }
  if (base && !previous.includes(source)) throw Error('Missing previous source dictionary')
  const targets = names.filter(lang => lang !== source)
  if (!targets.length) throw Error('No target dictionaries')
  const messages = dictionary(dir, source)
  if (!messages.size) throw Error('Empty source dictionary')
  const hashes = new Map()
  for (const [key, value] of messages) {
    if (!value.trim()) throw Error('Empty source at ' + JSON.stringify(key))
    if (reviews) hashes.set(key, sha(value))
  }
  const oldSource = base ? dictionary(base, source) : null
  const reviewed = reviews ? new Set(localeNames(reviews)) : null
  const groups = new Map()
  const counts = {}
  for (const lang of targets) {
    const target = dictionary(dir, lang)
    const old = previous.includes(lang) ? dictionary(base, lang) : null
    const records = reviewed?.has(lang) ? read(reviews, lang) : {}
    for (const [key, value] of messages) {
      const translation = target.get(key)
      let reason
      if (!translation?.trim()) reason = 'missingOrEmpty'
      else if (reviews) {
        const record = records[key]
        if (!Object.hasOwn(records, key)) reason = 'noReview'
        else if (!isObject(record) || typeof record.sourceHash !== 'string' ||
                 !/^[a-f0-9]{64}$/.test(record.sourceHash)) reason = 'invalidReview'
        else if (record.sourceHash !== hashes.get(key)) reason = 'staleReview'
        else if (!['reviewed', 'locked'].includes(record.status)) reason = 'pendingReview'
      } else if (old && oldSource.has(key) && oldSource.get(key) !== value && old.get(key) === translation) {
        reason = 'unchangedAfterSourceEdit'
      }
      if (!reason) continue
      if (!groups.has(key)) groups.set(key, { key, affected: 0, reasons: {} })
      const row = groups.get(key)
      row.affected++
      const languages = row.reasons[reason] ??= []
      languages.push(lang)
      counts[reason] = (counts[reason] ?? 0) + 1
    }
  }
  const rows = [...groups.values()].sort((a, b) => b.affected - a.affected ||
    (a.key === b.key ? 0 : a.key < b.key ? -1 : 1))
  return {
    mode: reviews ? 'reviews' : base ? 'base' : 'coverage',
    source, targets, sourceKeys: messages.size, affectedKeys: rows.length,
    findings: rows.reduce((n, row) => n + row.affected, 0), counts, rows
  }
}

function formatReport(report, markdown) {
  const { sourceKeys, findings, affectedKeys, rows, targets } = report
  const total = targets.length
  const lines = [sourceKeys + ' source keys, ' + total + ' targets, ' +
    findings + ' findings across ' + affectedKeys + ' keys']
  if (markdown && rows.length) {
    lines.push('', '| Key | Affected | Review details |', '| --- | ---: | --- |')
  }
  for (const row of rows) {
    const details = Object.entries(row.reasons).map(([why, langs]) =>
      why + ' [' + (langs.length === total ? 'all' : langs.join(', ')) + ']')
    const key = JSON.stringify(row.key)
    if (markdown) {
      // Keep dictionary keys inside one code cell, including Markdown and HTML metacharacters.
      const safe = key.replace(/[^a-zA-Z0-9_. -]/gu, c => '&#' + c.codePointAt(0) + ';')
      lines.push('| <code>' + safe + '</code> | ' + row.affected + '/' + total + ' | ' +
        details.join('<br>') + ' |')
    } else lines.push(key + '  ' + details.join('  '))
  }
  return lines.join('\n')
}

try {
  if (process.argv.length === 3 && process.argv[2] === '--help') console.log(help)
  else {
    const opts = options(process.argv.slice(2))
    const report = run(opts)
    console.log(opts.json ? JSON.stringify(report, null, 2) : formatReport(report, opts.markdown))
    process.exitCode = report.findings ? 1 : 0
  }
} catch (err) {
  console.error(err.code ? 'Cannot read input (' + err.code + ')' : err.message)
  process.exitCode = 2
}
