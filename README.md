# Alien Surprise!

[Play Alien Surprise on GitHub Pages](https://koniho.github.io/aliensurprise/)

![The blue alien walking past a window and television as a cap and headphones fly through the room](docs/island-home.png)

Run `npm ci` and `npm run dev` with Node 22.12+ and open the printed URL in a WebGL 2 browser. Run `npm test` for gameplay and motion checks. `npm run build` creates a production site in `dist/`.

## Publish updates

Push the source to `main`, then run `npm run deploy` from the project directory. It runs the tests, builds the game with relative asset paths and publishes only `dist/` to the `gh-pages` branch on `origin`. GitHub Pages serves the root of that branch.

## Play

1. The alien walks right through the island home automatically. Catch a tumbling object with one finger or the mouse as it comes out of a window, appliance or piece of furniture.
2. Drag the object to the alien’s mouth. If you let go just above or beside the lips, it glides in. Let go farther away and you can still catch it before it lands.
3. Every alien snack counts. Human food and ordinary drinks get a “blech” and a toss. Uncaught objects break on the floor or disappear into another opening.
4. Collect nine bites at home. The beach resort and spaceship follow with three bites each.

Aim to catch about **every other alien snack**. The wakefulness meter starts draining as soon as you press Play. A bite restores energy. Missing a snack costs extra energy when it breaks or disappears through an opening. You can safely ignore human food and drinks.

The second bite in each setting protects the alien from both kinds of energy loss. The blue meter counts down eight seconds at home or two seconds at the resort and on the ship. If the alien falls asleep, start again from home.

Watch the ears and eyelids droop. The alien lifts its paws less with each step, yawns and finally settles down to sleep.

![Four poses of the alien from wide awake to fast asleep](docs/sleep-stages.png)

The menu is make-believe. The home has 20 alien snacks, including a flip-flop, ukulele, toy car, alarm clock, rubber duck, cap, headphones, camera, sock, key, book, sunglasses, toothbrush, flashlight and toy rocket. The game draws five alien snacks and four human foods or drinks per round of nine throws.

[View the 15 new items in the island home](docs/stage-one-items.png)

## The 3D home

The alien, props and scenery use Three.js meshes with stepped lighting and ink outlines. The alien shifts weight from paw to paw and curls its fingers around the object you drag. A perspective camera travels past the furniture. The game projects the animated openings into the playfield so touch and mouse input track the same positions when the screen rotates. The later two levels retain their original backgrounds and edge throws.

## Audio and type

[Island Hop](public/audio/island-hop.mp3) is an eight-bar loop in 4/4 at 82 BPM (23.41 seconds). A kick lands on every beat, the snare accents beats two and four, and the bass pulses in eighth notes. The mallets play the four-bar melody on a sixteenth-note grid. A theremin glides between the same notes and comes forward on the second pass. The music pauses with the game and softens under the chomps and “blech” sounds.

The game includes the instrumental track. The original voice recording stays outside the project. To rebuild the music from the score, install NumPy and a version of FFmpeg that includes `libmp3lame`. Run `python tools/render_music.py`. The script checks the decoded length, peak level and loop boundary before replacing the MP3.

The [“blech”](public/audio/blech.mp3) is a cleaned voice recording. Web Audio cycles through the original pitch, two semitones lower and one semitone higher.

When an item hits the floor, its material determines the sound. Each material alternates between its own pair of cleaned recordings.

| Material | Items | Recordings |
| --- | --- | --- |
| Metal | Spoon, key, hanger, alarm clock, toy car, flashlight and oil can | [First drop](public/audio/metal1.mp3) and [second drop](public/audio/metal2.mp3) |
| Plastic | Headphones, camera, sunglasses, toothbrush, toy rocket, duck, phone case, cable ends, cleaner bottle and both drink cups | [First drop](public/audio/plastic1.mp3) and [second drop](public/audio/plastic2.mp3) |

Edit `impactMaterial` in `src/catalog.js` to change the assignments. Catching an object or letting it fly out through another opening produces no impact.

The monster chomps layer trimmed, pitch-shifted CC0 samples from [Anthousai](https://freesound.org/people/Anthousai/sounds/398756/) and [wadaltmon](https://freesound.org/people/wadaltmon/sounds/275015/) with synthesized voices. Web Audio generates pickups, other impacts and rewards. Fredoka is bundled locally through Fontsource under the SIL Open Font License.
