import * as T from 'three'
import { extrusion, mesh, ball, box, tube, star } from './shapes.js'

const ink = 0x18234a,
  white = 0xfffcf0,
  aqua = 0x17dcca,
  yellow = 0xffcf29,
  coral = 0xff4459,
  blue = 0x357afc,
  purple = 0x9450ec
function ring(p, c, x, y, z, r, t) {
  return mesh(p, new T.TorusGeometry(r, t, 10, 36), c, x, y, z)
}
function disc(p, c, x, y, z, r, d = 6) {
  const rim = Math.min(1.5, d * 0.28)
  const shape = new T.Shape()
  shape.absarc(0, 0, r - rim, 0, Math.PI * 2, false)
  return mesh(p, extrusion(shape, d - 2 * rim, rim), c, x, y, z - d / 2 + rim)
}
function panel(p, c, coords, depth = 6, bevel = 2) {
  const shape = new T.Shape(coords.map(([x, y]) => new T.Vector2(x, y)))
  shape.closePath()
  return mesh(p, extrusion(shape, depth, bevel), c, 0, 0, -depth / 2)
}

export function household(p, name) {
  switch (name) {
    case 'flipFlop': {
      const sole = new T.Shape()
      sole.moveTo(-17, -24)
      sole.bezierCurveTo(-18, 1, -35, 39, -3, 43)
      sole.bezierCurveTo(36, 49, 16, -2, 18, -24)
      sole.bezierCurveTo(20, -50, -17, -50, -17, -24)
      mesh(p, extrusion(sole, 6, 2.5, 3), 0xff8344, 0, 0, -6)
      tube(
        p,
        aqua,
        5,
        [-18, -7, 5],
        [-14, 7, 12],
        [0, 19, 12],
        [14, 7, 12],
        [18, -7, 5],
      )
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4
        ball(p, white, 6 * Math.cos(a), 18 + 6 * Math.sin(a), 17, 5, 5, 3)
      }
      ball(p, yellow, 0, 18, 20, 4)
      p.rotation.z = -0.32
      break
    }
    case 'ukulele':
      ball(p, 0xff8728, 0, -25, 0, 22, 21, 9)
      ball(p, 0xff9d39, 0, -5, 0, 16, 14, 9)
      box(p, 0x90402d, 0, 18, 0, 11, 49, 10, 3)
      box(p, 0xf08734, 0, 40, 0, 16, 17, 10, 4)
      for (const x of [-10, 10])
        for (const y of [36, 44]) ball(p, white, x, y, 0, 3)
      disc(p, ink, 0, -14, 8, 9)
      ring(p, yellow, 0, -14, 11, 9, 2)
      box(p, 0x8d372a, 0, -32, 10, 18, 5, 4, 2)
      for (const x of [-2, 2]) box(p, white, x, 3, 13, 1.3, 68, 1, 0.5)
      p.rotation.z = -0.47
      break
    case 'toyCar':
      box(p, coral, 0, -5, 0, 88, 31, 35, 11)
      box(p, coral, -6, 12, 0, 56, 33, 31, 12)
      for (const x of [-17, 5]) box(p, 0x7deaff, x, 16, 16, 17, 16, 4, 4)
      for (const x of [-26, 26]) {
        disc(p, ink, x, -18, 16, 13, 11)
        disc(p, white, x, -18, 23, 7)
      }
      ball(p, yellow, 37, 0, 17, 6, 5, 3)
      p.rotation.x = 0.14
      break
    case 'clock':
      for (const s of [-1, 1]) {
        box(p, ink, 21 * s, -31, -3, 10, 19, 9, 4).rotation.z = 0.5 * s
        ball(p, coral, 23 * s, 30, -3, 17, 10, 11).rotation.z = -0.65 * s
      }
      disc(p, coral, 0, -2, 0, 33, 20)
      disc(p, white, 0, -2, 12, 27)
      for (let j = 0; j < 4; j++)
        ball(
          p,
          ink,
          21 * Math.cos((j * Math.PI) / 2),
          -2 + 21 * Math.sin((j * Math.PI) / 2),
          15,
          2.7,
        )
      tube(p, ink, 2.8, [-11, 8, 18], [0, -2, 18], [12, 10, 18])
      ball(p, coral, 0, -2, 20, 4)
      break
    case 'duck':
      ball(p, yellow, 0, -13, 0, 36, 23, 21)
      ball(p, yellow, -27, -3, 0, 15, 10, 11).rotation.z = -0.52
      ball(p, 0xff9c1c, -8, -10, 17, 21, 12, 8).rotation.z = -0.22
      ball(p, 0xffdc30, 12, 15, 0, 22, 22, 21)
      ball(p, 0xff7720, 33, 10, 8, 13, 7, 11)
      ball(p, ink, 18, 21, 19, 4.5, 6, 3)
      ball(p, white, 17, 23, 22, 1.8)
      break
    case 'cap':
      ball(p, blue, -6, 2, 0, 34, 27, 28)
      ball(p, coral, -6, 29, 0, 6, 4, 6)
      box(p, 0x2343bb, -6, -12, 0, 69, 15, 51, 7)
      ball(p, coral, 17, -18, 22, 30, 7, 25).rotation.z = -0.14
      star(p, yellow, 7, 28).position.y = 6
      p.rotation.z = -0.15
      break
    case 'headphones':
      tube(
        p,
        purple,
        7,
        [-34, -11, 0],
        [-31, 20, 0],
        [-14, 35, 0],
        [14, 35, 0],
        [31, 20, 0],
        [34, -11, 0],
      )
      for (const s of [-1, 1]) {
        box(p, 0x3d286e, s * 23, -15, 0, 18, 44, 24, 8).rotation.z = -s * 0.12
        ball(p, aqua, s * 35, -14, 0, 10, 19, 15)
        box(p, white, s * 39, -9, 13, 5, 10, 4, 2)
      }
      break
    case 'camera':
      box(p, 0x39568e, 0, -4, 0, 78, 50, 27, 8)
      box(p, aqua, 0, 11, 1, 79, 21, 30, 5)
      box(p, coral, -24, 24, 0, 15, 7, 15, 3)
      box(p, ink, 5, 22, 0, 23, 16, 18, 5)
      disc(p, white, 4, -5, 17, 22, 12)
      disc(p, ink, 4, -5, 24, 17)
      disc(p, blue, 4, -5, 28, 11)
      ball(p, white, 0, 0, 33, 4)
      box(p, white, 26, 12, 17, 13, 8, 3, 2)
      break
    case 'sock':
      tube(p, 0xf67abc, 15, [9, 30, 0], [9, -4, 0], [7, -19, 0], [-24, -24, 0])
      box(p, white, 9, 34, 0, 38, 14, 33, 5)
      box(p, blue, 9, 20, 0, 32, 7, 32, 3)
      ball(p, 0x7960f8, -24, -24, 0, 15, 15, 15)
      ball(p, 0xc53b9c, 9, -20, 0, 15)
      p.rotation.z = 0.16
      break
    case 'key':
      ring(p, yellow, 0, 24, 0, 17, 7)
      box(p, yellow, 0, -17, 0, 12, 53, 10, 4)
      for (const y of [-37, -22]) box(p, yellow, 8, y, 0, 19, 10, 10, 2)
      ball(p, white, -13, 34, 6, 3, 5, 2)
      p.rotation.z = -0.66
      break
    case 'book':
      box(p, 0x6b2fb5, 0, 0, -8, 59, 73, 6, 3)
      box(p, 0xffefb8, 0, 0, 0, 54, 65, 14, 5)
      box(p, coral, 13, -28, 2, 10, 32, 3, 1)
      box(p, 0xad56f6, -1, 1, 10, 59, 71, 6, 3)
      box(p, 0x6228a5, -25, 0, 2, 12, 73, 24, 6)
      star(p, yellow, 12, 15).position.set(4, 6, 15)
      box(p, white, 4, -18, 15, 24, 3, 3, 1)
      p.rotation.set(0.21, -0.3, 0.2)
      break
    case 'sunglasses':
      box(p, 0xff733f, 0, 6, 0, 94, 9, 9, 4)
      for (const s of [-1, 1]) {
        disc(p, ink, 23 * s, -2, 0, 19)
        ring(p, 0xffc526, 23 * s, -2, 3, 19, 4)
        box(p, 0x6bcaf8, 23 * s - 3, 1, 5, 5, 19, 3, 1.5).rotation.z = -0.55
        box(p, white, 23 * s + 5, 3, 5, 3, 10, 3, 1).rotation.z = -0.55
      }
      p.rotation.z = -0.16
      break
    case 'toothbrush':
      box(p, aqua, -4, -14, 0, 14, 60, 13, 6)
      box(p, 0x0b96c1, -4, -20, 7, 7, 29, 4, 2)
      box(p, aqua, -4, 28, 0, 11, 36, 12, 5)
      for (let i = 0; i < 4; i++)
        box(p, i % 2 ? white : 0x92e9ff, 8, 20 + 7 * i, 0, 17, 7, 14, 2)
      ball(p, 0xff72ae, 17, 35, 0, 5, 11, 6)
      p.rotation.z = -0.58
      break
    case 'flashlight':
      box(p, yellow, 0, -12, 0, 24, 62, 21, 9)
      box(p, 0x234883, 0, -35, 0, 29, 13, 23, 4)
      box(p, coral, 0, -4, 13, 11, 14, 7, 4)
      mesh(p, new T.CylinderGeometry(23, 12, 23, 24), blue, 0, 18, 0)
      mesh(p, new T.CylinderGeometry(25, 25, 12, 28), ink, 0, 32, 0)
      ball(p, 0xfffaac, 0, 39, 0, 23, 4, 23)
      p.rotation.set(0.46, -0.16, -0.58)
      break
    case 'rocket':
      panel(
        p,
        coral,
        [
          [-28, -33],
          [-25, -11],
          [0, 9],
          [25, -11],
          [28, -33],
          [0, -21],
        ],
        10,
      )
      ball(p, white, 0, 4, 0, 18, 34, 17)
      mesh(p, new T.ConeGeometry(16, 25, 32), coral, 0, 32, 0)
      disc(p, 0x138dca, 0, 8, 17, 10)
      ring(p, blue, 0, 8, 20, 10, 2)
      ball(p, white, -3, 11, 21, 3)
      box(p, ink, 0, -26, 0, 21, 9, 18, 3)
      ball(p, 0xffac16, 0, -37, 0, 7, 12, 6)
      p.rotation.z = -0.44
      break
    default:
      throw new Error(`Unknown snack: ${name}`)
  }
}
