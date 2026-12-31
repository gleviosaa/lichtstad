This file lists everything in Lichtstad that was not made for the game, with its source and licence. It is for anyone who wants to share, publish or change the game.

## Map data

| Source | Used for | Licence |
|---|---|---|
| © 3DBAG by tudelft3d and 3DGI | Building shapes | CC BY 4.0 |
| Beeldmateriaal Nederland, through PDOK | Aerial colours of ground and roofs | CC BY 4.0 |
| © OpenStreetMap contributors | Lanes, directions, crossings, stops, bus lines (`public/world/bus.json`), bus platforms | ODbL 1.0 |
| AHN, through PDOK | Height of the land | CC0 |
| BGT, through PDOK | Outlines of roads, water and green | CC0 1.0, as registered for the PDOK API |
| Gemeente Eindhoven, "Bomen" | Places and species of the trees | Public domain |

CC BY 4.0 and ODbL 1.0 require the names above, and those of 100STYLE below, to stay visible. The game shows them in the menu, below the list of keys.

## Characters and movement

| Source | Used for | Licence |
|---|---|---|
| MakeHuman base mesh and shape targets, from `github.com/makehumancommunity/makehuman` | Bodies and faces of the townspeople in `public/people/v2/` | CC0, stated in its `LICENSE.ASSETS.md` |
| MakeHuman asset packs `makehuman_system_assets`, `glasses01`, `hats01` and `faceunits01`, from `files.makehumancommunity.org` | Skins, shoes, brows, lashes, glasses, two hat shapes and face movements | CC0 |
| Quaternius, Universal Animation Library (standard version) | Skeleton and movements in `public/models/anims.bin` and `public/people/v2/anims.bin`; `public/people/` holds the simpler figures that sit in vehicles | CC0 1.0, text in `tools/src-assets/LICENSE` |
| 100STYLE by Ian Mason, Sebastian Starke and Taku Komura, `zenodo.org/records/8127870`, `doi.org/10.1145/3522618` | Calm walk, old person's posture, walk with hands in pockets and quiet standing in `public/people/v2/anims.bin`. Changed: cut to loops, fitted to the game's skeleton, stride and posture adjusted | CC BY 4.0 |

## Software

| Package | Version | Licence | Part of the built game |
|---|---|---|---|
| `three` | 0.188.0 | MIT | Yes |
| `three-mesh-bvh` | 0.10.1 | MIT | Yes |
| `vite` | 8.4.6 | MIT | No, build tool |
| `typescript` | 7.1.2 | Apache-2.0 | No, build tool |
| `tsx` | 4.23.16 | MIT | No, build tool |
| `meshoptimizer` | 1.3.0 | MIT | No, build tool |
| `puppeteer-core` | 24.43.1 | Apache-2.0 | No, test tool |

## Made for this game

- **Textures**: computed in the browser at start-up by `src/render/textures.ts`.
- **Sound and music**: synthesised while you play by `src/core/audio.ts`, `src/core/voices.ts`, `src/core/music.ts` with the scores in `src/core/songs.ts` and, for the car radio, `src/core/radio.ts`. The tunes were written for this game. There are no recordings.
- **Buildings, street furniture, vehicles, trees, puzzles and items**: built by code in `src/world/` and `src/game/`.
- **Townspeople's clothes, hair, bags, umbrellas and dogs**: made by the tools in `tools/people/`.
- **The player's figure**: modelled by `tools/build-hero.mjs` on the Quaternius skeleton.
- **The five photographs**: drawn by `src/game/plates.ts`. They show invented scenes, not real pictures or people.

Paid assets: none. Services with running costs: none.

*Checked: 2026-12-29, against `package.json`, `tools/src-assets/` and `tools/geo/`*

## Eindhoven directory and signs

Place names, categories, addresses and positions in `src/world/venues.json` are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived directory and its façade associations are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The file includes the Overpass snapshot timestamp and OSM object identifiers (n, w and r denote nodes, ways and relations). Run `node tools/geo/venues.mjs` to refresh it or pass a cached Overpass JSON file as the first argument. Run the content checks after changing the snapshot.

The use and the year of construction of buildings (`src/world/real.json` and the building tiles in `public/world/`) come from the [Basisregistratie Adressen en Gebouwen](https://www.pdok.nl/introductie/-/article/basisregistratie-adressen-en-gebouwen-ba-1) (BAG, Kadaster, public domain) and from the names of buildings in OpenStreetMap (ODbL, as above). Photographs were only looked at; none is used as a texture.

The game estimates street access from the nearest suitable façade and walkable terrain. These signs, window displays and doorways are visual approximations. The people, interiors, events and dialogue are invented for the game. A directory entry does not imply that a business is currently open or that it has an interior in the game.
