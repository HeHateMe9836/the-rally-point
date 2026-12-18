/* Shared Vercel intake: validate, rate-limit, and forward a Discord embed.
   The webhook URL stays on the server. Callers pass the env var name.
   fallbackEnvVar is used only when the primary name is unset or is not a
   Discord webhook URL. Neither URL is logged or returned. */

const CLOSED_MESSAGE = "Sign-ups open soon, check back.";
const buckets = new Map();
const duplicates = new Map();

function webhookFromValue(value) {
  if (!value || !String(value).trim()) return null;
  let url;
  try {
    url = new URL(String(value).trim());
  } catch (error) {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password || url.search || url.hash) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "discord.com" && host !== "discordapp.com") return null;
  if (!/^\/api\/webhooks\/\d+\/[\w.-]{8,}$/.test(url.pathname)) return null;
  return url.toString();
}

function webhookFromEnv(name) {
  return webhookFromValue(process.env[name]);
}

function webhookCandidates(options) {
  const names = [];
  if (options && typeof options.envVar === "string" && options.envVar) names.push(options.envVar);
  if (options && typeof options.fallbackEnvVar === "string" && options.fallbackEnvVar && names.indexOf(options.fallbackEnvVar) === -1) {
    names.push(options.fallbackEnvVar);
  }
  return names;
}

function configuredWebhook(options) {
  const names = webhookCandidates(options);
  for (let i = 0; i < names.length; i++) {
    const url = webhookFromEnv(names[i]);
    if (url) return { url: url, name: names[i] };
  }
  return null;
}

function missingWebhookLog(options) {
  const names = webhookCandidates(options);
  if (names.length > 1) return names.join(" and ") + " are missing or are not Discord webhook URLs.";
  return (names[0] || "webhook") + " is missing or is not a Discord webhook URL.";
}

function clientIp(req) {
  const header = req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"]);
  const raw = Array.isArray(header) ? header[0] : header;
  if (raw) return String(raw).split(",")[0].trim().slice(0, 80) || "unknown";
  if (req.socket && req.socket.remoteAddress) return String(req.socket.remoteAddress);
  return "unknown";
}

function allow(bucket, ip, now) {
  const key = bucket + ":" + ip;
  const windowMs = 60 * 60 * 1000;
  const limit = 5;
  const stamps = (buckets.get(key) || []).filter(function (stamp) {
    return now - stamp < windowMs;
  });
  if (stamps.length >= limit) {
    buckets.set(key, stamps);
    return false;
  }
  stamps.push(now);
  buckets.set(key, stamps);
  return true;
}

function seenRecently(bucket, fingerprint, now) {
  const previous = duplicates.get(bucket + ":" + fingerprint) || 0;
  return now - previous < 30 * 60 * 1000;
}

function remember(bucket, fingerprint, now) {
  duplicates.set(bucket + ":" + fingerprint, now);
}

function readJson(req) {
  try {
    const body = req.body;
    if (typeof body === "string") return JSON.parse(body);
    if (typeof Buffer !== "undefined" && Buffer.isBuffer(body)) return JSON.parse(body.toString("utf8"));
    return body;
  } catch (error) {
    return { invalidJson: true };
  }
}

function discordSafe(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001F]/g, "")
    .replace(/@(everyone|here)/gi, "@ $1")
    .slice(0, max);
}

function send(res, status, payload) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).json(payload);
}

async function forwardEmbed(webhookUrl, embed) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ embeds: [embed] }),
    redirect: "error"
  });
  if (!response.ok) {
    throw new Error("Discord responded " + response.status);
  }
}

function createHandler(options) {
  return async function handler(req, res) {
    const method = String(req.method || "GET").toUpperCase();
    if (method === "GET") {
      const open = Boolean(configuredWebhook(options));
      if (!open) {
        console.error(missingWebhookLog(options));
        return send(res, 503, {
          ok: false,
          open: false,
          error: "not_configured",
          message: CLOSED_MESSAGE
        });
      }
      return send(res, 200, { ok: true, open: true });
    }

    if (method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { ok: false, error: "method_not_allowed", message: "Use POST to submit." });
    }

    const body = readJson(req);
    if (!body || typeof body !== "object" || Array.isArray(body) || body.invalidJson) {
      return send(res, 400, { ok: false, error: "invalid", message: "Send a JSON body." });
    }

    const result = options.validate(body);
    if (result.honeypot) {
      return send(res, 200, { ok: true, message: options.successMessage });
    }

    const webhook = configuredWebhook(options);
    if (!webhook) {
      console.error(missingWebhookLog(options));
      return send(res, 503, {
        ok: false,
        open: false,
        error: "not_configured",
        message: CLOSED_MESSAGE
      });
    }

    const now = Date.now();
    if (!allow(options.bucket, clientIp(req), now)) {
      return send(res, 429, {
        ok: false,
        error: "rate_limited",
        message: "Too many submissions from this network. Try again in a little while."
      });
    }

    if (!result.ok) {
      return send(res, 400, {
        ok: false,
        error: "invalid",
        message: "Check the highlighted fields.",
        fields: result.errors
      });
    }

    const fingerprint = options.fingerprint(result.value);
    if (seenRecently(options.bucket, fingerprint, now)) {
      return send(res, 200, { ok: true, message: options.successMessage });
    }

    try {
      await forwardEmbed(webhook.url, options.buildEmbed(result.value));
      remember(options.bucket, fingerprint, now);
    } catch (error) {
      console.error(webhook.name + " delivery failed.");
      return send(res, 502, {
        ok: false,
        error: "delivery_failed",
        message: "We couldn't send that just now. Try again in a minute."
      });
    }

    if (typeof options.afterDeliver === "function") {
      try {
        await options.afterDeliver(result.value);
      } catch (error) {
        console.error("Post-delivery hook failed.");
      }
    }

    return send(res, 200, { ok: true, message: options.successMessage });
  };
}

function resetForTests() {
  buckets.clear();
  duplicates.clear();
}

module.exports = {
  CLOSED_MESSAGE: CLOSED_MESSAGE,
  createHandler: createHandler,
  discordSafe: discordSafe,
  resetForTests: resetForTests,
  webhookFromEnv: webhookFromEnv,
  webhookFromValue: webhookFromValue
};
