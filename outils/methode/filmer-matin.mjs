// Usage : node outils/methode/filmer-matin.mjs medias-sources/methode/methode-matin.mp4
// puis : python3 outils/methode/images-film.py medias-sources/methode/methode-matin.mp4 (suite d'images servie par la page)
// Film lu par le défilement de la page (js/methode.js), pas en lecture automatique (Tony, 2026-12-12).
// Préalable : l'app olympiatoppen-app en local (wrangler dev, port 8812, registre réduit à a03 = Bob, athlète fictif)
// avec une copie de démo de son dossier où la séance du jour est « Seuil : 10 min facile, puis 4 × 6 min… » (47 min).
// Rien n'est écrit dans intervals.icu : /api/saisie est bloqué, /api/aujourdhui est complété (réponses 1, 2, 1 → vert).
// Film du matin de Bob (athlète fictif) pour la page « La méthode » : Chrome sans fenêtre piloté par CDP,
// défilement réel de l'app locale (localhost:8812), images de screencast horodatées, puis ffmpeg.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";

const CHROME = '/Users/tonyl/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const DOSSIER = "/tmp/demo-methode/film";
const SORTIE = process.argv[2];
rmSync(DOSSIER, { recursive: true, force: true }); mkdirSync(DOSSIER, { recursive: true });

const chrome = spawn(CHROME, ["--remote-debugging-port=9333", "--user-data-dir=/tmp/demo-methode/profil",
  "--hide-scrollbars", "--force-device-scale-factor=2", "--no-first-run", "--window-size=390,844", "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) { try { ws = (await (await fetch("http://127.0.0.1:9333/json/version")).json()).webSocketDebuggerUrl; break; } catch { await dormir(200); } }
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
await envoyer("Browser.setWindowBounds", { windowId, bounds: { width: 390, height: 844 } });
await cmd("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });

// Matin simulé : réponses 1, 2, 1 (le plan de Bob donne vert) ; aucune écriture ne part.
await cmd("Fetch.enable", { patterns: [{ urlPattern: "*/api/aujourdhui*", requestStage: "Response" }, { urlPattern: "*/api/saisie*", requestStage: "Request" }] });
ecouteurs.push(async (m) => {
  if (m.method !== "Fetch.requestPaused" || m.sessionId !== s) return;
  const p = m.params;
  if (p.request.url.includes("/api/saisie")) return cmd("Fetch.failRequest", { requestId: p.requestId, errorReason: "Aborted" });
  const { body, base64Encoded } = await cmd("Fetch.getResponseBody", { requestId: p.requestId });
  const v = JSON.parse(base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body);
  v.connecte = true; v.reponses = { sommeil: 1, fatigue: 2, douleur: 1 };
  v.feu = { niveau: "vert", action: "Fais la séance prévue.", raisons: [], quand_meme: false }; v.verdict = v.feu;
  await cmd("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json; charset=utf-8" }], body: Buffer.from(JSON.stringify(v)).toString("base64") });
});

await cmd("Page.navigate", { url: "http://localhost:8812/tableau" });
await dormir(3500);
const evaluer = async (expression) => (await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
await evaluer(`(() => {
  document.documentElement.style.scrollSnapType = "none"; document.body.style.scrollSnapType = "none";
  document.querySelectorAll("a, .carte, div, button").forEach((e) => { if (/Compte pas encore relié/.test(e.innerText || "") && e.innerText.length < 80) e.style.display = "none"; });
  // Page de la citation : pas la maxime de Tony (10 000 h), mais ce que l'écran apporte (Tony, 2026-12-12 : « une phrase qui vous marque »).
  const frere = document.getElementById("frere");
  frere.querySelector(".maxime").innerHTML = '<li style="--i: 0">Une phrase qui <em>vous marque</em></li>';
  frere.querySelector(".signature")?.remove();
  window.scrollTo(0, 0); return true; })()`);
await dormir(800);

const images = [];
ecouteurs.push((m) => {
  if (m.method !== "Page.screencastFrame" || m.sessionId !== s) return;
  images.push({ t: m.params.metadata.timestamp, data: m.params.data });
  cmd("Page.screencastFrameAck", { sessionId: m.params.sessionId });
});
await cmd("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
await dormir(300);
const debut = Date.now() / 1000;

// Le parcours : un arrêt par écran, comme un athlète qui lit son matin ; la citation se dévoile à la fin.
const infos = await evaluer(`(async () => {
  const haut = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
  const seance = document.getElementById("d-seance");
  const arrets = { objectif: haut("objectif"), matin: haut("d-matin"), seance: haut("d-seance"),
    seanceBas: haut("d-seance") + Math.max(0, seance.offsetHeight - innerHeight), citation: haut("d-citation") };
  const doux = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const aller = (y, ms) => new Promise((r) => { const y0 = scrollY, t0 = performance.now();
    const pas = (t) => { const k = Math.min(1, (t - t0) / ms); scrollTo(0, y0 + (y - y0) * doux(k)); k < 1 ? requestAnimationFrame(pas) : r(); };
    requestAnimationFrame(pas); });
  // Défilement continu, à vitesse constante (la page du site fait défiler ce film : un arrêt = de la molette pour rien).
  const filer = (y) => aller(y, Math.max(500, Math.abs(y - scrollY) * 1.1));
  await attendre(300);
  await filer(arrets.objectif); await attendre(350);
  await filer(arrets.matin); await attendre(350);
  await filer(arrets.seance); await attendre(350);
  await filer(arrets.seanceBas); await attendre(350);
  await filer(arrets.citation); await attendre(300);
  document.getElementById("voir-citation").click(); await attendre(1600);
  return arrets; })()`);
const fin = Date.now() / 1000;
await cmd("Page.stopScreencast");
await dormir(300);

// Images → vidéo à cadence fixe (30 i/s), chaque image tenue jusqu'à la suivante.
const garder = images.filter((f) => f.t >= debut - 0.05 && f.t <= fin + 0.05);
let liste = "";
garder.forEach((f, i) => {
  const nom = `i${String(i).padStart(5, "0")}.jpg`;
  writeFileSync(`${DOSSIER}/${nom}`, Buffer.from(f.data, "base64"));
  const duree = (i + 1 < garder.length ? garder[i + 1].t : fin) - f.t;
  liste += `file '${nom}'\nduration ${Math.max(duree, 0.001).toFixed(4)}\n`;
});
liste += `file 'i${String(garder.length - 1).padStart(5, "0")}.jpg'\n`;
writeFileSync(`${DOSSIER}/liste.txt`, liste);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${DOSSIER}/liste.txt`,
  "-vf", "fps=30,scale=600:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "28",
  // Une image clé toutes les 4 : la page déplace la tête de lecture au défilement, elle doit trouver vite.
  "-g", "4", "-keyint_min", "4", "-sc_threshold", "0", "-bf", "0",
  "-movflags", "+faststart", "-an", SORTIE]);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `${DOSSIER}/i00000.jpg`, "-vf", "scale=600:-2", "-q:v", "3", "/tmp/demo-methode/affiche.jpg"]);
console.log(JSON.stringify({ images: garder.length, duree_s: +(fin - debut).toFixed(1), arrets: infos }));
sock.close(); chrome.kill();
process.exit(0);
