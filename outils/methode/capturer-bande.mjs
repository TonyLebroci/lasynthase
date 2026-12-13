// Usage : node outils/methode/capturer-bande.mjs <dossier de sortie>
// Le matin de Bob (athlète fictif) en une seule longue bande, pour le téléphone du haut de la page « La méthode ».
// Tony, 2026-12-12 : le film image par image restait « saccadé » (l'app sautait d'environ 56 px d'une image à l'autre) ;
// une bande continue que la page fait glisser suit le défilement au pixel près.
// Préalable : l'app olympiatoppen-app en local (wrangler dev, port 8812, registre réduit à a03 = Bob) avec son dossier de démo.
// Rien n'est écrit dans intervals.icu : /api/saisie est bloqué ; /api/aujourdhui est complété (réponses 1, 2, 1 → vert).
// Sortie : ecran-accueil.png, contenu-NN.png (un écran chacun, de l'objectif à la citation), onglets.png, decoupes.json.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";

const CHROME = "/Users/tonyl/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const SORTIE = process.argv[2];
mkdirSync(SORTIE, { recursive: true });
const L = 390, H = 844;

const chrome = spawn(CHROME, ["--remote-debugging-port=9335", "--user-data-dir=/tmp/demo-methode/profil-bande",
  "--hide-scrollbars", "--force-device-scale-factor=2", "--no-first-run", `--window-size=${L},${H}`, "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) { try { ws = (await (await fetch("http://127.0.0.1:9335/json/version")).json()).webSocketDebuggerUrl; break; } catch { await dormir(200); } }
const sock = new WebSocket(ws);
await new Promise((r) => sock.addEventListener("open", r));
let id = 0; const attente = new Map(); const ecouteurs = [];
sock.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && attente.has(m.id)) { const { r, j } = attente.get(m.id); attente.delete(m.id); m.error ? j(new Error(JSON.stringify(m.error))) : r(m.result); }
  else if (m.method) ecouteurs.forEach((f) => f(m));
});
const envoyer = (method, params = {}, sessionId) => new Promise((r, j) => { const i = ++id; attente.set(i, { r, j }); sock.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await envoyer("Target.createTarget", { url: "about:blank" });
const { sessionId: s } = await envoyer("Target.attachToTarget", { targetId, flatten: true });
const cmd = (m, p) => envoyer(m, p, s);
await cmd("Page.enable"); await cmd("Runtime.enable");
const { windowId } = await envoyer("Browser.getWindowForTarget", { targetId });
await envoyer("Browser.setWindowBounds", { windowId, bounds: { width: L, height: H } });
await cmd("Emulation.setDeviceMetricsOverride", { width: L, height: H, deviceScaleFactor: 2, mobile: true, screenWidth: L, screenHeight: H });
await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });

await cmd("Fetch.enable", { patterns: [{ urlPattern: "*/api/aujourdhui*", requestStage: "Response" }, { urlPattern: "*/api/*", requestStage: "Request" }] });
ecouteurs.push(async (m) => {
  if (m.method !== "Fetch.requestPaused" || m.sessionId !== s) return;
  const p = m.params;
  if (p.responseStatusCode === undefined) {
    if (p.request.method !== "GET" || p.request.url.includes("/api/saisie")) return cmd("Fetch.failRequest", { requestId: p.requestId, errorReason: "Aborted" });
    return cmd("Fetch.continueRequest", { requestId: p.requestId });
  }
  const { body, base64Encoded } = await cmd("Fetch.getResponseBody", { requestId: p.requestId });
  const v = JSON.parse(base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body);
  v.connecte = true; v.reponses = { sommeil: 1, fatigue: 2, douleur: 1 };
  v.feu = { niveau: "vert", action: "Fais la séance prévue.", raisons: [], quand_meme: false }; v.verdict = v.feu;
  await cmd("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json; charset=utf-8" }], body: Buffer.from(JSON.stringify(v)).toString("base64") });
});
const evaluer = async (expression) => (await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
// Toujours l'écran entier ; le découpage se fait ensuite (outils/methode/assembler-bande.py).
const capturer = async (nom) => {
  const { data } = await cmd("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${SORTIE}/${nom}.png`, Buffer.from(data, "base64"));
};

await cmd("Page.navigate", { url: "http://localhost:8812/tableau" });
await dormir(3500);
// Mise en scène (la même que le film) : sans « Compte pas encore relié », et la page de la citation dit ce qu'elle apporte.
await evaluer(`(() => {
  document.documentElement.style.scrollSnapType = "none"; document.body.style.scrollSnapType = "none";
  document.querySelectorAll("a, .carte, div, button").forEach((e) => { if (/Compte pas encore relié/.test(e.innerText || "") && e.innerText.length < 80) e.style.display = "none"; });
  const frere = document.getElementById("frere");
  frere.querySelector(".maxime").innerHTML = '<li style="--i: 0">Une phrase qui <em>vous marque</em></li>';
  frere.querySelector(".signature")?.remove();
  // Tout le contenu visible d'un coup : dans l'app, un écran s'estompe quand il n'est plus l'écran courant ; la bande, elle,
  // montre tout l'écran d'un trait.
  const style = document.createElement("style");
  style.textContent = ".anime .apparait, #frere.anime .maxime li { opacity: 1 !important; transform: none !important; transition: none !important; }";
  document.head.append(style);
  scrollTo(0, 0); return true; })()`);
await dormir(1500);

// Tout dévoiler (apparitions au défilement, citation), puis prendre le contenu de l'objectif à la citation, un écran à la fois.
const bornes = await evaluer(`(async () => {
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const haut = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
  for (let y = 0; y < document.documentElement.scrollHeight; y += 200) { scrollTo(0, y); await attendre(120); }
  scrollTo(0, haut("d-citation")); await attendre(600);
  document.getElementById("voir-citation").click(); await attendre(2500);
  return { debut: haut("objectif"), fin: haut("d-citation") + innerHeight, matin: haut("d-matin") }; })()`);
// La barre d'onglets, prise sur un écran clair (posée par-dessus la bande sur le site), puis cachée avec la barre du haut.
await evaluer(`scrollTo(0, ${bornes.matin})`); await dormir(1500);
await capturer("onglets");
await evaluer(`(() => { document.querySelectorAll(".progression, .onglets").forEach((e) => e.style.display = "none"); scrollTo(0, 0); return true; })()`);
await dormir(2500);
await capturer("ecran-accueil");
let n = 0; const decoupes = [];
for (let y = bornes.debut; y < bornes.fin; y += H) {
  await evaluer(`scrollTo(0, ${y})`); await dormir(2000);
  const reel = await evaluer("scrollY");
  // Dernière tranche : la page ne descend pas plus bas ; on garde seulement ce qui manque.
  const haut = y - reel;
  const reste = Math.min(H, bornes.fin - y);
  decoupes.push({ haut, hauteur: reste });
  await capturer(`contenu-${String(n++).padStart(2, "0")}`);
}
writeFileSync(`${SORTIE}/decoupes.json`, JSON.stringify({ ...bornes, decoupes }));
console.log(JSON.stringify({ ...bornes, decoupes }));
sock.close(); chrome.kill();
process.exit(0);
