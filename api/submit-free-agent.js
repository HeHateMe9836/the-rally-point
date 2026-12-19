/* Vercel Node function. Set DISCORD_FREE_AGENTS_WEBHOOK_URL to a Discord webhook.
   When that variable is unset or is not a Discord webhook URL, DISCORD_WEBHOOK_URL
   is used so the form works with the existing submissions webhook. The URL is
   read on the server and never returned to the browser. */
const fields = require("../lib/free-agent-fields");
const intake = require("../lib/intake");

const SUCCESS = "Thanks. Recruiters in The Rally Point Discord can see this post.";

function buildEmbed(value) {
  const region = fields.regionById(value.region);
  const who = value.tag || value.discord || "Free Agent";
  return {
    title: intake.discordSafe("Free Agent: " + who, 240),
    color: 0x4a5d23,
    description: intake.discordSafe(value.note, 600),
    fields: [
      { name: "In-game name / T17 ID or Gamertag", value: intake.discordSafe(value.tag || "Not given", 80), inline: true },
      { name: "Discord", value: intake.discordSafe(value.discord || "Not given", 80), inline: true },
      { name: "Region", value: intake.discordSafe(region ? region.flag + " " + region.label : value.region, 80), inline: true },
      { name: "Platform", value: intake.discordSafe(value.platform, 40), inline: true },
      { name: "Playstyle", value: intake.discordSafe(value.playstyles.join(", "), 200) },
      { name: "Preferred roles", value: intake.discordSafe(value.roles.length ? value.roles.join(", ") : "Not given", 200) },
      { name: "Mic", value: intake.discordSafe(value.mic || "Not given", 40), inline: true }
    ],
    footer: { text: "The Rally Point · looking for a platoon" },
    timestamp: new Date().toISOString()
  };
}

const handler = intake.createHandler({
  envVar: "DISCORD_FREE_AGENTS_WEBHOOK_URL",
  fallbackEnvVar: "DISCORD_WEBHOOK_URL",
  bucket: "free-agent",
  successMessage: SUCCESS,
  validate: fields.validateFreeAgent,
  fingerprint: function (value) {
    return (value.tag + "|" + value.discord + "|" + value.note).toLowerCase();
  },
  buildEmbed: buildEmbed
});

handler._resetForTests = intake.resetForTests;
module.exports = handler;
