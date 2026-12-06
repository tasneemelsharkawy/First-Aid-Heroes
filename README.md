# First Aid Heroes

A browser-based 3D game that teaches first aid to children. Built with Three.js.

The child creates their own hero, learns short first-aid topics in a storybook mode,
and then practises on themed levels in a cheerful island town. A separate Kit Hunt mode
lets the child walk through a hedge maze in first person and collect the real items of
a first-aid kit.

## Features

- **Hero creator** with saved look between visits
- **Learn** mode with eight short tutorial topics on a cream storybook backdrop
- **Play** mode with themed practice levels (Call for Help, Scraped Knee, Nosebleed,
  Small Burn)
- **Kit Hunt** first-person maze where the child collects real first-aid kit items
- Full keyboard support (Esc, Enter, Space, Arrows, M to mute)
- Works on mouse, touch and keyboard
- Runs offline, no accounts, no network

## How to play

1. Open `game.html` in any modern browser.
2. Click to start, create your hero (first visit only), then choose a mode from the
   main menu.

That is it. No installation, no server.

## How to build from source

Requires Node.js (18+).

    npm install
    node build.mjs

This produces a single self-contained `game.html` file in the project folder. Open it
to play.

## Project structure

Organised by concept, one folder per idea:

    materials/    palette.js, materials.js
    textures/     textures.js and 4 PNG files
    lights/       lights.js
    scene/        createScene.js, studio.js
    town/         town.js
    stages/       stages.js
    maze/         maze.js
    characters/   characters.js, hero.js
    items/        items.js
    animations/   animations.js
    picker/       picker.js
    engine/       engine.js, view.js
    tutorial/     tutorial.js, tutorials.json
    levels/       levels.json
    hud/          hud.js, sound.js, style.css
    main.js       entry point
    index.html    shell with <!--CSS--> and <!--JS--> markers
    build.mjs     esbuild script that produces game.html

## Technical stack

- **Language:** JavaScript (ES modules)
- **3D engine:** Three.js r0.187
- **2D UI:** DOM overlay, plain HTML and CSS
- **Audio:** WebAudio API, synthesised live, no audio files
- **Persistence:** browser `localStorage`
- **Build:** esbuild, one bundle inlined into a single HTML file
- **Deliverable:** one `game.html`, works offline in any modern browser

## Content

Most of what the child sees is driven by data, not code. The practice levels and the
tutorial lessons live as content files that a non-coder can edit without touching the
engine. Every step carries the first-aid reference it came from.

## References

- Flat Stan First Aid guide: Simon Ferris, *A First Aid Guide for our younger children*
  (2015). Primary content and tone reference.
- NHS: public first-aid guidance.
- British Red Cross: first-aid advice for children.
- Egyptian Ambulance Organization: confirmation of the national ambulance number (123)
  used in the Call for Help level.

## Accessibility and safety

- Full keyboard play.
- Generous click hit-boxes for small items.
- Audio does not start until the first user click.
- Colour never carries meaning on its own.
- No blood, no gore; injuries shown as cartoon bandages or soft pink spots.
- No sharp objects in Kit Hunt.
- No user accounts, no network, no tracking.
