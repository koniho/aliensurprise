import * as T from 'three'
import { combineParts, outline, paint } from './cartoon.js'
import { add, ball, mesh, tube } from './shapes.js'

const blue = 0x159df7,
  fin = 0x245ae0,
  ice = 0x5ee9ff,
  ink = 0x19163d
const cream = 0xfffee9,
  rose = 0xff5e89,
  sun = 0xffcd38
const skin = paint(0xffffff).clone()
skin.vertexColors = true
const { lerp, smoothstep } = T.MathUtils
const joint = (parent, x = 0, y = 0, z = 0) =>
  add(parent, new T.Group(), x, y, z)
const plain = (o) => {
  o.userData.detail = true
  return o
}

// Shape a closed volume in its own local frame, then light the new skin.
function sculpt(parent, color, x, y, z, form, radial = 20, rings = 14) {
  const sphere = new T.SphereGeometry(1, radial, rings)
  const geometry = new T.BufferGeometry()
    .setIndex(sphere.index)
    .setAttribute('position', sphere.attributes.position)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, ...form(p.getX(i), p.getY(i), p.getZ(i)))
  }
  geometry.computeVertexNormals()
  return mesh(parent, geometry, color, x, y, z)
}

// A cupped, leaf-shaped ear. Concentric sections come up around the back,
// fold over the blue rim and dip in toward the coral membrane.
function ear(parent, side) {
  const hinge = joint(parent, side * 82, 19, -14)
  hinge.scale.x = side * 0.95
  const path = new T.Shape()
  path.moveTo(-12, 20)
  path.bezierCurveTo(6, 55, 43, 49, 83, 78)
  path.bezierCurveTo(113, 100, 132, 76, 109, 23)
  path.bezierCurveTo(105, 11, 88, 1, 91, -1)
  path.bezierCurveTo(95, -5, 99, -8, 92, -16)
  path.bezierCurveTo(73, -50, 17, -53, -12, -19)
  path.closePath()
  const profile = path.getSpacedPoints(56).slice(0, -1).reverse()
  const positions = [],
    colors = [],
    indices = []
  const shell = [
    [0, -35, fin],
    [0.72, -28, fin],
    [0.94, -11, blue],
    [1, 0, blue],
    [0.985, 10, blue],
    [0.92, 18, blue],
    [0.82, 19, blue],
    [0.78, 14, fin],
    [0.74, 10, 0x743cbd],
    [0.68, 5, 0xb84999],
    [0.655, 4, rose],
    [0.35, -5, 0xff91af],
    [0, -9, 0xff9eab],
  ]
  const N = profile.length
  for (const [r, offset, color] of shell) {
    const c = new T.Color(color)
    for (const pt of profile) {
      const x = lerp(40, pt.x, r),
        y = lerp(0, pt.y, r)
      const i = positions.length / 3
      positions.push(x, y, offset - 0.0028 * x * x + 0.0014 * y * y)
      colors.push(c.r, c.g, c.b)
      if (i >= N) {
        const j = i + (i % N === N - 1 ? 1 - N : 1)
        indices.push(i - N, j - N, i, j - N, j, i)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const normals = geometry.attributes.normal
  for (let i = 0; i < N; i++) {
    normals.setXYZ(i, -0.22, 0, -0.98)
    normals.setXYZ(normals.count - i - 1, 0.22, 0, 0.98)
  }
  add(hinge, new T.Mesh(geometry, skin), 0, 0, 0)
  ball(hinge, ice, 59, 59, 14, 18, 3, 4).rotation.z = 0.51
  ball(hinge, ice, 82, 70, 8, 6, 3, 3).rotation.z = 0.55
  return hinge
}

function crown(head) {
  const tuft = joint(head, -4, 104, 33)
  for (const [dx, dy, z, size, turn] of [
    [-23, 0, 0, 0.66, 1.2],
    [26, 0, -4, 0.76, -0.65],
    [0, 1, 11, 1, 0.25],
  ]) {
    const lock = sculpt(tuft, fin, dx, dy, z, (x, y, z) => {
      const t = (y + 1) / 2
      const curve = t * (t - 0.57) * 73
      return [
        x * (29 - 18 * y) + curve,
        y * 32 + 23,
        z * (19 - 9 * y) - curve * 0.53,
      ]
    })
    lock.scale.setScalar(size)
    lock.rotation.z = turn
  }
  plain(
    tube(
      tuft,
      0x4cbdff,
      3.4,
      [-18, 13, 29],
      [-19, 24, 32],
      [-12, 37, 29],
      [3, 48, 21],
    ),
  )
  const feelers = [-1, 1].map((side) => {
    const stalk = joint(head, side * 53, 91, -10)
    tube(
      stalk,
      fin,
      7,
      [0, 0, 0],
      [10 * side, 34, 2],
      [33 * side, 51, 9],
      [49 * side, 53, 14],
    )
    ball(stalk, sun, 49 * side, 53, 14, 17, 20, 17)
    ball(stalk, cream, 49 * side - 5, 59, 28, 6, 7, 3)
    return stalk
  })
  return (time, beat, droop, lift) => {
    tuft.rotation.z = 0.09 * Math.sin(time * 4) + beat * 0.16 + droop * 0.47
    tuft.rotation.x = 0.12 + droop * 0.3
    feelers.forEach((stalk, i) => {
      const s = i * 2 - 1
      stalk.rotation.z =
        s *
        (0.1 * Math.sin(time * 3 + s) + 0.15 * beat - 0.93 * droop + 0.1 * lift)
    })
  }
}

// Cornea, iris and highlights share a pivot. A hinged upper lid travels
// over them, so the pupils keep their size even when almost covered.
function eye(head, side) {
  const socket = joint(head, 44 * side, 39, 78)
  const open = joint(socket)
  open.scale.set(41, 45, 34)
  const cap = (p, color, r, angle) => {
    const g = new T.SphereGeometry(r, 24, 8, 0, 2 * Math.PI, 0, angle).rotateX(
      Math.PI / 2,
    )
    return plain(mesh(p, g, color, 0, 0, 0))
  }
  plain(mesh(open, new T.SphereGeometry(1, 26, 16), 0xffffff, 0, 0, 0))
  const iris = joint(open)
  cap(iris, ink, 1.018, 0.86)
  cap(iris, 0x28d2eb, 1.028, 0.78)
  const pupil = joint(iris)
  pupil.rotation.x = -0.125
  cap(pupil, 0x110f32, 1.037, 0.64)
  for (const [x, y, r] of [
    [-0.25, 0.32, 0.2],
    [0.25, 0.09, 0.103],
  ]) {
    const spot = joint(iris)
    spot.rotation.set(-y, x, 0)
    cap(spot, 0xffffff, 1.046, r)
  }
  const lid = joint(open)
  plain(
    mesh(
      lid,
      new T.SphereGeometry(1.096, 24, 14, 0, 2 * Math.PI, 0, Math.PI / 2),
      blue,
      0,
      0,
      0,
    ),
  )
  const lash = plain(
    mesh(lid, new T.TorusGeometry(1.092, 0.067, 6, 36, Math.PI), ink, 0, 0, 0),
  )
  lash.rotation.x = Math.PI / 2
  const shut = joint(socket, 0, -4, 28)
  plain(tube(shut, ink, 5, [-27, -2, 0], [-10, 9, 5], [11, 9, 5], [27, -2, 0]))
  const brow = ball(socket, 0x22255b, side * 7, 49, 33, 18, 5, 5)
  return ({ time, look, chew, age, sick, sleep, blink, droop, walking }) => {
    const happy = chew && age < 0.23
    const closed = sick || happy || sleep || blink > 0.91
    shut.visible = !!closed
    open.visible = !closed
    shut.scale.y = happy || sick ? 1 : -1
    shut.rotation.z = sick ? 0.55 * side : 0
    iris.rotation.y = -0.12 * side + 0.211 * look.x
    iris.rotation.x = -0.16 * look.y + 0.15 * droop
    lid.rotation.x = lerp(-1.14 + 1.52 * droop, 0.59, blink)
    brow.position.z = -4 + 38 * smoothstep(droop, 0, 0.81)
    brow.position.y = 50 - 25 * droop + 2 * Math.sin(time * 3 + side)
    brow.rotation.z = side * (sick ? 0.64 : (walking ? 0.3 * (1 - droop) : -0.12) - 0.32 * droop)
  }
}

function smile(head) {
  const jaw = joint(head, 0, -37, 73)
  plain(
    sculpt(
      jaw,
      ice,
      0,
      0,
      0,
      (x, y, z) => [
        x * (78 + 7 * y),
        42 * y + 7 * x * x,
        43 * z + 7 * y - 7 * x * x,
      ],
      26,
      18,
    ),
  )
  const mouth = joint(head, 0, -42, 120)
  sculpt(
    mouth,
    0x380e33,
    0,
    0,
    0,
    (x, y, z) => [
      x * 57 * (1 + 0.06 * y),
      29 * y + 7 * x * x,
      12 * z - 11 * x * x + 7 * y,
    ],
    36,
    24,
  )
  plain(
    sculpt(mouth, 0xda225a, 0, -13, 10, (x, y, z) => [
      x * 34,
      11 * y + 3 * x * x,
      5 * z + 6 * y - 5 * x * x,
    ]),
  )
  plain(
    sculpt(mouth, rose, 0, -15, 12, (x, y, z) => [
      x * 31,
      8 * y + 2 * x * x,
      5 * z + 5 * y - 5 * x * x,
    ]),
  )
  ball(mouth, 0xff9db5, -9, -13, 17, 9, 3, 2)
  for (const side of [-1, 1]) {
    plain(
      sculpt(
        mouth,
        cream,
        side * 34,
        16,
        12,
        (x, y, z) => [
          x * (6.5 + 3 * y) - side * (1 - y) * 2,
          9 * y + 4 * x * x,
          5 * z + 4 * y,
        ],
        16,
        10,
      ),
    )
  }
  const frown = joint(head, 0, -40, 120)
  plain(tube(frown, ink, 6, [-39, -8, -7], [0, 6, 0], [39, -8, -7]))
  const tongue = ball(frown, rose, 0, -15, 6, 23, 21, 9)
  const rest = joint(head, 0, -42, 117)
  plain(tube(rest, ink, 4.5, [-23, 3, -4], [0, -4, 0], [23, 3, -4]))
  return ({ time, sick, sleep, chew, age, lift, arriving, droop, punch }) => {
    mouth.visible = !sick && !sleep
    frown.visible = !!sick
    rest.visible = !!sleep
    tongue.scale.y = 24 + Math.sin(time * 26) * 6
    const wide = arriving ? 1 : chew ? 0 : Math.max(lift, punch?.lift ?? 0)
    const yawn = 0.5 + 0.5 * Math.sin(time * 3)
    mouth.scale.x = lerp(1 - 0.39 * droop, 1.19, wide)
    mouth.scale.y = chew
      ? 0.14 + 0.86 * Math.abs(Math.cos(age * Math.PI * 4))
      : lerp(1 + droop * (yawn * 0.76 - 0.42), 1.17, wide)
    const gap = Math.max(0, mouth.scale.y - 1)
    mouth.position.y = -42 - 21 * gap
    jaw.position.y = -37 - 15 * gap
    jaw.position.z = 73 - 8 * droop
    jaw.scale.y = 1 + 0.39 * gap
    jaw.scale.x = 1 + 0.19 * gap
  }
}

function face(parent) {
  const head = joint(parent)
  sculpt(
    head,
    blue,
    0,
    22,
    0,
    (x, y, z) => {
      const cheek = Math.exp(-((y + 0.35) ** 2) / 0.12)
      return [x * (112 + 16 * cheek), 96 * y, z * (94 + 14 * cheek) + cheek * 7]
    },
    44,
    32,
  )

  const styleHair = crown(head)
  const mouth = smile(head)
  const ears = [],
    eyes = []
  for (const side of [-1, 1]) {
    eyes.push(eye(head, side))
    ears.push(ear(head, side))
    ball(head, 0x173981, side * 7, -3, 117, 3, 4, 2).rotation.z = 0.41 * side
    const cheek = plain(ball(head, 0xff7aa3, side * 80, -17, 85, 18, 8, 4))
    cheek.rotation.y = side * 0.56
    for (let i = 0; i < 3; i++) {
      ball(head, ice, side * (91 + 6 * (i % 2)), 10 - i * 10, 76 - i * 2, 3.2)
    }
  }
  return {
    head,
    animate(params) {
      const { time, beat, sick, lift, droop } = params
      styleHair(time, beat, droop, lift)
      mouth(params)
      for (const [i, hinge] of ears.entries()) {
        const s = i * 2 - 1
        hinge.rotation.z =
          s *
          (0.07 * Math.sin(time * 4 + s) +
            0.12 * beat -
            0.84 * droop -
            (sick ? 0.48 : 0) +
            0.13 * lift)
        hinge.rotation.y = s * (0.18 + 0.1 * beat + 0.11 * droop)
        eyes[i](params)
      }
    },
  }
}

function torso(root) {
  const chest = joint(root)
  sculpt(
    chest,
    blue,
    0,
    -89,
    -6,
    (x, y, z) => [(76 - 19 * y) * x, 70 * y, (66 - 11 * y) * z],
    28,
    20,
  )
  plain(
    sculpt(
      chest,
      0x75f3ec,
      0,
      -102,
      40,
      (x, y, z) => [(60 - 7 * y) * x, 51 * y, 29 * z],
      24,
      14,
    ),
  )
  // Folded island scarf and a hibiscus clasp.
  tube(
    chest,
    0xf13e39,
    11,
    [-68, -58, 15],
    [-41, -71, 45],
    [8, -84, 62],
    [47, -74, 47],
    [61, -57, 20],
  )
  tube(
    chest,
    0xff733d,
    7,
    [-62, -56, 22],
    [-38, -64, 47],
    [3, -77, 67],
    [47, -69, 52],
  )
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4
    plain(
      ball(
        chest,
        sun,
        40 + Math.sin(a) * 11,
        -76 + Math.cos(a) * 11,
        65,
        7,
        10,
        6,
      ),
    ).rotation.z = -a
  }
  ball(chest, 0xff6f24, 40, -76, 71, 7)

  const tail = joint(root, -48, -115, -53)
  tube(
    tail,
    fin,
    14,
    [0, 0, 0],
    [-33, -21, 0],
    [-82, -22, -6],
    [-109, -5, 0],
    [-118, 24, 13],
  )
  const tip = joint(tail, -118, 19, 12)
  for (const s of [-1, 1]) {
    const lobe = sculpt(
      tip,
      s === -1 ? fin : ice,
      12 * s,
      12,
      0,
      (x, y, z) => [x * (13 - 6 * y) + 7 * s * y, 23 * y, z * 9],
      16,
      10,
    )
    lobe.rotation.z = -s * 0.37
  }
  return { chest, tail, tip }
}

// Tapered links overlap inside the knee to preserve a round silhouette.
function segment(root, color, width, taper) {
  const part = sculpt(
    root,
    color,
    0,
    0,
    0,
    (x, y, z) => [x * (width - taper * y), y, z * (width - taper * y)],
    18,
    12,
  )
  const up = new T.Vector3(0, 1, 0)
  const path = new T.Vector3()
  function set(start, end) {
    path.subVectors(end, start)
    part.position.lerpVectors(start, end, 0.5)
    part.scale.y = path.length() * 0.5 + width * 0.64
    part.quaternion.setFromUnitVectors(up, path.normalize())
  }
  return { part, set }
}

function leg(root, side) {
  const hip = new T.Vector3(),
    knee = new T.Vector3(),
    ankle = new T.Vector3()
  const thigh = segment(root, blue, 29, 4)
  const shin = segment(root, fin, 21, 3)
  const paw = joint(root)
  ball(paw, blue, 0, 1, 0, 36, 20, 37)
  for (let i = -1; i <= 1; i++) {
    const toe = ball(paw, ice, i * 18, -4, 26 - 6 * Math.abs(i), 14, 13, 17)
    toe.rotation.y = 0.3 * i
  }

  function step(body, phase, pace, droop, settle) {
    // During contact the paw travels back exactly 64 units, matching
    // the floor. The return arc starts and ends with that same velocity.
    const cycle = T.MathUtils.euclideanModulo(phase, Math.PI * 2) / Math.PI
    const swing = Math.max(0, cycle - 1)
    const run = pace * (32 - 64 * cycle + 128 * smoothstep(swing, 0, 1))
    const lift = pace * Math.sin(swing * Math.PI) ** 1.5 * (33 - 19 * droop)
    const tilt = -pace * Math.sin(swing * Math.PI * 2) * (0.32 - 0.18 * droop)
    const splay = 45 - 2 * pace + settle * 13
    paw.position.set(
      splay * side + run,
      -179 + lift + Math.abs(tilt) * 8,
      8 - side * (3 + 33 * pace),
    )
    paw.rotation.set(
      lift * 0.007,
      lerp(0.22 * side, 0.87 + 0.09 * side, pace),
      tilt,
    )
    hip.set(side * 42, -115, 0).applyMatrix4(body.matrix)
    ankle.copy(paw.position)
    ankle.x -= 10 * pace
    ankle.y += 5
    knee.lerpVectors(hip, ankle, 0.55)
    knee.y += lift * 0.45
    knee.x += 13 * pace + side * 10 + lift * 0.3
    knee.z += 22
    thigh.set(hip, knee)
    shin.set(knee, ankle)
    return run
  }
  return { step, thigh: thigh.part, shin: shin.part }
}

// Sweep a tapered arm through the shoulder, flexed elbow and palm.
// The frame rotates with the tangent, including the forward reach in Z.
function armSkin(root, side) {
  const radial = 14,
    rings = 20
  const geometry = new T.CylinderGeometry(1, 1, 1, radial, rings, true)
  const { position, normal } = geometry.attributes
  const rest = position.clone()
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const t = rest.getY(i) + 0.5
    const c = new T.Color(t >= 0.85 ? fin : t >= 0.8 ? ice : blue)
    colors.push(c.r, c.g, c.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const arm = add(root, new T.Mesh(geometry, skin), 0, 0, 0)

  function bend(a, b, amount) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z
    const length = Math.hypot(dx, dy)
    const bow = (side * Math.min(96, length * 0.16)) / Math.max(length, 1)
    const bx = side * 16 + dy * bow,
      by = -8 - dx * bow - 10 * amount
    for (let j = 0; j <= rings; j++) {
      const t = 1 - j / rings,
        arc = 4 * t * (1 - t)
      const x = a.x + dx * t + bx * arc,
        y = a.y + dy * t + by * arc
      // The wrist comes in front of the item only at the end of the reach.
      const z = a.z + dz * t ** 4
      const tx = dx + bx * (4 - 8 * t),
        ty = dy + by * (4 - 8 * t),
        tz = dz * 4 * t ** 3
      const xy = Math.hypot(tx, ty),
        len = Math.hypot(xy, tz) || 1
      const nx = xy ? ty / xy : side,
        ny = xy ? -tx / xy : 0
      const radius =
        24 -
        7 * t +
        4 * Math.sin(2 * Math.PI * t) +
        5 * Math.exp(-((t - 0.78) ** 2) / 0.011)
      for (let k = 0; k <= radial; k++) {
        const i = j * (radial + 1) + k
        const u = rest.getX(i),
          v = rest.getZ(i)
        const rx = nx * u + (ny * v * tz) / len
        const ry = ny * u - (nx * v * tz) / len
        const rz = (xy * v) / len
        position.setXYZ(i, x + radius * rx, y + radius * ry, z + radius * rz)
        normal.setXYZ(i, rx, ry, rz)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
    geometry.computeBoundingSphere()
  }
  return { arm, bend }
}

function arm(root, side) {
  const { arm: skin, bend } = armSkin(root, side)
  const shoulder = new T.Vector3(),
    target = new T.Vector3()
  const palm = joint(root)
  ball(palm, blue, 0, 0, 0, 29, 24, 22)
  ball(palm, ice, 0, -4, 18, 16, 12, 6)
  const fingers = joint(palm, 0, 12, 0)
  for (let i = -1; i <= 1; i++) {
    const finger = ball(
      fingers,
      blue,
      i * 18,
      10 - 4 * Math.abs(i),
      1,
      12,
      18,
      13,
    )
    finger.rotation.z = -i * 0.32
    ball(fingers, ice, i * 20, 15 - 4 * Math.abs(i), 11, 7, 9, 4)
  }
  const thumb = joint(palm, -side * 18, 1, 11)
  ball(thumb, blue, -side * 6, 6, 0, 14, 16, 13)
  ball(thumb, ice, -side * 6, 10, 11, 8, 9, 4)
  function move(
    chest,
    run,
    { time, reach, punch, lift, title, droop, pace, sick, age, settle },
  ) {
    shoulder.set(side * 57, -83, 14).applyMatrix4(chest.matrix)
    const wave = title && side === 1
    const active = reach?.side === side
    const hit = !active && punch?.side === side ? punch : null
    const throwAway =
      sick && side === 1 ? Math.sin(Math.PI * smoothstep(age, 0, 0.42)) : 0
    const swing = run / 32
    const phase = Math.sin(3 * time + side)
    const amount = active ? lift : hit ? hit.lift : 0
    if (active || hit) {
      const { x, y } = hit ?? reach
      target.set(x, y, 550 / root.scale.z)
    }
    const x = wave
      ? 139 + phase * 11
      : side * (106 - 9 * droop - 11 * pace) - swing * 26 + throwAway * 42
    const y = wave
      ? -34 + 9 * Math.sin(time * 5)
      : -109 +
        phase * 5 -
        21 * droop +
        8 * swing * swing +
        34 * throwAway -
        8 * settle
    const z = wave ? 96 : 63 - 22 * swing - 31 * side
    palm.position.set(x, y, z).lerp(target, amount)
    const extension = smoothstep(palm.position.distanceTo(shoulder), 700, 1450)
    palm.scale.setScalar(1 + amount * (0.15 + 0.26 * extension))
    const restTilt = wave
      ? -0.49 + Math.sin(time * 5) * 0.46
      : side * 2.87 - 0.5 * swing
    palm.rotation.z = lerp(restTilt, side * 0.39, amount)
    palm.rotation.y =
      side * (wave ? 0.09 : 0.3 - 0.22 * amount) + 0.58 * pace * (1 - amount)
    const grip = smoothstep(amount, 0.58, 1)
    fingers.rotation.x = wave ? -0.12 : 0.39 + 0.37 * grip
    thumb.rotation.z = side * (0.17 + grip * 0.34)
    bend(shoulder, palm.position, amount)
  }
  return { move, skin }
}

export function alien() {
  const root = new T.Group()
  const { head, animate } = face(root)
  const { chest, tail, tip } = torso(root)
  const legs = [leg(root, -1), leg(root, 1)]
  const arms = [arm(root, -1), arm(root, 1)]

  // The hands, ears and gaze share a single reach. On a quick tap the
  // recoil starts at the actual partial extension, never at full length.
  let lastReach, lastLook, lastTime
  function pose(params) {
    const {
      time,
      age,
      walking,
      title,
      sick,
      sleep,
      sleepiness = 0,
      sleepAge = 1,
      stride = 0,
    } = params
    if (params.reach) {
      lastReach = params.reach
      lastLook = params.look
      lastTime = time
    } else if (title || sleep || time < lastTime || time - lastTime >= 0.17) {
      lastReach = null
    }
    const reach = lastReach
    const lift = reach
      ? (reach.lift ?? 1) * (1 - smoothstep(time - lastTime, 0, 0.17))
      : 0
    const look = reach
      ? { x: lift * lastLook.x, y: lerp(0.36, lastLook.y, lift) }
      : params.look
    const settle = sleep ? smoothstep(sleepAge, 0, 0.68) : 0
    const tired = sleep ? 1 : smoothstep(sleepiness, 0, 1)
    const droop = tired * (1 - 0.28 * lift)
    const pace = walking
      ? 1
      : sleep && stride
        ? 1 - smoothstep(sleepAge, 0, 0.3)
        : 0
    const sway = pace * Math.sin(stride)
    const bounce = pace * Math.sin(stride) ** 2
    const beat = pace * Math.sin(2 * stride - 0.6)
    const weight = 1 - 0.65 * droop
    const nod = tired ** 2 * (0.5 + 0.5 * Math.sin(time * 3))
    const breathing = Math.sin(time * 3)

    chest.position.y =
      weight * (9 * bounce + 2 * breathing) - 4 * droop - 21 * settle
    chest.rotation.y = lerp(
      0.04 * breathing,
      0.52 - 0.18 * Math.cos(stride),
      pace,
    )
    chest.rotation.z = 0.048 * sway + (reach ? 0.045 * reach.side * lift : 0)
    chest.updateMatrix()
    tail.position.y = -115 + 0.76 * chest.position.y
    tail.rotation.z = 0.16 * breathing + 0.18 * sway + 0.16 * droop
    tip.rotation.z = 0.24 * Math.sin(4 * time) - 0.29 * beat
    head.position.y =
      weight * lerp(3 * breathing, 7 * Math.sin(stride - 0.42) ** 2, pace) -
      4 * droop -
      6 * nod -
      19 * settle
    head.rotation.y = 0.21 * pace + 0.03 * Math.sin(time * 1.9) + 0.11 * look.x
    head.rotation.x =
      0.113 * droop + 0.08 * nod + 0.17 * settle - 0.08 * look.y * lift
    head.rotation.z = sick
      ? 0.15 * Math.sin(age * 31)
      : 0.026 * breathing + 0.055 * sway * weight + 0.22 * settle
    head.position.x = -66 * Math.sin(head.rotation.y) + 3 * sway + 3 * settle
    const moment = Math.abs((time % 4.3) - 3.9)
    const blink = 1 - smoothstep(moment, 0, 0.116 + 0.2 * droop)
    const motion = {
      ...params,
      look,
      reach,
      lift,
      pace,
      droop,
      settle,
      beat,
      blink,
    }
    animate(motion)
    for (let i = 0; i < 2; i++) {
      const drift = legs[i].step(
        chest,
        stride + Math.PI * i,
        pace,
        droop,
        settle,
      )
      arms[i].move(chest, drift, motion)
    }
  }
  combineParts(root, [
    ...legs.flatMap((l) => [l.thigh, l.shin]),
    ...arms.map((a) => a.skin),
  ])
  return { root: outline(root), pose }
}
