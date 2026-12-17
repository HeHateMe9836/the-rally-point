/* Vercel Node function. Set DISCORD_SPONSOR_WEBHOOK_URL to a Discord webhook.
   The URL is read on the server and never returned to the browser. */
const fields = require("../lib/partner-fields");
const intake = require("../lib/intake");

const SUCCESS = "Thanks. HeHateMe will review this and follow up.";

function buildEmbed(value) {
  return {
    title: intake.discordSafe("Partnership inquiry: " + value.brand, 240),
    url: value.website,
    color: 0xc6a15b,
    description: intake.discordSafe(value.message, 1000),
    fields: [
      { name: "Website", value: intake.discordSafe(value.website, 300) },
      { name: "Contact", value: intake.discordSafe(value.contactName, 80), inline: true },
      { name: "Email or Discord", value: intake.discordSafe(value.contact, 120), inline: true },
      { name: "Budget", value: intake.discordSafe(value.budget, 40), inline: true },
      { name: "Interested in", value: intake.discordSafe(fields.optionLabels(value.options).join(" · "), 1024) }
    ],
    footer: { text: "The Rally Point · partnership inquiry" },
    timestamp: new Date().toISOString()
  };
}

const handler = intake.createHandler({
  envVar: "DISCORD_SPONSOR_WEBHOOK_URL",
  bucket: "partner",
  successMessage: SUCCESS,
  validate: fields.validatePartner,
  fingerprint: function (value) {
    return (value.brand + "|" + value.contact).toLowerCase();
  },
  buildEmbed: buildEmbed
});

handler._resetForTests = intake.resetForTests;
module.exports = handler;
