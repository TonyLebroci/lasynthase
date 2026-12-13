// Semaine ajustée de Bob par les vraies règles de l'app (core/semaine.ts) : node sem.mjs 2026-12-13 "" "2026-12-17>2026-12-16"
// (bundler comme analyse-demo.ts ; le dossier de démo est dans /tmp/demo-methode, hors dépôt).
import { validerReglesSemaine, semaineOpen, contexteReplan, regleFixe, changements, verifierProposition, entreeAvecChoix, joursPossibles, seancesDeplacables, libelle, type ActiviteFaite } from "/Users/tonyl/Obsidian vaults/04 Projets/olympiatoppen-app/core/semaine.ts";
import regles from "/Users/tonyl/Obsidian vaults/04 Projets/olympiatoppen-app/tableau/replanification.json";
import dossier from "/tmp/demo-methode/a03-demo.json";
const R = validerReglesSemaine(regles);
const AUJ = process.argv[2] ?? "2026-12-12";
const prevues = semaineOpen(dossier, "2026-12-01", "2026-12-27", R);
const manquees = (process.argv[3] ?? "").split(",").filter(Boolean);
const activites: ActiviteFaite[] = prevues.filter((p) => p.jour < AUJ && p.nature !== "repos" && !manquees.includes(p.jour)).map((p, i) => ({ id: "a" + i, date: p.jour + "T07:00:00", duree_s: (p.duree_min ?? 30) * 60, type: "Run", temps_zones_s: p.nature === "cle" ? [600, 600, 900, 300, 100] : [900, (p.duree_min ?? 30) * 60 - 900, 0, 0, 0] } as any));
const base = { prevues, activites, aujourdhui: AUJ, annulees: [] as string[], coteJour: 1, coteMaxCle: 2, R };
let entree: any = base;
if (process.argv[4]) { const [jour, vers] = process.argv[4].split(">"); const x = seancesDeplacables(contexteReplan(base)).find((p) => p.jour === jour)!; console.error(joursPossibles(base, x)); entree = entreeAvecChoix(base, x, vers); }
if (process.argv[5] === "annule") entree = { ...base, annulees: prevues.filter((p) => p.jour === AUJ).map((p) => p.id), aujourdhuiLibre: true };
const ctx = contexteReplan(entree);
const p = regleFixe(ctx);
console.error("refus", verifierProposition(p, ctx));
const jours = p.jours.map((j) => { const s = j.seance ? ctx.placables.get(j.seance) : undefined; return { date: j.date, seance: j.seance, texte: s ? s.texte : null, nature: s ? s.nature : null, duree_min: s ? (j.duree_min ?? s.duree_min) : null }; });
console.log(JSON.stringify({ id: "demo", changements: changements(p, ctx), jours }, null, 1));
