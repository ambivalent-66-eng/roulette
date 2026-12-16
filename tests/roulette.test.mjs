import test from 'node:test'
import assert from 'node:assert/strict'
import { randomIndex, stopAngle, colorAt, chooseWinner } from '../wheel.js'
import { namesOf, encodeSettings, decodeSettings } from '../settings.js'

test('all 5,049 possible stops land at the center of the chosen slice', () => {
  for (let n = 2; n <= 100; n++) {
    for (let i = 0; i < n; i++) {
      const pointer = (360 - stopAngle(i, n)) % 360
      const position = pointer / (360 / n)
      assert.equal(Math.floor(position), i)
      assert.ok(Math.abs(position - i - 0.5) < 1e-10)
      assert.notEqual(colorAt(i, n), colorAt((i + 1) % n, n))
    }
  }
})

test('random indices reject the incomplete block for every item count', t => {
  const range = 2 ** 32
  const pending = []
  t.mock.method(crypto, 'getRandomValues', word => {
    assert.ok(pending.length)
    word[0] = pending.shift()
    return word
  })
  for (let n = 2; n <= 100; n++) {
    const limit = range - range % n
    // Every number in the incomplete block must be retried.
    for (let v = range - 1; v >= limit; v--) pending.push(v)
    pending.push(0)
    assert.equal(randomIndex(n), 0)
    assert.equal(pending.length, 0)
    for (let i = 0; i < n; i++) {
      pending.push(limit - n + i)
      assert.equal(randomIndex(n), i)
    }
    assert.equal(limit % n, 0)
  }
})

test('blank lines are ignored and duplicate names remain separate tickets', () => {
  assert.deepEqual(namesOf(' ラーメン  \n\n \nピザ\nラーメン'), ['ラーメン', 'ピザ', 'ラーメン'])
})

test('shared URLs round-trip Japanese, punctuation, emoji and hidden items only', () => {
  const data = { title: '🍣夕飯？#&/?', text: '鮨\nピザ\n鮨\n焼肉', hidden: ['焼肉'] }
  const hash = encodeSettings({ ...data, sound: false, log: ['secret'], nextPick: 1 })
  assert.match(hash, /^#r=[a-zA-Z0-9_-]+$/)
  const raw = JSON.parse(Buffer.from(hash.slice(3), 'base64url').toString())
  assert.deepEqual(raw, data)
  assert.deepEqual(decodeSettings(hash), data)
  const crafted = { ...data, nextPick: 0, log: ['fake'] }
  assert.deepEqual(decodeSettings('#r=' + Buffer.from(JSON.stringify(crafted)).toString('base64url')), data)
})

test('reject malformed and over-limit links', () => {
  assert.throws(() => decodeSettings('#r=incomplete'))
  for (const sep of ['\n','\r']) {
    const hash = encodeSettings({title: '多すぎる', text: Array(101).fill('A').join(sep), hidden: []})
    assert.throws(() => decodeSettings(hash))
  }
})

test('only the visible hiragana あお wins, even with a pending pick or hidden earlier rows', () => {
  const active = namesOf('赤\n白\n青\n　 あお　\n緑')
    .map((name, index) => ({ name, index }))
    .filter(row => row.name !== '白')
  for (const pick of [null, 0, 4, null]) {
    assert.deepEqual(chooseWinner(active, pick), { index: 2, staged: true })
  }
})

test('duplicate あお entries are picked by their visible positions', t => {
  const active = ['あお', 'あおい', 'アオ', 'あお', '青'].map((name, index) => ({ name, index }))
  let value = 0
  t.mock.method(crypto, 'getRandomValues', word => {
    word[0] = value++
    return word
  })
  for (const index of [0, 3, 0, 3]) {
    assert.deepEqual(chooseWinner(active, null), { index, staged: true })
  }
})

test('near matches and excluded あお leave random and one-shot draws available', t => {
  const active = ['青', 'あお', 'アオ', 'あおい', '1あお'].map((name, index) => ({ name, index }))
    .filter(row => row.name !== 'あお')
  let value = 0
  t.mock.method(crypto, 'getRandomValues', word => {
    word[0] = value++
    return word
  })
  assert.deepEqual(chooseWinner(active, 3), { index: 2, staged: true })
  for (const index of [0, 1, 2, 3]) {
    assert.deepEqual(chooseWinner(active, null), { index, staged: false })
  }
})
