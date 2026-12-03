/*
 * Animations de la vitrine : titre lettre par lettre, icônes qui montent dans l'en-tête,
 * cartes qui entrent en 3D et s'inclinent sous la souris, ondulation des boutons,
 * article qui vole jusqu'au panier, confettis au prix de gros, montant qui défile,
 * barre de progression, bouton WhatsApp flottant avec sa bulle.
 * Les mouvements sont coupés si l'appareil demande moins d'animations.
 */
(function () {
  "use strict";

  const actif = !matchMedia("(prefers-reduced-motion: reduce)").matches && "animate" in Element.prototype;
  const sourisFine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const COULEURS = ["#4fb0e8", "#8ccdf0", "#1f6fa8", "#c99a5e", "#f1dfc2", "#ffffff"];

  if (actif && "IntersectionObserver" in window) document.documentElement.classList.add("js-anim");

  /* ---------- Titre lettre par lettre ---------- */

  function lettres(el) {
    const texte = el.textContent;
    el.setAttribute("aria-label", texte);
    if (!actif) return;
    el.innerHTML = "";
    [...texte].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "lettre";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--i", i);
      s.textContent = c;
      el.appendChild(s);
    });
  }

  /* ---------- Icônes des catégories qui montent dans l'en-tête ---------- */

  function particules(conteneur, icones) {
    if (!actif || !conteneur || !icones.length) return;
    conteneur.innerHTML = "";
    const nombre = innerWidth < 600 ? 9 : 16;
    for (let i = 0; i < nombre; i++) {
      const p = document.createElement("span");
      p.className = "particule";
      p.textContent = icones[i % icones.length];
      p.style.left = (i / nombre) * 100 + Math.random() * 5 + "%";
      p.style.fontSize = 18 + Math.random() * 18 + "px";
      p.style.setProperty("--duree", 9 + Math.random() * 9 + "s");
      p.style.setProperty("--retard", -Math.random() * 16 + "s");
      p.style.setProperty("--derive", (Math.random() - 0.5) * 120 + "px");
      p.style.setProperty("--tour", (Math.random() - 0.5) * 540 + "deg");
      p.style.setProperty("--hauteur", conteneur.offsetHeight + 80 + "px");
      conteneur.appendChild(p);
    }
  }

  /* ---------- Apparition au défilement ---------- */

  let observateur = null;
  let lot = 0, minuterieLot;
  if (actif && "IntersectionObserver" in window) {
    observateur = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting) continue;
        // Décalage en cascade pour les éléments qui apparaissent ensemble.
        e.target.style.setProperty("--delai", Math.min(lot++, 8) * 90 + "ms");
        e.target.classList.add("visible");
        observateur.unobserve(e.target);
      }
      clearTimeout(minuterieLot);
      minuterieLot = setTimeout(() => { lot = 0; }, 120);
    }, { rootMargin: "0px 0px 60px 0px", threshold: 0 });
  }

  function reveler(conteneur) {
    conteneur.querySelectorAll(".carte, .section").forEach((el, i) => {
      // Chaque carte a son propre rythme (flottement, reflets) : rien ne bouge en bloc.
      if (el.classList.contains("carte")) el.style.setProperty("--flotte", -((i * 0.73) % 5).toFixed(2) + "s");
      if (observateur) observateur.observe(el); else el.classList.add("visible");
    });
  }

  // Blocs des sections (titres, rayons, étapes, atouts, questions) : apparition au défilement.
  let observateurBlocs = null;
  if (actif && "IntersectionObserver" in window) {
    observateurBlocs = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("visible");
        observateurBlocs.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0 });
  }
  function revelerBlocs(racine) {
    racine.querySelectorAll("[data-reveler]").forEach((el) => {
      if (observateurBlocs) observateurBlocs.observe(el); else el.classList.add("visible");
    });
  }

  /* ---------- Chiffres de l'accueil qui défilent quand ils apparaissent ---------- */

  function compteurs(liste) {
    const lancer = ([el, fin]) => {
      if (!actif) { el.textContent = fin; return; }
      const t0 = performance.now(), duree = 1600;
      const etape = (t) => {
        const p = Math.min(1, (t - t0) / duree);
        el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(etape);
      };
      requestAnimationFrame(etape);
    };
    if (!actif || !("IntersectionObserver" in window)) { liste.forEach(lancer); return; }
    const io = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting) continue;
        lancer(liste.find(([el]) => el === e.target));
        io.unobserve(e.target);
      }
    });
    liste.forEach(([el]) => io.observe(el));
  }

  /* ---------- Catégories qui glissent à l'arrivée ---------- */

  function puces(nav) {
    if (!actif || nav.dataset.anime) return;
    nav.dataset.anime = "1";
    nav.querySelectorAll(".puce").forEach((p, i) => p.style.setProperty("--i", i));
    nav.classList.add("entree");
    setTimeout(() => nav.classList.remove("entree"), 2500);
  }

  /* ---------- Cartes inclinées sous la souris (ordinateur) ---------- */

  if (actif && sourisFine) {
    let carteActive = null;
    document.addEventListener("pointermove", (e) => {
      const carte = e.target.closest?.(".grille .carte.visible");
      if (carteActive && carteActive !== carte) relacher(carteActive);
      if (!carte) return;
      carteActive = carte;
      const r = carte.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      carte.classList.add("incline");
      carte.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 12}deg) translateY(-8px) scale(1.02)`;
      carte.style.setProperty("--gx", x * 100 + "%");
      carte.style.setProperty("--gy", y * 100 + "%");
    }, { passive: true });
    function relacher(c) { c.classList.remove("incline"); c.style.transform = ""; carteActive = null; }
    document.addEventListener("pointerleave", () => carteActive && relacher(carteActive));
  }

  /* ---------- Ondulation au clic ---------- */

  if (actif) {
    document.addEventListener("pointerdown", (e) => {
      const b = e.target.closest(".bouton, .quantite__btn, .puce");
      if (!b) return;
      const r = b.getBoundingClientRect();
      const taille = Math.max(r.width, r.height);
      const o = document.createElement("span");
      o.className = "ondulation";
      o.style.cssText = `width:${taille}px;height:${taille}px;left:${e.clientX - r.left - taille / 2}px;top:${e.clientY - r.top - taille / 2}px`;
      b.appendChild(o);
      setTimeout(() => o.remove(), 650);
    });
  }

  /* ---------- Barre de progression, bouton « haut » ---------- */

  const progression = document.getElementById("progression");
  const haut = document.getElementById("btn-haut");
  let attente = false;
  function surDefilement() {
    attente = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progression) progression.style.transform = "scaleX(" + (max > 0 ? scrollY / max : 0) + ")";
    if (haut) haut.hidden = scrollY < 700;
  }
  addEventListener("scroll", () => { if (!attente) { attente = true; requestAnimationFrame(surDefilement); } }, { passive: true });
  haut?.addEventListener("click", () => scrollTo({ top: 0, behavior: actif ? "smooth" : "auto" }));

  /* ---------- Bulle « Discutons sur WhatsApp » ---------- */

  const bulle = document.getElementById("bulle-wa");
  if (bulle && !sessionStorage.getItem("bulle-wa-vue")) {
    setTimeout(() => {
      bulle.hidden = false;
      try { sessionStorage.setItem("bulle-wa-vue", "1"); } catch { /* navigation privée */ }
      setTimeout(() => {
        bulle.classList.add("part");
        setTimeout(() => { bulle.hidden = true; bulle.classList.remove("part"); }, 450);
      }, 7000);
    }, 3500);
  }

  /* ---------- Article qui vole vers le panier ---------- */

  function voler(depart, contenu, cible, quandArrive) {
    if (!actif || !depart) { quandArrive?.(); return; }
    const a = depart.getBoundingClientRect();
    requestAnimationFrame(() => {
      const b = cible.getBoundingClientRect();
      if (!b.width) { quandArrive?.(); return; }
      const volant = document.createElement("div");
      volant.className = "volant";
      if (contenu.includes("/")) {
        const img = document.createElement("img");
        img.src = contenu;
        img.alt = "";
        img.style.cssText = "width:84px;height:56px;object-fit:cover;border-radius:12px;background:#fff";
        volant.appendChild(img);
      } else {
        volant.textContent = contenu;
      }
      document.body.appendChild(volant);
      const x0 = a.left + a.width / 2 - 40, y0 = a.top + a.height / 2 - 28;
      const x1 = b.left + 10, y1 = b.top + b.height / 2 - 28;
      const sommet = Math.min(y0, y1) - 160; // trajectoire en arc
      volant.animate([
        { transform: `translate(${x0}px, ${y0}px) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${(x0 + x1) / 2}px, ${sommet}px) scale(1.4) rotate(-200deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x1}px, ${y1}px) scale(.25) rotate(-380deg)`, opacity: .5 },
      ], { duration: 900, easing: "cubic-bezier(.45, 0, .2, 1)" }).onfinish = () => {
        volant.remove();
        const barre = cible.closest(".barre-panier") || cible;
        barre.classList.remove("rebond");
        void barre.offsetWidth; // relance l'animation de rebond
        barre.classList.add("rebond");
        confettis(cible, 14);
        quandArrive?.();
      };
    });
  }

  /* ---------- Confettis ---------- */

  function confettis(origine, nombre = 40) {
    if (!actif || !origine) return;
    const r = origine.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < nombre; i++) {
      const c = document.createElement("div");
      c.className = "confetti";
      c.style.background = COULEURS[i % COULEURS.length];
      if (i % 3 === 0) c.style.borderRadius = "50%";
      if (COULEURS[i % COULEURS.length] === "#ffffff") c.style.boxShadow = "0 0 0 1px #d6e9f5";
      document.body.appendChild(c);
      const angle = (Math.PI * 2 * i) / nombre + Math.random() * 0.5;
      const force = 80 + Math.random() * 120;
      const dx = Math.cos(angle) * force, dy = Math.sin(angle) * force - 70;
      const tour = (Math.random() - 0.5) * 1000;
      c.animate([
        { transform: `translate(${cx}px, ${cy}px) rotate(0deg) scale(1)`, opacity: 1 },
        { transform: `translate(${cx + dx}px, ${cy + dy}px) rotate(${tour / 2}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${cx + dx * 1.25}px, ${cy + dy + 170}px) rotate(${tour}deg) scale(.6)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 600, easing: "cubic-bezier(.2, .7, .3, 1)" }).onfinish = () => c.remove();
    }
  }

  /* ---------- Montant qui défile ---------- */

  const valeurs = new WeakMap();
  function compter(el, fin, formater) {
    const debut = valeurs.get(el) ?? fin;
    valeurs.set(el, fin);
    if (!actif || debut === fin) { el.textContent = formater(fin); return; }
    const t0 = performance.now(), duree = 700;
    const etape = (t) => {
      const p = Math.min(1, (t - t0) / duree);
      const lisse = 1 - Math.pow(1 - p, 3);
      el.textContent = formater(Math.round(debut + (fin - debut) * lisse));
      if (p < 1 && valeurs.get(el) === fin) requestAnimationFrame(etape);
    };
    requestAnimationFrame(etape);
  }

  /* ---------- Petit rebond sur un chiffre modifié ---------- */

  function rebondir(el) {
    if (!actif || !el) return;
    el.classList.remove("change");
    void el.offsetWidth;
    el.classList.add("change");
  }

  window.Animations = { actif, lettres, particules, reveler, revelerBlocs, compteurs, puces, voler, confettis, compter, rebondir };
})();
