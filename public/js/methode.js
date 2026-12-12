/* La méthode (methode.html) : apparitions au défilement et chiffres qui montent.
   Ne fait rien sans html.anim (posé par main.js seulement si le mouvement est permis) :
   sans JavaScript, tout reste visible. */
(function () {
  var racine = document.documentElement;
  if (!racine.classList.contains("anim") || !("IntersectionObserver" in window)) return;

  var cibles = document.querySelectorAll(".page-methode [data-rv]");
  var rangs = new Map();
  cibles.forEach(function (el) {
    var rang = rangs.get(el.parentNode) || 0;
    rangs.set(el.parentNode, rang + 1);
    el.style.setProperty("--rv-delai", (Math.min(rang, 5) * 0.1).toFixed(2) + "s");
  });

  var compter = function (el) {
    var fin = parseInt(el.getAttribute("data-compteur"), 10);
    if (!fin) return;
    var debut = null;
    var duree = 1400;
    var pas = function (t) {
      if (debut === null) debut = t;
      var p = Math.min((t - debut) / duree, 1);
      el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };

  var observateur = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (!e.isIntersecting) return;
      observateur.unobserve(e.target);
      e.target.classList.add("m-vu");
      var c = e.target.querySelector("[data-compteur]");
      if (c) compter(c);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -5% 0px" });

  cibles.forEach(function (el) { observateur.observe(el); });
})();
