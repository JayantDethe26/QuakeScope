export const CELL = 2 // cell size in degrees (180 x 90 = 16,200 cells)

// Percentile bands, highest first. Colours show rank, not probability.
export const BANDS = [
  { min: 99, color: '#ff2d55', label: 'Top 1%' },
  { min: 95, color: '#ff7a1a', label: 'Top 5%' },
  { min: 85, color: '#ffc21a', label: 'Top 15%' },
  { min: 70, color: '#2fb8a6', label: 'Top 30%' },
]

export const bandFor = (pct) => BANDS.find((b) => pct >= b.min)

const key = (lat, lon) =>
  `${Math.floor((lat + 90) / CELL)}:${Math.floor((lon + 180) / CELL)}`

// Input rows are [centreLat, centreLon, score]
export function prepare(rows) {
  const sorted = [...rows].sort((a, b) => b[2] - a[2])
  const n = sorted.length
  let rank = 1
  const cells = sorted.map(([lat, lon, score], i) => {
    if (i && score < sorted[i - 1][2]) rank = i + 1 // ties share a rank
    return { lat, lon, rank, pct: (100 * (n - rank + 1)) / n }
  })
  return { cells, index: new Map(cells.map((c) => [key(c.lat, c.lon), c])) }
}

export const findCell = (index, lat, lon) => index.get(key(lat, lon))

export const formatPos = (lat, lon) =>
  `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`
