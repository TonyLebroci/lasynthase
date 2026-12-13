// Usage : node outils/methode/demo-matin.mjs
// Copie figée de la page du matin de Bob (athlète fictif) pour le téléphone du haut de « La méthode » : public/apercu/matin.html.
// Tony, 2026-12-13 : la bande d'images était fluide, mais « on a perdu les animations qui rendent ça vivant ». La vraie page
// de l'app (son HTML, son style, son script) tourne dans le téléphone ; le site la fait défiler. Rien ne part : toute demande
// au serveur reçoit une réponse fixe (le matin de Bob au vert) ou un refus.
// Préalable : l'app olympiatoppen-app en local (wrangler dev, port 8812, registre réduit à a03 = Bob) avec son dossier de démo,
// la séance de seuil 4 × 6 min à la date du jour.
import { writeFileSync, mkdirSync } from "node:fs";

const APP = "http://localhost:8812";
let html = await (await fetch(`${APP}/tableau`)).text();
const aujourdhui = await (await fetch(`${APP}/api/aujourdhui`)).json();
// Le matin de Bob : réponses 1, 2, 1, donc le feu vert de son plan.
aujourdhui.connecte = true;
aujourdhui.reponses = { sommeil: 1, fatigue: 2, douleur: 1 };
aujourdhui.feu = { niveau: "vert", action: "Fais la séance prévue.", raisons: [], quand_meme: false };
aujourdhui.verdict = aujourdhui.feu;

// Le dossier inclus dans la page : seulement ce que le matin affiche (la semaine en cours, le pourquoi du jour), pas tout le plan.
const marque = "const { dossier: D, aujourdhui: AUJ } = ";
const i = html.indexOf(marque) + marque.length;
const j = html.indexOf(";\n", i);
const donnees = JSON.parse(html.slice(i, j));
const D = donnees.dossier, AUJ = donnees.aujourdhui;
D.semaines = D.semaines.filter((s) => s.jours.some((x) => x.date === AUJ));
const typeDuJour = D.semaines[0].jours.find((x) => x.date === AUJ).type;
D.pourquoi = { [typeDuJour]: D.pourquoi[typeDuJour] };
for (const b of D.blocs) b.cinq_lignes = [];
html = html.slice(0, i) + JSON.stringify(donnees) + html.slice(j);

// Liens de l'app (manifeste, icônes) : absents du site.
html = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g, "");

const avant = `<meta name="robots" content="noindex, nofollow">
<script>
// Démo du site (outils/methode/demo-matin.mjs) : aucune demande ne quitte la page.
(() => {
  const AUJOURDHUI = ${JSON.stringify(aujourdhui)};
  const rep = (corps, statut) => Promise.resolve(new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } }));
  window.fetch = (url, options) => {
    const chemin = typeof url === "string" ? url : url.url;
    if (options && options.method && options.method !== "GET") return Promise.reject(new Error("démo"));
    if (chemin.startsWith("/api/aujourdhui")) return rep(AUJOURDHUI, 200);
    return rep({}, 503);
  };
})();
</script>
<style>
html, body { scroll-snap-type: none !important; overflow-x: hidden; -webkit-text-size-adjust: 100%; }
.indispo-demo { display: none !important; }
#voir-citation { transition: transform .2s ease, box-shadow .2s ease; }
#voir-citation.appuye { transform: scale(.9); box-shadow: 0 0 0 .3rem rgba(217,190,134,.25), 0 0 4rem rgba(217,190,134,.6); }
</style>`;
html = html.replace("<head>", `<head>\n${avant}`);

const apres = `<script>
// Mise en scène de la démo : la page de la citation dit ce qu'elle apporte (Tony, 2026-12-12 : « une phrase qui vous marque »),
// les cartes sans données sont retirées. Le bouton « Dévoiler la citation du jour » reste (Tony, 2026-12-13 : « il manque le
// bouton ») : le site l'appuie au bas du défilement et le remet quand on remonte (window.demoCitation).
(() => {
  const frere = document.getElementById("frere");
  frere.querySelector(".maxime").innerHTML = '<li style="--i: 0">Une phrase qui <em>vous marque</em></li>';
  frere.querySelector(".signature")?.remove();
  document.getElementById("changer-phrase")?.remove();
  const nettoyer = () => document.querySelectorAll("a, .carte, div, button").forEach((e) => {
    if (/Compte pas encore relié|Indisponible|Changer ta phrase/.test(e.innerText || "") && e.innerText.length < 80) e.classList.add("indispo-demo");
  });
  nettoyer(); setTimeout(nettoyer, 400); setTimeout(nettoyer, 1500);
  const bouton = document.getElementById("voir-citation");
  const bloc = document.getElementById("bloc-citation");
  let minuterie = 0;
  window.demoCitation = (ouvrir) => {
    clearTimeout(minuterie);
    if (ouvrir) {
      bouton.classList.add("appuye");
      minuterie = setTimeout(() => { bouton.classList.remove("appuye"); bouton.click(); }, 260);
    } else {
      bouton.classList.remove("appuye", "cache");
      bouton.setAttribute("aria-expanded", "false");
      bloc.classList.remove("eclot"); bloc.classList.add("cache");
    }
  };
})();
</script>`;
html = html.replace(/<\/body>\s*<\/html>\s*$/, `${apres}\n</body>\n</html>\n`);

mkdirSync("public/apercu", { recursive: true });
writeFileSync("public/apercu/matin.html", html);
console.log(`public/apercu/matin.html : ${Math.round(html.length / 1024)} Ko ; semaine ${D.semaines[0].semaine}, séance du ${AUJ} : ${typeDuJour}`);
