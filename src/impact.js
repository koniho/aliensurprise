import * as T from 'three'
import { paint, outline, surfaceData } from './cartoon.js'
import { BREAK_TIME, FLOOR } from './motion.js'

const material = paint(0xffffff).clone()
material.vertexColors = true
material.side = T.DoubleSide
const cuts = Array.from({ length: 3 }, (_, i) => {
  const angle = 0.21 + (i * Math.PI) / 3
  return [Math.cos(angle), Math.sin(angle)]
})

// Bake the original triangles into six pieces once. Keeping the source
// colors and normals makes the pieces recognizable as parts of that item.
export function split(model) {
  const { positions, normals, colors, indices } = surfaceData(model)
  const groups = Array.from({ length: 1 << cuts.length }, () => [])

  // Clip along three planes through the object. Shared cut vertices keep
  // the fragments flush until they part, including on broad, flat faces.
  function slice(poly, plane = 0, mask = 0) {
    if (plane === cuts.length) {
      for (let i = 2; i < poly.length; i++)
        groups[mask].push(poly[0], poly[i - 1], poly[i])
      return
    }
    const [x, y] = cuts[plane]
    const distance = (i) => {
      const d = positions[3 * i] * x + positions[3 * i + 1] * y
      return Math.abs(d) < 1e-7 ? 0 : d
    }
    const front = [],
      back = []
    let a = poly[poly.length - 1],
      da = distance(a)
    for (const b of poly) {
      const db = distance(b)
      if (da * db < 0) {
        const t = da / (da - db)
        const id = positions.length / 3
        for (const data of [positions, normals, colors]) {
          for (let j = 0; j < 3; j++)
            data.push(data[3 * a + j] * (1 - t) + data[3 * b + j] * t)
        }
        front.push(id)
        back.push(id)
      }
      if (db >= 0) front.push(b)
      if (db <= 0) back.push(b)
      a = b
      da = db
    }
    if (front.length >= 3) slice(front, plane + 1, mask | (1 << plane))
    if (back.length >= 3) slice(back, plane + 1, mask)
  }
  const v = new T.Vector3()
  for (let i = 0; i < indices.length; i += 3)
    slice([indices[i], indices[i + 1], indices[i + 2]])

  const position = new T.Float32BufferAttribute(positions, 3)
  const normal = new T.Float32BufferAttribute(normals, 3)
  const color = new T.Float32BufferAttribute(colors, 3)
  const pieces = groups
    .filter((indices) => indices.length)
    .map((indices) => {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', position)
      geometry.setAttribute('normal', normal)
      geometry.setAttribute('color', color)
      geometry.setIndex(indices)
      const bounds = new T.Box3()
      for (const i of indices)
        bounds.expandByPoint(v.fromBufferAttribute(position, i))
      const center = bounds.getCenter(new T.Vector3())
      const pivot = new T.Group()
      const mesh = new T.Mesh(geometry, material)
      mesh.position.copy(center).negate()
      pivot.add(mesh)
      return { pivot: outline(pivot), center }
    })
  return { pieces, vertices: position.array }
}

// Work out once where every piece comes to rest, then merge the settled pile
// into a single mesh. Pieces lie on their flattest side around the impact.
export function shatter(model, { spread, size, depth }) {
  const { pieces, vertices } = split(model)
  const v = new T.Vector3()
  const positions = [],
    normals = [],
    colors = [],
    indices = []
  const rests = pieces.map(({ pivot, center }, i) => {
    const { geometry } = pivot.children[0]
    const { position, normal, color } = geometry.attributes
    const used = [...new Set(geometry.index.array)]
    const points = used.map((k) =>
      new T.Vector3().fromBufferAttribute(position, k).sub(center),
    )
    const yaw = i * 2.13 + 0.4
    let turn,
      low,
      height = Infinity
    for (const x of [0, 0.5, 1, 1.57])
      for (const z of [0, 0.8, 1.57, 2.4]) {
        const q = new T.Quaternion().setFromEuler(new T.Euler(x, yaw, z, 'YXZ'))
        let min = Infinity,
          max = -Infinity
        for (const p of points) {
          const { y } = v.copy(p).applyQuaternion(q)
          min = Math.min(min, y)
          max = Math.max(max, y)
        }
        if (max - min >= height) continue
        height = max - min
        low = min
        turn = q
      }
    const side = i % 2 ? 1 : -1
    const place = new T.Vector3(
      side * spread * (0.16 + 0.34 * ((i * 0.37) % 1)) + center.x * 0.4,
      -low * size,
      depth * (((i * 0.61) % 1) - 0.5),
    )
    const offset = positions.length / 3
    const slot = new Map(used.map((k, j) => [k, offset + j]))
    used.forEach((k, j) => {
      v.copy(points[j]).multiplyScalar(size).applyQuaternion(turn).add(place)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, k).applyQuaternion(turn)
      normals.push(v.x, v.y, v.z)
      colors.push(color.getX(k), color.getY(k), color.getZ(k))
    })
    for (const k of geometry.index.array) indices.push(slot.get(k))
    return { place, turn }
  })
  const pile = new T.BufferGeometry()
  pile.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  pile.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  pile.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  pile.setIndex(indices)

  function rubble() {
    return outline(new T.Group().add(new T.Mesh(pile, material)))
  }
  const start = new T.Vector3(),
    spin = new T.Quaternion(),
    level = new T.Quaternion(),
    axis = new T.Vector3(0, 0, 1)
  function instance() {
    const root = new T.Group()
    const parts = pieces.map(({ pivot }) => pivot.clone())
    const rest = rubble()
    root.add(...parts, rest)
    // The floor is at y = 0, and the center of the model starts at `lift`.
    function pose(u, lift, rotation = level) {
      rest.visible = u >= 1
      parts.forEach((part, i) => {
        part.visible = u < 1
        if (!part.visible) return
        const { place, turn } = rests[i]
        start.copy(pieces[i].center).applyQuaternion(rotation)
        start.y += lift
        part.position.lerpVectors(start, place, u)
        part.position.y += (2 + (i % 3)) * 0.32 * spread * u * (1 - u)
        part.quaternion.slerpQuaternions(rotation, turn, u)
        const side = place.x < 0 ? 1 : -1
        spin.setFromAxisAngle(axis, side * 2 * Math.PI * u)
        part.quaternion.premultiply(spin)
        part.scale.setScalar(1 + (size - 1) * u)
      })
    }
    return { root, parts, pose }
  }
  return { instance, rubble, vertices }
}

const ground = new T.CircleGeometry(1, 32)
const shade = new T.MeshBasicMaterial({
  color: 0x482343,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
})
const dust = new T.SphereGeometry(1, 10, 7)
const puff = new T.MeshBasicMaterial({ color: 0xfff4ce })

export function breakable(model, radius) {
  const root = new T.Group()
  const body = new T.Group()
  const shadow = new T.Mesh(ground, shade)
  const shards = new T.Group()
  const broken = shatter(model, { spread: 150, size: 0.72, depth: 36 })
  const { vertices } = broken
  const pieces = broken.instance()

  // Cache a contact on the lower part of the real model for each hand.
  // This also finds handles that tilt away from the center of the item.
  function contact(side) {
    const palm = new T.Vector2()
    let best = Infinity
    for (let i = 0; i < vertices.length; i += 3) {
      const x = vertices[i] / radius
      const y = vertices[i + 1] / radius
      const distance = (x - side * 0.23) ** 2 + 3 * (y + 0.63) ** 2
      if (distance >= best) continue
      best = distance
      // Leave room for the fingers to curl over this point.
      palm.set(x + side * 0.09, y - 0.13)
    }
    return palm
  }
  const grips = { [-1]: contact(-1), 1: contact(1) }
  const clouds = Array.from({ length: 5 }, () => new T.Mesh(dust, puff))
  body.add(model)
  shards.add(pieces.root, ...clouds)
  root.add(shadow, body, shards)
  const rotation = new T.Euler()
  const attitude = new T.Quaternion()
  const matrix = new T.Matrix4()

  // Line the actual low point up with the floor even for a rolling hanger
  // or a spoon with a much narrower end than its pickup area.
  function depth(angles) {
    const m = matrix.makeRotationFromEuler(angles).elements
    let min = 0
    for (let i = 0; i < vertices.length; i += 3)
      min = Math.min(
        min,
        m[1] * vertices[i] + m[5] * vertices[i + 1] + m[9] * vertices[i + 2],
      )
    return -min
  }
  function show(item, r, z, airborne = true) {
    root.visible = body.visible = true
    shards.visible = false
    const scale = r / radius
    body.rotation.set(item.pitch, item.turn, item.angle)
    body.scale.setScalar(scale)
    const clearance = item.y - r - FLOOR
    const contact = airborne ? 1 - T.MathUtils.smoothstep(clearance, 0, 110) : 0
    const offset = contact ? contact * (scale * depth(body.rotation) - r) : 0
    body.position.set(item.x, item.y + offset, z)
    shadow.visible = airborne
    shadow.position.set(item.x, FLOOR, -180)
    shadow.scale.set(
      r * (0.64 - 0.38 * T.MathUtils.smoothstep(clearance, 0, 530)),
      7,
      1,
    )
  }
  function impact(hit, r, elapsed) {
    root.visible = true
    shadow.visible = false
    const soft = hit.name === 'pillow'
    const press = soft ? 0.15 : 0.11
    const t = Math.max(0, elapsed - press)
    const scale = r / radius
    const direction = Math.sign(hit.flight.omega)
    const squash = T.MathUtils.smoothstep(elapsed, 0, press)
    const tip = hit.name === 'hanger' ? 0.51 : soft ? 0.11 : 0.26
    rotation.set(hit.pitch, hit.turn, hit.angle + direction * squash * tip)
    const sy = 1 - (soft ? 0.66 : 0.38) * squash
    const bottom = depth(rotation) * scale
    body.visible = elapsed < press
    shards.visible = !body.visible
    if (body.visible) {
      body.rotation.copy(rotation)
      body.scale.setScalar(scale)
      // Compress in world Y around the contact patch, not the local axes.
      root.position.y = FLOOR * (1 - sy)
      root.scale.set(1, sy, 1)
      body.position.set(hit.x, FLOOR + bottom, 250)
      return
    }
    root.scale.y = 1
    root.position.y = 0
    pieces.root.position.set(hit.x, FLOOR, 260)
    pieces.root.scale.setScalar(scale)
    pieces.pose(
      Math.min(0.999, t / (BREAK_TIME - press)),
      (bottom * sy) / scale,
      attitude.setFromEuler(rotation),
    )
    clouds.forEach((cloud, i) => {
      cloud.position.set(
        hit.x + (i - 2) * (9 + 95 * t),
        FLOOR + 2 + t * (45 + 28 * (i % 3)),
        338,
      )
      cloud.scale.setScalar(
        (soft ? 1.5 : 1) *
          (10 + (i % 3) * 4) *
          (1 - T.MathUtils.smoothstep(t, 0, 0.26)),
      )
      cloud.visible = t < 0.26
    })
  }
  function hide() {
    root.visible = false
    root.scale.y = 1
    root.position.y = 0
  }
  return { root, show, impact, hide, grips, rubble: broken.rubble }
}
