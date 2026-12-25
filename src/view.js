import * as T from 'three'
import { item } from './models.js'
import { ball, extrusion, mesh, star } from './shapes.js'
import { outline } from './cartoon.js'
import { alien } from './alien.js'
import { sizes } from './catalog.js'
import { breakable } from './impact.js'
import { room, scrollRoom } from './room.js'
import { createHouse } from './house.js'
import { SNAP_TIME, FLOOR } from './motion.js'

const smooth = T.MathUtils.smoothstep

function heldRadius(item, field) {
  const distance = Math.hypot(item.x - field.mouth.x, item.y - field.mouth.y)
  return item.size * field.radius * (0.68 + 0.32 * smooth(distance, 60, 160))
}

// Small rising Zs reinforce the last sleepy head nods on phone screens.
function sleepMarks(scene) {
  const shape = new T.Shape()
  shape.moveTo(-13, 15)
  for (const [x, y] of [
    [13, 15],
    [13, 9],
    [-4, -8],
    [13, -8],
    [13, -15],
    [-13, -15],
    [-13, -9],
    [4, 8],
    [-13, 8],
  ])
    shape.lineTo(x, y)
  shape.closePath()
  const letter = extrusion(shape, 3, 1)
  const marks = Array.from({ length: 2 }, () =>
    outline(mesh(scene, letter, 0xf0ffff, 0, 0, -100)),
  )
  return (game, scale, sleepAge) => {
    const { energy, field, time, state } = game
    const asleep = state === 'asleep'
    const drowsy = state === 'playing' && energy < 0.25 && !game.drag
    marks.forEach((mark, i) => {
      const phase = asleep
        ? (sleepAge - i * 0.42) / 1.48
        : (time * 0.72 + i * 0.5) % 1
      const size = Math.sin(Math.PI * phase) * scale * (asleep ? 1.2 : 0.8)
      mark.visible = (asleep || drowsy) && size > 0.12
      if (!mark.visible) return
      mark.position.x = field.heroX + scale * (63 + 72 * phase)
      mark.position.y =
        field.heroY + scale * ((asleep ? 125 : 161) + phase * 130)
      mark.rotation.z = 0.34 * Math.cos(phase * Math.PI)
      mark.scale.setScalar(size)
    })
  }
}

export function createView(
  canvas,
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }),
) {
  renderer.autoClear = false
  const house = createHouse()
  const camera = new T.OrthographicCamera(-400, 400, 400, -400, 1, 2000)
  camera.position.set(0, 400, 1000)
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xfff9ed, 3.18)
  key.position.set(-4, 7, 6)
  scene.add(key, new T.AmbientLight(0xa2baff, 1.08))

  const hero = alien()
  const showSleep = sleepMarks(scene)
  const grip = new T.Vector3()
  scene.add(hero.root)
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 48),
    new T.MeshBasicMaterial({
      color: 0x462453,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
  )
  scene.add(shadow)
  const snacks = {}
  const activeModels = new Set()
  const cached = (name) =>
    (snacks[name] ??= breakable(item(name), sizes[name]))
  const rubble = (name) => cached(name).rubble()
  function snackModel(name) {
    const model = cached(name)
    activeModels.add(model)
    if (!model.root.parent) scene.add(model.root)
    return model
  }

  const bursts = Array.from({ length: 8 }, (_, i) =>
    star(scene, i % 2 ? 0xffe320 : 0xffffff, 10, 250),
  )
  // Green flecks go with a "blech", and a jagged flash marks every blow.
  const flecks = Array.from({ length: 8 }, (_, i) =>
    ball(scene, i % 2 ? 0x9be331 : 0x4fae3d, 0, 0, 300, 11),
  )
  const flash = [star(scene, 0xffffff, 74, 330), star(scene, 0xffc928, 104, 310)]
  let background,
    sleepiness = 0
  function resize(game) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight)
    camera.left = -game.field.width / 2
    camera.right = game.field.width / 2
    camera.updateProjectionMatrix()
    house.resize(game.field.width)
    background = undefined
  }

  // Cracking a model into pieces takes a few frames' worth of work. Do it
  // one at a time behind the title so play never has to wait.
  const pending = [
    ...Object.keys(sizes).map((name) => () => cached(name)),
    ...house.preparations,
  ]

  function draw(game, dt = 0) {
    const { field, time, level, items, drag, reaction } = game
    const title = game.state === 'title'
    if (title || game.state === 'cleared') pending.shift()?.()
    if (background !== level) {
      background = level
      if (level === 0) document.querySelector('#room').replaceChildren()
      else room(level)
    }
    if (level) scrollRoom(game.travel)
    const scale = title ? Math.min(0.94, field.width / 486) : field.hero
    const walking = game.state === 'playing' || game.state === 'cleared'
    // A planted foot covers 64 local units per half step.
    const { stride, facing, blow, target } = game
    const age = reaction ? time - reaction.time : 0
    const sick = age >= 0 && !!reaction && !reaction.good
    const chew = age >= 0 && !!reaction?.good
    const bounce = chew ? Math.sin(age * 12) * Math.exp(-age * 5) : 0
    // Wind up just before each blow and snap back right after it.
    const before = target ? target.at - time : 1
    const after = blow ? time - blow.time : 1
    const strike =
      game.state === 'playing'
        ? Math.max(
            1 - smooth(before, 0, 0.1),
            (1 - smooth(after, 0.05, 0.19)) * (after < 0.3 ? 1 : 0),
          )
        : 0
    const thump = Math.exp(-after * 16) * 0.09 * (walking ? 1 : 0)
    hero.root.scale.set(
      facing * scale * (1 + bounce * 0.1 + thump),
      scale * (1 - bounce * 0.13 - thump),
      scale,
    )
    hero.root.position.set(
      title ? 0 : field.heroX + (sick ? Math.sin(age * 40) * 8 : 0),
      title
        ? 324
        : FLOOR + field.hop + (field.heroY - FLOOR - field.hop) * (1 - bounce * 0.13 - thump),
      0,
    )
    shadow.position.set(
      hero.root.position.x,
      title ? 324 - 194 * scale : FLOOR,
      -190,
    )
    // Lean into every punch.
    hero.root.rotation.z = -0.15 * strike
    hero.root.updateMatrixWorld()
    const lifted = title ? 1 : 1 - Math.min(0.5, field.hop / 280)
    shadow.scale.set(120 * scale * lifted, 21 * scale * lifted, 1)
    for (const model of activeModels) model.hide()
    let reach = null
    // Look at the player's hand only after pickup. No choice gets a hint.
    const look = drag
      ? {
          x: Math.tanh((drag.item.x - field.heroX) / 95),
          y: Math.tanh((drag.item.y - field.heroY - scale * 39) / 140),
        }
      : { x: 0, y: title ? 0 : 0.36 }
    for (const snack of items) {
      if (snack.born > time || snack.size < 0.025) continue
      const { name, x, y, size } = snack
      const selected = snack === drag?.item
      const model = snackModel(name)
      let r = size * field.radius
      if (selected) {
        const side = drag.side
        const lift = smooth(time - drag.time, 0, 0.12)
        r = heldRadius(snack, field)
        const palm = model.grips[side]
        grip.set(x + r * palm.x, y + r * palm.y, 0)
        hero.root.worldToLocal(grip)
        reach = { side: side * facing, x: grip.x, y: grip.y, lift }
      }
      model.show(snack, r, selected ? 400 : 205, !selected)
    }
    for (const hit of game.impacts) {
      snackModel(hit.name).impact(hit, field.radius * hit.size, time - hit.time)
    }
    // Punch with alternate hands, leaving the one that holds an item alone.
    let punch = null
    const swat = before < 0.1 ? target : blow
    if (strike > 0 && swat) {
      const spot = game.screen(swat)
      const free = reach ? -reach.side : swat.n % 2 ? 1 : -1
      grip.set(spot.x, spot.y, 0)
      hero.root.worldToLocal(grip)
      punch = { side: free, x: grip.x, y: grip.y, lift: strike }
    }
    flash.forEach((mark, i) => {
      mark.visible = game.state === 'playing' && after < 0.15
      if (!mark.visible) return
      const { x, y } = game.screen(blow)
      mark.position.set(x, y, 330 - i * 20)
      mark.rotation.z = blow.n * 1.3 + i * 0.3
      mark.scale.setScalar(
        field.hero *
          (0.45 + 0.5 * smooth(after, 0, 0.06)) * (1 - smooth(after, 0.08, 0.15)),
      )
    })
    const sleepAge = game.sleptAt === null ? 0 : time - game.sleptAt
    // Ease eyelids and ears through a sudden miss or refill.
    const tired = 1 - game.energy
    sleepiness =
      !dt || game.state !== 'playing' || game.energy === 1
        ? tired
        : T.MathUtils.damp(sleepiness, tired, 12, dt)
    showSleep(game, scale, sleepAge)
    hero.pose({
      time,
      sleepAge,
      sleepiness,
      reach,
      punch,
      chew,
      sick,
      sleep: game.state === 'asleep',
      look,
      age,
      stride,
      walking,
      title,
      arriving: age < 0,
    })
    if (age < 0) {
      // Bring the released object to the first frame of its chew or toss.
      const { from, good, name } = reaction
      const t = smooth(age, -SNAP_TIME, 0)
      const radius = field.radius * (good ? 0.65 : 0.73)
      snackModel(name).show(
        {
          x: T.MathUtils.lerp(from.x, field.mouth.x, t),
          y: T.MathUtils.lerp(from.y, field.mouth.y + (good ? 12 : 0), t),
          pitch: from.pitch * (1 - t),
          angle: from.angle * (1 - t),
          turn: from.turn * (1 - t),
        },
        T.MathUtils.lerp(
          from.flung ? field.radius : heldRadius(from, field),
          radius,
          t,
        ),
        400,
        false,
      )
    } else if (chew && age < 0.18) {
      const t = smooth(age, 0, 0.18)
      snackModel(reaction.name).show(
        {
          x: field.mouth.x,
          y: field.mouth.y + 12 * (1 - t),
          pitch: 0,
          angle: age * 5,
          turn: 0,
        },
        field.radius * 0.65 * (1 - t),
        290,
        false,
      )
    }
    bursts.forEach((spark, i) => {
      spark.visible = !!chew && age < 0.48
      if (!spark.visible) return
      const t = age / 0.48
      const a = (i * Math.PI) / 4 + 0.19
      const d = (58 + 116 * (1 - (1 - t) ** 2)) * scale
      spark.position.set(
        field.mouth.x + Math.cos(a) * d,
        field.mouth.y + Math.sin(a) * d - 32 * t * t,
        300,
      )
      spark.rotation.z = a + t * 2
      spark.scale.setScalar(0.1 + Math.sin(Math.PI * t))
    })
    flecks.forEach((fleck, i) => {
      fleck.visible = sick && age < 0.5
      if (!fleck.visible) return
      const t = age / 0.5
      fleck.position.set(
        field.mouth.x + ((i * 53) % 190) * (i % 2 ? 1 : -1) * t * scale,
        field.mouth.y + (90 + 24 * (i % 4)) * t * scale - 260 * t * t * scale,
        300,
      )
      fleck.scale.setScalar(15 * scale * (1 - t * t))
    })
    // Keep the models cached, but skip updating the transforms of every
    // unused object and all its fragments as the collection fills up.
    for (const model of activeModels) {
      if (model.root.visible) continue
      model.root.removeFromParent()
      activeModels.delete(model)
    }
    renderer.clear()
    house.step(game, rubble)
    renderer.render(house.scene, house.camera)
    renderer.clearDepth()
    renderer.render(scene, camera)
  }
  return { renderer, resize, draw }
}
