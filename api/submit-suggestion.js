/* Vercel Node function. Set DISCORD_SUGGESTIONS_WEBHOOK_URL to a Discord webhook.
   When that variable is unset or is not a Discord webhook URL, DISCORD_WEBHOOK_URL
   is used so the form works with the existing submissions webhook. The URL is
   read on the server and never returned to the browser. */
const fields = require("../lib/suggestion-fields");
const intake = require("../lib/intake");

const SUCCESS = "Thanks. HeHateMe will read this suggestion.";

function buildEmbed(value) {
  return {
    title: intake.discordSafe("Suggestion: " + value.category, 240),
    color: 0x4a5d23,
    description: intake.discordSafe(value.suggestion, 1500),
    fields: [
      { name: "Category", value: intake.discordSafe(value.category, 80), inline: true },
      { name: "Page or area", value: intake.discordSafe(value.area || "Not given", 120), inline: true },
      { name: "Discord", value: intake.discordSafe(value.discord || "Not given", 80), inline: true }
    ],
    footer: { text: "The Rally Point · suggestion for HeHateMe#9836" },
    timestamp: new Date().toISOString()
  };
}

const handler = intake.createHandler({
  envVar: "DISCORD_SUGGESTIONS_WEBHOOK_URL",
  fallbackEnvVar: "DISCORD_WEBHOOK_URL",
  bucket: "suggestion",
  successMessage: SUCCESS,
  validate: fields.validateSuggestion,
  fingerprint: function (value) {
    return (value.category + "|" + value.suggestion).toLowerCase();
  },
  buildEmbed: buildEmbed
});

handler._resetForTests = intake.resetForTests;
module.exports = handler;
