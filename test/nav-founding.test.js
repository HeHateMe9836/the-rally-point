const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const fields = require("../lib/partner-fields");

const root = path.join(__dirname, "..");

const HEADER = [
  ["index.html", "Home"],
  ["platoons.html", "Platoons"],
  ["signup.html", "List Platoon"],
  ["videos.html", "Videos"],
  ["sponsor.html", "Sponsor"],
  ["support.html", "Support"]
];

const HEADER_CURRENT = {
  "index.html": "Home",
  "platoons.html": "Platoons",
  "platoon.html": "Platoons",
  "signup.html": "List Platoon",
  "videos.html": "Videos",
  "player.html": "Videos",
  "sponsor.html": "Sponsor",
  "support.html": "Support"
};

const FOOTER_CURRENT = {
  "platoons.html": "Platoons",
  "platoon.html": "Platoons",
  "signup.html": "List Platoon",
  "videos.html": "Videos",
  "player.html": "Videos",
  "support.html": "Support",
  "partners.html": "Partners",
  "sponsor.html": "Sponsor",
  "media-kit.html": "Media kit",
  "rules.html": "Rules",
  "about.html": "About",
  "suggestions.html": "Suggestions",
  "free-agents.html": "Free Agents",
  "privacy.html": "Privacy",
  "guides.html": "Guides",
  "guide-squad-leader.html": "Guides",
  "guide-tank-crew.html": "Guides",
  "guide-find-platoon.html": "Guides"
};

const FOOTER_REQUIRED = ["Rules", "About", "Partners", "Sponsor", "Privacy"];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function htmlPages() {
  return fs.readdirSync(root).filter(function (name) { return name.endsWith(".html"); });
}

function sliceBetween(html, start, end, label) {
  const from = html.indexOf(start);
  assert.ok(from !== -1, label + " missing " + start);
  const to = html.indexOf(end, from + start.length);
  assert.ok(to !== -1, label + " missing " + end);
  return html.slice(from, to);
}

function linksIn(block) {
  return Array.from(block.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)).map(function (match) {
    return {
      href: match[1].replace(/^\//, ""),
      attrs: match[2],
      text: match[3]
    };
  });
}

function currentText(links) {
  return links.filter(function (link) {
    return /class="active"/.test(link.attrs) && /aria-current="page"/.test(link.attrs);
  }).map(function (link) { return link.text; });
}

test("every page uses the six-item header and keeps footer links", function () {
  const pages = htmlPages();
  assert.ok(pages.length >= 16);
  pages.forEach(function (name) {
    const html = read(name);
    const header = linksIn(sliceBetween(html, 'id="site-nav"', "</ul>", name));
    assert.deepEqual(header.map(function (link) { return link.href; }), HEADER.map(function (item) { return item[0]; }), name);
    assert.deepEqual(header.map(function (link) { return link.text; }), HEADER.map(function (item) { return item[1]; }), name);
    assert.deepEqual(currentText(header), HEADER_CURRENT[name] ? [HEADER_CURRENT[name]] : [], name + " header current");
    ["Partners", "Rules", "About", "Privacy"].forEach(function (label) {
      assert.equal(header.some(function (link) { return link.text === label; }), false, name + " " + label);
    });

    const footer = linksIn(sliceBetween(html, 'class="footer-nav"', "</nav>", name));
    FOOTER_REQUIRED.forEach(function (label) {
      assert.ok(footer.some(function (link) { return link.text === label; }), name + " footer " + label);
    });
    assert.deepEqual(currentText(footer), FOOTER_CURRENT[name] ? [FOOTER_CURRENT[name]] : [], name + " footer current");
  });
});

test("sponsor, partners, and the media kit mark the current page", function () {
  const sponsorHeader = linksIn(sliceBetween(read("sponsor.html"), 'id="site-nav"', "</ul>", "sponsor"));
  const sponsor = sponsorHeader.find(function (link) { return link.text === "Sponsor"; });
  assert.match(sponsor.attrs, /class="active"/);
  assert.match(sponsor.attrs, /aria-current="page"/);

  const partners = read("partners.html");
  const partnersHeader = sliceBetween(partners, 'id="site-nav"', "</ul>", "partners");
  assert.doesNotMatch(partnersHeader, /aria-current="page"/);
  const partnersFooter = linksIn(sliceBetween(partners, 'class="footer-nav"', "</nav>", "partners footer"));
  const partnersLink = partnersFooter.find(function (link) { return link.text === "Partners"; });
  assert.equal(partnersLink.href, "partners.html");
  assert.match(partnersLink.attrs, /class="active"/);
  assert.match(partnersLink.attrs, /aria-current="page"/);

  const kitFooter = linksIn(sliceBetween(read("media-kit.html"), 'class="footer-nav"', "</nav>", "media kit"));
  const kitLink = kitFooter.find(function (link) { return link.text === "Media kit"; });
  assert.equal(kitLink.href, "media-kit.html");
  assert.match(kitLink.attrs, /class="active"/);
  assert.match(kitLink.attrs, /aria-current="page"/);
});

test("the Founding Partner offer is honest and the inquiry dropdown pre-selects it", function () {
  ["partners.html", "sponsor.html", "media-kit.html"].forEach(function (name) {
    const html = read(name);
    const offer = sliceBetween(html, 'id="founding-partner"', "</section>", name);
    assert.match(offer, /Founding Partner/, name);
    assert.match(offer, /small gaming brands/, name);
    assert.match(offer, /server hosts/, name);
    assert.match(offer, /merch and peripheral makers/, name);
    assert.match(offer, /community supporters/, name);
    assert.match(offer, /Partner Wall/, name);
    assert.match(offer, /direct link to your site/, name);
    assert.match(offer, /Presented by/, name);
    assert.match(offer, /homepage Platoon of the Week/, name);
    assert.match(offer, /HeHateMe#9836's Hell Let Loose clips/, name);
    assert.match(offer, /One clean community announcement/, name);
    assert.match(offer, /Direct onboarding with founder HeHateMe#9836/, name);
    assert.match(offer, /free for every player and every platoon/, name);
    assert.match(offer, /Contact us for rates/, name);
    assert.match(offer, /no public price/, name);
    assert.doesNotMatch(offer, /\$\d/, name);
    assert.doesNotMatch(offer, /testimonial/i, name);
    assert.doesNotMatch(offer, /monthly visitors:\s*\d/i, name);
    assert.doesNotMatch(offer, /\b\d[\d,]*\+?\s*(players|visitors|members|subscribers)\b/i, name);
  });

  const partners = read("partners.html");
  const sponsor = read("sponsor.html");
  const kit = read("media-kit.html");
  assert.match(partners, /href="sponsor\.html"/);
  assert.match(partners, /href="media-kit\.html"/);
  assert.match(sponsor, /href="partners\.html(?:#[^"]*)?"/);
  assert.match(sponsor, /href="media-kit\.html"/);
  assert.match(sponsor, /href="partners\.html#founding-partner"/);
  assert.match(sponsor, /href="partners\.html#contact"/);
  assert.match(kit, /href="sponsor\.html"/);
  assert.match(kit, /href="partners\.html#founding-partner"/);
  assert.match(kit, /href="partners\.html#contact"/);

  const select = sliceBetween(partners, 'id="partner-options"', "</select>", "partner options");
  const options = Array.from(select.matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g));
  assert.equal(options[0][1], "");
  assert.equal(options[1][1], "founding");
  assert.equal(options[1][3], "Founding Partner");
  assert.match(options[1][2], /selected/);
  const offered = options.slice(1);
  assert.deepEqual(offered.map(function (option) { return option[1]; }), fields.OPTIONS.map(function (option) { return option.id; }));
  assert.deepEqual(offered.map(function (option) { return option[3]; }), fields.OPTIONS.map(function (option) { return option.label; }));

  const inquiry = fields.validatePartner({
    brand: "Example Outfitters",
    website: "https://example.com",
    contactName: "Alex Stone",
    contact: "alex@example.com",
    options: ["founding"],
    budget: "Not sure",
    message: "We would like the Founding Partner package."
  });
  assert.equal(inquiry.ok, true);
  assert.deepEqual(inquiry.value.options, ["founding"]);
  assert.equal(fields.optionLabels(["founding"])[0], "Founding Partner");

  assert.match(read("partners.js"), /window\.RALLY_PARTNERS = \[\s*\/\//);
  assert.doesNotMatch(read("partners.js"), /logo:\s*"https:\/\/(?!example\.com)/);
  assert.match(read("videos.html"), /id="video-sponsor" hidden/);
  const videosJs = read("videos.js").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(videosJs, /RALLY_VIDEO_SPONSOR\s*=/);
  assert.match(read("sw.js"), /rallypoint-v31/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v25/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v19/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v18/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v17/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v16/);
});
