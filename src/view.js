import * as T from 'three'
import { item } from './models.js'
import { extrusion, mesh, star } from './shapes.js'
import { outline } from './cartoon.js'
import { alien } from './alien.js'
import { sizes } from './catalog.js'
import { breakable } from './impact.js'
import { room } from './room.js'
import { createHouse } from './house.js'
import { SNAP_TIME, FLOOR } from './motion.js'
import { START_X, CAMERA_Z, bayAt } from './route.js'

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

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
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
  function snackModel(name, layer = scene) {
    const model = (snacks[name] ??= breakable(item(name), sizes[name]))
    activeModels.add(model)
    if (model.root.parent !== layer) layer.add(model.root)
    return model
  }

  const bursts = Array.from({ length: 8 }, (_, i) =>
    star(scene, i % 2 ? 0xffe320 : 0xffffff, 10, 250),
  )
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

  function draw(game, dt = 0) {
    const { field, time, level, items, drag, reaction } = game
    const title = game.state === 'title'
    if (background !== level) {
      background = level
      if (level === 0) document.querySelector('#room').replaceChildren()
      else room(level)
    }
    const scale = title ? Math.min(0.94, field.width / 486) : field.hero
    const walking =
      level === 0 && (game.state === 'playing' || game.state === 'cleared')
    // A planted foot covers 64 local units per half step.
    const stride = (Math.PI * (game.travel - START_X)) / (64 * scale)
    const age = reaction ? time - reaction.time : 0
    const sick = age >= 0 && !!reaction && !reaction.good
    const chew = age >= 0 && !!reaction?.good
    const bounce = chew ? Math.sin(age * 12) * Math.exp(-age * 5) : 0
    hero.root.scale.set(
      scale * (1 + bounce * 0.1),
      scale * (1 - bounce * 0.13),
      scale,
    )
    hero.root.position.set(
      title ? 0 : field.heroX + (sick ? Math.sin(age * 40) * 8 : 0),
      title ? 324 : FLOOR + (field.heroY - FLOOR) * (1 - bounce * 0.13),
      0,
    )
    shadow.position.set(
      hero.root.position.x,
      title ? 324 - 194 * scale : FLOOR,
      -190,
    )
    shadow.scale.set(120 * scale, 21 * scale, 1)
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
      const inDoor = !selected && snack.flight.source && size < 1
      const model = snackModel(name, inDoor ? house.scene : scene)
      let r = size * field.radius
      if (selected) {
        const side = drag.side
        const lift = smooth(time - drag.time, 0, 0.12)
        r = heldRadius(snack, field)
        const palm = model.grips[side]
        grip.set(x + r * palm.x, y + r * palm.y, 0)
        hero.root.worldToLocal(grip)
        reach = { side, x: grip.x, y: grip.y, lift }
      }
      if (inDoor) {
        // The door can occlude an object as it crosses the room in depth.
        // The projected center stays the same as the touch target.
        const entry = time - snack.born < snack.flight.duration / 2
        const opening = entry ? snack.flight.source : snack.flight.exit
        const z = bayAt(opening.index).z * (1 - size * size)
        const perspective = 1 - z / CAMERA_Z
        const position = {
          ...snack,
          x: game.travel + x * perspective,
          y: 400 + (y - 400) * perspective,
        }
        model.show(position, r * perspective, z, false)
      } else model.show(snack, r, selected ? 400 : 205, !selected)
    }
    for (const hit of game.impacts) {
      snackModel(hit.name).impact(hit, field.radius * hit.size, time - hit.time)
    }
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
        T.MathUtils.lerp(heldRadius(from, field), radius, t),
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
    // Keep the models cached, but skip updating the transforms of every
    // unused object and all its fragments as the collection fills up.
    for (const model of activeModels) {
      if (model.root.visible) continue
      model.root.removeFromParent()
      activeModels.delete(model)
    }
    renderer.clear()
    if (level === 0) {
      house.step(game)
      renderer.render(house.scene, house.camera)
      renderer.clearDepth()
    }
    renderer.render(scene, camera)
  }
  return { renderer, resize, draw }
}
