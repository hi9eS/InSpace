# 2023-2331 OXeall, OXeall InSpace, OXeall Studios. 
## This website is for informational purposes only and does NOT engage in any commercial activity.
#### X/Twitter: @OXeallCorp
#### X/Twitter: @hi9eSs
[WEBSITE (LATEST VERSION)](https://hi9es.github.io/InSpace)


## Local preview

Run `node preview.cjs` with Node.js 20+ and open [InSpace](http://localhost:5173/). No npm install is needed. The loopback server injects a development-only update listener into HTML responses. CSS changes apply in place. Changes to HTML, scripts or images reload the page. The server only reads site files and accepts no uploads. GitHub Pages serves the static files directly.

## Updating the launch schedule

1. Open [the flight editor](editor.html) and choose **Новый полёт**, or select a flight and choose **Создать копию**. The Russian-language editor uses UTC+05:00 for input. Readers see times in their local time zone.
2. Enter the mission name, family, date, status and duration in minutes. Enter a YouTube link or another HTTPS URL if available. The optional phase fields use minutes and seconds, e.g. `1:35`. Choose a revision or create one under **Версия ракеты и ступени**. The revision key combines the family with the modification code. Technical changes apply to all linked flights. To fork a revision, select **Новая / отдельная** and enter a new code. Historical SN57 configurations have separate keys to preserve both sets of measurements.
3. Save to the local journal and use **Предпросмотр**. A draft belongs to this browser and origin. Only the explicit preview URL reads it. Use HTTP for cross-page preview.
4. Download the updated `flights.js` or copy its contents. Review the diff against the current repository version and commit the file through GitHub with an authorized account. Check for newer changes by other editors before publishing. The editor never requests GitHub credentials or writes to the remote repository.

## Editor and local records

- **Проверка журнала** links to suspicious records. Hard errors reject the entire edit. Warnings preserve historical discrepancies for review. In the initial data, two recorded landing times exceed the listed flight duration.
- Check rows or select all search matches for a bulk change. Unfilled fields remain untouched. Undo and redo apply to whole batches in the current session. Each saved change also stores the previous record in **История изменений** across reloads. Restoring a single flight forks the technical revision if its peers have changed.
- **Паспорта ступеней** records stage serials, post-flight repairs and optional flight limits. The first stage uses the mission landing field. The second stage has its own landing result. Matching requires the same family, stage position and serial. Old vehicle SN groups are provisional. They cannot establish actual hardware reuse.
- Drafts, revisions and saved filters are browser-local. Clearing site data removes them. Export the journal before changing devices. The export only contains current records and the shared catalog. A newer published journal triggers conflict handling in the editor.

## Static Pages features

- Press **/** to search flights, vehicles, versions, news and stages at `#search`. In `#schedule`, combine status, text, inclusive local dates, family, revision, site and landing result. Save a named view locally or copy the fragment URL. Shared links exclude the local preview flag.
- `#stages` opens the stage registry. `#analytics` estimates next-flight and first-stage recovery probabilities for a chosen family, revision and date window. Only completed Success/RUD attempts count. Unknown landings are excluded. Each outcome uses a uniform Beta(1,1) prior, posterior mean and equal-tailed 95% credible interval. No estimate appears for an empty sample.
- Open the site online once to install its service worker. Use the browser install command, the install action in the menu when available, or Add to Home Screen. The offline cache is scoped to the project path. Video, comments, remote links and external PDF libraries require connectivity. The legacy remote banner integration is off by default. The ten new features use local static resources only.
- Other routes include `#vehicles/versions`, `#news` and `#game`. The homepage illustration is generated artwork inspired by the original vehicle image. Flight recordings retain their original YouTube links.

## Verification

Run `node --test flight-log.test.cjs operations.test.cjs`. With Playwright and Google Chrome available locally, `node pages-check.cjs` checks the current reference journal, browser interaction, installation criteria, narrow layouts and offline navigation under a temporary loopback `/InSpace/` path. No test runtime is needed on Pages.
