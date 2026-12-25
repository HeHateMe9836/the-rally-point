const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const announce = require("../lib/announce-platoons");
const script = require("../scripts/announce-new-platoons");

const root = path.join(__dirname, "..");
const SHA = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const ANNOUNCE_HOOK = "https://discord.com/api/webhooks/123456789012345678/announceTokenSecretValue";
const FORM_HOOK = "https://discord.com/api/webhooks/123456789012345678/formTokenSecretValue";
const originalFetch = global.fetch;

const rifles = {
  name: "Example Rifles",
  discord: "https://discord.gg/example",
  logo: "https://example.com/rifles.png",
  region: "NA",
  platform: "PC",
  playstyles: ["Casual", "Training/New Player Friendly"],
  members: 24,
  pitch: "Evening ops on NA servers. New riflemen welcome."
};

function directorySource(platoons) {
  const lines = platoons.map(function (platoon) {
    return "  " + JSON.stringify(platoon);
  });
  return "window.RALLY_PLATOONS = [\n" + lines.join(",\n") + "\n];\n";
}

const commentedOnly = [
  "window.RALLY_PLATOONS = [",
  "  // {",
  "  //   name: \"Example Rifles\",",
  "  //   pitch: \"Evening ops.\"",
  "  // }",
  "];"
].join("\n");

function productionEnv(overrides) {
  return Object.assign({
    VERCEL_ENV: "production",
    VERCEL_GIT_PREVIOUS_SHA: SHA,
    DISCORD_ANNOUNCE_WEBHOOK_URL: ANNOUNCE_HOOK
  }, overrides || {});
}

function mockFetch(handler) {
  const calls = [];
  return {
    calls: calls,
    fetch: async function (url, options) {
      calls.push({ url: String(url), options: options });
      return handler(String(url), options);
    }
  };
}

function textResponse(body, ok) {
  return {
    ok: ok !== false,
    status: ok === false ? 404 : 200,
    text: async function () {
      return body;
    }
  };
}

test.beforeEach(function () {
  global.fetch = async function () {
    throw new Error("unexpected network request");
  };
});

test.afterEach(function () {
  global.fetch = originalFetch;
});

test("commented examples are not platoons, and a real entry is", function () {
  const previous = announce.parsePlatoonSource(commentedOnly);
  assert.equal(previous.ok, true);
  assert.deepEqual(previous.platoons, []);
  const current = announce.parsePlatoonSource(directorySource([rifles]));
  assert.equal(current.platoons.length, 1);
  assert.equal(announce.findNewPlatoons(previous.platoons, current.platoons).length, 1);
});

test("identity prefers id, then slug, then normalized name", function () {
  assert.equal(announce.identityOf({ id: "Dogs", name: "Other" }), "id:dogs");
  assert.equal(announce.identityOf({ slug: "War-Dogs", name: "Other" }), "slug:war-dogs");
  assert.equal(announce.identityOf({ name: "  Example   Rifles " }), "name:example rifles");
  const previous = [{ id: "wardogs", name: "Wardogs" }, { name: "Signal Corps" }];
  const current = [
    { id: "wardogs", name: "War Dogs" },
    { name: "signal corps" },
    { name: "New Outfit" },
    { name: "New Outfit" },
    { pitch: "no name" }
  ];
  const added = announce.findNewPlatoons(previous, current);
  assert.deepEqual(added.map(function (platoon) { return platoon.name; }), ["New Outfit"]);
});

test("removed platoons are not announced", function () {
  const added = announce.findNewPlatoons(
    [{ name: "Example Rifles" }, { name: "Old Guard" }],
    [{ name: "Example Rifles" }]
  );
  assert.deepEqual(added, []);
});

test("announcement payload names the platoon and does not ping", function () {
  const payload = announce.buildAnnouncement(Object.assign({}, rifles, {
    name: "@everyone Example Rifles",
    pitch: "Roll call @here tonight"
  }));
  assert.equal(payload.username, "Rally Point");
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(payload.content, undefined);
  const embed = payload.embeds[0];
  assert.equal(embed.title, "New platoon: @ everyone Example Rifles");
  assert.equal(embed.url, "https://www.hllrallypoint.com/platoons.html");
  assert.match(embed.description, /Roll call @ here tonight/);
  assert.match(embed.description, /Join the Rally Point/);
  assert.match(embed.description, /https:\/\/www\.hllrallypoint\.com\/platoons\.html/);
  assert.equal(embed.fields.find(function (field) { return field.name === "Region"; }).value, "🇺🇸 North America");
  assert.equal(embed.fields.find(function (field) { return field.name === "Platform"; }).value, "PC");
  assert.equal(embed.fields.find(function (field) { return field.name === "Members"; }).value, "24");
  assert.match(embed.fields.find(function (field) { return field.name === "Playstyle"; }).value, /Casual/);
  assert.equal(embed.fields.find(function (field) { return field.name === "Platoon Discord"; }).value, "https://discord.gg/example");
  assert.equal(embed.thumbnail.url, "https://example.com/rifles.png");
  const packed = JSON.stringify(payload);
  assert.equal(packed.includes("@everyone"), false);
  assert.equal(packed.includes("@here"), false);
});

test("posts one embed per new platoon and leaves existing ones alone", async function () {
  const previous = directorySource([rifles]);
  const added = Object.assign({}, rifles, {
    name: "Signal Corps",
    region: "EU",
    platform: "Xbox",
    pitch: "Weekend armor.",
    discord: "https://discord.gg/signal",
    members: 12,
    playstyles: ["Milsim"],
    logo: ""
  });
  const network = mockFetch(async function () {
    return { ok: true, status: 204 };
  });
  const lines = [];
  const result = await announce.announceNewPlatoons({
    env: productionEnv({
      DISCORD_WEBHOOK_URL: FORM_HOOK,
      DISCORD_SPONSOR_WEBHOOK_URL: FORM_HOOK
    }),
    fetch: network.fetch,
    gitShow: async function () { return previous; },
    readFile: async function () { return directorySource([rifles, added]); },
    log: function (message) { lines.push(message); }
  });
  assert.equal(result.posted, 1);
  assert.equal(result.found, 1);
  assert.equal(result.skipped, null);
  assert.equal(network.calls.length, 1);
  assert.equal(network.calls[0].url, ANNOUNCE_HOOK);
  assert.equal(network.calls[0].options.method, "POST");
  const body = JSON.parse(network.calls[0].options.body);
  assert.deepEqual(body, announce.buildAnnouncement(added));
  assert.equal(body.username, "Rally Point");
  assert.deepEqual(body.allowed_mentions, { parse: [] });
  assert.equal(JSON.stringify(network.calls).includes("formTokenSecretValue"), false);
  assert.equal(JSON.stringify(lines).includes("announceTokenSecretValue"), false);
  assert.equal(JSON.stringify(result).includes("announceTokenSecretValue"), false);
});

test("uses GitHub when git history does not have the previous file", async function () {
  const previous = commentedOnly;
  const network = mockFetch(async function (url) {
    if (url.startsWith("https://raw.githubusercontent.com/")) return textResponse(previous);
    return { ok: true, status: 204 };
  });
  const result = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: network.fetch,
    gitShow: async function () { return null; },
    readFile: async function () { return directorySource([rifles]); }
  });
  assert.equal(result.posted, 1);
  assert.equal(network.calls[0].url, "https://raw.githubusercontent.com/HeHateMe9836/the-rally-point/" + SHA + "/platoons.js");
  assert.equal(network.calls[1].url, ANNOUNCE_HOOK);
  assert.equal(network.calls[1].options.method, "POST");
});

test("a throwing git lookup still falls back to GitHub", async function () {
  const network = mockFetch(async function (url) {
    if (url.indexOf("raw.githubusercontent.com") !== -1) return textResponse(commentedOnly);
    return { ok: true, status: 204 };
  });
  const result = await announce.announceNewPlatoons({
    env: productionEnv({
      VERCEL_GIT_REPO_OWNER: "HeHateMe9836",
      VERCEL_GIT_REPO_SLUG: "the-rally-point"
    }),
    fetch: network.fetch,
    gitShow: async function () { throw new Error("bad object"); },
    readFile: async function () { return directorySource([rifles]); }
  });
  assert.equal(result.posted, 1);
  assert.match(network.calls[0].url, /^https:\/\/raw\.githubusercontent\.com\/HeHateMe9836\/the-rally-point\//);
});

test("posts five new platoons and skips a larger import entirely", async function () {
  const five = [1, 2, 3, 4, 5].map(function (n) {
    return { name: "Platoon " + n, region: "NA", platform: "PC", pitch: "Ops " + n };
  });
  const six = five.concat([{ name: "Platoon 6", region: "EU", platform: "PC", pitch: "Ops 6" }]);
  const posted = mockFetch(async function () { return { ok: true, status: 204 }; });
  const fiveResult = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: posted.fetch,
    gitShow: async function () { return commentedOnly; },
    readFile: async function () { return directorySource(five); }
  });
  assert.equal(fiveResult.posted, 5);
  assert.equal(posted.calls.length, 5);
  posted.calls.forEach(function (call) {
    const body = JSON.parse(call.options.body);
    assert.equal(body.embeds.length, 1);
    assert.equal(body.username, "Rally Point");
    assert.deepEqual(body.allowed_mentions, { parse: [] });
  });

  const skipped = mockFetch(async function () { return { ok: true, status: 204 }; });
  const sixResult = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: skipped.fetch,
    gitShow: async function () { return commentedOnly; },
    readFile: async function () { return directorySource(six); }
  });
  assert.equal(sixResult.posted, 0);
  assert.equal(sixResult.found, 6);
  assert.equal(sixResult.skipped, "too_many");
  assert.equal(skipped.calls.length, 0);
});

test("a failed post does not stop the next platoon or the build", async function () {
  let discordCalls = 0;
  const network = mockFetch(async function () {
    discordCalls += 1;
    if (discordCalls === 1) throw new Error("socket " + ANNOUNCE_HOOK);
    return { ok: false, status: 500 };
  });
  const lines = [];
  const result = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: network.fetch,
    gitShow: async function () { return commentedOnly; },
    readFile: async function () {
      return directorySource([{ name: "One" }, { name: "Two" }]);
    },
    log: function (message) { lines.push(String(message)); }
  });
  assert.equal(result.posted, 0);
  assert.equal(result.found, 2);
  assert.equal(result.skipped, null);
  assert.equal(discordCalls, 2);
  assert.equal(lines.join("\n").includes("announceTokenSecretValue"), false);
  assert.equal(lines.join("\n").includes(ANNOUNCE_HOOK), false);
});

test("skips without fetching when the build should not announce", async function () {
  const cases = [
    { env: { VERCEL_ENV: "preview", VERCEL_GIT_PREVIOUS_SHA: SHA, DISCORD_ANNOUNCE_WEBHOOK_URL: ANNOUNCE_HOOK }, skipped: "not_production" },
    { env: { VERCEL_ENV: "production", VERCEL_GIT_PREVIOUS_SHA: SHA }, skipped: "no_webhook" },
    { env: productionEnv({ DISCORD_ANNOUNCE_WEBHOOK_URL: "https://example.com/hook" }), skipped: "no_webhook" },
    { env: productionEnv({ DISCORD_WEBHOOK_URL: FORM_HOOK, DISCORD_ANNOUNCE_WEBHOOK_URL: "" }), skipped: "no_webhook" },
    { env: productionEnv({ VERCEL_GIT_PREVIOUS_SHA: "" }), skipped: "no_previous_sha" },
    { env: productionEnv({ VERCEL_GIT_PREVIOUS_SHA: "not-a-sha" }), skipped: "no_previous_sha" }
  ];
  for (const item of cases) {
    const network = mockFetch(async function () {
      throw new Error("should not fetch");
    });
    const result = await announce.announceNewPlatoons({
      env: item.env,
      fetch: network.fetch,
      gitShow: async function () { throw new Error("should not read git"); },
      readFile: async function () { throw new Error("should not read file"); }
    });
    assert.equal(result.skipped, item.skipped);
    assert.equal(result.posted, 0);
    assert.equal(network.calls.length, 0);
  }
});

test("missing or unreadable previous and current files do not post", async function () {
  const missing = mockFetch(async function () {
    return textResponse("Not Found", false);
  });
  const missingResult = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: missing.fetch,
    gitShow: async function () { return null; },
    readFile: async function () { return directorySource([rifles]); }
  });
  assert.equal(missingResult.skipped, "no_previous_file");
  assert.equal(missingResult.posted, 0);
  assert.equal(missing.calls.length, 1);
  assert.match(missing.calls[0].url, /raw\.githubusercontent\.com/);

  const broken = mockFetch(async function () {
    return textResponse("window.RALLY_PLATOONS = [ this is not javascript ];");
  });
  const brokenResult = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: broken.fetch,
    gitShow: async function () { return null; },
    readFile: async function () { return directorySource([rifles]); }
  });
  assert.equal(brokenResult.skipped, "bad_previous_file");
  assert.equal(broken.calls.some(function (call) { return call.url === ANNOUNCE_HOOK; }), false);

  const noCurrent = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: mockFetch(async function () { throw new Error("no"); }).fetch,
    gitShow: async function () { return commentedOnly; },
    readFile: async function () { throw new Error("enoent"); }
  });
  assert.equal(noCurrent.skipped, "no_current_file");

  const badCurrent = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: mockFetch(async function () { throw new Error("no"); }).fetch,
    gitShow: async function () { return commentedOnly; },
    readFile: async function () { return "window.RALLY_PLATOONS = ;"; }
  });
  assert.equal(badCurrent.skipped, "bad_current_file");
});

test("no new platoons means no Discord post", async function () {
  const network = mockFetch(async function () { return { ok: true, status: 204 }; });
  const result = await announce.announceNewPlatoons({
    env: productionEnv(),
    fetch: network.fetch,
    gitShow: async function () { return directorySource([rifles]); },
    readFile: async function () { return directorySource([rifles]); }
  });
  assert.equal(result.posted, 0);
  assert.equal(result.found, 0);
  assert.equal(network.calls.length, 0);
});

test("the repo directory file parses, and the build config stays static", function () {
  const parsed = announce.parsePlatoonSource(fs.readFileSync(path.join(root, "platoons.js"), "utf8"));
  assert.equal(parsed.ok, true);
  assert.ok(Array.isArray(parsed.platoons));
  const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  assert.equal(vercel.framework, null);
  assert.equal(vercel.buildCommand, "node scripts/announce-new-platoons.js");
  assert.equal(vercel.outputDirectory, ".");
  assert.equal(vercel.ignoreCommand, "exit 1");
  assert.deepEqual(vercel.rewrites.map(function (item) {
    return item.source + " -> " + item.destination;
  }), [
    "/platoons/:slug -> /api/platoon-page?slug=:slug",
    "/players/:slug -> /api/player-page?slug=:slug",
    "/sitemap.xml -> /api/sitemap",
    "/api/auth/login -> /api/auth?action=login",
    "/api/auth/callback -> /api/auth?action=callback",
    "/api/auth/logout -> /api/auth?action=logout",
    "/api/auth/me -> /api/auth?action=me",
    "/api/comments -> /api/community?resource=comments",
    "/api/reactions -> /api/community?resource=reactions"
  ]);
  assert.equal(vercel.redirects, undefined);
  const header = vercel.headers.find(function (item) {
    return item.source === "/.well-known/assetlinks.json";
  });
  assert.ok(header);
  const source = fs.readFileSync(path.join(root, "lib/announce-platoons.js"), "utf8")
    + fs.readFileSync(path.join(root, "scripts/announce-new-platoons.js"), "utf8");
  assert.equal(/\bDISCORD_WEBHOOK_URL\b/.test(source), false);
  assert.equal(source.includes("DISCORD_SPONSOR_WEBHOOK_URL"), false);
  assert.equal(source.includes("submit-platoon"), false);
  assert.equal(source.includes("submit-partner"), false);
  assert.equal(typeof script.main, "function");
});

test("unsafe repo coordinates do not change the GitHub fallback", function () {
  assert.equal(
    announce.githubRawUrl(SHA, { VERCEL_GIT_REPO_OWNER: "evil/../x", VERCEL_GIT_REPO_SLUG: "the-rally-point" }),
    "https://raw.githubusercontent.com/HeHateMe9836/the-rally-point/" + SHA + "/platoons.js"
  );
  assert.equal(announce.githubRawUrl("HEAD", {}), "");
});

function runCli(env) {
  return new Promise(function (resolve) {
    execFile(process.execPath, [path.join(root, "scripts/announce-new-platoons.js")], {
      cwd: root,
      env: Object.assign({ PATH: process.env.PATH || "" }, env || {}),
      timeout: 5000
    }, function (error, stdout, stderr) {
      resolve({
        code: error ? error.code : 0,
        stdout: stdout,
        stderr: stderr
      });
    });
  });
}

test("the build script exits 0 and does not call Discord", async function () {
  const preview = await runCli({ VERCEL_ENV: "preview", DISCORD_ANNOUNCE_WEBHOOK_URL: ANNOUNCE_HOOK });
  const unconfigured = await runCli({ VERCEL_ENV: "production" });
  [preview, unconfigured].forEach(function (result) {
    assert.equal(result.code, 0);
    const output = result.stdout + result.stderr;
    assert.equal(output.includes("announceTokenSecretValue"), false);
    assert.equal(output.includes("discord.com/api/webhooks"), false);
  });
  assert.match(preview.stdout, /not a production build/);
  assert.match(unconfigured.stdout, /missing or is not a Discord webhook/);
});
