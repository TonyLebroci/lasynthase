// Séance fictive de Bob passée dans le vrai moteur de l'app (core/analyse.ts). Bundler avec esbuild depuis olympiatoppen-app :
// npx esbuild <ce fichier> --bundle --platform=node --format=esm --outfile=/tmp/gen.mjs && node /tmp/gen.mjs > reponse.json
import { analyserSeance, lirePrevu, validerReglesAnalyse, pointCleApp, type TourBrut, type SeanceBrute, type FluxAnalyse } from "/Users/tonyl/Obsidian vaults/04 Projets/olympiatoppen-app/core/analyse.ts";
import regles from "/Users/tonyl/Obsidian vaults/04 Projets/olympiatoppen-app/tableau/analyse.json";
const R = validerReglesAnalyse(regles);
// Séance fictive de Bob : 10 min facile, 4 × 6 min seuil, récup 2 min, 5 min facile. Rép. 4 partie trop vite, récup 3 écourtée.
type Seg = { d: number; v: number; fc0: number; fc1: number };
const segs: Seg[] = [
  { d: 600, v: 2.9, fc0: 118, fc1: 142 },
  { d: 360, v: 3.85, fc0: 143, fc1: 163 }, { d: 120, v: 1.6, fc0: 160, fc1: 132 },
  { d: 360, v: 3.87, fc0: 144, fc1: 164 }, { d: 120, v: 1.6, fc0: 161, fc1: 134 },
  { d: 360, v: 3.86, fc0: 146, fc1: 165 }, { d: 75, v: 1.7, fc0: 162, fc1: 145 },
  { d: 360, v: 3.92, fc0: 152, fc1: 181 },
  { d: 300, v: 2.7, fc0: 160, fc1: 128 },
];
const time: number[] = [], hr: number[] = [], vit: number[] = [];
const tours: TourBrut[] = [];
let t = 0;
for (const s of segs) {
  const debut = t; let somme = 0, mx = 0, mn = 999;
  for (let i = 0; i < s.d; i++) {
    const p = i / s.d; const k = 1 - Math.exp(-p * 4);
    const f = Math.round(s.fc0 + (s.fc1 - s.fc0) * (s.fc1 > s.fc0 ? Math.min(1, k * 1.02) : k) + Math.sin(t / 7) * 0.8);
    time.push(t); hr.push(f); vit.push(s.v + Math.sin(t / 5) * 0.04);
    somme += f; mx = Math.max(mx, f); mn = Math.min(mn, f); t++;
  }
  tours.push({ moving_time: s.d, elapsed_time: s.d, average_heartrate: Math.round(somme / s.d), max_heartrate: mx, min_heartrate: mn, gap: s.v, average_speed: s.v, average_watts: null, distance: s.v * s.d, total_elevation_gain: 3, debut_s: debut, fin_s: t });
}
const dist = segs.reduce((a, s) => a + s.v * s.d, 0);
const seance: SeanceBrute = { id: "demo1", type: "Run", nom: "Seuil 4 × 6 min", date: "2026-12-12T07:12:00", duree_s: t, distance_m: dist, d_plus_m: 24, fc_moy: Math.round(hr.reduce((a, b) => a + b, 0) / hr.length), fc_max: Math.max(...hr), zones_fc: [140, 155, 168, 178, 195], tours_montre: tours.length };
const flux: FluxAnalyse = { time, heartrate: hr, vitesse: vit, watts: null };
const texte = "Seuil : 10 min facile, puis 4 × 6 min (effort « confortablement dur » : quelques mots, pas des phrases), récup 2 min en marchant ou trottinant, puis 5 min facile.";
const prevu = lirePrevu(texte, "Confortablement dur", 47, R);
const prevuS = prevu ? { ...prevu, source: "plan" } : null;
const analyse = analyserSeance(seance, tours, prevuS as any, R, flux);
const rep = { seance: { ...seance, prevu: texte, commentaire: null, cases: null }, prevu: prevuS, analyse, point_cle: pointCleApp(analyse), coach: null, coach_statut: "non_configuree" };
console.log(JSON.stringify(rep));
