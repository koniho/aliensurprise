import * as T from 'three'
import { batch, block, disk, drum, flower, oval, rod } from './scenery.js'
import {
  butter,
  coral,
  cream,
  dark,
  honey,
  mint,
  plum,
  teal,
  wood,
} from './scenery.js'
import { propHeights } from './route.js'
import { shatter } from './impact.js'

const steel = 0x8fa6d8,
  violet = 0x7d5fd3,
  neon = 0x4dffdf

// Every container is modelled around its own center, so it can crack into
// pieces around the point of impact.
const draw = {
  vase(p) {
    drum(p, teal, 0, -52, 0, 26, 20, 30)
    oval(p, teal, 0, -14, 0, 45, 42, 45)
    oval(p, butter, 0, -12, 0, 46, 9, 46)
    drum(p, teal, 0, 32, 0, 25, 26, 20)
    drum(p, cream, 0, 46, 0, 29, 8)
    for (const [x, y, c] of [
      [-22, 82, coral],
      [2, 100, butter],
      [25, 78, cream],
    ]) {
      rod(p, 0x3ea860, 4, [0, 40, 0], [x * 0.6, 62, 0], [x, y, 0])
      flower(p, x, y, 6, 20, c)
    }
  },
  crate(p) {
    block(p, honey, 0, 0, 0, 108, 98, 84)
    for (const y of [-34, 0, 34]) block(p, 0xd98246, 0, y, 43, 104, 25, 7)
    for (const s of [-1, 1]) block(p, wood, s * 47, 0, 47, 17, 104, 9)
    block(p, wood, 0, 0, 48, 13, 118, 7).rotation.z = 0.86
  },
  box(p) {
    block(p, 0xd99a5b, 0, -5, 0, 112, 86, 82)
    block(p, 0xf0c48a, 0, 6, 42, 22, 64, 3)
    for (const s of [-1, 1])
      block(p, 0xe8b071, s * 43, 44, 0, 52, 6, 84).rotation.z = s * 0.42
    block(p, coral, -32, -25, 42, 26, 20, 3)
  },
  jar(p) {
    drum(p, 0xa8e8ee, 0, -10, 0, 45, 88)
    for (let i = 0; i < 9; i++)
      disk(
        p,
        [0xc97b3d, 0xe59a4f, coral][i % 3],
        ((i * 31) % 58) - 29,
        -40 + Math.floor(i / 3) * 24,
        36,
        14,
        15,
      )
    drum(p, coral, 0, 42, 0, 48, 18)
    oval(p, butter, 0, 58, 0, 13)
  },
  trash(p) {
    drum(p, 0x8ea3b8, 0, -10, 0, 48, 108, 38)
    for (let i = -2; i <= 2; i++) block(p, 0x647b96, i * 17, -10, 43, 6, 88, 6)
    drum(p, 0xb9cbdb, 0, 48, 0, 54, 14)
    rod(p, dark, 5, [-17, 54, 0], [0, 68, 0], [17, 54, 0])
  },
  toybox(p) {
    block(p, violet, 0, -9, 0, 132, 72, 80, 9)
    block(p, butter, 0, 33, 0, 140, 20, 88, 8)
    for (const [i, c] of [coral, mint, honey].entries())
      block(p, c, (i - 1) * 38, -10, 42, 30, 30, 7, 4)
  },
  laundry(p) {
    drum(p, 0xe9bd80, 0, -13, 0, 57, 84, 44)
    for (const y of [-34, -10, 14]) drum(p, wood, 0, y, 0, 55, 6)
    oval(p, coral, -24, 34, 6, 32, 20, 30)
    oval(p, cream, 21, 39, 0, 34, 19, 30)
    oval(p, 0x5aa9ee, 2, 45, 20, 28, 15, 22)
  },
  drawers(p) {
    block(p, 0xe2884a, 0, 0, 0, 116, 134, 78, 6)
    block(p, wood, 0, 66, 0, 126, 14, 88, 5)
    for (const y of [-42, -1, 39]) {
      block(p, honey, 0, y, 41, 100, 33, 8, 4)
      oval(p, cream, 0, y, 49, 8)
    }
  },
  barrel(p) {
    drum(p, wood, 0, 0, 0, 43, 132)
    oval(p, 0xc26a45, 0, 0, 0, 53, 80, 53)
    for (const y of [-38, 38]) drum(p, 0xb9c5d4, 0, y, 0, 52, 11)
    disk(p, dark, 0, 0, 51, 9, 9)
  },
  suitcase(p) {
    block(p, coral, 0, -9, 0, 132, 92, 52, 12)
    for (const s of [-1, 1]) block(p, wood, s * 38, -9, 2, 13, 95, 54, 3)
    rod(p, dark, 6, [-21, 36, 0], [-15, 55, 0], [15, 55, 0], [21, 36, 0])
    disk(p, butter, 0, -4, 28, 17, 6)
    block(p, mint, 58 - 1, -28, 27, 12, 22, 4)
  },
  bookcase(p) {
    block(p, wood, 0, 0, -8, 126, 176, 62, 5)
    for (const y of [-53, 1, 55]) {
      block(p, 0x5d3440, 0, y, 20, 112, 46, 10)
      for (let i = 0; i < 6; i++)
        block(
          p,
          [coral, teal, butter, violet, cream][(i + Math.abs(y)) % 5],
          i * 17 - 42,
          y - 3 - (i % 3) * 3,
          27,
          14,
          40 - (i % 3) * 6,
          18,
        )
    }
  },
  microwave(p) {
    block(p, wood, 0, -45, 0, 118, 60, 74, 5)
    for (const s of [-1, 1]) block(p, honey, s * 28, -45, 38, 50, 46, 7, 3)
    block(p, cream, 0, 28, 0, 126, 82, 74, 9)
    block(p, dark, -16, 28, 38, 74, 56, 6, 5)
    block(p, 0x6fd6e8, -16, 28, 41, 58, 40, 4, 4)
    for (const y of [12, 30, 48]) disk(p, coral, 43, y, 38, 7, 8)
  },
  cooler(p) {
    block(p, 0x3e9fe8, 0, -11, 0, 138, 70, 78, 11)
    block(p, cream, 0, -12, 40, 118, 20, 4)
    block(p, cream, 0, 34, 0, 146, 24, 86, 9)
    rod(p, coral, 6, [-58, 30, 42], [-40, 60, 40], [40, 60, 40], [58, 30, 42])
  },
  gift(p) {
    block(p, 0xff5e98, 0, -8, 0, 104, 86, 80, 5)
    block(p, butter, 0, -8, 0, 20, 88, 83)
    block(p, butter, 0, 34, 0, 111, 13, 87)
    for (const s of [-1, 1])
      oval(p, butter, s * 20, 52, 0, 22, 12, 10).rotation.z = s * 0.5
  },
  locker(p) {
    for (const s of [-1, 1]) {
      block(p, steel, s * 36, 0, 0, 70, 234, 72, 7)
      block(p, 0xb8caf5, s * 36, -4, 37, 56, 208, 6, 4)
      for (const y of [58, 70, 82]) block(p, dark, s * 36, y, 42, 36, 5, 4)
      block(p, coral, s * 14, -8, 43, 8, 34, 8, 3)
    }
    block(p, neon, 0, 112, 30, 130, 8, 20, 3)
  },
  pod(p) {
    drum(p, dark, 0, -74, 0, 50, 26, 62)
    oval(p, 0xb9f7d2, 0, 0, 0, 55, 76, 52)
    oval(p, 0x59d78f, 0, -16, 16, 38, 44, 42)
    for (const y of [-40, 38]) drum(p, violet, 0, y, 0, 53, 13)
    drum(p, violet, 0, 74, 0, 26, 24, 42)
    oval(p, neon, 0, 88, 0, 11)
  },
  canister(p) {
    drum(p, 0xffa63f, 0, 0, 0, 43, 116)
    drum(p, dark, 0, -58, 0, 47, 16)
    drum(p, dark, 0, 52, 0, 47, 14)
    disk(p, cream, 0, 0, 40, 24, 12)
    block(p, coral, 0, 0, 49, 9, 30, 6)
    drum(p, steel, 0, 64, 0, 16, 14)
  },
  tiki(p) {
    block(p, wood, 0, 0, 0, 104, 188, 74, 16)
    for (const s of [-1, 1]) {
      oval(p, cream, s * 25, 42, 38, 20, 23, 9)
      oval(p, dark, s * 25, 39, 45, 10, 12, 7)
      block(p, butter, s * 25, 73, 38, 40, 10, 11, 3).rotation.z = s * 0.25
    }
    oval(p, honey, 0, 8, 41, 14, 24, 14)
    block(p, 0x4a2030, 0, -44, 37, 78, 40, 9, 8)
    for (let i = -2; i <= 2; i++) block(p, cream, i * 15, -35, 42, 11, 18, 7, 2)
    for (let i = -2; i <= 2; i++)
      oval(p, 0x48be77, i * 21, 98, 0, 12, 25, 14).rotation.z = -i * 0.3
  },
}

// What flies out besides the item itself: [kinds, colors, count].
const paper = 0xfffbea,
  leafy = 0x48be77
export const spills = {
  vase: [['shard', 'leaf', 'splat'], [teal, butter, leafy, 0x8a5637]],
  crate: [['plank', 'plank', 'can'], [honey, wood, 0xd98246, coral]],
  box: [['paper', 'plank', 'can'], [0xd99a5b, 0xf0c48a, paper, mint]],
  jar: [['shard', 'can', 'crumb'], [0xc97b3d, 0xe59a4f, 0xa8e8ee, coral]],
  trash: [['can', 'paper', 'crumb', 'splat'], [0x9fdc5a, paper, steel, 0xa9743f]],
  toybox: [['ball', 'crumb', 'plank'], [violet, butter, coral, mint, 0x5aa9ee]],
  laundry: [['cloth', 'cloth', 'plank'], [coral, cream, 0x5aa9ee, violet, butter]],
  drawers: [['cloth', 'plank', 'paper'], [honey, wood, coral, mint, paper]],
  barrel: [['plank', 'splat', 'plank'], [wood, 0xc26a45, 0x9a4bd1]],
  suitcase: [['cloth', 'cloth', 'paper'], [coral, mint, butter, paper, 0x5aa9ee]],
  bookcase: [['paper', 'book', 'plank'], [coral, teal, butter, violet, paper]],
  microwave: [['shard', 'can', 'splat'], [cream, dark, 0x6fd6e8, coral]],
  cooler: [['can', 'shard', 'splat'], [0xbdf3ff, coral, 0x5aa9ee, 0x9be331]],
  gift: [['paper', 'ball', 'cloth'], [0xff5e98, butter, mint, cream]],
  locker: [['plank', 'can', 'cloth'], [steel, 0xb8caf5, coral, neon]],
  pod: [['splat', 'shard', 'splat'], [0x59d78f, neon, violet, 0xb9f7d2]],
  canister: [['splat', 'can', 'shard'], [0xffa63f, dark, neon, coral]],
  tiki: [['plank', 'leaf', 'crumb'], [wood, honey, leafy, cream]],

  window: [['shard', 'shard', 'cloth'], [0xc9f4ff, cream, coral, 0xf88a43]],
  tv: [['shard', 'can', 'crumb'], [0x639abb, dark, mint, butter]],
  wardrobe: [['cloth', 'cloth', 'plank'], [coral, violet, butter, teal, 0xeb9752]],
  sink: [['splat', 'shard', 'can'], [0x7fd8f5, cream, teal, 0xc9f4ff]],
  fridge: [['splat', 'can', 'leaf', 'ball'], [paper, coral, leafy, butter, 0xffa63f]],
  cupboard: [['shard', 'disc', 'can'], [paper, 0x5aa9ee, coral, butter]],
  washer: [['cloth', 'splat', 'cloth'], [0x7fd8f5, coral, cream, violet, mint]],
  bed: [['cloth', 'paper', 'shard'], [0x9286e5, cream, 0xffecb8, 0xc9f4ff]],
  chest: [['book', 'plank', 'cloth'], [coral, teal, butter, wood]],
  lanai: [['shard', 'leaf', 'plank'], [0xc9f4ff, leafy, cream, teal]],
}

const models = {}
export function prop(kind) {
  const model = (models[kind] ??= batch(draw[kind]))
  const height = propHeights[kind]
  const intact = model.clone()
  const root = new T.Group()
  model.pieces ??= shatter(model, { spread: 1.15 * height, size: 0.92, depth: 90 })
  const wreck = model.pieces.instance()
  root.add(intact, wreck.root)
  intact.position.y = height / 2
  return {
    root,
    height,
    // Age counts from the first blow. Before that, the prop stands.
    show(age) {
      intact.visible = age < 0
      wreck.root.visible = !intact.visible
      if (!intact.visible) wreck.pose(age / 0.5, height / 2)
    },
  }
}
