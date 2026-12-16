#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { run, formatReport } from './docs/core.js'

const usage = 'locale-triage MESSAGES [--source en] [--base OLD_MESSAGES | --reviews REVIEWS] [--expect fr,es] [--placeholders] [--extra] [--json | --markdown]'
const help = [
  'Locale Triage  |  Find translation issues by source key',
  usage, '',
  'MESSAGES     Directory of <locale>.json files with nested string values',
  '--source     Reference locale (default en)',
  '--expect     Comma-separated list of required dictionaries',
  '--base       Compare against a previous directory of dictionaries',
  '--reviews    Check per-locale review records against source hashes',
  '--placeholders  Compare simple {name} and {{name}} variables, including repeats',
  '--extra      Flag target keys missing from the source',
  '--json       Write a structured report',
  '--markdown   Write a Markdown summary table',
  '', 'Exit codes: 0 clean, 1 findings, 2 bad input'
].join('\n')
const sha = text => createHash('sha256').update(text, 'utf8').digest('hex')

function options(args) {
  const opts = { source: 'en' }
  const seen = new Set()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-') && !opts.dir) { opts.dir = arg; continue }
    if (seen.has(arg)) throw Error('Repeated option. ' + usage)
    seen.add(arg)
    if (['--json', '--markdown', '--placeholders', '--extra'].includes(arg)) {
      opts[arg.slice(2)] = true
      continue
    }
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
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Expected a JSON object in ' + file)
  return data
}

try {
  if (process.argv.length === 3 && process.argv[2] === '--help') console.log(help)
  else {
    const opts = options(process.argv.slice(2))
    const report = run(opts, localeNames, read, sha)
    console.log(opts.json ? JSON.stringify(report, null, 2) : formatReport(report, opts.markdown))
    process.exitCode = report.findings ? 1 : 0
  }
} catch (err) {
  console.error(err.code ? 'Cannot read input (' + err.code + ')' : err.message)
  process.exitCode = 2
}
