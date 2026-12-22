/*
  Shared weather logic for the extension.

  Both the popup (popup.js) and the background worker (background.js)
  load this file, so the yes/maybe/no rules live in one place.
  It's the same logic as the website's script.js, minus the screen code.

  Everything here is a plain global (no import/export) so it works
  with a <script> tag in the popup AND importScripts() in the background.
*/


// =========================================================
// Settings
// =========================================================

// Points along the line of sight from Seattle to the mountain.
// First must be Seattle, last must be the mountain.
const points = [
    { label: "Over Seattle",    lat: 47.6062, lon: -122.3321 }, // downtown
    { label: "South end",       lat: 47.45,   lon: -122.20 },   // around Renton and Kent
    { label: "On the way",      lat: 47.20,   lon: -122.00 },   // around Enumclaw
    { label: "At the mountain", lat: 46.8523, lon: -121.7603 }, // Rainier's summit
];

// Limits for the main answer (view from Seattle)
// lowClouds:  max low cloud cover (%) allowed at any point
// peakClouds: max mid-level cloud cover (%) allowed at the mountain
// visibility: min distance (meters) you can see from Seattle
const limits = {
    yes:   { lowClouds: 25, peakClouds: 40, visibility: 20000 },
    maybe: { lowClouds: 60, peakClouds: 70, visibility: 10000 },
};

// Limits for the visitor answer, checked only at the mountain
const visitLimits = {
    clear:  { lowClouds: 30, midClouds: 40 },
    partly: { lowClouds: 60, midClouds: 70 },
};

const REFRESH_MINUTES = 10;


// =========================================================
// Weather
// =========================================================

let weather = {

    // One Open-Meteo call for all points (comma-separated lat/lon)
    buildUrl: function () {
        return "https://api.open-meteo.com/v1/forecast" +
            "?latitude=" + points.map((p) => p.lat).join(",") +
            "&longitude=" + points.map((p) => p.lon).join(",") +
            "&current=cloud_cover,cloud_cover_low,cloud_cover_mid,visibility,is_day,weather_code" +
            "&daily=sunrise&forecast_days=2" +
            "&timezone=America%2FLos_Angeles";
    },

    // Fetches the data and returns everything the popup or badge needs:
    // { verdict, visit, data }
    // Throws if the request fails, so the caller can show an error.
    check: function () {
        return fetch(this.buildUrl())
            .then((response) => {
                if (!response.ok) {
                    throw new Error("No weather found.");
                }
                return response.json();
            })
            .then((data) => ({
                verdict: this.getVerdict(data),
                visit: this.getVisitVerdict(data),
                data: data,
            }));
    },

    // Main answer: "night", "rain", "yes", "maybe" or "no"
    getVerdict: function (data) {
        const all = data.map((d) => d.current);
        const seattle = all[0];
        const rainier = all[all.length - 1];

        if (seattle.is_day === 0) {
            return "night";
        }

        // Weather codes: 45 and 48 are fog. 51 and up are drizzle, rain, snow, storms.
        const codes = all.map((c) => c.weather_code);
        if (codes.some((code) => code >= 51)) {
            return "rain";
        }
        const isFoggy = codes.some((code) => code === 45 || code === 48);

        // One cloudy spot anywhere along the way is enough to block the view
        const lowClouds = Math.max(...all.map((c) => c.cloud_cover_low));
        const peakClouds = rainier.cloud_cover_mid;
        const visibility = seattle.visibility;

        const passes = (limit) =>
            lowClouds < limit.lowClouds &&
            peakClouds < limit.peakClouds &&
            visibility >= limit.visibility;

        if (!isFoggy && passes(limits.yes)) {
            return "yes";
        }
        if (!isFoggy && passes(limits.maybe)) {
            return "maybe";
        }
        return "no";
    },

    // Visitor answer: "clear", "partly", "cloudy", "wet" or "night".
    // Only looks at the mountain point.
    getVisitVerdict: function (data) {
        const mountain = data[data.length - 1].current;

        if (data[0].current.is_day === 0) {
            return "night";
        }
        if (mountain.weather_code >= 51) {
            return "wet";
        }

        const low = mountain.cloud_cover_low;
        const mid = mountain.cloud_cover_mid;

        if (low < visitLimits.clear.lowClouds && mid < visitLimits.clear.midClouds) {
            return "clear";
        }
        if (low < visitLimits.partly.lowClouds && mid < visitLimits.partly.midClouds) {
            return "partly";
        }
        return "cloudy";
    },
};
