import type { Map as GLMap } from 'maplibre-gl'
import { displayPoint, type Point } from './officePoint'
import { cities } from './officeCities'
import { matchesPlace, type Place } from './officeSearch'

export function queryCity(query: string) {
  return cities.find(([name]) => query.includes(name.slice(0, -1)))?.[0]
}

export function cityCenter(address: string): Point | undefined {
  const city = cities.find(([name]) => address.includes(name))
  return city && [city[1], city[2]]
}

export function findPlaces(map: GLMap, raw: string, company: string, address: string, value?: string) {
  const query = raw.toLowerCase().trim()
  const results: Place[] = []
  if (!query) return results
  const point = displayPoint(value)
  if (point && matchesPlace(query, company, address)) {
    results.push({ name: company || address, address, point, zoom: 17, precise: true, source: '公司标注', savedPoint: value })
  }
  const bounds = map.getBounds()
  const labels = new Set<string>()
  for (const sourceLayer of ['poi', 'place', 'transportation_name']) {
    if (!map.getSource('openmaptiles')) break
    for (const { geometry, properties } of map.querySourceFeatures('openmaptiles', { sourceLayer })) {
      const name = properties['name:zh'] || properties.name
      if (typeof name !== 'string' || !name || labels.has(name) || !matchesPlace(query, name)) continue
      const line = geometry.type === 'MultiLineString' ? geometry.coordinates[0]
        : geometry.type === 'LineString' ? geometry.coordinates : null
      const position = geometry.type === 'Point' ? geometry.coordinates : line?.[Math.floor(line.length / 2)]
      if (!position) continue
      const point: Point = [position[0], position[1]]
      if (!bounds.contains(point)) continue
      labels.add(name)
      results.push({ name, point, zoom: sourceLayer === 'place' ? 14 : 17, precise: sourceLayer === 'poi', source: '附近地点' })
      if (labels.size >= 8) break
    }
    if (labels.size >= 8) break
  }
  for (const [name, lng, lat] of cities) {
    if (name.includes(query)) {
      const option: Place = { name, point: [lng, lat], zoom: 12, source: '城市' }
      if (query === name || query === name.slice(0, -1)) results.unshift(option)
      else results.push(option)
    }
    if (results.length >= 15) break
  }
  return results
}
