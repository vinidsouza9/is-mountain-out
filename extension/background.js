/*
  Background worker.

  Chrome runs this file in the background, even when the popup is closed.
  Its only job: check the weather every 10 minutes and update the small
  badge on the toolbar icon (YES / MAY / NO).
*/

// Load the shared logic (points, limits, weather.check, ...).
// The leading "/" means the top of the extension folder (where manifest.json is),
// so this finds shared/weather.js next to the website files.
importScripts("/shared/weather.js");


// What the badge shows for each answer. Badge text fits about 4 characters.
const badges = {
    yes:   { text: "YES", color: "#1a9e6a" },  // green
    maybe: { text: "MAY", color: "#d9821e" },  // amber
    no:    { text: "NO",  color: "#5d6f84" },  // slate
    rain:  { text: "NO",  color: "#5d6f84" },
    night: { text: "",    color: "#5d6f84" },  // empty badge at night
    error: { text: "!",   color: "#d0574b" },  // red
};

// Tooltip text when you hover over the icon
const titles = {
    yes:   "Yes! The mountain is out.",
    maybe: "Maybe. It's playing peekaboo.",
    no:    "Nope. It's hiding.",
    rain:  "Nope. Too rainy to see it.",
    night: "It's dark out. Check back in the morning.",
    error: "Couldn't check the sky. Will try again soon.",
};

function setBadge(state) {
    const badge = badges[state];
    chrome.action.setBadgeText({ text: badge.text });
    chrome.action.setBadgeBackgroundColor({ color: badge.color });
    chrome.action.setBadgeTextColor({ color: "#ffffff" });
    chrome.action.setTitle({ title: titles[state] });
}

function updateBadge() {
    weather.check()
        .then((result) => setBadge(result.verdict))
        .catch(() => setBadge("error"));
}


// Background workers can be shut down by Chrome when idle, so setInterval
// isn't reliable here. chrome.alarms wakes the worker up on a schedule instead.
function startSchedule() {
    chrome.alarms.create("refresh", { periodInMinutes: REFRESH_MINUTES });
    updateBadge();
}

// When the extension is installed or updated
chrome.runtime.onInstalled.addListener(startSchedule);

// When Chrome starts
chrome.runtime.onStartup.addListener(startSchedule);

// Every 10 minutes
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "refresh") {
        updateBadge();
    }
});

// The popup sends this message after it checks, so the badge
// matches what the popup just showed
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "verdict") {
        setBadge(message.verdict);
    }
});
