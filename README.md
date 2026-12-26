# Tern Island

An original 3D open-world game prototype that runs in the browser: an island town, a coast road and a working airport. Walk around, borrow any car, or take a plane up.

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
| E | Get in or out |
| M | Map |

The game shows the other keys for whatever you are doing.
