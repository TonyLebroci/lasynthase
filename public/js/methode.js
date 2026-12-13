/* La méthode (coaching.html, adresse /coaching).
   1. Ouverture : le visiteur fait défiler la page, la page fait défiler l'app (demande de Tony, 2026-12-12 : « que le client
      fasse défiler la page, puis c'est la page qui fait défiler l'écran »). Dans le téléphone tourne une copie figée de la
      vraie page du matin de l'app (apercu/matin.html, produite par outils/methode/demo-matin.mjs, athlète fictif) : ses
      animations jouent (montagne, apparitions, citation ; Tony, 2026-12-13 : « on a perdu les animations qui rendent ça
      vivant »), et c'est la page qui la fait défiler, au pixel, avec un léger amorti. La vidéo, puis le film image par
      image, sautaient (« saccadé ») : l'app avançait d'environ 56 px d'une image à l'autre.
      En attendant la copie, ou sans JavaScript, ou avec moins de mouvement demandé : la bande d'images de l'app
      (outils/methode/capturer-bande.mjs, assembler-bande.py), qui glisse au défilement ou reste immobile.
   2. Apparitions au défilement, seulement avec html.anim (posé par main.js si le mouvement est permis). */
(function () {
  var racine = document.documentElement;
  var mouvement = racine.classList.contains("anim");

  var section = document.querySelector(".m-ouverture");
  var bande = document.querySelector(".m-bande");
  var ecran = document.querySelector(".m-ecran-app");
  if (mouvement && section && bande && ecran) {
    section.classList.add("m-pilote");
    var entete = document.querySelector(".site-header");
    var course = 0;
    var app = null, fenetreApp = null, finApp = 0, citationOuverte = false;
    var mesurer = function () {
      section.style.setProperty("--m-entete", (entete ? entete.offsetHeight : 0) + "px");
      course = Math.max(0, bande.offsetHeight - ecran.clientHeight);
      if (app) app.style.transform = "scale(" + (ecran.clientWidth / 390).toFixed(5) + ")";
      demander();
    };

    // L'écran suit le défilement de la page, au pixel ; un léger amorti adoucit les crans de la molette.
    var cible = 0, actuel = 0, enCours = false;
    var progression = function () {
      var r = section.getBoundingClientRect();
      var parcours = section.offsetHeight - window.innerHeight;
      return parcours > 0 ? Math.min(1, Math.max(0, -r.top / parcours)) : 0;
    };
    var boucle = function () {
      enCours = false;
      actuel += (cible - actuel) * 0.3;
      if (Math.abs(cible - actuel) < 0.0002) actuel = cible;
      if (fenetreApp) {
        // L'app atteint la citation avant la fin ; le dernier bout du défilement appuie sur « Dévoiler la citation du jour »,
        // et remonter le remet (Tony, 2026-12-13 : « il manque le bouton dévoiler la citation »).
        fenetreApp.scrollTo(0, Math.min(1, actuel / 0.8) * finApp);
        if (fenetreApp.demoCitation && (actuel >= 0.93) !== citationOuverte && (actuel >= 0.93 || actuel < 0.87)) {
          citationOuverte = actuel >= 0.93;
          fenetreApp.demoCitation(citationOuverte);
        }
      }
      else bande.style.transform = "translate3d(0," + (-actuel * course).toFixed(2) + "px,0)";
      if (actuel !== cible) demander();
    };
    var demander = function () { if (!enCours) { enCours = true; window.requestAnimationFrame(boucle); } };
    var suivre = function () { cible = progression(); demander(); };
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", mesurer);
    if (bande.complete) mesurer(); else bande.addEventListener("load", mesurer);
    mesurer(); suivre();

    // La vraie page de l'app, chargée sans retarder la page ; elle remplace la bande une fois prête.
    var brancherApp = function () {
      app = document.createElement("iframe");
      app.className = "m-app-vivante";
      app.src = "apercu/matin.html";
      app.title = "Un matin dans l'application";
      app.setAttribute("tabindex", "-1");
      app.setAttribute("aria-hidden", "true");
      app.setAttribute("scrolling", "no");
      app.addEventListener("load", function () {
        try {
          var doc = app.contentDocument;
          var fin = doc.getElementById("d-citation");
          finApp = Math.min(fin ? fin.offsetTop : Infinity, doc.documentElement.scrollHeight - 844);
          fenetreApp = app.contentWindow;
        } catch (e) { app.remove(); app = null; return; }
        // Le temps que la montagne se dessine, puis l'app prend le relais de la bande.
        window.setTimeout(function () { ecran.classList.add("m-vivant"); demander(); }, 300);
      });
      mesurer();
      ecran.appendChild(app);
    };
    if (document.readyState === "complete") brancherApp(); else window.addEventListener("load", brancherApp);
  }

  // Le plan dans le téléphone : toucher un bloc de la frise montre sa carte, comme dans l'app (Tony, 2026-12-12).
  var plan = document.querySelector(".m-app");
  if (plan) {
    var segments = plan.querySelectorAll(".m-seg");
    var carte = plan.querySelector(".m-bloc");
    segments.forEach(function (seg) {
      seg.addEventListener("click", function () {
        segments.forEach(function (s) { s.setAttribute("aria-pressed", String(s === seg)); });
        ["etat", "nom", "periode", "but"].forEach(function (k) { carte.querySelector('[data-champ="' + k + '"]').textContent = seg.dataset[k]; });
        carte.classList.remove("m-change"); void carte.offsetWidth; carte.classList.add("m-change");
      });
    });
  }

  if (!mouvement || !("IntersectionObserver" in window)) return;

  var cibles = document.querySelectorAll(".page-methode [data-rv]");
  var rangs = new Map();
  cibles.forEach(function (el) {
    var rang = rangs.get(el.parentNode) || 0;
    rangs.set(el.parentNode, rang + 1);
    el.style.setProperty("--rv-delai", (Math.min(rang, 5) * 0.1).toFixed(2) + "s");
  });

  var observateur = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (!e.isIntersecting) return;
      observateur.unobserve(e.target);
      e.target.classList.add("m-vu");
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -5% 0px" });

  cibles.forEach(function (el) { observateur.observe(el); });
})();
