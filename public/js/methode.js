/* La méthode (methode.html).
   1. Ouverture : le visiteur fait défiler la page, la page fait défiler l'app (demande de Tony, 2026-12-12 : « que le client
      fasse défiler la page, puis c'est la page qui fait défiler l'écran »). L'écran est une seule longue bande de l'app
      (outils/methode/capturer-bande.mjs, assembler-bande.py) que le défilement fait glisser au pixel. La vidéo, puis le film
      image par image, sautaient (Tony, 2026-12-12 et 13 : « saccadé ») : l'app avançait d'environ 56 px d'une image à l'autre. Sans JavaScript ou avec moins de mouvement demandé : le premier écran, immobile.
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
    var mesurer = function () {
      section.style.setProperty("--m-entete", (entete ? entete.offsetHeight : 0) + "px");
      course = Math.max(0, bande.offsetHeight - ecran.clientHeight);
      demander();
    };

    // La bande suit le défilement de la page, au pixel ; un léger amorti adoucit les crans de la molette.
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
      bande.style.transform = "translate3d(0," + (-actuel * course).toFixed(2) + "px,0)";
      if (actuel !== cible) demander();
    };
    var demander = function () { if (!enCours) { enCours = true; window.requestAnimationFrame(boucle); } };
    var suivre = function () { cible = progression(); demander(); };
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", mesurer);
    if (bande.complete) mesurer(); else bande.addEventListener("load", mesurer);
    mesurer(); suivre();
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
