# Phase 01 · Bottle QA

All three expected front views decode as 8-bit RGBA PNGs. Each spans alpha 0–255. The edition names, IDs and 50 ML markings agree with the brief. The [manifest](../web/assets-manifest.json) records paths, byte counts, alpha pixel counts, bounds and SHA-256 digests. The public PNG copies match their masters byte for byte.

| Edition | Canvas (px) | PNG bytes | Lossless WebP bytes | Saved |
| --- | ---: | ---: | ---: | ---: |
| 001 Amber Veil | 1083 × 1452 | 1,520,920 | 1,018,552 | 33.03% |
| 002 Mineral Mist | 1086 × 1448 | 1,493,322 | 895,206 | 40.05% |
| 003 Obsidian Bloom | 1086 × 1448 | 1,816,386 | 1,068,750 | 41.16% |
| **Collection** | | **4,830,628** | **2,982,508** | **38.26%** |

Pillow 11.3.0 with libwebp 1.5.0 decoded each WebP back to identical dimensions and identical RGBA bytes, including hidden RGB under zero alpha. Lossy quality 92 gave a smaller total (648,742 bytes) but changed visible RGB values. Only the lossless variants were kept. Switching formats saves transfer bytes when loading WebP alone. Both formats retain full decoded resolution.

## Framing and transparency

Bounds use pixels from the top left, with right and bottom excluded. The second threshold estimates the solid silhouette for comparison. No pixels were cropped, cleaned, stretched or repositioned.

| ID | Alpha > 0 | Alpha ≥ 128 | Height at ≥ 128 | Bottom margin |
| --- | --- | --- | ---: | ---: |
| 001 | 27, 7, 1069, 1428 | 129, 91, 935, 1331 | 85.4% | 121 px |
| 002 | 66, 91, 1039, 1440 | 108, 97, 938, 1366 | 87.6% | 82 px |
| 003 | 0, 19, 1070, 1448 | 116, 63, 967, 1384 | 91.2% | 64 px |

- **001** has the shortest apparent height and sits highest above the frame base. Its canvas is 3 px narrower and 4 px taller than the other two.
- **002** has the largest horizontal offset. Its silhouette center sits 20 px left of the canvas center. The pale cap and curved matte facets remain distinct.
- **003** fills the most height. The left and bottom edges contain 43 faint pixels with alpha 1/255. The main silhouette clears both edges. A crop based on any nonzero alpha would be misleading.

The [form study](../brand/references/product-form-study.png) shows a common baseline. Approve or flag each bottle separately and decide whether to align apparent heights and bases in future presentation frames. The lab preserves the supplied spacing.

## Original SHA-256

| ID | Master under `assets/source/` | SHA-256 |
| --- | --- | --- |
| 001 | `amber-veil/bottle-front.png` | `25e57e66e98e3ee74cb1cfe2a369f6f39b4f62fd8321f45ce50cfc62184d96ed` |
| 002 | `mineral-mist/bottle-front.png` | `6174bed27669563cbf74690c559c053bd7ac8d75bbb4765b40e6a882b3576135` |
| 003 | `obsidian-bloom/bottle-front.png` | `99945eac5a03741b29b13ccf2c650b32bf12729445715e10bb3d0f62bbc03cc4` |
