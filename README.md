# 2023-2331 OXeall, OXeall InSpace, OXeall Studios. 
## This website is for informational purposes only and does NOT engage in any commercial activity.
#### X/Twitter: @OXeallCorp
#### X/Twitter: @hi9eSs
[WEBSITE (LATEST VERSION)](https://hi9es.github.io/InSpace)


## Local preview

Run `node preview.cjs` with Node.js 20+ and open [InSpace](http://localhost:5173/). No npm install is needed. The loopback server injects a development-only update listener into HTML responses. CSS changes apply in place. Changes to HTML, scripts or images reload the page. The server only reads site files and accepts no uploads. GitHub Pages serves the static files directly.

## Updating the launch schedule

1. Open [the flight editor](editor.html) and choose **Новый полёт**, or select a flight and choose **Создать копию**. The Russian-language editor uses UTC+05:00 for input. Readers see times in their local time zone.
2. Enter the mission name, family, date, status and duration in minutes. Enter a YouTube link or another HTTPS URL if available. The optional phase fields use minutes and seconds, e.g. `1:35`. The stage data is stored with the flight. The version label groups flights in the vehicle comparison.
3. Save to the local journal and use **Предпросмотр**. A draft belongs to this browser and origin. Only the explicit preview URL reads it. Use HTTP for cross-page preview.
4. Download the updated `flights.js` or copy its contents. Review the diff against the current repository version and commit the file through GitHub with an authorized account. Check for newer changes by other editors before publishing. The editor never requests GitHub credentials or writes to the remote repository.

Run `node --test flight-log.test.cjs` to validate the schedule. The site uses fragment links, including `#schedule`, `#vehicles/versions`, `#analytics`, `#news` and `#game`. The homepage illustration is generated artwork inspired by the original vehicle image. Flight recordings retain their original YouTube links.
