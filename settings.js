export const defaultTitle = 'Web ルーレット'
export const presets = {
  'デフォルトホイール': ['お寿司', 'ラーメン', '焼肉', 'ピザ'],
  'はい/いいえ': ['はい', 'いいえ'],
  '都市': ['札幌', '仙台', '東京', '金沢', '名古屋', '京都', '大阪', '広島', '福岡', '那覇'],
  '動物': ['イヌ', 'ネコ', 'ペンギン', 'キリン', 'パンダ', 'イルカ'],
  'スマイリー': ['😀', '🥳', '🤣', '😎', '😉', '🤔'],
  '食事の選択': ['和食', '洋食', '中華', 'イタリアン', '韓国料理', 'カレー', 'タイ料理'],
  '肉': ['牛肉', '豚肉', '鶏肉', 'ラム'],
  '果物': ['りんご', 'いちご', 'キウイ', 'みかん', 'もも', 'ぶどう'],
  '野菜': ['トマト', 'きゅうり', 'ピーマン', 'にんじん', 'たまねぎ'],
  'デザート': ['ケーキ', 'アイス', 'プリン', 'クレープ', 'ドーナツ'],
  'アクティビティ': ['カラオケ', '映画', 'ボウリング', '水族館', '遊園地', '温泉'],
  '友達アクティビティ': ['ボードゲーム', 'たこ焼きパーティー', 'ドライブ', 'キャンプ', 'ピクニック'],
  '映画ジャンル': ['コメディ', 'アクション', 'ミステリー', '恋愛', 'アニメ', 'SF'],
  '順番決め': ['1番', '2番', '3番', '4番', '5番', '6番'],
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
