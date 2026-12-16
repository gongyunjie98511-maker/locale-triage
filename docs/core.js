const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export function dictionary(data, lang) {
  if (!isObject(data)) throw Error('Expected a JSON object in ' + lang + '.json')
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
  walk(data, '')
  return out
}

// Compare simple named fields. Reordering is fine, dropping a repeat is not.
function signature(text) {
  const fields = []
  for (const match of text.matchAll(/(?<!\{)(?:\{\{\s*([\w.-]+)\s*\}\}|\{([\w.-]+)\})(?!\})/gu)) {
    fields.push(match[1] ? '{{' + match[1] + '}}' : match[0])
  }
  return fields.sort().join('|')
}

export function run(opts, localeNames, read, sha) {
  const { dir, source, base, reviews } = opts
  const load = (folder, lang) => dictionary(read(folder, lang), lang)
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
  const messages = load(dir, source)
  if (!messages.size) throw Error('Empty source dictionary')
  const hashes = new Map()
  const placeholders = new Map()
  for (const [key, value] of messages) {
    if (!value.trim()) throw Error('Empty source at ' + JSON.stringify(key))
    if (reviews) hashes.set(key, sha(value))
    if (opts.placeholders) placeholders.set(key, signature(value))
  }
  const oldSource = base ? load(base, source) : null
  const reviewed = reviews ? new Set(localeNames(reviews)) : null
  const groups = new Map()
  const counts = {}
  function add(key, lang, reason) {
    if (!groups.has(key)) groups.set(key, { key, affected: 0, reasons: {} })
    const row = groups.get(key)
    row.affected++
    const languages = row.reasons[reason] ??= []
    languages.push(lang)
    counts[reason] = (counts[reason] ?? 0) + 1
  }
  for (const lang of targets) {
    const target = load(dir, lang)
    const old = previous.includes(lang) ? load(base, lang) : null
    const records = reviewed?.has(lang) ? read(reviews, lang) : {}
    for (const [key, value] of messages) {
      const translation = target.get(key)
      let reason
      if (!translation?.trim()) reason = 'missingOrEmpty'
      else if (opts.placeholders && signature(translation) !== placeholders.get(key)) {
        reason = 'placeholderMismatch'
      }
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
      if (reason) add(key, lang, reason)
    }
    if (opts.extra) {
      for (const key of target.keys()) if (!messages.has(key)) add(key, lang, 'extraKey')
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

export function formatReport(report, markdown) {
  const { sourceKeys, findings, affectedKeys, rows, targets } = report
  const total = targets.length
  const count = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's')
  const lines = [count(sourceKeys, 'source key') + ', ' + count(total, 'target') + ', ' +
    count(findings, 'finding') + ' across ' + count(affectedKeys, 'key')]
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
