/* Lazy Neon client. Importing this file never opens a connection and never
   throws when DATABASE_URL is missing. Do not wrap the client in a Proxy. */

let sqlClient = null;
let testSql = null;

function databaseUrl() {
  const value = process.env.DATABASE_URL;
  if (typeof value !== "string") return "";
  return value.trim();
}

function isDbConfigured() {
  if (typeof testSql === "function") return true;
  return databaseUrl().length > 0;
}

function getDb() {
  if (typeof testSql === "function") return testSql;
  const url = databaseUrl();
  if (!url) return null;
  if (!sqlClient) {
    const neon = require("@neondatabase/serverless").neon;
    sqlClient = neon(url);
  }
  return sqlClient;
}

function setSqlForTests(fn) {
  testSql = typeof fn === "function" ? fn : null;
}

function resetDbForTests() {
  testSql = null;
  sqlClient = null;
}

module.exports = {
  databaseUrl: databaseUrl,
  getDb: getDb,
  isDbConfigured: isDbConfigured,
  resetDbForTests: resetDbForTests,
  setSqlForTests: setSqlForTests
};
