/* La méthode (methode.html) : apparitions au défilement.
   Ne fait rien sans html.anim (posé par main.js seulement si le mouvement est permis) :
   sans JavaScript, tout reste visible. */
(function () {
  // Film du matin : immobile (affiche) si le visiteur a demandé moins de mouvement.
  var film = document.querySelector(".m-film");
  if (film && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    film.removeAttribute("autoplay"); film.pause();
  }

  var racine = document.documentElement;
  if (!racine.classList.contains("anim") || !("IntersectionObserver" in window)) return;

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
