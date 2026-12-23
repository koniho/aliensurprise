import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { bake, line } from './cartoon.js'
import { add, mesh } from './shapes.js'

// Bake each rigid part into a single colored mesh and a softer ink pass.
// The wall, cabinet and moving doors can then each draw in two calls.
const edge = line(2.7, 0x48344b)
export function batch(draw, outlined = true) {
  const root = new T.Group()
  draw(root)
  const body = bake(root)
  if (outlined) body.add(new T.Mesh(body.geometry, edge))
  return body
}

const cube = new T.BoxGeometry(1, 1, 1)
const globe = new T.SphereGeometry(1, 16, 10)
const detail = new T.SphereGeometry(1, 12, 7)
const barrel = new T.CylinderGeometry(1, 1, 1, 24)
export function group(p, x, y, z) {
  return add(p, new T.Group(), x, y, z)
}
export function block(p, c, x, y, z, w, h, d, r = 0) {
  if (r) return mesh(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z)
  const obj = mesh(p, cube, c, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function oval(p, c, x, y, z, w, h = w, d = w) {
  const o = mesh(p, Math.max(w, h) <= 22 || h < 3 ? detail : globe, c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function drum(p, c, x, y, z, r, h, bottom = r) {
  if (r !== bottom)
    return mesh(p, new T.CylinderGeometry(r, bottom, h, 24), c, x, y, z)
  const o = mesh(p, barrel, c, x, y, z)
  o.scale.set(r, h, r)
  return o
}
export function disk(p, c, x, y, z, r, h) {
  const m = drum(p, c, x, y, z, r, h)
  m.rotation.x = Math.PI / 2
  return m
}
export function rod(p, c, r, ...points) {
  const path = new T.CatmullRomCurve3(points.map((pt) => new T.Vector3(...pt)))
  return mesh(p, new T.TubeGeometry(path, 14, r, 7), c, 0, 0, 0)
}

export const wood = 0xac5740,
  honey = 0xffaa53,
  butter = 0xffdc74,
  teal = 0x169990,
  coral = 0xf86951,
  cream = 0xfff5ca,
  mint = 0x79e1c5,
  plum = 0x503451,
  dark = 0x3c4564
export function flower(p, x, y, z, r, c = cream) {
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4
    oval(
      p,
      c,
      x + r * 0.59 * Math.sin(a),
      y + r * 0.59 * Math.cos(a),
      z,
      r * 0.34,
      r * 0.53,
      r * 0.14,
    ).rotation.z = -a
  }
  oval(
    p,
    c === butter ? coral : butter,
    x,
    y,
    z + r * 0.13,
    r * 0.23,
    r * 0.23,
    r * 0.14,
  )
}

// A bent, tapered leaf with a raised center vein.
export function leaf(p, c, x, y, z, w, length, bend, steps = 8) {
  const points = [],
    tri = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const width = w * Math.sin(t * Math.PI) ** 0.8
    const k = points.length / 3
    for (const side of [-1, 0, 1])
      points.push(
        width * side,
        t * length,
        bend * t * t + (side === 0 ? width * 0.34 : 0),
      )
    if (i)
      tri.push(
        k - 3,
        k - 2,
        k,
        k - 2,
        k + 1,
        k,
        k - 2,
        k - 1,
        k + 1,
        k - 1,
        k + 2,
        k + 1,
      )
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(tri)
  g.computeVertexNormals()
  return mesh(p, g, c, x, y, z)
}

export function plant(parent, x, y, z, scale = 1, c = coral) {
  const p = group(parent, x, y, z)
  p.scale.setScalar(scale)
  drum(p, c, 0, 39, 0, 53, 78, 36)
  drum(p, cream, 0, 68, 0, 55, 14)
  drum(p, wood, 0, 79, 0, 46, 5)
  for (let i = 0; i < 9; i++) {
    const m = leaf(
      p,
      [0x239e65, 0x48be77, 0x8cc941][i % 3],
      0,
      78,
      0,
      19 + (i % 3) * 5,
      130 + ((i * 37) % 86),
      38,
    )
    m.rotation.z = (i - 4) * 0.305
    m.rotation.y = ((i % 3) - 1) * 0.42
  }
}
