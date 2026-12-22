/*
  Is the mountain out? (website)

  How it works, in short:
  1. shared/weather.js (loaded before this file) asks Open-Meteo for the
     current clouds at 4 points between Seattle and Mount Rainier, and
     decides two answers:
     - Main answer: can you see Rainier from Seattle?
       (yes, maybe, no, rain or night)
     - Visitor answer: is it clear AT the mountain?
       (clear, partly, cloudy, wet or night)
  2. This file shows those answers on the page: text, cloud cards,
     and the body class that changes the look in style.css.
  3. It repeats every 10 minutes.

  The weather rules (points, limits, API call) are in shared/weather.js,
  because the Chrome extension uses the same file. Change a rule there
  and both the website and the extension pick it up.

  This file has 3 parts: Copy, Screen, Start.
*/

// =========================================================
// 1. Copy
// Everything the audience reads. Each answer has a short badge,
// one headline and a few sublines. One subline is picked at random each time,
// so the page doesn't say the exact same thing every visit.
// =========================================================

const messages = {
    yes: {
        badge: "Clear view",
        answer: "Yes! The mountain is out.",
        sublines: [
            "Go find a hill, a ferry deck or a top-floor window.",
            "Look southeast. Everyone else already is.",
            "This doesn't happen every day. Go take a look.",
        ],
    },
    maybe: {
        badge: "Partly hidden",
        answer: "Maybe. It's playing peekaboo.",
        sublines: [
            "Clouds are drifting through. You might catch the top.",
            "Worth a look, but don't get your hopes up.",
        ],
    },
    no: {
        badge: "Hidden",
        answer: "Nope. It's hiding.",
        sublines: [
            "Clouds are winning today. It's still there, we promise.",
            "Classic Seattle gray. Try again tomorrow.",
        ],
    },
    rain: {
        badge: "Raining",
        answer: "Nope. Too rainy to see it.",
        sublines: [
            "Grab a hood. Rainier is somewhere behind all that.",
            "It's raining between here and the mountain. Check back when it clears.",
        ],
    },
    night: {
        badge: "After dark",
        answer: "It's dark out.",
        sublines: [
            "Rainier's off duty until morning.", // the sunrise time gets added after this
        ],
    },
    error: {
        badge: "Offline",
        answer: "Can't see the sky right now.",
        sublines: [
            "We couldn't reach the weather service. Try again in a minute.",
        ],
    },
};

// The "Visiting Rainier?" line. One message per visitor answer.
const visitMessages = {
    clear:  "Clear up there right now. Good time to drive up.",
    partly: "Some clouds around the mountain. You might get views between them.",
    cloudy: "Cloudy up there. Maybe pick another day.",
    wet:    "Rain or snow at the mountain. Check road conditions before you go.",
    night:  "Check back in the morning for conditions up there.",
};

// Small line shown under the cloud cards
const READINGS_NOTE = "How cloudy the sky is between you and Rainier.";



// =========================================================
// 2. Screen
// Everything that changes what the user sees.
// =========================================================

let ui = {
    // Grab the HTML elements once so we don't search for them every time
    badgeEl: document.querySelector(".badge"),
    answerEl: document.querySelector(".answer"),
    sublineEl: document.querySelector(".subline"),
    readingsEl: document.querySelector(".readings"),
    noteEl: document.querySelector(".readings-note"),
    timeEl: document.querySelector(".time"),
    visitEl: document.querySelector(".visit"),
    visitTextEl: document.querySelector(".visit-text"),

    // Adds the "loading" class, which makes the answer pulse (see style.css)
    setLoading: function () {
        document.body.classList.add("loading");
    },

    // Picks one random item from a list
    pick: function (list) {
        return list[Math.floor(Math.random() * list.length)];
    },

    // Formats a Date as "7:56 AM" in the user's own format
    formatTime: function (date) {
        return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    },

    // The next sunrise: today's if it hasn't happened yet, otherwise tomorrow's.
    // Open-Meteo gives times like "2026-12-21T07:56" in Seattle time.
    nextSunrise: function (data) {
        const sunrises = data[0].daily.sunrise.map((s) => new Date(s));
        return sunrises[0] > new Date() ? sunrises[0] : sunrises[1];
    },

    // Main update. state is one of the keys in messages (yes, no, night, ...).
    // data is the API result, or undefined if the call failed.
    // visit is the visitor answer (clear, partly, ...), or undefined.
    show: function (state, data, visit) {
        const copy = messages[state];
        let subline = this.pick(copy.sublines);

        // Special case: can't see it from Seattle, but it's clear at the mountain.
        // The usual "clouds are winning" line would contradict the visitor line.
        if (state === "no" && visit === "clear") {
            subline = "Seattle's stuck under the clouds, but it's clear up at the mountain.";
        }

        // At night, tell people when to come back
        if (state === "night" && data) {
            subline += " Sunrise is at " + this.formatTime(this.nextSunrise(data)) + ".";
        }

        // Set the body class, which changes the look in style.css.
        // Rain uses the same foggy look as "no".
        document.body.className = state === "rain" ? "no" : state;

        // textContent (not innerHTML) so text is never treated as HTML
        this.badgeEl.textContent = copy.badge;
        this.answerEl.textContent = copy.answer;
        this.sublineEl.textContent = subline;
        this.renderReadings(data);
        this.timeEl.textContent = this.footerText(state, data);
        this.renderVisit(visit);
    },

    // Shows or hides the "Visiting Rainier?" line.
    // data-visit on the element lets style.css color the dot (green, amber, ...).
    renderVisit: function (visit) {
        if (!visit) {
            this.visitEl.hidden = true;
            return;
        }
        this.visitEl.hidden = false;
        this.visitEl.dataset.visit = visit;
        this.visitTextEl.textContent = visitMessages[visit];
    },

    // Text at the bottom of the card
    footerText: function (state, data) {
        if (!data) {
            return "";
        }
        if (state === "night") {
            return "Leave this page open and it'll update itself in the morning.";
        }
        return "Checked at " + this.formatTime(new Date()) + ". Updates every " + REFRESH_MINUTES + " minutes.";
    },

    // Builds one cloud card per point from the data
    renderReadings: function (data) {
        // No data (error): clear the cards and the note
        if (!data) {
            this.readingsEl.innerHTML = "";
            this.noteEl.textContent = "";
            return;
        }

        // One <li> per point. map() turns each point into an HTML string,
        // and join("") glues them together. The bar's width is the cloud %.
        this.readingsEl.innerHTML = data.map((d, i) => {
            const clouds = d.current.cloud_cover_low;
            return (
                '<li>' +
                    '<span class="label">' + points[i].label + '</span>' +
                    '<span class="value">' + clouds + '%</span>' +
                    '<div class="bar"><span style="width:' + clouds + '%"></span></div>' +
                '</li>'
            );
        }).join("");

        this.noteEl.textContent = READINGS_NOTE;
    },
};



// =========================================================
// 3. Start
// =========================================================

// Runs one check and updates the screen.
// weather.check() comes from shared/weather.js and returns
// { verdict, visit, data }, or fails if the API can't be reached.
function refresh() {
    ui.setLoading();

    weather.check()
        .then((result) => ui.show(result.verdict, result.data, result.visit))
        .catch((err) => {
            ui.show("error");
            console.error(err);
        });
}

// "Check again" button runs a fresh check
document.querySelector(".refresh").addEventListener("click", refresh);

// First check when the page opens
refresh();

// Then again every 10 minutes (setInterval takes milliseconds).
// REFRESH_MINUTES is set in shared/weather.js.
setInterval(refresh, REFRESH_MINUTES * 60 * 1000);
