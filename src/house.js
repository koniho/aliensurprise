import * as T from 'three'
import {
  batch,
  block,
  oval,
  drum,
  disk,
  group,
  flower,
  plant,
  leaf,
  rod,
  wood,
  honey,
  butter,
  teal,
  cream,
  coral,
  mint,
  plum,
  dark,
} from './scenery.js'
import { add } from './shapes.js'
import { BREAK_TIME, FLOOR } from './motion.js'
import { sizes } from './catalog.js'
import { CAMERA_Z, BAY, rooms, routes } from './route.js'
import { createMess } from './mess.js'
import { prop } from './props.js'

const WALL = -570
const smooth = T.MathUtils.smoothstep

function palm(parent, x, y, z, scale) {
  const p = group(parent, x, y, z)
  p.scale.setScalar(scale)
  rod(p, 0xa2593e, 17, [0, 0, 0], [-55, 212, 0], [-42, 399, 0], [0, 508, 0])
  for (let i = 0; i < 11; i++) {
    const a = (2 * Math.PI * i) / 11
    const frond = group(p, 0, 490, 0)
    frond.rotation.y = a
    for (let j = 0; j < 9; j++) {
      const t = j / 8
      const yy = 109 * Math.sin(2.8 * t) - t * 96
      const o = leaf(
        frond,
        i % 2 ? 0x279268 : 0x4ab455,
        t * 195,
        yy,
        0,
        17 + t * 14,
        85,
        15,
        4,
      )
      o.rotation.z = -0.62 - t * 1.87
      o.rotation.y = -0.3
    }
  }
  for (let j = 0; j < 3; j++)
    oval(p, 0x87502d, j * 23 - 26, 485 - (j % 2) * 18, 14, 23)
}

const ISLAND_SPAN = 1430

function horizon(p) {
  // The ocean, islands and clouds sit far behind real openings in the wall.
  block(p, 0x6cd5fb, 0, 560, -2450, 30000, 4800, 32)
  block(p, 0x19c6d7, 0, 60, -1740, 27000, 580, 30)
}

// A single tile of hills, clouds, palms and glints on the water.
// Clones share the buffers and are culled independently by the camera.
function coast(p) {
  oval(p, 0x5ab99f, 0, 322, -2050, 550, 172, 240)
  oval(p, 0x479da3, 291, 330, -2030, 330, 231, 200)
  oval(p, 0x57bb78, 180, 321, -1918, 490, 115, 140)
  for (let j = 0; j < 4; j++)
    oval(
      p,
      0xfffdee,
      j * 101,
      781 + (j % 2) * 37,
      -2100,
      135,
      64 + (j % 3) * 23,
      100,
    )
  for (let j = 0; j < 9; j++)
    oval(
      p,
      0xbcffff,
      (j * 349) % 1400,
      144 + ((j * 43) % 197),
      -1610,
      42 + (j % 3) * 18,
      5,
      4,
    )
  oval(p, 0xffdc86, 0, 63, -1510, 950, 98, 115)
  palm(p, 219, 88, -1370, 1.04)
  palm(p, 590, 88, -1150, 0.84)
}

const isWindow = (kind) => ['window', 'bed', 'sink', 'lanai'].includes(kind)
function walls(p, i) {
  const { kind } = rooms[i]
  const glass = isWindow(kind)
  const kitchen = i >= 3 && i < 6
  // Contact shadows and a woven mat sit just above the planks.
  if (!glass || kind === 'sink') oval(p, 0xb45c44, 4, 56, -345, 177, 1, 137)
  if (kind === 'window' || kind === 'bed') {
    oval(p, 0xb46544, 0, 56, -290, 178, 1, 146)
    oval(p, butter, 0, 57, -155, 167, 1, 108)
    oval(p, i === 9 ? 0xc87899 : 0xe97450, 0, 58, -155, 151, 0.9, 93)
    oval(p, 0xffc974, 0, 59, -155, 121, 0.9, 72)
  }
  if (i % 3 === 0) oval(p, 0xb36145, -169, 58, -220, 64, 1, 60)
  const wallpaper = [0xffdd99, 0xffedb7, 0xade2cd, 0xffddba][Math.floor(i / 3)]
  const sill = kind === 'lanai' ? 100 : kind === 'sink' ? 330 : 276
  if (glass) {
    block(p, wallpaper, 0, sill / 2, WALL, BAY + 1, sill, 28)
    block(p, wallpaper, 0, 990, WALL, BAY + 1, 520, 28)
    for (const s of [-1, 1])
      block(p, wallpaper, 165 * s, 425, WALL, 31, 650, 28)
  } else {
    block(p, wallpaper, 0, 566, WALL, BAY + 1, 1120, 28)
    for (let k = -2; k <= 2; k++)
      block(p, kitchen ? 0xffd299 : 0xf9b377, k * 62, 445, WALL + 15, 3, 745, 3)
  }
  block(p, wood, 0, 87, WALL + 32, BAY + 1, 64, 49)
  block(p, honey, 0, 122, WALL + 43, BAY + 1, 12, 44)
  block(p, wood, 0, 814, WALL + 30, BAY + 1, 66, 70)
  block(p, honey, 0, 772, WALL + 33, BAY + 1, 15, 80)
  if (i % 3 === 0) {
    block(p, wood, -175, 440, WALL + 62, 21, 870, 112)
    block(p, 0xe59555, -172, 440, WALL + 113, 12, 870, 18)
  }
  if (kitchen && !glass) {
    for (let a = -3; a <= 3; a++)
      for (let b = 0; b < 3; b++)
        block(
          p,
          (a + b) % 2 === 0 ? 0x98e3d8 : 0xc6f3e2,
          a * 51,
          281 + b * 52,
          WALL + 21,
          49,
          50,
          5,
        )
  }
}

const flooring = [
  { timber: [0xe28b4e, 0xed9f59, 0xf4aa63, 0xe89254], gap: 0x995441, knot: 0xd08049 },
  { timber: [0xeec98d, 0xf6d9a0, 0xf9e2b0, 0xf0cf96], gap: 0xb98650, knot: 0xdcb377 },
  { timber: [0x6d86c4, 0x7b95d2, 0x87a2dd, 0x738dca], gap: 0x34457c, knot: 0x5bfaff },
]
function floor(p, level) {
  const { timber, gap, knot } = flooring[level]
  block(p, gap, 0, FLOOR - 21, -110, BAY + 2, 35, 1000)
  for (let j = 0; j < 10; j++) {
    const z = -521 + j * 100
    const joint = (((j + 1) * 139) % 285) + 30
    block(
      p,
      timber[j % 4],
      (joint - BAY) / 2,
      FLOOR - 5,
      z,
      joint - 2.5,
      10,
      97,
    )
    block(
      p,
      timber[(j + 1) % 4],
      joint / 2,
      FLOOR - 5,
      z,
      BAY - joint - 2.5,
      10,
      97,
    )
    if (j % 2 === 0) oval(p, knot, -104, FLOOR + 0.15, z, 40, 0.3, 4)
  }
}

function casement(p, kind) {
  const sill = kind === 'lanai' ? 100 : kind === 'sink' ? 330 : 276
  const mid = (sill + 730) / 2
  for (const s of [-1, 1]) {
    block(p, wood, 150 * s, mid, -538, 24, 750 - sill, 58, 5)
    block(p, cream, 138 * s, mid, -517, 16, 735 - sill, 25, 4)
  }
  block(p, cream, 0, 618, -522, 286, 13, 20, 3)
  block(p, wood, 0, sill - 5, -520, 344, 32, 104, 7)
  block(p, honey, 0, sill + 8, -519, 348, 14, 108, 6)
  block(p, wood, 0, 726, -535, 328, 21, 51, 5)
  if (kind === 'lanai') {
    // Porch railing and a striped longboard tucked beside the patio doors.
    for (let j = -3; j <= 3; j++)
      block(p, cream, j * 50, 154, -638, 13, 222, 19, 3)
    block(p, honey, 0, 264, -634, 368, 22, 28, 6)
    const board = group(p, -129, 305, -362)
    board.rotation.z = -0.12
    oval(board, teal, 0, 0, 0, 52, 251, 22)
    oval(board, mint, 0, 0, 11, 45, 241, 14)
    oval(board, cream, 0, 0, 24, 6, 218, 5)
    for (const y of [-64, -93])
      block(board, coral, 0, y, 27, 90, 18, 6, 3).rotation.z = 0.24
    flower(board, 0, 89, 29, 27, coral)
    return
  }
  const fabric = kind === 'bed' ? 0x9873e8 : kind === 'sink' ? teal : coral
  rod(p, wood, 7, [-172, 745, -451], [0, 745, -451], [172, 745, -451])
  for (let j = -3; j <= 3; j++) {
    const x = j * 44
    block(p, fabric, x, 706, -456, 51, 80, 34, 16)
    oval(p, fabric, x, 676, -456, 26, 28, 18)
    if (j % 2 === 0) flower(p, x, 690, -433, 12)
  }
  for (const s of [-1, 1]) {
    oval(p, butter, 171 * s, 745, -450, 12)
    if (kind === 'sink') continue
    const cloth = group(p, s * 137, 586, -466)
    oval(cloth, fabric, 0, 0, 0, 33, 144, 22).rotation.z = 0.16 * s
    oval(cloth, fabric, 10 * s, -162, 0, 34, 104, 23).rotation.z = -s * 0.15
    oval(cloth, butter, 14 * s, -96, 3, 32, 15, 25)
    for (let k = 0; k < 3; k++)
      flower(cloth, -s * (5 - k * 9), 72 - k * 60, 23, 11)
  }
}

function sofa(p, i) {
  const color = i === 0 ? 0xf88a43 : teal
  for (const s of [-1, 1]) {
    block(p, wood, 112 * s, 81, -320, 29, 55, 34, 4)
    block(p, color, 73 * s, 195, -435, 157, 191, 83, 26)
    block(p, color, 128 * s, 167, -360, 59, 127, 189, 24)
  }
  block(p, color, 0, 126, -341, 275, 78, 150, 24)
  block(p, i === 0 ? 0xffb348 : mint, 0, 170, -326, 234, 45, 136, 17)
  for (const s of [-1, 1]) {
    const pillow = group(p, 85 * s, 234, -352)
    pillow.rotation.z = -s * 0.27
    block(pillow, i === 0 ? teal : 0xff8455, 0, 0, 0, 86, 91, 37, 18)
    flower(pillow, 0, 0, 20, 31, cream)
  }
}

function base(p, x, w, c = teal) {
  block(p, wood, x, 152, -438, w, 190, 204, 10)
  for (const s of [-1, 1]) {
    block(p, c, x + s * w * 0.246, 151, -334, w * 0.48, 162, 20, 7)
    oval(p, butter, x + 25 * s, 212, -314, 11)
  }
  block(p, cream, x, 258, -427, w + 9, 32, 230, 9)
}

function clock(p, x, y, z) {
  disk(p, coral, x, y, z, 54, 20)
  disk(p, cream, x, y, z + 13, 46, 7)
  rod(
    p,
    plum,
    4,
    [x - 19, y + 14, z + 24],
    [x, y, z + 24],
    [x + 17, y + 27, z + 24],
  )
  for (let i = 0; i < 12; i++)
    oval(
      p,
      wood,
      x + 37 * Math.cos((i * Math.PI) / 6),
      y + 37 * Math.sin((i * Math.PI) / 6),
      z + 18,
      3,
    )
}

function cabinet(p, kind) {
  const fridge = kind === 'fridge',
    wardrobe = kind === 'wardrobe'
  const c = fridge ? mint : wardrobe ? 0xeb9752 : coral
  const { y, z } = rooms.find((o) => o.kind === kind)
  const high = kind === 'cupboard'
  const h = high ? 199 : fridge ? 313 : 364
  if (high) {
    base(p, 0, BAY - 11)
    oval(p, coral, -54, 310, -414, 52, 44, 52)
    drum(p, plum, -54, 350, -414, 33, 8)
    oval(p, wood, -54, 361, -414, 11)
    rod(
      p,
      plum,
      6,
      [-91, 320, -411],
      [-83, 392, -413],
      [-25, 390, -413],
      [-16, 326, -412],
    )
    drum(p, cream, 78, 305, -410, 24, 59, 20)
    for (let i = 0; i < 3; i++) {
      rod(
        p,
        wood,
        5,
        [78, 320, -410],
        [76 + i * 8, 349, -410],
        [43 + i * 34, 380, -410],
      )
      oval(p, honey, 43 + i * 34, 383, -410, 10, 19, 7)
    }
  } else {
    block(p, c, 0, 359, z - 100, 286, 602, 196, fridge ? 29 : 9)
    if (fridge) {
      block(p, mint, 0, 163, z + 8, 279, 196, 34, 15)
      block(p, cream, -70, 232, z + 34, 91, 16, 24, 7)
      plant(p, -60, 660, z - 87, 0.43, butter)
    } else {
      for (const y of [117, 201]) {
        block(p, 0xc86f3f, 0, y, z + 7, 272, 77, 31, 9)
        for (const s of [-1, 1]) oval(p, butter, s * 56, y, z + 30, 10)
      }
      block(p, wood, 0, 662, z - 93, 306, 34, 219, 10)
      oval(p, butter, 28, 693, z - 78, 76, 12, 58)
      drum(p, honey, 28, 709, z - 78, 39, 41, 48)
      block(p, coral, 28, 702, z - 35, 78, 16, 10, 4)
    }
  }
  block(p, wood, 0, y, z - 62, 288, h + 22, 115, 9)
  block(p, 0x462e49, 0, y, z - 40, 267, h - 10, 80, 5)
  for (const s of [-1, 1]) block(p, c, 136 * s, y, z + 3, 15, h + 14, 25, 4)
}

function television(p) {
  base(p, 0, 312, 0xf18e53)
  const c = mint
  for (const s of [-1, 1]) {
    block(p, wood, s * 92, 281, -397, 24, 33, 74, 6).rotation.z = -s * 0.2
    rod(p, plum, 5, [0, 460, -408], [43 * s, 537, -408], [81 * s, 617, -408])
    oval(p, cream, s * 81, 617, -408, 11)
  }
  block(p, c, 0, 390, -420, 292, 205, 175, 29)
  block(p, dark, -18, 393, -325, 223, 169, 36, 27)
  block(p, 0x163353, -17, 393, -305, 193, 147, 18, 22)
  for (const y of [385, 441]) {
    disk(p, wood, 116, y, -323, 20, 26)
    disk(p, cream, 116, y, -306, 12, 13)
  }
  for (let j = 0; j < 3; j++)
    block(p, teal, 115, 322 + j * 12, -325, 30, 6, 20, 2)
  oval(p, dark, 0, 492, -409, 45, 22, 32)
  clock(p, 12, 671, -521)
}

function washer(p) {
  block(p, cream, 0, 291, -407, 300, 463, 193, 26)
  block(p, teal, 0, 143, -309, 273, 128, 21, 9)
  block(p, mint, 0, 476, -310, 282, 59, 20, 9)
  for (let i = 0; i < 3; i++)
    disk(p, [coral, butter, dark][i], -103 + 48 * i, 477, -291, 14, 21)
  block(p, plum, 84, 477, -293, 63, 24, 18, 8)
  disk(p, dark, 0, 343, -312, 108, 41)
  disk(p, 0x224064, 0, 343, -293, 91, 21)
  for (let i = 0; i < 3; i++)
    block(
      p,
      [coral, cream, butter][i],
      8 * i - 45,
      544 + i * 36,
      -392,
      154,
      35,
      141,
      13,
    )
  plant(p, 95, 524, -410, 0.51, teal)
}

function chest(p) {
  for (const s of [-1, 1]) {
    block(p, wood, 106 * s, 92, -391, 38, 76, 114, 6)
    block(p, honey, 108 * s, 203, -383, 55, 160, 174, 12)
  }
  block(p, 0x523849, 0, 291, -421, 276, 61, 184, 7)
  block(p, teal, 0, 202, -330, 312, 180, 98, 14)
  block(p, mint, 0, 204, -273, 274, 144, 18, 9)
  for (const s of [-1, 1]) flower(p, 88 * s, 205, -258, 31, cream)
  block(p, wood, 0, 531, -476, 318, 16, 128, 5)
  for (let j = 0; j < 6; j++) {
    const h = 70 + ((j * 17) % 51)
    block(
      p,
      [mint, coral, cream][j % 3],
      -127 + j * 30,
      539 + h / 2,
      -484,
      29,
      h,
      82,
      4,
    )
  }
  plant(p, 93, 540, -473, 0.59, butter)
}

function interior(p, i) {
  const { kind } = rooms[i]
  if (isWindow(kind)) casement(p, kind)
  switch (kind) {
    case 'lanai':
      break
    case 'window':
      sofa(p, i)
      break
    case 'sink':
      base(p, 0, BAY - 10)
      oval(p, dark, 0, 275, -414, 84, 4, 44)
      rod(
        p,
        0xadccda,
        9,
        [-40, 274, -478],
        [-40, 366, -477],
        [1, 375, -463],
        [9, 354, -426],
      )
      plant(p, 120, 274, -390, 0.38, coral)
      break
    case 'bed':
      block(p, wood, 0, 110, -410, 351, 102, 257, 4)
      block(p, cream, 0, 173, -410, 350, 80, 250, 24)
      block(p, 0x9286e5, 37, 176, -391, 275, 92, 250, 25)
      block(p, 0xffecb8, -99, 229, -396, 115, 71, 135, 28)
      for (let j = 0; j < 3; j++) flower(p, -47 + j * 86, 181, -260, 25)
      break
    case 'tv':
      television(p)
      break
    case 'washer':
      washer(p)
      break
    case 'chest':
      chest(p)
      break
    default:
      cabinet(p, kind)
  }
  if (i % 3 === 0) plant(p, -164, 55, -230, 0.88, i === 6 ? mint : coral)
}

// Hinges live in the same coordinate system as the spawn anchors.
function movingParts(parent, slot) {
  const { kind, y, z } = slot
  if (kind === 'lanai') {
    const sliders = [-1, 1].map((s) =>
      add(
        parent,
        batch((p) => {
          for (const edge of [-1, 1])
            block(p, cream, 66 * edge, 0, 0, 13, 588, 19, 3)
          for (const edge of [-1, 1])
            block(p, teal, 0, 279 * edge, 0, 142, 28, 19, 4)
          block(p, honey, -s * 54, -17, 7, 11, 74, 21, 5)
        }),
        s * 71,
        y,
        z,
      ),
    )
    return (t) =>
      sliders.forEach((slider, i) => {
        slider.position.x = (i * 2 - 1) * (71 + 61 * t)
      })
  }
  if (kind === 'chest') {
    const lid = add(
      parent,
      batch((p) => {
        block(p, coral, 0, 0, 99, 318, 77, 211, 19)
        block(p, butter, 0, -21, 207, 49, 62, 19, 6)
        disk(p, wood, 0, -18, 218, 11, 10)
        for (const s of [-1, 1])
          block(p, butter, 108 * s, 0, 99, 23, 80, 216, 9)
      }),
      0,
      322,
      -474,
    )
    return (t) => {
      lid.rotation.x = -1.82 * t
    }
  }
  if (kind === 'tv') {
    const screen = add(
      parent,
      batch((p) => {
        block(p, 0x639abb, 0, 0, 0, 188, 142, 22, 20)
        oval(p, 0x7dd7e3, 0, 0, 6, 87, 66, 16)
        oval(p, cream, -42, 33, 18, 21, 6, 3).rotation.z = 0.45
        for (const s of [-1, 1]) oval(p, dark, s * 23, 1, 22, 7, 14, 4)
        rod(p, plum, 4, [-13, -15, 22], [0, -23, 22], [13, -15, 22])
      }),
      -17,
      y,
      -290,
    )
    return (t) => {
      screen.scale.y = 1 - 0.985 * t
    }
  }
  if (kind === 'washer' || kind === 'fridge') {
    const fridge = kind === 'fridge'
    const door = add(
      parent,
      batch((p) => {
        if (fridge) {
          block(p, mint, 133, 0, 0, 275, 329, 47, 24)
          block(p, cream, 244, 0, 33, 18, 129, 32, 8)
          block(p, 0xfff3d2, 101, 47, 27, 99, 123, 9, 3).rotation.z = -0.16
          flower(p, 99, 42, 36, 31, coral)
          disk(p, butter, 101, 106, 38, 13, 10)
          disk(p, coral, 181, -53, 33, 16, 14)
        } else {
          disk(p, mint, 105, 0, 0, 109, 32)
          disk(p, 0x4486b0, 105, 0, 20, 89, 23)
          oval(p, 0x74d6e5, 105, 0, 31, 76, 76, 18)
          oval(p, cream, 73, 42, 48, 25, 7, 4).rotation.z = 0.71
          block(p, dark, 201, 0, 34, 14, 54, 24, 7)
        }
      }),
      fridge ? -133 : -105,
      y,
      z + 25,
    )
    return (t) => {
      door.rotation.y = -t * 1.64
    }
  }
  const window = isWindow(kind)
  const high = kind === 'cupboard'
  const h = window ? (kind === 'sink' ? 269 : 323) : high ? 198 : 353
  const doors = [-1, 1].map((s) =>
    add(
      parent,
      batch((p) => {
        const x = -s * 66
        if (window) {
          block(p, cream, -s * 129, 0, 0, 12, h, 16, 3)
          for (const v of [-1, 1])
            block(p, cream, x, (v * h) / 2, 0, 138, 11, 11, 3)
          oval(p, butter, -s * 121, -48, 14, 8, 10, 7)
        } else {
          const body = high ? coral : 0xf5974f
          block(p, body, x, 0, 0, 131, h, 36, 10)
          block(p, high ? 0xff9a74 : 0xffb960, x, 0, 16, 105, h - 29, 18, 7)
          if (!high)
            for (let j = 0; j < 7; j++)
              block(p, wood, x, 82 + j * 10, 26, 72, 5, 4, 2)
          flower(p, x, -24, 30, high ? 25 : 29)
          oval(p, cream, -s * 107, high ? -61 : 15, 35, 10, 11, 10)
        }
      }),
      s * 133,
      window ? (kind === 'sink' ? 471 : 449) : y,
      window ? -501 : z + 22,
    ),
  )
  return (t) => {
    doors[0].rotation.y = -1.59 * t
    doors[1].rotation.y = 1.59 * t
  }
}

// Tall landmarks rush past in front of the painted backdrops.
function outside(p, level, i) {
  if (level === 1) {
    if (i % 2) palm(p, -160, 50, -470, 0.98)
    else {
      rod(p, wood, 9, [170, 50, -430], [170, 300, -430], [170, 520, -430])
      drum(p, i ? butter : coral, 170, 520, -430, 18, 92, 165)
      drum(p, cream, 170, 462, -430, 157, 16, 166)
    }
    return
  }
  block(p, 0x53689e, -180, 420, -540, 62, 900, 70, 12)
  block(p, 0x8fa6d8, -180, 420, -500, 26, 900, 20, 6)
  for (let j = 0; j < 4; j++)
    disk(p, j % 2 ? 0x34ffdd : 0xf597fc, -180, 190 + j * 130, -484, 13, 12)
  block(p, 0x53689e, 0, 106, -556, BAY + 1, 118, 40)
  block(p, 0x5bfaff, 0, 164, -536, BAY + 1, 9, 12)
}

// Doors fly open past their stops, then hang there. Every other set is torn
// off its hinges at once, and the rest go on the second lap.
function wreckage(parent, slot, index) {
  const moving = group(parent, 0, 0, 0)
  const swing = movingParts(moving, slot)
  const parts = moving.children
  const loose = !isWindow(slot.kind) && slot.kind !== 'tv'
  const from = new T.Quaternion(),
    flat = new T.Quaternion(),
    angles = new T.Euler()
  const homes = parts.map((part) => part.position.clone())
  return (hits, age) => {
    parts.forEach((part, i) => {
      part.position.copy(homes[i])
      part.rotation.set(0, 0, 0)
    })
    if (!hits) return swing(0)
    const wobble = 0.16 * Math.sin(age * 34) * Math.exp(-age * 7)
    swing((hits > 1 ? 1 : smooth(age, 0, 0.09)) + wobble)
    if (!loose || (hits === 1 && index % 2 === 0)) return
    const fall = hits > 2 || (hits === 2 && index % 2) ? 1 : (age - 0.07) / 0.42
    if (fall <= 0) return
    const u = Math.min(1, fall)
    parts.forEach((part, i) => {
      const side = i ? 1 : -1
      from.copy(part.quaternion)
      flat.setFromEuler(angles.set(-Math.PI / 2, 0.04 * side, side * 0.33))
      part.quaternion.slerpQuaternions(from, flat, u)
      part.position.set(
        homes[i].x + side * 34 * u,
        T.MathUtils.lerp(homes[i].y, FLOOR + 20 + i * 12, u * u),
        homes[i].z + 150 * u,
      )
    })
  }
}

export function createHouse() {
  const scene = new T.Scene()
  const fov = T.MathUtils.radToDeg(2 * Math.atan(400 / CAMERA_Z))
  const camera = new T.PerspectiveCamera(fov, 1, 1, 5000)
  const sun = new T.DirectionalLight(0xfff4de, 2.55)
  sun.position.set(-4, 8, 9)
  scene.add(sun, new T.AmbientLight(0xfff3ed, 1.25))
  const view = group(scene, 0, 0, 0)
  const island = batch(coast, false)
  view.add(batch(horizon, false), island)
  let pairs = 0
  const stages = []
  let shown,
    size = 0
  const mess = createMess()
  scene.add(mess.root)
  // One lot of rubble per broken item, sharing geometry between repeats.
  const heap = group(scene, 0, 0, 0)
  const piles = new Map()

  function stage(level) {
    return (stages[level] ??= {
      root: group(scene, 0, 0, 0),
      boards: batch((p) => floor(p, level), false),
      bays: [],
    })
  }
  function addBay(level) {
    const { root: parent, boards, bays } = stage(level)
    const i = bays.length
    const { bays: kinds, containers } = routes[level]
    const type = i % kinds.length
    const root = group(parent, i * BAY, 0, 0)
    root.add(boards.clone())
    const { kind } = kinds[type]
    const furniture = group(root, 0, 0, 0)
    let swing
    if (level === 0) {
      root.add(batch((p) => walls(p, type), false))
      furniture.add(batch((p) => interior(p, type)))
      swing = wreckage(furniture, rooms[type], type)
    } else root.add(batch((p) => outside(p, level, type)))
    const props = []
    let main
    for (const c of containers) {
      if (c.bay !== type) continue
      if (!c.prop) {
        main = c.id
        continue
      }
      const model = prop(c.kind)
      add(root, model.root, c.dx, FLOOR, c.z)
      props.push({ id: c.id, model })
    }
    bays.push({
      root,
      furniture,
      swing,
      main,
      props,
      // Freestanding furniture stays crooked after it has been hit.
      lean: kind && !isWindow(kind) ? (type % 2 ? 0.035 : -0.035) : 0,
    })
  }
  const preparations = [1, 2].map((level) => () => {
    furnish(level)
    stage(level).root.visible = shown === level
  })
  function furnish(level) {
    const { bays } = stage(level)
    const { length } = routes[level].bays
    const repeats = Math.ceil((size * 1.53 + 3 * BAY) / (BAY * length))
    while (bays.length < length * repeats) addBay(level)
  }
  function resize(width) {
    camera.aspect = width / 800
    camera.updateProjectionMatrix()
    // The farthest coast detail sits 2100 units beyond the playfield.
    const farHalfWidth = (width * (1 + 2100 / CAMERA_Z)) / 2
    while (pairs * ISLAND_SPAN < farHalfWidth + 950) {
      pairs++
      for (const side of [-1, 1])
        add(view, island.clone(), side * pairs * ISLAND_SPAN, 0, 0)
    }
    size = width
    furnish(0)
  }

  const nearestCopy = (x, center, span) =>
    x + Math.round((center - x) / span) * span

  // Item debris outlives its break animation and stays on the floor.
  function litter(game, center, rubble) {
    const { period } = routes[game.level]
    const current = new Set(game.mess)
    for (const [hit, pile] of piles) {
      if (current.has(hit)) continue
      heap.remove(pile)
      piles.delete(hit)
    }
    for (const hit of game.mess) {
      if (game.time - hit.time < BREAK_TIME) continue
      let pile = piles.get(hit)
      if (!pile) {
        pile = rubble(hit.name)
        pile.scale.setScalar(
          (hit.size * game.field.radius) / sizes[hit.name],
        )
        piles.set(hit, pile)
        heap.add(pile)
      }
      pile.position.set(nearestCopy(hit.x, center, period), FLOOR, 0)
      pile.visible = Math.abs(pile.position.x - center) < size / 2 + 200
    }
  }

  function spill(blow, time) {
    const { container, worldX } = blow
    mess.burst(
      container.kind,
      { x: worldX, y: container.y, z: container.z + 40 },
      time,
      container.prop ? 12 : 22,
    )
  }

  let damage, lastBlow
  function step(game, rubble) {
    const { time, travel, field, level } = game
    const center = game.state === 'title' ? 0 : travel
    if (shown !== level) {
      furnish(level)
      stages.forEach((s, i) => (s.root.visible = i === level))
      view.visible = level === 0
      shown = level
    }
    if (damage !== game.damage) {
      damage = game.damage
      mess.clear()
    }
    if (game.blow && game.blow !== lastBlow) spill(game.blow, game.blow.time)
    lastBlow = game.blow
    // Each blow rattles the camera for a moment.
    const age = game.blow ? time - game.blow.time : 1
    const shake = 7 * Math.exp(-age * 13)
    camera.position.set(
      center + shake * Math.sin(age * 70),
      400 + shake * Math.cos(age * 83),
      CAMERA_Z,
    )
    view.position.x = Math.round(center / ISLAND_SPAN) * ISLAND_SPAN
    mess.step(time, center, routes[level].period)
    if (rubble) litter(game, center, rubble)
    const { bays } = stage(level)
    const span = bays.length * BAY
    for (let i = 0; i < bays.length; i++) {
      const { root, furniture, swing, main, props, lean } = bays[i]
      const x = nearestCopy(i * BAY, center, span)
      root.visible = Math.abs(x - center) < field.width * 0.78 + BAY
      if (!root.visible) continue
      root.position.x = x
      for (const { id, model } of props) {
        const hit = damage[id]
        model.show(!hit ? -1 : hit.hits > 1 ? 1 : time - hit.time)
      }
      if (!swing) continue
      const hit = damage[main]
      const since = hit ? time - hit.time : 0
      const jolt = hit ? Math.exp(-since * 9) * Math.sin(since * 45) : 0
      const settled = !hit ? 0 : hit.hits > 1 ? 1 : smooth(since, 0, 0.12)
      furniture.rotation.z = lean * (settled + 0.8 * jolt)
      swing(hit?.hits ?? 0, since)
    }
  }
  return { scene, camera, step, resize, mess, preparations }
}
