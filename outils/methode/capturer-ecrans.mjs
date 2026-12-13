// Usage : node outils/methode/capturer-ecrans.mjs <dossier de sortie> <reponse-analyse.json> <semaine.json>
// Captures de l'app de Bob (athlète fictif) pour la page « La méthode » : Plan, Analyse, Semaine ajustée.
// Préalable : l'app olympiatoppen-app en local (wrangler dev, port 8812, registre réduit à a03 = Bob) avec son dossier de démo.
// L'analyse et la semaine sont calculées hors ligne par le vrai moteur de l'app (core/analyse.ts, core/semaine.ts) sur une
// séance fictive, puis servies à la page à la place de intervals.icu. Rien n'est écrit nulle part : tout POST est bloqué.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const CHROME = "/Users/tonyl/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const [SORTIE, ANALYSE, SEMAINE] = process.argv.slice(2);
const reponseAnalyse = JSON.parse(readFileSync(ANALYSE, "utf8"));
const proposition = JSON.parse(readFileSync(SEMAINE, "utf8"));

const chrome = spawn(CHROME, ["--remote-debugging-port=9334", "--user-data-dir=/tmp/demo-methode/profil-ecrans",
  "--hide-scrollbars", "--force-device-scale-factor=2", "--no-first-run", "--window-size=390,844", "about:blank"], { stdio: "ignore" });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) { try { ws = (await (await fetch("http://127.0.0.1:9334/json/version")).json()).webSocketDebuggerUrl; break; } catch { await dormir(200); } }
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

const json = (requestId, v) => cmd("Fetch.fulfillRequest", { requestId, responseCode: 200,
  responseHeaders: [{ name: "Content-Type", value: "application/json; charset=utf-8" }], body: Buffer.from(JSON.stringify(v)).toString("base64") });
await cmd("Fetch.enable", { patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }] });
ecouteurs.push(async (m) => {
  if (m.method !== "Fetch.requestPaused" || m.sessionId !== s) return;
  const { requestId, request } = m.params;
  const chemin = new URL(request.url).pathname;
  if (request.method !== "GET") return cmd("Fetch.failRequest", { requestId, errorReason: "Aborted" });
  if (chemin === "/api/seances") return json(requestId, { aujourdhui: "2026-12-12", seances: [reponseAnalyse.seance] });
  if (chemin === "/api/analyse") return json(requestId, reponseAnalyse);
  if (chemin === "/api/semaine") return json(requestId, { aujourdhui: "2026-12-13", deplacables: [], cas: [], deja_decide: false, proposition, plan_ajuste: null, aujourdhui_ajuste: null });
  return cmd("Fetch.continueRequest", { requestId });
});
const evaluer = async (expression) => (await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
const capturer = async (nom) => {
  const { data } = await cmd("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${SORTIE}/${nom}.png`, Buffer.from(data, "base64"));
};
const aller = async (url) => { await cmd("Page.navigate", { url }); await dormir(3000); };

// 1. Le plan : le bloc en cours et la frise des cinq blocs jusqu'à la course.
await aller("http://localhost:8812/tableau/planification");
await evaluer(`(() => { document.getElementById("ma-semaine").hidden = true; scrollTo(0, 0); return true; })()`);
await dormir(500); await capturer("plan");

// 2. L'analyse de la séance de seuil : le point clé, puis ce qui est bien, à surveiller, et la prochaine fois.
await aller("http://localhost:8812/tableau/analyse");
await evaluer(`(async () => { document.getElementById("analyser").click(); await new Promise((r) => setTimeout(r, 1500)); return true; })()`);
const arrets = await evaluer(`(() => { const h = (id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY);
  return { cle: h("analyser"), bien: h("bloc-bien"), surveiller: h("bloc-surveiller") }; })()`);
await evaluer(`scrollTo(0, ${arrets.cle - 20})`); await dormir(500); await capturer("analyse-cle");
await evaluer(`scrollTo(0, ${arrets.bien - 70})`); await dormir(500); await capturer("analyse-points");

// 3. La semaine ajustée : la proposition, avant « J'accepte ».
await aller("http://localhost:8812/tableau/planification#ajuster");
await dormir(800); await capturer("semaine");

console.log(JSON.stringify({ ok: true, arrets }));
sock.close(); chrome.kill();
process.exit(0);
