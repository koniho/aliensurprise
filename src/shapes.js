import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './cartoon.js'
// Keep the round silhouettes on large shapes, and use fewer vertices
// for glints, freckles and other details that occupy just a few pixels.
const spheres = [
  new T.SphereGeometry(1, 12, 8),
  new T.SphereGeometry(1, 18, 12),
  new T.SphereGeometry(1, 24, 16),
  new T.SphereGeometry(1, 28, 18),
]
export function add(parent, obj, x, y, z) {
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
export function mesh(p, geo, c, x, y, z) {
  return add(p, new T.Mesh(geo, paint(c)), x, y, z)
}
export function ball(p, c, x, y, z, w, h = w, d = w) {
  const size = Math.max(w, h, d)
  const sphere = spheres[size <= 9 ? 0 : size < 21 ? 1 : size < 38 ? 2 : 3]
  const m = mesh(p, sphere, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function box(p, c, x, y, z, w, h, d, r = 5) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z)
}
export function tube(p, c, r, ...points) {
  const line = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
  return mesh(p, new T.TubeGeometry(line, 24, r, 10), c, 0, 0, 0)
}
// Weld the bevels so the ink pass draws one continuous silhouette.
export function extrusion(shape, depth, bevelSize, bevelThickness = bevelSize) {
  const surface = new T.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 16,
    bevelSize,
    bevelThickness,
    bevelSegments: 4,
  })
  surface.deleteAttribute('normal')
  surface.deleteAttribute('uv')
  const geometry = mergeVertices(surface)
  geometry.computeVertexNormals()
  return geometry
}

export function star(p, c, r, z) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      radius = i % 2 ? r * 0.56 : r
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * radius, Math.cos(a) * radius)
  }
  shape.closePath()
  return mesh(p, extrusion(shape, 6, 3), c, 0, 0, z)
}
