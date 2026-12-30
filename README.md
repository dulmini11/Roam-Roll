# Roam & Roll 🏁

A free 3D car racing game that runs in the browser. Pick a car, pick a place and drive. There is nothing to download.

**[Play it here](https://roam-roll.vercel.app)** (best on a computer with a keyboard)

![Roam & Roll](public/share.jpg)

## Features

- 15 cars and 6 locations
- Time trials, checkpoint runs, races against other cars and police chases
- Drifting with tyre smoke, skid marks and points
- 3D garage with paint colours and race numbers
- Cars and locations that unlock as you score
- Engine sound that follows the speed of the car, and race music, each with its own switch
- Scores, best times and progress saved in the browser

## Locations

| Location | Challenges |
|---|---|
| Maple Village | Beat the clock |
| Mini Raceway | Beat the clock, one-on-one race |
| Island Circuit | Checkpoint run, police chase |
| Downtown Speedway | Don't wreck the car, police chase |
| Neon Nights | Police chase, night race |
| Ocean Avenue | Street race, police chase |

## Controls

| Key | Action |
|---|---|
| ↑ ↓ | Go / brake |
| ← → | Steer |
| Space + ← → | Drift |
| B | Look behind |
| R | Back on the road |
| M | Car sound on / off |
| N | Music on / off |
| Esc | Pause |

Phones can open the site and look around, but racing needs a computer.

## Tech stack

- **React** and **Vite**
- **Three.js** with **React Three Fiber**, **Drei** and **React Postprocessing**
- **Web Audio API** for the engine and button sounds
- **Cloudflare R2** for the 3D models
- **Vercel** for hosting

## How it works

- **Car physics:** written in JavaScript for this game, with no physics library. Every car has its own top speed, acceleration, braking and grip. See [`src/drive/physics.js`](src/drive/physics.js).
- **Races:** laps, timers, checkpoints, rivals and the police car are in [`src/drive`](src/drive). The rules of each location are in [`src/locations/rules.js`](src/locations/rules.js).
- **Model loading:** in development the models come from `public/models`. The finished build loads them from Cloudflare R2.

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/dulmini11/Roam-Roll.git
cd Roam-Roll
npm install
npm run dev
```

Then open the address shown in the terminal.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the game for development |
| `npm run build` | Makes the finished build in `dist` |
| `npm run preview` | Opens the finished build |

`VITE_ASSET_URL` in `.env.production` is the public address of the models. Leave it empty to use the local files.

## Project structure

```text
src/
  drive/      car physics, race rules, sound and race screens
  game/       game page and loading screen
  garage/     car selection and paint room
  landing/    home page
  locations/  location cards and rules
  world/ mini/ island/ town/ night/ miami/   the six tracks
  progress/   my progress page
  about/      about and credits pages
  shared/     cars, scores, locks and helpers
```

## Credits

Some 3D models were made by other creators and keep their own licences. Their names and links are on the credits page inside the game.

[React Immersive](https://react-immersive.liveroom.dev) helped with the 3D interactions.

Made by [Dulmini Wanigasekara](https://github.com/dulmini11) as a free-time project. See more of my work in [my portfolio](https://dulmini.netlify.app).
