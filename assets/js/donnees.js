/*
 * Accès aux données du catalogue.
 * - Mode « fichier » (config.js vide) : lit window.CATALOGUE (data/catalogue.js).
 * - Mode « base de données » (config.js rempli) : lit et écrit dans Supabase.
 * La vitrine et le tableau de bord ne manipulent que le format « catalogue » (camelCase).
 */
(function () {
  "use strict";

  const CDN_SUPABASE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
  const BUCKET_PHOTOS = "produits";
  const cfg = window.CONFIG || {};
  const enLigne = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

  let promesseClient = null;

  function chargerScript(src) {
    return new Promise((resoudre, rejeter) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resoudre;
      s.onerror = () => rejeter(new Error("Impossible de charger " + src));
      document.head.appendChild(s);
    });
  }

  function client() {
    if (!enLigne) return Promise.reject(new Error("Base de données non configurée (assets/js/config.js)."));
    promesseClient ??= chargerScript(CDN_SUPABASE).then(() =>
      window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
    );
    return promesseClient;
  }

  // Les erreurs Supabase sont renvoyées dans { error } : on les transforme en exceptions.
  function verifier({ data, error }) {
    if (error) throw new Error(error.message || "Erreur de la base de données");
    return data;
  }

  /* ---------- Conversions base ⇄ catalogue ---------- */

  const versBoutique = (b) => ({
    nom: b.nom, slogan: b.slogan, whatsapp: b.whatsapp, telephone: b.telephone,
    adresse: b.adresse, devise: b.devise, horaires: b.horaires || "", apropos: b.apropos || "",
  });

  const versCategorie = (c) => ({ id: c.id, nom: c.nom, icone: c.icone });

  const versProduit = (p) => ({
    id: p.id, categorie: p.categorie_id, nom: p.nom, description: p.description, unite: p.unite,
    prixDetail: p.prix_detail, prixGros: p.prix_gros, qteMinGros: p.qte_min_gros,
    image: p.image, disponible: p.disponible,
  });

  // Ne convertit que les champs présents : permet les mises à jour partielles.
  const CHAMPS_PRODUIT = {
    id: "id", categorie: "categorie_id", nom: "nom", description: "description", unite: "unite",
    prixDetail: "prix_detail", prixGros: "prix_gros", qteMinGros: "qte_min_gros",
    image: "image", disponible: "disponible", ordre: "ordre",
  };
  function depuisProduit(p) {
    const ligne = {};
    for (const [cle, colonne] of Object.entries(CHAMPS_PRODUIT)) if (cle in p) ligne[colonne] = p[cle];
    return ligne;
  }

  /* ---------- Lecture ---------- */

  // Lecture publique par l'API REST, sans la bibliothèque Supabase : la vitrine reste légère
  // sur mobile, et un délai maximal évite d'attendre longtemps si la base ne répond pas.
  const DELAI_LECTURE = 8000;
  async function lireTable(table, requete) {
    const controle = new AbortController();
    const minuterie = setTimeout(() => controle.abort(), DELAI_LECTURE);
    try {
      const reponse = await fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/" + table + "?" + requete, {
        headers: { apikey: cfg.supabaseAnonKey, Accept: "application/json" },
        cache: "no-store",
        signal: controle.signal,
      });
      if (!reponse.ok) throw new Error("Base de données : erreur " + reponse.status);
      return await reponse.json();
    } catch (err) {
      throw err.name === "AbortError" ? new Error("La base de données ne répond pas") : err;
    } finally {
      clearTimeout(minuterie);
    }
  }

  async function charger() {
    if (!enLigne) return structuredClone(window.CATALOGUE);

    const [[boutique], categories, produits] = await Promise.all([
      lireTable("boutique", "select=*&id=eq.1"),
      lireTable("categories", "select=*&order=ordre.asc,nom.asc"),
      lireTable("produits", "select=*&order=ordre.asc,nom.asc"),
    ]);
    if (!boutique) throw new Error("Base de données incomplète (table boutique vide)");

    const dates = [boutique, ...categories, ...produits].map((x) => x.updated_at).filter(Boolean).sort();
    return {
      boutique: { ...versBoutique(boutique), miseAJour: (dates.at(-1) || "").slice(0, 10) },
      categories: categories.map(versCategorie),
      produits: produits.map(versProduit),
    };
  }

  /* ---------- Demandes envoyées par WhatsApp ---------- */

  // Référence courte reprise dans le message WhatsApp, ex. « C-7KP3Q2 » (C = commande).
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I, pour éviter les confusions
  const PREFIXES = { prix: "P", commande: "C", rupture: "R", question: "Q" };
  function nouveauCode(type) {
    const octets = crypto.getRandomValues(new Uint8Array(6));
    return (PREFIXES[type] || "Q") + "-" + [...octets].map((o) => ALPHABET[o % ALPHABET.length]).join("");
  }

  // Envoi « au fil de l'eau » : la page peut ouvrir WhatsApp sans attendre la réponse.
  function enregistrerDemande(demande) {
    if (!enLigne) return;
    try {
      fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/demandes", {
        method: "POST",
        keepalive: true,
        headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(demande),
      }).catch((err) => console.warn("Demande non enregistrée :", err));
    } catch (err) {
      console.warn("Demande non enregistrée :", err);
    }
  }

  /* ---------- Authentification ---------- */

  const auth = {
    async session() {
      const sb = await client();
      return verifier(await sb.auth.getSession()).session;
    },
    async connexion(email, motDePasse) {
      const sb = await client();
      const { error } = await sb.auth.signInWithPassword({ email, password: motDePasse });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou mot de passe incorrect." : error.message);
    },
    async deconnexion() {
      const sb = await client();
      await sb.auth.signOut();
    },
    async changerMotDePasse(nouveau) {
      const sb = await client();
      const { error } = await sb.auth.updateUser({ password: nouveau });
      if (error) throw new Error(error.message);
    },
    async estAdmin() {
      const sb = await client();
      return verifier(await sb.rpc("est_admin")) === true;
    },
  };

  /* ---------- Écriture (réservée aux admins, contrôlée par RLS) ---------- */

  const ecriture = {
    async boutique(champs) {
      const sb = await client();
      const { miseAJour, ...reste } = champs;
      verifier(await sb.from("boutique").update(reste).eq("id", 1));
    },
    async ajouterCategorie(c, ordre) {
      const sb = await client();
      verifier(await sb.from("categories").insert({ id: c.id, nom: c.nom, icone: c.icone, ordre }));
    },
    async modifierCategorie(id, champs) {
      const sb = await client();
      verifier(await sb.from("categories").update(champs).eq("id", id));
    },
    async supprimerCategorie(id) {
      const sb = await client();
      verifier(await sb.from("categories").delete().eq("id", id));
    },
    async ordreCategories(ids) {
      const sb = await client();
      await Promise.all(ids.map((id, ordre) => sb.from("categories").update({ ordre }).eq("id", id).then(verifier)));
    },
    async ajouterProduit(p, ordre) {
      const sb = await client();
      verifier(await sb.from("produits").insert(depuisProduit({ ...p, ordre })));
    },
    async modifierProduit(id, champs) {
      const sb = await client();
      verifier(await sb.from("produits").update(depuisProduit(champs)).eq("id", id));
    },
    async demandes() {
      const sb = await client();
      return verifier(await sb.from("demandes").select("*").order("created_at", { ascending: false }).limit(500));
    },
    async modifierDemande(id, champs) {
      const sb = await client();
      verifier(await sb.from("demandes").update(champs).eq("id", id));
    },
    async supprimerDemande(id) {
      const sb = await client();
      verifier(await sb.from("demandes").delete().eq("id", id));
    },
    async supprimerProduit(id) {
      const sb = await client();
      verifier(await sb.from("produits").delete().eq("id", id));
    },
    // Envoie une photo et renvoie son adresse publique.
    async photo(fichier, nomBase) {
      const sb = await client();
      const ext = (fichier.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const chemin = nomBase + "-" + Date.now() + "." + ext;
      verifier(await sb.storage.from(BUCKET_PHOTOS).upload(chemin, fichier, { cacheControl: "31536000", contentType: fichier.type }));
      return sb.storage.from(BUCKET_PHOTOS).getPublicUrl(chemin).data.publicUrl;
    },
  };

  window.Donnees = { enLigne, charger, auth, ecriture, nouveauCode, enregistrerDemande };
})();
