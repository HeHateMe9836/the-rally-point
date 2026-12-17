/* Read window.RALLY_PLATOONS from platoons.js without adding any listings. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function loadPlatoons(filePath) {
  var source = fs.readFileSync(filePath || path.join(__dirname, "..", "platoons.js"), "utf8");
  var sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: "platoons.js" });
  var list = sandbox.window.RALLY_PLATOONS;
  if (!list || typeof list.length !== "number") return [];
  return Array.prototype.slice.call(list);
}

module.exports = loadPlatoons;
