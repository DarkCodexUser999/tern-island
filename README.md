# CSMIA Simulator

An unofficial, fan-made 3D open-world game that runs in the browser: a working airport, the city around it and a coast road. Walk around, borrow any car, catch a flight, or take a plane up yourself.

## The airport

The terminal takes its style and layout from Terminal 2 at Mumbai's Chhatrapati Shivaji Maharaj International Airport: a white coffered roof on flared columns, check-in under one big hall, central security, then gates and concourses fanning out behind it, with arrivals on the floor below. It is scaled down and is not a copy of the real floor plan. This project is not connected with or endorsed by the airport or the companies that run it. The airline, flights and shops are invented.

To take a flight:

1. Check in at a kiosk or a free desk with **E**. You get a boarding pass.
2. Walk through security, straight ahead.
3. Wait for gate 1 to open. Sitting down with **E** passes the time faster.
4. Walk down the boarding bridge and press **E** at the aircraft door.
5. In your seat, **E** speeds up the wait on the ground and skips ahead in the air. **C** switches to the outside view.

The flight circles the island and lands back at gate 1. Around you, passengers check in and board, crews load bags and fuel the jet, and a tug pushes it back.

## Run it

There is nothing to install or build. The page loads its scripts from the same folder, so serve it over a local web server instead of opening the file directly:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. You need an internet connection, because [Three.js](https://threejs.org) and the font load from a CDN.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Sprint |
| C | Walk or jog; in a plane seat, change view |
| Space | Jump |
| E | Use, sit, get in or out |
| M | Map |
| 0 to 9 | Graphics LEVEL |

The game shows the other keys for whatever you are doing.

## Graphics LEVELs

Every visual upgrade sits behind one number, so you can switch between them while you play and see what each one adds. The game starts at the highest LEVEL that is finished.

| LEVEL | What it adds |
| --- | --- |
| 0 | How the game first looked |
| 1 | A full world: about 202,000 small parts (wall panels, window frames, balconies, pipes, signs, wires, airfield equipment), each kind drawn as one instanced mesh, with plain silhouettes on the far shore |
| 2 | Real materials: colour, slope, roughness and occlusion for each surface, all worked out from the same height picture, in real sizes |

LEVELs 3 to 9 are not built yet and look like LEVEL 2. The rules that place things are in `city.js`, the parts in `parts.js` and the materials in `surface.js`.

Everything random starts from a fixed seed, so the same moment always gives the same picture.

## Screenshots without a window

On a Mac, `tools/shot` opens the game in the browser engine that comes with macOS, freezes it at a moment you choose and saves what the camera sees:

```bash
tools/shot --level 0,1,2 --at 12 --view apron --hour 16 --out apron.png
```

`--view` takes a name (`start`, `kerb`, `hall`, `apron`, `field`, `town`, `air`, `sky`) or six numbers: where the camera is and the point it looks at. The first run compiles the script, which needs Apple's command line tools. In any browser, `index.html?freeze=12&view=apron&level=0` shows the same frozen moment, and adding `&show=colour`, `rough`, `metal`, `normal` or `ao` shows one map on its own.
