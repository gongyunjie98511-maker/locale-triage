import { run } from './core.js'

const $ = id => document.getElementById(id)
const text = {
  title: ['Translation playground','多语言翻译检查'],
  intro: ['Find missing text, changed placeholders and extra keys across JSON dictionaries.', '按文案键汇总多种语言的缺译、变量差异和多余键。'],
  reset: ['Reset sample','恢复示例'], upload: ['Open JSON files','打开 JSON 文件'],
  files: ['Dictionaries','语言字典'], add: ['Add locale','添加语言'], remove: ['Remove','移除'],
  name: ['Locale code','语言代码'], cancel: ['Cancel','取消'], source: ['Source','源语言'],
  report: ['Review queue','待复核清单'], download: ['Export JSON','导出 JSON'], live: ['Live','实时'],
  all: ['All','全部'], missingOrEmpty: ['Missing','缺译'], placeholderMismatch: ['Placeholder','变量不符'], extraKey: ['Extra key','多余键'],
  privacy: ['Processed in your browser. Nothing is uploaded or saved.', '字典仅在本页内存中处理，不上传、不保存。'],
  guide: ['Run the same checks in your terminal','在终端运行相同的检查'],
  guideBody: ['With Node.js 22+, run this in a project containing a messages folder. Use one JSON file per locale.', '使用 Node.js 22 或更高版本，在含 messages 目录的项目中运行。每种语言对应一个 JSON 文件。'],
  copy: ['Copy','复制'], copied: ['Copied','已复制'], select: ['Select and copy the command manually.','请选中命令手动复制。'],
  limit: ['Use nested JSON objects with string values. Simple {name} and {{name}} tokens are checked. Complex ICU messages need manual review.', '使用嵌套对象，末级值必须是字符串。支持 {name} 与 {{name}}，复杂的 ICU 文案需要人工复核。'],
  origin: ['Built for localization work at','源于多语言项目'], product: [' · Image and video creation tools',' · AI 图片与视频创作工具'],
  feedback: ['Give feedback','反馈问题'], make: ['Set as source','设为源语言'],
  active: ['Reference language','当前源语言'], clean: ['All checks passed','检查通过'], clear: ['No missing text, placeholder mismatches or extra keys.', '未发现缺译、变量差异或多余键。'],
  edit: ['Check your input','请检查输入'], invalid: ['Invalid JSON in','JSON 格式错误'], invalidKey: ['Use nested objects with string values. Avoid dotted keys or blank source text.', '请使用嵌套对象和字符串值。键名不能含点，源文不能为空。'],
  noTargets: ['Add a second dictionary to compare translations.','请添加第二种语言的字典进行对比。'],
  code: ['Use a unique locale such as fr or zh-Hant.','请输入未使用的语言代码，例如 fr 或 zh-Hant。'],
  discard: ['Replace your changes with the sample?','用示例替换当前内容？'], replace: ['Replace the current dictionaries with these files?','用所选文件替换当前字典？'],
  confirm: ['Remove this dictionary?','移除当前字典？'], loading: ['Reading files…','正在读取…'],
  badFile: ['Choose unique UTF-8 files like en.json and es.json. Up to 50 files and 10 MiB in total.', '请选择语言名不重复的 UTF-8 文件，例如 en.json 和 es.json。最多 50 个文件、共 10 MiB。'],
  more: ['Show more','显示更多'], wait: ['Waiting for valid input','等待有效输入'], updating: ['Checking…','检查中…'],
  langTitle: ['Translation checker','翻译检查工具'], filter: ['Filter keys','筛选文案键']
}
let zh = new URLSearchParams(location.search).get('lang') === 'zh' ||
  (!location.search && navigator.language.startsWith('zh'))
const t = id => text[id][Number(zh)]
const el = (tag, value, cls) => {
  const node = document.createElement(tag)
  if (value !== undefined) node.textContent = value
  if (cls) node.className = cls
  return node
}
const sample = {
  en: { editor: { welcome: 'Hello, {name}', save: 'Save draft', share: 'Share' }, export: { title: 'Export video', ready: 'Ready to download', size: 'Size' } },
  es: { editor: { welcome: 'Hola, {nombre}', save: 'Guardar borrador' }, export: { title: 'Exportar vídeo', ready: '', size: 'Tamaño' } },
  fr: { editor: { welcome: 'Bonjour, {name}', save: 'Enregistrer', share: 'Partager' }, export: { title: 'Exporter la vidéo', size: 'Taille', preview: 'Aperçu' } }
}
const editor = $('json')
const valid = code => /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(code) && code.length <= 40
let files, current, source, report, timer, changed, busy = false
let filter = 'all', limit = 60

function reset() {
  files = new Map(Object.entries(sample).map(([lang,obj]) => [lang, JSON.stringify(obj,null,2)]))
  source = 'en'
  current = 'es'
  changed = false
  notice()
  showEditor()
  check()
}

function notice(value = '') {
  $('notice').textContent = value
  $('notice').hidden = !value
}
function lines() {
  const count = editor.value.split('\n').length
  $('gutter').textContent = Array.from({length:Math.min(count,30000)},(_,i)=>i+1).join('\n')
  $('gutter').scrollTop = editor.scrollTop
  $('stats').textContent = zh ? count + ' 行 · JSON' : count + (count === 1 ? ' line' : ' lines') + ' · JSON'
}
function tabs() {
  $('tabs').replaceChildren()
  for (const lang of files.keys()) {
    const tab = el('button', lang + '.json')
    tab.setAttribute('aria-pressed', lang === current)
    if (lang === source) tab.append(el('span', t('source')))
    tab.onclick = () => {
      if (busy || current === lang) return
      current = lang
      showEditor()
      $('tabs').querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
    $('tabs').append(tab)
  }
  const selected = $('tabs').querySelector('[aria-pressed=true]')
  $('tabs').scrollLeft = selected.offsetLeft - $('tabs').offsetLeft - 18
  $('source').disabled = current === source || busy
  $('source').textContent = t(current === source ? 'active' : 'make')
  $('remove').disabled = files.size === 1 || busy
  $('add').disabled = files.size >= 50 || busy
  editor.setAttribute('aria-label', current + '.json')
  $('command').textContent = 'npx --yes --package=https://github.com/gongyunjie98511-maker/locale-triage/archive/refs/tags/v0.2.0.tar.gz locale-triage messages --source ' + source + ' --placeholders --extra'
}
function showEditor() {
  editor.value = files.get(current)
  editor.scrollTop = editor.scrollLeft = 0
  tabs()
  lines()
}
function blank(title, body, error = false) {
  const div = el('div',undefined,error ? 'empty error' : 'empty')
  div.append(el('strong',title),el('span',body))
  $('rows').replaceChildren(div)
}
function check() {
  clearTimeout(timer)
  report = null
  $('download').disabled = true
  $('filters').replaceChildren()
  filter = 'all'
  limit = 60
  let lang = source
  try {
    if (files.size < 2) throw Error(t('noTargets'))
    report = run({source, placeholders:true, extra:true}, () => [...files.keys()].sort(), (_, code) => {
      lang = code
      return JSON.parse(files.get(code))
    })
  } catch (err) {
    $('summary').textContent = t('wait')
    const message = files.size < 2 ? t('noTargets') :
      err instanceof SyntaxError ? t('invalid') + ' ' + lang + '.json' : lang + '.json · ' + t('invalidKey')
    blank(t('edit'), message, true)
    return
  }
  const {findings, affectedKeys} = report
  $('summary').textContent = zh ? findings + ' 条提示，涉及 ' + affectedKeys + ' 个键' :
    findings + (findings === 1 ? ' issue' : ' issues') + ' across ' + affectedKeys + (affectedKeys === 1 ? ' key' : ' keys')
  $('download').disabled = false
  drawFilters()
  drawRows()
}
function drawFilters() {
  for (const type of ['all','missingOrEmpty','placeholderMismatch','extraKey']) {
    const button = el('button', t(type))
    const count = type === 'all' ? report.findings : report.counts[type] || 0
    button.append(el('strong',count))
    button.disabled = count === 0
    button.setAttribute('aria-pressed', filter === type)
    button.onclick = () => {
      filter = type
      limit = 60
      for (const item of $('filters').children) item.setAttribute('aria-pressed', item === button)
      drawRows()
    }
    $('filters').append(button)
  }
}
function drawRows() {
  const rows = $('rows')
  const top = limit === 60 ? 0 : rows.scrollTop
  rows.replaceChildren()
  if (!report.findings) return blank(t('clean'), t('clear'))
  const filtered = report.rows.filter(row => filter === 'all' || Object.hasOwn(row.reasons,filter))
  for (const row of filtered.slice(0,limit)) {
    const item = el('article',undefined,'row')
    const line = el('div',undefined,'line')
    const n = filter === 'all' ? row.affected : row.reasons[filter].length
    line.append(el('code',row.key),el('span',n + ' / ' + report.targets.length,'count'))
    item.append(line)
    for (const [type, langs] of Object.entries(row.reasons)) {
      if (filter !== 'all' && type !== filter) continue
      const tags = el('div',undefined,'tags')
      const tag = el('span',t(type),'tag ' + type)
      tag.prepend(el('span',undefined,'dot'))
      tags.append(tag,...langs.map(code => el('span',code,'locale')))
      item.append(tags)
    }
    rows.append(item)
  }
  if (filtered.length > limit) {
    const more = el('button',t('more'))
    more.onclick = () => { limit += 60; drawRows() }
    rows.append(more)
  }
  rows.scrollTop = top
}
function translate() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = 'Locale Triage · ' + t('langTitle')
  for (const node of document.querySelectorAll('[data-i]')) node.textContent = t(node.dataset.i)
  $('lang').textContent = zh ? 'EN' : '中文'
  $('filters').setAttribute('aria-label',t('filter'))
}
$('lang').onclick = () => { zh = !zh; translate(); tabs(); lines(); check(); notice() }
editor.onscroll = () => { $('gutter').scrollTop = editor.scrollTop }
editor.oninput = () => {
  changed = true
  files.set(current,editor.value)
  lines()
  clearTimeout(timer)
  report = null
  $('download').disabled = true
  $('filters').replaceChildren()
  $('rows').replaceChildren()
  $('summary').textContent = t('updating')
  timer = setTimeout(check,150)
}
$('source').onclick = () => { source = current; changed = true; tabs(); check() }
$('remove').onclick = () => {
  if (!confirm(t('confirm'))) return
  files.delete(current)
  if (source === current) source = files.keys().next().value
  current = source
  changed = true
  showEditor()
  check()
}
$('reset').onclick = () => { if (!changed || confirm(t('discard'))) reset() }
$('add').onclick = () => {
  $('hint').textContent = ''
  $('name').value = ''
  $('new').showModal()
  $('name').focus()
}
$('cancel').onclick = () => $('new').close()
$('newform').onsubmit = event => {
  event.preventDefault()
  const code = $('name').value.trim()
  if (!valid(code) || files.has(code)) { $('hint').textContent = t('code'); return }
  files.set(code,'{}')
  current = code
  changed = true
  $('new').close()
  showEditor()
  check()
  editor.focus()
  editor.select()
}
$('upload').onclick = () => $('files').click()
$('files').onchange = async () => {
  const chosen = [...$('files').files]
  $('files').value = ''
  if (!chosen.length || busy || (changed && !confirm(t('replace')))) return
  notice(t('loading'))
  busy = true
  editor.readOnly = true
  const controls = ['upload','remove','add','source','reset','lang']
  for (const id of controls) $(id).disabled = true
  try {
    const incoming = new Map()
    if (chosen.length > 50 || chosen.reduce((n,f) => n + f.size,0) > 10*1024*1024) throw Error()
    for (const file of chosen) {
      const lang = file.name.replace(/\.json$/i,'')
      if (lang === file.name || !valid(lang) || incoming.has(lang)) throw Error()
      incoming.set(lang,new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
    }
    files = incoming
    source = current = files.has('en') ? 'en' : files.keys().next().value
    changed = true
    notice()
    showEditor()
    check()
  } catch { notice(t('badFile')) }
  finally {
    busy = false
    editor.readOnly = false
    for (const id of controls) $(id).disabled = false
    tabs()
  }
}
$('download').onclick = () => {
  if (!report) return
  const a = el('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  a.download = 'locale-triage-report.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),1000)
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('command').textContent)
    $('copy').querySelector('span').textContent = t('copied')
    setTimeout(() => { $('copy').querySelector('span').textContent = t('copy') },1400)
  } catch { notice(t('select')) }
}
translate()
reset()
