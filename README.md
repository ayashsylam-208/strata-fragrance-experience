# STRATA — MATTER Collection

An interactive fragrance portfolio by **Salam Alayash**. STRATA is a fictional brand. The fragrances, packaging and prices are concepts created for this independent project.

**Live demo** · [Explore STRATA](https://strata-fragrance-experience.netlify.app/)

[Explore the architecture](#architecture) · [Run locally](#run-locally) · [Read the development log](docs/learning-log.md)

## Three worlds, one collection

The homepage places a bottle at the crown of a spherical pedestal. Drag, swipe or use the arrow keys to move between editions. Each turn carries the outgoing bottle down one side as the next one rises into its own light. The selection stays put until you navigate.

| Edition | Fragrance | Material and motion |
| --- | --- | --- |
| 001 | Amber Veil | Translucent resin, suspended fragments and a viscous amber stream that passes behind and in front of the glass |
| 002 | Mineral Mist | Wet stone, layered mist, droplets and rippled reflections |
| 003 | Obsidian Bloom | Fractured volcanic glass, emerging shards and silver-violet edge light |

Discover a fragrance to move through **Identity, Inspiration, Composition, Craftsmanship and Signature**. Vertical scrolling controls the camera, lighting, type and ingredient imagery. Scroll back to reverse the sequence. Open the product details to inspect the notes and packaging information, then close the panel to pick up at the same position.

## Architecture

The [Next.js app](web/app/) shares the same rendering tools between the collection and the three statically generated fragrance routes.

| Component | Responsibility |
| --- | --- |
| [Collection explorer](web/app/motion-lab/explorer.tsx) | One orbital position drives the bottles, environment, typography, discovery link and edition indicator. Returning from a story restores its edition through the URL fragment. |
| [Studio](web/app/motion-lab/studio.tsx) | Projects transparent bottle artwork into a Three.js scene alongside procedural geometry and custom shaders. Incoming worlds are prepared on navigation intent. |
| [Scene readiness](web/app/scene-ready.tsx) | Shares decoded image data with WebGL and waits for a rendered frame before revealing the canvas. |
| [Fragrance data](web/app/fragrances/collection.ts) | Holds the typed catalogue used by the explorer, narrative and product summary. |
| [Story engine](web/app/fragrances/story/story.tsx) | Maps [native scroll progress](web/app/fragrances/story/progress.ts) to a persistent stage. Each [fragrance script](web/app/fragrances/story/) defines its own shots, movement cues and copy. |

The bottle fronts are high-resolution images. Depth comes from camera framing, foreground occlusion, lighting and the surrounding 3D materials. The [asset study](docs/asset-qa.md) documents the alpha bounds used to keep all three bottles grounded.

## Technology

- **Application** · Next.js 16.5.3 App Router, React 19.3.1 and TypeScript 5.9.3
- **Rendering** · Three.js 0.188.0, React Three Fiber 9.8.2 and GLSL
- **Motion** · GSAP 3.15.1 and ScrollTrigger
- **Interface** · CSS Modules, Tailwind CSS 4.3.5 and Cormorant Garamond
- **Quality checks** · ESLint 9 and Playwright Core with Chrome

See the [package manifest](web/package.json) and [lockfile](web/package-lock.json) for dependencies and resolved versions.

## Run locally

Use Node.js 24 and npm. The application lives in `web/`.

```sh
git clone https://github.com/ayashsylam-208/strata-fragrance-experience.git
cd strata-fragrance-experience/web
npm ci
npm run dev
```

Open [the collection](http://127.0.0.1:3000/). No credentials or external services are required. For absolute social preview URLs, copy [`.env.example`](web/.env.example) to `web/.env.local` and set `SITE_URL` to the intended origin before building.

Run the following from `web/` to check the code and preview the production build on a separate port.

```sh
npm run typecheck
npm run lint
npm run build
npx next start --hostname 127.0.0.1 --port 3187
```

The development server also provides `/asset-lab`, `/hero-lab` and `/motion-lab`. These routes return 404 in production.

## Performance

**Local Chrome measurements from Phase 07.** These observations describe individual runs on the development machine. Device, GPU, network and cache conditions affect the results.

| Check | Observed result |
| --- | --- |
| Homepage image payload, development server with cache disabled | 5,825 KiB before optimization, 995 KiB after, down 83% |
| Production homepage, first completed scene | 1.53 s cold, 0.67 s cached |
| Production homepage, mobile emulation at 4 Mbps, 120 ms latency and 4× CPU throttling | 5.31 s to scene readiness |

The largest saving came from reusing the decoded bottle image and preparing inactive worlds only when needed. Later story textures load separately from the opening composition. Smaller note textures and capped pixel ratios limit mobile GPU work.

## Accessibility

- Switch editions with the keyboard, buttons, drag or swipe. The collection has no autoplay.
- Native scrolling supports touch, keyboard and reverse navigation. Reduced motion uses stable chapter and note compositions.
- The product dialog supports Escape, keyboard focus containment and focus restoration. Its compact mobile sheet scrolls internally when needed.
- A CSS presentation is available when WebGL is unavailable or data saving is preferred.

## Creative process, assets and licensing

Salam Alayash directed the concept, selected the artwork and approved the interactions. OpenAI image generation assisted with bottle and packaging studies, ingredient plates and environmental imagery. Codex assisted with implementation, motion refinement, optimization and QA.

- The project includes original STRATA concept artwork, [bottle masters](assets/source/), lossless WebP derivatives and procedural materials. The [learning log](docs/learning-log.md) records image sources, generation prompts and research references. The [hero backdrop notes](docs/hero-background.md) cover the development study.
- The [asset preparation script](scripts/prepare_assets.py) optionally regenerates bottle variants with Python and Pillow. The prepared files are included.
- Cormorant Garamond is distributed through Fontsource under the [SIL Open Font License 1.1](web/public/licenses/cormorant-garamond.txt). GSAP is used under its [Standard License](https://gsap.com/standard-license/). Other dependencies retain their respective licenses.
- This portfolio is published for inspection. No general reuse license is granted for the project source, branding or artwork. Please request permission before reusing them.
