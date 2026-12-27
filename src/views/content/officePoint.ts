import gcoord from 'gcoord'

export type Point = [longitude: number, latitude: number]

function valid([lng, lat]: Point) {
  return Math.abs(lng) <= 180 && Math.abs(lat) <= 90 && (lng !== 0 || lat !== 0)
}

export function normalizePoint(raw: string) {
  const value = raw.trim().replace('，', ',').replace(/ *, */g, ',')
  if (value.length > 48 || !/^-?\d{1,3}(?:\.\d+)?,-?\d{1,2}(?:\.\d+)?$/.test(value)) return ''
  return valid(value.split(',').map(Number) as Point) ? value : ''
}

// OpenFreeMap 使用 WGS84。公司资料和微信 openLocation 均按 GCJ-02 存取。
export function displayPoint(raw?: string): Point | undefined {
  const value = raw && normalizePoint(raw)
  if (!value) return
  return gcoord.transform(value.split(',').map(Number) as Point, gcoord.GCJ02, gcoord.WGS84)
}

export function officePoint(point: Point) {
  if (!valid(point)) return ''
  const coords = gcoord.transform([...point] as Point, gcoord.WGS84, gcoord.GCJ02)
  return normalizePoint(coords.map(n => n.toFixed(6)).join(','))
}
