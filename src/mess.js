import * as T from 'three'
import { line, paint } from './cartoon.js'
import { FLOOR } from './motion.js'
import { spills } from './props.js'

const GRAVITY = 1900
// Each kind of litter is one instanced draw plus its ink line, so a whole
// stage of rubbish costs no more to draw than a couple of cupboards.
const CAPACITY = 240
const kinds = {
  plank: [new T.BoxGeometry(62, 7, 15), 4],
  shard: [new T.CylinderGeometry(17, 21, 5, 3), 3],
  paper: [new T.BoxGeometry(29, 2, 38), 1.5],
  book: [new T.BoxGeometry(34, 11, 45), 6],
  can: [new T.CylinderGeometry(11, 11, 27, 10).rotateZ(Math.PI / 2), 11],
  disc: [new T.CylinderGeometry(24, 17, 6, 16), 3],
  cloth: [cloth(), 7],
  leaf: [new T.SphereGeometry(1, 8, 5).scale(27, 3, 10), 3],
  ball: [new T.SphereGeometry(13, 12, 8), 13],
  crumb: [new T.IcosahedronGeometry(8, 0), 6],
  splat: [splat(), 1],
}

function cloth() {
  const g = new T.SphereGeometry(1, 14, 8)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const r = 34 + 8 * Math.sin(3 * a) + 4 * Math.cos(5 * a)
    p.setXYZ(
      i,
      p.getX(i) * r,
      p.getY(i) * 9 + 3 * Math.sin(p.getX(i) * 7),
      p.getZ(i) * r * 0.75,
    )
  }
  g.computeVertexNormals()
  return g
}
function splat() {
  const shape = new T.Shape()
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24
    const r = 46 + 10 * Math.sin(5 * a) + 7 * Math.cos(3 * a + 1)
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  return new T.ShapeGeometry(shape).rotateX(-Math.PI / 2)
}

const surface = paint(0xffffff).clone()
const ink = line(2, 0x48344b)

export function createMess(random = Math.random) {
  const root = new T.Group()
  const pools = {}
  for (const [name, [geometry, height]] of Object.entries(kinds)) {
    const mesh = new T.InstancedMesh(geometry, surface, CAPACITY)
    mesh.setColorAt(0, new T.Color(0xffffff))
    mesh.count = 0
    mesh.frustumCulled = false
    root.add(mesh)
    let edge
    if (name !== 'splat') {
      edge = new T.InstancedMesh(geometry, ink, CAPACITY)
      edge.instanceMatrix = mesh.instanceMatrix
      edge.count = 0
      edge.frustumCulled = false
      root.add(edge)
    }
    pools[name] = { mesh, edge, height, parts: [], next: 0 }
  }
  const between = (a, b) => a + (b - a) * random()
  const color = new T.Color()

  function add(kind, tint, from, time) {
    const pool = pools[kind]
    const { mesh, parts, height } = pool
    // Only once the stage is buried does new litter replace the oldest.
    const index = pool.next++ % CAPACITY
    const flat = kind === 'splat'
    const y = FLOOR + (flat ? 1 + (index % 9) * 0.25 : height)
    const vy = between(150, 760)
    const drop = Math.max(0, from.y - y)
    const air = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * drop)) / GRAVITY
    const hop = flat ? 0 : between(0.12, 0.3)
    parts[index] = {
      from,
      time,
      y,
      vy,
      air,
      hop,
      flat,
      x: from.x + between(-215, 215),
      z: between(-270, 75),
      yaw: between(0, 6.3),
      spin: [between(-13, 13), between(-13, 13)],
      scale: between(0.75, 1.35),
      settled: false,
      shift: 0,
    }
    mesh.setColorAt(index, color.set(tint))
    mesh.instanceColor.needsUpdate = true
  }

  function burst(kind, from, time, count = 15) {
    const [types, colors] = spills[kind]
    for (let i = 0; i < count; i++) {
      const type = types[i % types.length]
      // A couple of puddles are plenty for one spill.
      if (type === 'splat' && i >= types.length * 2) continue
      add(type, colors[Math.floor(random() * colors.length)], from, time)
    }
  }

  const position = new T.Vector3(),
    scale = new T.Vector3(),
    turn = new T.Quaternion(),
    euler = new T.Euler(0, 0, 0, 'YXZ'),
    matrix = new T.Matrix4()

  function step(time, center, period) {
    for (const pool of Object.values(pools)) {
      const { mesh, edge, parts } = pool
      let changed = false
      parts.forEach((part, i) => {
        // Rooms repeat as the alien laps the route, and so does the litter.
        const shift = Math.round((center - part.x) / period) * period
        if (part.settled && shift === part.shift) return
        const { from, x, y, z, vy, air, hop, spin, flat } = part
        const age = time - part.time
        const end = air + hop
        const t = Math.min(age, end)
        // Cover most of the distance in the air, then skid to a stop.
        const u = t < air ? (0.86 * t) / air : 0.86 + (0.14 * (t - air)) / (hop || 1)
        const height =
          t < air
            ? from.y + vy * t - (GRAVITY * t * t) / 2
            : y + (GRAVITY / 2) * (t - air) * (end - t)
        position.set(
          from.x + (x - from.x) * u + shift,
          Math.max(y, height),
          from.z + (z - from.z) * u,
        )
        const left = end - t
        euler.set(spin[0] * left, part.yaw, spin[1] * left)
        turn.setFromEuler(euler)
        // Drops of liquid spread out where they land.
        const spread = flat && age < air + 0.16 ? Math.max(0.2, (age - air) / 0.16) : 1
        scale.setScalar(part.scale * spread)
        mesh.setMatrixAt(i, matrix.compose(position, turn, scale))
        part.settled = age > end + 0.17
        part.shift = shift
        changed = true
      })
      mesh.count = parts.length
      if (edge) edge.count = parts.length
      if (changed) mesh.instanceMatrix.needsUpdate = true
    }
  }
  function clear() {
    for (const pool of Object.values(pools)) {
      pool.parts.length = pool.next = 0
    }
  }
  const total = () =>
    Object.values(pools).reduce((sum, { parts }) => sum + parts.length, 0)
  return { root, burst, step, clear, total }
}
