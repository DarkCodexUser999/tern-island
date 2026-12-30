# Tern Island

An original 3D open-world game prototype that runs in the browser: an island town, a coast road and a working airport. Walk around, borrow any car, catch a flight, or take a plane up yourself.

## The airport

The terminal takes its style and layout from Terminal 2 at Mumbai's Chhatrapati Shivaji Maharaj International Airport: a white coffered roof on flared columns, check-in under one big hall, central security, then gates and concourses fanning out behind it, with arrivals on the floor below. It is scaled down and is not a copy of the real floor plan. The airline, flights and shops are invented.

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

The game shows the other keys for whatever you are doing.
