import './style.css'
import { Game, stages } from './game.js'
import { createView } from './view.js'
import * as audio from './audio.js'

const $ = (id) => document.getElementById(id)
const canvas = $('game')
const game = new Game((800 * innerWidth) / innerHeight)
const view = createView(canvas)
let paused = false

function resize() {
  game.resize((800 * innerWidth) / innerHeight)
  view.resize(game)
  view.draw(game)
}
function setText(id, content) {
  if ($(id).textContent !== content) $(id).textContent = content
}
function setVisible(id, visible) {
  if ($(id).hidden !== !visible) $(id).hidden = !visible
}
function hud() {
  const { level, count, energy, bonus, state } = game
  const title = state === 'title'
  setVisible('title', title)
  setVisible('play', title)
  setVisible('hud', !title)
  setVisible('pause', !title && state !== 'asleep')
  document.body.classList.toggle('playing', !title)
  if (title) return
  const stage = stages[level]
  setText('level', stage.label + ' ' + count + '/' + game.goal)
  $('fill').style.transform =
    'scaleX(' + (bonus ? bonus / game.hunger.boost : energy) + ')'
  $('energy').classList.toggle('low', energy < 0.25)
  $('energy').classList.toggle('boost', bonus > 0)
  setVisible('power', bonus > 0)
  if (bonus) setText('power', 'Extra ' + Math.ceil(bonus) + 's')
  const reacted = !!game.reaction && game.time >= game.reaction.time
  setVisible('hint', reacted)
  if (reacted) {
    const reward = count === 2 ? '+' + game.hunger.boost + 's!' : 'Yum!'
    setText('hint', game.reaction.good ? reward : 'Blech!')
  } else if (state === 'cleared') {
    setVisible('hint', true)
    setText('hint', 'What a mess! ' + game.smashed + ' things smashed')
  }
}
function modal(title, body, action) {
  if (game.drag) game.cancelDrag(game.drag.id)
  paused = true
  $('modal').hidden = false
  document.querySelector('h2').textContent = title
  document.querySelector('p').textContent = body
  $('resume').textContent = action
}
function pause() {
  if (!paused && (game.state === 'playing' || game.state === 'cleared')) {
    audio.pauseMusic()
    modal('Paused', stages[game.level].title, 'Keep playing')
  }
}
function resume() {
  paused = false
  $('modal').hidden = true
  if (game.state !== 'playing' && game.state !== 'cleared') {
    game.startLevel()
    audio.ding()
  }
  audio.playMusic()
  hud()
}
$('pause').onclick = pause
$('home').onclick = () => {
  audio.stopMusic()
  game.reset()
  $('modal').hidden = true
  paused = false
  hud()
}
$('play').onclick = $('resume').onclick = resume
function soundIcon(muted) {
  $('sound').setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound')
  $('sound').innerHTML =
    `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 8h5l6-5v18l-6-5H2Z"/><path d="${muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14'}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/></svg>`
}
soundIcon(false)
$('sound').onclick = () => soundIcon(audio.toggle())
window.addEventListener('pointerdown', audio.unlock, true)
window.addEventListener('keydown', audio.unlock, true)
window.addEventListener('resize', resize)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})

function point(e) {
  return {
    x: ((e.clientX - innerWidth / 2) * 800) / innerHeight,
    y: 800 - (e.clientY * 800) / innerHeight,
  }
}
const seconds = (e) => e.timeStamp / 1000
canvas.onpointerdown = (e) => {
  if (paused || e.button !== 0 || !game.grab(point(e), e.pointerId, seconds(e))) return
  canvas.setPointerCapture(e.pointerId)
  audio.pickup()
}
canvas.onpointermove = (e) => {
  if (paused || !game.drag) return
  // Browsers merge fast movement into one event per frame. The merged
  // samples give the flick its speed.
  const moves = e.getCoalescedEvents?.() ?? []
  for (const m of moves.length ? moves : [e])
    game.move(point(m), e.pointerId, seconds(m))
}
canvas.onpointerup = (e) => {
  if (!paused && game.drag) 
    game.release(e.pointerId, point(e), seconds(e))
}
canvas.onpointercancel = canvas.onlostpointercapture = (e) =>
  game.cancelDrag(e.pointerId)
resize()
let last = performance.now()
let playedReaction = null
view.renderer.setAnimationLoop((now) => {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (paused) return
  const sleeping = game.state === 'asleep'
  const level = game.level
  game.update(dt, audio.impact, audio.crash)
  const { reaction } = game
  if (reaction && game.time >= reaction.time && reaction !== playedReaction) {
    playedReaction = reaction
    if (reaction.good) {
      audio.chomp()
      if (game.count === 2) audio.ding([659, 784, 1047])
    } else audio.blech()
  }
  if (game.state === 'asleep') {
    if (!sleeping) {
      audio.stopMusic()
      audio.ding([392, 330, 262])
    }
    if (game.time - game.sleptAt >= 1.15)
      modal('Zzz…', 'Your alien fell asleep.', 'Start again')
  } else if (game.state === 'won') {
    audio.stopMusic()
    audio.ding([523, 659, 784, 1047])
    modal('You did it!', 'Three happy meals!', 'Play again')
  } else if (level !== game.level) audio.ding()
  hud()
  view.draw(game, dt)
})
