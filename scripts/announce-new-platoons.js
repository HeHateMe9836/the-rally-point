/* Production build step. Compares platoons.js with the previous deploy
   and posts new platoons to Discord #general. Exits 0 on every path. */

const { announceNewPlatoons } = require("../lib/announce-platoons");

async function main() {
  try {
    await announceNewPlatoons();
  } catch (error) {
    console.log("[announce-platoons] skip: announcement failed");
  }
}

if (require.main === module) {
  main().then(function () {
    process.exit(0);
  }, function () {
    process.exit(0);
  });
}

module.exports = { main: main };
