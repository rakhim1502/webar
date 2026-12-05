# assets/

Put your files here using **exactly** these names (or change the paths in `config.js`):

| File | Required? | What happens if it's missing |
|---|---|---|
| `card.jpg` | Needed to compile the target | The compiler page asks you to pick an image; the AR hint shows no card thumbnail |
| `targets.mind` | **Yes** (AR can't start without it) | The page shows setup instructions instead of AR |
| `model.glb` | Optional | An animated placeholder shape (torus knot in your brand colour) |
| `intro.mp4` | Optional | A designed "Intro video – coming soon" panel |
| `icons/*.svg` | Included | Buttons fall back to the first letter of the label |

Create `targets.mind` from `card.jpg` with `tools/compile.html` (see the main README).
