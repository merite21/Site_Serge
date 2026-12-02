/*
 * Animations de la vitrine : apparition des articles au défilement, article qui « vole »
 * jusqu'au panier, confettis quand le prix de gros s'applique, montant qui défile.
 * Rien ne bouge si l'appareil demande moins d'animations (réglage d'accessibilité).
 */
(function () {
  "use strict";

  const actif = !matchMedia("(prefers-reduced-motion: reduce)").matches && "animate" in Element.prototype;
  const COULEURS = ["#8b6a4e", "#c8913a", "#e6c79c", "#25d366", "#6f533c", "#f3e6d0"];

  if (actif && "IntersectionObserver" in window) document.documentElement.classList.add("js-anim");

  /* ---------- Apparition au défilement ---------- */

  let observateur = null;
  let lot = 0, minuterieLot;
  if (actif && "IntersectionObserver" in window) {
    observateur = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting) continue;
        // Décalage en cascade pour les éléments qui apparaissent ensemble.
        e.target.style.setProperty("--delai", Math.min(lot++, 8) * 70 + "ms");
        e.target.classList.add("visible");
        observateur.unobserve(e.target);
      }
      clearTimeout(minuterieLot);
      minuterieLot = setTimeout(() => { lot = 0; }, 120);
    }, { rootMargin: "0px 0px -40px 0px", threshold: 0.08 });
  }

  function reveler(conteneur) {
    const elements = conteneur.querySelectorAll(".carte, .section");
    elements.forEach((el, i) => {
      const icone = el.querySelector(".carte__icone > span");
      if (icone) icone.style.setProperty("--delai-flotte", (i % 7) * -0.6 + "s");
      if (observateur) observateur.observe(el); else el.classList.add("visible");
    });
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
      if (contenu.startsWith("http") || contenu.includes("/")) {
        volant.innerHTML = '<img src="' + contenu.replace(/"/g, "&quot;") + '" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:12px">';
      } else {
        volant.textContent = contenu;
      }
      document.body.appendChild(volant);
      const x0 = a.left + a.width / 2 - 20, y0 = a.top + a.height / 2 - 20;
      const x1 = b.left + 30, y1 = b.top + b.height / 2 - 20;
      const sommet = Math.min(y0, y1) - 140; // trajectoire en arc
      const anim = volant.animate([
        { transform: `translate(${x0}px, ${y0}px) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${(x0 + x1) / 2}px, ${sommet}px) scale(1.35) rotate(-160deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x1}px, ${y1}px) scale(.3) rotate(-340deg)`, opacity: .6 },
      ], { duration: 850, easing: "cubic-bezier(.45, 0, .2, 1)" });
      anim.onfinish = () => {
        volant.remove();
        cible.classList.remove("rebond");
        void cible.offsetWidth; // relance l'animation de rebond
        cible.classList.add("rebond");
        quandArrive?.();
      };
    });
  }

  /* ---------- Confettis ---------- */

  function confettis(origine, nombre = 34) {
    if (!actif || !origine) return;
    const r = origine.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < nombre; i++) {
      const c = document.createElement("div");
      c.className = "confetti";
      c.style.background = COULEURS[i % COULEURS.length];
      if (i % 3 === 0) c.style.borderRadius = "50%";
      document.body.appendChild(c);
      const angle = (Math.PI * 2 * i) / nombre + Math.random() * 0.5;
      const force = 70 + Math.random() * 110;
      const dx = Math.cos(angle) * force, dy = Math.sin(angle) * force - 60;
      const tour = (Math.random() - 0.5) * 900;
      c.animate([
        { transform: `translate(${cx}px, ${cy}px) rotate(0deg) scale(1)`, opacity: 1 },
        { transform: `translate(${cx + dx}px, ${cy + dy}px) rotate(${tour / 2}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${cx + dx * 1.25}px, ${cy + dy + 160}px) rotate(${tour}deg) scale(.6)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2, .7, .3, 1)" }).onfinish = () => c.remove();
    }
  }

  /* ---------- Montant qui défile ---------- */

  const valeurs = new WeakMap();
  function compter(el, fin, formater) {
    const debut = valeurs.get(el) ?? fin;
    valeurs.set(el, fin);
    if (!actif || debut === fin) { el.textContent = formater(fin); return; }
    const t0 = performance.now(), duree = 600;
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

  window.Animations = { actif, reveler, voler, confettis, compter, rebondir };
})();
