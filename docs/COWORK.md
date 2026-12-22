# convert: working notes

The page at https://usegis.org/convert and the npm command `sgmj001-to-dims`: an SGMJ001 street extract in, street
ranges out. This repo is public, so these notes cover only what it does and how it's kept.

- **For county elections staff.** The page comes first, because many can't install Node. Plain words, no jargon.
- **One converter:** `public/convert.js`, used by the page and by `bin/sgmj001-to-dims.js`. Plain JavaScript, no build
  step and no dependencies, so county IT can read what runs.
- **Nothing is uploaded.** The Content-Security-Policy in `public/index.html` allows only this site's own files and no
  connections. Keep it that strict: no analytics, fonts or scripts from anywhere else. No web worker either, since a
  worker doesn't follow the page's policy.
- **Nothing is dropped quietly:** mail drops and precinct portions are kept, and rows left out are counted.
- `style.css`, `usegis.svg`, `grid.svg` and `favicon.ico` follow usegis.github.io, copied so the page stands alone.
- `make check` before every commit. Test data is made up: never a real extract, address or parcel number in this repo.
- Pushing `main` publishes the page. Woodie pushes, or says yes first.
