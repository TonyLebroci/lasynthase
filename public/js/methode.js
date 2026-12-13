/* La méthode (methode.html).
   1. Ouverture : le visiteur fait défiler la page, la page fait défiler l'app (demande de Tony, 2026-12-12 : « que le client
      fasse défiler la page, puis c'est la page qui fait défiler l'écran »). Le film n'est jamais lu tout seul : c'est une suite
      d'images (outils/methode/images-film.py) dessinée sur un canevas selon le défilement. La vidéo sautait au défilement
      (Tony, 2026-12-12 : « saccadé ») ; des images déjà décodées suivent le doigt. Sans JavaScript ou avec moins de mouvement demandé : l'affiche, immobile.
   2. Apparitions au défilement, seulement avec html.anim (posé par main.js si le mouvement est permis). */
(function () {
  var racine = document.documentElement;
  var mouvement = racine.classList.contains("anim");

  var section = document.querySelector(".m-ouverture");
  var toile = document.querySelector("canvas.m-film");
  if (mouvement && section && toile && toile.getContext) {
    var ctx = toile.getContext("2d");
    var affiche = document.querySelector(".m-film-affiche");
    var nombre = parseInt(toile.dataset.nombre, 10);
    var dossier = toile.dataset.dossier;
    var images = new Array(nombre);
    var dessinee = -1;

    // L'image la plus proche déjà chargée (le film se charge en ordre ; la première est l'affiche).
    var dessiner = function (n) {
      for (var d = 0; d < nombre; d++) {
        var k = [n - d, n + d].filter(function (x) { return x >= 0 && x < nombre && images[x] && images[x].complete && images[x].naturalWidth; })[0];
        if (k === undefined) continue;
        if (k !== dessinee) { ctx.drawImage(images[k], 0, 0, toile.width, toile.height); dessinee = k; }
        return;
      }
    };
    var nom = function (i) { return dossier + String(i + 1).padStart(3, "0") + ".webp"; };
    images[0] = affiche && affiche.complete ? affiche : new Image();
    if (images[0] !== affiche) images[0].src = nom(0);
    // Chargement en ordre, quelques images à la fois.
    var suivante = 1, enVol = 0;
    var charger = function () {
      while (enVol < 6 && suivante < nombre) {
        var i = suivante++, im = new Image();
        enVol++;
        im.decoding = "async";
        im.onload = im.onerror = function () { enVol--; demander(); charger(); };
        im.src = nom(i);
        images[i] = im;
      }
    };

    section.classList.add("m-pilote");
    var entete = document.querySelector(".site-header");
    var mesurer = function () { section.style.setProperty("--m-entete", (entete ? entete.offsetHeight : 0) + "px"); };
    mesurer();
    window.addEventListener("resize", mesurer);

    // La cible suit le défilement ; l'image affichée la rejoint en douceur.
    var cible = 0, actuel = 0, enCours = false;
    var progression = function () {
      var r = section.getBoundingClientRect();
      var course = section.offsetHeight - window.innerHeight;
      return course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
    };
    var boucle = function () {
      enCours = false;
      actuel += (cible - actuel) * 0.25;
      if (Math.abs(cible - actuel) < 0.001) actuel = cible;
      dessiner(Math.round(actuel * (nombre - 1)));
      if (actuel !== cible) demander();
    };
    var demander = function () { if (!enCours) { enCours = true; window.requestAnimationFrame(boucle); } };
    var suivre = function () { cible = progression(); demander(); };
    window.addEventListener("scroll", suivre, { passive: true });
    if (images[0].complete) suivre(); else images[0].addEventListener("load", suivre);
    charger();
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
