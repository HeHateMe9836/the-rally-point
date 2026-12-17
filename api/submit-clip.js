/* Vercel Node function. Set DISCORD_WEBHOOK_URL to a Discord webhook.
   The same submissions webhook as platoon listings. The URL is read on
   the server and never returned to the browser. */
const fields = require("../lib/clip-fields");
const intake = require("../lib/intake");

const SUCCESS = "Thanks. HeHateMe will review this clip. Once it's approved, it shows on your player profile, your platoon's HQ, and the Videos page.";

function clipEntry(value) {
  var entry = {
    youtubeId: value.youtubeId,
    title: value.title,
    creator: value.gamerTag
  };
  if (value.platoon && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.platoon)) {
    entry.platoonSlug = value.platoon;
  }
  if (value.category && value.category !== "General highlight") entry.category = value.category;
  return entry;
}

function buildEmbed(value) {
  var embedFields = [
    { name: "YouTube ID", value: intake.discordSafe(value.youtubeId, 11), inline: true },
    { name: "Gamer tag", value: intake.discordSafe(value.gamerTag, 40), inline: true },
    { name: "Category", value: intake.discordSafe(value.category, 80), inline: true },
    { name: "Title", value: intake.discordSafe(value.title, 120) },
    { name: "Platoon", value: intake.discordSafe(value.platoon || "Not given", 80), inline: true },
    { name: "Watch", value: intake.discordSafe(value.youtubeUrl, 80), inline: true },
    {
      name: "Add to js/clips.js after approval",
      value: intake.discordSafe(JSON.stringify(clipEntry(value)), 1000)
    }
  ];
  if (value.platoon && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.platoon)) {
    embedFields.push({
      name: "Platoon note",
      value: "This looks like a name, not a directory slug. Set platoonSlug yourself when you approve it."
    });
  }
  return {
    title: intake.discordSafe("New clip: " + value.title, 240),
    url: value.youtubeUrl,
    color: 0x4a5d23,
    description: intake.discordSafe(value.notes || "No extra notes. YouTube ID " + value.youtubeId + " is ready to review.", 500),
    fields: embedFields,
    footer: { text: "The Rally Point · approve by adding this YouTube ID to js/clips.js. It then shows on the player profile, platoon HQ, and Videos feed." },
    timestamp: new Date().toISOString()
  };
}

const handler = intake.createHandler({
  envVar: "DISCORD_WEBHOOK_URL",
  bucket: "clip",
  successMessage: SUCCESS,
  validate: fields.validateClip,
  fingerprint: function (value) {
    return (value.youtubeId + "|" + value.gamerTag).toLowerCase();
  },
  buildEmbed: buildEmbed
});

handler._resetForTests = intake.resetForTests;
module.exports = handler;
