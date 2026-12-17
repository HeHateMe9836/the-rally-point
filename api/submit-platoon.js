/* Vercel Node function. Set DISCORD_WEBHOOK_URL to a Discord webhook.
   The URL is read on the server and never returned to the browser.
   When both RALLY_AUTO_REVIEW_WEBHOOK_URL and RALLY_AUTO_REVIEW_WEBHOOK_SECRET
   are set, a signed copy of the sanitized submission is also forwarded. */
const crypto = require("crypto");
const fields = require("../lib/platoon-fields");
const intake = require("../lib/intake");

const SUCCESS = "Your listing will appear after review by HeHateMe.";
const AUTO_REVIEW_SOURCE = "the-rally-point-signup";
const AUTO_REVIEW_TIMEOUT_MS = 5000;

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

function signAutoReviewBody(rawBody, secret, timestampSeconds) {
  const t = timestampSeconds == null ? Math.floor(Date.now() / 1000) : timestampSeconds;
  const v1 = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return {
    t: t,
    v1: v1,
    header: `t=${t},v1=${v1}`
  };
}

function autoReviewRawBody(value, submittedAt) {
  return JSON.stringify({
    name: value.name,
    discord: value.discord,
    logo: value.logo,
    region: value.region,
    platform: value.platform,
    playstyles: value.playstyles,
    members: value.members,
    pitch: value.pitch,
    contact: value.contact,
    rules: value.rules,
    submittedAt: submittedAt,
    source: AUTO_REVIEW_SOURCE
  });
}

function autoReviewTarget() {
  const url = process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL;
  const secret = process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET;
  if (typeof url !== "string" || typeof secret !== "string") return null;
  const trimmedUrl = url.trim();
  if (!trimmedUrl || secret.length === 0) return null;
  return { url: trimmedUrl, secret: secret };
}

async function forwardAutoReview(value) {
  const target = autoReviewTarget();
  if (!target) return;
  const rawBody = autoReviewRawBody(value, new Date().toISOString());
  const signed = signAutoReviewBody(rawBody, target.secret);
  try {
    const response = await fetch(target.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-rally-signature": signed.header
      },
      body: rawBody,
      redirect: "error",
      signal: AbortSignal.timeout(AUTO_REVIEW_TIMEOUT_MS)
    });
    if (!response.ok) {
      console.error("Auto-review webhook delivery failed.");
    }
  } catch (error) {
    console.error("Auto-review webhook delivery failed.");
  }
}

const handler = intake.createHandler({
  envVar: "DISCORD_WEBHOOK_URL",
  bucket: "platoon",
  successMessage: SUCCESS,
  validate: fields.validatePlatoon,
  fingerprint: function (value) {
    return value.discord.toLowerCase();
  },
  buildEmbed: buildEmbed,
  afterDeliver: forwardAutoReview
});

handler._resetForTests = intake.resetForTests;
handler.signAutoReviewBody = signAutoReviewBody;
module.exports = handler;
