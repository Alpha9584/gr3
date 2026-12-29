# Farm 3 walkthrough

Open `index.html` in Chrome (tested). Other recent browsers with WebGL 2 should work but are untested. No server, install or internet connection needed.

- `src/plan.js`: the building, traced from the floor plans. Walls, doors, rooms, roofs, trees, ducks. Edit this to change the layout.
- `src/build.js`: materials, walls, roofs, stairs, collision
- `src/props.js`: furniture, garden, cars, landscape
- `src/sunlight.js`: the three shadow maps of the sun, haze, sun shafts
- `src/upscale.js`: draws fewer pixels when the graphics chip is too slow, enlarges the picture, and prepares all shaders while the game loads
- `src/lod.js`: simple versions of furniture and cars for far away
- `src/ground.js`: the ground (grass, earth, pavers, asphalt and gravel mixed by height) and the grass blades
- `src/trees.js`: trees with less detail far away
- `src/windows.js`: the rooms behind the village windows, and the light in the pool
- `src/real.js`: weathering, reflections, contact shadows, skipping rooms that cannot be seen
- `src/roads.js`: public roads, village, cars, traffic
- `src/farmplans.js`: the plans of Farm 1 and Farm 2 as numbers; `src/farms.js`: builds them and decides what is drawn from how far
- `src/llnplans.js`: the plans of LLN 1 and LLN 2 in Louvain-la-Neuve, 4 km east of the farms in the game; `src/lln.js`: the land, roads, car parks and motorway round them
- `src/life.js`: baked indoor light, people, rain, recorded sounds
- `src/play.js`: driving, talking, the Duck Attack arcade game
- `src/arcade.js`: the games in the gaming rooms: Invoice Snake, Bug Breaker, table football, and which machine plays what
- `src/garage.js`: the car yards of Farm 1 and 2: fences, chargers with cables, wrecks
- `src/shuttle.js`: fast travel, and the Odoo shuttle bus with its passengers
- `src/people.js`: colleagues strolling around every office, their panic when somebody shoots, blood and bodies, and Wajih with his coffee and his fist
- `src/folk.js`: Youssef, Wajih, Hamza, Mark, the swimmer, the man in the kitchen, Cécile, MAO the duck man, and the rusty car
- `src/boss.js`: Fabien. How he finds his way, what he can see, and the chase
- `src/online.js`: other players, riding along in their cars
- `src/report.js`: Ctrl + H saves a picture with your marks and text as a PNG in the download folder. `python3 tools/report.py` prints the place and the marked objects
- `src/save.js`: keeps your day (tasks, ducks, place, time) in the browser, so that a refresh does not reset it
- `src/guns.js`: guns, for players only
- `src/chat.js`: chat, whispers (`/whisper`, `/r`), scoreboard, the "What's new" screen (change `NEWS` to show it again)
- `src/games.js`: duck hunt race, Fabien mode, car race. `src/referee.js` holds the rules and also runs on the server, `src/gamedata.js` the duck places and the lap
- `server/worker.js`, `wrangler.jsonc`: the online part, for Cloudflare
- `src/game.js`: movement, light, sound, map, tasks

## Playing together

The game runs alone when there is no server. To let everybody who opens the site meet, it has to run as a Cloudflare Worker, because static hosting alone cannot pass messages between players:

    npx wrangler deploy

The `name` in `wrangler.jsonc` must be the name of your Worker. Nothing is stored. The names people type are shown to every other visitor.

Text chat works only online. Everybody who is online can read it, and the server does not store it.

## Graphics levels

Pause menu > Graphics. The game looks for the best sharpness that still gives 60 frames a second. "Auto" may also lower the level when that is not enough. The levels are in the table `QL` in `src/game.js`.

The surface textures in `assets/tex.js` are KTX2 files. `tools/ktx2.py` makes them.

## Sources

- Layout: the three GR3 floor plans
- Footprint, public roads and village buildings: © OpenStreetMap contributors (ODbL). `assets/roads.js` and `assets/lln.js` are derived from it and are under the same licence. House heights and looks are estimates
- Car: Blender "Car Demo" by Mike Pan (CC0), simplified, without badges, and reshaped in `src/roads.js` into five bodies
- Roof and ground heights, garden and parking layout: Service public de Wallonie, LiDAR 2021-2022 and orthophotos from 2021 to 2026
- People and their movement: Microsoft Rocketbox avatars (MIT, © 2020 Microsoft). Some clothes, colours and hair were changed for this game
- Recorded sounds: OpenGameArt contributors (CC0)
- Materials, skies, leaves and some furniture: Poly Haven (CC0). Font: Caveat (OFL). Engine: three.js (MIT). Texture decoder: Basis Universal (Apache 2.0). Mesh simplifier: meshoptimizer (MIT)

Indoor light in `assets/light.js` was calculated from the building in `src/plan.js`. If you move walls or windows, the light there will not follow until it is recalculated. The same goes for `assets/vis.js`, which lists the rooms visible from each spot.

## On a phone
Open the link and tap "Enter the farm". On iPhone, Share > Add to Home Screen gives you full screen.
