// Vérification en lecture seule du portail en production (portail.besoinavocat.ca). Aucun secret ni cookie requis.
// Vérifie que les pages publiques répondent et que /api/health annonce les services déjà en ligne.
import assert from "node:assert/strict";
const base = new URL(process.env.PORTAL_URL ?? "https://portail.besoinavocat.ca");
if (base.protocol !== "https:") throw new Error("PORTAL_URL doit utiliser HTTPS.");
const pages = ["/", "/app.js", "/styles.css", "/demande", "/avocat", "/avocats", "/aide", "/forfaits", "/confidentialite", "/conditions", "/suppression-compte", "/manifest.webmanifest", "/sw.js", "/brand/besoinavocat-logo.png"];
async function get(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try { return await fetch(new URL(path, base), { signal: controller.signal, redirect: "follow" }); }
  finally { clearTimeout(timeout); }
}
for (const path of pages) {
  const response = await get(path);
  assert.equal(response.ok, true, `${path} répond HTTP ${response.status}`);
  assert.ok((await response.arrayBuffer()).byteLength > 0, `${path} est vide`);
  console.log("OK", response.status, path);
}
const health = await (await get("/api/health")).json();
assert.equal(health.status, "ok", "/api/health n'est pas ok");
for (const flag of ["loginConfigured", "emailCodeConfigured", "clientSignup", "googleSignIn", "connectorsReady"]) {
  assert.equal(health[flag], true, `/api/health : ${flag} devrait être true`);
}
console.log("OK /api/health", JSON.stringify(health));
