# Is the mountain out?

"The mountain is out" is what Seattle people say on a clear day when you can see Mount Rainier. This project answers that question with live weather data, as a website and as a Chrome extension.

It also answers a second question for anyone thinking of driving up: is it clear *at* the mountain right now?

Weather comes from the free [Open-Meteo](https://open-meteo.com/) API. No API key needed.

## Use the website

Open `index.html` in a browser, or visit the hosted version on GitHub Pages.

https://vinidsouza9.github.io/is-mountain-out/


## Add the Chrome extension

The extension puts a YES / MAY / NO badge on your Chrome toolbar. It updates every 10 minutes, and clicking it opens a small card with the details.

1. Download this repo (green **Code** button, then **Download ZIP**) and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder (the one with `manifest.json` in it).
5. Click the puzzle icon in the toolbar and pin "Is the mountain out?".

## Project structure

```
index.html         website page
style.css          website look
script.js          website screen code

manifest.json      Chrome extension settings (Chrome needs this at the top level)
extension/         extension code: badge (background.js) and popup

shared/weather.js  the weather rules, used by BOTH the website and the extension
images/            photos
icons/             extension icons, also the website's tab icon
fonts/             Plus Jakarta Sans
```

## How it decides

The app checks four points along the view from Seattle to Rainier: downtown Seattle, Renton/Kent, Enumclaw, and the summit.

- **Yes:** low clouds under 25% at every point, mid-level clouds at the summit under 40%, and at least 20 km visibility in Seattle.
- **Maybe:** low clouds under 60% everywhere.
- **No:** anything else, or rain or fog anywhere along the way.
- **Visiting Rainier?:** uses only the weather at the summit.

All limits are at the top of `shared/weather.js`. Change them there and both the website and the extension pick up the change.

## Credits

- Photo of Mount Rainier from Reflection Lake by Vineeta
- Weather data by [Open-Meteo.com](https://open-meteo.com/)
- Font: Plus Jakarta Sans (Open Font License)
