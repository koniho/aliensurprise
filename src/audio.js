import { impactMaterial } from './catalog.js'

let ctx,
  master,
  muted = false,
  bite = 0,
  rejection = 0
const clips = {}
const drops = {
  metal: { takes: ['metal1', 'metal2'], next: 0 },
  plastic: { takes: ['plastic1', 'plastic2'], next: 0 },
}
const effects = [
  'bite1',
  'bite2',
  'blech',
  ...Object.values(drops).flatMap(({ takes }) => takes),
]
const blechSemitones = [0, -2, 1]
const musicLevel = 0.28
let song, loop
let playRequested = false
let position = 0

async function load(name) {
  const url = import.meta.env.BASE_URL + 'audio/' + name + '.mp3'
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load ' + url)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.55
    master.connect(ctx.destination)
    for (const name of effects)
      load(name)
        .then((buffer) => (clips[name] = buffer))
        .catch(() => {}) // Synthesized effects still play offline.
    load('island-hop')
      .then((buffer) => {
        song = buffer
        if (playRequested) playMusic()
      })
      .catch((error) => console.warn('Background music unavailable', error))
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function toggle() {
  muted = !muted
  if (master) master.gain.value = muted ? 0 : 0.55
  return muted
}

// One decoded buffer repeats on the audio clock, independent of the frame
// rate. Reusing its position lets a paused phrase finish on resume.
export function playMusic() {
  playRequested = true
  if (!song || loop) return
  const t = ctx.currentTime
  const source = ctx.createBufferSource()
  const volume = ctx.createGain()
  source.buffer = song
  source.loop = true
  source.connect(volume).connect(master)
  volume.gain.setValueAtTime(0, t)
  // The track starts with a kick. Only a mid-phrase resume needs a long fade.
  volume.gain.linearRampToValueAtTime(musicLevel, t + (position ? 0.07 : 0.005))
  source.start(t, position)
  loop = { source, gain: volume.gain, start: t - position }
}

export function pauseMusic() {
  playRequested = false
  if (!loop) return
  const t = ctx.currentTime
  position = (t - loop.start) % song.duration
  loop.gain.cancelScheduledValues(t)
  loop.gain.setTargetAtTime(0, t, 0.012)
  loop.source.stop(t + 0.07)
  loop = null
}

export function stopMusic() {
  pauseMusic()
  position = 0
}

// Make a little room for the two monster voices, then ease the music back.
function duckMusic() {
  if (!loop) return
  const t = ctx.currentTime
  loop.gain.cancelScheduledValues(t)
  loop.gain.setTargetAtTime(musicLevel * 0.46, t, 0.02)
  loop.gain.setTargetAtTime(musicLevel, t + 0.4, 0.09)
}

function tone(hz, end, delay, duration, volume, type = 'sine') {
  if (!ctx) return
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  osc.connect(gain).connect(master)
  osc.start(t)
  osc.stop(t + duration)
}
export function ding(notes = [523, 659, 784]) {
  notes.forEach((note, i) => tone(note, note, i * 0.09, 0.36, 0.28))
}

function playClip(name, speed = 1, delay = 0, duration) {
  const buffer = clips[name]
  if (!buffer) return false
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = speed
  source.connect(master)
  source.start(ctx.currentTime + delay, 0, duration ?? buffer.duration)
  return true
}

export function chomp() {
  if (!ctx) return
  duckMusic()
  const pattern = [
    [1, 0.79],
    [2, 1.22],
    [1, 1.13],
    [2, 0.87],
  ][bite++ % 4]
  const [id, speed] = pattern
  function munch(delay, pitch) {
    playClip('bite' + id, pitch, delay, 0.45)
    tone(270 * pitch, 86, delay, 0.34, 0.48, 'triangle')
    tone(470 * pitch, 202, delay, 0.21, 0.18)
  }
  munch(0, speed)
  if (speed > 1) munch(0.23, speed * 0.78)
}
export function blech() {
  if (!ctx) return
  duckMusic()
  // One clean take, with small pitch and duration changes on each rejection.
  const steps = blechSemitones[rejection++ % blechSemitones.length]
  if (!playClip('blech', 2 ** (steps / 12))) tone(330, 210, 0, 0.22, 0.09)
}

export function pickup() {
  tone(480, 870, 0, 0.105, 0.17)
}

export function impact(name) {
  const group = drops[impactMaterial[name]]
  if (group) {
    const { takes } = group
    // If one take is still loading, use the one already available.
    for (let i = 0; i < takes.length; i++) {
      if (playClip(takes[group.next++ % takes.length])) return
    }
  }
  // Ordinary debris or an unavailable recording.
  tone(183, 68, 0, 0.105, 0.16, 'triangle')
  tone(730, 335, 0.014, 0.081, 0.09, 'triangle')
  tone(1180, 745, 0.045, 0.09, 0.06)
}

// A thud, a burst of splintering noise and a few falling fragments. The
// pitch and brightness follow what the container is made of.
const brittle = ['vase', 'jar', 'window', 'tv', 'cupboard', 'sink', 'lanai']
const hollow = ['trash', 'locker', 'canister', 'washer', 'fridge', 'microwave']
let noise
export function crash({ kind, prop }) {
  if (!ctx) return
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const glass = brittle.includes(kind)
  const metal = hollow.includes(kind)
  const vary = 0.85 + Math.random() * 0.3
  const t = ctx.currentTime
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain()
  source.buffer = noise
  source.playbackRate.value = vary
  filter.type = glass ? 'highpass' : 'bandpass'
  filter.frequency.value = (glass ? 2600 : metal ? 1500 : 720) * vary
  filter.Q.value = metal ? 4 : 0.7
  const length = prop ? 0.2 : 0.32
  gain.gain.setValueAtTime(glass ? 0.3 : 0.5, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + length)
  source.connect(filter).connect(gain).connect(master)
  source.start(t)
  source.stop(t + length)
  tone(170 * vary, 48, 0, 0.16, prop ? 0.3 : 0.45, 'triangle')
  for (let i = 0; i < 3; i++) {
    const hz = (glass ? 2300 : metal ? 880 : 410) * (1 + Math.random() * 0.7)
    tone(hz, hz * 0.8, 0.05 + i * 0.055, 0.08, 0.05, metal ? 'square' : 'sine')
  }
}
