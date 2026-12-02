const europeData = {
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

function hashQuartierSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
}

function getPillardsPourVille(pays, ville) {
    const camps = {};
    const nomsCamps = [
        "Avant-poste des Corbeaux", "Bunker Rouillé", "Refuge des Charognards",
        "Casse des Ferrailleurs", "Bastion de Cendre", "Campement des Loups",
        "Dépôt Contaminé", "Repaire des Écorcheurs", "Station Abandonnée", "Forteresse de Béton"
    ];
    const chefs = [
        "Chef Vane", "Korg le Ferrailleur", "Mara la Borgne", "Capitaine Krall",
        "Jax le Pillard", "Vex de la Cendre", "Général Rax", "Sœur Nyx"
    ];

    for (let i = 1; i <= 20; i++) {
        const rPres = hashQuartierSeed(pays + "|" + ville + "|" + i + "|presence");
        if (rPres < 0.35) {
            const rCamp = hashQuartierSeed(pays + "|" + ville + "|" + i + "|camp");
            const rChef = hashQuartierSeed(pays + "|" + ville + "|" + i + "|chef");
            const rLvl = hashQuartierSeed(pays + "|" + ville + "|" + i + "|lvl");
            const lvl = 1 + Math.floor(rLvl * 4);

            camps[i] = {
                camp: nomsCamps[Math.floor(rCamp * nomsCamps.length)],
                chef: chefs[Math.floor(rChef * chefs.length)] + " (Niv." + lvl + ")",
                niveau: lvl,
                ressources: {
                    nourriture: 150 * lvl,
                    eau: 150 * lvl,
                    metaux: 250 * lvl,
                    metauxRares: 25 * lvl,
                    carburant: 80 * lvl
                },
                unites: {
                    fous: 4 * lvl,
                    combattant: 2 * lvl,
                    soldat: lvl >= 2 ? (lvl - 1) * 2 : 0,
                    artilleur: lvl >= 3 ? (lvl - 2) : 0,
                    buggy: lvl >= 3 ? (lvl - 2) : 0
                },
                defenses: {
                    tour_garde: lvl,
                    mitrailleuse_toit: lvl >= 2 ? (lvl - 1) : 0,
                    bunker_sol: lvl >= 3 ? 1 : 0,
                    canon_aa: lvl >= 4 ? 1 : 0,
                    radar: lvl >= 4 ? 1 : 0,
                    missile: lvl >= 4 ? 1 : 0
                }
            };
        }
    }
    return camps;
}
