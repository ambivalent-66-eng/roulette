// Angles start at the pointer (3 o'clock) and increase clockwise.
export const initialAngle = -95
const colors = ['#4169e1', '#fa8072', '#98fb98', '#f5deb3', '#d4a0ee', '#6ad9e4', '#ffc064', '#ffadca']
export function colorAt(i, total) {
  // Keep the two slices at the seam distinct.
  return i > 0 && i === total - 1 && i % colors.length === 0
    ? colors[2] : colors[i % colors.length]
}

export function randomIndex(count) {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new RangeError('項目数が範囲外です')
  // Discard the incomplete block so each remainder has the same number of inputs.
  const range = 2 ** 32
  const limit = range - range % count
  const word = new Uint32Array(1)
  do { crypto.getRandomValues(word) } while (word[0] >= limit)
  return word[0] % count
}

// These positions refer to the visible wheel, not the original input lines.
export function aoSlots(active) {
  return active.flatMap(({ name }, slot) => name === 'あお' ? [slot] : [])
}

export function chooseWinner(active, nextPick) {
  const slots = aoSlots(active)
  if (slots.length) {
    const index = slots.length === 1 ? slots[0] : slots[randomIndex(slots.length)]
    return { index, staged: true }
  }
  const selected = active.findIndex(row => row.index === nextPick)
  if (selected >= 0) return { index: selected, staged: true }
  return { index: randomIndex(active.length), staged: false }
}

export function stopAngle(index, count) {
  return 360 - (index + 0.5) * 360 / count
}

function shortLabel(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text
  const parts = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ja').segment(text) : Array.from(text, segment => ({ segment }))
  let result = ''
  for (const { segment } of parts) {
    if (ctx.measureText(result + segment + '…').width > width) break
    result += segment
  }
  return result + '…'
}

export function paintWheel(canvas, names) {
  const ctx = canvas.getContext('2d')
  const r = canvas.width / 2
  const count = names.length
  const step = 2 * Math.PI / count
  ctx.setTransform(1, 0, 0, 1, r, r)
  ctx.clearRect(-r, -r, 2 * r, 2 * r)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  for (let i = 0; i < count; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, r, step * i, step * (i + 1) + 0.001)
    ctx.fillStyle = colorAt(i, count)
    ctx.fill()
    ctx.save()
    ctx.rotate((i + 0.5) * step)
    const center = count > 24 ? .75 : .61
    const width = (count > 24 ? .43 : .69) * r
    const maxSize = Math.min(0.132, step * (count > 24 ? .59 : .36)) * r
    const label = names[i].slice(0, 160)
    const font = size => size + 'px -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Noto Sans CJK JP", sans-serif'
    ctx.font = font(maxSize)
    const scale = Math.max(.68, Math.min(1, width / ctx.measureText(label).width))
    ctx.font = font(maxSize * scale)
    ctx.fillStyle = '#101010'
    ctx.fillText(shortLabel(ctx, label, width), r * center, 0)
    ctx.restore()
  }
}

export function animate(canvas, from, to, count, tick, done) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const duration = reduced ? 350 : 5400
  const distance = (reduced ? 0 : 7 * 360) + (to - from + 360) % 360
  const start = performance.now()
  let lastTick = -Infinity
  let previous = Math.floor(from * count / 360)
  function frame(now) {
    const t = Math.max(0, Math.min(1, (now - start) / duration))
    const angle = from + distance * (1 - (1 - t) ** 3)
    canvas.style.transform = 'rotate(' + (t === 1 ? to : angle) + 'deg)'
    const slice = Math.floor(angle * count / 360)
    if (previous !== slice && now - lastTick > 44) {
      tick()
      lastTick = now
    }
    previous = slice
    if (t === 1) done()
    else requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

// Only start Web Audio in response to a user gesture (including on iOS).
let audio
export function enableAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state !== 'running') audio.resume().catch(() => {})
  } catch { /* Silent playback remains available. */ }
}

export function tone(hz, length, delay = 0) {
  if (audio?.state !== 'running') return
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  const start = audio.currentTime + delay
  oscillator.type = 'triangle'
  oscillator.frequency.value = hz
  gain.gain.setValueAtTime(.0001, start)
  gain.gain.linearRampToValueAtTime(.19, start + .004)
  gain.gain.exponentialRampToValueAtTime(.0001, start + length)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(start + length)
}

let confettiFrame
export function celebrate(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  cancelAnimationFrame(confettiFrame)
  const ctx = canvas.getContext('2d')
  canvas.width = innerWidth
  canvas.height = innerHeight
  const pieces = Array.from({ length: 145 }, (_, i) => ({
    x: Math.random() * innerWidth, y: -Math.random() * innerHeight * .7,
    speed: (.65 + Math.random() * .6) * innerHeight, phase: Math.random() * 8,
    color: colors[i % colors.length]
  }))
  const start = performance.now()
  function draw(now) {
    const t = (now - start) / 1000
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (t > 2.8) return
    for (const p of pieces) {
      ctx.save()
      ctx.translate(p.x + 46 * Math.sin(t * 5 + p.phase), p.y + p.speed * t)
      ctx.rotate(t * 7 + p.phase)
      ctx.fillStyle = p.color
      ctx.fillRect(-5, -3, 11, 6 * Math.cos(t * 9 + p.phase))
      ctx.restore()
    }
    confettiFrame = requestAnimationFrame(draw)
  }
  confettiFrame = requestAnimationFrame(draw)
}
