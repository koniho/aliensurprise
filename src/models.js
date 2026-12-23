import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { combineParts, outline } from './cartoon.js'
import { add, mesh, ball, box, tube, star } from './shapes.js'
import { household } from './household.js'

const navy = 0x10143c,
  white = 0xfffaff

export function item(name) {
  const p = new T.Group(),
    silver = 0xbedaff
  switch (name) {
    case 'phone':
      box(p, navy, 0, 0, 0, 49, 83, 13, 8)
      box(p, 0xad51ff, 0, 0, 6, 42, 74, 5, 6)
      box(p, navy, 0, 33, 10, 17, 4, 2)
      star(p, 0xffdb22, 14, 13)
      break
    case 'spoon':
      box(p, 0x536f98, 0, -13, 0, 14, 64, 8)
      box(p, silver, 0, -13, 3, 10, 63, 6)
      ball(p, silver, 0, 21, 0, 21, 27, 10)
      ball(p, 0x829eca, 0, 23, 7, 16, 20, 5)
      ball(p, white, -8, 28, 12, 3, 8, 2)
      p.rotation.z = -0.45
      break
    case 'plate':
      ball(p, white, 0, 0, 0, 42, 42, 10)
      mesh(p, new T.TorusGeometry(35, 3, 10, 48), 0x2083ef, 0, 0, 6)
      ball(p, 0xd4edff, 0, 0, 9, 27, 27, 3)
      break
    case 'cable':
      tube(
        p,
        0x6733b9,
        6,
        [-33, 12, 0],
        [-29, -29, 0],
        [7, -34, 0],
        [29, -5, 0],
        [6, 4, 0],
        [0, -18, 0],
        [34, -28, 0],
        [35, 17, 0],
      )
      for (const s of [-1, 1]) {
        box(p, 0xffbe23, s * 34, 19, 0, 21, 22, 12)
        box(p, silver, s * 34, 34, 0, s === 1 ? 12 : 17, 12, 8, 2)
      }
      break
    case 'lamp': {
      // A tapered lava lamp with wax blobs and a flared metal base.
      const shell = (y, top, bottom, h, color) =>
        mesh(p, new T.CylinderGeometry(top, bottom, h, 32), color, 0, y, 0)
      shell(-38, 14, 23, 13, 0x744cd5)
      shell(-25, 23, 14, 15, 0xa78bff)
      shell(8, 12, 23, 53, 0xff4271)
      shell(39, 10, 13, 10, 0x714cce)
      ball(p, 0xffca29, -5, -11, 19, 10, 9, 5)
      ball(p, 0xffea48, 6, 5, 18, 7, 11, 4)
      ball(p, 0xffca29, -4, 25, 14, 7, 6, 4)
      ball(p, white, -10, 11, 15, 2, 7, 2).rotation.z = -0.2
      p.rotation.z = -0.14
      break
    }
    case 'soap': {
      // A bar with suds along the top edge.
      box(p, 0xe94282, 0, -7, 0, 82, 48, 26, 13)
      box(p, 0xff8bca, 0, -3, 4, 78, 44, 24, 12)
      ball(p, 0xff5197, 0, -4, 15, 23, 12, 3)
      for (const [x, y, r] of [
        [-23, 19, 12],
        [-6, 26, 10],
        [7, 18, 7],
        [22, 32, 6],
      ]) {
        ball(p, 0x74efff, x, y, 11, r)
        ball(p, white, x - r * 0.28, y + r * 0.3, 11 + r * 0.85, r * 0.29)
      }
      p.rotation.z = 0.22
      break
    }
    case 'cleaner': {
      // A tiny robot sprayer with a visor and a chunky trigger.
      box(p, 0x10ccaa, 5, -16, 0, 55, 49, 39, 16)
      box(p, 0x165996, 5, -12, 19, 40, 20, 7, 8)
      for (const x of [-4, 14]) ball(p, 0x81ffff, x, -11, 24, 3, 5, 3)
      box(p, 0x11bdba, 8, 11, 0, 24, 30, 23, 8)
      box(p, 0xff9e21, -14, 20, -2, 8, 25, 10, 4).rotation.z = -0.34
      box(p, 0x5150d4, 1, 32, 0, 50, 19, 23, 8)
      box(p, 0xffaa3b, -27, 32, 0, 14, 17, 17, 4)
      ball(p, 0x99feff, 11, 32, 11, 5, 5, 3)
      p.rotation.z = -0.12
      break
    }
    case 'oil': {
      // A spaceship maintenance oiler, with a long spout and loop handle.
      tube(
        p,
        0xc8344e,
        5,
        [16, 9, -2],
        [36, 14, -2],
        [40, -5, -2],
        [21, -16, -2],
      )
      tube(p, silver, 4, [-5, 7, 0], [-17, 25, 0], [-28, 30, 0], [-41, 30, 0])
      box(p, 0xffb52d, -39, 30, 0, 9, 12, 11, 3)
      ball(p, 0xff4755, -5, -10, 0, 31, 25, 22)
      box(p, 0xc4344e, -5, -31, 0, 53, 10, 28, 5)
      box(p, 0xffb72c, -5, 12, 0, 28, 11, 19, 4)
      ball(p, navy, -5, -13, 22, 8, 9, 3)
      mesh(p, new T.ConeGeometry(7, 13, 16), navy, -5, -3, 22)
      ball(p, white, -8, -13, 25, 2)
      break
    }
    case 'bulb':
      // A lemon-yellow globe with a looped filament and a screw cap.
      box(p, 0xffba27, 0, -15, 0, 31, 26, 23, 10)
      ball(p, 0xffe02f, 0, 13, 0, 31, 32, 27)
      tube(
        p,
        0xdc6520,
        2.6,
        [-6, -13, 15],
        [-11, 11, 28],
        [-4, 8, 29],
        [0, 14, 29],
        [5, 8, 29],
        [11, 11, 28],
        [6, -13, 15],
      )
      ball(p, 0xfff9c6, -13, 28, 20, 6, 10, 3).rotation.z = -0.65
      ball(p, navy, 0, -38, 0, 9, 7, 7)
      for (let j = 0; j < 3; j++)
        box(
          p,
          j === 1 ? 0x7693ca : silver,
          0,
          -22 - 7 * j,
          0,
          32 - 2 * j,
          8,
          22,
          4,
        )
      p.rotation.z = -0.26
      break
    case 'hanger': {
      // The open middle is still easy to grab with a fingertip.
      const coral = 0xff476f
      tube(
        p,
        0x93c5ff,
        3.7,
        [0, 10, -1],
        [0, 20, -1],
        [10, 30, 0],
        [6, 41, 0],
        [-6, 41, 0],
        [-11, 34, 0],
      )
      ball(p, silver, -11, 34, 0, 4)
      const path = new T.CatmullRomCurve3(
        [
          new T.Vector3(-47, -18, 0),
          new T.Vector3(-41, -9, 0),
          new T.Vector3(0, 11, 0),
          new T.Vector3(41, -9, 0),
          new T.Vector3(47, -18, 0),
          new T.Vector3(41, -23, 0),
          new T.Vector3(-41, -23, 0),
        ],
        true,
      )
      mesh(p, new T.TubeGeometry(path, 64, 5.5, 12, true), coral, 0, -4, 0)
      box(p, 0xffba38, 0, 8, 4, 17, 12, 10, 4)
      break
    }
    case 'steamer': {
      // Two stacked bamboo baskets, woven lid and a loop handle.
      const honey = 0xffb54b,
        amber = 0xcf7326
      const basket = add(p, new T.Group(), 0, -4, 0)
      basket.rotation.x = 0.34
      const band = (y, r, h, c) =>
        mesh(basket, new T.CylinderGeometry(r, r, h, 36), c, 0, y, 0)
      for (const y of [-12, 9]) {
        band(y, 39, 18, honey)
        band(y - 9, 41, 5, amber)
        for (const x of [-23, 14])
          box(basket, amber, x, y, Math.sqrt(39 * 39 - x * x), 5, 13, 3, 1)
      }
      band(20, 42, 7, amber)
      band(24, 38, 4, 0xffda77)
      for (let j = -2; j <= 2; j++) {
        const z = j * 11
        box(basket, 0xe99735, 0, 26, z, 2 * Math.sqrt(34 * 34 - z * z), 2, 4, 1)
      }
      tube(
        basket,
        0xa54c25,
        4,
        [-13, 25, 0],
        [-9, 36, 0],
        [9, 36, 0],
        [13, 25, 0],
      )
      break
    }
    case 'pillow': {
      // Puff a gridded box and pull each corner into a pointed pillow seam.
      const grid = new T.BoxGeometry(2, 2, 2, 26, 22, 2)
      grid.deleteAttribute('normal')
      grid.deleteAttribute('uv')
      const cloth = mergeVertices(grid)
      const verts = cloth.attributes.position
      for (let i = 0; i < verts.count; i++) {
        const x = verts.getX(i),
          y = verts.getY(i),
          z = verts.getZ(i)
        const stuffing = Math.max(0, (1 - x * x) * (1 - y * y))
        verts.setXYZ(
          i,
          x * (40 + 5 * y ** 4),
          y * (29 + 5 * x ** 4),
          z * (2 + 16 * Math.sqrt(stuffing)),
        )
      }
      cloth.computeVertexNormals()
      mesh(p, cloth, 0xd997ff, 0, 0, 0)
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          tube(
            p,
            0x8c54cf,
            1.7,
            [43 * x, 31 * y, 4],
            [36 * x, 24 * y, 9],
            [29 * x, 19 * y, 12],
          )
        }
      star(p, 0xffe363, 12, 18)
      p.rotation.z = 0.15
      break
    }
    case 'banana':
      tube(
        p,
        0xffdc09,
        14,
        [-38, 3, 0],
        [-16, -16, 0],
        [10, -15, 0],
        [30, 4, 0],
        [35, 28, 0],
      )
      ball(p, 0xffdc09, 35, 27, 0, 14, 8, 14)
      box(p, 0xeeb117, 35, 32, 0, 13, 18, 12, 4)
      ball(p, 0x734120, 35, 41, 0, 8, 4, 7)
      ball(p, 0xffdc09, -38, 3, 0, 14)
      ball(p, 0x734120, -46, 11, 4, 5)
      break
    case 'broccoli':
      box(p, 0x93d52c, 0, -17, 0, 26, 48, 20)
      for (let j = 0; j < 7; j++)
        ball(
          p,
          j % 2 ? 0x39af2c : 0x178931,
          24 * Math.sin(j * 2),
          15 + Math.cos(j * 2) * 14,
          j,
          19,
        )
      break
    case 'chicken':
      box(p, white, 0, -24, 0, 16, 45, 14)
      for (const s of [-1, 1]) ball(p, white, s * 8, -40, 0, 10)
      ball(p, 0xd66314, 0, 13, 0, 30, 34, 24)
      ball(p, 0xffad48, -12, 24, 20, 7, 11, 4)
      p.rotation.z = -0.55
      break
    case 'water':
    case 'milk':
      box(p, name === 'milk' ? white : 0x43cfff, 0, -5, 0, 52, 61, 36)
      box(p, 0x246acf, 0, 20, 0, 58, 11, 42)
      box(p, 0xff4776, 10, 34, 0, 8, 28, 7).rotation.z = -0.32
      ball(p, name === 'milk' ? 0x246acf : white, 0, -6, 19, 10, 14, 4)
      break
    default:
      household(p, name)
  }
  combineParts(p)
  return outline(p, true)
}
