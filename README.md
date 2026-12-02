Temple Dash

A 3D endless runner in the style of Temple Run, built with JavaScript and Three.js. Run along an ancient stone path through a misty jungle, dodge obstacles, collect golden keys, and escape the chasing guardian wolf before it catches you.

<!-- Add a screenshot: save it as docs/screenshot.png and uncomment the next line --> <!-- ![Temple Dash screenshot](docs/screenshot.png) -->
Gameplay
Run through a jungle temple on a path that never ends.
Switch between three lanes, jump over stone blocks and gaps, and slide under low beams.
Collect coins and 5 golden keys to open the temple portal and win.
You have 3 hearts. Each hit costs a heart and brings the wolf closer.
Pick up power-ups for extra speed, a shield, or a coin magnet.
The run speeds up the further you go.
Controls
Action	Keyboard	Touch
Change lane	← / → or A / D	Swipe left / right
Jump	Space, ↑ or W	Swipe up or Jump button
Slide	↓ or S	Swipe down or Slide button
Dash	Shift	Dash button
Pause	P or Esc	Pause button
Power-ups
Power-up	Effect	Duration
Speed (cyan)	1.5× run speed	6 s
Shield (blue)	Absorbs one hit	10 s
Magnet (pink)	Pulls nearby coins to you	8 s
Getting started

You need Node.js 18 or newer.

bash
git clone https://github.com/poorniman309-jpg/SkyAdventure.git
cd SkyAdventure
npm install
npm run dev

Open the local address shown in the terminal (usually http://localhost:5173).

To create a production build:

bash
npm run build
npm run preview
Project structure
├── index.html
├── public/
├── src/
│   ├── main.js     # game logic, world generation and rendering
│   └── style.css   # HUD, menus and mobile controls
└── package.json
How it works
The world is generated in chunks as you run. Old chunks are removed behind you, so the path is endless.
Stone, bark and leaf textures are generated in code, so there are no image assets to load.
Shared geometries and materials keep memory use steady on long runs.
Tech
JavaScript (ES modules)
Three.js
Vite
Roadmap
[ ] 90° turns and branching paths
[ ] Sound effects and music
[ ] Saved high score
[ ] Rope bridges and waterfalls
Performance tips

If the game stutters on an older phone or laptop, reduce the number of trees in createChunk in src/main.js, or lower the shadow map size in the lighting section.

License

Add a license of your choice, for example MIT, by creating a LICENSE file.