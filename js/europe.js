const EUROPE_DATA = {
    "Allemagne": ["Berlin", "Hambourg", "Munich", "Cologne", "Francfort"],
    "Albanie": ["Tirana", "Durrës", "Vlorë", "Elbasan", "Shkodër"],
    "Andorre": ["Andorre-la-Vieille", "Escaldes-Engordany", "Encamp", "Sant Julià", "La Massana"],
    "Autriche": ["Vienne", "Graz", "Linz", "Salzbourg", "Innsbruck"],
    "Belgique": ["Bruxelles", "Anvers", "Gand", "Charleroi", "Liège", "Louvain", "Namur", "Bruges", "Mons", "Carnières"],
    "Biélorussie": ["Minsk", "Gomel", "Moguilev", "Vitebsk", "Grodno"],
    "Bosnie-Herzégovine": ["Sarajevo", "Banja Luka", "Tuzla", "Zenica", "Mostar"],
    "Bulgarie": ["Sofia", "Plovdiv", "Varna", "Bourgas", "Roussé"],
    "Chypre": ["Nicosie", "Limassol", "Larnaca", "Paphos", "Famagouste"],
    "Croatie": ["Zagreb", "Split", "Rijeka", "Osijek", "Zadar"],
    "Danemark": ["Copenhague", "Aarhus", "Odense", "Aalborg", "Esbjerg"],
    "Espagne": ["Madrid", "Barcelone", "Valence", "Séville", "Saragosse"],
    "Estonie": ["Tallinn", "Tartu", "Narva", "Pärnu", "Kohtla-Järve"],
    "Finlande": ["Helsinki", "Espoo", "Tampere", "Vantaa", "Oulu"],
    "France": ["Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg", "Bordeaux", "Lille", "Rennes"],
    "Grèce": ["Athènes", "Thessalonique", "Patras", "Héraklion", "Larissa"],
    "Hongrie": ["Budapest", "Debrecen", "Szeged", "Miskolc", "Pécs"],
    "Irlande": ["Dublin", "Cork", "Limerick", "Galway", "Waterford"],
    "Islande": ["Reykjavik", "Kópavogur", "Hafnarfjörður", "Akureyri", "Reykjanesbær"],
    "Italie": ["Rome", "Milan", "Naples", "Turin", "Palerme", "Gênes", "Bologne", "Florence", "Venise"],
    "Kosovo": ["Pristina", "Prizren", "Gjilan", "Peja", "Mitrovica"],
    "Lettonie": ["Riga", "Daugavpils", "Liepāja", "Jelgava", "Jūrmala"],
    "Liechtenstein": ["Vaduz", "Schaan", "Triesen", "Balzers", "Eschen"],
    "Lituanie": ["Vilnius", "Kaunas", "Klaipėda", "Šiauliai", "Panevėžys"],
    "Luxembourg": ["Luxembourg-Ville", "Esch-sur-Alzette", "Differdange", "Dudelange", "Ettelbruck"],
    "Macédoine du Nord": ["Skopje", "Bitola", "Kumanovo", "Prilep", "Tetovo"],
    "Malte": ["La Valette", "Birkirkara", "Mosta", "Sliema", "Qormi"],
    "Moldavie": ["Chișinău", "Tiraspol", "Bălți", "Bender", "Rîbnița"],
    "Monaco": ["Monte-Carlo", "La Condamine", "Fontvieille", "Monaco-Ville", "Les Moneghetti"],
    "Monténégro": ["Podgorica", "Nikšić", "Herceg Novi", "Pljevlja", "Bar"],
    "Norvège": ["Oslo", "Bergen", "Trondheim", "Stavanger", "Drammen"],
    "Pays-Bas": ["Amsterdam", "Rotterdam", "La Haye", "Utrecht", "Eindhoven"],
    "Pologne": ["Varsovie", "Cracovie", "Łódź", "Wrocław", "Poznań"],
    "Portugal": ["Lisbonne", "Porto", "Vila Nova de Gaia", "Amadora", "Braga"],
    "Roumanie": ["Bucarest", "Cluj-Napoca", "Timișoara", "Iași", "Constanța"],
    "Royaume-Uni": ["Londres", "Birmingham", "Manchester", "Glasgow", "Liverpool", "Édimbourg"],
    "Saint-Marin": ["Saint-Marin", "Serravalle", "Borgo Maggiore", "Domagnano", "Fiorentino"],
    "Serbie": ["Belgrade", "Novi Sad", "Niš", "Kragujevac", "Subotica"],
    "Slovaquie": ["Bratislava", "Košice", "Prešov", "Žilina", "Nitra"],
    "Slovénie": ["Ljubljana", "Maribor", "Celje", "Kranj", "Velenje"],
    "Suède": ["Stockholm", "Göteborg", "Malmö", "Uppsala", "Västerås"],
    "Suisse": ["Zurich", "Genève", "Bâle", "Lausanne", "Berne"],
    "Tchéquie": ["Prague", "Brno", "Ostrava", "Pilsen", "Liberec"],
    "Ukraine": ["Kiev", "Kharkiv", "Odessa", "Dnipro", "Lviv"]
};

const PILLARD_CAMP_NAMES = [
    "Avant-poste des Corbeaux",
    "Bunker Rouillé",
    "Refuge des Charognards",
    "Casse des Ferrailleurs",
    "Bastion de Cendre",
    "Campement des Loups",
    "Dépôt Contaminé",
    "Repaire des Écorcheurs",
    "Station Abandonnée",
    "Forteresse de Béton"
];

function hashQuartierSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
}

function getPaysList() {
    return Object.keys(EUROPE_DATA).sort(function(a, b) {
        return a.localeCompare(b, "fr");
    });
}

function getVillesPays(pays) {
    return EUROPE_DATA[pays] || ["Capitale"];
}

function getAllOccupiedSlots() {
    const occupied = {};
    if (typeof getAccounts !== "function") return occupied;
    const accounts = getAccounts();
    const bandes = (typeof getBandes === "function") ? getBandes() : {};

    Object.keys(accounts).forEach(function(email) {
        const acc = accounts[email];
        if (!acc || !acc.gameState || !acc.gameState.profileCreated) return;
        const gs = acc.gameState;
        const bandeObj = (gs.bandeId && bandes[gs.bandeId]) ? bandes[gs.bandeId] : null;
        const bandeTag = bandeObj ? "[" + bandeObj.tag + "]" : "-";

        (gs.quartiers || []).forEach(function(q, qIdx) {
            const key = q.pays + "|" + q.ville + "|" + q.quartier;
            occupied[key] = {
                type: "joueur",
                email: email,
                pseudo: gs.pseudo || "Survivant",
                campName: q.nom || ("Quartier #" + q.quartier),
                bandeId: gs.bandeId || null,
                bandeTag: bandeTag,
                quartierIndex: qIdx,
                protectionUntil: gs.protectionUntil || 0
            };
        });
    });

    return occupied;
}

function getQuartiersVille(pays, ville) {
    const occupied = getAllOccupiedSlots();
    const liste = [];

    for (let num = 1; num <= 20; num++) {
        const key = pays + "|" + ville + "|" + num;
        if (occupied[key]) {
            const occ = occupied[key];
            liste.push({
                quartier: num,
                etat: "occupé",
                type: "joueur",
                email: occ.email,
                pseudo: occ.pseudo,
                campName: occ.campName,
                bandeId: occ.bandeId,
                bandeTag: occ.bandeTag,
                protectionUntil: occ.protectionUntil
            });
        } else {
            // Génération 100 % fixe (déterministe) selon Pays + Ville + Quartier
            const rPresence = hashQuartierSeed(pays + "|" + ville + "|" + num + "|presence");
            if (rPresence < 0.35) {
                const rNom = hashQuartierSeed(pays + "|" + ville + "|" + num + "|nom");
                const rLvl = hashQuartierSeed(pays + "|" + ville + "|" + num + "|lvl");
                const nomIndex = Math.floor(rNom * PILLARD_CAMP_NAMES.length);
                const niveauPillard = 1 + Math.floor(rLvl * 4);
                liste.push({
                    quartier: num,
                    etat: "pillards",
                    type: "pillards",
                    email: null,
                    pseudo: "Pillards (Niv. " + niveauPillard + ")",
                    campName: PILLARD_CAMP_NAMES[nomIndex],
                    bandeId: null,
                    bandeTag: "[PNJ]",
                    niveauPillard: niveauPillard,
                    protectionUntil: 0
                });
            } else {
                liste.push({
                    quartier: num,
                    etat: "libre",
                    type: "libre",
                    email: null,
                    pseudo: "-",
                    campName: "Zone inhabitée",
                    bandeId: null,
                    bandeTag: "-",
                    protectionUntil: 0
                });
            }
        }
    }

    return liste;
}

function getPaysDisponibilite(pays) {
    const villes = getVillesPays(pays);
    const total = villes.length * 20;
    const occupied = getAllOccupiedSlots();
    let pris = 0;

    Object.keys(occupied).forEach(function(k) {
        if (k.indexOf(pays + "|") === 0) pris++;
    });

    return {
        total: total,
        pris: pris,
        libres: Math.max(0, total - pris)
    };
}

function trouverPremierEmplacementLibre(pays) {
    const villes = getVillesPays(pays);
    const occupied = getAllOccupiedSlots();

    for (let v = 0; v < villes.length; v++) {
        const ville = villes[v];
        for (let q = 1; q <= 20; q++) {
            const key = pays + "|" + ville + "|" + q;
            if (!occupied[key]) {
                return { pays: pays, ville: ville, quartier: q };
            }
        }
    }
    return null;
}

function calculerDistanceEurope(orig, dest) {
    if (!orig || !dest) return 100;
    if (orig.pays === dest.pays && orig.ville === dest.ville) {
        return Math.max(5, Math.abs((orig.quartier || 1) - (dest.quartier || 1)) * 5);
    }
    if (orig.pays === dest.pays) {
        return 80 + Math.abs((orig.quartier || 1) - (dest.quartier || 1)) * 4;
    }
    return 350 + Math.abs((orig.quartier || 1) - (dest.quartier || 1)) * 10;
}
