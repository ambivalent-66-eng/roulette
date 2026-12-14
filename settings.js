export const defaultTitle = 'Web ルーレット'
export const presets = {
  'デフォルト': ['お寿司', 'ラーメン', '焼肉', 'ピザ'],
  'はい／いいえ': ['はい', 'いいえ'],
  '都市': ['札幌', '仙台', '東京', '金沢', '名古屋', '京都', '大阪', '広島', '福岡', '那覇'],
  '食事の選択': ['和食', '洋食', '中華', 'イタリアン', '韓国料理', 'カレー', 'タイ料理'],
  '順番決め': ['1番', '2番', '3番', '4番', '5番', '6番'],
  'デザート': ['ケーキ', 'アイス', 'プリン', 'クレープ', 'ドーナツ'],
  'アクティビティ': ['カラオケ', '映画', 'ボウリング', '水族館', '遊園地', '温泉'],
  '罰ゲーム': ['モノマネ', '早口言葉', '変顔', '一発ギャグ']
}

export function namesOf(text) {
  return text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean)
}

export function validSettings(data) {
  return typeof data?.title === 'string' && data.title.trim() && data.title.length <= 100 &&
    typeof data.text === 'string' && namesOf(data.text).length <= 100 &&
    Array.isArray(data.hidden) && data.hidden.every(name => typeof name === 'string')
}

// Only the three public fields cross the URL boundary. Use a fragment so
// browsers don't send participants' names to the static hosting server.
export function encodeSettings({ title, text, hidden }) {
  const bytes = new TextEncoder().encode(JSON.stringify({ title, text, hidden }))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return '#r=' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function decodeSettings(hash) {
  const raw = atob(hash.slice(3).replaceAll('-', '+').replaceAll('_', '/'))
  const bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0))
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  if (!validSettings(data)) throw new Error('Invalid settings')
  const { title, text, hidden } = data
  return { title, text: text.replace(/\r\n?/g, '\n'), hidden }
}
