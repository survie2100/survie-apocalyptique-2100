function getItem(tableau, index) {
    let resultat = null;
    tableau.forEach(function(val, i) { if (i === index) resultat = val; });
    return resultat;
}

const emplacementsCamp = {
    panneaux_solaires: { top: 24, left: 38, width: 7 },
    tour_observation: { top: 22, left: 50, width: 6.5 },
    mine_condamnee: { top: 24, left: 62, width: 8 },
    grue: { top: 32, left: 29, width: 8 },
    caserne: { top: 32, left: 41, width: 8 },
    centrale_nucleaire: { top: 32, left: 59, width: 8.5 },
    hotel_barricade: { top: 32, left: 71, width: 8.5 },
    cabane_gamin: { top: 43, left: 24, width: 7 },
    puits: { top: 43, left: 36, width: 6.5 },
    qg: { top: 43, left: 50, width: 13 },
    centre_tri: { top: 43, left: 64, width: 8.5 },
    pompe_essence: { top: 43, left: 76, width: 8 },
    champ_tomate: { top: 53, left: 29, width: 8.5 },
    centre_entrainement: { top: 53, left: 41, width: 8 },
    hangars: { top: 53, left: 59, width: 8.5 },
    station_epuration: { top: 53, left: 71, width: 8.5 },
    abattoir: { top: 61, left: 36, width: 8.5 },
    marche: { top: 61, left: 46, width: 8.5 },
    bibliotheque: { top: 61, left: 55, width: 7.5 },
    bunker: { top: 61, left: 64, width: 8 },
    stockage_vivres: { top: 49, left: 21, width: 6.5 },
    stockage_metaux: { top: 48, left: 79, width: 7 },
    stockage_carburant: { top: 57, left: 78, width: 6.5 },
    garnison_alliee: { top: 36, left: 48, width: 8 },
    accueil_ami: { top: 37, left: 66, width: 7.5 }
};

const pointsCombatUnites = {
    fous: 1,
    combattant: 2,
    soldat: 3,
    artilleur: 5,
    espion: 2,
    convoi_exceptionnel: 1,
    buggy: 6,
    camion: 8,
    tank: 30,
    helicoptere: 40,
    zeppelin: 150,
    tour_garde: 2,
    bunker_sol: 5,
    mitrailleuse_toit: 6,
    canon_aa: 12,
    missile: 15,
    radar: 25
};

const catalogueBatimentsBande = [
    {
        id: "bande_centre_recherche",
        nom: "Centre de Recherche Collectif",
        image: "assets/images/bande_centre_recherche.png",
        blague: "Des savants en blouse trouée qui relient trois cafetières et un oscilloscope pour enchaîner les découvertes.",
        effetTexte: "+1 emplacement en file d'attente de recherches / niv (Niv. 20 max)",
        typeEffet: "file_recherche_bande",
        valeurEffet: 1,
        niveauMax: 20,
        multCout: 2.5,
        coutNourriture: 10000,
        coutEau: 10000,
        coutMetaux: 25000,
        coutMetauxRares: 8000,
        coutCarburant: 5000
    },
    {
        id: "bande_chantier_logistique",
        nom: "Chantier Logistique de Bande",
        image: "assets/images/bande_chantier_logistique.png",
        blague: "Deux fois plus de grues, trois fois plus de jurons, mais les murs montent en même temps.",
        effetTexte: "+1 construction simultanée réalisable en parallèle / niv (Niv. 20 max)",
        typeEffet: "file_construction_bande",
        valeurEffet: 1,
        niveauMax: 20,
        multCout: 2.5,
        coutNourriture: 12000,
        coutEau: 12000,
        coutMetaux: 30000,
        coutMetauxRares: 9000,
        coutCarburant: 6000
    },
    {
        id: "bande_hangar_dirigeable",
        nom: "Hangar à Dirigeables",
        image: "assets/images/bande_hangar_dirigeable.png",
        blague: "Un hangar si haut que les pigeons y font escale avant de traverser la Manche.",
        effetTexte: "Débloque le Zeppelin (Niv. 1) & -2% temps de fabrication Zeppelin / niv (Niv. 20 max)",
        typeEffet: "debloque_zeppelin",
        valeurEffet: 2,
        niveauMax: 20,
        multCout: 2.5,
        coutNourriture: 15000,
        coutEau: 15000,
        coutMetaux: 35000,
        coutMetauxRares: 12000,
        coutCarburant: 10000
    },
    {
        id: "bande_cachette_souterraine",
        nom: "Cachette Souterraine",
        image: "assets/images/bande_cachette_souterraine.png",
        blague: "Un double-fond sous le double-fond : même les espionnes y perdent leur boussole.",
        effetTexte: "Cache & protège 6 % des ressources au Niv. 1 (+1 % / niv jusqu'à 25 % au Niv. 20, par quartier)",
        typeEffet: "cachette_ressources",
        valeurEffet: 1,
        niveauMax: 20,
        multCout: 2.5,
        coutNourriture: 10000,
        coutEau: 10000,
        coutMetaux: 20000,
        coutMetauxRares: 7500,
        coutCarburant: 4000
    }
];

function createDefaultGameState() {
    return {
        joueur: { pseudo: "Survivant_01", sexe: "H", avatarVariant: 1, pays: "Belgique", ville: "Bruxelles", quartier: 7, nomCamp: "" },
        bande: null,
        batimentsBandePerso: {
            bande_centre_recherche: 0,
            bande_chantier_logistique: 0,
            bande_hangar_dirigeable: 0,
            cachettesParZone: { main: 0 },
            dernierUpgradeBandeTimestamp: 0
        },
        bossBandeParticipation: {
            semaineCle: "",
            aParticipe: false
        },
        statsCombat: { attaque: 0, defence: 0 },
        amis: [],
        demandesAmisEnvoyees: [],
        lastTickTimestamp: Date.now(),
        protectionFinTimestamp: Date.now() + (3 * 24 * 3600 * 1000),
        colonies: [],
        garnisonAlliee: [],
        accueilAmi: null,
        renfortsEnvoyes: [],
        deplacementsEnCours: [],
        filesProduction: {
            batiments: [],
            recherche: null,
            fileRecherches: [],
            armee: null,
            defense: null
        },
        courrier: [
            {
                id: "welcome_msg",
                categorie: "joueur",
                expediteur: "Commandement Europe 2100",
                sujet: "Bienvenue dans les Terres Désolées !",
                contenu: "Chef, votre quartier est prêt. Construisez votre Quartier Général, développez vos ressources et surveillez vos chantiers et déplacements depuis la Vue d'ensemble.",
                date: new Date().toLocaleString("fr-FR"),
                lu: false
            }
        ],
        demenagement: { dernierDemenagementTimestamp: 0, finPenaliteTimestamp: 0 },
        ressources: { nourriture: 100, eau: 100, metaux: 1200, metauxRares: 500, carburant: 0, terrainBase: 100, energieBase: 50, capCivileBase: 20, capMilitaireBase: 30 },
        productionBaseHoraire: { nourriture: 15, eau: 15, metaux: 30, metauxRares: 5, carburant: 0 },
        batimentsCivils: [
            { id: "qg", nom: "Quartier général", image: "assets/images/bat_qg.png", niveau: 0, blague: "Maison 4 façades rafistolée avec un fier drapeau sur le toit.", effetTexte: "Débloque le Niv. max, +15 terrains/niv", typeEffet: "qg", valeurEffet: 15, multCout: 1.75, coutMetaux: 150, coutMetauxRares: 20, coutTerrain: 2, coutEnergie: 0, coutCivils: 2 },
            { id: "grue", nom: "La grue", image: "assets/images/bat_grue.png", niveau: 0, blague: "Une vieille grue abandonnée dans une casse de voitures.", effetTexte: "-25% temps de construction des bâtiments civils / niv", typeEffet: "vitesseCivil", valeurEffet: 25, multCout: 1.8, coutMetaux: 350, coutMetauxRares: 50, coutTerrain: 2, coutEnergie: 10, coutCivils: 4 },
            { id: "cabane_gamin", nom: "Cabane de gamin", image: "assets/images/bat_cabane.png", niveau: 0, blague: "Vieille cabane perchée bricolée par des gosses.", effetTexte: "+10 Capacité civile / niv", typeEffet: "capCivile", valeurEffet: 10, multCout: 1.5, coutMetaux: 70, coutMetauxRares: 0, coutTerrain: 1, coutEnergie: 0, coutCivils: 0 },
            { id: "hotel_barricade", nom: "Hôtel barricadé", image: "assets/images/bat_hotel.png", niveau: 0, blague: "Grand hôtel barricadé de planches et de tôle rouillée.", effetTexte: "+60 Capacité civile / niv", typeEffet: "capCivile", valeurEffet: 60, multCout: 1.6, coutMetaux: 550, coutMetauxRares: 70, coutTerrain: 4, coutEnergie: 18, coutCivils: 0 },
            { id: "champ_tomate", nom: "Champ de tomates", image: "assets/images/bat_tomates.png", niveau: 0, blague: "Tomates radioactives labourées par des vers à deux têtes.", effetTexte: "Production progressive de Nourriture (base 15/h × 1,1^Niv)", typeEffet: "prod_nourriture", valeurEffet: 15, multCout: 1.55, coutMetaux: 80, coutMetauxRares: 10, coutTerrain: 2, coutEnergie: 2, coutCivils: 2 },
            { id: "abattoir", nom: "Abattoir du boucher", image: "assets/images/bat_abattoir.png", niveau: 0, blague: "Abattoir douteux avec des poules entassées.", effetTexte: "Production progressive de Nourriture (base 65/h × 1,1^Niv)", typeEffet: "prod_nourriture", valeurEffet: 65, multCout: 1.6, coutMetaux: 500, coutMetauxRares: 55, coutTerrain: 4, coutEnergie: 16, coutCivils: 6 },
            { id: "puits", nom: "Puits rafistolé", image: "assets/images/bat_puits.png", niveau: 0, blague: "Vieux puits en plein désert avec un seau troué.", effetTexte: "Production progressive d'Eau (base 15/h × 1,1^Niv)", typeEffet: "prod_eau", valeurEffet: 15, multCout: 1.55, coutMetaux: 80, coutMetauxRares: 10, coutTerrain: 1, coutEnergie: 2, coutCivils: 2 },
            { id: "station_epuration", nom: "Station d'épuration", image: "assets/images/bat_epuration.png", niveau: 0, blague: "Eau verte fluo avec des poissons à trois yeux.", effetTexte: "Production progressive d'Eau (base 65/h × 1,1^Niv)", typeEffet: "prod_eau", valeurEffet: 65, multCout: 1.6, coutMetaux: 500, coutMetauxRares: 55, coutTerrain: 4, coutEnergie: 16, coutCivils: 6 },
            { id: "centre_tri", nom: "Centre de tri", image: "assets/images/bat_tri.png", niveau: 0, blague: "Décharge géante remplie de frigos rouillés.", effetTexte: "Production progressive de Métaux (base 35/h × 1,1^Niv)", typeEffet: "prod_metaux", valeurEffet: 35, multCout: 1.55, coutMetaux: 110, coutMetauxRares: 15, coutTerrain: 3, coutEnergie: 6, coutCivils: 3 },
            { id: "mine_condamnee", nom: "Mine condamnée", image: "assets/images/bat_mine.png", niveau: 0, blague: "Panneaux danger, dynamite et squelette militaire.", effetTexte: "Production progressive de Métaux rares (base 15/h × 1,1^Niv)", typeEffet: "prod_metauxRares", valeurEffet: 15, multCout: 1.6, coutMetaux: 240, coutMetauxRares: 30, coutTerrain: 3, coutEnergie: 14, coutCivils: 5 },
{ id: "pompe_essence", nom: "Pompe à essence", image: "assets/images/bat_pompe.png", niveau: 0, blague: "Vieille station-service envahie par les ronces.", effetTexte: "Production progressive de Carburant (base 20/h × 1,1^Niv)", typeEffet: "prod_carburant", valeurEffet: 20, multCout: 1.6, coutMetaux: 320, coutMetauxRares: 45, coutTerrain: 2, coutEnergie: 14, coutCivils: 4 },
{ id: "stockage_vivres", nom: "Garde-manger & Citernes", image: "assets/images/bat_stock_vivres.png", niveau: 0, blague: "Conserves cabossées et citernes rouillées cadenassées contre les gourmands.", effetTexte: "Plafond Nourriture & Eau : 1 000 de base (+60 % / niv)", typeEffet: "stock_vivres", valeurEffet: 1000, multCout: 1.65, coutMetaux: 120, coutMetauxRares: 15, coutTerrain: 2, coutEnergie: 2, coutCivils: 1 },
{ id: "stockage_metaux", nom: "Entrepôt de ferraille & Coffres", image: "assets/images/bat_stock_metaux.png", niveau: 0, blague: "Conteneurs blindés et coffre-fort de banque récupéré dans les ruines.", effetTexte: "Plafond Métaux & Métaux rares : 2 500 de base (+60 % / niv)", typeEffet: "stock_metaux", valeurEffet: 2500, multCout: 1.65, coutMetaux: 180, coutMetauxRares: 20, coutTerrain: 3, coutEnergie: 4, coutCivils: 2 },
{ id: "stockage_carburant", nom: "Réservoirs blindés", image: "assets/images/bat_stock_carburant.png", niveau: 0, blague: "Cuves d'essence soudées avec panneau « Défense absolue de fumer ».", effetTexte: "Plafond Carburant : 500 de base (+60 % / niv)", typeEffet: "stock_carburant", valeurEffet: 500, multCout: 1.65, coutMetaux: 260, coutMetauxRares: 35, coutTerrain: 2, coutEnergie: 6, coutCivils: 2 },
{ id: "panneaux_solaires", nom: "Panneaux solaires", image: "assets/images/bat_solaire.png", niveau: 0, blague: "Panneau gadget assemblé comme un Lego.", effetTexte: "+30 Énergie fixe par niv", typeEffet: "energieProd", valeurEffet: 30, multCout: 1.5, coutMetaux: 90, coutMetauxRares: 10, coutTerrain: 1, coutEnergie: 0, coutCivils: 1 },
{ id: "centrale_nucleaire", nom: "Centrale nucléaire", image: "assets/images/bat_nucleaire.png", niveau: 0, blague: "Centrale à l'abandon prête à exploser.", effetTexte: "+250 Énergie fixe par niv", typeEffet: "energieProd", valeurEffet: 250, multCout: 1.75, coutMetaux: 1400, coutMetauxRares: 220, coutTerrain: 6, coutEnergie: 0, coutCivils: 15 },
{ id: "bibliotheque", nom: "Bibliothèque municipale", image: "assets/images/bat_biblio.png", niveau: 0, blague: "Vieux fou barbu tendant un livre vers le ciel.", effetTexte: "Active le réseau de recherches (Niv. 1 min) & -10% temps / niv", typeEffet: "recherche", valeurEffet: 10, multCout: 1.75, coutMetaux: 280, coutMetauxRares: 50, coutTerrain: 3, coutEnergie: 10, coutCivils: 4 },
{ id: "marche", nom: "Le marché", image: "assets/images/bat_marche.png", niveau: 0, blague: "Souk poussiéreux façon Mad Max où tout se troque.", effetTexte: "Commerce & -0,2% taxe / niv (base 10%)", typeEffet: "commerce", valeurEffet: 0.2, multCout: 1.65, coutMetaux: 450, coutMetauxRares: 80, coutTerrain: 3, coutEnergie: 10, coutCivils: 5 }
],
batimentsMilitaires: [
{ id: "caserne", nom: "Caserne", image: "assets/images/bat_caserne.png", niveau: 0, blague: "Caserne militaire vétuste avec des lits superposés rouillés.", effetTexte: "+30 Capacité militaire par niveau", typeEffet: "capMilitaire", valeurEffet: 30, multCout: 1.65, coutMetaux: 240, coutMetauxRares: 25, coutTerrain: 3, coutEnergie: 8, coutCivils: 3 },
{ id: "hangars", nom: "Hangars", image: "assets/images/bat_hangars.png", niveau: 0, blague: "Hangar de véhicules de guerre à la Mad Max.", effetTexte: "Débloque véhicules & -10% temps fabrication / niv", typeEffet: "vitesseVehicule", valeurEffet: 10, multCout: 1.75, coutMetaux: 550, coutMetauxRares: 90, coutTerrain: 4, coutEnergie: 16, coutCivils: 5 },
{ id: "tour_observation", nom: "Tour d'observation", image: "assets/images/bat_tour_obs.png", niveau: 0, blague: "Une vieille tour en haut d'une église en ruine.", effetTexte: "+10% réussite espionnage, +20% résistance, +1 espionnage simultané tous les 2 niv", typeEffet: "espionnage", valeurEffet: 10, multCout: 1.7, coutMetaux: 320, coutMetauxRares: 50, coutTerrain: 2, coutEnergie: 8, coutCivils: 2 },
{ id: "centre_entrainement", nom: "Centre d'entraînement", image: "assets/images/bat_entrainement.png", niveau: 0, blague: "Combat en cage boueux sous les cris des survivants.", effetTexte: "-10% temps de construction des unités terrestres / niv", typeEffet: "vitesseInfanterie", valeurEffet: 10, multCout: 1.7, coutMetaux: 380, coutMetauxRares: 45, coutTerrain: 3, coutEnergie: 10, coutCivils: 4 },
{ id: "muraille", nom: "Muraille", image: "assets/images/bat_muraille.png", niveau: 0, blague: "Muraille faite de carcasses de voitures empilées et de barbelés.", effetTexte: "Débloque muraille du camp & +20% défense totale / niv", typeEffet: "bonusDefCamp", valeurEffet: 20, multCout: 1.75, coutMetaux: 650, coutMetauxRares: 75, coutTerrain: 4, coutEnergie: 8, coutCivils: 4 },
{ id: "bunker", nom: "Bunker", image: "assets/images/bat_bunker.png", niveau: 0, blague: "Un vieux bunker en béton rempli de mousse.", effetTexte: "Débloque l'onglet Défenses & -10% temps défenses / niv", typeEffet: "vitesseDefense", valeurEffet: 10, multCout: 1.75, coutMetaux: 750, coutMetauxRares: 110, coutTerrain: 3, coutEnergie: 14, coutCivils: 4 },
{ id: "garnison_alliee", nom: "Garnison de Coalition", image: "assets/images/bat_garnison_alliee.png", niveau: 0, blague: "Dortoirs et parking blindé où les potes de la Bande garent leurs chars (et vident votre frigo).", effetTexte: "Renforts de Bande (multi-membres) : 50 places au Niv. 1 (+20 % / niv)", typeEffet: "garnisonAlliee", valeurEffet: 50, multCout: 1.75, coutMetaux: 600, coutMetauxRares: 80, coutTerrain: 4, coutEnergie: 12, coutCivils: 4 },
{ id: "accueil_ami", nom: "Camp d'Accueil d'Ami", image: "assets/images/bat_accueil_ami.png", niveau: 0, blague: "Baraquement VIP pour 1 ami hors-bande : il amène ses flingues, mais il boit 25 % d'eau en plus !", effetTexte: "Renforts de 1 Ami (hors Bande) : 25 places au Niv. 1 (+20 % / niv, entretien +25 %)", typeEffet: "accueilAmi", valeurEffet: 25, multCout: 1.75, coutMetaux: 500, coutMetauxRares: 65, coutTerrain: 3, coutEnergie: 10, coutCivils: 3 }
],
recherches: [
{ id: "rech_planification", nom: "Planification de chantier", image: "assets/images/rech_planification.png", niveau: 0, effetTexte: "+1 file de construction de bâtiments tous les niveaux pairs", typeEffet: "file_construction", valeur: 1, coutMetaux: 300, coutMetauxRares: 40 },
{ id: "rech_vivres", nom: "Production de vivres", image: "assets/images/rech_vivres.png", niveau: 0, effetTexte: "+10% production de Nourriture / niv", typeEffet: "bonus_nourriture", valeur: 10, coutMetaux: 180, coutMetauxRares: 20 },
{ id: "rech_eau", nom: "Production d'eau potable", image: "assets/images/rech_eau.png", niveau: 0, effetTexte: "+10% production d'Eau / niv", typeEffet: "bonus_eau", valeur: 10, coutMetaux: 180, coutMetauxRares: 20 },
{ id: "rech_courant", nom: "Au courant", image: "assets/images/rech_courant.png", niveau: 0, effetTexte: "+10% production d'Énergie / niv", typeEffet: "bonus_energie", valeur: 10, coutMetaux: 240, coutMetauxRares: 30 },
{ id: "rech_fonderie", nom: "Fonderie", image: "assets/images/rech_fonderie.png", niveau: 0, effetTexte: "+10% production de Métaux / niv", typeEffet: "bonus_metaux", valeur: 10, coutMetaux: 220, coutMetauxRares: 25 },
{ id: "rech_detecteur", nom: "Détecteur de métaux", image: "assets/images/rech_detecteur.png", niveau: 0, effetTexte: "+10% production de Métaux rares / niv", typeEffet: "bonus_metauxRares", valeur: 10, coutMetaux: 350, coutMetauxRares: 45 },
{ id: "rech_petrole", nom: "Pompe à pétrole", image: "assets/images/rech_petrole.png", niveau: 0, effetTexte: "+10% production de Carburant / niv", typeEffet: "bonus_carburant", valeur: 10, coutMetaux: 300, coutMetauxRares: 35 },
{ id: "rech_baliser", nom: "Baliser", image: "assets/images/rech_baliser.png", niveau: 0, effetTexte: "+20% capacité de Terrain / niv", typeEffet: "bonus_terrain", valeur: 20, coutMetaux: 280, coutMetauxRares: 30 },
{ id: "rech_imprimerie", nom: "Imprimerie", image: "assets/images/rech_imprimerie.png", niveau: 0, effetTexte: "-10% coût des recherches / niv", typeEffet: "reduc_recherche", valeur: 10, coutMetaux: 350, coutMetauxRares: 40 },
{ id: "rech_logistique", nom: "Optimisation logistique", image: "assets/images/rech_logistique.png", niveau: 0, effetTexte: "-10% coût des bâtiments de stockage / niv", typeEffet: "reduc_stockage", valeur: 10, coutMetaux: 320, coutMetauxRares: 40 },
{ id: "rech_intendance_alliee", nom: "Intendance de Coalition", image: "assets/images/rech_intendance_alliee.png", niveau: 0, effetTexte: "-10% consommation Eau & Carburant des troupes en renfort (Bande & Ami) / niv", typeEffet: "reduc_entretien_allie", valeur: 10, coutMetaux: 400, coutMetauxRares: 50 },
{ id: "rech_diplomatie_armee", nom: "Accords de Garnison Privée", image: "assets/images/rech_diplomatie_armee.png", niveau: 0, effetTexte: "+20% capacité d'accueil du Camp d'Accueil d'Ami / niv", typeEffet: "cap_accueil_ami", valeur: 20, coutMetaux: 360, coutMetauxRares: 45 },
{ id: "rech_colonisation", nom: "Souveraineté Territoriale", image: "assets/images/rech_colonisation.png", niveau: 0, blague: "Planter un drapeau sur un tas de gravats et convaincre les voisins que c'est chez vous.", effetTexte: "+1 colonie supplémentaire autorisée / niv (base : 2 colonies max)", typeEffet: "max_colonies", valeur: 1, coutMetaux: 6000, coutMetauxRares: 1500 },
{ id: "rech_chaine", nom: "Qualité chaîne de production", image: "assets/images/rech_chaine.png", niveau: 0, effetTexte: "-10% coût unités terrestres et véhicules / niv", typeEffet: "reduc_armee", valeur: 10, coutMetaux: 480, coutMetauxRares: 60 },
{ id: "rech_engage", nom: "On s'engage !", image: "assets/images/rech_engage.png", niveau: 0, effetTexte: "-10% temps fabrication unités terrestres / niv", typeEffet: "temps_infanterie", valeur: 20, coutMetaux: 240, coutMetauxRares: 25 },
{ id: "rech_travail", nom: "Travail pour tous", image: "assets/images/rech_travail.png", niveau: 0, effetTexte: "-10% temps fabrication véhicules / niv", typeEffet: "temps_vehicule", valeur: 10, coutMetaux: 320, coutMetauxRares: 35 },
{ id: "rech_muscu", nom: "Salle de musculation", image: "assets/images/rech_muscu.png", niveau: 0, effetTexte: "+10% défense unités terrestres / niv", typeEffet: "def_infanterie", valeur: 10, coutMetaux: 260, coutMetauxRares: 25 },
{ id: "rech_tir", nom: "Club de tir", image: "assets/images/rech_tir.png", niveau: 0, effetTexte: "+10% dégâts unités terrestres / niv", typeEffet: "atk_infanterie", valeur: 10, coutMetaux: 260, coutMetauxRares: 25 },
{ id: "rech_athletisme", nom: "Terrain athlétisme", image: "assets/images/rech_athletisme.png", niveau: 0, effetTexte: "+20% vitesse unités terrestres / niv", typeEffet: "vit_infanterie", valeur: 20, coutMetaux: 240, coutMetauxRares: 20 },
{ id: "rech_blindage", nom: "Blindage", image: "assets/images/rech_blindage.png", niveau: 0, effetTexte: "+10% défense véhicules / niv", typeEffet: "def_vehicule", valeur: 10, coutMetaux: 420, coutMetauxRares: 50 },
{ id: "rech_munitions", nom: "Amélioration des munitions", image: "assets/images/rech_munitions.png", niveau: 0, effetTexte: "+10% dégâts véhicules / niv", typeEffet: "atk_vehicule", valeur: 10, coutMetaux: 420, coutMetauxRares: 50 },
{ id: "rech_salle_mun", nom: "Salle de munitions", image: "assets/images/rech_salle_mun.png", niveau: 0, effetTexte: "+20% vitesse véhicules / niv", typeEffet: "vit_vehicule", valeur: 20, coutMetaux: 380, coutMetauxRares: 40 },
{ id: "rech_cap_civile", nom: "Urbanisme & Logement", image: "assets/images/rech_urbanisme.png", niveau: 0, blague: "Empiler des lits superposés jusqu'au plafond avec une échelle en fer à béton.", effetTexte: "+15% Capacité civile / niv", typeEffet: "bonus_cap_civile", valeur: 15, coutMetaux: 280, coutMetauxRares: 35 },
{ id: "rech_cap_militaire", nom: "Logistique & Casernement", image: "assets/images/rech_casernement.png", niveau: 0, blague: "Serrer les rangs dans les chambrées : tant que les bottes ne se touchent pas, il reste de la place.", effetTexte: "+15% Capacité militaire / niv", typeEffet: "bonus_cap_militaire", valeur: 15, coutMetaux: 320, coutMetauxRares: 45 }
],
unitesSol: [
    { id: "fous", nom: "Les Fous", image: "assets/images/unit_fous.png", quantite: 0, blague: "Combattants à pied avec des barres de fer qui foncent dessus en hurlant.", effetTexte: "Rapide, économique, attaque multiple", reqBatId: "caserne", reqNiv: 1, attaque: 15, defence: 10, vitesse: 90, cadence: 2, fret: 5, capMilitaire: 1, consoNourriture: 1, coutNourriture: 25, coutMetaux: 40, coutMetauxRares: 0, coutCivils: 0 },
    { id: "combattant", nom: "Combattant", image: "assets/images/unit_combattant.png", quantite: 0, blague: "De vrais balèzes qui utilisent leur force brute.", effetTexte: "Plus costaud et puissant mais plus lent", reqBatId: "caserne", reqNiv: 3, attaque: 40, defence: 35, vitesse: 45, cadence: 1, fret: 5, capMilitaire: 2, consoNourriture: 2, coutNourriture: 60, coutMetaux: 110, coutMetauxRares: 10, coutCivils: 0 },
    { id: "soldat", nom: "Soldat", image: "assets/images/unit_soldat.png", quantite: 0, blague: "Extrêmement polyvalent, rapide et discipliné.", effetTexte: "+10% dégâts contre Les Fous et Combattants", reqBatId: "caserne", reqNiv: 5, attaque: 65, defence: 55, vitesse: 80, cadence: 2, fret: 5, capMilitaire: 2, consoNourriture: 2, coutNourriture: 90, coutMetaux: 180, coutMetauxRares: 30, coutCivils: 0 },
    { id: "artilleur", nom: "Artilleur", image: "assets/images/unit_artilleur.png", quantite: 0, blague: "Spécialiste antichar lourdement chargé d'explosifs.", effetTexte: "-10% défense vs infanterie | +50% dégâts vs Véhicules", reqBatId: "caserne", reqNiv: 7, attaque: 90, defence: 30, vitesse: 50, cadence: 1, fret: 5, capMilitaire: 3, consoNourriture: 3, coutNourriture: 120, coutMetaux: 280, coutMetauxRares: 60, coutCivils: 0 },
    { id: "espion", nom: "L'Espionne", image: "assets/images/unit_espion.png", quantite: 0, blague: "Jolie femme à la poitrine avantageuse utilisant ses charmes pour passer inaperçue.", effetTexte: "Unité dédiée à l'espionnage", reqBatId: "tour_observation", reqNiv: 1, attaque: 2, defence: 5, vitesse: 120, cadence: 1, fret: 5, capMilitaire: 1, consoNourriture: 1, coutNourriture: 80, coutMetaux: 100, coutMetauxRares: 40, coutCivils: 0 }
],
vehicules: [
    { id: "camion", nom: "Camion mitrailleuse", image: "assets/images/veh_camion.png", quantite: 0, blague: "Camion blindé avec une grosse mitrailleuse soudée sur le toit.", effetTexte: "Fret 2000 ressources | Transporte 50 unités terrestres", reqBatId: "hangars", reqNiv: 1, attaque: 85, defence: 120, vitesse: 70, cadence: 1, fret: 2000, transportCap: 50, consoCarburant: 20, consoNourriture: 3, capMilitaire: 4, coutMetaux: 650, coutMetauxRares: 85, coutCarburant: 0, coutCivils: 0 },
    { id: "buggy", nom: "Buggy à lames", image: "assets/images/veh_buggy.png", quantite: 0, blague: "Buggy avec des lames dépliables sur les côtés pour découper l'infanterie.", effetTexte: "+30% dégâts sur toutes les unités terrestres", reqBatId: "hangars", reqNiv: 2, attaque: 130, defence: 90, vitesse: 130, cadence: 3, fret: 50, transportCap: 5, consoCarburant: 15, consoNourriture: 2, capMilitaire: 4, coutMetaux: 550, coutMetauxRares: 75, coutCarburant: 0, coutCivils: 0 },
    { id: "tank", nom: "Tank", image: "assets/images/veh_tank.png", quantite: 0, blague: "Char de combat rafistolé aux dégâts énormes et à la grosse résistance.", effetTexte: "Dégâts énormes & grosse résistance", reqBatId: "hangars", reqNiv: 4, attaque: 450, defence: 600, vitesse: 40, cadence: 1, fret: 50, transportCap: 5, consoCarburant: 45, consoNourriture: 5, capMilitaire: 10, coutMetaux: 2400, coutMetauxRares: 480, coutCarburant: 0, coutCivils: 0 },
    { id: "helicoptere", nom: "Hélicoptère Vietnam", image: "assets/images/veh_helico.png", quantite: 0, blague: "Hélicoptère de combat style Vietnam armé jusqu'aux pales.", effetTexte: "+100% dégâts vs infanterie | -50% défense vs Tanks", reqBatId: "hangars", reqNiv: 6, attaque: 320, defence: 220, vitesse: 150, cadence: 3, fret: 50, transportCap: 5, consoCarburant: 60, consoNourriture: 4, capMilitaire: 8, coutMetaux: 3000, coutMetauxRares: 700, coutCarburant: 0, coutCivils: 0 },
    { id: "convoi_exceptionnel", nom: "Convoi exceptionnel", image: "assets/images/veh_convoi.png", quantite: 0, blague: "Gigantesque convoi transportant tout le matériel pour fonder un camp.", effetTexte: "Permet de réclamer une zone inoccupée (vitesse 2x plus lente qu'un camion)", reqBatId: "hangars", reqNiv: 3, attaque: 10, defence: 40, vitesse: 35, cadence: 1, fret: 50, transportCap: 5, consoCarburant: 120, consoNourriture: 100, capMilitaire: 10, coutMetaux: 3500, coutMetauxRares: 650, coutCarburant: 0, coutCivils: 0 },
    { id: "zeppelin", nom: "Zeppelin", image: "assets/images/unite_zeppelin.png", quantite: 0, blague: "Forteresse volante blindée bourrée de tourelles qui fait trembler les nuages (et vide les cuves de carburant).", effetTexte: "Fret 50 000 | Transporte 500 unités | Cadence 4 | Avantage vs tout sauf Canons AA | Conso 10× Hélico", reqBatId: "hangar_dirigeable", reqNiv: 1, attaque: 680, defence: 1400, vitesse: 85, cadence: 4, fret: 50000, transportCap: 500, consoCarburant: 600, consoNourriture: 15, capMilitaire: 25, coutNourriture: 8000, coutEau: 8000, coutMetaux: 25000, coutMetauxRares: 7500, coutCarburant: 0, coutCivils: 0 }
],
defenses: [
{ id: "tour_garde", nom: "Tour de garde", image: "assets/images/def_tour.png", quantite: 0, blague: "Tour en échafaudages avec un guetteur armé d'un vieux fusil.", effetTexte: "Défense périmétrique de base (Initiative : 70)", attaque: 35, defence: 50, vitesse: 70, cadence: 1, capMilitaire: 1, coutMetaux: 150, coutMetauxRares: 0, coutCivils: 0 },
{ id: "bunker_sol", nom: "Bunker à ras de sol", image: "assets/images/def_bunker_sol.png", quantite: 0, blague: "Casemate enterrée quasiment invisible au ras du sol.", effetTexte: "+10% défense contre les unités terrestres (Initiative : 30)", attaque: 70, defence: 180, vitesse: 30, cadence: 1, capMilitaire: 2, coutMetaux: 400, coutMetauxRares: 40, coutCivils: 0 },
{ id: "mitrailleuse_toit", nom: "Mitrailleuse sur les toits", image: "assets/images/def_mitrailleuse.png", quantite: 0, blague: "Mitrailleuse lourde installée sur les toits du camp.", effetTexte: "+10% dégâts contre les unités terrestres (Initiative : 95)", attaque: 110, defence: 90, vitesse: 95, cadence: 2, capMilitaire: 2, coutMetaux: 500, coutMetauxRares: 60, coutCivils: 0 },
{ id: "canon_aa", nom: "Canon antiaérien", image: "assets/images/def_canon_aa.png", quantite: 0, blague: "Quadritube rouillé pointé vers le ciel.", effetTexte: "+50% dégâts vs Hélicoptères & Zeppelins (Initiative : 160)", attaque: 260, defence: 70, vitesse: 160, cadence: 2, capMilitaire: 4, coutMetaux: 900, coutMetauxRares: 140, coutCivils: 0 },
{ id: "radar", nom: "Radar", image: "assets/images/def_radar.png", quantite: 0, blague: "Antenne parabolique bricolée qui brouille les communications ennemies.", effetTexte: "Cumulable : -5% défense ennemie par Radar (max -50%) | Détruit à 100% par frappe de Missile", attaque: 0, defence: 150, vitesse: 10, cadence: 0, capMilitaire: 5, coutMetaux: 1800, coutMetauxRares: 400, coutCivils: 0 },
{ id: "missile", nom: "Missile", image: "assets/images/def_missile.png", quantite: 0, blague: "Silo artisanal prêt à frapper ou à intercepter en plein vol.", effetTexte: "Frappe une zone ennemie OU intercepte individuellement (50% chance/missile)", attaque: 500, defence: 20, vitesse: 200, cadence: 1, capMilitaire: 3, coutMetaux: 1200, coutMetauxRares: 250, coutCivils: 0 }
]
};
}
const arbrePrerequis = {
stockage_vivres: [{ type: "civil", id: "qg", nom: "Quartier général", niv: 1 }],
stockage_metaux: [{ type: "civil", id: "qg", nom: "Quartier général", niv: 1 }],
stockage_carburant: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 2 },
{ type: "civil", id: "pompe_essence", nom: "Pompe à essence", niv: 1 }
],
rech_logistique: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 }
],
garnison_alliee: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 4 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 3 },
{ type: "mil", id: "tour_observation", nom: "Tour d'observation", niv: 2 }
],
accueil_ami: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 2 },
{ type: "mil", id: "tour_observation", nom: "Tour d'observation", niv: 1 }
],
rech_intendance_alliee: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 3 },
{ type: "mil", id: "garnison_alliee", nom: "Garnison de Coalition", niv: 1 }
],
rech_diplomatie_armee: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "accueil_ami", nom: "Camp d'Accueil d'Ami", niv: 1 }
],
rech_colonisation: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 5 },
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 4 }
],
grue: [{ type: "civil", id: "qg", nom: "Quartier général", niv: 2 }],
bibliotheque: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 2 },
{ type: "civil", id: "panneaux_solaires", nom: "Panneaux solaires", niv: 1 }
],
hotel_barricade: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 },
{ type: "civil", id: "cabane_gamin", nom: "Cabane de gamin", niv: 3 }
],
abattoir: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 },
{ type: "civil", id: "champ_tomate", nom: "Champ de tomates", niv: 3 },
{ type: "civil", id: "puits", nom: "Puits rafistolé", niv: 2 }
],
station_epuration: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 },
{ type: "civil", id: "puits", nom: "Puits rafistolé", niv: 3 },
{ type: "civil", id: "panneaux_solaires", nom: "Panneaux solaires", niv: 2 }
],
mine_condamnee: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 },
{ type: "civil", id: "centre_tri", nom: "Centre de tri", niv: 3 }
],
pompe_essence: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 4 },
{ type: "civil", id: "mine_condamnee", nom: "Mine condamnée", niv: 2 }
],
marche: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 5 },
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque municipale", niv: 3 }
],
centrale_nucleaire: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 6 },
{ type: "civil", id: "panneaux_solaires", nom: "Panneaux solaires", niv: 5 },
{ type: "rech", id: "rech_courant", nom: "Au courant", niv: 3 }
],
caserne: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 2 },
{ type: "civil", id: "grue", nom: "La grue", niv: 2 },
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque municipale", niv: 2 }
],
tour_observation: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 5 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 3 }
],
centre_entrainement: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 3 },
{ type: "rech", id: "rech_athletisme", nom: "Terrain athlétisme", niv: 1 }
],
hangars: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 5 }
],
muraille: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 2 },
{ type: "civil", id: "qg", nom: "Quartier général", niv: 5 }
],
bunker: [
{ type: "civil", id: "qg", nom: "Quartier général", niv: 6 },
{ type: "mil", id: "muraille", nom: "Muraille", niv: 2 },
{ type: "rech", id: "rech_blindage", nom: "Blindage", niv: 1 }
],
rech_planification: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "grue", nom: "La grue", niv: 1 }
],
rech_vivres: [{ type: "civil", id: "champ_tomate", nom: "Champ de tomates", niv: 2 }],
rech_eau: [{ type: "civil", id: "puits", nom: "Puits rafistolé", niv: 2 }],
rech_courant: [{ type: "civil", id: "panneaux_solaires", nom: "Panneaux solaires", niv: 2 }],
rech_fonderie: [{ type: "civil", id: "centre_tri", nom: "Centre de tri", niv: 2 }],
rech_imprimerie: [{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 }],
rech_detecteur: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "mine_condamnee", nom: "Mine condamnée", niv: 1 }
],
rech_petrole: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "pompe_essence", nom: "Pompe à essence", niv: 1 }
],
rech_baliser: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "qg", nom: "Quartier général", niv: 3 }
],
rech_engage: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 2 }
],
rech_athletisme: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 2 }
],
rech_blindage: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "rech", id: "rech_fonderie", nom: "Fonderie", niv: 2 }
],
rech_muscu: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "centre_entrainement", nom: "Centre d'entraînement", niv: 1 }
],
rech_tir: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 3 }
],
rech_travail: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 5 },
{ type: "mil", id: "hangars", nom: "Hangars", niv: 1 }
],
rech_chaine: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 5 },
{ type: "mil", id: "hangars", nom: "Hangars", niv: 1 }
],
rech_munitions: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 3 },
{ type: "rech", id: "rech_tir", nom: "Club de tir", niv: 2 },
{ type: "rech", id: "rech_fonderie", nom: "Fonderie", niv: 2 }
],
rech_salle_mun: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 5 },
{ type: "mil", id: "hangars", nom: "Hangars", niv: 2 },
{ type: "rech", id: "rech_petrole", nom: "Pompe à pétrole", niv: 2 }
],
fous: [{ type: "mil", id: "caserne", nom: "Caserne", niv: 1 }],
espion: [{ type: "mil", id: "tour_observation", nom: "Tour d'observation", niv: 1 }],
combattant: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 3 },
{ type: "rech", id: "rech_muscu", nom: "Salle de musculation", niv: 1 }
],
soldat: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 5 },
{ type: "rech", id: "rech_tir", nom: "Club de tir", niv: 2 },
{ type: "rech", id: "rech_athletisme", nom: "Terrain athlétisme", niv: 1 }
],
artilleur: [
{ type: "mil", id: "caserne", nom: "Caserne", niv: 7 },
{ type: "rech", id: "rech_munitions", nom: "Amélioration des munitions", niv: 2 }
],
camion: [
{ type: "mil", id: "hangars", nom: "Hangars", niv: 1 },
{ type: "rech", id: "rech_petrole", nom: "Pompe à pétrole", niv: 1 }
],
buggy: [
{ type: "mil", id: "hangars", nom: "Hangars", niv: 2 },
{ type: "rech", id: "rech_blindage", nom: "Blindage", niv: 1 },
{ type: "rech", id: "rech_salle_mun", nom: "Salle de munitions", niv: 1 }
],
convoi_exceptionnel: [
{ type: "mil", id: "hangars", nom: "Hangars", niv: 3 },
{ type: "civil", id: "qg", nom: "Quartier général", niv: 6 },
{ type: "rech", id: "rech_chaine", nom: "Qualité chaîne de production", niv: 2 }
],
tank: [
{ type: "mil", id: "hangars", nom: "Hangars", niv: 4 },
{ type: "rech", id: "rech_blindage", nom: "Blindage", niv: 3 },
{ type: "rech", id: "rech_munitions", nom: "Amélioration des munitions", niv: 3 }
],
helicoptere: [
{ type: "mil", id: "hangars", nom: "Hangars", niv: 6 },
{ type: "rech", id: "rech_salle_mun", nom: "Salle de munitions", niv: 4 },
{ type: "rech", id: "rech_courant", nom: "Au courant", niv: 3 }
],
zeppelin: [
{ type: "bande", id: "hangar_dirigeable", nom: "Hangar à Dirigeables (Bande)", niv: 1 },
{ type: "mil", id: "hangars", nom: "Hangars", niv: 6 }
],
tour_garde: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 1 },
{ type: "mil", id: "tour_observation", nom: "Tour d'observation", niv: 1 }
],
bunker_sol: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 2 },
{ type: "rech", id: "rech_blindage", nom: "Blindage", niv: 1 }
],
mitrailleuse_toit: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 2 },
{ type: "rech", id: "rech_tir", nom: "Club de tir", niv: 2 }
],
canon_aa: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 3 },
{ type: "rech", id: "rech_munitions", nom: "Amélioration des munitions", niv: 2 }
],
radar: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 4 },
{ type: "mil", id: "tour_observation", nom: "Tour d'observation", niv: 4 },
{ type: "rech", id: "rech_courant", nom: "Au courant", niv: 4 }
],
missile: [
{ type: "mil", id: "bunker", nom: "Bunker", niv: 5 },
{ type: "rech", id: "rech_munitions", nom: "Amélioration des munitions", niv: 4 },
{ type: "rech", id: "rech_petrole", nom: "Pompe à pétrole", niv: 3 }
],
rech_cap_civile: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "civil", id: "cabane_gamin", nom: "Cabane de gamin", niv: 3 }
],
rech_cap_militaire: [
{ type: "civil", id: "bibliotheque", nom: "Bibliothèque", niv: 2 },
{ type: "mil", id: "caserne", nom: "Caserne", niv: 2 }
]
};
function createDefaultColonyState(pays, ville, quartier, nomColonie) {
const base = createDefaultGameState();
return {
id: "col_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
nom: nomColonie || ("Colonie de " + ville + " #" + quartier),
pays: pays,
ville: ville,
quartier: quartier,
ressources: { nourriture: 100, eau: 100, metaux: 500, metauxRares: 50, carburant: 0, terrainBase: 100, energieBase: 50, capCivileBase: 20, capMilitaireBase: 30 },
productionBaseHoraire: { nourriture: 15, eau: 15, metaux: 30, metauxRares: 5, carburant: 0 },
batimentsCivils: base.batimentsCivils,
batimentsMilitaires: base.batimentsMilitaires,
unitesSol: base.unitesSol,
vehicules: base.vehicules,
defenses: base.defenses,
garnisonAlliee: [],
accueilAmi: null,
filesProduction: { batiments: [], armee: null, defense: null }
};
}