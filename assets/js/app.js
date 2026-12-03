/*
 * Vitrine publique : accueil, rayons, meilleures affaires, catalogue (recherche, filtres),
 * fiche détaillée d'un article, panier et commande WhatsApp, sections d'information.
 */
(function () {
  "use strict";

  const { formatPrix, echapper, normaliser, formatDate, pluriel } = window.Commun;
  const Anim = window.Animations || {};
  const anim = (nom, ...args) => (typeof Anim[nom] === "function" ? Anim[nom](...args) : undefined);
  // Remplis au démarrage par Donnees.charger() (fichier ou base de données).
  let boutique, categories, produits, categorieParId, produitParId;

  const $ = (id) => document.getElementById(id);
  const el = {
    nom: $("boutique-nom"),
    slogan: $("boutique-slogan"),
    whatsapp: $("lien-whatsapp"),
    appel: $("lien-appel"),
    recherche: $("recherche"),
    categories: $("categories"),
    resultat: $("resultat"),
    catalogue: $("catalogue"),
    piedContact: $("pied-contact"),
    piedMaj: $("pied-maj"),
    toast: $("toast"),
    barrePanier: $("barre-panier"),
    panierResume: $("panier-resume"),
    dialogPanier: $("dialog-panier"),
    panierLignes: $("panier-lignes"),
    panierTotal: $("panier-total"),
    panierClient: $("panier-client"),
    envoyerPanier: $("btn-envoyer-panier"),
    fiche: $("dialog-fiche"),
  };

  const params = new URLSearchParams(location.search);
  const ancreInitiale = decodeURIComponent(location.hash.slice(1));
  const etat = { categorie: "", recherche: params.get("q") || "" };

  /* ---------- Utilitaires ---------- */

  const aPrixGros = (p) => p.prixGros !== null && p.prixGros !== undefined && p.prixGros !== "";
  const grosApplique = (p, q) => aPrixGros(p) && q >= (Number(p.qteMinGros) || 1);
  const prixUnitaire = (p, q) => (grosApplique(p, q) ? Number(p.prixGros) : Number(p.prixDetail));
  const economie = (p) => (aPrixGros(p) && p.prixDetail > 0 ? Math.round((1 - p.prixGros / p.prixDetail) * 100) : 0);
  const ville = () => String(boutique.adresse || "").split(",")[0].trim();

  function lienWhatsApp(message) {
    const numero = String(boutique.whatsapp || "").replace(/\D/g, "");
    return "https://wa.me/" + numero + "?text=" + encodeURIComponent(message);
  }

  /*
   * Ouvre la discussion directement dans l'application WhatsApp si elle est installée
   * (téléphone ou ordinateur). Sinon seulement, page WhatsApp qui propose de la télécharger.
   * - Android : lien « intent » ; Android bascule lui-même sur la page de secours sans l'application.
   * - iPhone et ordinateur : lien « whatsapp:// » ; si la page n'a pas été quittée au bout d'un
   *   court instant, l'application n'est pas là et on ouvre la page de secours.
   */
  const estAndroid = /Android/i.test(navigator.userAgent);
  function ouvrirWhatsApp(message) {
    const numero = String(boutique.whatsapp || "").replace(/\D/g, "");
    const texte = encodeURIComponent(message);
    const secours = "https://api.whatsapp.com/send?phone=" + numero + "&text=" + texte;

    if (estAndroid) {
      location.href = "intent://send?phone=" + numero + "&text=" + texte +
        "#Intent;scheme=whatsapp;S.browser_fallback_url=" + encodeURIComponent(secours) + ";end";
      return;
    }

    let applicationOuverte = false;
    const quitte = () => { applicationOuverte = true; };
    addEventListener("blur", quitte);
    addEventListener("pagehide", quitte);
    document.addEventListener("visibilitychange", quitte);
    location.href = "whatsapp://send?phone=" + numero + "&text=" + texte;
    setTimeout(() => {
      removeEventListener("blur", quitte);
      removeEventListener("pagehide", quitte);
      document.removeEventListener("visibilitychange", quitte);
      if (!applicationOuverte && !document.hidden) location.href = secours;
    }, 1800);
  }

  function lienProduit(p) {
    return location.origin + location.pathname + "?cat=" + encodeURIComponent(p.categorie) + "#" + encodeURIComponent(p.id);
  }

  const lienCarte = () => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(boutique.nom + ", " + (boutique.adresse || ""));

  // Message prêt à envoyer pour discuter d'un article.
  function messageDiscussion(p) {
    const devise = boutique.devise;
    const gros = aPrixGros(p)
      ? " — gros : " + formatPrix(p.prixGros, devise) + (p.qteMinGros ? " dès " + p.qteMinGros + " " + pluriel(p.unite || "unité", p.qteMinGros) : "")
      : "";
    return "Bonjour 👋\nJe suis intéressé(e) par cet article : *" + p.nom + "*\n" +
      "Prix affiché : " + formatPrix(p.prixDetail, devise) + " / " + (p.unite || "unité") + gros + "\n\n" +
      "Merci de me communiquer sa disponibilité et le prix réel auquel vous pouvez me le faire.\n" +
      lienProduit(p);
  }

  const messageRupture = (p) => "Bonjour 👋, quand aurez-vous à nouveau : *" + p.nom + "* ?\n" + lienProduit(p);
  const messageRecherche = (texte) => "Bonjour 👋, je cherche : *" + texte + "*\nMerci de me communiquer sa disponibilité et le prix réel auquel vous pouvez me le faire.";
  const MESSAGE_QUESTION = "Bonjour 👋, j'ai une question sur vos articles et vos prix.";

  /*
   * Suivi des demandes : au clic sur un lien WhatsApp (data-wa), on crée une demande dans la base
   * (visible dans le tableau de bord) et on ajoute sa référence au message, pour que la boutique
   * fasse le lien entre le message reçu et la demande.
   */
  function preparerDemande(lien) {
    const type = lien.dataset.wa;
    let message, articles = [], total = null, client = "", details = "";
    if (type === "commande") {
      const lignes = lignesPanier();
      if (!lignes.length) return null;
      message = messagePanier();
      articles = lignes.map(({ p, q }) => ({ id: p.id, nom: p.nom, unite: p.unite, quantite: q, prix_unitaire: prixUnitaire(p, q), gros: grosApplique(p, q) }));
      total = totalPanier();
      client = el.panierClient.value.trim();
    } else if (type === "prix" || type === "rupture") {
      const p = produitParId[lien.dataset.id] || ficheOuverte;
      if (!p) return null;
      message = type === "prix" ? messageDiscussion(p) : messageRupture(p);
      const q = panier[p.id] || null;
      articles = [{ id: p.id, nom: p.nom, unite: p.unite, quantite: q, prix_unitaire: p.prixDetail, prix_gros: aPrixGros(p) ? p.prixGros : null }];
    } else {
      const recherche = lien.dataset.recherche;
      message = recherche ? messageRecherche(recherche) : MESSAGE_QUESTION;
      details = recherche ? "Recherche : " + recherche : "";
    }
    const D = window.Donnees;
    if (D && D.enLigne) {
      const code = D.nouveauCode(type);
      message += "\n\nRéf. : " + code;
      D.enregistrerDemande({ code, type, client: client.slice(0, 120), details: details.slice(0, 500), articles, total_estime: total });
      if (type !== "question") setTimeout(() => toast("Référence de votre demande : " + code), 300);
    }
    return message;
  }

  // En phase de capture : le lien est mis à jour avant que le navigateur ne l'ouvre.
  document.addEventListener("click", (e) => {
    const lien = e.target.closest("a[data-wa]");
    if (!lien || !boutique) return;
    const message = preparerDemande(lien);
    if (!message) return;
    lien.href = lienWhatsApp(message);
    // Ctrl/Cmd-clic ou clic du milieu : on laisse le navigateur ouvrir le lien comme il veut.
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ouvrirWhatsApp(message);
  }, true);

  function visuel(p, classe) {
    const cat = categorieParId[p.categorie] || {};
    return p.image
      ? '<img class="' + (classe || "") + '" src="' + echapper(p.image) + '" alt="' + echapper(p.nom) + '" loading="lazy">'
      : '<span class="carte__icone ' + (classe || "") + '" aria-hidden="true"><span>' + echapper(cat.icone || "📦") + "</span></span>";
  }

  function blocPrix(p) {
    const devise = boutique.devise;
    const unite = echapper(p.unite || "unité");
    const gros = aPrixGros(p)
      ? '<div class="prix prix--gros"><span class="prix__type">Gros</span>' +
        '<span class="prix__montant">' + formatPrix(p.prixGros, devise) + "<small> / " + unite + "</small></span>" +
        (p.qteMinGros ? '<span class="prix__condition">dès ' + echapper(p.qteMinGros) + " " + echapper(pluriel(p.unite || "unité", p.qteMinGros)) + "</span>" : "") +
        "</div>"
      : '<div class="prix prix--gros prix--absent"><span class="prix__type">Gros</span><span class="prix__condition">Sur demande</span></div>';
    return '<div class="prix prix--detail"><span class="prix__type">Détail</span>' +
      '<span class="prix__montant">' + formatPrix(p.prixDetail, devise) + "<small> / " + unite + "</small></span></div>" + gros;
  }

  /* ---------- Boutique : accueil, contact, pied de page ---------- */

  function afficherBoutique() {
    document.title = boutique.nom + " — Catalogue et prix";
    $("logo-nom").textContent = boutique.nom;
    el.nom.textContent = boutique.nom;
    anim("lettres", el.nom);
    anim("particules", $("particules"), categories.map((c) => c.icone).filter(Boolean));
    el.slogan.textContent = boutique.slogan || "";
    $("entete-surtitre").textContent = "Vente en gros et en détail" + (ville() ? " · " + ville() : "");

    const tel = "tel:" + String(boutique.telephone || "").replace(/\s/g, "");
    const bonjour = lienWhatsApp("Bonjour 👋, j'ai une question sur vos articles et vos prix.");
    el.whatsapp.href = bonjour;
    $("flottant-wa").href = bonjour;
    $("contact-whatsapp").href = bonjour;
    el.appel.href = tel;
    $("contact-appel").href = tel;
    $("contact-carte").href = lienCarte();

    $("pied-nom").textContent = boutique.nom;
    $("pied-slogan").textContent = boutique.slogan || "";
    el.piedContact.innerHTML = [
      boutique.adresse && "📍 " + echapper(boutique.adresse),
      boutique.telephone && '📞 <a href="' + tel + '">' + echapper(boutique.telephone) + "</a>",
      boutique.whatsapp && '💬 <a href="' + echapper(bonjour) + '" data-wa="question" target="_blank" rel="noopener">WhatsApp</a>',
      boutique.horaires && "🕒 " + echapper(boutique.horaires),
    ].filter(Boolean).join("<br>");
    if (boutique.miseAJour) {
      el.piedMaj.textContent = "Prix mis à jour le " + formatDate(boutique.miseAJour) + ". Prix indicatifs, susceptibles de varier : confirmez avant commande.";
    }
    $("pied-copyright").textContent = "© " + new Date().getFullYear() + " " + boutique.nom;
  }

  function afficherAccueil() {
    const max = Math.max(0, ...produits.map(economie));
    const chiffres = [[$("chiffre-articles"), produits.length], [$("chiffre-rayons"), categories.length], [$("chiffre-economie"), max]];
    if (Anim.compteurs) Anim.compteurs(chiffres);
    else chiffres.forEach(([elt, v]) => { elt.textContent = v; });

    // Vitrine de l'accueil : un article avec photo par rayon (6 maximum).
    const choisis = [];
    for (const c of categories) {
      const p = produits.find((x) => x.categorie === c.id && x.image);
      if (p) choisis.push(p);
      if (choisis.length === 6) break;
    }
    $("entete-vitrine").innerHTML = '<span class="vitrine__halo"></span><span class="vitrine__anneau"></span>' +
      choisis.map((p, i) => '<img class="vitrine__objet vitrine__objet--' + (i + 1) + '" src="' + echapper(p.image) + '" alt="">').join("");
  }

  function afficherRayons() {
    const compte = compterParCategorie();
    $("rayons-grille").innerHTML = categories.filter((c) => compte[c.id]).map((c, i) => {
      const images = produits.filter((p) => p.categorie === c.id && p.image).slice(0, 3);
      return '<button type="button" class="rayon" data-rayon="' + echapper(c.id) + '" style="--i:' + i + '" data-reveler>' +
        '<span class="rayon__icone" aria-hidden="true">' + echapper(c.icone || "📦") + "</span>" +
        '<span class="rayon__nom">' + echapper(c.nom) + "</span>" +
        '<span class="rayon__nb">' + compte[c.id] + " article" + (compte[c.id] > 1 ? "s" : "") + "</span>" +
        '<span class="rayon__images" aria-hidden="true">' + images.map((p) => '<img src="' + echapper(p.image) + '" alt="" loading="lazy">').join("") + "</span>" +
        '<span class="rayon__fleche" aria-hidden="true">→</span>' +
      "</button>";
    }).join("");
  }

  function afficherAffaires() {
    const liste = produits.filter((p) => economie(p) > 0 && p.disponible !== false)
      .sort((a, b) => economie(b) - economie(a)).slice(0, 10);
    const section = $("affaires");
    section.hidden = liste.length < 3;
    if (section.hidden) return;
    const devise = boutique.devise;
    const carte = (p) =>
      '<button type="button" class="affaire" data-fiche="' + echapper(p.id) + '">' +
        '<span class="affaire__badge">−' + economie(p) + " %</span>" +
        '<span class="affaire__visuel">' + visuel(p) + "</span>" +
        '<span class="affaire__nom">' + echapper(p.nom) + "</span>" +
        '<span class="affaire__prix"><s>' + formatPrix(p.prixDetail, devise) + "</s> " + formatPrix(p.prixGros, devise) + "</span>" +
        '<span class="affaire__condition">en gros, dès ' + echapper(p.qteMinGros || 1) + " " + echapper(pluriel(p.unite || "unité", p.qteMinGros || 1)) + "</span>" +
      "</button>";
    // Deux fois la même liste : le défilement boucle sans coupure.
    const piste = $("affaires-piste");
    piste.innerHTML = liste.map(carte).join("") + '<span class="defilant__copie" aria-hidden="true">' + liste.map(carte).join("") + "</span>";
    piste.style.setProperty("--duree", liste.length * 4.5 + "s");
    piste.querySelectorAll(".defilant__copie button").forEach((b) => b.setAttribute("tabindex", "-1"));
  }

  function afficherAtouts() {
    const noms = categories.map((c) => c.nom.toLowerCase());
    const liste = noms.length > 3 ? noms.slice(0, 3).join(", ") + "…" : noms.join(", ");
    const atouts = [
      ["🏷️", "Gros et détail", "Particulier ou professionnel : chaque article affiche son prix de détail et son prix de gros."],
      ["🧰", categories.length + " rayons", (liste.charAt(0).toUpperCase() + liste.slice(1)) + " Un seul fournisseur pour la maison et le chantier."],
      ["💬", "Réponse directe", "Vous discutez directement avec la boutique sur WhatsApp, sans intermédiaire."],
      ["📍", "Une vraie boutique", "Venez voir les articles sur place" + (boutique.adresse ? " : " + boutique.adresse : "") + "."],
    ];
    $("atouts").innerHTML = atouts.map(([icone, titre, texte], i) =>
      '<div class="atout" style="--i:' + i + '" data-reveler><span class="atout__icone" aria-hidden="true">' + icone + "</span>" +
      "<h3>" + echapper(titre) + "</h3><p>" + echapper(texte) + "</p></div>").join("");
  }

  function afficherApropos() {
    const texte = String(boutique.apropos || "").trim() ||
      boutique.nom + " propose " + categories.map((c) => c.nom.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " et $1") +
      (boutique.adresse ? ", à " + boutique.adresse : "") +
      ". Particuliers comme professionnels, achetez au détail ou en gros, aux prix affichés sur ce catalogue.";
    $("apropos-texte").innerHTML = texte.split(/\n+/).map((t) => '<p class="apropos__paragraphe">' + echapper(t) + "</p>").join("");

    const tel = "tel:" + String(boutique.telephone || "").replace(/\s/g, "");
    const infos = [
      boutique.adresse && ["📍", "Adresse", echapper(boutique.adresse) + '<br><a href="' + echapper(lienCarte()) + '" target="_blank" rel="noopener">Voir l\'itinéraire →</a>'],
      ["🕒", "Horaires", boutique.horaires ? echapper(boutique.horaires) : "Appelez-nous pour connaître nos horaires."],
      boutique.telephone && ["📞", "Téléphone", '<a href="' + tel + '">' + echapper(boutique.telephone) + "</a>"],
      boutique.whatsapp && ["💬", "WhatsApp", '<a href="' + echapper(lienWhatsApp("Bonjour 👋, j'ai une question.")) + '" data-wa="question" target="_blank" rel="noopener">Écrire à la boutique →</a>'],
    ].filter(Boolean);
    $("infos").innerHTML = infos.map(([i, t, v]) =>
      '<li class="info"><span class="info__icone" aria-hidden="true">' + i + '</span><div><strong>' + t + "</strong><p>" + v + "</p></div></li>").join("");
  }

  function afficherFaq() {
    const adresse = boutique.adresse ? "La boutique se trouve à " + boutique.adresse + ". " : "";
    const horaires = boutique.horaires ? "Horaires : " + boutique.horaires + ". " : "";
    const questions = [
      ["Les prix affichés sont-ils définitifs ?",
        "Ce sont les prix indicatifs du moment. Ils peuvent varier : la boutique vous communique toujours la disponibilité et le prix réel sur WhatsApp avant la vente."],
      ["Comment profiter du prix de gros ?",
        "Le prix de gros s'applique à partir de la quantité indiquée sur chaque article (par exemple « dès 50 sacs »). Dans votre commande, il est appliqué automatiquement dès que vous atteignez cette quantité."],
      ["Comment passer commande ?",
        "Ajoutez les articles à votre commande, choisissez les quantités, puis appuyez sur « Envoyer sur WhatsApp ». Le message part avec le détail et le total estimé ; la boutique vous répond pour confirmer."],
      ["Puis-je venir directement à la boutique ?",
        "Oui. " + adresse + horaires + (boutique.telephone ? "Appelez le " + boutique.telephone + " avant de passer si vous voulez être sûr qu'un article est disponible." : "")],
      ["Je ne trouve pas l'article que je cherche.",
        "Demandez-nous sur WhatsApp : la boutique vous dira si elle peut vous le proposer et à quel prix."],
    ];
    $("faq-liste").innerHTML = questions.map(([q, r], i) =>
      '<details class="question" style="--i:' + i + '" data-reveler><summary>' + echapper(q) + '<span class="question__signe" aria-hidden="true"></span></summary>' +
      '<div class="question__reponse"><p>' + echapper(r) + "</p></div></details>").join("");
  }

  function afficherPiedRayons() {
    $("pied-rayons").innerHTML = categories.map((c) =>
      '<li><button type="button" class="lien-pied" data-rayon="' + echapper(c.id) + '">' + echapper(c.icone || "") + " " + echapper(c.nom) + "</button></li>").join("");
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
    anim("puces", el.categories);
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

  function choisirRayon(id) {
    etat.categorie = id;
    etat.recherche = "";
    el.recherche.value = "";
    rafraichir();
    $("catalogue-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- Cartes produits ---------- */

  function carteProduit(p) {
    const cat = categorieParId[p.categorie] || {};
    const eco = economie(p);
    return (
      '<article class="carte' + (p.disponible === false ? " carte--rupture" : "") + '" id="' + echapper(p.id) + '">' +
        '<div class="carte__visuel" data-fiche="' + echapper(p.id) + '">' + visuel(p) +
          (p.disponible === false ? '<span class="badge badge--rupture">Rupture de stock</span>'
            : eco >= 5 ? '<span class="badge badge--economie">−' + eco + " % en gros</span>" : "") +
        "</div>" +
        '<div class="carte__corps">' +
          '<p class="carte__categorie">' + echapper(cat.nom || "") + "</p>" +
          '<h3 class="carte__nom"><a href="' + echapper(lienProduit(p)) + '" data-fiche="' + echapper(p.id) + '">' + echapper(p.nom) + "</a></h3>" +
          (p.description ? '<p class="carte__description">' + echapper(p.description) + "</p>" : "") +
          '<div class="carte__prix">' + blocPrix(p) + "</div>" +
          '<div class="carte__actions" data-actions="' + echapper(p.id) + '" data-contexte="carte">' + actionsCarte(p, "carte") + "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function afficherCatalogue() {
    const liste = produitsFiltres();
    el.resultat.textContent = liste.length
      ? liste.length + " article" + (liste.length > 1 ? "s" : "") + (etat.categorie ? " dans « " + (categorieParId[etat.categorie] || {}).nom + " »" : "")
      : "";

    if (!liste.length) {
      el.catalogue.innerHTML =
        '<div class="vide"><p>Aucun article ne correspond à votre recherche.</p>' +
        '<a class="bouton bouton--whatsapp" target="_blank" rel="noopener" data-wa="question" data-recherche="' + echapper(etat.recherche) + '" href="' +
        echapper(lienWhatsApp(messageRecherche(etat.recherche))) +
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
    anim("reveler", el.catalogue);
  }

  /* ---------- Fiche détaillée d'un article ---------- */

  let ficheOuverte = null;

  function ouvrirFiche(id) {
    const p = produitParId[id];
    if (!p) return;
    ficheOuverte = p;
    const cat = categorieParId[p.categorie] || {};
    const devise = boutique.devise;
    const eco = economie(p);

    $("fiche-visuel").innerHTML = visuel(p) + (p.disponible === false ? '<span class="badge badge--rupture">Rupture de stock</span>' : "");
    $("fiche-categorie").textContent = (cat.icone ? cat.icone + " " : "") + (cat.nom || "");
    $("fiche-nom").textContent = p.nom;
    $("fiche-description").textContent = p.description || "";
    $("fiche-description").hidden = !p.description;
    $("fiche-prix").innerHTML = blocPrix(p);
    $("fiche-economie").innerHTML = eco > 0
      ? "💡 En gros, vous économisez <strong>" + eco + " %</strong>, soit " + formatPrix(p.prixDetail - p.prixGros, devise) +
        " par " + echapper(p.unite || "unité") + (p.qteMinGros ? ", dès " + p.qteMinGros + " " + echapper(pluriel(p.unite || "unité", p.qteMinGros)) : "") + "."
      : "";
    $("fiche-economie").hidden = !eco;
    const actions = $("fiche-actions");
    actions.dataset.actions = p.id;
    actions.dataset.contexte = "fiche";
    actions.innerHTML = actionsCarte(p, "fiche");
    $("fiche-whatsapp").href = lienWhatsApp(messageDiscussion(p));

    const similaires = produits.filter((x) => x.categorie === p.categorie && x.id !== p.id).slice(0, 4);
    $("fiche-similaires").innerHTML = similaires.length
      ? "<h3>Dans le même rayon</h3><div class=\"similaires\">" + similaires.map((x) =>
          '<button type="button" class="similaire" data-fiche="' + echapper(x.id) + '">' + visuel(x) +
          "<span>" + echapper(x.nom) + "</span><strong>" + formatPrix(x.prixDetail, devise) + "</strong></button>").join("") + "</div>"
      : "";

    history.replaceState(null, "", location.pathname + location.search + "#" + encodeURIComponent(p.id));
    if (!el.fiche.open) el.fiche.showModal();
    el.fiche.querySelector(".fiche__contenu").scrollTop = 0;
    anim("ficheOuverte", el.fiche);
  }

  function fermerFiche() {
    if (el.fiche.open) el.fiche.close();
  }

  el.fiche.addEventListener("close", () => {
    ficheOuverte = null;
    history.replaceState(null, "", location.pathname + location.search);
  });
  $("fiche-fermer").addEventListener("click", fermerFiche);
  el.fiche.addEventListener("click", (e) => {
    if (e.target === el.fiche) { fermerFiche(); return; }
    if (gererQuantite(e, false)) return;
  });
  el.fiche.addEventListener("change", (e) => gererSaisie(e, false));
  $("fiche-partager").addEventListener("click", () => ficheOuverte && partager(ficheOuverte));

  /* ---------- Panier (commande groupée sur WhatsApp) ---------- */

  const CLE_PANIER = "panier-v1";
  let panier = {}; // { idArticle: quantité }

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

  function stepper(p, q) {
    return '<div class="quantite" role="group" aria-label="Quantité de ' + echapper(p.nom) + '">' +
      '<button type="button" class="quantite__btn" data-qte="-1" data-id="' + echapper(p.id) + '" aria-label="Retirer un">−</button>' +
      '<input class="quantite__valeur" type="number" min="0" step="1" inputmode="numeric" value="' + q + '" data-qte-saisie="' + echapper(p.id) + '" aria-label="Quantité">' +
      '<button type="button" class="quantite__btn" data-qte="1" data-id="' + echapper(p.id) + '" aria-label="Ajouter un">+</button>' +
    "</div>";
  }

  // contexte « carte » : avec le bouton « En savoir plus » ; contexte « fiche » : sans.
  function actionsCarte(p, contexte) {
    const plus = contexte === "carte"
      ? '<button type="button" class="bouton bouton--savoir" data-fiche="' + echapper(p.id) + '">En savoir plus</button>'
      : "";
    if (p.disponible === false) {
      return '<a class="bouton bouton--secondaire-clair bouton--plein" data-wa="rupture" data-id="' + echapper(p.id) + '" href="' +
        echapper(lienWhatsApp(messageRupture(p))) +
        '" target="_blank" rel="noopener">🔔 Me prévenir</a>' + plus;
    }
    const q = panier[p.id];
    const commander = q
      ? stepper(p, q)
      : '<button type="button" class="bouton bouton--whatsapp bouton--plein bouton--brillant" data-ajouter="' + echapper(p.id) + '">🛒 Ajouter' + (contexte === "fiche" ? " à ma commande" : "") + "</button>";
    return commander + plus;
  }

  function majCarte(id) {
    const p = produitParId[id];
    document.querySelectorAll('[data-actions="' + CSS.escape(id) + '"]').forEach((zone) => {
      zone.innerHTML = actionsCarte(p, zone.dataset.contexte);
    });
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
    const portee = depuisPanier ? el.panierLignes : el.fiche.open ? el.fiche : el.catalogue;
    const zone = portee.querySelector('[data-qte-saisie="' + CSS.escape(id) + '"]');
    anim("rebondir", zone);
    if (p && grosApplique(p, q) && !grosApplique(p, avant)) {
      anim("confettis", zone || el.barrePanier);
      toast("🎉 Prix de gros appliqué : " + formatPrix(p.prixGros, boutique.devise) + " / " + (p.unite || "unité"));
    }
  }

  function afficherBarrePanier() {
    const lignes = lignesPanier();
    const nb = lignes.length;
    el.barrePanier.hidden = !nb;
    $("menu-nb").hidden = !nb;
    $("menu-nb").textContent = nb;
    document.body.classList.toggle("avec-panier", nb > 0);
    if (!nb) return;
    if (!el.panierResume.querySelector(".panier-montant")) {
      el.panierResume.innerHTML = '🛒 <strong class="panier-nb"></strong> · <span class="panier-montant"></span>';
    }
    el.panierResume.querySelector(".panier-nb").textContent = nb + " article" + (nb > 1 ? "s" : "");
    const montant = el.panierResume.querySelector(".panier-montant");
    if (Anim.compter) Anim.compter(montant, totalPanier(), (v) => formatPrix(v, boutique.devise));
    else montant.textContent = formatPrix(totalPanier(), boutique.devise);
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
          stepper(p, q).replace('aria-label="Quantité"', 'aria-label="Quantité de ' + echapper(p.nom) + '"') +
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
    return ["Bonjour 👋, je souhaite commander :", ...lignes, "", "Total estimé : " + formatPrix(totalPanier(), devise)]
      .concat(client ? ["Client : " + client] : [])
      .concat(["", "Merci de me communiquer la disponibilité et le prix réel auquel vous pouvez me faire cette commande."])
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
      const conteneur = ajouter.closest(".carte, .fiche__contenu");
      const depart = conteneur && (conteneur.querySelector(".carte__visuel img, .fiche__visuel img, .carte__icone") || conteneur);
      const contenu = p.image || (categorieParId[p.categorie] || {}).icone || "📦";
      definirQuantite(id, 1, depuisPanier);
      anim("voler", depart, contenu, el.panierResume);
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

  $("btn-voir-panier").addEventListener("click", () => {
    fermerFiche();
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

  $("btn-vider-panier").addEventListener("click", () => {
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
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (ficheOuverte ? "#" + encodeURIComponent(ficheOuverte.id) : ""));
  }

  function rafraichir() {
    afficherFiltres();
    afficherCatalogue();
    majUrl();
  }

  /* ---------- Notifications et partage ---------- */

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

  /* ---------- Menu ---------- */

  const nav = $("navigation"), burger = $("btn-menu"), menu = $("menu");
  function basculerMenu(ouvrir) {
    nav.classList.toggle("navigation--ouverte", ouvrir);
    burger.setAttribute("aria-expanded", ouvrir);
    burger.setAttribute("aria-label", ouvrir ? "Fermer le menu" : "Ouvrir le menu");
  }
  burger.addEventListener("click", () => basculerMenu(!nav.classList.contains("navigation--ouverte")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) basculerMenu(false); });
  addEventListener("scroll", () => nav.classList.toggle("navigation--defilee", scrollY > 10), { passive: true });

  // Lien du menu actif selon la section affichée.
  if ("IntersectionObserver" in window) {
    const liens = Object.fromEntries([...menu.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
    const espion = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting || !liens[e.target.id]) continue;
        Object.values(liens).forEach((a) => a.classList.toggle("actif", a === liens[e.target.id]));
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(liens).forEach((id) => $(id) && espion.observe($(id)));
  }

  /* ---------- Événements ---------- */

  // Ouverture d'une fiche, depuis n'importe où dans la page.
  document.addEventListener("click", (e) => {
    const lien = e.target.closest("[data-fiche]");
    if (lien) { e.preventDefault(); ouvrirFiche(lien.dataset.fiche); return; }
    const rayon = e.target.closest("[data-rayon]");
    if (rayon) choisirRayon(rayon.dataset.rayon);
  });

  el.categories.addEventListener("click", (e) => {
    const bouton = e.target.closest("[data-cat]");
    if (!bouton) return;
    etat.categorie = bouton.dataset.cat;
    rafraichir();
    $("catalogue-section").scrollIntoView({ behavior: "smooth", block: "start" });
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
  el.catalogue.addEventListener("click", (e) => gererQuantite(e, false));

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
    afficherAccueil();
    afficherRayons();
    afficherAffaires();
    afficherAtouts();
    afficherApropos();
    afficherFaq();
    afficherPiedRayons();
    el.recherche.value = etat.recherche;
    rafraichir();
    afficherBarrePanier();
    anim("revelerBlocs", document);

    // Lien direct vers un article (#id) : ouvrir sa fiche.
    if (produitParId[ancreInitiale]) {
      const cible = document.getElementById(ancreInitiale);
      if (cible) {
        cible.classList.add("carte--cible");
        cible.scrollIntoView({ block: "center" });
      }
      setTimeout(() => ouvrirFiche(ancreInitiale), 400);
    }
  }

  demarrer();
})();
