import { useEffect, useRef } from 'react'
import Globe from 'globe.gl'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import { CELL, bandFor, findCell } from './data.js'

const W = 4096
const H = 2048
const x = (lon) => ((lon + 180) / 360) * W
const y = (lat) => ((90 - lat) / 180) * H

// Paint the original grid cells and country borders onto one texture
function makeTexture(cells) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0b1830'
  ctx.fillRect(0, 0, W, H)

  for (const c of cells) {
    const band = bandFor(c.pct)
    if (!band) continue
    ctx.fillStyle = band.color
    ctx.fillRect(x(c.lon - CELL / 2), y(c.lat + CELL / 2), (CELL / 360) * W, (CELL / 180) * H)
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = 2
  for (const f of feature(world, world.objects.countries).features) {
    const { type, coordinates } = f.geometry
    const polygons = type === 'Polygon' ? [coordinates] : coordinates
    for (const ring of polygons.flat()) {
      ctx.beginPath()
      ring.forEach(([lon, lat], i) => {
        // lift the pen when a border crosses the date line
        const jump = i && Math.abs(lon - ring[i - 1][0]) > 180
        if (!i || jump) ctx.moveTo(x(lon), y(lat))
        else ctx.lineTo(x(lon), y(lat))
      })
      ctx.stroke()
    }
  }
  return canvas.toDataURL()
}

export default function RiskGlobe({ data, selected, onSelect }) {
  const box = useRef(null)
  const globe = useRef(null)

  useEffect(() => {
    const el = box.current
    const g = new Globe(el)
      .backgroundColor('rgba(0,0,0,0)')
      .atmosphereColor('#5aa9ff')
      .ringColor(() => '#ffffff')
      .ringMaxRadius(5)
      .ringPropagationSpeed(2)
    g.controls().autoRotate = true
    g.controls().autoRotateSpeed = 0.5
    g.pointOfView({ lat: 20, lng: 100, altitude: 2.2 })
    globe.current = g

    const resize = () => g.width(el.clientWidth).height(el.clientHeight)
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()

    return () => {
      observer.disconnect()
      g._destructor()
      el.innerHTML = ''
    }
  }, [])

  useEffect(() => {
    if (!data) return
    globe.current
      .globeImageUrl(makeTexture(data.cells))
      .onGlobeClick(({ lat, lng }) => {
        const cell = findCell(data.index, lat, lng)
        if (cell) onSelect(cell)
      })
  }, [data, onSelect])

  useEffect(() => {
    const g = globe.current
    g.ringsData(selected ? [{ lat: selected.lat, lng: selected.lon }] : [])
    if (!selected) return
    g.controls().autoRotate = false
    g.pointOfView({ lat: selected.lat, lng: selected.lon, altitude: 1.6 }, 900)
  }, [selected])

  return <div className="globe" ref={box} />
}
