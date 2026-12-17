/* Vercel Node function. Set DISCORD_WEBHOOK_URL to a Discord webhook.
   The URL is read on the server and never returned to the browser. */
const fields = require("../lib/platoon-fields");
const intake = require("../lib/intake");

const SUCCESS = "Your listing will appear after review by HeHateMe.";

function buildEmbed(value) {
  const region = fields.regionById(value.region);
  const embed = {
    title: intake.discordSafe("New platoon listing: " + value.name, 240),
    url: value.discord,
    color: 0x4a5d23,
    description: intake.discordSafe(value.pitch, 280),
    fields: [
      { name: "Region", value: intake.discordSafe(region ? region.flag + " " + region.label : value.region, 80), inline: true },
      { name: "Platform", value: intake.discordSafe(value.platform, 40), inline: true },
      { name: "Members", value: String(value.members), inline: true },
      { name: "Playstyle", value: intake.discordSafe(value.playstyles.join(", "), 200) },
      { name: "Discord", value: intake.discordSafe(value.discord, 120) },
      { name: "Contact", value: intake.discordSafe(value.contact, 40) },
      { name: "Rules", value: "Agreed" }
    ],
    footer: { text: "The Rally Point · HeHateMe reviews this before it goes live" },
    timestamp: new Date().toISOString()
  };
  if (value.logo) embed.thumbnail = { url: value.logo };
  return embed;
}

const handler = intake.createHandler({
  envVar: "DISCORD_WEBHOOK_URL",
  bucket: "platoon",
  successMessage: SUCCESS,
  validate: fields.validatePlatoon,
  fingerprint: function (value) {
    return value.discord.toLowerCase();
  },
  buildEmbed: buildEmbed
});

handler._resetForTests = intake.resetForTests;
module.exports = handler;
