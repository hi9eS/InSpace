# 2023-2331 OXeall, OXeall InSpace, OXeall Studios. 
## This website is for informational purposes only and does NOT engage in any commercial activity.
#### X/Twitter: @OXeallCorp
#### X/Twitter: @hi9eSs
[WEBSITE (LATEST VERSION)](https://hi9es.github.io/InSpace)


## Local preview

Run `node preview.cjs` with Node.js 20+ and open [InSpace](http://localhost:5173/). No npm install is needed. The loopback server injects a development-only update listener into HTML responses. CSS changes apply in place. Changes to HTML, scripts or images reload the page. The server only reads site files and accepts no uploads. GitHub Pages serves the static files directly.

## Updating the launch schedule

The site reads the public catalog from `flights.js`. Update this file in the publishing branch to change the schedule. Flight dates use UTC+05:00 and are shown in each reader's local time zone. The fields `nameId` and `versionId` link a flight to a technical revision. Keep both historical SN57 revisions distinct. Validate changes before publishing.

## Static Pages features

- Use the speed button beside pause to cycle through 1×, 2× (default) and 4× playback. The browser remembers the setting. The speed affects playback only, including after an automatic profile change.
- The homepage cycles through two illustrative profiles independently of the flight archive. Select a profile to restart it. Playback pauses off screen and starts paused with reduced motion. The suborbital Ship splashes down. The orbital Ship and both Boosters land on legs at the launch site.
- `trajectory.js` uses compressed playback and a schematic altitude scale. Ascent, recovery and atmospheric flight use interpolated milestones. The orbital example uses a spherical, non-rotating Earth, a 260 km circular orbit and a 40 s retrograde burn at 2 m/s². After a full revolution the Ship continues to the burn point selected for the return arc. The gravitational integration ends at 100 km altitude. These values are independent of recorded missions.
- Press **/** to search flights, vehicles, versions, news and stages at `#search`. In `#schedule`, combine status, text, inclusive local dates, family, revision, site and landing result. Save a named view locally or copy the fragment URL. Shared links exclude the local preview flag.
- `#stages` opens the stage registry. `#analytics` estimates next-flight and first-stage recovery probabilities for a chosen family, revision and date window. Only completed Success/RUD attempts count. Unknown landings are excluded. Each outcome uses a uniform Beta(1,1) prior, posterior mean and equal-tailed 95% credible interval. No estimate appears for an empty sample.
- Open the site online once to install its service worker. Use the browser install command, the install action in the menu when available, or Add to Home Screen. The offline cache is scoped to the project path. Video, comments, remote links and external PDF libraries require connectivity. The legacy remote banner integration is off by default.
- Other routes include `#vehicles/versions`, `#news` and `#game`. The homepage illustration is generated artwork inspired by the original vehicle image. Flight recordings retain their original YouTube links.

## Verification

Run `node --test flight-log.test.cjs operations.test.cjs trajectory.test.cjs`. With Playwright and Google Chrome available locally, `node pages-check.cjs` checks the current reference journal, browser interaction, installation criteria, narrow layouts and offline navigation under a temporary loopback `/InSpace/` path. No test runtime is needed on Pages.
