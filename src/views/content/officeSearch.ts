import type { Point } from './officePoint'

export type Place = {
  name: string
  address?: string
  point: Point
  zoom: number
  precise?: boolean
  source: '公司标注' | '上次标注' | '附近地点' | '城市' | '地图搜索'
  savedPoint?: string
}

// 公司简称、全称和区域的写法可以不同。只接受能完整解释搜索词的结果。
function compact(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\s,，.。·、()/-]+/g, '')
    .replace(/股份有限公司|有限责任公司|有限公司/g, '')
}

export function matchesPlace(input: string, name: string, address = '') {
  const query = compact(input)
  if (!query) return false
  const title = compact(name)
  const location = compact(address)
  if (title.includes(query) || location.includes(query)) return true
  const area = location.replace(/[省市区县]/g, '')
  const inArea = (part: string) => {
    const key = part.replace(/[省市区县]/g, '')
    return key.length >= 2 && area.includes(key)
  }
  // “南京 建策科技”和“建策科技 玄武区”均可匹配。不能只命中城市或“科技”。
  for (let i = 1; i < query.length; i++) {
    const a = query.slice(0, i)
    const b = query.slice(i)
    if (inArea(a) && (title.includes(b) || location.includes(b))) return true
    if (inArea(b) && (title.includes(a) || location.includes(a))) return true
  }
  return false
}

type PhotonFeature = {
  geometry?: { type?: string; coordinates?: number[] }
  properties?: Record<string, unknown>
}

export function searchResults(query: string, features: PhotonFeature[], city?: string) {
  const results: Place[] = []
  for (const feature of features) {
    const props = feature?.properties
    const coords = feature?.geometry?.coordinates
    if (!props || feature.geometry?.type !== 'Point' || !Array.isArray(coords)) continue
    const [lng, lat] = coords
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 85 || (!lng && !lat)) continue
    const field = (key: string) => typeof props[key] === 'string' ? props[key].trim() : ''
    const name = field('name') || field('street') + field('housenumber')
    if (!name || (city && field('city') && field('city') !== city)) continue
    const parts = ['state', 'city', 'county', 'district', 'locality', 'street', 'housenumber'].map(field)
    const address = [...new Set(parts.filter(part => part && part !== name))].join('')
    if (!matchesPlace(query, name, address)) continue
    const precise = !['country', 'state', 'county', 'city', 'district', 'street'].includes(field('type'))
    results.push({ name, address, point: [lng, lat], zoom: precise ? 17 : 14, precise, source: '地图搜索' })
  }
  return results
}

// 只在明确提交搜索时向 Photon 发送搜索框里的文字。
export async function searchOnline(query: string, city: string | undefined, signal: AbortSignal) {
  const url = new URL(import.meta.env.VITE_OFFICE_SEARCH_URL || 'https://photon.komoot.io/api/', window.location.href)
  url.searchParams.set('q', query)
  url.searchParams.set('limit', '5')
  const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'origin' })
  if (!response.ok) throw new Error('地点查询失败')
  const { features } = await response.json()
  if (!Array.isArray(features)) throw new Error('地点查询结果异常')
  return searchResults(query, features, city)
}
