/* La méthode (methode.html).
   1. Ouverture : le visiteur fait défiler la page, la page fait défiler l'app (demande de Tony, 2026-12-12 : « que le client
      fasse défiler la page, puis c'est la page qui fait défiler l'écran »). Le film n'est jamais lu tout seul : sa tête de
      lecture suit le défilement. Sans JavaScript ou avec moins de mouvement demandé : l'affiche, immobile.
   2. Apparitions au défilement, seulement avec html.anim (posé par main.js si le mouvement est permis). */
(function () {
  var racine = document.documentElement;
  var mouvement = racine.classList.contains("anim");

  var section = document.querySelector(".m-ouverture");
  var film = document.querySelector(".m-film");
  if (mouvement && section && film) {
    section.classList.add("m-pilote");
    var entete = document.querySelector(".site-header");
    var mesurer = function () { section.style.setProperty("--m-entete", (entete ? entete.offsetHeight : 0) + "px"); };
    mesurer();
    window.addEventListener("resize", mesurer);

    // iOS ne charge les images d'une vidéo qu'après une lecture : une lecture muette, aussitôt arrêtée.
    var pret = false;
    var amorcer = function () {
      var p = film.play();
      if (p && p.then) p.then(function () { film.pause(); pret = true; }).catch(function () { pret = true; });
      else { film.pause(); pret = true; }
    };
    // Le film est chargé en entier en mémoire (Blob) : on peut alors y sauter n'importe où, même si le serveur ne sert pas
    // les fichiers par morceaux (sans ça, Chrome et Safari refusent de déplacer la tête de lecture).
    var brancher = function () {
      if (film.readyState >= 1) amorcer(); else film.addEventListener("loadedmetadata", amorcer, { once: true });
    };
    if (window.fetch && window.URL && URL.createObjectURL) {
      fetch(film.getAttribute("src")).then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
        .then(function (b) { film.src = URL.createObjectURL(b); brancher(); })
        .catch(brancher);
    } else brancher();

    // La cible suit le défilement ; la tête de lecture la rejoint en douceur (pas de saccade à la molette).
    var cible = 0, actuel = 0, enCours = false;
    var progression = function () {
      var r = section.getBoundingClientRect();
      var course = section.offsetHeight - window.innerHeight;
      return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
    };
    var boucle = function () {
      enCours = false;
      if (!pret || !film.duration) return;
      actuel += (cible - actuel) * 0.18;
      if (Math.abs(cible - actuel) < 0.0005) actuel = cible;
      var t = actuel * (film.duration - 0.05);
      if (Math.abs(film.currentTime - t) > 0.01 && !film.seeking) film.currentTime = t;
      if (actuel !== cible) demander();
    };
    var demander = function () { if (!enCours) { enCours = true; window.requestAnimationFrame(boucle); } };
    var suivre = function () { cible = progression(); demander(); };
    window.addEventListener("scroll", suivre, { passive: true });
    film.addEventListener("seeked", demander);
    film.addEventListener("loadeddata", suivre);
    suivre();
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
