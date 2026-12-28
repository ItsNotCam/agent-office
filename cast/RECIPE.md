# How to draw a mascot

One OpenArt image per mascot: a sheet of six poses. `build.py` cuts it into sprites.

**Settings:** model `gpt-image-2-5-flare`, mode `image2image`, `aspectRatio` 3:2, `resolutionTier` 1k, `quality` low, `imageCount` 1, png.
**Reference:** Tonkachi, `resource:NSHCgWuAuEUBCUPqo6HS`. One reference costs 7 credits, two cost 10.

## Files

Git holds only what the page uses: `web/img/`, 256 px tall. The drawings in `cast/sheets/`, the 360 px sprites in `cast/out/` and the decor sheets are too big for it, so they exist only on the computer that made them (and in OpenArt).

To add a mascot: run `build.py`, shrink its sprites to 256 px with `photocraft-cli batch` (`image.imageSize`, `bicubicSharper`) into PNGs, then save those as WebP with Pillow, quality 92. PhotoCraft's own WebPs are about four times bigger, because it doesn't compress the transparency.

## Prompt

```
Use the reference image ONLY as the style guide: same illustrator, same chubby kawaii sticker look, same thin warm-brown outline, same jagged little fluffy fur tufts along the cheeks, body and tail, same soft flat colours with barely any shading, same very big wide head on a small plump body (head is more than half of the total height), same tiny w-shaped mouth low on the face, same pink blush ovals with three little hatch lines, same clean white die-cut sticker border around the whole figure.

Draw a NEW character in that exact style: {NAME}, a chubby baby {SPECIES}. {FUR COLOUR + HEX, EARS, FACE MARKINGS, BELLY, PAWS, TAIL}. Clearly a {SPECIES}, not a {LOOKALIKES}. Eyes: big round glossy solid dark-brown discs with two white sparkle highlights, set wide apart and low on the face, NO white of the eye. Signature item: {ITEM: colour, exact shape, where it sits}, worn in every pose. No chef hat, no apron, no pot, no spoon, no other clothes or accessories.

CHARACTER POSE SHEET: exactly 6 drawings of the same {NAME}, in a strict grid of 3 columns by 2 rows, one full figure centred in each equal square cell, wide empty background gaps between all figures, nothing touching or crossing into another cell or the image edge. Same character, same head size, same colours, same {ITEM} in all six. In each row the feet sit on the same baseline. Every sitting pose has exactly two arms and two feet. Every face has two eyes, one blush oval under each eye and one clear brown mouth.

Top row, left to right:
1. TYPING: sitting facing the viewer, head upright, calm focused little smile, both front paws stretched forward towards the viewer and low in front of the tummy, paws side by side, palms down, as if tapping keys. No keyboard, no desk, no laptop.
2. THINKING: sitting facing the viewer, head tilted to one side, one paw touching the chin, the same small brown w-shaped smile as pose 1. The eyes are the same full solid dark-brown discs as in pose 1, with the white highlights at the top.
3. HAND UP: sitting facing the viewer, one arm stretched straight up beside the head, the open paw with pink toe beans clearly HIGHER than the tips of the ears, like a pupil asking a question; other paw resting on the tummy; bright open eyes, small open mouth.
Bottom row, left to right:
4. WORRIED: sitting facing the viewer, ears lowered and tilted outwards to the sides, eyebrows slanted up in the middle, wobbly wavy mouth, big watery shining solid dark-brown eyes, both paws held together at the chest.
5. CHEERING: facing the viewer, both arms thrown up high in a V beside the head, pink toe beans showing, happy closed curved eyes, big open smiling mouth.
6. RUNNING: whole body seen from the side, running towards the RIGHT edge of the image (head on the right, tail on the left), galloping with front legs stretched forward and back legs stretched behind, tail streaming; the big head is turned three-quarters towards the viewer so BOTH eyes, both blush spots and the smile are visible.

Background: one perfectly flat solid pure green #00FF00 everywhere, no glow, no gradient, no shadows on the ground, no grid lines, no panels. Every figure has an even, solid, smooth white sticker border between its brown outline and the green. No text, no letters, no numbers, no sparkles, no hearts, no motion lines, no sweat drops, no floating symbols.
```

## What we learned

- **Never write "eyes looking up".** It gives white eyeballs and broken "thinking" faces.
- **Redraw from scratch, don't edit.** Sending a finished sheet back as a second reference mostly copies its faults.
- **Axolotls:** also send Charlie, `resource:H7UYb7hA8oGHhzcYeiAb`, for anatomy. Open with "The FIRST reference image (cream cat) is the style guide" and "The SECOND reference image is only to show what a chubby axolotl's body and gills look like; do not copy its thick dark lines, blue colour, hat or magnifying glass". Replace the ears and fur wording with gills and smooth skin.
- **Dark characters:** ask for lighter warm-brown inner lines and amber eyes, with "no muzzle patch, no belly patch", and closed eyes drawn in light tan.
- **Green characters or items:** use a #0000FF background and `key="blue"` in the species file. Not for anything strongly blue.
- **Items on the head** must leave both ears visible and never hide the eyes.
- **Raised paw** is the hardest pose. What worked best: "head tilted well over to the LEFT so that the right side of the cell is free; one long straight arm completely outside the head, and the open paw is the HIGHEST point of the whole drawing". With a hat, add "above the hat". For axolotls: "straight up BEHIND the edge of the head, ending in exactly ONE open hand". Afterwards count the feet and hands.
- **Worried ears:** plain "lowered" gives floppy dog ears. Cats: "tilted a little outwards but still standing up as short pointed triangles, pink insides visible". Otters: "still round but tilted slightly outwards, not floppy". With a hat, say "exactly two ears"; extra ones appear here.
- **Transparent sheets:** say "fully opaque background, no transparency". One that comes back transparent is still usable: lay it over the key colour in its `fix_` function, as `fix_kugi` does.
- **Markings:** a few big patches, and name the side of the picture. Small patches and tail tips drift between poses. Knots and side details go on the LEFT, since the raised arm is on the right.
- **Colours:** fur comes out lighter than the hex asked for. Name every paint colour, or green dots appear and get cut out. White characters need a visible tint between mask and fur.
- **Items:** "solid flat colour, no shine, crisp unbroken outline". Glasses: no side arms, no eyelashes, no whiskers. Fine chains smear; a plain thick ring works. Small hats that sit between the ears work best.
- **Faces:** ask for a "clear small oval nose", and check every eye at full size for stray highlights.
- **OpenArt draws 8 images at once for the whole account.** Extra ones are refused and not charged, so send them again.
