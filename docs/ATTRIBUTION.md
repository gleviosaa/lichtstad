This file lists everything in Lichtstad that was not made for the game, with its source and licence. It is for anyone who wants to share, publish or change the game.

## Map data

| Source | Used for | Licence |
|---|---|---|
| © 3DBAG by tudelft3d and 3DGI | Building shapes | CC BY 4.0 |
| Beeldmateriaal Nederland, through PDOK | Aerial colours of ground and roofs | CC BY 4.0 |
| © OpenStreetMap contributors | Lanes, directions, crossings, stops | ODbL 1.0 |
| AHN, through PDOK | Height of the land | CC0 |
| BGT, through PDOK | Outlines of roads, water and green | CC0 1.0, as registered for the PDOK API |
| Gemeente Eindhoven, "Bomen" | Places and species of the trees | Public domain |

CC BY 4.0 and ODbL 1.0 require the names above to stay visible. The game shows them in the menu, below the list of keys.

## Characters and movement

| Source | Used for | Licence |
|---|---|---|
| MakeHuman base mesh and shape targets, from `github.com/makehumancommunity/makehuman` | Bodies and faces of the townspeople in `public/people/v2/` | CC0, stated in its `LICENSE.ASSETS.md` |
| MakeHuman asset packs `makehuman_system_assets`, `glasses01`, `hats01` and `faceunits01`, from `files.makehumancommunity.org` | Skins, shoes, brows, lashes, glasses, two hat shapes and face movements | CC0 |
| Quaternius, Universal Animation Library (standard version) | Skeleton and movements in `public/models/anims.bin` and `public/people/v2/anims.bin`; `public/people/` holds the simpler figures that sit in vehicles | CC0 1.0, text in `tools/src-assets/LICENSE` |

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
- **Sound and music**: synthesised while you play by `src/core/audio.ts`, `src/core/voices.ts` and, for the car radio, `src/core/radio.ts`. There are no recordings.
- **Buildings, street furniture, vehicles, trees, puzzles and items**: built by code in `src/world/` and `src/game/`.
- **Townspeople's clothes, hair, bags, umbrellas and dogs**: made by the tools in `tools/people/`.
- **The player's figure**: modelled by `tools/build-hero.mjs` on the Quaternius skeleton.
- **The five photographs**: drawn by `src/game/plates.ts`. They show invented scenes, not real pictures or people.

Paid assets: none. Services with running costs: none.

*Checked: 2026-12-29, against `package.json`, `tools/src-assets/` and `tools/geo/`*
