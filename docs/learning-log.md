# STRATA · Learning log

## Phase 01 · Bottle assets

- **Alpha.** RGBA stores opacity from 0 (transparent) to 255 (opaque). Check a cutout on chalk, mineral, graphite and a checkerboard. A faint edge pixel can expand the bounds dramatically. Record both nonzero alpha and a 128 threshold.
- **Consistency.** Equal frames with `object-fit: contain` protect proportions. Padding inside the PNG still changes perceived scale and baseline. Compare the three together before adjusting any placement.
- **Sources and variants.** Keep `assets/source` read-only in the workflow. [prepare_assets.py](../scripts/prepare_assets.py) copies the original bytes and writes smaller, verified lossless WebPs into `web/public/assets`. Pillow was already installed. An npm image encoder such as Sharp was unnecessary. Lossy WebP changes fine detail and JPEG drops alpha.
- **Manifest.** [assets-manifest.json](../web/assets-manifest.json) supplies both the lab and the [QA report](asset-qa.md) with one set of measurements. The lab uses unoptimized Next Image so the browser receives the exact format selected.
- **Foundation.** A small App Router project keeps the starter files separate. [Next.js 16 LTS](https://nextjs.org/support-policy) supports the installed [Node version](https://nextjs.org/docs/app/getting-started/installation). TypeScript, Tailwind and native buttons cover this inspection task. npm is the only package manager. Playwright Core drives locally installed Chrome without downloading a browser.

## Reproduce in PowerShell

Start at the extracted project root. Node 24.21.0 and npm 11.19.0 were used. The prepared files are included, so Python is needed only for regeneration.

```powershell
Get-ChildItem -File -Recurse assets/source | Get-FileHash -Algorithm SHA256
python scripts/prepare_assets.py  # optional, requires Pillow with WebP
Set-Location web
npm.cmd ci                       # only needed for a fresh checkout
npm.cmd run build
npm.cmd run dev
```

Open [the lab](http://127.0.0.1:3000/asset-lab) in development. On later visits just run `npm.cmd run dev` in `web`. Optional browser checks are available via `npm.cmd run test:lab` with the dev server running.

**Takeaway.** Compare decoded pixels before trusting a smaller file, then compare the silhouettes in matching frames.

## Phase 05.2C · Amber Veil

The [opening, heart and trail plates](../web/public/assets/amber-veil/) illustrate the six approved scent notes. Rockrose represents the source of labdanum. The artwork makes no formula claims. Gold citrus and red filaments lift through the pour, darker resins settle against it, then pale shavings cross dark vanilla pods. Keep subjects in reading order and check their silhouettes against the brightest part of the liquid.

Each 3:2 transparent WebP carries two independent subjects in equal halves. [The scene](../web/app/fragrances/story/notes.ts) samples each half at a different depth. Derive movement from the same [scrubbed timeline](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) as the text so reversing also reverses the stagger. Reduced motion uses a still per movement. The 960 px set cuts decoded texture area by 61% compared with 1536 px. [Three.js explains the GPU memory cost](https://threejs.org/manual/pages/textures.html).

**Sources and rights.** Original built-in OpenAI image generation, subject to the [applicable terms](https://openai.com/policies/terms-of-use/). No stock files or third-party models shipped. [Unsplash](https://unsplash.com/license) permits commercial use of free photos, but the available angles and light varied. [Poly Haven’s CC0 lemon](https://polyhaven.com/a/lemon) was the wrong citrus. [Rockrose](https://commons.wikimedia.org/wiki/File:Cistus_ladanifer,_Gum_labdanum.jpg) and [benzoin](https://commons.wikimedia.org/wiki/File:Kemenyan_resin_benzoin_resin.JPG) served as research references only.

**Maintenance.** Fiber 9.8.2 constructs the [deprecated clock](https://threejs.org/docs/pages/Clock.html) internally. Check [upstream #3741](https://github.com/pmndrs/react-three-fiber/issues/3741) before changing renderer versions.

<details>
<summary>Generation prompts for the three plates</summary>

Shared direction followed by one subject pair per image.

Create a photorealistic TWO-SUBJECT transparent cutout sheet for an editorial niche fragrance campaign, landscape format 3:2. Two SEPARATE objects suspended weightlessly with no touching or overlap. Left subject entirely within left 46% of frame. Right subject entirely within right 46%. Leave middle vertical strip of frame COMPLETELY transparent. Give equal visual weight, each as large as possible, fully in frame. A small clear margin on all sides. Intense detail, true macro photograph, dramatic low key, warm grazing backlight from upper right, narrow golden rim highlights, soft warm fill from front left, shadows rich with detail, natural imperfections. True photographic texture, subtle tones. No text, graphics, bottle, surface, cast shadows, glow, extra ingredients, borders or background. Real transparent alpha throughout.

**opening** LEFT: A single half of a fresh Calabrian BERGAMOT citrus fruit, its bumpy yellow-green dimpled rind curled over the shoulder, visibly thick pith, cut face angled three quarters toward viewer showing luminous pale gold radial juicy citrus segments with a few glistening juice beads, one short stem with a curved deep olive citrus leaf. RIGHT: an airy, loosely tangled wisp of precious dried SAFFRON threads, deep carmine-red filaments with characteristic wider flared crimson trumpet-shaped ends and a few fine burnt orange lower ends, twisting and separating upward like a hand drawn flame. Close enough to see the delicate ridged textures on each filament. No bowl.

**heart** LEFT: a short flowering sprig of gum rockrose (Cistus ladanifer, source of labdanum), single delicate open crumpled five-petaled white bloom with five distinct dark burgundy spots at petal bases around many small golden stamens, olive-green narrow lanceolate leaves, glistening dark sticky honey-brown labdanum resin on the stem with one dark amber drop hanging beneath. Slight diagonal. RIGHT: a sculptural small floating group of three irregular broken chunks of raw Siam BENZOIN resin tears clustered closely together with tiny gaps. Recognizable mottled powdery pale biscuit and ivory milky inclusions in a waxy deep reddish-brown resin matrix, warm edges, chipped and dusty. No transparent gemstones.

**trail** LEFT: a pair of long, thin, slightly glossy, wrinkled, dark black-brown cured VANILLA bean pods, tips curling, diagonally upward from lower left to upper right in a flowing elegant gesture, one split open to reveal glistening tiny black seeds. One small delicate cream pale yellow vanilla planifolia orchid blossom nestled between them, no leaves. RIGHT: two overlapping warm honey tan REDOLENT SANDALWOOD heartwood splinters showing dense straight fine striated wood grain and irregular freshly split ends, with one large delicate curling paper-thin shaving of the same pale fragrant wood draping from them. Airy elegant diagonal gesture; recognizable natural wood, not cinnamon sticks, not logs.

</details>

## Phase 06 · The collection

Mineral Mist places the reader opposite a pool of light. Ripples, silver sage tones and a drifting camera carry the citrus into the woods. Obsidian Bloom follows a fracture in black glass. The spices lift quickly, the woods settle more slowly and silver light travels back up the bottle. Wet stones evoke mineral accord. For white musk, only the cedarwood half of the source image is shown. Soft mist drifts behind and in front of the wood.

The [stage](../web/app/fragrances/story/story-stage.ts) reuses the studio materials and the selected bottle. Each script sets framing and text. [Note planes](../web/app/fragrances/story/notes.ts) and the [landscape shader](../web/app/fragrances/story/landscape.ts) share scroll progress, with the text and details sheet reading the same note pairs. Check every transition in reverse, especially when depth and labels change together. Keep the focal point inside the portrait crop.

**Assets and rights.** Bottles and carton fronts come from the supplied STRATA artwork. The built-in OpenAI image generator produced the [Mineral Mist](../web/public/assets/mineral-mist/) and [Obsidian Bloom](../web/public/assets/obsidian-bloom/) plates under the [applicable terms](https://openai.com/policies/terms-of-use/). Each folder holds three paired cutouts and one landscape in 960 and 1536 px WebP versions. No third-party stock or new packages were added.

<details>
<summary>Generation prompts for Mineral Mist and Obsidian Bloom</summary>

Use the mist or black direction with each corresponding note pair. The two origin prompts stand alone.

**mist** Create a photorealistic TWO-SUBJECT transparent cutout sheet for an editorial niche fragrance campaign, landscape format 3:2. Two SEPARATE objects suspended weightlessly with no touching or overlap. Left subject entirely within left 46% of frame. Right subject entirely within right 46%. Leave middle vertical strip of frame COMPLETELY transparent. Give equal visual weight, each as large as possible, fully in frame. A small clear margin on all sides. Intense detail, true macro photograph, fresh rain washed dramatic editorial grazing cool daylight from upper right, narrow silver highlights, soft cool fill from front left, shadows rich with detail, natural imperfections. True photographic texture, subtle tones. No text, graphics, bottle, surface, cast shadows, glow, extra ingredients, borders or background. Real transparent alpha throughout.

**black** Create a photorealistic TWO-SUBJECT transparent cutout sheet for an editorial niche fragrance campaign, landscape format 3:2. Two SEPARATE objects suspended weightlessly with no touching or overlap. Left subject entirely within left 46% of frame. Right subject entirely within right 46%. Leave middle vertical strip of frame COMPLETELY transparent. Give equal visual weight, each as large as possible, fully in frame. A small clear margin on all sides. Intense detail, true macro photograph, dramatic low key, strong side grazing silver light from upper right, crisp near-white pearl rim highlights and sculptural dark shadows, subtle violet fill from front left, shadows rich with detail, natural imperfections. True photographic texture, subtle tones. No text, graphics, bottle, surface, cast shadows, glow, extra ingredients, borders or background. Real transparent alpha throughout.

**mist-opening** LEFT: half of a fresh Calabrian BERGAMOT citrus fruit, vibrant yellow-green dimpled rind, visibly thick pith, cut face angled 3/4 toward viewer showing luminous pale gold radial juicy citrus segments with a few glistening juice beads, small curved olive citrus leaf. RIGHT: a diagonal, airy twig of dark teal JUNIPER needles with five large, botanically accurate ripe indigo blue juniper berries with waxy bloom and a few clear dew beads. True fresh green tones, striking silhouettes.

**mist-heart** LEFT: an art-directed cluster of two overlapping rain soaked smooth river stones, one large greenish slate and one small near-black, thin pale mineral veins, with a large glistening clear water droplet hanging from the lower edge to evoke mineral accord. RIGHT: an elegant sprig of CLARY SAGE, silvery green veined ovate fuzzy wrinkled leaves, delicate pale lilac bracts and small two-lipped white and mauve blooms in loose whorls up one curved stem. A couple of clear rain drops. Both objects levitating, no base.

**mist-trail** LEFT: a sculptural split shard of fragrant warm rose tan CEDARWOOD, long straight detailed grain, one curled paper thin wood shaving, a small spray of elegant green cedar needles nestling beside it. RIGHT: White musk visualized as a single luminous pearl-white translucent silk chiffon textile curling in the air like a breath of soft wind. Extremely fine weave, layered sheer folds with realistic luminous edge highlights, sculptural and gentle, floating vertically in an S curve. Only the fabric evokes musk.

**black-opening** LEFT: an airborne tight irregular diagonal constellation of EIGHT distinct dried BLACK PEPPERCORNS, near black and brown small spherical deeply wrinkled surfaces, one cracked showing a pale center. Leave slight space between some peppercorns, clustered vertically. RIGHT: an airborne cluster of three fresh dried pale pistachio GREEN CARDAMOM pods, delicate lengthwise papery ridges, one pod split wide revealing a row of dark seeds inside. A few dark seeds suspended very close to the open pod. Extra close macro texture.

**black-heart** LEFT: an art directed floating group of three small irregular golden frankincense tears, semi translucent pale creamy yellow olibanum resin nuggets, rough dusty whitish crusts on amber interiors, gnarled rounded forms, small gaps. RIGHT: a moody, sculptural patchouli stem bearing three lush deep emerald PATCHOULI leaves, broad heart shaped oval with serrated edges, deeply puckered wrinkled surface and intricate veining. Diagonal, floating, elegant.

**black-trail** LEFT: one sculptural, splintered, dramatic dark almost black OUD agarwood piece, visibly fragmented jagged and porous, a filigree of highly detailed flowing dark resin streaks and lighter golden raw grain. RIGHT: a thick irregular wedge of polished GUAIAC WOOD heartwood with cut end and fractured edge, naturally swirling very fine olive-brown and caramel green dense grain, thin pale tan sapwood edging. Two distinct woods, contrasting textures; suspended on opposing diagonals.

**mist-origin** Ultra wide landscape 3:2, full bleed cinematic macro nature photograph for premium fine perfume, no text, no products. Silence after rain. At water level: a dark luminous blue-green mountain spring below a soft veil of morning fog. On the left third a single crystalline raindrop suspended a few millimeters above a finely detailed concentric water ripple drawing beautiful elliptical rings in the foreground. Dark smooth wet slate rocks with pale veins framing the edges and a few wet fern fronds out of focus at upper left. Diffuse cool sunlight raking from the left, silver sage highlights, water like liquid glass. Right third simple, soft shadowy negative space, dark forest green. Dramatic light, premium real lens, ethereal shadows, minimalist stillness, water surface fills bottom half. No people, no bottles, no extra objects.

**black-origin** Landscape aspect ratio 3:2, edge to edge, dramatic high fashion perfume campaign, full bleed extreme macro photograph of real glossy black volcanic obsidian glass where it fractured. An enormous sculptural wavelike conchoidal fracture formed by nature and its ridges run diagonally from bottom center rising to the upper right. Elegant layered finely rippled black glass texture, cut by one narrow seam of intense silver light with a restraint of purple bounce. A single angular sharp gleaming edge in focus against deep almost black slightly aubergine out of focus shadows. Left third shadowy negative space. Dark, nocturnal, rich tactile sharp details and depth of field, beautiful, not busy. No geometric crystals, no typography, no bottle, no smoke, no fire, no logos, no humans.

</details>
