/* Apply db/schema.sql to Neon. Safe to run more than once.
   Exits with a helpful message when DATABASE_URL is unset. */

const fs = require("fs");
const path = require("path");
const { databaseUrl, getDb, isDbConfigured } = require("../lib/db");

function statementsFrom(sqlText) {
  return String(sqlText)
    .split(";")
    .map(function (part) { return part.replace(/--.*$/gm, "").trim(); })
    .filter(Boolean);
}

async function execRaw(client, text) {
  if (typeof client.query === "function") {
    return client.query(text, []);
  }
  return client(Object.assign([text], { raw: [text] }));
}

async function main() {
  if (!isDbConfigured() || !databaseUrl()) {
    console.error("DATABASE_URL is not set. Add the Neon connection string from the Vercel Marketplace, then run: node scripts/migrate.js");
    process.exit(1);
  }
  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const sqlText = fs.readFileSync(schemaPath, "utf8");
  const statements = statementsFrom(sqlText);
  const client = getDb();
  for (let i = 0; i < statements.length; i++) {
    await execRaw(client, statements[i]);
  }
  console.log("Applied " + statements.length + " Stage 2 schema statements.");
}

if (require.main === module) {
  main().catch(function (error) {
    console.error("Migration failed.");
    console.error(error && error.message ? error.message : error);
    process.exit(1);
  });
}

module.exports = {
  statementsFrom: statementsFrom
};
