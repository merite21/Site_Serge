/* Vitrine publique : affiche le catalogue, gère recherche, filtres et liens partageables. */
(function () {
  "use strict";

  const { formatPrix, echapper, normaliser, formatDate, pluriel } = window.Commun;
  const Anim = window.Animations || { reveler() {}, voler(a, b, c, f) { f?.(); }, confettis() {}, compter(el, v, f) { el.textContent = f(v); }, rebondir() {} };
  // Remplis au démarrage par Donnees.charger() (fichier ou base de données).
  let boutique, categories, produits, categorieParId, produitParId;

  const el = {
    nom: document.getElementById("boutique-nom"),
    slogan: document.getElementById("boutique-slogan"),
    whatsapp: document.getElementById("lien-whatsapp"),
    appel: document.getElementById("lien-appel"),
    recherche: document.getElementById("recherche"),
    categories: document.getElementById("categories"),
    resultat: document.getElementById("resultat"),
    catalogue: document.getElementById("catalogue"),
    piedContact: document.getElementById("pied-contact"),
    piedMaj: document.getElementById("pied-maj"),
    toast: document.getElementById("toast"),
    barrePanier: document.getElementById("barre-panier"),
    panierResume: document.getElementById("panier-resume"),
    dialogPanier: document.getElementById("dialog-panier"),
    panierLignes: document.getElementById("panier-lignes"),
    panierTotal: document.getElementById("panier-total"),
    panierClient: document.getElementById("panier-client"),
    envoyerPanier: document.getElementById("btn-envoyer-panier"),
  };

  const params = new URLSearchParams(location.search);
  const ancreInitiale = decodeURIComponent(location.hash.slice(1));
  const etat = { categorie: "", recherche: params.get("q") || "" };

  /* ---------- Liens de contact ---------- */

  function lienWhatsApp(message) {
    const numero = String(boutique.whatsapp || "").replace(/\D/g, "");
    return "https://wa.me/" + numero + "?text=" + encodeURIComponent(message);
  }

  function lienProduit(p) {
    return location.origin + location.pathname + "?cat=" + encodeURIComponent(p.categorie) + "#" + encodeURIComponent(p.id);
  }

  // Message prêt à envoyer pour discuter du prix réel d'un article.
  function messageDiscussion(p) {
    const devise = boutique.devise;
    const gros = p.prixGros !== null && p.prixGros !== undefined && p.prixGros !== ""
      ? " — gros : " + formatPrix(p.prixGros, devise) + (p.qteMinGros ? " dès " + p.qteMinGros + " " + pluriel(p.unite || "unité", p.qteMinGros) : "")
      : "";
    return "Bonjour 👋\nJe suis intéressé(e) par cet article : *" + p.nom + "*\n" +
      "Prix affiché : " + formatPrix(p.prixDetail, devise) + " / " + (p.unite || "unité") + gros + "\n\n" +
      "Quel est votre meilleur prix pour cet article ? Est-il disponible ?\n" +
      lienProduit(p);
  }

  /* ---------- En-tête et pied de page ---------- */

  function afficherBoutique() {
    document.title = boutique.nom + " — Catalogue";
    el.nom.textContent = boutique.nom;
    Anim.lettres?.(el.nom);
    Anim.particules?.(document.getElementById("particules"), categories.map((c) => c.icone).filter(Boolean));
    document.getElementById("flottant-wa").href = lienWhatsApp("Bonjour 👋, j'ai une question sur vos articles et vos prix.");
    el.slogan.textContent = boutique.slogan || "";
    el.whatsapp.href = lienWhatsApp("Bonjour, je viens de consulter votre catalogue.");
    el.appel.href = "tel:" + String(boutique.telephone || "").replace(/\s/g, "");

    el.piedContact.innerHTML = [
      "<strong>" + echapper(boutique.nom) + "</strong>",
      boutique.adresse && "📍 " + echapper(boutique.adresse),
      boutique.telephone && "📞 " + echapper(boutique.telephone),
    ].filter(Boolean).join(" · ");
    if (boutique.miseAJour) {
      el.piedMaj.textContent = "Prix mis à jour le " + formatDate(boutique.miseAJour) + ". Prix susceptibles de varier, confirmez avant commande.";
    }
  }

  /* ---------- Filtres ---------- */

  function compterParCategorie() {
    const compte = {};
    for (const p of produits) compte[p.categorie] = (compte[p.categorie] || 0) + 1;
    return compte;
  }

  function afficherFiltres() {
    const compte = compterParCategorie();
    const puce = (id, libelle, nb) =>
      '<button type="button" class="puce' + (etat.categorie === id ? " puce--active" : "") +
      '" data-cat="' + echapper(id) + '" aria-pressed="' + (etat.categorie === id) + '">' +
      libelle + ' <span class="puce__nb">' + nb + "</span></button>";

    el.categories.innerHTML =
      puce("", "Tout", produits.length) +
      categories
        .filter((c) => compte[c.id])
        .map((c) => puce(c.id, echapper(c.icone || "") + " " + echapper(c.nom), compte[c.id]))
        .join("");
    Anim.puces?.(el.categories);
  }

  function produitsFiltres() {
    const termes = normaliser(etat.recherche).split(/\s+/).filter(Boolean);
    return produits.filter((p) => {
      if (etat.categorie && p.categorie !== etat.categorie) return false;
      if (!termes.length) return true;
      const cat = categorieParId[p.categorie];
      const texte = normaliser([p.nom, p.description, p.unite, cat && cat.nom].join(" "));
      return termes.every((t) => texte.includes(t));
    });
  }

  /* ---------- Cartes produits ---------- */

  function carteProduit(p) {
    const cat = categorieParId[p.categorie] || {};
    const devise = boutique.devise;
    const unite = echapper(p.unite || "unité");
    const visuel = p.image
      ? '<img src="' + echapper(p.image) + '" alt="' + echapper(p.nom) + '" loading="lazy">'
      : '<span class="carte__icone" aria-hidden="true"><span>' + echapper(cat.icone || "📦") + "</span></span>";

    const aGros = p.prixGros !== null && p.prixGros !== undefined && p.prixGros !== "";
    const gros = aGros
      ? '<div class="prix prix--gros"><span class="prix__type">Gros</span>' +
        '<span class="prix__montant">' + formatPrix(p.prixGros, devise) + '<small> / ' + unite + "</small></span>" +
        (p.qteMinGros ? '<span class="prix__condition">dès ' + echapper(p.qteMinGros) + " " + echapper(pluriel(p.unite || "unité", p.qteMinGros)) + "</span>" : "") +
        "</div>"
      : '<div class="prix prix--gros prix--absent"><span class="prix__type">Gros</span><span class="prix__condition">Sur demande</span></div>';

    return (
      '<article class="carte' + (p.disponible === false ? " carte--rupture" : "") + '" id="' + echapper(p.id) + '">' +
        '<div class="carte__visuel">' + visuel +
          (p.disponible === false ? '<span class="badge badge--rupture">Rupture de stock</span>' : "") +
        "</div>" +
        '<div class="carte__corps">' +
          '<p class="carte__categorie">' + echapper(cat.nom || "") + "</p>" +
          '<h3 class="carte__nom">' + echapper(p.nom) + "</h3>" +
          (p.description ? '<p class="carte__description">' + echapper(p.description) + "</p>" : "") +
          '<div class="carte__prix">' +
            '<div class="prix prix--detail"><span class="prix__type">Détail</span>' +
            '<span class="prix__montant">' + formatPrix(p.prixDetail, devise) + "<small> / " + unite + "</small></span></div>" +
            gros +
          "</div>" +
          '<div class="carte__actions" data-actions="' + echapper(p.id) + '">' + actionsCarte(p) + "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function afficherCatalogue() {
    const liste = produitsFiltres();
    el.resultat.textContent = liste.length
      ? liste.length + " article" + (liste.length > 1 ? "s" : "")
      : "";

    if (!liste.length) {
      el.catalogue.innerHTML =
        '<div class="vide"><p>Aucun article ne correspond à votre recherche.</p>' +
        '<a class="bouton bouton--whatsapp" target="_blank" rel="noopener" href="' +
        echapper(lienWhatsApp("Bonjour, je cherche : " + etat.recherche)) +
        '">Demander sur WhatsApp</a></div>';
      return;
    }

    // Regroupe par catégorie, dans l'ordre défini dans le catalogue.
    el.catalogue.innerHTML = categories
      .map((c) => {
        const items = liste.filter((p) => p.categorie === c.id);
        if (!items.length) return "";
        return (
          '<section class="section" aria-labelledby="titre-' + echapper(c.id) + '">' +
            '<h2 class="section__titre" id="titre-' + echapper(c.id) + '"><span aria-hidden="true">' + echapper(c.icone || "") + "</span> " + echapper(c.nom) + "</h2>" +
            '<div class="grille">' + items.map(carteProduit).join("") + "</div>" +
          "</section>"
        );
      })
      .join("");
    Anim.reveler(el.catalogue);
  }

  /* ---------- Panier (commande groupée sur WhatsApp) ---------- */

  const CLE_PANIER = "panier-v1";
  let panier = {}; // { idArticle: quantité }

  const aPrixGros = (p) => p.prixGros !== null && p.prixGros !== undefined && p.prixGros !== "";
  const grosApplique = (p, q) => aPrixGros(p) && q >= (Number(p.qteMinGros) || 1);
  const prixUnitaire = (p, q) => (grosApplique(p, q) ? Number(p.prixGros) : Number(p.prixDetail));

  function chargerPanier() {
    try {
      const brut = JSON.parse(localStorage.getItem(CLE_PANIER) || "{}");
      // On ne garde que les articles encore au catalogue et disponibles.
      for (const [id, q] of Object.entries(brut)) {
        const p = produitParId[id];
        if (p && p.disponible !== false && Number(q) > 0) panier[id] = Math.floor(Number(q));
      }
    } catch { panier = {}; }
  }

  function sauverPanier() {
    try { localStorage.setItem(CLE_PANIER, JSON.stringify(panier)); } catch { /* navigation privée */ }
  }

  const lignesPanier = () => Object.entries(panier).map(([id, q]) => ({ p: produitParId[id], q })).filter((l) => l.p);
  const totalPanier = () => lignesPanier().reduce((t, { p, q }) => t + prixUnitaire(p, q) * q, 0);

  function actionsCarte(p) {
    const partager = '<button type="button" class="bouton bouton--icone" data-partager="' + echapper(p.id) + '" title="Copier le lien de cet article" aria-label="Partager ' + echapper(p.nom) + '">🔗</button>';
    const discuter = '<a class="bouton bouton--discuter" href="' + echapper(lienWhatsApp(messageDiscussion(p))) + '" target="_blank" rel="noopener">' +
      '<span class="bouton--discuter__icone" aria-hidden="true">💬</span> Demander le prix réel</a>';
    if (p.disponible === false) {
      return '<a class="bouton bouton--secondaire-clair bouton--plein" href="' + echapper(lienWhatsApp("Bonjour 👋, quand aurez-vous à nouveau : *" + p.nom + "* ?\n" + lienProduit(p))) + '" target="_blank" rel="noopener">🔔 Me prévenir</a>' + partager + discuter;
    }
    const q = panier[p.id];
    const commander = q
      ? '<div class="quantite" role="group" aria-label="Quantité de ' + echapper(p.nom) + '">' +
          '<button type="button" class="quantite__btn" data-qte="-1" data-id="' + echapper(p.id) + '" aria-label="Retirer un">−</button>' +
          '<input class="quantite__valeur" type="number" min="0" step="1" inputmode="numeric" value="' + q + '" data-qte-saisie="' + echapper(p.id) + '" aria-label="Quantité">' +
          '<button type="button" class="quantite__btn" data-qte="1" data-id="' + echapper(p.id) + '" aria-label="Ajouter un">+</button>' +
        "</div>"
      : '<button type="button" class="bouton bouton--whatsapp bouton--plein bouton--brillant" data-ajouter="' + echapper(p.id) + '">🛒 Ajouter</button>';
    return commander + partager + discuter;
  }

  function majCarte(id) {
    const zone = el.catalogue.querySelector('[data-actions="' + CSS.escape(id) + '"]');
    if (zone) zone.innerHTML = actionsCarte(produitParId[id]);
  }

  function definirQuantite(id, quantite, depuisPanier) {
    const p = produitParId[id];
    const avant = panier[id] || 0;
    const q = Math.max(0, Math.floor(Number(quantite) || 0));
    if (q) panier[id] = q; else delete panier[id];
    sauverPanier();
    majCarte(id);
    afficherBarrePanier();
    if (depuisPanier || el.dialogPanier.open) afficherPanier();

    // Effets : chiffre qui rebondit, et confettis quand le prix de gros vient de s'appliquer.
    const zone = depuisPanier
      ? el.panierLignes.querySelector('[data-qte-saisie="' + CSS.escape(id) + '"]')
      : el.catalogue.querySelector('[data-qte-saisie="' + CSS.escape(id) + '"]');
    Anim.rebondir(zone);
    if (p && grosApplique(p, q) && !grosApplique(p, avant)) {
      Anim.confettis(zone || el.barrePanier);
      toast("🎉 Prix de gros appliqué : " + formatPrix(p.prixGros, boutique.devise) + " / " + (p.unite || "unité"));
    }
  }

  function afficherBarrePanier() {
    const lignes = lignesPanier();
    const nb = lignes.length;
    el.barrePanier.hidden = !nb;
    document.body.classList.toggle("avec-panier", nb > 0);
    if (!nb) return;
    if (!el.panierResume.querySelector(".panier-montant")) {
      el.panierResume.innerHTML = '🛒 <strong class="panier-nb"></strong> · <span class="panier-montant"></span>';
    }
    el.panierResume.querySelector(".panier-nb").textContent = nb + " article" + (nb > 1 ? "s" : "");
    Anim.compter(el.panierResume.querySelector(".panier-montant"), totalPanier(), (v) => formatPrix(v, boutique.devise));
  }

  function afficherPanier() {
    const lignes = lignesPanier();
    const devise = boutique.devise;
    if (!lignes.length) {
      el.panierLignes.innerHTML = '<li class="panier__vide">Votre commande est vide.</li>';
    } else {
      el.panierLignes.innerHTML = lignes.map(({ p, q }) => {
        const unite = p.unite || "unité";
        let note;
        if (grosApplique(p, q)) note = '<span class="panier__gros">✔ Prix de gros appliqué</span>';
        else if (aPrixGros(p) && p.qteMinGros) {
          const manque = Number(p.qteMinGros) - q;
          note = "Encore " + manque + " " + echapper(pluriel(unite, manque)) + " pour le prix de gros (" + formatPrix(p.prixGros, devise) + ")";
        } else note = "";
        return '<li class="panier__ligne">' +
          '<div class="panier__article"><strong>' + echapper(p.nom) + "</strong>" +
            '<span class="panier__detail">' + formatPrix(prixUnitaire(p, q), devise) + " / " + echapper(unite) + (note ? "<br>" + note : "") + "</span></div>" +
          '<div class="quantite">' +
            '<button type="button" class="quantite__btn" data-qte="-1" data-id="' + echapper(p.id) + '" aria-label="Retirer un">−</button>' +
            '<input class="quantite__valeur" type="number" min="0" step="1" inputmode="numeric" value="' + q + '" data-qte-saisie="' + echapper(p.id) + '" aria-label="Quantité de ' + echapper(p.nom) + '">' +
            '<button type="button" class="quantite__btn" data-qte="1" data-id="' + echapper(p.id) + '" aria-label="Ajouter un">+</button>' +
          "</div>" +
          '<span class="panier__sous-total">' + formatPrix(prixUnitaire(p, q) * q, devise) + "</span>" +
        "</li>";
      }).join("");
    }
    el.panierTotal.textContent = formatPrix(totalPanier(), devise);
    el.envoyerPanier.classList.toggle("bouton--desactive", !lignes.length);
    majLienEnvoi();
  }

  function messagePanier() {
    const devise = boutique.devise;
    const lignes = lignesPanier().map(({ p, q }) => {
      const pu = prixUnitaire(p, q);
      return "• " + p.nom + " : " + q + " " + pluriel(p.unite || "unité", q) + " × " + formatPrix(pu, devise) +
        (grosApplique(p, q) ? " (gros)" : "") + " = " + formatPrix(pu * q, devise);
    });
    const client = el.panierClient.value.trim();
    return ["Bonjour, je souhaite commander :", ...lignes, "", "Total estimé : " + formatPrix(totalPanier(), devise)]
      .concat(client ? ["Client : " + client] : [])
      .concat(["", "Merci de me confirmer la disponibilité et le prix."])
      .join("\n");
  }

  function majLienEnvoi() {
    el.envoyerPanier.href = lignesPanier().length ? lienWhatsApp(messagePanier()) : "#";
  }

  function gererQuantite(e, depuisPanier) {
    const ajouter = e.target.closest("[data-ajouter]");
    if (ajouter) {
      const id = ajouter.dataset.ajouter;
      const p = produitParId[id];
      const carte = ajouter.closest(".carte");
      const depart = carte && (carte.querySelector(".carte__visuel img, .carte__icone") || carte);
      const contenu = p.image || (categorieParId[p.categorie] || {}).icone || "📦";
      definirQuantite(id, 1, depuisPanier);
      Anim.voler(depart, contenu, el.panierResume);
      toast("Ajouté à votre commande ✔");
      return true;
    }
    const btn = e.target.closest("[data-qte]");
    if (btn) { definirQuantite(btn.dataset.id, (panier[btn.dataset.id] || 0) + Number(btn.dataset.qte), depuisPanier); return true; }
    return false;
  }

  function gererSaisie(e, depuisPanier) {
    const champ = e.target.closest("[data-qte-saisie]");
    if (champ) definirQuantite(champ.dataset.qteSaisie, champ.value, depuisPanier);
  }

  document.getElementById("btn-voir-panier").addEventListener("click", () => {
    afficherPanier();
    el.dialogPanier.showModal();
  });

  el.panierLignes.addEventListener("click", (e) => gererQuantite(e, true));
  el.panierLignes.addEventListener("change", (e) => gererSaisie(e, true));
  el.panierClient.addEventListener("input", majLienEnvoi);

  // Clic sur le fond sombre : fermer.
  el.dialogPanier.addEventListener("click", (e) => { if (e.target === el.dialogPanier) el.dialogPanier.close(); });

  el.envoyerPanier.addEventListener("click", (e) => {
    if (!lignesPanier().length) e.preventDefault();
  });

  document.getElementById("btn-vider-panier").addEventListener("click", () => {
    if (!lignesPanier().length || !confirm("Vider votre commande ?")) return;
    const ids = Object.keys(panier);
    panier = {};
    sauverPanier();
    ids.forEach(majCarte);
    afficherBarrePanier();
    el.dialogPanier.close();
  });

  /* ---------- URL (liens à partager) ---------- */

  function majUrl() {
    const p = new URLSearchParams();
    if (etat.categorie) p.set("cat", etat.categorie);
    if (etat.recherche) p.set("q", etat.recherche);
    const qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
  }

  function rafraichir() {
    afficherFiltres();
    afficherCatalogue();
    majUrl();
  }

  /* ---------- Partage ---------- */

  let minuterieToast;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("toast--visible");
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => el.toast.classList.remove("toast--visible"), 2500);
  }

  async function partager(p) {
    const url = lienProduit(p);
    if (navigator.share) {
      try { await navigator.share({ title: p.nom, text: p.nom + " — " + formatPrix(p.prixDetail, boutique.devise), url }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Lien de l'article copié ✔");
    } catch {
      prompt("Copiez ce lien :", url);
    }
  }

  /* ---------- Événements ---------- */

  el.categories.addEventListener("click", (e) => {
    const bouton = e.target.closest("[data-cat]");
    if (!bouton) return;
    etat.categorie = bouton.dataset.cat;
    rafraichir();
    document.querySelector("main").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  let minuterieRecherche;
  el.recherche.addEventListener("input", () => {
    clearTimeout(minuterieRecherche);
    minuterieRecherche = setTimeout(() => {
      etat.recherche = el.recherche.value.trim();
      afficherCatalogue();
      majUrl();
    }, 150);
  });

  el.catalogue.addEventListener("change", (e) => gererSaisie(e, false));

  el.catalogue.addEventListener("click", (e) => {
    if (gererQuantite(e, false)) return;
    const bouton = e.target.closest("[data-partager]");
    if (!bouton) return;
    const p = produitParId[bouton.dataset.partager];
    if (p) partager(p);
  });

  /* ---------- Démarrage ---------- */

  async function demarrer() {
    let data;
    try {
      data = await window.Donnees.charger();
    } catch (err) {
      // Base injoignable : on affiche le catalogue du fichier plutôt qu'une page vide.
      console.warn("Catalogue en ligne indisponible, repli sur data/catalogue.js :", err);
      data = structuredClone(window.CATALOGUE);
    }
    ({ boutique, categories, produits } = data);
    categorieParId = Object.fromEntries(categories.map((c) => [c.id, c]));
    produitParId = Object.fromEntries(produits.map((p) => [p.id, p]));
    chargerPanier();
    if (categorieParId[params.get("cat")]) etat.categorie = params.get("cat");

    afficherBoutique();
    el.recherche.value = etat.recherche;
    rafraichir();
    afficherBarrePanier();

    // Lien direct vers un article (#id) : le mettre en évidence.
    if (ancreInitiale) {
      const cible = document.getElementById(ancreInitiale);
      if (cible) {
        cible.classList.add("carte--cible");
        setTimeout(() => cible.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
      }
    }
  }

  demarrer();
})();
