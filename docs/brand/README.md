# Ennam: print-ready logo files

The Unwind mark from the design mock (`docs/design/ennam-v3-explore.html`), alone and with the name, for stickers, the table card and a T-shirt. [`preview.png`](./preview.png) shows them all, on black and on white.

## The files
Each design comes as an **SVG** (vector: any size, the best file to give a print shop) and a **PNG** (300 DPI, transparent background, 30 cm on its long edge).

| Design | On white paper | On a black T-shirt |
|---|---|---|
| The mark (pink tile, white line) | `mark-paper` | `mark-black` |
| The line alone, in pink (no tile) | | `mark-line-black` |
| Mark + **Ennam**, side by side | `ennam-paper` | `ennam-black` |
| Mark + **Ennam**, name under it | `ennam-stacked-paper` | `ennam-stacked-black` |
| Mark + **எண்ணம்**, side by side | `ennam-tamil-paper` | `ennam-tamil-black` |
| Mark + **எண்ணம்**, name under it | `ennam-tamil-stacked-paper` | `ennam-tamil-stacked-black` |

- **Side by side** suits the table card and a T-shirt chest. **Name under it** suits round or square stickers.
- The name is in the app's font, Anek Tamil, bold, already turned into outlines: the print shop doesn't need the font.

## Colours
| | Paper | Black T-shirt |
|---|---|---|
| Tile, top-left → bottom-right | `#ff7ab6` → `#c8174f` | `#ff8cc2` → `#d6246a` |
| The name | `#d81b6a` | `#ff7ab6` |
| The line on the tile | white | white |

The black versions are brighter, so the pink doesn't look dull on fabric.

## For the print shop
- **T-shirt (DTF or vinyl):** give the `-black` SVG, or the PNG if they ask for one. About 9–10 cm wide on the left chest, or 20–25 cm across the centre.
- **Stickers:** the `-paper` SVG, die-cut with a thin white border. Keep the mark at least 2 cm wide so the line stays crisp.
- **Table card:** the side-by-side `-paper` version, about 12 cm wide.

## Ready to print (A4)
| File | What it is |
|---|---|
| `table-card-ennam.pdf` | Table card: A4 landscape, fold along the dashed line; the mark and **Ennam** on the lower half, about 24 cm wide |
| `table-card-ennam-tamil.pdf` | The same card with **எண்ணம்**, about 24.5 cm wide |
| `stickers-a4.pdf` | One A4 sticker sheet on a cutting grid (3 columns × 8 rows; the marks take two rows, the names two columns). Top half with a 3 mm white border (cut the grid, then trim on the grey outline), bottom half without. The mark (paper and black, 4.5 cm), the line alone (5.6 cm), **Ennam** (8 cm), **எண்ணம்** (8.8 cm), and a *Speak. Shape. Rehearse.* sticker (Home's headline) |

Print each at **100% ("Actual size")**, not "Fit to page", or the sizes change. The table cards on thick paper (200–300 gsm) stand best; the stickers on A4 sticker paper. Each has a `.preview.png` to look at first.

### CMYK versions (for print shops: pink, not red)
The files above are in screen colour (RGB). A printer turns RGB into its four inks itself, and the deep pinks come out red: `#c8174f` becomes about C0 M88 Y60 K22, which is crimson in ink. The `-cmyk` files give the printer the ink directly, with high magenta and little yellow:

| Colour | Screen | Ink in the CMYK files |
|---|---|---|
| Light (tile, top-left) | `#ff7ab6` | C0 M55 Y0 K0 |
| The name | `#d81b6a` | C0 M100 Y10 K0 |
| Deep (tile, bottom-right) | `#c8174f` | C0 M100 Y25 K5 |
| Greys (fold line, cut lines) | | black ink only |

| File | What it is |
|---|---|
| `table-card-ennam-cmyk.pdf`, `table-card-ennam-tamil-cmyk.pdf`, `stickers-a4-cmyk.pdf` | The same pages in CMYK |
| `print-test-pink-cmyk.pdf` | One page to print first: 9 pinks with their ink values, and the logos as the cards print them. Swatch F is the old file's darkest pink in ink: if F and C look alike on the print, the printer is changing the colours itself |

**At the shop:** ask "do you print CMYK PDFs as they are?". If yes, give the `-cmyk` files, with colour correction off. Print the test page first. Glossy sticker paper and coated card keep the pink brighter. The screen previews of the CMYK files are only approximate; the print is what counts.


### Big stickers (A4 landscape, CMYK)
`stickers-big-a4-cmyk.pdf`: the sheet split in two, one sticker on each half, 12.5 cm wide with a 3 mm white border: the line alone (`mark-line-black`, the brighter pinks) and the stacked **எண்ணம்** (`ennam-tamil-stacked-paper`, one piece: the border joins the tile and the name). Cut on the dashed line, then trim on the grey outline.

**For a T-shirt's back, one design per A4 sheet (landscape, CMYK):** `sticker-back-line-a4-cmyk.pdf` (the line alone, 27 cm wide) and `sticker-back-tamil-a4-cmyk.pdf` (the stacked **எண்ணம்**, 24 cm wide, one piece). Print on vinyl sticker paper, which bends with the cloth, and back it with fabric tape at the corners or safety pins from inside.

## The QR code
Opens `https://ennam.onrender.com/`, the live app. The address stays when v2 is deployed, so the printed QR keeps working. Deep pink modules with the mark in the middle; error correction H (it still scans with up to 30% hidden).

| File | What it is |
|---|---|
| `ennam-qr-a4-cmyk.pdf` | Print this: a **tent card from one A4 sheet**. Fold on the three dashed lines into a triangle that stands on the table, the QR (9.6 cm) and "Scan to try Ennam" on both faces, and tape the flap under the top edge. CMYK; the modules print as C5 M100 Y20 K20, dark enough to scan |
| `ennam-qr.svg`, `ennam-qr.png` | For slides and screens (the PNG is 300 DPI, 30 cm) |

Checked: both QRs on the card decode to the URL, in colour and in grey, from a low-resolution render. Test the print with two phones from about 1 m. Card paper (200–300 gsm) stands best.

## The "Try Ennam yourself" card
`try-card-a4-cmyk.pdf`: two A5 landscape cards on one A4 sheet (cut on the dashed line), for the mentors' hands-on round. The QR opens the app; the 10 steps follow the real screens: scan, speak your idea, make it yours (what Ennam understood → Draft my talk), check the draft, fix it by voice, hear it, open Flow, start rehearsal, stop and score, see your report (then Practise this part). Print on 250–300 gsm card and stand it in a holder or against the laptop.

## The animated logo
The header icon's animation, the line drawing itself, 1.8 s, looping:
- `ennam-logo-animated.gif` (on white) and `ennam-logo-animated-dark.gif` (on the dark theme's plum night): on the pink tile, 512 px.
- `ennam-line-animated.gif` (on white) and `ennam-line-animated-dark.gif`: the pink line alone, no tile, 640 px wide.
