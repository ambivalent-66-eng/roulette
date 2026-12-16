import { initialAngle, colorAt, aoSlots, chooseWinner, stopAngle, paintWheel, animate, enableAudio, tone, celebrate } from './wheel.js?v=5'
import { defaultTitle, presets, namesOf, validSettings, encodeSettings, decodeSettings } from './settings.js?v=4'

const $ = id => document.getElementById(id)
const wheel = $('wheel')
const canvas = wheel.querySelector('canvas')
const items = $('items')
const panel = $('panel')
const storageKey = 'roulette-v1'
const state = {
  title: defaultTitle, text: presets['デフォルトホイール'].join('\n'),
  hidden: [], sound: true, log: []
}
let active = []
let angle = initialAngle
let spinning = false
let nextPick = null // Index in the full list. Never serialized.
let lastWinner = null

function warn(message) {
  $('warning').hidden = false
  $('warning').textContent = message
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (validSettings(saved) && Array.isArray(saved.log)) Object.assign(state, saved)
  } catch {
    warn('端末の保存データを読み込めませんでした。')
  }
  items.value = state.text
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    warn('端末に保存できません。必要な項目は「共有」でURLをコピーしてください。')
  }
}

function importLink() {
  if (!location.hash.startsWith('#r=')) return
  if (spinning) return
  if (panel.open) panel.close()
  try {
    const shared = decodeSettings(location.hash)
    Object.assign(state, shared)
    nextPick = null
    items.value = state.text
    update()
  } catch {
    warn('共有URLを読み込めません。URLが途中で切れていないか確認してください。')
  }
  history.replaceState(null, '', location.pathname + location.search)
}
window.addEventListener('hashchange', importLink)

function dismiss() {
  $('result').hidden = true
  $('exclude').hidden = true
  lastWinner = null
}

// Mirror only excluded lines so the native textarea stays directly editable.
function markExclusions() {
  const marks = document.createDocumentFragment()
  if (state.hidden.length) {
    for (const line of items.value.split('\n')) {
      if (state.hidden.includes(line.trim())) add(marks, 'span', line)
      else add(marks, 'br')
    }
  }
  $('strikes').replaceChildren(marks)
  syncScroll()
}
function syncScroll() {
  $('strikes').style.transform = 'translate(' + -items.scrollLeft + 'px,' + -items.scrollTop + 'px)'
}
items.addEventListener('scroll', syncScroll)

function updateControls() {
  const total = namesOf(items.value).length
  const invalid = total > 100
  document.querySelectorAll('nav button, main button, #items').forEach(el => {
    el.disabled = spinning
  })
  $('reset').disabled = spinning || !state.hidden.length || invalid
  $('shareBtn').disabled = $('hideBtn').disabled = spinning || invalid || !total
  $('editBtn').disabled = spinning || invalid
  $('start').disabled = wheel.disabled = spinning || invalid || active.length < 2
  $('start').textContent = spinning ? '回転中…' : '開始'
  $('sound').setAttribute('aria-pressed', String(state.sound))
  $('sound').title = state.sound ? '効果音オン' : '効果音オフ'
  $('count').textContent = (state.hidden.length ? '表示中 ' + active.length + ' ／ ' : '') + total + ' / 100 項目'
  for (const button of $('presets').children) {
    button.classList.toggle('active', presets[button.textContent].join('\n') === items.value)
  }
}

function update() {
  dismiss()
  const names = namesOf(items.value)
  if (names.length <= 100) {
    state.text = items.value
    state.hidden = state.hidden.filter(name => names.includes(name))
    save()
  }
  active = names.map((name, index) => ({ name, index })).filter(row => !state.hidden.includes(row.name))
  const fixed = aoSlots(active).length > 0
  if (fixed || !active.some(row => row.index === nextPick)) nextPick = null
  $('notice').textContent = names.length > 100 ? '100項目までです。超過分を削除すると保存されます。'
    : active.length < 2 ? '抽選には表示中の項目が2つ以上必要です。'
    : fixed ? '「あお」がある間は毎回「あお」に止まります。' : ''
  $('oddsHelp').hidden = fixed
  angle = initialAngle
  canvas.style.transform = 'rotate(' + angle + 'deg)'
  paintWheel(canvas, names.length <= 100 ? active.map(row => row.name) : [])
  markExclusions()
  $('heading').textContent = document.title = state.title
  updateControls()
}

function editText() {
  // Track the selected occurrence across edits to other lines.
  if (nextPick !== null) {
    const before = namesOf(state.text)
    const after = namesOf(items.value)
    const shifted = nextPick + after.length - before.length
    const unchanged = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
    const occurrences = names => names.filter(name => name === before[nextPick]).length
    if (occurrences(after) < occurrences(before) || after.length > 100) {
      // If a duplicate was removed, we cannot identify the original occurrence reliably.
      nextPick = null
    } else if (!unchanged(before.slice(0, nextPick + 1), after.slice(0, nextPick + 1))) {
      nextPick = shifted >= 0 && unchanged(before.slice(nextPick), after.slice(shifted)) ? shifted : null
    }
  }
  $('hint').hidden = true
  update()
}
items.oninput = editText

function showResult(index, staged) {
  lastWinner = active[index].name
  state.log.unshift({ name: lastWinner, staged, time: Date.now() })
  state.log.length = Math.min(100, state.log.length)
  save()
  $('winner').textContent = lastWinner
  const color = colorAt(index, active.length)
  $('result').style.backgroundColor = color
  $('result').classList.toggle('blue', color === colorAt(0, active.length))
  $('exclude').textContent = (lastWinner.length > 12 ? '当選項目' : lastWinner) + 'を隠す'
  $('exclude').hidden = $('result').hidden = false
  $('result').scrollIntoView({ block: 'nearest' })
  celebrate($('confetti'))
  if (state.sound) [523, 659, 784, 1047].forEach((note, i) => tone(note, .45, .105 * i))
}

function spin() {
  if (spinning || panel.open || $('start').disabled) return
  const { index, staged } = chooseWinner(active, nextPick)
  nextPick = null
  spinning = true
  dismiss()
  $('hint').hidden = true
  updateControls()
  if (state.sound) enableAudio()
  wheel.scrollIntoView({ block: 'nearest' })
  const target = stopAngle(index, active.length)
  animate(canvas, angle, target, active.length, () => {
    if (state.sound) tone(1200, .045)
  }, () => {
    angle = target
    spinning = false
    updateControls()
    showResult(index, staged)
    importLink()
  })
}

$('start').onclick = spin
$('result').onclick = dismiss
$('reset').onclick = () => {
  state.hidden = []
  update()
}
$('exclude').onclick = () => {
  if (lastWinner) state.hidden.push(lastWinner)
  update()
}
$('sound').onclick = () => {
  state.sound = !state.sound
  if (state.sound) {
    enableAudio()
    tone(880, .15)
  }
  save()
  updateControls()
}

// Shared native dialog. Only text nodes and form values receive user input.
function add(parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  parent.append(node)
  return node
}
const content = $('content')
const buttons = $('buttons')
function openPanel(title) {
  $('panelTitle').textContent = title
  content.replaceChildren()
  buttons.replaceChildren()
  panel.querySelector('form').onsubmit = e => e.preventDefault()
  panel.showModal()
  content.scrollTop = 0
}
function action(text, callback, style = '', parent = buttons) {
  const button = add(parent, 'button', text, style)
  button.type = 'button'
  button.onclick = callback
  return button
}
function confirmAction(text, apply) {
  const submit = () => {
    if (apply() !== false) panel.close()
  }
  const button = action(text, submit, 'primary')
  panel.querySelector('form').onsubmit = e => {
    e.preventDefault()
    submit()
  }
  return button
}
$('close').onclick = () => panel.close()

$('heading').onclick = $('titleBtn').onclick = () => {
  openPanel('タイトルを変更')
  const title = add(content, 'input')
  title.setAttribute('aria-label', 'タイトル')
  title.maxLength = 100
  title.placeholder = defaultTitle
  title.value = state.title
  title.select()
  confirmAction('保存', () => {
    state.title = title.value.trim() || defaultTitle
    $('heading').textContent = document.title = state.title
    save()
  })
}

$('editBtn').onclick = () => {
  openPanel('項目を編集')
  const list = add(content, 'div')
  const append = action('＋ 追加', () => makeInput('').focus())
  function makeInput(name) {
    const row = add(list, 'div', '', 'row')
    const input = add(row, 'input')
    input.value = name
    input.placeholder = '項目名'
    input.setAttribute('aria-label', '項目名')
    action('削除', () => {
      row.remove()
      append.disabled = false
    }, 'danger', row)
    append.disabled = list.children.length >= 100
    return input
  }
  namesOf(items.value).forEach(makeInput)
  if (!list.children.length) makeInput('').focus()
  confirmAction('保存', () => {
    items.value = Array.from(list.querySelectorAll('input'), input => input.value.trim()).filter(Boolean).join('\n')
    editText()
  })
}

$('hideBtn').onclick = () => {
  openPanel('表示する項目')
  add(content, 'p', 'チェックを外すと同じ名前がすべて非表示になります。')
  const names = [...new Set(namesOf(state.text))]
  const checks = names.map(name => {
    const label = add(content, 'label', '', 'row')
    const check = add(label, 'input')
    check.type = 'checkbox'
    check.checked = !state.hidden.includes(name)
    add(label, 'span', name, 'hideName')
    return check
  })
  action('すべて戻す', () => checks.forEach(c => { c.checked = true }))
  confirmAction('保存', () => {
    state.hidden = names.filter((_, i) => !checks[i].checked)
    update()
  })
}

$('historyBtn').onclick = () => {
  openPanel('抽選履歴')
  if (!state.log.length) add(content, 'p', 'まだ抽選履歴がありません。')
  for (const { name, time } of state.log) {
    const row = add(content, 'div', '', 'history')
    add(row, 'time', new Date(time).toLocaleString('ja-JP', {
      month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
    }))
    add(row, 'strong', name)
  }
  if (state.log.length) action('履歴をリセット', () => {
    if (!confirm('抽選履歴をすべて削除しますか？')) return
    state.log = []
    save()
    panel.close()
  }, 'danger')
  action('閉じる', () => panel.close())
}

$('shareBtn').onclick = () => {
  openPanel('ルーレットを共有')
  const url = location.href.split('#')[0] + encodeSettings(state)
  add(content, 'p', 'タイトルと全項目（非表示の項目を含む）を共有します。抽選履歴は含まれません。')
  const link = add(content, 'textarea')
  link.readOnly = true
  link.value = url
  link.rows = 3
  link.setAttribute('aria-label', '共有URL')
  link.onclick = () => link.select()
  const status = add(content, 'p')
  status.setAttribute('role', 'status')
  if (url.length > 2000) status.textContent = '長いURLです。送信先で途中までしか届かない場合は項目を短くしてください。'
  action('URLをコピー', async () => {
    try {
      await navigator.clipboard.writeText(url)
      status.textContent = 'コピーしました。'
    } catch {
      link.focus()
      link.select()
      status.textContent = 'URLを長押ししてコピーしてください。'
    }
  })
  if (navigator.share) action('共有する', async () => {
    try {
      await navigator.share({ title: state.title, url })
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'URLをコピーして共有してください。'
    }
  }, 'primary')
}

for (const [title, names] of Object.entries(presets)) {
  action(title, () => {
    if (items.value && !confirm('今の項目を「' + title + '」に置き換えますか？')) return
    items.value = names.join('\n')
    state.hidden = []
    nextPick = null
    update()
    wheel.scrollIntoView({ block: 'center' })
  }, '', $('presets'))
}

function openStaging() {
  if (spinning || panel.open || wheel.disabled) return
  openPanel('次回の演出設定')
  if (aoSlots(active).length) {
    add(content, 'p', '毎回「あお」に止まります。別の項目を指定するには、先に「あお」を非表示にするか削除してください。')
    action('閉じる', () => panel.close())
    return
  }
  add(content, 'p', '全員が了承した余興専用です。次の1回だけ指定した項目に止まります。')
  let chosen = nextPick
  namesOf(state.text).forEach((name, index) => {
    const label = add(content, 'label', '', 'row')
    const radio = add(label, 'input')
    radio.type = 'radio'
    radio.name = 'pick'
    radio.checked = chosen === index
    radio.disabled = state.hidden.includes(name)
    radio.onchange = () => {
      chosen = index
      confirmPick.disabled = false
    }
    add(label, 'span', name + (radio.disabled ? '（非表示）' : ''))
  })
  action('設定を解除', () => {
    nextPick = null
    panel.close()
  })
  const confirmPick = confirmAction('確定', () => {
    if (chosen === null) return false
    nextPick = chosen
    dismiss()
  })
  confirmPick.disabled = chosen === null
}

const hub = $('hub')
const holdTime = 3000
hub.style.setProperty('--hold-time', holdTime + 'ms')
let hold = null
let suppressClick = false

function cancelHold() {
  clearTimeout(hold?.timer)
  hold = null
  hub.classList.remove('holding')
}

function completeHold() {
  if (!hold) return
  suppressClick = true
  cancelHold()
  openStaging()
}

function beginHold(point) {
  cancelHold()
  suppressClick = false
  if (spinning || wheel.disabled || panel.open) return
  // Safari can report the button as the target even for a press on a child.
  const rect = hub.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = rect.width / 2
  if (Math.hypot(point.clientX - x, point.clientY - y) > radius) return
  $('hint').hidden = true
  hub.classList.add('holding')
  hold = { x, y, radius, started: performance.now(), timer: setTimeout(completeHold, holdTime) }
}

function moveHold(point) {
  if (hold && Math.hypot(point.clientX - hold.x, point.clientY - hold.y) > hold.radius + 12) {
    suppressClick = true
    cancelHold()
  }
}

function endHold() {
  if (!hold) return
  const elapsed = performance.now() - hold.started
  // A mobile browser can defer the timer until the finger lifts.
  if (elapsed >= holdTime) return completeHold()
  suppressClick = elapsed >= 500
  cancelHold()
}

// Handle touch directly so iOS callouts and lost pointer capture cannot
// interrupt a stationary press. Leave scrolling outside the hub alone.
wheel.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return cancelHold()
  beginHold(e.touches[0])
  if (hold) e.preventDefault()
}, { passive: false })
wheel.addEventListener('touchmove', e => {
  if (e.touches.length === 1) moveHold(e.touches[0])
  else cancelHold()
})
wheel.addEventListener('touchend', e => {
  if (!hold) return
  e.preventDefault()
  endHold()
  if (!suppressClick) spin()
}, { passive: false })
wheel.addEventListener('touchcancel', cancelHold)

wheel.oncontextmenu = e => e.preventDefault()
wheel.onpointerdown = e => {
  if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0) return
  beginHold(e)
  if (hold) wheel.setPointerCapture(e.pointerId)
}
wheel.onpointermove = e => {
  if (e.pointerType !== 'touch') moveHold(e)
}
wheel.onpointerup = e => {
  if (e.pointerType !== 'touch') endHold()
}
wheel.onpointercancel = wheel.onlostpointercapture = e => {
  if (e.pointerType !== 'touch') cancelHold()
}
window.addEventListener('blur', cancelHold)
document.addEventListener('visibilitychange', cancelHold)
wheel.onclick = e => {
  if (!suppressClick || e.detail === 0) spin()
  suppressClick = false
}

load()
update()
importLink()
