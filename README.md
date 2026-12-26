# Windglass: wind sites and webcams

A dashboard for the foiling spots, modelled on Snowglass. Separate from both Snowglass and windfoil-alert: it shares no files with them and sends no alerts. Alerts still come from windfoil-alert on BroadReach.

- **Install-updater.cmd**: double-click once. It fetches live wind now, then every 10 minutes (Windows scheduled task "Windglass spot data"). Uninstall-updater.cmd turns it off.
- **Windglass.html**: the dashboard. Double-click to open in Edge or Chrome.
- **Windglass-wallpaper.html**: the same scene, full-screen and cycling, for Lively Wallpaper. Add it as the web address `file:///C:/GITLOCAL/Windglass/Windglass-wallpaper.html`. Add `?spot=jericho&cycle=0` to stay on one spot.

It opens in **Big cams** view. The ☰ menu has the view (Big cams, Globe, No cams), cycling, which spot to open on, full screen, refresh and, where the browser offers it, Add to home screen. Choices are remembered on each device. The wallpaper keeps the globe; add `?view=big` to change it.

Keys: arrows change spot, M menu, W next view, G full screen, C cycle (favourites only, if you starred any). Click the webcam to enlarge it.

## Spots

Everything about a spot is in **spots.js**: wind range, directions, tide needed, station and webcams. It was copied from windfoil-alert's config on 2026-12-25. The two are not linked, so change both if you want them to agree.

| Spot | Live wind | Webcam |
|---|---|---|
| Tsawwassen Ferry Terminal | Environment Canada, hourly | none known yet |
| Boundary Bay / Centennial | Boundary Bay Weather | Boundary Bay |
| Squamish Spit | Squamish Windsports, May to October | The Spit, Honey Hole, Sea to Sky Gondola |
| Nitinat Lake | none confirmed yet, forecast only | satellite picture |
| Jericho / Spanish Banks | Jericho Sailing Centre, every 30 min | Jericho Beach |

Spot ids for the address: ferry, boundary, squamish, nitinat, jericho.

## What "On now" and "good window" mean

- **On now** uses windfoil-alert's live test: the higher of average and gust reaches the minimum, from one of the spot's directions. Windglass also checks the tide, daylight and that the average is under the maximum.
- **Good window** uses its forecast limits (range, direction, tide, 10 °C, 7:00 to 22:00) plus daylight. It uses one general weather model (Open-Meteo) where the alerts combine several forecasts, so the two can differ. That model usually reads low for thermal spots like Nitinat and Squamish.

BC has stayed on UTC-7 all year since 2026. Windglass uses that fixed offset, because older time zone tables are an hour off in winter.

## Files

`Windglass-updater.ps1` writes `spot-data.js`, `weather-data.js` and `cams/*.jpg` (not in git). `js/data.js` holds the rules, `js/scene.js` the drawn background, `js/app.js` the page. Run the checks with `node tests/test-data.js`.
