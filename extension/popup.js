/*
  Popup screen code.
  Runs each time you click the toolbar icon. It does a fresh check,
  fills in the card, and tells the background worker to update the badge.
  The weather rules come from ../shared/weather.js (shared with the website).
*/


// =========================================================
// Copy
// Shorter than the website's, since the popup is small.
// =========================================================

const messages = {
    yes:   { badge: "Clear view",    answer: "Yes! It's out.",   subline: "Look southeast. Everyone else already is." },
    maybe: { badge: "Partly hidden", answer: "Maybe.",           subline: "It's playing peekaboo. You might catch the top." },
    no:    { badge: "Hidden",        answer: "Nope. Hiding.",    subline: "Clouds are winning today. It's still there, we promise." },
    rain:  { badge: "Raining",       answer: "Nope. Too rainy.", subline: "Grab a hood. Rainier is somewhere behind all that." },
    night: { badge: "After dark",    answer: "It's dark out.",   subline: "Rainier's off duty until morning." },
    error: { badge: "Offline",       answer: "Can't check.",     subline: "We couldn't reach the weather service. Try again in a minute." },
};

const visitMessages = {
    clear:  "Clear up there right now. Good time to drive up.",
    partly: "Some clouds around the mountain. You might get views between them.",
    cloudy: "Cloudy up there. Maybe pick another day.",
    wet:    "Rain or snow at the mountain. Check road conditions before you go.",
    night:  "Check back in the morning for conditions up there.",
};


// =========================================================
// Screen
// =========================================================

let ui = {
    badgeEl: document.querySelector(".badge"),
    answerEl: document.querySelector(".answer"),
    sublineEl: document.querySelector(".subline"),
    readingsEl: document.querySelector(".readings"),
    visitEl: document.querySelector(".visit"),
    visitTextEl: document.querySelector(".visit-text"),
    timeEl: document.querySelector(".time"),

    formatTime: function (date) {
        return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    },

    // Next sunrise: today's if it hasn't happened yet, otherwise tomorrow's
    nextSunrise: function (data) {
        const sunrises = data[0].daily.sunrise.map((s) => new Date(s));
        return sunrises[0] > new Date() ? sunrises[0] : sunrises[1];
    },

    // state: yes, maybe, no, rain, night or error
    // result: what weather.check() returned, or undefined on error
    show: function (state, result) {
        const copy = messages[state];
        let subline = copy.subline;

        // Can't see it from Seattle, but it's clear at the mountain
        if (state === "no" && result && result.visit === "clear") {
            subline = "Seattle's under the clouds, but it's clear up at the mountain.";
        }
        if (state === "night" && result) {
            subline += " Sunrise is at " + this.formatTime(this.nextSunrise(result.data)) + ".";
        }

        // Rain uses the same look as "no"
        document.body.className = state === "rain" ? "no" : state;

        this.badgeEl.textContent = copy.badge;
        this.answerEl.textContent = copy.answer;
        this.sublineEl.textContent = subline;
        this.renderReadings(result);
        this.renderVisit(result);

        this.timeEl.textContent = this.footerText(state, result);
    },

    // Bottom line. At night, "updates every 10 min" isn't useful, so say when it matters.
    footerText: function (state, result) {
        if (!result) {
            return "";
        }
        if (state === "night") {
            return "The badge will update itself in the morning.";
        }
        return "Checked at " + this.formatTime(new Date()) + ". Badge updates every " + REFRESH_MINUTES + " min.";
    },

    // One small card per point, with a cloud % bar
    renderReadings: function (result) {
        if (!result) {
            this.readingsEl.innerHTML = "";
            return;
        }
        this.readingsEl.innerHTML = result.data.map((d, i) => {
            const clouds = d.current.cloud_cover_low;
            return (
                '<li>' +
                    '<span class="label">' + points[i].label + '</span>' +
                    '<span class="value">' + clouds + '%</span>' +
                    '<div class="bar"><span style="width:' + clouds + '%"></span></div>' +
                '</li>'
            );
        }).join("");
    },

    renderVisit: function (result) {
        if (!result) {
            this.visitEl.hidden = true;
            return;
        }
        this.visitEl.hidden = false;
        this.visitEl.dataset.visit = result.visit;   // style.css colors the dot from this
        this.visitTextEl.textContent = visitMessages[result.visit];
    },
};


// =========================================================
// Start
// =========================================================

weather.check()
    .then((result) => {
        ui.show(result.verdict, result);
        sendToBackground(result.verdict);
    })
    .catch((err) => {
        ui.show("error");
        sendToBackground("error");
        console.error(err);
    });

// Tell background.js the new answer so the badge matches the popup.
// The "if" lets this file also work when opened as a normal page for testing.
function sendToBackground(verdict) {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: "verdict", verdict: verdict }).catch(() => {});
    }
}
