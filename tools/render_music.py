"""Build the 82 BPM island loop with Python, NumPy and an FFmpeg MP3 encoder.

The game plays the rendered file. It does not need the original recording,
Python or FFmpeg at runtime. The score uses sixteenth notes in 4/4.
"""

import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

BPM = 82
RATE = 44100
STEP = 60 / BPM / 4

# Four bars transcribed from the sung guide, voiced two octaves higher.
# A dot sustains the preceding note, a dash is silence. Keep the final
# breath, then return to A on the first beat without repeating the pickup.
THEME = [
    "A4 A4 E4 E4   A4 A4 A4 A4   C5 C5 C5 C5   -  B4 E4 E4",
    "A4 A4 A4 A4   Bb4 Bb4 E4 E4   B4 B4 C5 C5   -  E5 Eb5 D5",
    "Db5 . Db5 .   Db5 . A4 .    B4 B4 B4 B4   -  G4 A4 A4",
    "A4 . A4 .     Bb4 Bb4 Db5 Db5   B4 . G4 .   G4 . - -",
]
# A light second pass brings out the theremin and a higher mallet.
PASSES = 2
STEPS_PER_PASS = 16 * len(THEME)
SAMPLES = round(STEP * STEPS_PER_PASS * PASSES * RATE)
mix = np.zeros((SAMPLES, 2))


def pitch(name):
    semitone = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    midi = 12 * (int(name[-1]) + 1) + semitone[name[0]]
    if "b" in name:
        midi -= 1
    return 440 * 2 ** ((midi - 69) / 12)


def put(step, samples, level, pan=0):
    # Wrap releases at the exact loop point, even for a note that ends on beat one.
    start = round(step * STEP * RATE)
    audio = samples[:, None] * level * np.sqrt([1 - pan, 1 + pan])
    n = min(SAMPLES - start, len(audio))
    mix[start : start + n] += audio[:n]
    mix[: len(audio) - n] += audio[n:]


def voice(step, hz, steps, level, kind, pan=0):
    gate = steps * STEP
    t = np.arange(round(RATE * (gate + 0.18))) / RATE
    # Use a different set of overtones for each instrument.
    if kind == "wood":
        phase = 2 * np.pi * hz * (t + 0.00005 * (1 - np.exp(-135 * t)))
        parts = [
            (1, 1, 7.3),
            (2.01, 0.17, 18),
            (3.97, 0.25, 27),
            (6.1, 0.08, 60),
            (9.6, 0.033, 95),
        ]
    elif kind == "strings":
        phase = 2 * np.pi * hz * t
        parts = [
            (1, 1, 9),
            (2, 0.46, 16),
            (3, 0.26, 18),
            (4.01, 0.14, 21),
            (5, 0.08, 28),
            (6.02, 0.04, 41),
        ]
    else:  # Soft octave below the mallets
        phase = 2 * np.pi * hz * t + 0.13 * np.sin(2 * np.pi * 5.1 * t)
        parts = [(1, 1, 4.8), (2, 0.21, 9), (3, 0.08, 19)]
    signal = sum(a * np.sin(k * phase) * np.exp(-d * t) for k, a, d in parts)
    attack = 0.014 if kind == "round" else 0.003
    signal *= (1 - np.exp(-t / attack)) * np.exp(-42 * np.maximum(0, t - gate))
    put(step, signal, level, pan)


def melody(start, second):
    for bar, notes in enumerate(THEME):
        cells = notes.split()
        assert len(cells) == 16
        for i, name in enumerate(cells):
            if name in ("-", "."):
                continue
            length = 1
            while i + length < 16 and cells[i + length] == ".":
                length += 1
            t = start + 16 * bar + i
            hz = pitch(name)
            emphasis = [1, 0.58, 0.79, 0.66][i % 4]
            if length > 1 or (i and cells[i - 1] == "-"):
                emphasis = 0.98
            voice(t, hz, length, 0.254 * emphasis, "wood", -0.07)
            voice(t, hz / 2, length, 0.064 * emphasis, "round", 0.10)
            if second and (i % 4 == 0 or length > 1):
                voice(t, hz * 2, length, 0.032 * emphasis, "wood", 0.25)


def theremin():
    # Follow the same score with one continuous oscillator. Repeated notes
    # stay connected under the mallet strikes. Only a rest lifts the hand.
    cells = " ".join(THEME).split()
    frame = np.rint(np.arange(len(cells) + 1) * STEP * RATE).astype(int)
    frequency = np.zeros(frame[-1])
    volume = np.zeros_like(frequency)
    previous = None
    for i, name in enumerate(cells):
        if name == "-":
            previous = None
            continue
        hz = previous if name == "." else pitch(name)
        portion = slice(frame[i], frame[i + 1])
        t = np.arange(frame[i + 1] - frame[i]) / RATE
        # Scoop up to a phrase and glide in semitones between different notes.
        if previous is None:
            interval = -3 / 12
            volume[portion] = np.sin(np.minimum(1, t / 0.055) * np.pi / 2) ** 2
        else:
            interval = np.log2(previous / hz)
            volume[portion] = 1
        glide = np.minimum(1, t / (0.062 + 0.055 * abs(interval)))
        frequency[portion] = hz * np.exp2(interval * (1 - glide**2 * (3 - 2 * glide)))
        if i + 1 == len(cells) or cells[i + 1] == "-":
            volume[portion] *= np.sin(np.minimum(1, t[::-1] / 0.042) * np.pi / 2) ** 2
        previous = hz

    # Let the hand waver a little in both pitch and volume. Integrating
    # instantaneous frequency keeps the phase continuous through each slide.
    t = np.arange(len(volume)) / RATE
    wobble = 2 * np.pi * 5.35 * t + 0.39 * np.sin(2 * np.pi * 0.78 * t)
    cents = (25 + 6 * np.sin(2 * np.pi * 0.63 * t)) * np.sin(wobble)
    phase = 2 * np.pi * np.cumsum(frequency * np.exp2(cents / 1200)) / RATE
    tone = np.sin(phase) + 0.18 * np.sin(2 * phase + 0.4) + 0.055 * np.sin(3 * phase)
    return tone * volume * (0.95 + 0.05 * np.sin(wobble - 0.7))


def bass(hz, offbeat):
    # Gate each eighth separately. The downbeat swells in behind the kick,
    # leaving room for its attack. The offbeat speaks immediately.
    t = np.arange(round(RATE * 2 * STEP)) / RATE
    phase = 2 * np.pi * hz * t
    attack = 0.011 if offbeat else 0.08
    envelope = (1 - np.exp(-t / attack)) ** 2 * np.exp(-1.9 * t)
    envelope *= np.cos(np.pi / 2 * np.clip((t / (2 * STEP) - 0.57) / 0.31, 0, 1)) ** 2
    # A rounded pulse with enough upper harmonics for small speakers.
    color = np.exp(-2.85 * t)
    tone = np.sin(phase) + color * (
        0.63 * np.sin(2 * phase) + 0.36 * np.sin(3 * phase) + 0.16 * np.sin(4 * phase)
    )
    return envelope * np.tanh(1.35 * tone)


def drums():
    t = np.arange(round(RATE * 0.38)) / RATE
    rng = np.random.default_rng(82)
    # A quick pitch drop into a sustained 54 Hz thump. A short tap at
    # the front and the second harmonic keep its attack audible on a phone.
    phase = 2 * np.pi * (54 * t + 2.9 * (1 - np.exp(-54 * t)))
    body = np.sin(phase) + 0.32 * np.sin(2 * phase) + 0.12 * np.sin(3 * phase)
    kick = np.tanh(1.65 * body) * np.exp(-9 * t - 22 * np.maximum(0, t - 0.2))
    kick += 0.14 * rng.standard_normal(len(t)) * np.exp(-300 * t)
    kick *= 1 - np.exp(-1100 * t)

    # A short snare with a pair of soft clap reflections on the backbeat.
    noise = rng.standard_normal(len(t))
    snap = np.convolve(noise, [0.33, 0.44, 0.24, 0, -0.24, -0.44, -0.33], mode="same")
    snare = 0.69 * np.sin(2 * np.pi * 198 * t) * np.exp(-28 * t)
    for delay, gain in [(0, 0.5), (0.011, 0.36), (0.024, 0.29)]:
        age = np.maximum(0, t - delay)
        snare += gain * snap * (1 - np.exp(-1100 * age)) * np.exp(-25 * age)
    noise = rng.standard_normal(len(t))
    silk = np.convolve(noise, [0.19, 0.27, 0.17, 0, -0.17, -0.27, -0.19], mode="same")
    hat = silk * (1 - np.exp(-240 * t)) * np.exp(-31 * t)
    return kick, snare, hat


def rhythm(start, kit):
    kick, snare, hat = kit
    harmony = [
        ("A2", "C4 E4 G4"),
        ("E2", "C4 E4 A4"),
        ("C3", "C4 E4 G4"),
        ("E2", "D4 Ab4 B4"),
        ("A2", "C4 E4 A4"),
        ("E2", "Db4 G4 Bb4"),
        ("C3", "C4 E4 G4"),
        ("A2", "E4 G4"),
        ("D2", "Db4 Gb4 A4"),
        ("A2", "D4 Gb4 A4"),
        ("G2", "D4 G4 B4"),
        ("D2", "D4 G4"),
        ("A2", "C4 E4 A4"),
        ("A2", "Db4 E4 G4"),
        ("G2", "B3 D4 G4"),
        ("E2", "D4 Ab4 B4"),
    ]
    # The same one-bar 4/4 pattern continues across every phrase and seam.
    for beat, (root, chord) in enumerate(harmony):
        t = start + beat * 4
        put(t, kick, 0.62)
        if beat % 2 == 1:
            put(t, snare, 0.20)
        put(t, hat, 0.071, 0.28)
        put(t + 2, hat, 0.119, 0.28)
        put(t, bass(pitch(root), False), 0.38)
        put(t + 2, bass(pitch(root), True), 0.34)
        for j, name in enumerate(chord.split()):
            voice(t + 2, pitch(name), 1, 0.063, "strings", -0.45 + j * 0.12)


def render(path):
    mix.fill(0)
    lead = theremin()
    kit = drums()
    for n in range(PASSES):
        start = STEPS_PER_PASS * n
        melody(start, n == 1)
        put(start, lead, 0.154 if n == 0 else 0.174, 0.12)

    # Wrap the lead's ambience around the loop, keeping the kick and bass dry.
    dry = mix.copy()
    for offset, level in [(0.033, 0.105), (0.061, 0.08), (0.124, 0.05), (STEP * 2, 0.105)]:
        mix[:] += level * np.roll(dry[:, ::-1], round(offset * RATE), axis=0)
    for n in range(PASSES):
        rhythm(n * STEPS_PER_PASS, kit)
    room = mix - mix.mean(axis=0)
    room = np.tanh(room * 0.88)
    room *= 0.66 / np.max(np.abs(room))
    # Put the seam just before the downbeat so even the first kick keeps
    # its entire attack. The grid and the exact loop length stay intact.
    room = np.roll(room, round(RATE * 0.006), axis=0)
    edge = np.sin(np.linspace(0, np.pi / 2, round(0.003 * RATE))) ** 2
    edge = np.pad(edge, (round(0.002 * RATE), 0))
    room[: len(edge)] *= edge[:, None]
    room[-len(edge) :] *= edge[::-1, None]
    # The MP3 must carry its encoder delay and padding metadata so the game
    # decodes exactly eight bars. Verify the file before replacing the track.
    with TemporaryDirectory(dir=path.parent) as folder:
        output = Path(folder) / "loop.mp3"
        encode(output, room)
        check_loop(output)
        output.replace(path)


def encode(path, room):
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(RATE),
            "-ac",
            "2",
            "-i",
            "pipe:0",
            "-codec:a",
            "libmp3lame",
            "-q:a",
            "2",
            "-write_xing",
            "1",
            str(path),
        ],
        input=room.astype("<f4").tobytes(),
        check=True,
    )


def check_loop(path):
    pcm = subprocess.check_output(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-f", "f32le", "pipe:1"]
    )
    decoded = np.frombuffer(pcm, dtype="<f4").reshape((-1, 2))
    if len(decoded) != SAMPLES:
        raise ValueError(f"Expected {SAMPLES} stereo frames, decoded {len(decoded)}")
    peak = np.max(np.abs(decoded))
    jump = np.max(np.abs(decoded[-1] - decoded[0]))
    if not (0 < peak < 1 and jump < 0.01):
        raise ValueError(f"Check the mix and loop point (peak {peak}, jump {jump})")
    print(
        f"{BPM} BPM, {len(decoded)/RATE:.6f} s, {len(decoded)} frames, "
        f"peak {20*np.log10(peak):.1f} dBFS, join difference {jump:.6f}"
    )


if __name__ == "__main__":
    default = Path(__file__).resolve().parents[1] / "public/audio/island-hop.mp3"
    render(Path(sys.argv[1]) if len(sys.argv) > 1 else default)
