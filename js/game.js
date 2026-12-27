// GESTION MULTI-QUARTIERS, ADMIN, ZOOM CAMPEMENT, CARTE & RENDU GLOBAL
let campZoomLevel = 1.0;

function estCompteAdminPerso() {
    return typeof serveurEstAdminVerifie !== "undefined" && serveurEstAdminVerifie === true;
}

function getAllPlayerZones() {
    if (!gameState) return [];
    const j = gameState.joueur || {};
    const mainZone = Object.assign({}, gameState, {
        id: "main",
        estPrincipal: true,
        nom: j.nomCamp || ("QG Principal (" + (j.ville || "Europe") + " #" + (j.quartier || 1) + ")"),
        pays: j.pays,
        ville: j.ville,
        quartier: j.quartier
    });
    const cols = Array.isArray(gameState.colonies) ? gameState.colonies : [];
    return [mainZone].concat(cols);
}

function switchActiveColony(zoneId) {
    changerQuartierActif(zoneId);
}

function getTempsRestantProtection() {
    const fin = gameState.protectionFinTimestamp || 0;
    const resteMs = fin - Date.now();
    if (resteMs <= 0) return null;
    const totalSec = Math.floor(resteMs / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return (h < 10 ? "0" + h : h) + "h " + (m < 10 ? "0" + m : m) + "m " + (s < 10 ? "0" + s : s) + "s";
}

function formatDureeSecondes(sec) {
    const sTot = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sTot / 3600);
    const m = Math.floor((sTot % 3600) / 60);
    const s = sTot % 60;
    if (h > 0) return h + "h " + (m < 10 ? "0" + m : m) + "m " + (s < 10 ? "0" + s : s) + "s";
    if (m > 0) return m + "m " + (s < 10 ? "0" + s : s) + "s";
    return s + "s";
}

let campPanX = 0;
let campPanY = 0;
let campIsDragging = false;
let campDragStartX = 0;
let campDragStartY = 0;

function appliquerTransformCamp() {
    const stage = document.getElementById("camp-zoom-stage");
    const lbl = document.getElementById("camp-zoom-label");
    if (!stage) return;

    const parent = stage.parentElement;
    if (parent) {
        const maxOffsetX = Math.max(0, (parent.clientWidth * (campZoomLevel - 1)) / 2);
        const maxOffsetY = Math.max(0, (parent.clientHeight * (campZoomLevel - 1)) / 2);
        campPanX = Math.min(maxOffsetX, Math.max(-maxOffsetX, campPanX));
        campPanY = Math.min(maxOffsetY, Math.max(-maxOffsetY, campPanY));
    }

    stage.style.transformOrigin = "center center";
    stage.style.transform = "translate(" + campPanX + "px, " + campPanY + "px) scale(" + campZoomLevel + ")";
    if (lbl) lbl.textContent = Math.round(campZoomLevel * 100) + "%";
}

function changeCampZoom(delta) {
    campZoomLevel = Math.min(2.8, Math.max(1.0, Math.round((campZoomLevel + delta) * 10) / 10));
    if (campZoomLevel <= 1.0) {
        campPanX = 0;
        campPanY = 0;
    }
    appliquerTransformCamp();
}

function resetCampZoom() {
    campZoomLevel = 1.0;
    campPanX = 0;
    campPanY = 0;
    appliquerTransformCamp();
}

function initCampPanAndZoomEvents() {
    const stage = document.getElementById("camp-zoom-stage");
    if (!stage || stage.dataset.panZoomInit === "1") return;
    const viewport = stage.parentElement || stage;
    stage.dataset.panZoomInit = "1";
    viewport.style.overflow = "hidden";
    viewport.style.cursor = "grab";

    viewport.addEventListener("wheel", function(e) {
        e.preventDefault();
        const step = (e.deltaY < 0) ? 0.15 : -0.15;
        changeCampZoom(step);
    }, { passive: false });

    viewport.addEventListener("mousedown", function(e) {
        if (e.button !== 0) return;
        e.preventDefault();
        campIsDragging = true;
        campDragStartX = e.clientX - campPanX;
        campDragStartY = e.clientY - campPanY;
        viewport.style.cursor = "grabbing";
    });

    window.addEventListener("mousemove", function(e) {
        if (!campIsDragging) return;
        campPanX = e.clientX - campDragStartX;
        campPanY = e.clientY - campDragStartY;
        appliquerTransformCamp();
    });

    window.addEventListener("mouseup", function() {
        if (!campIsDragging) return;
        campIsDragging = false;
        viewport.style.cursor = "grab";
    });
}

function initMapSelectors() {
    const selPays = document.getElementById("select-pays");
    if (!selPays || typeof europeData === "undefined") return;
    const courant = selPays.value || (gameState.joueur ? gameState.joueur.pays : "Belgique");
    selPays.innerHTML = "";
    Object.keys(europeData).forEach(function(p) {
        const opt = document.createElement("option");
        opt.value = p;
        opt.textContent = p;
        if (p === courant) opt.selected = true;
        selPays.appendChild(opt);
    });
    onPaysChange();
}

function onPaysChange() {
    const selPays = document.getElementById("select-pays");
    const selVille = document.getElementById("select-ville");
    if (!selPays || !selVille || typeof europeData === "undefined") return;
    const pays = selPays.value;
    const villes = europeData[pays] || new Array();
    const villeCourante = (gameState.joueur && gameState.joueur.pays === pays) ? gameState.joueur.ville : (villes.at(0) || "");
    selVille.innerHTML = "";
    villes.forEach(function(v) {
        const opt = document.createElement("option");
        opt.value = v;
        opt.textContent = v;
        if (v === villeCourante) opt.selected = true;
        selVille.appendChild(opt);
    });
    if (typeof chargerOccupantsVilleCloud === "function") {
        chargerOccupantsVilleCloud(pays, selVille.value);
    }
    updateMap();
}

function getBadgeActiviteJoueur(lastSeenMs) {
    if (!lastSeenMs) return { txt: "👻 Fantôme (> 3j)", color: "#a8a29e" };
    const diffH = (Date.now() - lastSeenMs) / 3600000;
    if (diffH < 1) return { txt: "🟢 Actif", color: "#4ade80" };
    if (diffH < 24) return { txt: "🟡 Absent (> 1h)", color: "#facc15" };
    if (diffH < 72) return { txt: "🟠 Endormi (> 1j)", color: "#fb923c" };
    return { txt: "👻 Fantôme (> 3j)", color: "#a8a29e" };
}

function updateMap() {
    const tbody = document.getElementById("quartiers-list");
    const selPays = document.getElementById("select-pays");
    const selVille = document.getElementById("select-ville");
    if (!tbody || !selPays || !selVille) return;

    const pays = selPays.value;
    const ville = selVille.value;
    const cleVille = "carte_" + pays + "_" + ville;
    const nowMs = Date.now();
    window._lastVilleFetch = window._lastVilleFetch || new Object();
    if (!window._lastVilleFetch[cleVille] || (nowMs - window._lastVilleFetch[cleVille]) > 8000) {
        window._lastVilleFetch[cleVille] = nowMs;
        if (typeof chargerOccupantsVilleCloud === "function") {
            chargerOccupantsVilleCloud(pays, ville);
        }
    }
    const pillards = getPillardsPourVille(pays, ville);
    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    const mapCloudVille = (typeof cloudCarteVilleCache !== "undefined" && cloudCarteVilleCache[cleVille]) ? cloudCarteVilleCache[cleVille] : new Object();

    const occupantsJoueurs = new Object();
    Object.keys(mapCloudVille).forEach(function(qKey) {
        const ent = mapCloudVille[qKey];
        if (!ent || !ent.pseudo) return;
        const qNum = Number(ent.quartier || qKey);
        occupantsJoueurs[qNum] = {
            email: (ent.email || "").trim().toLowerCase(),
            pseudo: ent.pseudo,
            estColonie: Boolean(ent.estColonie),
            nomCamp: ent.nomCamp || "Campement",
            lastSeen: Number(ent.lastSeen || 0),
            bande: ent.bande || null
        };
    });

    if (gameState && gameState.joueur && gameState.joueur.pays === pays && gameState.joueur.ville === ville) {
        occupantsJoueurs[Number(gameState.joueur.quartier)] = {
            email: monMail,
            pseudo: gameState.joueur.pseudo,
            estColonie: false,
            nomCamp: gameState.joueur.nomCamp || "Campement",
            lastSeen: nowMs,
            bande: gameState.bande || null
        };
    }
    (gameState.colonies || new Array()).forEach(function(col) {
        if (col.pays === pays && col.ville === ville) {
            occupantsJoueurs[Number(col.quartier)] = {
                email: monMail,
                pseudo: gameState.joueur.pseudo,
                estColonie: true,
                nomCamp: col.nom || "Colonie",
                lastSeen: nowMs,
                bande: gameState.bande || null
            };
        }
    });

    tbody.innerHTML = "";
    for (let q = 1; q <= 20; q++) {
        const tr = document.createElement("tr");
        const occJ = occupantsJoueurs[q];
        const occBot = pillards[q];

        const tdQ = document.createElement("td"); tdQ.textContent = "#" + q;
        const tdEtat = document.createElement("td");
        const tdCamp = document.createElement("td");
        const tdJoueur = document.createElement("td");
        const tdBande = document.createElement("td");
        const tdAct = document.createElement("td");
        tdAct.style.cssText = "display:flex;gap:5px;flex-wrap:wrap;";

        if (occJ) {
            const estMoi = (occJ.email === monMail);
            const badge = estMoi ? { txt: "🟢 Actif", color: "#4ade80" } : getBadgeActiviteJoueur(occJ.lastSeen);
            tdEtat.textContent = estMoi ? "Votre zone" : "Occupé";
            tdEtat.style.color = estMoi ? "#4ade80" : "#fbbf24";
            tdCamp.textContent = occJ.nomCamp;

            const spanPseudo = document.createElement("strong");
            spanPseudo.textContent = occJ.pseudo + " ";
            const spanStatut = document.createElement("small");
            spanStatut.textContent = badge.txt;
            spanStatut.style.cssText = "display:inline-block;margin-left:4px;font-weight:bold;color:" + badge.color + ";";
            tdJoueur.appendChild(spanPseudo);
            tdJoueur.appendChild(spanStatut);

            tdBande.textContent = occJ.bande ? ("[" + occJ.bande.tag + "] " + occJ.bande.nom) : "—";

            if (!estMoi) {
                const btnAtk = document.createElement("button");
                btnAtk.textContent = "⚔️ Attaquer / Espionner";
                btnAtk.onclick = function() {
                    if (typeof ouvrirCombatModal === "function") {
                        ouvrirCombatModal({
                            type: "joueur",
                            estBot: false,
                            nom: occJ.pseudo,
                            email: occJ.email,
                            pseudo: occJ.pseudo,
                            pays: pays,
                            ville: ville,
                            quartier: q
                        });
                    }
                };
                const btnMsg = document.createElement("button");
                btnMsg.textContent = "✉️ Message";
                btnMsg.onclick = function() { ouvrirMessageDirectJoueur(occJ.email, occJ.pseudo); };
                tdAct.appendChild(btnAtk);
                tdAct.appendChild(btnMsg);
                const estDejaAmi = Array.isArray(gameState.amis) && gameState.amis.indexOf(occJ.email) !== -1;
                const demandeEnvoyee = Array.isArray(gameState.demandesAmisEnvoyees) && gameState.demandesAmisEnvoyees.indexOf(occJ.email) !== -1;
                const btnAmi = document.createElement("button");
                if (estDejaAmi) {
                    btnAmi.textContent = "✅ Ami";
                    btnAmi.disabled = true;
                    btnAmi.style.opacity = "0.75";
                } else if (demandeEnvoyee) {
                    btnAmi.textContent = "⏳ Demande envoyée";
                    btnAmi.disabled = true;
                    btnAmi.style.opacity = "0.75";
                } else {
                    btnAmi.textContent = "🤝 Demander en ami";
                    btnAmi.onclick = function() { envoyerDemandeAmiJoueur(occJ.email, occJ.pseudo); };
                }
                tdAct.appendChild(btnAmi);
                const estMembreBande = Boolean(gameState.bande && occJ.bande && gameState.bande.id === occJ.bande.id);
                if (estMembreBande || estDejaAmi) {
                    const btnRenf = document.createElement("button");
                    btnRenf.textContent = estMembreBande ? "🛡️ Renforts Bande" : "🤝 Renforts Ami";
                    btnRenf.style.cssText = "background:#0369a1;color:#fff;border:1px solid #38bdf8;";
                    btnRenf.onclick = function() {
                        ouvrirModalRenfortsAllies({
                            email: occJ.email,
                            nom: occJ.pseudo,
                            pays: pays,
                            ville: ville,
                            quartier: q,
                            modeRenfort: estMembreBande ? "bande" : "ami"
                        });
                    };
                    tdAct.appendChild(btnRenf);
                }
            }
        } else if (occBot) {
            if (occBot.respawnTimestamp && Date.now() >= occBot.respawnTimestamp) {
                const frais = construireCampPillardAvecGrade(pays, ville, q, 0);
                frais._cycleDebutMs = Date.now();
                pillardsParVille[pays + "_" + ville][q] = frais;
                sauvegarderPillardsCache();
                occBot = frais;
            }
            const couleursGrade = { faiblard: "#4ade80", costaud: "#fb923c", mortel: "#f87171" };
            if (occBot.respawnTimestamp && Date.now() < occBot.respawnTimestamp) {
                const resteSec = Math.ceil((occBot.respawnTimestamp - Date.now()) / 1000);
                tdEtat.textContent = "Ruines Pillardes";
                tdEtat.style.color = "#a8a29e";
                tdCamp.textContent = occBot.camp;
                tdJoueur.textContent = occBot.chef;

                const spanGrade = document.createElement("span");
                spanGrade.textContent = (occBot.gradeLabel || "Pillards") + " — ";
                const spanChrono = document.createElement("strong");
                spanChrono.className = "pillard-respawn-timer";
                spanChrono.setAttribute("data-respawn", String(occBot.respawnTimestamp));
                spanChrono.style.color = "#fbbf24";
                spanChrono.textContent = "Régénération dans " + formatDureeSecondes(resteSec);
                tdBande.appendChild(spanGrade);
                tdBande.appendChild(spanChrono);
            } else {
                tdEtat.textContent = occBot.gradeLabel || "Pillard Faiblard";
                tdEtat.style.color = couleursGrade[occBot.grade] || "#f87171";
                tdEtat.style.fontWeight = "bold";
                tdCamp.textContent = occBot.camp;
                tdJoueur.textContent = occBot.chef;
                tdBande.textContent = occBot.gradeLabel || "Pillards";
            }

            const btnRaid = document.createElement("button");
            btnRaid.textContent = "⚔️ Piller / Espionner";
            btnRaid.onclick = function() {
                if (typeof ouvrirCombatModal === "function") {
                    ouvrirCombatModal({
                        type: "bot",
                        estBot: true,
                        nom: occBot.camp + " (" + occBot.chef + ")",
                        pseudo: occBot.chef,
camp: occBot.camp,
pays: pays,
ville: ville,
quartier: q,
botData: occBot
});
}
};
tdAct.appendChild(btnRaid);
} else {
tdEtat.textContent = "Libre";
tdEtat.style.color = "#a8a29e";
tdCamp.textContent = "—";
tdJoueur.textContent = "—";
tdBande.textContent = "—";
const btnCol = document.createElement("button");
btnCol.textContent = "🚩 Coloniser";
btnCol.onclick = function() { reclamerQuartier(pays, ville, q); };
const btnDem = document.createElement("button");
btnDem.textContent = "🚚 Déménager";
btnDem.onclick = function() { demenagerVers(pays, ville, q); };
tdAct.appendChild(btnCol);
tdAct.appendChild(btnDem);
}
tr.appendChild(tdQ); tr.appendChild(tdEtat); tr.appendChild(tdCamp);
tr.appendChild(tdJoueur); tr.appendChild(tdBande); tr.appendChild(tdAct);
tbody.appendChild(tr);
}
}
function renderTout() {
    if (!gameState) return;
    const ctx = getActiveQuartierContext();
    renderQuartierSelectorUI();
    initMapSelectors();
    renderListeBatiments(ctx.batimentsCivils || [], "list-bat-civils", "civil");
    renderListeBatiments(ctx.batimentsMilitaires || [], "list-bat-militaires", "militaire");
    renderRecherches();
    renderArmee();
    renderDefenses();
    renderCourrier();
    renderCampVisual();
    renderFilesProductionUI();
    renderDeplacementsTable();
    if (typeof renderBandeSection === "function") renderBandeSection();
    if (typeof renderClassementSection === "function") renderClassementSection();
    if (typeof renderPosteCommandement === "function") renderPosteCommandement();
    updateUI();
}

function getRechLevel(id) {
    const r = (gameState.recherches || []).find(function(x) { return x.id === id; });
    return r ? r.niveau : 0;
}

function getBatCivilLevel(id) {
    const ctx = getActiveQuartierContext();
    const liste = ctx ? ctx.batimentsCivils : (gameState.batimentsCivils || []);
    const b = liste.find(function(x) { return x.id === id; });
    return b ? b.niveau : 0;
}

function getBatMilLevel(id) {
const ctx = getActiveQuartierContext();
const liste = ctx ? ctx.batimentsMilitaires : (gameState.batimentsMilitaires || []);
const b = liste.find(function(x) { return x.id === id; });
return b ? b.niveau : 0;
}
function verifierPrerequis(id) {
    const reqs = (typeof arbrePrerequis !== "undefined" && arbrePrerequis[id]) ? arbrePrerequis[id] : [];
    const manquants = [];
    reqs.forEach(function(r) {
        let actuel = 0;
        if (r.type === "civil") actuel = getBatCivilLevel(r.id);
        else if (r.type === "mil") actuel = getBatMilLevel(r.id);
        else if (r.type === "rech") actuel = getRechLevel(r.id);
        else if (r.type === "bande") actuel = (typeof getBatimentBandeNiveau === "function") ? getBatimentBandeNiveau(r.id) : 0;
        if (actuel < r.niv) manquants.push(r.nom + " Niv. " + r.niv);
    });
    return { ok: manquants.length === 0, manquants: manquants };
}
const pillardsParVille = {};
function sauvegarderPillardsCache() {
    try {
        localStorage.setItem("survie2100_pillards_cache", JSON.stringify(pillardsParVille));
    } catch (e) {}
}
try {
    const _savedPillards = JSON.parse(localStorage.getItem("survie2100_pillards_cache") || "null");
    if (_savedPillards && typeof _savedPillards === "object") {
        Object.assign(pillardsParVille, _savedPillards);
    }
} catch (e) {}
const nomsCampsPillards = ["Planque des Rouillés",
 "Avant-poste de Bébert la Masse", "Bunker des Pneus Crevés", "Repaire des Ferrailleurs Fous", "Casse des Rats Mutants", "Barrage de la Clé à Molette"];
const DATE_REF_PILLARDS_MS = new Date(2026, 11, 8, 0, 0, 0, 0).getTime();

function hashPillardSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
}

function getCleJourActuelMinuit() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

function getNbJoursDepuisRefPillards() {
    const d = new Date();
    const minuitAujourdhui = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    return Math.max(0, Math.floor((minuitAujourdhui - DATE_REF_PILLARDS_MS) / 86400000));
}

function construireCampPillardAvecGrade(pays, ville, q, jourOffset) {
    const rChef = hashPillardSeed(pays + "|" + ville + "|" + q + "|chef");
    const rCamp = hashPillardSeed(pays + "|" + ville + "|" + q + "|camp");
    const rGrade = hashPillardSeed(pays + "|" + ville + "|" + q + "|grade");

    let grade = "faiblard";
    let gradeLabel = "Pillard Faiblard";
    let unites = { fous: 5 };
    let defenses = { tour_garde: 1 };
    let ressources = { nourriture: 400, eau: 400, metaux: 750, metauxRares: 75, carburant: 150 };
    let poolRenforts = [
        { cat: "u", id: "fous" },
        { cat: "u", id: "fous" },
        { cat: "u", id: "combattant" },
        { cat: "d", id: "tour_garde" }
    ];

    if (rGrade >= 0.85) {
        grade = "mortel";
        gradeLabel = "Pillard Mortel";
        unites = { fous: 10, buggy: 5, tank: 2 };
        defenses = { tour_garde: 3, bunker_sol: 5 };
        ressources = { nourriture: 3000, eau: 3000, metaux: 5000, metauxRares: 600, carburant: 1200 };
        poolRenforts = [
            { cat: "u", id: "fous" },
            { cat: "u", id: "soldat" },
            { cat: "u", id: "buggy" },
            { cat: "u", id: "tank" },
            { cat: "d", id: "tour_garde" },
            { cat: "d", id: "bunker_sol" },
            { cat: "d", id: "mitrailleuse_toit" }
        ];
    } else if (rGrade >= 0.55) {
        grade = "costaud";
        gradeLabel = "Pillard Costaud";
        unites = { fous: 10, buggy: 2 };
        defenses = { bunker_sol: 1 };
        ressources = { nourriture: 1200, eau: 1200, metaux: 2200, metauxRares: 250, carburant: 450 };
        poolRenforts = [
            { cat: "u", id: "fous" },
            { cat: "u", id: "combattant" },
            { cat: "u", id: "buggy" },
            { cat: "d", id: "tour_garde" },
            { cat: "d", id: "bunker_sol" }
        ];
    }

    const totalRenforts = Math.max(0, jourOffset) * 5;
    for (let k = 0; k < totalRenforts; k++) {
        const rPick = hashPillardSeed(pays + "|" + ville + "|" + q + "|renfort|" + k);
        const choix = poolRenforts[Math.floor(rPick * poolRenforts.length)];
        if (choix.cat === "u") {
            unites[choix.id] = (unites[choix.id] || 0) + 1;
        } else {
            defenses[choix.id] = (defenses[choix.id] || 0) + 1;
        }
    }

    if (jourOffset > 0) {
        const multRessources = Math.pow(1.05, jourOffset);
        ressources.nourriture = Math.round(ressources.nourriture * multRessources);
        ressources.eau = Math.round(ressources.eau * multRessources);
        ressources.metaux = Math.round(ressources.metaux * multRessources);
        ressources.metauxRares = Math.round(ressources.metauxRares * multRessources);
        ressources.carburant = Math.round(ressources.carburant * multRessources);
    }

    return {
        chef: "Chef Pillard #" + (Math.floor(rChef * 90) + 10),
        camp: getItem(nomsCampsPillards, Math.floor(rCamp * nomsCampsPillards.length)),
        grade: grade,
        gradeLabel: gradeLabel,
        estBot: true,
        ressources: ressources,
        unites: unites,
        defenses: defenses
    };
}

function getPillardsPourVille(pays, ville) {
    const cle = pays + "_" + ville;
    const jourCle = getCleJourActuelMinuit();
    const jourOffset = getNbJoursDepuisRefPillards();

    if (!pillardsParVille[cle]) {
        const camps = {};
        for (let q = 1; q <= 20; q++) {
            const rPres = hashPillardSeed(pays + "|" + ville + "|" + q + "|presence");
            if (rPres < 0.15) {
                camps[q] = construireCampPillardAvecGrade(pays, ville, q, jourOffset);
            }
        }
        camps._jourMaj = jourCle;
        pillardsParVille[cle] = camps;
    } else if (pillardsParVille[cle]._jourMaj !== jourCle) {
        const camps = pillardsParVille[cle];
        const now = Date.now();
        Object.keys(camps).forEach(function(qKey) {
            if (qKey === "_jourMaj") return;
            const c = camps[qKey];
            if (!c) return;
            if (c.respawnTimestamp) {
                if (now >= c.respawnTimestamp) {
                    const frais = construireCampPillardAvecGrade(pays, ville, Number(qKey), 0);
                    frais._cycleDebutMs = now;
                    camps[qKey] = frais;
                }
                return;
            }
            const pool = [
                { cat: "u", id: "fous" },
                { cat: "u", id: "combattant" },
                { cat: "u", id: "buggy" },
                { cat: "d", id: "tour_garde" },
                { cat: "d", id: "bunker_sol" }
            ];
            if (c.grade === "mortel") {
                pool.push({ cat: "u", id: "tank" });
                pool.push({ cat: "d", id: "mitrailleuse_toit" });
            }
            for (let k = 0; k < 5; k++) {
                const choix = pool[Math.floor(Math.random() * pool.length)];
                if (choix.cat === "u") c.unites[choix.id] = (c.unites[choix.id] || 0) + 1;
                else c.defenses[choix.id] = (c.defenses[choix.id] || 0) + 1;
            }
            if (c.ressources) {
                c.ressources.nourriture = Math.round(c.ressources.nourriture * 1.05);
                c.ressources.eau = Math.round(c.ressources.eau * 1.05);
                c.ressources.metaux = Math.round(c.ressources.metaux * 1.05);
                c.ressources.metauxRares = Math.round(c.ressources.metauxRares * 1.05);
                c.ressources.carburant = Math.round(c.ressources.carburant * 1.05);
            }
        });
        camps._jourMaj = jourCle;
    }
    return pillardsParVille[cle];
}

function getDisponibilitePays(pays) {
    const villes = europeData[pays] || [];
    const totalQuartiers = villes.length * 20;
    let occupes = 0;
    villes.forEach(function(ville) {
        occupes += Object.keys(getPillardsPourVille(pays, ville)).filter(function(k) { return k !== "_jourMaj"; }).length;
    });
    if (gameState.joueur && gameState.joueur.pays === pays) occupes += 1;
    const libres = totalQuartiers - occupes;
    return { total: totalQuartiers, libres: libres, pourcentageLibre: totalQuartiers > 0 ? Math.round((libres / totalQuartiers) * 100) : 0 };
}
let creationState = { sexe: "H", variantIndex: 1 };
function genererAvatarFallbackSVG(sexe, variant) {
const peaux = ["#f1c27d", "#e0ac69", "#c68642", "#ffdbac", "#8d5524"];
const cheveuxH = ["#3b2f2f", "#78350f", "#1c1917", "#b45309", "#57534e"];
const cheveuxF = ["#7f1d1d", "#3b2f2f", "#d97706", "#1c1917", "#9a3412"];
const peau = getItem(peaux, (variant - 1) % 5);
const poil = getItem(sexe === "H" ? cheveuxH : cheveuxF, (variant - 1) % 5);
const ns = "http:" + "//" + "www.w3.org/2000/svg";
const svgEl = document.createElementNS(ns, "svg");
svgEl.setAttribute("xmlns", ns);
svgEl.setAttribute("viewBox", "0 0 100 100");
const bg = document.createElementNS(ns, "rect"); bg.setAttribute("width", "100"); bg.setAttribute("height", "100"); bg.setAttribute("fill", "#292524"); svgEl.appendChild(bg);
const cercle = document.createElementNS(ns, "circle"); cercle.setAttribute("cx", "50"); cercle.setAttribute("cy", "50"); cercle.setAttribute("r", "44"); cercle.setAttribute("fill", "#44403c"); cercle.setAttribute("stroke", "#f59e0b"); cercle.setAttribute("stroke-width", "3"); svgEl.appendChild(cercle);
const cheveux = document.createElementNS(ns, "path"); cheveux.setAttribute("d", sexe === "F" ? "M22,55 Q20,18 50,18 Q80,18 78,55 L82,82 L18,82 Z" : "M26,42 Q26,18 50,18 Q74,18 74,42 Z"); cheveux.setAttribute("fill", poil); cheveux.setAttribute("stroke", "#000"); cheveux.setAttribute("stroke-width", "3"); svgEl.appendChild(cheveux);
const buste = document.createElementNS(ns, "path"); buste.setAttribute("d", "M25,95 Q25,74 50,74 Q75,74 75,95 Z"); buste.setAttribute("fill", "#78350f"); buste.setAttribute("stroke", "#000"); buste.setAttribute("stroke-width", "3"); svgEl.appendChild(buste);
const tete = document.createElementNS(ns, "ellipse"); tete.setAttribute("cx", "50"); tete.setAttribute("cy", "48"); tete.setAttribute("rx", "21"); tete.setAttribute("ry", "24"); tete.setAttribute("fill", peau); tete.setAttribute("stroke", "#000"); tete.setAttribute("stroke-width", "3"); svgEl.appendChild(tete);
const oeilG = document.createElementNS(ns, "circle"); oeilG.setAttribute("cx", "42"); oeilG.setAttribute("cy", "45"); oeilG.setAttribute("r", "3"); oeilG.setAttribute("fill", "#000"); svgEl.appendChild(oeilG);
const oeilD = document.createElementNS(ns, "circle"); oeilD.setAttribute("cx", "58"); oeilD.setAttribute("cy", "45"); oeilD.setAttribute("r", "3"); oeilD.setAttribute("fill", "#000"); svgEl.appendChild(oeilD);
const bouche = document.createElementNS(ns, "path"); bouche.setAttribute("d", "M43,58 Q50,63 57,57"); bouche.setAttribute("fill", "none"); bouche.setAttribute("stroke", "#000"); bouche.setAttribute("stroke-width", "2.5"); svgEl.appendChild(bouche);
return "data:image/svg+xml;utf8," + encodeURIComponent(new XMLSerializer().serializeToString(svgEl));
}
function getAvatarSource(sexe, variant) {
return "assets/images/" + (sexe === "F" ? "avatar_f_" : "avatar_h_") + variant + ".png";
}
function updateCreationPreview() {
const imgEl = document.getElementById("creation-avatar-preview");
if (!imgEl) return;
imgEl.onerror = function() { this.onerror = null; this.src = genererAvatarFallbackSVG(creationState.sexe, creationState.variantIndex); };
imgEl.src = getAvatarSource(creationState.sexe, creationState.variantIndex);
}
function setCreationSexe(sexe) {
creationState.sexe = sexe;
document.getElementById("btn-sexe-h").classList.toggle("active", sexe === "H");
document.getElementById("btn-sexe-f").classList.toggle("active", sexe === "F");
updateCreationPreview();
}
function randomizePortrait() {
let nouveau = Math.floor(Math.random() * 5) + 1;
if (nouveau === creationState.variantIndex) nouveau = (nouveau % 5) + 1;
creationState.variantIndex = nouveau;
updateCreationPreview();
}
function initCreationModal() {
const selectPays = document.getElementById("creation-pays");
if (!selectPays) return;
selectPays.innerHTML = "";
Object.keys(europeData).forEach(function(pays) {
const dispo = getDisponibilitePays(pays);
const opt = document.createElement("option");
opt.value = pays;
opt.textContent = pays + " (" + dispo.pourcentageLibre + "% libre)";
if (pays === "Belgique") opt.selected = true;
selectPays.appendChild(opt);
});
updateCreationPreview();
updateCreationPaysInfo();
}
function updateCreationPaysInfo() {
const pays = document.getElementById("creation-pays").value;
const infoBox = document.getElementById("pays-dispo-info");
if (!infoBox) return;
const dispo = getDisponibilitePays(pays);
if (dispo.pourcentageLibre > 10) {
infoBox.className = "dispo-box dispo-ok";
infoBox.textContent = "Zone accessible : " + dispo.pourcentageLibre + "% de quartiers libres (" + dispo.libres + " / " + dispo.total + ").";
} else {
infoBox.className = "dispo-box dispo-full";
infoBox.textContent = "Pays saturé (" + dispo.pourcentageLibre + "% libre - minimum 10% requis). Choisissez un autre pays !";
}
}
function validerCreationPersonnage() {
const pseudoInput = document.getElementById("input-pseudo").value.trim();
const paysChoisi = document.getElementById("creation-pays").value;
if (pseudoInput.length < 3) { alert("Veuillez entrer un pseudo d'au moins 3 caractères !"); return; }
const dispo = getDisponibilitePays(paysChoisi);
if (dispo.pourcentageLibre <= 10) { alert("Ce pays n'a plus assez de place (moins de 10% libres). Choisissez un autre pays !"); return; }
const villes = europeData[paysChoisi];
let villeAssignee = getItem(villes, 0);
let quartierAssigne = 1;
for (let essai = 0; essai < 100; essai++) {
const v = getItem(villes, Math.floor(Math.random() * villes.length));
const q = Math.floor(Math.random() * 20) + 1;
if (!getPillardsPourVille(paysChoisi, v)[q]) { villeAssignee = v; quartierAssigne = q; break; }
}
gameState.joueur = { pseudo: pseudoInput, sexe: creationState.sexe, avatarVariant: creationState.variantIndex, pays: paysChoisi, ville: villeAssignee, quartier: quartierAssigne, nomCamp: "" };
gameState.protectionFinTimestamp = Date.now() + (3 * 24 * 3600 * 1000);
activeColonyId = "main";
if (currentAccountEmail) {
const accounts = getAllAccounts();
if (accounts[currentAccountEmail]) {
accounts[currentAccountEmail].personnageCree = true;
accounts[currentAccountEmail].gameState = gameState;
saveAllAccounts(accounts);
}
}
appliquerProfilJoueurUI();
renderTout();
document.getElementById("creation-modal").classList.add("hidden");
}
function appliquerProfilJoueurUI() {
activeColonyId = "main";
const j = gameState.joueur;
document.getElementById("player-name").textContent = j.pseudo;
document.getElementById("player-sexe-badge").textContent = (j.sexe === "F") ? "Femme" : "Homme";
document.getElementById("player-location").textContent = j.pays + " - " + j.ville + " - Quartier #" + j.quartier;
const avatarImg = document.getElementById("player-avatar-img");
avatarImg.onerror = function() { this.onerror = null; this.src = genererAvatarFallbackSVG(j.sexe, j.avatarVariant); };
avatarImg.src = getAvatarSource(j.sexe, j.avatarVariant);
const selectPays = document.getElementById("select-pays");
if (selectPays) {
selectPays.value = j.pays;
onPaysChange();
const selectVille = document.getElementById("select-ville");
if (selectVille) { selectVille.value = j.ville; updateMap(); }
}
}
function getProductionBatimentHoraire(bat) {
    if (!bat || bat.niveau <= 0) return 0;
    return Math.round(bat.valeurEffet * bat.niveau * Math.pow(1.1, bat.niveau));
}

const CONSO_NOURRITURE_UNITES = {
    fous: 1,
    espion: 1,
    combattant: 2,
    soldat: 2,
    artilleur: 3,
    buggy: 2,
    camion: 3,
    helicoptere: 4,
    tank: 5,
    convoi_exceptionnel: 100,
    zeppelin: 15
};

function getConsommationNourritureUnitaire(id) {
    return (typeof CONSO_NOURRITURE_UNITES[id] === "number") ? CONSO_NOURRITURE_UNITES[id] : 0;
}

function getConsommationNourritureUnitesZone(zone) {
    const z = zone || getActiveQuartierContext();
    if (!z) return 0;
    let conso = 0;
    (z.unitesSol || []).forEach(function(u) {
        const q = Math.max(0, Number(u.quantite) || 0);
        if (q > 0) conso += q * getConsommationNourritureUnitaire(u.id);
    });
    (z.vehicules || []).forEach(function(v) {
        const q = Math.max(0, Number(v.quantite) || 0);
        if (q > 0) conso += q * getConsommationNourritureUnitaire(v.id);
    });
    return conso;
}

function renderYieldTable() {
    const tbody = document.getElementById("yield-table-body");
    const ctx = getActiveQuartierContext();
    if (!tbody || !ctx) return;
    const listeRessources = [
        { key: "nourriture", label: "Nourriture" },
        { key: "eau", label: "Eau" },
        { key: "metaux", label: "Métaux" },
        { key: "metauxRares", label: "Métaux rares" },
        { key: "carburant", label: "Carburant" }
    ];
    const bonusBandeProd = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0;
    const consoNourrH = getConsommationNourritureUnitesZone(ctx);
    const consoRenf = (typeof getConsommationRenfortsHoraire === "function") ? getConsommationRenfortsHoraire(ctx) : { eau: 0, carburant: 0 };

    tbody.innerHTML = "";
    listeRessources.forEach(function(res) {
        const baseH = ctx.productionBaseHoraire[res.key] || 0;
        let batH = 0;
        ctx.batimentsCivils.forEach(function(bat) {
            if (bat.niveau > 0 && bat.typeEffet === "prod_" + res.key) batH += getProductionBatimentHoraire(bat);
        });
        const bonusPct = getBonusRechRessource(res.key);
        const brutH = (baseH + batH) * (1 + (bonusPct + bonusBandeProd) / 100);
        let consoH = 0;
        if (res.key === "nourriture") consoH = consoNourrH;
        else if (res.key === "eau") consoH = consoRenf.eau || 0;
        else if (res.key === "carburant") consoH = consoRenf.carburant || 0;

        const totalH = Math.round((brutH - consoH) * 10) / 10;
        const totalJ = Math.round(totalH * 24);

        const tr = document.createElement("tr");
        const tdNom = document.createElement("td"); tdNom.textContent = res.label;
        const tdBase = document.createElement("td"); tdBase.textContent = "+" + baseH + " / h";
        const tdBat = document.createElement("td"); tdBat.textContent = "+" + batH + " / h";
        const tdRech = document.createElement("td"); tdRech.textContent = "+" + (bonusPct + bonusBandeProd) + " %";
        const tdConso = document.createElement("td");
        tdConso.textContent = consoH > 0 ? ("-" + consoH + " / h") : "0 / h";
        if (consoH > 0) tdConso.style.color = "#f87171";

        const tdTotH = document.createElement("td");
        tdTotH.className = "yield-total";
        tdTotH.textContent = (totalH >= 0 ? "+" : "") + totalH + " / h";
        if (totalH < 0) tdTotH.style.color = "#f87171";

        const tdTotJ = document.createElement("td");
        tdTotJ.className = "yield-total";
        tdTotJ.textContent = (totalJ >= 0 ? "+" : "") + totalJ + " / jour";
        if (totalJ < 0) tdTotJ.style.color = "#f87171";

        tr.appendChild(tdNom); tr.appendChild(tdBase); tr.appendChild(tdBat); tr.appendChild(tdRech); tr.appendChild(tdConso); tr.appendChild(tdTotH); tr.appendChild(tdTotJ);
        tbody.appendChild(tr);
    });
}
function getMaxFileBatiments() {
    const bonusBande = (typeof getBatimentBandeNiveau === "function") ? getBatimentBandeNiveau("chantier_logistique") : 0;
    return 1 + Math.floor(getRechLevel("rech_planification") / 2) + bonusBande;
}
function getMaxColoniesJoueur() {
    return 2 + getRechLevel("rech_colonisation");
}
function getNiveauPlanifieBatiment(categorie, id) {
const ctx = getActiveQuartierContext();
const liste = (categorie === "civil") ? ctx.batimentsCivils : ctx.batimentsMilitaires;
const bat = liste.find(function(b) { return b.id === id; });
const baseNiv = bat ? bat.niveau : 0;
const enFile = (ctx.filesProduction && Array.isArray(ctx.filesProduction.batiments))
? ctx.filesProduction.batiments.filter(function(x) { return x.categorie === categorie && x.id === id; }).length
: 0;
return baseNiv + enFile;
}
function getCoutEauBatiment(bat) {
    if (!bat) return 0;
    if (bat.typeEffet === "prod_eau") return 0;
    const id = (bat.id || "").toLowerCase();
    let baseEau = 40;
    if (id.indexOf("nucleaire") !== -1) {
        baseEau = 1500;
    } else if (id.indexOf("raffinerie") !== -1 || id.indexOf("petrole") !== -1 || id.indexOf("eolien") !== -1 || id.indexOf("solaire") !== -1 || id === "bunker" || id.indexOf("silo") !== -1 || id.indexOf("missile") !== -1) {
        baseEau = 300;
    } else if (id === "qg") {
        baseEau = 50;
    } else if (id === "grue" || id.indexOf("fonderie") !== -1 || id.indexOf("detecteur") !== -1 || id === "hangars" || id === "muraille") {
        baseEau = 120;
    }
    const mult = bat.multCout || 1.6;
    let cout = baseEau;
    for (let i = 0; i < (bat.niveau || 0); i++) {
        cout = Math.floor(cout * mult);
    }
    return cout;
}
function getFacteurImportanceBatiment(bat) {
    if (!bat) return 1.0;
    const id = (bat.id || "").toLowerCase();
    if (id.indexOf("nucleaire") !== -1) return 1.6;
    if (id === "bunker" || id === "hangars") return 1.55;
    if (id === "bibliotheque" || id === "marche") return 1.5;
    if (id.indexOf("abattoir") !== -1 || id.indexOf("epuration") !== -1) return 1.35;
    if (id === "qg" || id === "grue" || id === "caserne" || id.indexOf("mine") !== -1 || id === "muraille" || id.indexOf("pompe") !== -1) return 1.3;
    if (id.indexOf("eolien") !== -1 || id.indexOf("solaire") !== -1 || id === "tour_observation") return 1.25;
    if (id.indexOf("dortoir") !== -1 || id.indexOf("abri") !== -1) return 1.15;
    return 1.0;
}

function getDureeBatimentSec(bat, categorie) {
    const coutTotal = (bat.coutMetaux || 0) + (bat.coutMetauxRares || 0) * 2;
    const facteurImp = getFacteurImportanceBatiment(bat);
    const baseSec = Math.max(25, Math.round((coutTotal / 3.5) * facteurImp));
    if (categorie === "civil") {
        const grueLvl = getBatCivilLevel("grue");
        return Math.max(10, Math.round(baseSec * Math.pow(0.75, grueLvl)));
    }
    return baseSec;
}

function getDureeUnitaireSec(type, item, refObj) {
    const src = refObj || item || {};
    const coutTotal = (src.coutMetaux || 0) + (src.coutMetauxRares || 0) * 2 + (src.coutNourriture || 0) * 0.8 + (src.coutCarburant || 0) * 1.5;
    const baseSec = Math.max(60, Math.round(coutTotal / 2.2));
    if (type === "sol") {
        const centreLvl = getBatMilLevel("centre_entrainement");
        const engageLvl = getRechLevel("rech_engage");
        return Math.max(10, Math.round(baseSec * Math.pow(0.9, centreLvl + engageLvl)));
    }
    if (type === "vehicule") {
        const hangarsLvl = getBatMilLevel("hangars");
        const travailLvl = getRechLevel("rech_travail");
        return Math.max(15, Math.round(baseSec * Math.pow(0.9, hangarsLvl + travailLvl)));
    }
    if (type === "defense") {
        const bunkerLvl = getBatMilLevel("bunker");
        return Math.max(15, Math.round(baseSec * Math.pow(0.9, bunkerLvl)));
    }
    return baseSec;
}

function getFacteurImportanceRecherche(rech) {
    if (!rech) return 1.0;
    const id = (rech.id || "").toLowerCase();
    const nom = (rech.nom || "").toLowerCase();
    if (id === "rech_colonisation") return 4.5;
    if (id.indexOf("terrain") !== -1 || nom.indexOf("terrain") !== -1 ||
        id.indexOf("file") !== -1 || nom.indexOf("file") !== -1 || id.indexOf("chantier") !== -1 ||
        id.indexOf("colon") !== -1 || nom.indexOf("colon") !== -1 || id.indexOf("expansion") !== -1) {
        return 2.2;
    }
    if (id.indexOf("espion") !== -1 || nom.indexOf("espion") !== -1 ||
        id.indexOf("fret") !== -1 || id.indexOf("logist") !== -1 || id.indexOf("tactique") !== -1) {
        return 1.6;
    }
    if (id === "rech_tir" || id === "rech_muscu" || id === "rech_athletisme" ||
        id === "rech_munitions" || id === "rech_blindage" || id === "rech_salle_mun") {
        return 1.3;
    }
    return 1.0;
}

function getDureeRechercheSec(rech) {
    const coutTotal = (rech.coutMetaux || 0) + (rech.coutMetauxRares || 0) * 2;
    const facteurImp = getFacteurImportanceRecherche(rech);
    const baseSec = Math.max(45, Math.round((coutTotal / 3.0) * facteurImp));
    const biblioLvl = getBatCivilLevel("bibliotheque");
    return Math.max(15, Math.round(baseSec * Math.pow(0.9, biblioLvl)));
}
function traiterFilesPourZone(zone, now) {
if (!zone.filesProduction) zone.filesProduction = { batiments: [], armee: null, defense: null };
const fp = zone.filesProduction;
let modifie = false;
while (Array.isArray(fp.batiments) && fp.batiments.length > 0 && now >= fp.batiments[0].finTimestamp) {
    const actif = fp.batiments[0];
    const ancienFin = actif.finTimestamp;
    const liste = (actif.categorie === "civil") ? zone.batimentsCivils : zone.batimentsMilitaires;
    const bat = liste.find(function(b) { return b.id === actif.id; });
    if (bat) {
        bat.niveau++;
        const mult = bat.multCout || 1.6;
        bat.coutMetaux = Math.floor(bat.coutMetaux * mult);
        if (bat.coutMetauxRares > 0) bat.coutMetauxRares = Math.ceil(bat.coutMetauxRares * (mult - 0.1));
    }
    fp.batiments.shift();
    if (fp.batiments.length > 0) {
        fp.batiments[0].debutTimestamp = ancienFin;
        fp.batiments[0].finTimestamp = ancienFin + (fp.batiments[0].dureeSec * 1000);
    }
    modifie = true;
}
if (fp.armee) {
while (fp.armee && now >= fp.armee.finUniteTimestamp) {
const liste = (fp.armee.type === "sol") ? zone.unitesSol : zone.vehicules;
const obj = liste.find(function(x) { return x.id === fp.armee.id; });
if (obj) obj.quantite += 1;
enregistrerStat7Jours("armee", 1);
fp.armee.restants -= 1;
modifie = true;
if (fp.armee.restants <= 0) {
fp.armee = null;
} else {
fp.armee.finUniteTimestamp += fp.armee.dureeUniteSec * 1000;
}
}
}
if (fp.defense) {
while (fp.defense && now >= fp.defense.finUniteTimestamp) {
const defObj = zone.defenses.find(function(x) { return x.id === fp.defense.id; });
if (defObj) defObj.quantite += 1;
enregistrerStat7Jours("defenses", 1);
fp.defense.restants -= 1;
modifie = true;
if (fp.defense.restants <= 0) {
fp.defense = null;
} else {
fp.defense.finUniteTimestamp += fp.defense.dureeUniteSec * 1000;
}
}
}
return modifie;
}
function traiterFilesProductionTempsReel() {
if (!gameState.filesProduction) gameState.filesProduction = { batiments: [], recherche: null, armee: null, defense: null };
const now = Date.now();
let modifie = traiterFilesPourZone(gameState, now);
(gameState.colonies || []).forEach(function(col) {
if (traiterFilesPourZone(col, now)) modifie = true;
});
const fp = gameState.filesProduction;
if (fp.recherche && now >= fp.recherche.finTimestamp) {
const rech = gameState.recherches.find(function(r) { return r.id === fp.recherche.id; });
if (rech) {
rech.niveau++;
enregistrerStat7Jours("recherches", 1);
const multM = (rech.id === "rech_colonisation") ? 2.25 : 1.65;
const multR = (rech.id === "rech_colonisation") ? 2.15 : 1.55;
rech.coutMetaux = Math.floor(rech.coutMetaux * multM);
rech.coutMetauxRares = Math.ceil(rech.coutMetauxRares * multR);
}
fp.recherche = null;
if (Array.isArray(fp.fileRecherches) && fp.fileRecherches.length > 0) {
    const suiv = fp.fileRecherches.shift();
    suiv.debutTimestamp = now;
    suiv.finTimestamp = now + ((suiv.dureeSec || 60) * 1000);
    fp.recherche = suiv;
}
modifie = true;
}
if (modifie) {
saveCurrentPlayerState();
renderTout();
} else {
renderFilesProductionUI();
}
}
function annulerChantierBatiment(idx) {
const ctx = getActiveQuartierContext();
const fp = ctx.filesProduction;
if (!fp || !fp.batiments[idx]) return;
const item = fp.batiments[idx];
ctx.ressources.metaux += item.coutMetaux;
ctx.ressources.metauxRares += item.coutMetauxRares;
if (item.coutEau > 0) ctx.ressources.eau += item.coutEau;
fp.batiments.splice(idx, 1);
if (idx === 0 && fp.batiments.length > 0) {
const now = Date.now();
fp.batiments[0].debutTimestamp = now;
fp.batiments[0].finTimestamp = now + (fp.batiments[0].dureeSec * 1000);
}
saveCurrentPlayerState();
renderTout();
}
function annulerRechercheEnCours() {
const ctx = getActiveQuartierContext();
const fp = gameState.filesProduction;
if (!fp || !fp.recherche) return;
ctx.ressources.metaux += fp.recherche.coutMetaux;
ctx.ressources.metauxRares += fp.recherche.coutMetauxRares;
fp.recherche = null;
saveCurrentPlayerState();
renderTout();
}
function renderFilesProductionUI() {
const ctx = getActiveQuartierContext();
const fpZone = ctx.filesProduction || { batiments: [], armee: null, defense: null };
const rechGlobale = (gameState.filesProduction && gameState.filesProduction.recherche) ? gameState.filesProduction.recherche : null;
const now = Date.now();
const maxFile = getMaxFileBatiments();
const capCiv = document.getElementById("build-queue-cap-civ");
const capMil = document.getElementById("build-queue-cap-mil");
if (capCiv) capCiv.textContent = fpZone.batiments.length + " / " + maxFile;
if (capMil) capMil.textContent = fpZone.batiments.length + " / " + maxFile;
function remplirChantierBat(contId) {
const cont = document.getElementById(contId);
if (!cont) return;
cont.innerHTML = "";
if (fpZone.batiments.length === 0) return;
const box = document.createElement("div");
box.className = "logistics-summary";
const titre = document.createElement("strong");
titre.style.color = "#fbbf24";
titre.textContent = "Chantier Bâtiments (" + fpZone.batiments.length + " / " + maxFile + ") :";
box.appendChild(titre);
fpZone.batiments.forEach(function(b, i) {
const reste = (i === 0)
? formatDureeSecondes(Math.ceil((b.finTimestamp - now) / 1000))
: ("En attente (" + formatDureeSecondes(b.dureeSec) + ")");
const row = document.createElement("div");
row.style.cssText = "display:flex;justify-content:space-between;align-items:center;";
const span = document.createElement("span");
span.appendChild(document.createTextNode((i + 1) + ". " + b.nom + " -> Niv. " + b.cibleNiv + " : "));
const st = document.createElement("strong");
st.textContent = reste;
span.appendChild(st);
const btnCancel = document.createElement("button");
btnCancel.type = "button";
btnCancel.textContent = "Annuler";
btnCancel.style.cssText = "padding:3px 8px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;";
btnCancel.onclick = function() { annulerChantierBatiment(i); };
row.appendChild(span);
row.appendChild(btnCancel);
box.appendChild(row);
});
cont.appendChild(box);
}
remplirChantierBat("queue-box-civils");
remplirChantierBat("queue-box-militaires");
const qRech = document.getElementById("queue-box-recherche");
if (qRech) {
qRech.innerHTML = "";
if (rechGlobale) {
const resteR = formatDureeSecondes(Math.ceil((rechGlobale.finTimestamp - now) / 1000));
const boxR = document.createElement("div");
boxR.className = "logistics-summary";
const rowR = document.createElement("div");
rowR.style.cssText = "display:flex;justify-content:space-between;align-items:center;";
const spanR = document.createElement("span");
spanR.appendChild(document.createTextNode("Recherche en cours : "));
const stNom = document.createElement("strong");
stNom.style.color = "#fbbf24";
stNom.textContent = rechGlobale.nom + " (Niv. " + rechGlobale.cibleNiv + ")";
spanR.appendChild(stNom);
spanR.appendChild(document.createTextNode(" — Temps restant : "));
const stT = document.createElement("strong");
stT.textContent = resteR;
spanR.appendChild(stT);
const btnCancelR = document.createElement("button");
btnCancelR.type = "button";
btnCancelR.textContent = "Annuler";
btnCancelR.style.cssText = "padding:3px 8px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;";
btnCancelR.onclick = annulerRechercheEnCours;
rowR.appendChild(spanR);
rowR.appendChild(btnCancelR);
boxR.appendChild(rowR);
qRech.appendChild(boxR);
}
}
const qArmee = document.getElementById("queue-box-usine-armee");
if (qArmee) {
qArmee.innerHTML = "";
if (fpZone.armee) {
const resteU = formatDureeSecondes(Math.ceil((fpZone.armee.finUniteTimestamp - now) / 1000));
const resteTot = formatDureeSecondes(Math.ceil((fpZone.armee.finUniteTimestamp - now) / 1000) + (fpZone.armee.restants - 1) * fpZone.armee.dureeUniteSec);
const boxA = document.createElement("div");
boxA.className = "logistics-summary";
const tA = document.createElement("strong");
tA.style.color = "#fbbf24";
tA.textContent = "Recrutement / Assemblage en cours : " + fpZone.armee.nom + " (" + fpZone.armee.restants + " restant(s))";
const sA = document.createElement("span");
sA.appendChild(document.createTextNode("Prochaine unité dans : "));
const st1 = document.createElement("strong"); st1.textContent = resteU; sA.appendChild(st1);
sA.appendChild(document.createTextNode(" | Fin complète du lot : "));
const st2 = document.createElement("strong"); st2.textContent = resteTot; sA.appendChild(st2);
boxA.appendChild(tA);
boxA.appendChild(sA);
qArmee.appendChild(boxA);
}
}
const qDef = document.getElementById("queue-box-usine-def");
if (qDef) {
qDef.innerHTML = "";
if (fpZone.defense) {
const resteD = formatDureeSecondes(Math.ceil((fpZone.defense.finUniteTimestamp - now) / 1000));
const resteTotD = formatDureeSecondes(Math.ceil((fpZone.defense.finUniteTimestamp - now) / 1000) + (fpZone.defense.restants - 1) * fpZone.defense.dureeUniteSec);
const boxD = document.createElement("div");
boxD.className = "logistics-summary";
const tD = document.createElement("strong");
tD.style.color = "#fbbf24";
tD.textContent = "Construction Défense en cours : " + fpZone.defense.nom + " (" + fpZone.defense.restants + " restante(s))";
const sD = document.createElement("span");
sD.appendChild(document.createTextNode("Prochaine défense dans : "));
const st1 = document.createElement("strong"); st1.textContent = resteD; sD.appendChild(st1);
sD.appendChild(document.createTextNode(" | Fin complète du lot : "));
const st2 = document.createElement("strong"); st2.textContent = resteTotD; sD.appendChild(st2);
boxD.appendChild(tD);
boxD.appendChild(sD);
qDef.appendChild(boxD);
}
}
const ovBox = document.getElementById("overview-queues-box");
if (ovBox) {
ovBox.innerHTML = "";
let nbActifs = 0;
function addOverviewLine(prefixe, gras, fin) {
if (nbActifs > 0) ovBox.appendChild(document.createElement("br"));
ovBox.appendChild(document.createTextNode(prefixe));
const st = document.createElement("strong");
st.textContent = gras;
ovBox.appendChild(st);
ovBox.appendChild(document.createTextNode(fin));
nbActifs++;
}
if (fpZone.batiments.length > 0) {
const b0 = fpZone.batiments[0];
addOverviewLine(
"• Chantier Bâtiments (" + fpZone.batiments.length + "/" + maxFile + ") : ",
b0.nom + " Niv. " + b0.cibleNiv,
" (" + formatDureeSecondes(Math.ceil((b0.finTimestamp - now) / 1000)) + ")"
);
}
if (rechGlobale) {
addOverviewLine(
"• Laboratoire : ",
rechGlobale.nom + " Niv. " + rechGlobale.cibleNiv,
" (" + formatDureeSecondes(Math.ceil((rechGlobale.finTimestamp - now) / 1000)) + ")"
);
}
if (fpZone.armee) {
addOverviewLine(
"• Armée : ",
fpZone.armee.nom,
" (" + fpZone.armee.restants + " restant(s) — prochaine dans " + formatDureeSecondes(Math.ceil((fpZone.armee.finUniteTimestamp - now) / 1000)) + ")"
);
}
if (fpZone.defense) {
addOverviewLine(
"• Défenses : ",
fpZone.defense.nom,
" (" + fpZone.defense.restants + " restante(s) — prochaine dans " + formatDureeSecondes(Math.ceil((fpZone.defense.finUniteTimestamp - now) / 1000)) + ")"
);
}
if (nbActifs === 0) {
const vide = document.createElement("span");
vide.style.color = "#a8a29e";
vide.textContent = "Aucune construction, recherche ou production en cours sur ce quartier.";
ovBox.appendChild(vide);
}
}
document.querySelectorAll(".bat-live-timer").forEach(function(el) {
const cat = el.getAttribute("data-cat");
const id = el.getAttribute("data-id");
const item = (fpZone.batiments || []).find(function(x) { return x.categorie === cat && x.id === id; });
if (!item) { el.style.display = "none"; return; }
if (item.finTimestamp > 0) {
const resteSec = Math.max(0, Math.ceil((item.finTimestamp - now) / 1000));
const heureFin = new Date(item.finTimestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
el.textContent = "⏳ Niv. " + item.cibleNiv + " atteint dans " + formatDureeSecondes(resteSec) + " (à " + heureFin + ")";
} else {
el.textContent = "🕒 En file d'attente -> Niv. " + item.cibleNiv + " (durée : " + formatDureeSecondes(item.dureeSec) + ")";
}
});
const timerRechEl = document.getElementById("rech-card-live-timer");
if (timerRechEl && rechGlobale) {
const resteSecR = Math.max(0, Math.ceil((rechGlobale.finTimestamp - now) / 1000));
const heureFinR = new Date(rechGlobale.finTimestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
timerRechEl.textContent = "⏳ Niv. " + rechGlobale.cibleNiv + " atteint dans " + formatDureeSecondes(resteSecR) + " (à " + heureFinR + ")";
}
}
function estQuartierLibrePourColonisation(pays, ville, quartier) {
const j = gameState.joueur;
if (j && j.pays === pays && j.ville === ville && Number(j.quartier) === Number(quartier)) return false;
if ((gameState.colonies || []).some(function(c) { return c.pays === pays && c.ville === ville && Number(c.quartier) === Number(quartier); })) return false;
const campsPillards = getPillardsPourVille(pays, ville);
if (campsPillards && campsPillards[quartier]) return false;
const allAccounts = getAllAccounts();
const monMail = (currentAccountEmail || "").trim().toLowerCase();
const prisParAutre = Object.keys(allAccounts).some(function(email) {
if (email.trim().toLowerCase() === monMail) return false;
const acc = allAccounts[email];
if (!acc || !acc.gameState || !acc.gameState.joueur) return false;
const st = acc.gameState;
if (st.joueur.pays === pays && st.joueur.ville === ville && Number(st.joueur.quartier) === Number(quartier)) return true;
return (st.colonies || []).some(function(c) { return c.pays === pays && c.ville === ville && Number(c.quartier) === Number(quartier); });
});
return !prisParAutre;
}
let pendingCivilMove = null;
function ouvrirMoveModal(type, pays, ville, quartier) {
if (getTempsRestantPenalite10H()) { alert("Action impossible pendant la pénalité d'installation de 10 heures !"); return; }
const ctx = getActiveQuartierContext();
if (type === "reclamer") {
    const maxCol = getMaxColoniesJoueur();
    const nbActuelles = (gameState.colonies || new Array()).length;
    const nbEnRoute = (gameState.deplacementsEnCours || new Array()).filter(function(d) { return d.type === "reclamer"; }).length;
    if (nbActuelles + nbEnRoute >= maxCol) {
        alert("Limite de colonies atteinte (" + (nbActuelles + nbEnRoute) + " / " + maxCol + ") !\nAméliorez la recherche « Souveraineté Territoriale » pour débloquer +1 colonie supplémentaire par niveau.");
        return;
    }
        const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
    if (!convoi || convoi.quantite <= 0) { alert("Aucun Convoi exceptionnel disponible sur ce quartier !"); return; }
} else if (type === "demenager") {
if (!ctx.estPrincipal) { alert("Le déménagement principal ne peut être lancé que depuis votre QG Principal."); return; }
const limiteMois = getInfosDemenagementMensuel();
if (!limiteMois.autorise) { alert("Limite atteinte : 1 seul déménagement par mois (prochain dans " + limiteMois.joursRestants + " jour(s))."); return; }
if (pays !== gameState.joueur.pays && getDisponibilitePays(pays).pourcentageLibre <= 10) { alert("Ce pays a moins de 10% de places libres !"); return; }
}
pendingCivilMove = { type: type, pays: pays, ville: ville, quartier: quartier };
document.getElementById("move-modal-title").textContent = (type === "reclamer") ? "Expédition de Colonisation (Convoi exceptionnel)" : "Planifier un Déménagement";
document.getElementById("move-modal-desc").textContent = "Départ : " + ctx.ville + " #" + ctx.quartier + " -> Destination : " + pays + " - " + ville + " (Quartier #" + quartier + ")";
document.getElementById("move-speed-pct").value = "100";
recalculerLogistiqueDeplacementCivil();
document.getElementById("move-modal").classList.remove("hidden");
}
function fermerMoveModal() {
pendingCivilMove = null;
document.getElementById("move-modal").classList.add("hidden");
}
function recalculerLogistiqueDeplacementCivil() {
if (!pendingCivilMove) return null;
const ctx = getActiveQuartierContext();
const speedPct = parseInt(document.getElementById("move-speed-pct").value, 10) || 100;
const dist = getFacteurDistance({ pays: pendingCivilMove.pays, ville: pendingCivilMove.ville, quartier: pendingCivilMove.quartier });
const bonusVitVeh = 1 + getRechLevel("rech_salle_mun") * 0.2;
let vitBase = 35, consoBase = 120;
if (pendingCivilMove.type === "reclamer") {
const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
vitBase = convoi ? convoi.vitesse : 35;
consoBase = convoi ? convoi.consoCarburant : 120;
} else {
vitBase = 40;
consoBase = getCoutDemenagement(pendingCivilMove.pays, pendingCivilMove.ville);
}
const vitEffective = Math.max(1, Math.round(vitBase * bonusVitVeh * (speedPct / 100)));
const distTemps = getDistanceTrajetUnites(pendingCivilMove);
const tempsAllerSec = Math.max(12, Math.round(distTemps / vitEffective));
const fuelReq = Math.ceil(consoBase * (pendingCivilMove.type === "reclamer" ? dist : 1) * (0.4 + 0.6 * Math.pow(speedPct / 100, 1.6)));
document.getElementById("move-logi-vitesse").textContent = "Vitesse effective : " + vitEffective + " (" + speedPct + " %)";
document.getElementById("move-logi-temps").textContent = "Temps de trajet (Aller simple) : " + formatDureeSecondes(tempsAllerSec);
document.getElementById("move-logi-fuel").textContent = "Carburant requis : " + fuelReq + " Carburant";
return { speedPct: speedPct, vitEffective: vitEffective, tempsAllerSec: tempsAllerSec, fuelReq: fuelReq };
}
function confirmerDeplacementCivil() {
if (!pendingCivilMove) return;
const ctx = getActiveQuartierContext();
const logi = recalculerLogistiqueDeplacementCivil();
if (ctx.ressources.carburant < logi.fuelReq) { alert("Pas assez de Carburant (" + logi.fuelReq + " requis) !"); return; }
if (pendingCivilMove.type === "reclamer") {
const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
if (!convoi || convoi.quantite <= 0) { alert("Aucun Convoi exceptionnel disponible !"); return; }
convoi.quantite -= 1;
}
ctx.ressources.carburant -= logi.fuelReq;
const now = Date.now();
gameState.deplacementsEnCours.push({
id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
type: pendingCivilMove.type,
labelMission: pendingCivilMove.type === "reclamer" ? "Colonisation (Convoi)" : "Déménagement",
phase: "Aller",
origineZoneId: ctx.id,
origine: ctx.ville + " #" + ctx.quartier,
destination: pendingCivilMove.ville + " #" + pendingCivilMove.quartier + " (" + pendingCivilMove.pays + ")",
cible: { pays: pendingCivilMove.pays, ville: pendingCivilMove.ville, quartier: pendingCivilMove.quartier },
speedPct: logi.speedPct,
fuel: logi.fuelReq,
dureeAllerMs: logi.tempsAllerSec * 1000,
debutTimestamp: now,
arriveeTimestamp: now + (logi.tempsAllerSec * 1000),
retourTimestamp: now + (logi.tempsAllerSec * 2000),
resoluAller: false
});
fermerMoveModal();
saveCurrentPlayerState();
renderTout();
}
function reclamerQuartier(pays, ville, quartier) { ouvrirMoveModal("reclamer", pays, ville, quartier); }
function demenagerVers(nouveauPays, nouvelleVille, nouveauQuartier) { ouvrirMoveModal("demenager", nouveauPays, nouvelleVille, nouveauQuartier); }
function getCoutDemenagement(nouveauPays, nouvelleVille) {
const j = gameState.joueur;
if (nouveauPays !== j.pays) return 2000;
if (nouvelleVille !== j.ville) return 300;
return 50;
}
function getInfosDemenagementMensuel() {
const dernier = gameState.demenagement.dernierDemenagementTimestamp;
if (dernier === 0) return { autorise: true, joursRestants: 0 };
const trenteJoursMs = 30 * 24 * 3600 * 1000;
const ecoule = Date.now() - dernier;
if (ecoule >= trenteJoursMs) return { autorise: true, joursRestants: 0 };
return { autorise: false, joursRestants: Math.ceil((trenteJoursMs - ecoule) / (24 * 3600 * 1000)) };
}
function getTempsRestantPenalite10H() {
const fin = gameState.demenagement.finPenaliteTimestamp;
const resteMs = fin - Date.now();
if (resteMs <= 0) return null;
const totalSec = Math.floor(resteMs / 1000);
const h = Math.floor(totalSec / 3600);
const m = Math.floor((totalSec % 3600) / 60);
const s = totalSec % 60;
return (h < 10 ? "0" + h : h) + "h " + (m < 10 ? "0" + m : m) + "m " + (s < 10 ? "0" + s : s) + "s";
}
function showSection(sectionId, btnElement) {
if (sectionId !== "courrier") {
destinatairePonctuelCarte = null;
const selMail = document.getElementById("mail-to-select");
if (selMail) selMail.innerHTML = "";
if (typeof switchMailTab === "function") switchMailTab("rapports");
}
document.querySelectorAll(".game-section").forEach(function(sec) { sec.classList.remove("active"); });
document.querySelectorAll(".nav-btn").forEach(function(btn) { btn.classList.remove("active"); });
const target = document.getElementById(sectionId);
if (target) target.classList.add("active");
if (btnElement) btnElement.classList.add("active");
if (sectionId === "poste-commandement") renderPosteCommandement();
if (sectionId === "marche") recalculerMarche();
if (sectionId === "carte") {
if (typeof cloudPullAll === "function") cloudPullAll();
updateMap();
}
if (sectionId === "courrier") { renderCourrier(); remplirDestinatairesCourrier(); }
if (sectionId === "bande" && typeof renderBandeSection === "function") renderBandeSection();
if (sectionId === "classement") {
    if (typeof cloudPullAll === "function") cloudPullAll({ forcer: true, inclureProfils: true });
    if (typeof renderClassementSection === "function") renderClassementSection();
}
}
function toggleMusic() {
const audio = document.getElementById("bg-music");
const btn = document.getElementById("btn-music");
if (audio.paused) { audio.play(); btn.textContent = "Musique ON"; }
else { audio.pause(); btn.textContent = "Musique OFF"; }
}
function getStatsGlobales() {
    const ctx = getActiveQuartierContext();
    const qgLvl = getBatCivilLevel("qg");
    const bonusTerrainPct = getRechLevel("rech_baliser") * 20;
    const terrainMax = Math.floor((ctx.ressources.terrainBase + (qgLvl * 15)) * (1 + bonusTerrainPct / 100));
    let terrainUsed = 0;
    const bonusEnergiePct = getRechLevel("rech_courant") * 10;
    let energieProdBase = ctx.ressources.energieBase;
    let energieUsed = 0;
    let civilsMaxBase = ctx.ressources.capCivileBase;
    let civilsUsed = 0;
    let capMilitaireMaxBase = ctx.ressources.capMilitaireBase || 30;
    let capMilitaireUsed = 0;
    ctx.batimentsCivils.concat(ctx.batimentsMilitaires).forEach(function(bat) {
        if (bat.niveau > 0) {
            terrainUsed += (bat.coutTerrain || 0) * bat.niveau;
            energieUsed += (bat.coutEnergie || 0) * bat.niveau;
            civilsUsed += (bat.coutCivils || 0) * bat.niveau;
            if (bat.typeEffet === "capCivile") civilsMaxBase += bat.valeurEffet * bat.niveau;
            if (bat.typeEffet === "energieProd") energieProdBase += bat.valeurEffet * bat.niveau;
            if (bat.typeEffet === "capMilitaire") capMilitaireMaxBase += bat.valeurEffet * bat.niveau;
        }
    });
    const fp = ctx.filesProduction || { batiments: [], armee: null, defense: null };
    (fp.batiments || []).forEach(function(b) {
        terrainUsed += (b.coutTerrain || 0);
        energieUsed += (b.coutEnergie || 0);
        civilsUsed += (b.coutCivils || 0);
    });
    const energieMax = Math.floor(energieProdBase * (1 + bonusEnergiePct / 100));
    const bonusCapCivPct = getRechLevel("rech_cap_civile") * 15;
    const bonusCapMilPct = getRechLevel("rech_cap_militaire") * 15;
    const bonusBandeCivilPct = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0;
    const bonusBandeMilPct = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("mil_global") : 0;
    const civilsMax = Math.floor(civilsMaxBase * (1 + bonusCapCivPct / 100) * (1 + bonusBandeCivilPct / 100));
    const capMilitaireMax = Math.floor(capMilitaireMaxBase * (1 + bonusCapMilPct / 100) * (1 + bonusBandeMilPct / 100));
    (ctx.unitesSol || []).forEach(function(u) { if (u.quantite > 0) capMilitaireUsed += (u.capMilitaire || 1) * u.quantite; });
    (ctx.vehicules || []).forEach(function(v) { if (v.quantite > 0) capMilitaireUsed += (v.capMilitaire || 2) * v.quantite; });
    (ctx.defenses || []).forEach(function(d) { if (d.quantite > 0) capMilitaireUsed += (d.capMilitaire || 1) * d.quantite; });
    if (fp.armee) capMilitaireUsed += (fp.armee.capMilitaire || 1) * fp.armee.restants;
    if (fp.defense) capMilitaireUsed += (fp.defense.capMilitaire || 1) * fp.defense.restants;
    return { qgLvl: qgLvl, terrainUsed: terrainUsed, terrainMax: terrainMax, energieUsed: energieUsed, energieMax: energieMax, civilsUsed: civilsUsed, civilsMax: civilsMax, capMilitaireUsed: capMilitaireUsed, capMilitaireMax: capMilitaireMax };
}

function getCapacitesStockageZone(zone) {
    const z = zone || getActiveQuartierContext();
    if (!z || !Array.isArray(z.batimentsCivils)) {
        return { nourriture: 1000, eau: 1000, metaux: 2500, metauxRares: 2500, carburant: 500 };
    }
    const bViv = z.batimentsCivils.find(function(b) { return b.id === "stockage_vivres"; });
    const bMet = z.batimentsCivils.find(function(b) { return b.id === "stockage_metaux"; });
    const bCarb = z.batimentsCivils.find(function(b) { return b.id === "stockage_carburant"; });

    const multBandeCap = 1 + ((typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0) / 100;
    const capViv = Math.round(1000 * Math.pow(1.6, bViv ? (bViv.niveau || 0) : 0) * multBandeCap);
    const capMet = Math.round(2500 * Math.pow(1.6, bMet ? (bMet.niveau || 0) : 0) * multBandeCap);
    const capCarb = Math.round(500 * Math.pow(1.6, bCarb ? (bCarb.niveau || 0) : 0) * multBandeCap);

    return {
        nourriture: capViv,
        eau: capViv,
        metaux: capMet,
        metauxRares: capMet,
        carburant: capCarb
    };
}

function getCoutBatimentEffectif(bat) {
    if (!bat) return { metaux: 0, metauxRares: 0, eau: 0 };
    const estStockage = (bat.id === "stockage_vivres" || bat.id === "stockage_metaux" || bat.id === "stockage_carburant");
    const nivLogi = estStockage ? getRechLevel("rech_logistique") : 0;
    const facteur = Math.max(0.1, Math.pow(0.9, nivLogi));
    const coutEauBase = getCoutEauBatiment(bat);
    return {
        metaux: Math.max(10, Math.floor((bat.coutMetaux || 0) * facteur)),
        metauxRares: Math.floor((bat.coutMetauxRares || 0) * facteur),
        eau: coutEauBase > 0 ? Math.max(5, Math.floor(coutEauBase * facteur)) : 0
    };
}
function getCapaciteGarnisonAllieeZone(zone) {
    const z = zone || getActiveQuartierContext();
    if (!z || !Array.isArray(z.batimentsMilitaires)) return 0;
    const bGarn = z.batimentsMilitaires.find(function(b) { return b.id === "garnison_alliee"; });
    if (!bGarn || (bGarn.niveau || 0) <= 0) return 0;
    return Math.round(50 * Math.pow(1.2, bGarn.niveau - 1));
}

function getCapaciteAccueilAmiZone(zone) {
    const z = zone || getActiveQuartierContext();
    if (!z || !Array.isArray(z.batimentsMilitaires)) return 0;
    const bAmi = z.batimentsMilitaires.find(function(b) { return b.id === "accueil_ami"; });
    if (!bAmi || (bAmi.niveau || 0) <= 0) return 0;
    const nivDip = getRechLevel("rech_diplomatie_armee");
    return Math.round(25 * Math.pow(1.2, bAmi.niveau - 1) * Math.pow(1.2, nivDip));
}

function getConsommationRenfortsHoraire(zone) {
    const z = zone || getActiveQuartierContext();
    const listeBande = (z && Array.isArray(z.garnisonAlliee)) ? z.garnisonAlliee : new Array();
    const accueilAmi = (z && z.accueilAmi && Array.isArray(z.accueilAmi.unites)) ? z.accueilAmi : null;
    if (listeBande.length === 0 && !accueilAmi) return { eau: 0, carburant: 0, placesBande: 0, placesAmi: 0 };

    const nivIntendance = getRechLevel("rech_intendance_alliee");
    const facteurRed = Math.max(0.1, Math.pow(0.9, nivIntendance));
    const def = createDefaultGameState();

    function calculerCoutListe(unitesArr, multSurcout) {
        let eau = 0, carb = 0, places = 0;
        (unitesArr || new Array()).forEach(function(u) {
            const q = Number(u.qty) || 0;
            if (q <= 0) return;
            const refSol = def.unitesSol.find(function(x) { return x.id === u.id; });
            if (refSol) {
                places += (refSol.capMilitaire || 1) * q;
                eau += ((refSol.attaque || 10) / 10) * q * multSurcout;
            } else {
                const refVeh = def.vehicules.find(function(x) { return x.id === u.id; });
                if (refVeh) {
                    places += (refVeh.capMilitaire || 4) * q;
                    carb += ((refVeh.consoCarburant || 20) * 0.4) * q * multSurcout;
                }
            }
        });
        return { eau: eau, carb: carb, places: places };
    }

    let eauTot = 0, carbTot = 0, placesBande = 0;
    listeBande.forEach(function(r) {
        const res = calculerCoutListe(r.unites, 1.0);
        eauTot += res.eau; carbTot += res.carb; placesBande += res.places;
    });

    let placesAmi = 0;
    if (accueilAmi) {
        const resAmi = calculerCoutListe(accueilAmi.unites, 1.25);
        eauTot += resAmi.eau; carbTot += resAmi.carb; placesAmi = resAmi.places;
    }

    return {
        eau: Math.round(eauTot * facteurRed * 10) / 10,
        carburant: Math.round(carbTot * facteurRed * 10) / 10,
        placesBande: placesBande,
        placesAmi: placesAmi
    };
}

function rattraperTempsHorsLigne() {
    if (!currentAccountEmail || !gameState) return;
    const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    const dernierTick = gameState.lastTickTimestamp || now;
    const secEcoulees = Math.floor((now - dernierTick) / 1000);
    if (secEcoulees > 2) {
        function crediterProductionAbsence(zone, sec) {
            if (!zone || !zone.productionBaseHoraire || !zone.ressources) return;
                       const caps = getCapacitesStockageZone(zone);
            const bonusBandeProd = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0;
            const consoNourrH = getConsommationNourritureUnitesZone(zone);
            const consoRenf = (typeof getConsommationRenfortsHoraire === "function") ? getConsommationRenfortsHoraire(zone) : { eau: 0, carburant: 0 };
            Object.keys(zone.productionBaseHoraire).forEach(function(resKey) {
                const baseH = zone.productionBaseHoraire[resKey];
                let batH = 0;
                (zone.batimentsCivils || new Array()).forEach(function(bat) {
                    if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += getProductionBatimentHoraire(bat);
                });
                const bonusPct = getBonusRechRessource(resKey);
                const brutH = (baseH + batH) * (1 + (bonusPct + bonusBandeProd) / 100);
                let consoH = 0;
                if (resKey === "nourriture") consoH = consoNourrH;
                else if (resKey === "eau") consoH = consoRenf.eau || 0;
                else if (resKey === "carburant") consoH = consoRenf.carburant || 0;

                const netH = brutH - consoH;
                const maxRes = caps[resKey] || 1000;
                const avantRes = zone.ressources[resKey] || 0;
                const apresRes = Math.max(0, Math.min(maxRes, avantRes + (netH / 3600) * sec));
                zone.ressources[resKey] = apresRes;
                const gainReel = Math.max(0, apresRes - avantRes);
                if (gainReel > 0) enregistrerStat7Jours("ressources", gainReel);
            });
        }
        crediterProductionAbsence(gameState, secEcoulees);
        (gameState.colonies || new Array()).forEach(function(col) { crediterProductionAbsence(col, secEcoulees); });
        traiterFilesProductionTempsReel();
        traiterDeplacementsTempsReel();
    }
    gameState.lastTickTimestamp = now;
}

setInterval(function() {
    if (!currentAccountEmail || !gameState) return;
    const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    const prev = gameState.lastTickTimestamp || now;
    const dtSec = Math.max(0, (now - prev) / 1000);
    gameState.lastTickTimestamp = now;

    if (dtSec > 0) {
               function produireDelta(zone, sec) {
            if (!zone || !zone.productionBaseHoraire || !zone.ressources) return;
            const caps = getCapacitesStockageZone(zone);
            const bonusBandeProd = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0;
            const consoNourrH = getConsommationNourritureUnitesZone(zone);
            const consoRenf = (typeof getConsommationRenfortsHoraire === "function") ? getConsommationRenfortsHoraire(zone) : { eau: 0, carburant: 0 };
            Object.keys(zone.productionBaseHoraire).forEach(function(resKey) {
                const baseH = zone.productionBaseHoraire[resKey];
                let batH = 0;
                (zone.batimentsCivils || new Array()).forEach(function(bat) {
                    if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += getProductionBatimentHoraire(bat);
                });
                const bonusPct = getBonusRechRessource(resKey);
                const brutH = (baseH + batH) * (1 + (bonusPct + bonusBandeProd) / 100);
                let consoH = 0;
                if (resKey === "nourriture") consoH = consoNourrH;
                else if (resKey === "eau") consoH = consoRenf.eau || 0;
                else if (resKey === "carburant") consoH = consoRenf.carburant || 0;

                const netH = brutH - consoH;
                const maxRes = caps[resKey] || 1000;
                const avantRes = zone.ressources[resKey] || 0;
                const apresRes = Math.max(0, Math.min(maxRes, avantRes + (netH / 3600) * sec));
                zone.ressources[resKey] = apresRes;
                const gainReel = Math.max(0, apresRes - avantRes);
                if (gainReel > 0) enregistrerStat7Jours("ressources", gainReel);
            });
        }
        produireDelta(gameState, dtSec);
        (gameState.colonies || new Array()).forEach(function(col) { produireDelta(col, dtSec); });
    }

    traiterFilesProductionTempsReel();
    traiterDeplacementsTempsReel();
    updateUI();
    autoSaveCounter++;
    if (autoSaveCounter >= 20) { autoSaveCounter = 0; saveCurrentPlayerState(); }
}, 1000);


function renderCampVisual() {
    initCampPanAndZoomEvents();
    const ctx = getActiveQuartierContext();
    const campBg = document.getElementById("camp-bg");
    if (campBg) {
        const murailleLvl = getBatMilLevel("muraille");
        const cibleBg = murailleLvl > 0 ? "assets/images/camp_base_muraille.png" : "assets/images/camp_base.png";
        if (campBg.getAttribute("src") !== cibleBg) {
            campBg.onerror = function() { this.onerror = null; this.src = "assets/images/camp_base.png"; };
            campBg.src = cibleBg;
        }
    }
    const layer = document.getElementById("camp-buildings-layer");
    if (!layer || !ctx) return;
    layer.innerHTML = "";
    const aAfficher = ctx.batimentsCivils.concat(ctx.batimentsMilitaires).filter(function(bat) {
        return bat.id !== "muraille" && bat.niveau > 0 && emplacementsCamp[bat.id];
    });
    aAfficher.sort(function(a, b) { return emplacementsCamp[a.id].top - emplacementsCamp[b.id].top; });
    aAfficher.forEach(function(bat) {
        const pos = emplacementsCamp[bat.id];
        const imgEl = document.createElement("img");
        imgEl.src = bat.image.replace(".png", "_t.png");
        imgEl.title = bat.nom + " (Niv. " + bat.niveau + ")";
        imgEl.className = "camp-placed-building";
        imgEl.draggable = false;
        imgEl.style.top = pos.top + "%";
        imgEl.style.left = pos.left + "%";
        imgEl.style.width = pos.width + "%";
        imgEl.onerror = function() { this.onerror = null; this.style.display = "none"; };
        layer.appendChild(imgEl);
    });
}
function formaterGrandNombre(val) {
    const n = Math.floor(Number(val) || 0);
    const abs = Math.abs(n);
    if (abs >= 1e12) return (n / 1e12).toFixed(2).replace(".", ",") + "T";
    if (abs >= 1e9)  return (n / 1e9).toFixed(2).replace(".", ",") + "G";
    if (abs >= 1e6)  return (n / 1e6).toFixed(2).replace(".", ",") + "M";
    if (abs >= 1e4)  return (n / 1e3).toFixed(1).replace(".", ",") + "k";
    return n.toLocaleString("fr-FR");
}

function updateUI() {
    if (!document.getElementById("res-nourriture") || !document.getElementById("qg-max-lvl")) return;
    const ctx = getActiveQuartierContext();
    const stats = getStatsGlobales();
    const j = gameState.joueur;

        const mapResDom = {
        "res-nourriture": ctx.ressources.nourriture,
        "res-eau": ctx.ressources.eau,
        "res-metaux": ctx.ressources.metaux,
        "res-metaux-rares": ctx.ressources.metauxRares,
        "res-carburant": ctx.ressources.carburant
    };
        const capsActives = getCapacitesStockageZone(ctx);
    Object.keys(mapResDom).forEach(function(domId) {
        const el = document.getElementById(domId);
        if (!el) return;
        const mapKey = { "res-nourriture": "nourriture", "res-eau": "eau", "res-metaux": "metaux", "res-metaux-rares": "metauxRares", "res-carburant": "carburant" }[domId];
        const valExacte = Math.floor(mapResDom[domId] || 0);
        const capMax = capsActives[mapKey] || 1000;
        el.textContent = formaterGrandNombre(valExacte) + " / " + formaterGrandNombre(capMax);
        el.title = valExacte.toLocaleString("fr-FR") + " / " + capMax.toLocaleString("fr-FR") + " max";
        el.style.color = (valExacte >= capMax) ? "#f87171" : "";
    });

        const mapRates = { nourriture: "rate-nourriture", eau: "rate-eau", metaux: "rate-metaux", metauxRares: "rate-metaux-rares", carburant: "rate-carburant" };
    const bonusBandeProdAct = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("civil_global") : 0;
    const consoNourrAct = getConsommationNourritureUnitesZone(ctx);
    const consoRenfAct = (typeof getConsommationRenfortsHoraire === "function") ? getConsommationRenfortsHoraire(ctx) : { eau: 0, carburant: 0 };
    Object.keys(mapRates).forEach(function(resKey) {
        const rateEl = document.getElementById(mapRates[resKey]);
        if (!rateEl) return;
        const baseH = ctx.productionBaseHoraire[resKey] || 0;
        let batH = 0;
        ctx.batimentsCivils.forEach(function(bat) {
            if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += getProductionBatimentHoraire(bat);
        });
        const bonusPct = getBonusRechRessource(resKey);
        const brutH = (baseH + batH) * (1 + (bonusPct + bonusBandeProdAct) / 100);
        let consoH = 0;
        if (resKey === "nourriture") consoH = consoNourrAct;
        else if (resKey === "eau") consoH = consoRenfAct.eau || 0;
        else if (resKey === "carburant") consoH = consoRenfAct.carburant || 0;
        const totalH = Math.round((brutH - consoH) * 10) / 10;
        rateEl.textContent = "(" + (totalH >= 0 ? "+" : "") + totalH + "/h)";
        rateEl.style.color = (totalH < 0) ? "#f87171" : "#4ade80";
    });

    document.getElementById("res-terrain").textContent = stats.terrainUsed + " / " + stats.terrainMax;
    document.getElementById("res-energie").textContent = stats.energieUsed + " / " + stats.energieMax;
    document.getElementById("res-cap-civile").textContent = stats.civilsUsed + " / " + stats.civilsMax;
    document.getElementById("res-cap-militaire").textContent = stats.capMilitaireUsed + " / " + stats.capMilitaireMax;

    const armeeCapSync = document.getElementById("armee-cap-sync");
    if (armeeCapSync) armeeCapSync.textContent = stats.capMilitaireUsed + " / " + stats.capMilitaireMax;

    document.getElementById("qg-max-lvl").textContent = stats.qgLvl;
    document.querySelectorAll(".qg-max-sync").forEach(function(el) { el.textContent = stats.qgLvl; });

    const bandeEl = document.getElementById("player-bande-status");
    if (bandeEl) bandeEl.textContent = gameState.bande ? (gameState.bande.nom + " [" + gameState.bande.tag + "] (" + gameState.bande.role + ")") : "Aucune bande";

    if (typeof getClassementComplet === "function") {
        const cl = getClassementComplet();
        const monMail = (currentAccountEmail || "").trim().toLowerCase();
        const moiCl = cl.joueurs.find(function(x) { return (x.email || "").trim().toLowerCase() === monMail; });
        const rankEl = document.getElementById("player-rank-display");
        const ptsEl = document.getElementById("player-points-display");
        if (moiCl && rankEl && ptsEl) {
            rankEl.textContent = "#" + moiCl.rang;
            ptsEl.textContent = moiCl.points.toLocaleString("fr-FR");
        }
    }

    const penaliteRestante = getTempsRestantPenalite10H();
    const locEl = document.getElementById("player-location");
    if (locEl) {
        const nomCustomQG = j.nomCamp ? (j.nomCamp + " — ") : "";
        const prefixZone = ctx.estPrincipal ? ("QG Principal : " + nomCustomQG) : ("Colonie : " + ctx.nom + " — ");
        if (penaliteRestante) {
            locEl.textContent = prefixZone + ctx.pays + " - " + ctx.ville + " - Quartier #" + ctx.quartier + " [Pénalité installation : " + penaliteRestante + "]";
            locEl.style.color = "#f87171";
        } else {
            locEl.textContent = prefixZone + ctx.pays + " - " + ctx.ville + " - Quartier #" + ctx.quartier + " (" + (1 + (gameState.colonies || new Array()).length) + " quartier(s))";
            locEl.style.color = "";
        }
    }

    const protRestante = getTempsRestantProtection();
    const protEl = document.getElementById("player-protection-status");
    if (protEl) {
        if (protRestante) {
            protEl.textContent = "Protection anti-agression active (" + protRestante + ")";
            protEl.style.color = "#4ade80";
        } else {
            protEl.textContent = "Exposé aux attaques (Protection terminée)";
            protEl.style.color = "#f87171";
        }
    }

    const biblioLvl = getBatCivilLevel("bibliotheque");
    const biblioInfo = document.getElementById("biblio-bonus-info");
    if (biblioInfo) {
        biblioInfo.textContent = biblioLvl > 0
            ? "Bibliothèque Niv. " + biblioLvl + " active : recherches partagées débloquées (Niv. max " + biblioLvl + ", temps réduit à " + Math.round(Math.pow(0.9, biblioLvl) * 100) + "%)."
            : "Construisez la Bibliothèque municipale (Niv. 1) pour profiter du réseau de recherches partagées.";
    }

    const bunkerLvl = getBatMilLevel("bunker");
    const bunkerInfo = document.getElementById("bunker-status-info");
        if (bunkerInfo) {
        bunkerInfo.textContent = bunkerLvl > 0
            ? "Bunker Niv. " + bunkerLvl + " actif : défenses débloquées (temps réduit à " + Math.round(Math.pow(0.9, bunkerLvl) * 100) + " %) | Cap. militaire : " + stats.capMilitaireUsed + " / " + stats.capMilitaireMax
            : "Construisez le Bunker (Bâtiments militaires) pour débloquer les défenses.";
    }

    const marcheLvl = getBatCivilLevel("marche");
    const taxeMarche = Math.max(0, Math.round((10 - marcheLvl * 0.2) * 10) / 10);
    const marketInfo = document.getElementById("market-status-info");
    if (marketInfo) {
        marketInfo.textContent = marcheLvl > 0
            ? "Le marché Niv. " + marcheLvl + " actif : taxe des marchands = " + taxeMarche + " %."
            : "Construisez Le marché (Bâtiments civils) pour troquer vos ressources.";
    }
    const marketBanner = document.getElementById("market-locked-banner");
    const marketPanel = document.getElementById("market-panel");
    if (marketBanner && marketPanel) {
        marketBanner.classList.toggle("hidden", marcheLvl > 0);
        marketPanel.classList.toggle("hidden", marcheLvl <= 0);
    }

    const nonLus = (gameState.courrier || new Array()).filter(function(m) { return !m.lu; }).length;
    const navMail = document.getElementById("nav-courrier");
    if (navMail) navMail.textContent = nonLus > 0 ? ("Courrier (" + nonLus + ")") : "Courrier";

    const totalCiv = ctx.batimentsCivils.reduce(function(sum, b) { return sum + b.niveau; }, 0);
    const totalMil = ctx.batimentsMilitaires.reduce(function(sum, b) { return sum + b.niveau; }, 0);
    document.getElementById("camp-level").textContent = totalCiv + totalMil;

        const btnAdminPanel = document.getElementById("btn-admin-panel");
    if (btnAdminPanel) btnAdminPanel.style.display = estCompteAdminPerso() ? "inline-block" : "none";
    const timersRespawn = document.querySelectorAll(".pillard-respawn-timer");
    if (timersRespawn.length > 0) {
        const nowRespawn = Date.now();
        let doitRafraichirCarte = false;
        timersRespawn.forEach(function(el) {
            const fin = Number(el.getAttribute("data-respawn") || 0);
            const reste = Math.ceil((fin - nowRespawn) / 1000);
            if (reste <= 0) doitRafraichirCarte = true;
            else el.textContent = "Régénération dans " + formatDureeSecondes(reste);
        });
        if (doitRafraichirCarte && typeof updateMap === "function") updateMap();
    }
}
function toggleYieldPanel() {

    const panel = document.getElementById("yield-panel");
    const btn = document.getElementById("btn-toggle-yield");
    if (!panel || !btn) return;
    const estCache = panel.classList.toggle("hidden");
    btn.textContent = estCache ? "Afficher le rendement des ressources (Heure / Jour)" : "Masquer le rendement des ressources";
    if (!estCache) renderYieldTable();
}

function getBonusRechRessource(resKey) {
    const mapRech = { nourriture: "rech_vivres", eau: "rech_eau", metaux: "rech_fonderie", metauxRares: "rech_detecteur", carburant: "rech_petrole" };
    return getRechLevel(mapRech[resKey]) * 10;
}

const tauxMarcheBase = { eau: 1, nourriture: 1, metaux: 3, carburant: 5, metauxRares: 7 };
const nomsRessourcesMarche = { eau: "Eau", nourriture: "Nourriture", metaux: "Métaux", carburant: "Carburant", metauxRares: "Métaux rares" };

function recalculerMarche() {
    const selSell = document.getElementById("market-sell-res");
    const selBuy = document.getElementById("market-buy-res");
    const inpQty = document.getElementById("market-sell-qty");
    const box = document.getElementById("market-preview-box");
    const taxDisplay = document.getElementById("market-tax-display");
    if (!selSell || !selBuy || !inpQty || !box) return null;

    const marcheLvl = getBatCivilLevel("marche");
    const taxePct = Math.max(0, Math.round((10 - marcheLvl * 0.2) * 10) / 10);
    if (taxDisplay) taxDisplay.textContent = "Taxe des marchands actuelle : " + taxePct + " % (base 10 %, -0,2 % par niveau du Marché)";

    const resSell = selSell.value;
    const resBuy = selBuy.value;
    const qty = Math.max(0, Math.floor(Number(inpQty.value) || 0));

    if (resSell === resBuy) {
        box.textContent = "Choisissez deux ressources différentes pour effectuer un échange.";
        return null;
    }

    let brut = 0;
    if ((resSell === "eau" && resBuy === "nourriture") || (resSell === "nourriture" && resBuy === "eau")) {
        brut = Math.floor(qty * 0.75);
    } else {
        brut = Math.floor((qty * tauxMarcheBase[resSell]) / tauxMarcheBase[resBuy]);
    }

    const net = Math.floor(brut * (1 - taxePct / 100));
    box.textContent = "Vous cédez : " + qty + " " + nomsRessourcesMarche[resSell] +
        " -> Gain brut : " + brut + " " + nomsRessourcesMarche[resBuy] +
        " | Taxe (" + taxePct + " %) : -" + (brut - net) +
        " | Vous recevez au final : " + net + " " + nomsRessourcesMarche[resBuy];

    return { resSell: resSell, resBuy: resBuy, qty: qty, brut: brut, net: net, taxePct: taxePct };
}
function executerEchangeMarche() {
if (getBatCivilLevel("marche") <= 0) { alert("Construisez d'abord Le marché (Bâtiments civils) !"); return; }
const ctx = getActiveQuartierContext();
const calc = recalculerMarche();
if (!calc || calc.qty <= 0) { alert("Entrez une quantité valide et deux ressources différentes !"); return; }
if (calc.net <= 0) { alert("La quantité cédée est trop faible pour obtenir au moins 1 unité après taxe !"); return; }
if (ctx.ressources[calc.resSell] < calc.qty) { alert("Vous n'avez pas assez de " + nomsRessourcesMarche[calc.resSell] + " !"); return; }
ctx.ressources[calc.resSell] -= calc.qty;
ctx.ressources[calc.resBuy] += calc.net;
saveCurrentPlayerState();
updateUI();
recalculerMarche();
alert("Échange effectué : -" + calc.qty + " " + nomsRessourcesMarche[calc.resSell] + " / +" + calc.net + " " + nomsRessourcesMarche[calc.resBuy] + " !");
}
function renderListeBatiments(liste, containerId, categorie) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const ctx = getActiveQuartierContext();
        if (ctx && typeof createDefaultGameState === "function") {
        const defObj = createDefaultGameState();
        const defListe = (categorie === "civil") ? (defObj.batimentsCivils || []) : (defObj.batimentsMilitaires || []);
        let ajoutes = false;
        defListe.forEach(function(bDef) {
            if (!liste.some(function(b) { return b.id === bDef.id; })) {
                liste.push(JSON.parse(JSON.stringify(bDef)));
                ajoutes = true;
            }
        });
        if (ajoutes && typeof saveCurrentPlayerState === "function") saveCurrentPlayerState();
    }
    const stats = getStatsGlobales();
    const fp = ctx.filesProduction || { batiments: new Array() };
    const filePleine = fp.batiments.length >= getMaxFileBatiments();
    container.innerHTML = "";
    liste.forEach(function(bat, index) {
        const isQG = bat.id === "qg";
        const nivPlanifie = getNiveauPlanifieBatiment(categorie, bat.id);
        const pre = verifierPrerequis(bat.id);
        const bloqueParQG = !isQG && (nivPlanifie >= stats.qgLvl);
        const verrouille = !pre.ok || bloqueParQG;

        const cBat = getCoutBatimentEffectif(bat);
        const dureeSec = getDureeBatimentSec(Object.assign({}, bat, { coutMetaux: cBat.metaux, coutMetauxRares: cBat.metauxRares }), categorie);

        const listeCouts = ["Métaux: " + cBat.metaux];
        if (cBat.eau > 0) listeCouts.push("Eau: " + cBat.eau);
        if (cBat.metauxRares > 0) listeCouts.push("Métaux rares: " + cBat.metauxRares);
        if (bat.coutTerrain > 0) listeCouts.push("Terrain: " + bat.coutTerrain);
        if (bat.coutEnergie > 0) listeCouts.push("Énergie: " + bat.coutEnergie);
        if (bat.coutCivils > 0) listeCouts.push("Civils: " + bat.coutCivils);
        listeCouts.push("Durée: " + formatDureeSecondes(dureeSec));

        const card = document.createElement("div");
        card.className = "card";
        const topDiv = document.createElement("div");
        const img = document.createElement("img");
        img.src = bat.image;
        img.alt = bat.nom;
        img.className = "card-img";
        img.draggable = false;
        img.onerror = function() { this.onerror = null; this.style.display = "none"; };
        if (verrouille && bat.niveau === 0) img.classList.add("img-locked");

        const title = document.createElement("h3");
        title.textContent = bat.nom + " (Niv. " + bat.niveau + ")";
        const desc = document.createElement("p");
        desc.className = "card-desc";
        desc.textContent = "« " + bat.blague + " »";

        let texteEffetAffiche = bat.effetTexte;
                if (bat.id === "qg") {
            texteEffetAffiche = "Débloque le Niv. max des bâtiments & +15 terrains/niv";
        } else if (bat.typeEffet && bat.typeEffet.indexOf("prod_") === 0) {
            const nomsRes = { prod_nourriture: "Nourriture", prod_eau: "Eau", prod_metaux: "Métaux", prod_metauxRares: "Métaux rares", prod_carburant: "Carburant" };
            const nomR = nomsRes[bat.typeEffet] || "Ressource";
            const prodAct = bat.niveau > 0 ? Math.round(bat.valeurEffet * bat.niveau * Math.pow(1.1, bat.niveau)) : 0;
            const prodSuiv = Math.round(bat.valeurEffet * (bat.niveau + 1) * Math.pow(1.1, bat.niveau + 1));
            texteEffetAffiche = (bat.niveau > 0 ? ("Actuel : +" + prodAct + " " + nomR + "/h | ") : "") + "Niv. " + (bat.niveau + 1) + " : +" + prodSuiv + " " + nomR + "/h (progressif)";
                } else if (bat.typeEffet && bat.typeEffet.indexOf("stock_") === 0) {
            const nomsStock = {
                stock_vivres: "Nourriture & Eau",
                stock_metaux: "Métaux & Métaux rares",
                stock_carburant: "Carburant"
            };
            const labelStock = nomsStock[bat.typeEffet] || "Ressources";
            const capAct = Math.round(bat.valeurEffet * Math.pow(1.6, bat.niveau));
            const capSuiv = Math.round(bat.valeurEffet * Math.pow(1.6, bat.niveau + 1));
            texteEffetAffiche = "Stocke : " + labelStock + " | Plafond actuel : " + capAct.toLocaleString("fr-FR") + " -> Niv. " + (bat.niveau + 1) + " : " + capSuiv.toLocaleString("fr-FR") + " (+60 %)";
        }

        const effect = document.createElement("p");
        effect.className = "card-effect";
        effect.textContent = texteEffetAffiche;
        topDiv.appendChild(img);
        topDiv.appendChild(title);
        topDiv.appendChild(desc);
        topDiv.appendChild(effect);

        img.style.cursor = "pointer";
        img.title = "Cliquez pour voir la fiche détaillée et les 10 prochains niveaux";
        img.onclick = function() { ouvrirFicheDetailBatiment(categorie, index); };
        title.style.cursor = "pointer";
        title.onclick = function() { ouvrirFicheDetailBatiment(categorie, index); };

        const enChantier = (fp.batiments || new Array()).find(function(x) { return x.categorie === categorie && x.id === bat.id; });
        if (enChantier) {
            const timerTag = document.createElement("div");
            timerTag.className = "bat-live-timer";
            timerTag.setAttribute("data-cat", categorie);
            timerTag.setAttribute("data-id", bat.id);
            timerTag.style.cssText = "margin-top:6px;padding:5px 8px;background:#451a03;border:1px solid #f59e0b;border-radius:5px;color:#fde047;font-size:0.84rem;font-weight:bold;";
            topDiv.appendChild(timerTag);
        }

        const bottomDiv = document.createElement("div");
        const costsDiv = document.createElement("div");
        costsDiv.className = "card-costs";
        costsDiv.textContent = "Coût prochain niveau : " + listeCouts.join(" | ");

        const btn = document.createElement("button");
        if (!pre.ok) {
            btn.className = "btn-locked";
            btn.disabled = true;
            btn.textContent = "Requiert : " + pre.manquants.join(", ");
        } else if (bloqueParQG) {
            btn.className = "btn-locked";
            btn.disabled = true;
            btn.textContent = "Requiert QG Niv. " + (nivPlanifie + 1);
        } else if (filePleine) {
            btn.className = "btn-locked";
            btn.disabled = true;
            btn.textContent = "File chantier pleine (" + fp.batiments.length + "/" + getMaxFileBatiments() + ")";
        } else {
            btn.textContent = nivPlanifie === 0 ? "Construire (Niv. 1)" : "Améliorer (Niv. " + (nivPlanifie + 1) + ")";
            btn.onclick = function() { upgradeBatiment(categorie, index); };
        }
        bottomDiv.appendChild(costsDiv);
        bottomDiv.appendChild(btn);

        if (bat.niveau > 0) {
            const btnDemolish = document.createElement("button");
            btnDemolish.type = "button";
            btnDemolish.textContent = "Démolir (-1 Niv. — Aucune ressource rendue)";
            btnDemolish.style.cssText = "margin-top:6px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;";
            btnDemolish.onclick = function() { demolirBatiment(categorie, index); };
            bottomDiv.appendChild(btnDemolish);
        }

        card.appendChild(topDiv);
        card.appendChild(bottomDiv);
        container.appendChild(card);
    });
}
function upgradeBatiment(categorie, index) {
    const ctx = getActiveQuartierContext();
    const liste = (categorie === "civil") ? ctx.batimentsCivils : ctx.batimentsMilitaires;
    const bat = liste[index];
    const stats = getStatsGlobales();
    const pre = verifierPrerequis(bat.id);
    if (!ctx.filesProduction) ctx.filesProduction = { batiments: new Array(), armee: null, defense: null };
    const fp = ctx.filesProduction;
    if (fp.batiments.length >= getMaxFileBatiments()) { alert("File de construction pleine !"); return; }
    const nivPlanifie = getNiveauPlanifieBatiment(categorie, bat.id);
    if (!pre.ok) { alert("Prérequis manquants : " + pre.manquants.join(", ")); return; }
    if (bat.id !== "qg" && nivPlanifie >= stats.qgLvl) { alert("Améliorez d'abord votre QG !"); return; }

    const cBat = getCoutBatimentEffectif(bat);
    if (ctx.ressources.metaux < cBat.metaux) { alert("Pas assez de Métaux !"); return; }
    if (ctx.ressources.metauxRares < cBat.metauxRares) { alert("Pas assez de Métaux rares !"); return; }
    if (ctx.ressources.eau < cBat.eau) { alert("Pas assez d'Eau (" + cBat.eau + " requise) !"); return; }
    if (stats.terrainUsed + bat.coutTerrain > stats.terrainMax) { alert("Plus assez de terrain !"); return; }
    if (stats.energieUsed + bat.coutEnergie > stats.energieMax) { alert("Pas assez d'énergie !"); return; }
    if (stats.civilsUsed + bat.coutCivils > stats.civilsMax) { alert("Pas assez de réfugiés !"); return; }

    ctx.ressources.metaux -= cBat.metaux;
    ctx.ressources.metauxRares -= cBat.metauxRares;
    ctx.ressources.eau -= cBat.eau;

    const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    const dureeSec = getDureeBatimentSec(Object.assign({}, bat, { coutMetaux: cBat.metaux, coutMetauxRares: cBat.metauxRares }), categorie);
    const estPremier = fp.batiments.length === 0;
    fp.batiments.push({
        categorie: categorie, id: bat.id, nom: bat.nom, cibleNiv: nivPlanifie + 1,
        coutMetaux: cBat.metaux, coutMetauxRares: cBat.metauxRares, coutEau: cBat.eau,
        coutTerrain: bat.coutTerrain || 0, coutEnergie: bat.coutEnergie || 0, coutCivils: bat.coutCivils || 0,
        dureeSec: dureeSec, debutTimestamp: estPremier ? now : 0, finTimestamp: estPremier ? (now + dureeSec * 1000) : 0
    });
    saveCurrentPlayerState();
    renderTout();
}
function demolirBatiment(categorie, index) {
const ctx = getActiveQuartierContext();
const liste = (categorie === "civil") ? ctx.batimentsCivils : ctx.batimentsMilitaires;
const bat = liste[index];
if (!bat || bat.niveau <= 0) return;
if (!confirm("⚠️ DÉMOLITION : Voulez-vous démolir 1 niveau de « " + bat.nom + " » ? Aucune ressource ne sera rendue.")) return;
bat.niveau -= 1;
const mult = bat.multCout || 1.6;
bat.coutMetaux = Math.max(10, Math.ceil(bat.coutMetaux / mult));
if (bat.coutMetauxRares > 0) bat.coutMetauxRares = Math.max(1, Math.floor(bat.coutMetauxRares / (mult - 0.1)));
saveCurrentPlayerState();
renderTout();
}
function getCoutRecherche(rech) {
const nivImprimerie = getRechLevel("rech_imprimerie");
const facteur = Math.max(0.1, Math.pow(0.9, nivImprimerie));
return { metaux: Math.max(10, Math.floor(rech.coutMetaux * facteur)), metauxRares: Math.floor(rech.coutMetauxRares * facteur) };
}
function getApercuEffetRechercheAuNiveau(r, niv) {
    const val = r.valeur || 0;
    if (r.typeEffet === "bonus_cap_civile" || r.id === "rech_cap_civile") {
        const st = getStatsGlobales();
        const base = st.civilsMax / Math.max(0.01, 1 + ((r.niveau || 0) * val) / 100);
        return "+" + (niv * val) + "% (" + Math.floor(base * (1 + (niv * val) / 100)) + " civils)";
    }
    if (r.typeEffet === "bonus_cap_militaire" || r.id === "rech_cap_militaire") {
        const st = getStatsGlobales();
        const base = st.capMilitaireMax / Math.max(0.01, 1 + ((r.niveau || 0) * val) / 100);
        return "+" + (niv * val) + "% (" + Math.floor(base * (1 + (niv * val) / 100)) + " cap. mil.)";
    }
        if (r.id === "rech_baliser") {
        const st = getStatsGlobales();
        const base = st.terrainMax / Math.max(0.01, 1 + ((r.niveau || 0) * 20) / 100);
        return "+" + (niv * 20) + "% (" + Math.floor(base * (1 + (niv * 20) / 100)) + " cases)";
    }
    if (r.id === "rech_courant") {
        const st = getStatsGlobales();
        const base = st.energieMax / Math.max(0.01, 1 + ((r.niveau || 0) * 10) / 100);
        return "+" + (niv * 10) + "% (" + Math.floor(base * (1 + (niv * 10) / 100)) + " énergie)";
    }
    if (r.id === "rech_colonisation") {
        return (2 + niv) + " colonie(s) max";
    }
    if (r.id === "rech_planification") {
        return (1 + Math.floor(niv / 2)) + " chantier(s) en file";
    }
    if (r.id === "rech_imprimerie" || r.id === "rech_logistique") {
        return "Coûts réduits à " + Math.round(Math.pow(0.9, niv) * 100) + "%";
    }
    if (val > 0) {
        return "+" + (niv * val) + "%";
    }
    return "Palier " + niv;
}

function renderRecherches() {
    const container = document.getElementById("list-recherches");
    if (!container) return;
    if (gameState && Array.isArray(gameState.recherches) && typeof createDefaultGameState === "function") {
        const defRech = createDefaultGameState().recherches || [];
        let ajoutesR = false;
        defRech.forEach(function(rDef) {
            if (!gameState.recherches.some(function(r) { return r.id === rDef.id; })) {
                gameState.recherches.push(JSON.parse(JSON.stringify(rDef)));
                ajoutesR = true;
            }
        });
        if (ajoutesR && typeof saveCurrentPlayerState === "function") saveCurrentPlayerState();
    }
    const biblioLvl = getBatCivilLevel("bibliotheque");
    const rechEnCours = gameState.filesProduction ? gameState.filesProduction.recherche : null;
    container.innerHTML = "";
    gameState.recherches.forEach(function(rech, index) {
        const cout = getCoutRecherche(rech);
        const pre = verifierPrerequis(rech.id);
        const bloqueParBiblio = (rech.niveau >= biblioLvl);
        const dureeSec = getDureeRechercheSec(Object.assign({}, rech, cout));
        const card = document.createElement("div"); card.className = "card";
        const topDiv = document.createElement("div");
        const img = document.createElement("img");
        img.src = rech.image || ("assets/images/" + rech.id + ".png");
        img.alt = rech.nom; img.className = "card-img"; img.draggable = false;
        img.onerror = function() { this.onerror = null; this.style.display = "none"; };
        if (biblioLvl <= 0 || !pre.ok || (bloqueParBiblio && rech.niveau === 0)) img.classList.add("img-locked");
        const title = document.createElement("h3"); title.textContent = rech.nom + " (Niv. " + rech.niveau + ")";
        const effect = document.createElement("p"); effect.className = "card-effect"; effect.textContent = rech.effetTexte;
        const apercu = document.createElement("p");
        apercu.style.cssText = "font-size:0.84rem;color:#fbbf24;margin:4px 0 6px 0;font-weight:bold;";
        apercu.textContent = "Actuel : " + getApercuEffetRechercheAuNiveau(rech, rech.niveau || 0) + " → Niv. " + ((rech.niveau || 0) + 1) + " : " + getApercuEffetRechercheAuNiveau(rech, (rech.niveau || 0) + 1);
        topDiv.appendChild(img); topDiv.appendChild(title); topDiv.appendChild(effect); topDiv.appendChild(apercu);
        img.style.cursor = "pointer";
        img.title = "Cliquez pour voir la fiche détaillée et les 10 prochains niveaux";
        img.onclick = function() { ouvrirFicheDetailRecherche(index); };
        title.style.cursor = "pointer";
        title.onclick = function() { ouvrirFicheDetailRecherche(index); };
        if (rechEnCours && rechEnCours.id === rech.id) {
            const timerRech = document.createElement("div");
            timerRech.id = "rech-card-live-timer";
            timerRech.style.cssText = "margin-top:6px;padding:5px 8px;background:#451a03;border:1px solid #f59e0b;border-radius:5px;color:#fde047;font-size:0.84rem;font-weight:bold;";
            topDiv.appendChild(timerRech);
        }
               const bottomDiv = document.createElement("div");
        const costsDiv = document.createElement("div"); costsDiv.className = "card-costs";
        costsDiv.textContent = "Coût : Métaux " + cout.metaux + (cout.metauxRares > 0 ? " | Rares " + cout.metauxRares : "") + " | Durée : " + formatDureeSecondes(dureeSec);
        const btn = document.createElement("button");
        const nbEnFileRech = (rechEnCours ? 1 : 0) + ((gameState.filesProduction && gameState.filesProduction.fileRecherches) ? gameState.filesProduction.fileRecherches.length : 0);
        if (biblioLvl <= 0) { btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert Bibliothèque Niv. 1"; }
        else if (nbEnFileRech >= getMaxFileRecherches()) { btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "File recherche pleine (" + nbEnFileRech + "/" + getMaxFileRecherches() + ")"; }
        else if (!pre.ok) { btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert : " + pre.manquants.join(", "); }
        else if (bloqueParBiblio) { btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert Bibliothèque Niv. " + (rech.niveau + 1); }
        else { btn.textContent = "Rechercher (Niv. " + (rech.niveau + 1) + ")"; btn.onclick = function() { lancerRecherche(index); }; }
        bottomDiv.appendChild(costsDiv); bottomDiv.appendChild(btn);
        card.appendChild(topDiv); card.appendChild(bottomDiv);
        container.appendChild(card);
    });
}
function getMaxFileRecherches() {
    const bonusBande = (typeof getBatimentBandeNiveau === "function") ? getBatimentBandeNiveau("centre_recherche") : 0;
    return 1 + bonusBande;
}

function lancerRecherche(index) {
    const ctx = getActiveQuartierContext();
    const biblioLvl = getBatCivilLevel("bibliotheque");
    if (biblioLvl <= 0) { alert("Construisez d'abord la Bibliothèque municipale !"); return; }
    if (!gameState.filesProduction) gameState.filesProduction = { batiments: [], recherche: null, fileRecherches: [], armee: null, defense: null };
    if (!Array.isArray(gameState.filesProduction.fileRecherches)) gameState.filesProduction.fileRecherches = [];

    const nbEnCours = (gameState.filesProduction.recherche ? 1 : 0) + gameState.filesProduction.fileRecherches.length;
    if (nbEnCours >= getMaxFileRecherches()) {
        alert("File de recherche pleine (" + nbEnCours + " / " + getMaxFileRecherches() + ") ! Améliorez le Centre de Recherche Collectif (Bande) pour programmer plus de recherches.");
        return;
    }

    const rech = gameState.recherches[index];
    const pre = verifierPrerequis(rech.id);
    if (!pre.ok) { alert("Prérequis manquants : " + pre.manquants.join(", ")); return; }

    const dejaEnFile = (gameState.filesProduction.recherche && gameState.filesProduction.recherche.id === rech.id ? 1 : 0) +
        gameState.filesProduction.fileRecherches.filter(function(x) { return x.id === rech.id; }).length;
    const nivCible = rech.niveau + dejaEnFile + 1;
    if (nivCible > biblioLvl) { alert("Améliorez votre Bibliothèque au niveau " + nivCible + " !"); return; }

    const cout = getCoutRecherche(rech);
    if (ctx.ressources.metaux < cout.metaux) { alert("Pas assez de Métaux !"); return; }
    if (ctx.ressources.metauxRares < cout.metauxRares) { alert("Pas assez de Métaux rares !"); return; }

    ctx.ressources.metaux -= cout.metaux;
    ctx.ressources.metauxRares -= cout.metauxRares;
    const now = Date.now();
    const dureeSec = getDureeRechercheSec(Object.assign({}, rech, cout));
    const itemRech = {
        id: rech.id, nom: rech.nom, cibleNiv: nivCible,
        coutMetaux: cout.metaux, coutMetauxRares: cout.metauxRares,
        dureeSec: dureeSec,
        debutTimestamp: now, finTimestamp: now + (dureeSec * 1000)
    };

    if (!gameState.filesProduction.recherche) {
        gameState.filesProduction.recherche = itemRech;
    } else {
        gameState.filesProduction.fileRecherches.push(itemRech);
    }
    saveCurrentPlayerState();
    renderTout();
}
let _deplacementsEnCoursDeTraitement = false;
async function traiterDeplacementsTempsReel() {
    if (!Array.isArray(gameState.deplacementsEnCours)) gameState.deplacementsEnCours = new Array();
    if (_deplacementsEnCoursDeTraitement) return;
    _deplacementsEnCoursDeTraitement = true;
    try {
        const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
        let modifie = false;
        const restants = new Array();

        for (let i = 0; i < gameState.deplacementsEnCours.length; i++) {
            const tr = gameState.deplacementsEnCours[i];

            if (!tr.resoluAller && now >= tr.arriveeTimestamp) {
                tr.resoluAller = true;
                modifie = true;

                if (tr.type === "attaque") {
                    if (typeof resoudreImpactRaid === "function") await resoudreImpactRaid(tr);
                    if (!tr.unites || tr.unites.length === 0) continue;
                    tr.phase = "Retour";
                } else if (tr.type === "espionnage") {
                    if (typeof resoudreImpactEspionnage === "function") await resoudreImpactEspionnage(tr);
                    if ((tr.espionsQty || 0) <= 0) continue;
                    tr.phase = "Retour";
                } else if (tr.type === "reclamer") {
                    if ((gameState.colonies || new Array()).length < getMaxColoniesJoueur() && estQuartierLibrePourColonisation(tr.cible.pays, tr.cible.ville, tr.cible.quartier)) {
                        const numCol = (gameState.colonies || new Array()).length + 1;
                        gameState.colonies.push(createDefaultColonyState(tr.cible.pays, tr.cible.ville, tr.cible.quartier, "Colonie #" + numCol + " (" + tr.cible.ville + " #" + tr.cible.quartier + ")"));
                        ajouterRapportCourrier("🚩 Nouveau quartier fondé !", "Votre Convoi exceptionnel a fondé une colonie à " + tr.cible.pays + " - " + tr.cible.ville + " (Quartier #" + tr.cible.quartier + ").");
                        continue;
                    } else {
                        tr.phase = "Retour (Zone occupée)";
                        tr.retourTimestamp = now + (tr.dureeAllerMs || (tr.arriveeTimestamp - tr.debutTimestamp));
                        ajouterRapportCourrier("⚠️ Colonisation annulée", "La zone était déjà occupée à l'arrivée. Le convoi fait demi-tour.");
                    }
                } else if (tr.type === "demenager") {
                    gameState.joueur.pays = tr.cible.pays;
                    gameState.joueur.ville = tr.cible.ville;
                    gameState.joueur.quartier = tr.cible.quartier;
                    gameState.demenagement.dernierDemenagementTimestamp = now;
                    gameState.demenagement.finPenaliteTimestamp = now + (10 * 3600 * 1000);
                    ajouterRapportCourrier("Déménagement terminé", "Installé à " + tr.cible.pays + " - " + tr.cible.ville + " #" + tr.cible.quartier + ".");
                    continue;
                } else if (tr.type === "convoi_interne") {
                    const zoneDest = (tr.destZoneId && tr.destZoneId !== "main")
                        ? ((gameState.colonies || new Array()).find(function(c) { return c.id === tr.destZoneId; }) || gameState)
                        : gameState;
                    if (tr.butin && zoneDest && zoneDest.ressources) {
                        Object.keys(tr.butin).forEach(function(k) {
                            zoneDest.ressources[k] = (zoneDest.ressources[k] || 0) + (tr.butin[k] || 0);
                        });
                    }
                    if (tr.modeConvoi === "stationner") {
                        (tr.unites || new Array()).forEach(function(u) {
                            const destU = (zoneDest.unitesSol || new Array()).find(function(x) { return x.id === u.id; }) || (zoneDest.vehicules || new Array()).find(function(x) { return x.id === u.id; });
                            if (destU) destU.quantite += u.qty;
                        });
                        ajouterRapportCourrier("🏕️ Redéploiement terminé", "Votre convoi a déchargé ses ressources et stationné ses troupes à " + tr.destination + ".");
                        continue;
                    } else {
                        tr.phase = "Retour";
                    }
                } else if (tr.type === "renfort_allie") {
                    const monMail = (currentAccountEmail || "").trim().toLowerCase();
                    if (!Array.isArray(gameState.renfortsEnvoyes)) gameState.renfortsEnvoyes = new Array();
                    const renfortId = "renf_" + now + "_" + Math.floor(Math.random() * 1000);
                    gameState.renfortsEnvoyes.push({
                        id: renfortId,
                        cibleEmail: tr.cible.email,
                        ciblePseudo: tr.cible.nom,
                        pays: tr.cible.pays,
                        ville: tr.cible.ville,
                        quartier: tr.cible.quartier,
                        modeRenfort: tr.modeRenfort,
                        origineZoneId: tr.origineZoneId || "main",
                        unites: tr.unites
                    });
                    if (typeof cloudPosterCourrierDirect === "function" && tr.cible.email) {
                        cloudPosterCourrierDirect(tr.cible.email, {
                            id: "renf_in_" + renfortId,
                            categorie: "rapport",
                            sousType: "renfort_arrivee",
                            renfortData: {
                                id: renfortId,
                                expediteurEmail: monMail,
                                pseudo: gameState.joueur.pseudo,
                                modeRenfort: tr.modeRenfort,
                                pays: tr.cible.pays,
                                ville: tr.cible.ville,
                                quartier: tr.cible.quartier,
                                origineZoneId: tr.origineZoneId || "main",
                                unites: tr.unites
                            },
                            expediteur: gameState.joueur.pseudo,
                            sujet: "🛡️ Renforts arrivés : " + gameState.joueur.pseudo,
                            contenu: gameState.joueur.pseudo + " a stationné des renforts sur votre quartier " + tr.cible.ville + " #" + tr.cible.quartier + " : " + (tr.unites || new Array()).map(function(u) { return u.qty + "x " + u.nom; }).join(", "),
                            date: new Date().toLocaleString("fr-FR"),
                            lu: false
                        });
                    }
                    ajouterRapportCourrier("🛡️ Renforts déployés chez " + tr.cible.nom, "Vos troupes sont arrivées en garnison chez " + tr.cible.nom + " (" + tr.cible.ville + " #" + tr.cible.quartier + ").");
                    continue;
                }
            }

            if (tr.resoluAller && now >= tr.retourTimestamp) {
                modifie = true;
                const zoneRetour = (tr.origineZoneId && tr.origineZoneId !== "main")
                    ? ((gameState.colonies || new Array()).find(function(c) { return c.id === tr.origineZoneId; }) || gameState)
                    : gameState;
                if (tr.type === "attaque" || tr.type === "convoi_interne") {
                    (tr.unites || new Array()).forEach(function(u) {
                        const orig = zoneRetour.unitesSol.find(function(x) { return x.id === u.id; }) || zoneRetour.vehicules.find(function(x) { return x.id === u.id; });
                        if (orig) orig.quantite += u.qty;
                    });
                    if (tr.type === "attaque" && tr.butin) {
                        const capsRet = getCapacitesStockageZone(zoneRetour);
                        zoneRetour.ressources.nourriture = Math.min(capsRet.nourriture, zoneRetour.ressources.nourriture + (tr.butin.nourriture || 0));
                        zoneRetour.ressources.eau = Math.min(capsRet.eau, zoneRetour.ressources.eau + (tr.butin.eau || 0));
                        zoneRetour.ressources.metaux = Math.min(capsRet.metaux, zoneRetour.ressources.metaux + (tr.butin.metaux || 0));
                        zoneRetour.ressources.metauxRares = Math.min(capsRet.metauxRares, zoneRetour.ressources.metauxRares + (tr.butin.metauxRares || 0));
                        zoneRetour.ressources.carburant = Math.min(capsRet.carburant, zoneRetour.ressources.carburant + (tr.butin.carburant || 0));
                    }
                    ajouterRapportCourrier("Retour de convoi", "Vos troupes sont rentrées à " + tr.origine + ".");
                } else if (tr.type === "espionnage") {
                    const esp = zoneRetour.unitesSol.find(function(x) { return x.id === "espion"; });
                    if (esp && tr.espionsQty > 0) esp.quantite += tr.espionsQty;
                    ajouterRapportCourrier("Retour de l'Espionne", "Votre Espionne est rentrée à " + tr.origine + ".");
                } else if (tr.type === "reclamer") {
                    const convoi = zoneRetour.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
                    if (convoi) convoi.quantite += 1;
                }
                continue;
            }
            restants.push(tr);
        }

        gameState.deplacementsEnCours = restants;
        if (modifie) {
            saveCurrentPlayerState();
            renderTout();
        }
        renderDeplacementsTable();
    } finally {
        _deplacementsEnCoursDeTraitement = false;
    }
}
function renderDeplacementsTable() {
    const tbody = document.getElementById("active-travels-body");
    if (!tbody) return;
    tbody.innerHTML = "";
    const liste = gameState.deplacementsEnCours || new Array();
    if (liste.length === 0) {
        tbody.innerHTML = "<tr><td colspan='6' style='text-align:center;color:#a8a29e;'>Aucun déplacement en cours.</td></tr>";
        return;
    }
    const now = Date.now();
    liste.forEach(function(tr) {
        const cibleTs = tr.resoluAller ? tr.retourTimestamp : tr.arriveeTimestamp;
        const resteSec = Math.max(0, Math.ceil((cibleTs - now) / 1000));
        const row = document.createElement("tr");
        row.style.cursor = "pointer";
        row.onclick = function() { ouvrirDetailDeplacement(tr.id); };
        row.innerHTML = "<td>" + tr.labelMission + "</td>" +
            "<td>" + tr.phase + "</td>" +
            "<td>" + tr.origine + "</td>" +
            "<td>" + tr.destination + "</td>" +
            "<td>" + tr.speedPct + " %</td>" +
            "<td><strong>" + formatDureeSecondes(resteSec) + "</strong></td>";
        tbody.appendChild(row);
    });
}
function ouvrirDetailDeplacement(id) {
const tr = (gameState.deplacementsEnCours || []).find(function(x) { return x.id === id; });
if (!tr) return;
const now = Date.now();
const cibleTs = tr.resoluAller ? tr.retourTimestamp : tr.arriveeTimestamp;
const resteSec = Math.max(0, Math.ceil((cibleTs - now) / 1000));
document.getElementById("tdetail-title").textContent = "Détail : " + tr.labelMission;
document.getElementById("tdetail-body").textContent =
"Mission : " + tr.labelMission + " (" + tr.phase + ")\n" +
"Origine : " + tr.origine + "\nDestination : " + tr.destination + "\n" +
"Temps restant : " + formatDureeSecondes(resteSec);
document.getElementById("travel-detail-modal").classList.remove("hidden");
}
// =========================================================
// COURRIER, CONVERSATIONS & TROC ENTRE JOUEURS
// =========================================================
let destinatairePonctuelCarte = null;

function ajouterRapportCourrier(titre, contenu) {
    if (!gameState) return;
    if (!Array.isArray(gameState.courrier)) gameState.courrier = new Array();
    gameState.courrier.unshift({
        id: "mail_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        categorie: "rapport",
        expediteur: "Commandement",
        sujet: titre,
        titre: titre,
        contenu: contenu,
        date: new Date().toLocaleString("fr-FR"),
        lu: false
    });
    if (gameState.courrier.length > 200) gameState.courrier.length = 200;
}

function switchMailTab(tab) {
    const panels = { rapports: "mpanel-rapports", joueurs: "mpanel-joueurs", ecrire: "mpanel-ecrire" };
    const tabs = { rapports: "mtab-rapports", joueurs: "mtab-joueurs", ecrire: "mtab-ecrire" };
    Object.keys(panels).forEach(function(k) {
        const p = document.getElementById(panels[k]);
        const t = document.getElementById(tabs[k]);
        if (p) p.classList.toggle("hidden", k !== tab);
        if (t) t.classList.toggle("active", k === tab);
    });
}

function remplirDestinatairesCourrier() {
    const sel = document.getElementById("mail-to-select");
    if (!sel) return;
    const prevVal = sel.value;
    sel.innerHTML = "";
    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    const contactsMap = new Object();

    // 1. Membres de la bande
    if (gameState.bande && typeof getAllBandes === "function") {
        const bObj = getAllBandes()[gameState.bande.id];
        if (bObj && Array.isArray(bObj.membres)) {
            bObj.membres.forEach(function(m) {
                const mMail = (m.email || "").trim().toLowerCase();
                if (mMail && mMail !== monMail) {
                    contactsMap[mMail] = (m.pseudo || mMail) + " [Bande " + gameState.bande.tag + "]";
                }
            });
        }
    }

        // 2. Amis enregistrés
    const accounts = getAllAccounts();
    (gameState.amis || new Array()).forEach(function(amiMailRaw) {
        const aMail = (amiMailRaw || "").trim().toLowerCase();
        if (!aMail || aMail === monMail) return;
        const pubKey = (typeof getPublicIdPourEmail === "function") ? ("public_" + getPublicIdPourEmail(aMail)) : "";
        const acc = accounts[aMail] || (pubKey ? accounts[pubKey] : null);
        const pseudoAmi = (acc && acc.gameState && acc.gameState.joueur && acc.gameState.joueur.pseudo) ? acc.gameState.joueur.pseudo : aMail.split("@").at(0);
        contactsMap[aMail] = contactsMap[aMail] ? (contactsMap[aMail] + " • Ami") : (pseudoAmi + " (Ami)");
    });

    // 3. Joueur ciblé directement depuis la Carte d'Europe
    if (destinatairePonctuelCarte && destinatairePonctuelCarte.email) {
        const cMail = destinatairePonctuelCarte.email.trim().toLowerCase();
        if (cMail && cMail !== monMail && !contactsMap[cMail]) {
            contactsMap[cMail] = (destinatairePonctuelCarte.pseudo || cMail) + " (Contact Carte)";
        }
    }

    Object.keys(contactsMap).forEach(function(mailKey) {
        const opt = document.createElement("option");
        opt.value = mailKey;
        opt.textContent = contactsMap[mailKey];
        if (destinatairePonctuelCarte && destinatairePonctuelCarte.email === mailKey) opt.selected = true;
        else if (prevVal && prevVal === mailKey) opt.selected = true;
        sel.appendChild(opt);
    });

    if (sel.options.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Aucun ami ni membre de bande (passez par la Carte pour écrire à un voisin)";
        sel.appendChild(opt);
    }
    onMailTypeChange();
}

function ouvrirMessageDirectJoueur(email, pseudo) {
    const mailClean = (email || "").trim().toLowerCase();
    if (!mailClean) return;
    destinatairePonctuelCarte = { email: mailClean, pseudo: pseudo || mailClean };
    const navBtn = document.getElementById("nav-courrier");
    showSection("courrier", navBtn);
    switchMailTab("ecrire");
    remplirDestinatairesCourrier();
    const sel = document.getElementById("mail-to-select");
    if (sel) sel.value = mailClean;
}

function onMailTypeChange() {
    const type = document.getElementById("mail-type-select").value;
    const tradeBox = document.getElementById("mail-trade-fields");
    const inviteBox = document.getElementById("mail-invite-fields");
    if (tradeBox) tradeBox.classList.toggle("hidden", type !== "echange");
    if (inviteBox) {
        inviteBox.classList.toggle("hidden", type !== "invite_bande");
        const info = document.getElementById("mail-invite-info");
        if (info) {
            info.textContent = gameState.bande
                ? ("Vous invitez ce survivant à rejoindre votre bande : " + gameState.bande.nom + " [" + gameState.bande.tag + "]")
                : "⚠️ Vous n'appartenez à aucune bande actuellement.";
        }
    }
    if (type === "echange") recalculerApercuTrocJoueur();
}

function recalculerApercuTrocJoueur() {
    const preview = document.getElementById("mail-trade-tax-preview");
    const toEmail = (document.getElementById("mail-to-select").value || "").trim().toLowerCase();
    if (!preview) return;
    let memeBande = false;
    if (toEmail && gameState.bande && typeof getAllBandes === "function") {
        const bObj = getAllBandes()[gameState.bande.id];
        if (bObj && Array.isArray(bObj.membres) && bObj.membres.some(function(m) { return (m.email || "").trim().toLowerCase() === toEmail; })) {
            memeBande = true;
        }
    }
    const taxe = memeBande ? 5 : 10;
    preview.textContent = "Taxe de transport radio-convoi : " + taxe + " % (" + (memeBande ? "Membre de votre Bande" : "Hors Bande") + ")";
}

function envoyerMessageJoueur() {
    const sel = document.getElementById("mail-to-select");
    const toEmail = (sel.value || "").trim().toLowerCase();
    const optSel = (sel.options && sel.selectedIndex >= 0) ? sel.options[sel.selectedIndex] : null;
    const destLabel = optSel ? optSel.textContent.split(" (")[0].split(" [")[0] : toEmail;
    const type = document.getElementById("mail-type-select").value;
    const sujet = document.getElementById("mail-subject-input").value.trim() || "Transmission radio";
    const corps = document.getElementById("mail-body-input").value.trim();
    if (!toEmail) { alert("Aucun destinataire sélectionné !"); return; }
    if (!corps && type === "message") { alert("Écrivez un message avant d'envoyer !"); return; }

    const nowStr = new Date().toLocaleString("fr-FR");
    const threadId = "conv_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    const monMail = (currentAccountEmail || "").trim().toLowerCase();

    const entreeFil = {
        auteur: gameState.joueur.pseudo,
        auteurEmail: monMail,
        texte: corps || "(Proposition jointe)",
        date: nowStr
    };

    const msgObj = {
        id: threadId,
        threadId: threadId,
        categorie: "joueur",
        sousType: type,
        expediteur: gameState.joueur.pseudo,
        expediteurEmail: monMail,
        destinatairePseudo: destLabel,
        destinataireEmail: toEmail,
        sujet: sujet,
        contenu: corps || "(Sans texte)",
        messagesFil: [entreeFil],
        date: nowStr,
        lu: false
    };

    if (type === "echange") {
        const ctx = getActiveQuartierContext();
        const giveRes = document.getElementById("mail-trade-give-res").value;
        const giveQty = Math.max(1, Math.floor(Number(document.getElementById("mail-trade-give-qty").value) || 0));
        const wantRes = document.getElementById("mail-trade-want-res").value;
        const wantQty = Math.max(1, Math.floor(Number(document.getElementById("mail-trade-want-qty").value) || 0));
        if (ctx.ressources[giveRes] < giveQty) { alert("Ressources insuffisantes dans votre quartier actif !"); return; }
        ctx.ressources[giveRes] -= giveQty;
        msgObj.troc = { giveRes: giveRes, giveQty: giveQty, wantRes: wantRes, wantQty: wantQty, statut: "en_attente" };
    } else if (type === "invite_bande") {
        if (!gameState.bande) { alert("Vous devez faire partie d'une bande pour inviter un joueur !"); return; }
        msgObj.inviteBande = { id: gameState.bande.id, nom: gameState.bande.nom, tag: gameState.bande.tag, statut: "en_attente" };
    }

    if (typeof cloudPosterCourrierDirect === "function") {
        cloudPosterCourrierDirect(toEmail, msgObj);
    }

    // Ajouter aussi une copie locale dans notre propre fil de conversation
    const copieLocale = JSON.parse(JSON.stringify(msgObj));
    copieLocale.lu = true;
    if (copieLocale.troc) delete copieLocale.troc;
    if (copieLocale.inviteBande) delete copieLocale.inviteBande;
    if (!Array.isArray(gameState.courrier)) gameState.courrier = new Array();
    gameState.courrier.unshift(copieLocale);

    saveCurrentPlayerState();
    document.getElementById("mail-subject-input").value = "";
    document.getElementById("mail-body-input").value = "";
    alert("Message envoyé avec succès !");
    switchMailTab("joueurs");
    renderCourrier();
    updateUI();
}

function repondreFilConversation(mailId) {
    const mail = (gameState.courrier || new Array()).find(function(m) { return String(m.id) === String(mailId); });
    const inp = document.getElementById("reply-input-" + mailId);
    if (!mail || !inp) return;
    const texte = inp.value.trim();
    if (!texte) { alert("Écrivez une réponse !"); return; }

    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    const expMail = (mail.expediteurEmail || mail.fromEmail || "").trim().toLowerCase();
    const destMail = (expMail && expMail !== monMail) ? expMail : (mail.destinataireEmail || "").trim().toLowerCase();
    if (!destMail) { alert("Impossible de déterminer l'interlocuteur de cette conversation."); return; }

    const nowStr = new Date().toLocaleString("fr-FR");
    const tid = mail.threadId || String(mail.id);
    mail.threadId = tid;

if (!Array.isArray(mail.messagesFil)) {
mail.messagesFil = [{
auteur: mail.expediteur || "Survivant",
auteurEmail: expMail,
texte: mail.contenu || "",
date: mail.date || ""
}];
}
const nouvelleEntree = {
auteur: gameState.joueur.pseudo,
auteurEmail: monMail,
texte: texte,
date: nowStr
};
mail.messagesFil.push(nouvelleEntree);
mail.date = nowStr;
mail.lu = true;
// Remonter la conversation en tête de liste
gameState.courrier = [mail].concat(gameState.courrier.filter(function(m) { return String(m.id) !== String(mailId); }));
if (typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(destMail, {
id: "rep_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
threadId: tid,
categorie: "joueur",
sousType: "thread_reply",
expediteur: gameState.joueur.pseudo,
expediteurEmail: monMail,
sujet: mail.sujet || "Conversation",
contenu: texte,
replyEntry: nouvelleEntree,
date: nowStr,
lu: false
});
}
inp.value = "";
saveCurrentPlayerState();
renderCourrier();
updateUI();
}
function accepterTrocMessage(mailId) {
const mail = (gameState.courrier || new Array()).find(function(m) { return m.id === mailId; });
if (!mail || !mail.troc || mail.troc.statut !== "en_attente") return;
const ctx = getActiveQuartierContext();
const t = mail.troc;
if (ctx.ressources[t.wantRes] < t.wantQty) { alert("Vous n'avez pas assez de " + nomsRessourcesMarche[t.wantRes] + " !"); return; }
const expEmail = (mail.expediteurEmail || mail.fromEmail || "").trim().toLowerCase();
let memeBande = false;
if (expEmail && gameState.bande && typeof getAllBandes === "function") {
const bObj = getAllBandes()[gameState.bande.id];
if (bObj && Array.isArray(bObj.membres) && bObj.membres.some(function(m) { return (m.email || "").trim().toLowerCase() === expEmail; })) {
memeBande = true;
}
}
const mult = memeBande ? 0.95 : 0.90;
const gainExp = Math.floor(t.wantQty * mult);
ctx.ressources[t.wantRes] -= t.wantQty;
ctx.ressources[t.giveRes] += Math.floor(t.giveQty * mult);
t.statut = "accepte";
mail.lu = true;
if (typeof cloudPosterCourrierDirect === "function" && expEmail) {
cloudPosterCourrierDirect(expEmail, {
id: "troc_ok_" + Date.now(),
categorie: "joueur",
sousType: "admin_gift",
giftData: { resKey: t.wantRes, qty: gainExp },
expediteur: gameState.joueur.pseudo,
sujet: "✅ Échange accepté : +" + gainExp + " " + nomsRessourcesMarche[t.wantRes],
contenu: gameState.joueur.pseudo + " a accepté votre proposition de troc. Vous avez reçu +" + gainExp + " " + nomsRessourcesMarche[t.wantRes] + " !",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
saveCurrentPlayerState();
renderCourrier();
updateUI();
alert("Échange validé !");
}
function accepterInvitationBandeMessage(mailId) {
const mail = (gameState.courrier || new Array()).find(function(m) { return m.id === mailId; });
if (!mail || !mail.inviteBande || mail.inviteBande.statut !== "en_attente") return;
if (gameState.bande) { alert("Quittez d'abord votre bande actuelle !"); return; }
gameState.bande = { id: mail.inviteBande.id, nom: mail.inviteBande.nom, tag: mail.inviteBande.tag, role: "Membre" };
mail.inviteBande.statut = "accepte";
mail.lu = true;
saveCurrentPlayerState();
renderTout();
alert("Bienvenue dans la bande " + mail.inviteBande.nom + " !");
}
function marquerToutCourrierLu() {
(gameState.courrier || new Array()).forEach(function(m) { m.lu = true; });
saveCurrentPlayerState();
renderCourrier();
updateUI();
}
function supprimerMessageCourrier(mailId) {
    if (!gameState) return;
    if (!Array.isArray(gameState.courrierSupprimesIds)) gameState.courrierSupprimesIds = new Array();
    const idStr = String(mailId);
    if (gameState.courrierSupprimesIds.indexOf(idStr) === -1) {
        gameState.courrierSupprimesIds.push(idStr);
    }
    gameState.courrier = (gameState.courrier || new Array()).filter(function(m) {
        return String(m.id) !== idStr;
    });
    saveCurrentPlayerState();
    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    if (monMail && typeof cloudPushRow === "function") {
        delete cloudDernierPush["boite_" + monMail];
        cloudPushRow("boite_" + monMail, gameState.courrier);
    }
    renderCourrier();
    updateUI();
}
function envoyerDemandeAmiJoueur(cibleEmail, ciblePseudo) {
    const mailClean = (cibleEmail || "").trim().toLowerCase();
    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    if (!mailClean || mailClean === monMail) return;
    if (!Array.isArray(gameState.amis)) gameState.amis = new Array();
    if (!Array.isArray(gameState.demandesAmisEnvoyees)) gameState.demandesAmisEnvoyees = new Array();
    if (gameState.amis.indexOf(mailClean) !== -1) { alert("Vous êtes déjà amis !"); return; }
    if (gameState.demandesAmisEnvoyees.indexOf(mailClean) !== -1) { alert("Demande d'ami déjà envoyée !"); return; }

    gameState.demandesAmisEnvoyees.push(mailClean);
    saveCurrentPlayerState();

    if (typeof cloudPosterCourrierDirect === "function") {
        cloudPosterCourrierDirect(mailClean, {
            id: "ami_req_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
            categorie: "joueur",
            sousType: "demande_ami",
            statutAction: "en_attente",
            expediteur: gameState.joueur.pseudo,
            expediteurEmail: monMail,
            sujet: "🤝 Demande d'ami de " + gameState.joueur.pseudo,
            contenu: gameState.joueur.pseudo + " souhaite vous ajouter à sa liste d'amis.",
            date: new Date().toLocaleString("fr-FR"),
            lu: false
        });
    }

    updateMap();
    alert("🤝 Demande d'ami envoyée à " + (ciblePseudo || mailClean) + " !");
}

function accepterDemandeAmiMessage(mailId) {
    const mail = (gameState.courrier || new Array()).find(function(m) { return String(m.id) === String(mailId); });
    if (!mail || mail.statutAction !== "en_attente") return;
    const expMail = (mail.expediteurEmail || mail.fromEmail || "").trim().toLowerCase();
    const monMail = (currentAccountEmail || "").trim().toLowerCase();
    if (!expMail) return;

    if (!Array.isArray(gameState.amis)) gameState.amis = new Array();
    if (gameState.amis.indexOf(expMail) === -1) gameState.amis.push(expMail);
    gameState.demandesAmisEnvoyees = (gameState.demandesAmisEnvoyees || new Array()).filter(function(e) { return e !== expMail; });
    mail.statutAction = "accepte";
    mail.lu = true;

           if (typeof cloudPosterCourrierDirect === "function") {
        cloudPosterCourrierDirect(expMail, {
            id: "ami_ok_" + Date.now(),
            categorie: "joueur",
            sousType: "ami_accepte",
            amiEmail: monMail,
            expediteur: gameState.joueur.pseudo,
            sujet: "✅ " + gameState.joueur.pseudo + " a accepté votre demande d'ami",
            contenu: "Vous êtes désormais amis avec " + gameState.joueur.pseudo + " !",
            date: new Date().toLocaleString("fr-FR"),
            lu: false
        });
    }

    saveCurrentPlayerState();
    remplirDestinatairesCourrier();
    renderCourrier();
    updateMap();
    updateUI();
    alert("✅ Vous êtes maintenant amis avec " + (mail.expediteur || expMail) + " !");
}

function refuserDemandeAmiMessage(mailId) {
    const mail = (gameState.courrier || new Array()).find(function(m) { return String(m.id) === String(mailId); });
    if (!mail) return;
    mail.statutAction = "refuse";
    mail.lu = true;
    saveCurrentPlayerState();
    renderCourrier();
    updateUI();
}
function renderCourrier() {
    const pRap = document.getElementById("mpanel-rapports");
    const pJou = document.getElementById("mpanel-joueurs");
    if (!pRap || !pJou) return;
    pRap.innerHTML = "";
    pJou.innerHTML = "";
    const liste = gameState.courrier || new Array();
    const rapports = liste.filter(function(m) { return m.categorie !== "joueur"; });
    const msgsJoueurs = liste.filter(function(m) { return m.categorie === "joueur"; });
    const monMail = (currentAccountEmail || "").trim().toLowerCase();

    if (rapports.length === 0) {
        pRap.innerHTML = "<p style='color:#a8a29e;'>Aucun rapport de combat, espionnage ou convoi pour le moment.</p>";
    } else {
        rapports.forEach(function(m) {
            const card = document.createElement("div");
            card.className = "logistics-summary";
            card.style.marginBottom = "10px";
            card.style.borderColor = m.lu ? "#44403c" : "#f59e0b";
            const sujetTxt = m.sujet || m.titre || "Rapport";
            card.innerHTML = "<strong style='color:#fbbf24;'>" + sujetTxt + "</strong> <small style='color:#a8a29e;'>(" + (m.date || "") + ")</small><pre style='white-space:pre-wrap;font-family:inherit;margin-top:6px;color:#e7e5e4;'>" + (m.contenu || "") + "</pre>";
            card.onclick = function() { m.lu = true; saveCurrentPlayerState(); updateUI(); card.style.borderColor = "#44403c"; };

            const btnDel = document.createElement("button");
            btnDel.type = "button";
            btnDel.textContent = "🗑️ Supprimer";
            btnDel.style.cssText = "margin-top:8px;padding:4px 10px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;";
            btnDel.onclick = function(e) { e.stopPropagation(); supprimerMessageCourrier(m.id); };
            card.appendChild(btnDel);

            pRap.appendChild(card);
        });
    }

    if (msgsJoueurs.length === 0) {
        pJou.innerHTML = "<p style='color:#a8a29e;'>Aucun message de survivant.</p>";
    } else {
        msgsJoueurs.forEach(function(m) {
            const card = document.createElement("div");
            card.className = "logistics-summary";
            card.style.marginBottom = "12px";
            card.style.borderColor = m.lu ? "#44403c" : "#f59e0b";

            const expMail = (m.expediteurEmail || m.fromEmail || "").trim().toLowerCase();
            const interlocuteur = (expMail && expMail !== monMail) ? (m.expediteur || expMail) : (m.destinatairePseudo || m.expediteur || "Survivant");
            const sujetTxt = m.sujet || m.titre || "Message";

            const fil = Array.isArray(m.messagesFil) && m.messagesFil.length > 0
                ? m.messagesFil
                : [{ auteur: m.expediteur || "Survivant", auteurEmail: expMail, texte: m.contenu || "", date: m.date || "" }];

            let filHtml = "<div style='margin-top:8px;display:flex;flex-direction:column;gap:6px;'>";
            fil.forEach(function(msgItem) {
                const estDeMoi = (msgItem.auteurEmail || "").trim().toLowerCase() === monMail;
                const couleurAuteur = estDeMoi ? "#4ade80" : "#fbbf24";
                const bordureMsg = estDeMoi ? "#166534" : "#57534e";
                filHtml += "<div style='background:#1c1917;border-left:3px solid " + bordureMsg + ";padding:6px 10px;border-radius:4px;'>" +
                    "<div style='font-size:0.8rem;color:" + couleurAuteur + ";'><strong>" + (msgItem.auteur || "Survivant") + "</strong> • <span style='color:#a8a29e;'>" + (msgItem.date || "") + "</span></div>" +
                    "<div style='margin-top:3px;color:#e7e5e4;white-space:pre-wrap;'>" + (msgItem.texte || "") + "</div>" +
                "</div>";
            });
            filHtml += "</div>";

            let extraHtml = "";
            if (m.troc) {
                extraHtml += "<div style='margin-top:6px;color:#86efac;'>Proposition : Vous recevez " + m.troc.giveQty + " " + nomsRessourcesMarche[m.troc.giveRes] + " contre " + m.troc.wantQty + " " + nomsRessourcesMarche[m.troc.wantRes] + " (" + m.troc.statut + ")</div>";
            }
            if (m.inviteBande) {
                extraHtml += "<div style='margin-top:6px;color:#93c5fd;'>Invitation Bande : " + m.inviteBande.nom + " [" + m.inviteBande.tag + "] (" + m.inviteBande.statut + ")</div>";
            }

            card.innerHTML = "<strong style='color:#fbbf24;'>💬 Conversation avec " + interlocuteur + " — " + sujetTxt + "</strong> <small style='color:#a8a29e;'>(" + (m.date || "") + ")</small>" + filHtml + extraHtml;
            card.onclick = function() { if (!m.lu) { m.lu = true; saveCurrentPlayerState(); updateUI(); card.style.borderColor = "#44403c"; } };

            const peutRepondre = Boolean((expMail && expMail !== monMail) || (m.destinataireEmail && m.destinataireEmail !== monMail));
            if (peutRepondre) {
                const replyBox = document.createElement("div");
                replyBox.style.cssText = "display:flex;gap:6px;margin-top:8px;";
                replyBox.onclick = function(e) { e.stopPropagation(); };

                const inpRep = document.createElement("input");
                inpRep.type = "text";
                inpRep.id = "reply-input-" + m.id;
                inpRep.placeholder = "Écrire une réponse à la suite...";
                inpRep.style.cssText = "flex:1;padding:6px 8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;";
                inpRep.onkeydown = function(e) { if (e.key === "Enter") repondreFilConversation(m.id); };

                const btnRep = document.createElement("button");
                btnRep.type = "button";
                btnRep.textContent = "💬 Répondre";
                btnRep.onclick = function() { repondreFilConversation(m.id); };

                replyBox.appendChild(inpRep);
                replyBox.appendChild(btnRep);
                card.appendChild(replyBox);
            }

            const actionsRow = document.createElement("div");
            actionsRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;";

            if (m.troc && m.troc.statut === "en_attente") {
                const btnAcc = document.createElement("button");
                btnAcc.textContent = "✅ Accepter l'échange";
                btnAcc.onclick = function(e) { e.stopPropagation(); accepterTrocMessage(m.id); };
                actionsRow.appendChild(btnAcc);
            }
            if (m.inviteBande && m.inviteBande.statut === "en_attente") {
                const btnInv = document.createElement("button");
                btnInv.textContent = "🛡️ Rejoindre la Bande";
                btnInv.onclick = function(e) { e.stopPropagation(); accepterInvitationBandeMessage(m.id); };
                actionsRow.appendChild(btnInv);
            }
                                    if (m.sousType === "demande_ami" && (!m.statutAction || m.statutAction === "en_attente")) {
                const btnAmiAcc = document.createElement("button");
                btnAmiAcc.textContent = "✅ Accepter l'ami";
                btnAmiAcc.onclick = function(e) { e.stopPropagation(); accepterDemandeAmiMessage(m.id); };

                const btnAmiRef = document.createElement("button");
                btnAmiRef.textContent = "❌ Refuser";
                btnAmiRef.style.background = "#7f1d1d";
                btnAmiRef.onclick = function(e) { e.stopPropagation(); refuserDemandeAmiMessage(m.id); };

                actionsRow.appendChild(btnAmiAcc);
                actionsRow.appendChild(btnAmiRef);
            }
            if (m.sousType === "alliance_bande" && m.statutAction === "en_attente" && typeof repondreDemandeAllianceBande === "function") {
                const bOk = document.createElement("button"); bOk.textContent = "🤝 Signer l'Alliance";
                bOk.onclick = function(e) { e.stopPropagation(); repondreDemandeAllianceBande(m.id, true); };
                const bNo = document.createElement("button"); bNo.textContent = "❌ Refuser"; bNo.style.background = "#7f1d1d";
                bNo.onclick = function(e) { e.stopPropagation(); repondreDemandeAllianceBande(m.id, false); };
                actionsRow.appendChild(bOk); actionsRow.appendChild(bNo);
            }
            if (m.sousType === "paix_bande" && m.statutAction === "en_attente" && typeof repondreDemandePaixBande === "function") {
                const bOk = document.createElement("button"); bOk.textContent = "🕊️ Accepter la Paix";
                bOk.onclick = function(e) { e.stopPropagation(); repondreDemandePaixBande(m.id, true); };
                const bNo = document.createElement("button"); bNo.textContent = "❌ Refuser"; bNo.style.background = "#7f1d1d";
                bNo.onclick = function(e) { e.stopPropagation(); repondreDemandePaixBande(m.id, false); };
                actionsRow.appendChild(bOk); actionsRow.appendChild(bNo);
            }

            const btnDelJ = document.createElement("button");
            btnDelJ.type = "button";
            btnDelJ.textContent = "🗑️ Supprimer";
            btnDelJ.style.cssText = "padding:4px 10px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;";
            btnDelJ.onclick = function(e) { e.stopPropagation(); supprimerMessageCourrier(m.id); };
            actionsRow.appendChild(btnDelJ);

            card.appendChild(actionsRow);
            pJou.appendChild(card);
        });
    }
}
// =========================================================
// ARMÉE & DÉFENSES
// =========================================================
function renderArmee() {
const ctx = getActiveQuartierContext();
if (!ctx) return;
renderListeProductionMilitaire(ctx.unitesSol || [], "list-unites-sol", "sol");
renderListeProductionMilitaire(ctx.vehicules || [], "list-vehicules", "vehicule");
}
function renderDefenses() {
const ctx = getActiveQuartierContext();
if (!ctx) return;
renderListeProductionMilitaire(ctx.defenses || [], "list-bat-defenses", "defense");
}
function renderListeProductionMilitaire(liste, containerId, type) {
const container = document.getElementById(containerId);
if (!container) return;
container.innerHTML = "";
const bunkerLvl = getBatMilLevel("bunker");
const caserneLvl = getBatMilLevel("caserne");
const hangarsLvl = getBatMilLevel("hangars");
liste.forEach(function(item, index) {
const pre = verifierPrerequis(item.id);
let batManquant = "";
if (type === "defense" && bunkerLvl <= 0) batManquant = "Bunker Niv. 1";
if (type === "sol" && caserneLvl <= 0) batManquant = "Caserne Niv. 1";
if (type === "vehicule" && hangarsLvl <= 0) batManquant = "Hangars Niv. 1";
const dureeSec = getDureeUnitaireSec(type, item, item);
const card = document.createElement("div");
card.className = "card";
const topDiv = document.createElement("div");
const img = document.createElement("img");
img.src = item.image || ("assets/images/" + item.id + ".png");
img.alt = item.nom;
img.className = "card-img";
img.draggable = false;
img.onerror = function() { this.onerror = null; this.style.display = "none"; };
if (batManquant || !pre.ok) img.classList.add("img-locked");
const title = document.createElement("h3");
title.textContent = item.nom + " (Dispo : " + (item.quantite || 0) + ")";
const statsLine = document.createElement("p");
statsLine.className = "card-effect";
const valDef = (item.defence !== undefined) ? item.defence : (item.defense || 0);
const vitDefMap = { canon_aa: 160, mitrailleuse_toit: 95, tour_garde: 70, bunker_sol: 30 };
const valVit = (type === "defense" && vitDefMap[item.id]) ? vitDefMap[item.id] : (item.vitesse || 0);
statsLine.textContent = "ATQ: " + (item.attaque || 0) + " | DEF: " + valDef + " | VIT: " + valVit + " | Durée/u: " + formatDureeSecondes(dureeSec);
topDiv.appendChild(img);
topDiv.appendChild(title);
topDiv.appendChild(statsLine);
img.style.cursor = "pointer";
img.title = "Cliquez pour voir la fiche technique complète (Vitesse, Cadence, Fret, etc.)";
img.onclick = function() { ouvrirFicheDetailMilitaire(type, index); };
title.style.cursor = "pointer";
title.onclick = function() { ouvrirFicheDetailMilitaire(type, index); };
const bottomDiv = document.createElement("div");
const couts = [];
if (item.coutNourriture > 0) couts.push("Nourr: " + item.coutNourriture);
if (item.coutEau > 0) couts.push("Eau: " + item.coutEau);
if (item.coutMetaux > 0) couts.push("Métaux: " + item.coutMetaux);
if (item.coutMetauxRares > 0) couts.push("Rares: " + item.coutMetauxRares);
if (item.coutCarburant > 0) couts.push("Carb: " + item.coutCarburant);
const costsDiv = document.createElement("div");
costsDiv.className = "card-costs";
costsDiv.textContent = "Coût unitaire : " + couts.join(" | ");
bottomDiv.appendChild(costsDiv);
if (batManquant) {
const btn = document.createElement("button");
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert " + batManquant;
bottomDiv.appendChild(btn);
} else if (!pre.ok) {
const btn = document.createElement("button");
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert : " + pre.manquants.join(", ");
bottomDiv.appendChild(btn);
} else {
const row = document.createElement("div");
row.style.cssText = "display:flex;gap:6px;margin-top:6px;";
const inp = document.createElement("input");
inp.type = "number"; inp.min = "1"; inp.value = "1"; inp.style.width = "70px";
const btn = document.createElement("button");
btn.textContent = type === "defense" ? "Construire" : "Recruter / Produire";
btn.onclick = function() { lancerProductionMilitaire(type, index, parseInt(inp.value, 10) || 1); };
row.appendChild(inp);
row.appendChild(btn);
bottomDiv.appendChild(row);
}
card.appendChild(topDiv);
card.appendChild(bottomDiv);
container.appendChild(card);
});
}
function lancerProductionMilitaire(type, index, qty) {
if (qty <= 0) return;
const ctx = getActiveQuartierContext();
const stats = getStatsGlobales();
if (!ctx.filesProduction) ctx.filesProduction = { batiments: [], armee: null, defense: null };
const fp = ctx.filesProduction;
const liste = type === "sol" ? ctx.unitesSol : (type === "vehicule" ? ctx.vehicules : ctx.defenses);
const item = liste[index];
if (!item) return;
if (type === "defense" && fp.defense) { alert("Une production de défense est déjà en cours !"); return; }
if (type !== "defense" && fp.armee) { alert("Un recrutement ou assemblage est déjà en cours !"); return; }
const capReq = (item.capMilitaire || 1) * qty;
if (stats.capMilitaireUsed + capReq > stats.capMilitaireMax) { alert("Capacité militaire insuffisante !"); return; }
    if (type !== "defense" && (ctx.ressources.nourriture || 0) <= 0) {
        alert("Famine au campement ! Votre stock de Nourriture est à 0 ou en négatif : repassez en positif avant de recruter de nouvelles unités ou véhicules.");
        return;
    }
const totN = (item.coutNourriture || 0) * qty;
const totE = (item.coutEau || 0) * qty;
const totM = (item.coutMetaux || 0) * qty;
const totR = (item.coutMetauxRares || 0) * qty;
const totC = (item.coutCarburant || 0) * qty;
if (ctx.ressources.nourriture < totN || ctx.ressources.eau < totE || ctx.ressources.metaux < totM || ctx.ressources.metauxRares < totR || ctx.ressources.carburant < totC) {
    alert("Ressources insuffisantes pour produire " + qty + "x " + item.nom + " !");
    return;
}
ctx.ressources.nourriture -= totN;
ctx.ressources.eau -= totE;
ctx.ressources.metaux -= totM;
ctx.ressources.metauxRares -= totR;
ctx.ressources.carburant -= totC;
const dureeU = getDureeUnitaireSec(type, item, item);
const entry = {
type: type, id: item.id, nom: item.nom, restants: qty,
capMilitaire: item.capMilitaire || 1,
dureeUniteSec: dureeU,
finUniteTimestamp: Date.now() + dureeU * 1000
};
if (type === "defense") fp.defense = entry;
else fp.armee = entry;
saveCurrentPlayerState();
renderTout();
}
// =========================================================
// POSTE DE COMMANDEMENT & PANEL ADMIN
// =========================================================
function getCleDateJour7J(offsetJours) {
    const d = new Date(Date.now() - (offsetJours || 0) * 86400000);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const j = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + j;
}

function enregistrerStat7Jours(categorie, quantite) {
    if (!gameState || !quantite || quantite <= 0) return;
    if (!gameState.stats7Jours || typeof gameState.stats7Jours !== "object") {
        gameState.stats7Jours = {};
    }
    const cleAuj = getCleDateJour7J(0);
    if (!gameState.stats7Jours[cleAuj]) {
        gameState.stats7Jours[cleAuj] = { ressources: 0, armee: 0, defenses: 0, recherches: 0 };
    }
    gameState.stats7Jours[cleAuj][categorie] = (gameState.stats7Jours[cleAuj][categorie] || 0) + quantite;
}

function enregistrerDuelWanted(pseudoAdverse, emailAdverse, roleMoi, victoireMoi) {
    if (!gameState || !pseudoAdverse) return;
    if (!gameState.historiqueWanted || typeof gameState.historiqueWanted !== "object") {
        gameState.historiqueWanted = {};
    }
    const cle = (emailAdverse && emailAdverse.indexOf("@") !== -1)
        ? emailAdverse.trim().toLowerCase()
        : ("pseudo_" + pseudoAdverse.trim().toLowerCase());

    if (!gameState.historiqueWanted[cle]) {
        gameState.historiqueWanted[cle] = {
            pseudo: pseudoAdverse.trim(),
            email: (emailAdverse || "").trim().toLowerCase(),
            atkVictoires: 0,
            atkDefaites: 0,
            defVictoires: 0,
            defDefaites: 0,
            derniereDate: new Date().toLocaleDateString("fr-FR")
        };
    }
    const entry = gameState.historiqueWanted[cle];
    entry.pseudo = pseudoAdverse.trim();
    if (emailAdverse) entry.email = emailAdverse.trim().toLowerCase();
    entry.derniereDate = new Date().toLocaleDateString("fr-FR");

    if (roleMoi === "attaque") {
        if (victoireMoi) entry.atkVictoires += 1;
        else entry.atkDefaites += 1;
    } else {
        if (victoireMoi) entry.defVictoires += 1;
        else entry.defDefaites += 1;
    }
}

function genererSvgGraphique7Jours() {
    const jours = [];
    for (let i = 6; i >= 0; i--) {
        const cle = getCleDateJour7J(i);
        const parts = cle.split("-");
        const label = parts[2] + "/" + parts[1];
        const st = (gameState.stats7Jours && gameState.stats7Jours[cle])
            ? gameState.stats7Jours[cle]
            : { ressources: 0, armee: 0, defenses: 0, recherches: 0 };
        jours.push({
            label: label,
            ressources: Math.round(st.ressources || 0),
            armee: Math.round(st.armee || 0),
            defenses: Math.round(st.defenses || 0),
            recherches: Math.round(st.recherches || 0)
        });
    }

    const W = 760, H = 220, padL = 48, padR = 20, padT = 20, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const series = [
        { key: "ressources", nom: "Ressources produites", couleur: "#38bdf8" },
        { key: "armee", nom: "Armée construite", couleur: "#f87171" },
        { key: "defenses", nom: "Défenses construites", couleur: "#fbbf24" },
        { key: "recherches", nom: "Recherches améliorées", couleur: "#4ade80" }
    ];

    let gridSvg = "";
    for (let g = 0; g <= 4; g++) {
        const y = padT + (plotH * g) / 4;
        gridSvg += "<line x1='" + padL + "' y1='" + y + "' x2='" + (W - padR) + "' y2='" + y + "' stroke='#44403c' stroke-dasharray='3,3' />";
    }

    let xLabelsSvg = "";
    jours.forEach(function(j, idx) {
        const x = padL + (plotW * idx) / 6;
        xLabelsSvg += "<text x='" + x + "' y='" + (H - 10) + "' fill='#a8a29e' font-size='11' text-anchor='middle'>" + j.label + "</text>";
    });

    let pathsSvg = "";
    series.forEach(function(s) {
        const maxVal = Math.max(1, Math.max.apply(null, jours.map(function(j) { return j[s.key]; })));
        const pts = jours.map(function(j, idx) {
            const x = padL + (plotW * idx) / 6;
            const y = padT + plotH - ((j[s.key] / maxVal) * plotH);
            return x.toFixed(1) + "," + y.toFixed(1);
        });
        pathsSvg += "<polyline fill='none' stroke='" + s.couleur + "' stroke-width='2.6' points='" + pts.join(" ") + "' />";
        jours.forEach(function(j, idx) {
            const x = padL + (plotW * idx) / 6;
            const y = padT + plotH - ((j[s.key] / maxVal) * plotH);
            pathsSvg += "<circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='3.5' fill='" + s.couleur + "'><title>" + s.nom + " (" + j.label + ") : " + j[s.key].toLocaleString("fr-FR") + "</title></circle>";
        });
    });

    const auj = jours[jours.length - 1];
    const legendeHtml = "<div style='display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:0.83rem;'>" +
        series.map(function(s) {
            return "<span style='color:" + s.couleur + ";font-weight:bold;'>● " + s.nom + " (Auj. : " + auj[s.key].toLocaleString("fr-FR") + ")</span>";
        }).join("") +
    "</div>";

    return "<div style='background:#141210;border:1px solid #44403c;border-radius:8px;padding:10px;overflow-x:auto;'>" +
        "<svg viewBox='0 0 " + W + " " + H + "' style='width:100%;max-width:780px;height:auto;display:block;'>" +
            gridSvg + pathsSvg + xLabelsSvg +
        "</svg>" +
        legendeHtml +
    "</div>";
}
function enregistrerStat7Jours(typeStat, quantite) {
    if (!gameState || !quantite || quantite <= 0) return;
    if (!gameState.stats7Jours || typeof gameState.stats7Jours !== "object") gameState.stats7Jours = new Object();
    const d = new Date();
    const cleJour = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (!gameState.stats7Jours[cleJour]) {
        gameState.stats7Jours[cleJour] = { ressources: 0, armee: 0, defenses: 0, recherches: 0 };
    }
    gameState.stats7Jours[cleJour][typeStat] = (gameState.stats7Jours[cleJour][typeStat] || 0) + quantite;

    // Conserver uniquement les 10 derniers jours maximum
    const cles = Object.keys(gameState.stats7Jours).sort();
    while (cles.length > 10) {
        delete gameState.stats7Jours[cles.shift()];
    }
}

function enregistrerDuelPvpWanted(adversaireEmail, adversairePseudo, roleMoi, victoireMoi) {
    if (!gameState || !adversaireEmail) return;
    const mailNorm = adversaireEmail.trim().toLowerCase();
    if (!gameState.historiquePvp || typeof gameState.historiquePvp !== "object") gameState.historiquePvp = new Object();
    if (!gameState.historiquePvp[mailNorm]) {
        gameState.historiquePvp[mailNorm] = {
            email: mailNorm,
            pseudo: adversairePseudo || mailNorm,
            atkTotal: 0, atkVictoires: 0, atkDefaites: 0,
            defTotal: 0, defVictoires: 0, defDefaites: 0,
            dernierDuel: ""
        };
    }
    const entry = gameState.historiquePvp[mailNorm];
    if (adversairePseudo) entry.pseudo = adversairePseudo;
    entry.dernierDuel = new Date().toLocaleDateString("fr-FR");
    if (roleMoi === "attaquant") {
        entry.atkTotal += 1;
        if (victoireMoi) entry.atkVictoires += 1;
        else entry.atkDefaites += 1;
    } else {
        entry.defTotal += 1;
        if (victoireMoi) entry.defVictoires += 1;
        else entry.defDefaites += 1;
    }
}
function enregistrerStat7Jours(typeStat, quantite) {
    if (!gameState || !quantite || quantite <= 0) return;
    if (!gameState.stats7Jours || typeof gameState.stats7Jours !== "object") gameState.stats7Jours = new Object();
    const d = new Date();
    const cleJour = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (!gameState.stats7Jours[cleJour]) {
        gameState.stats7Jours[cleJour] = { ressources: 0, armee: 0, defenses: 0, recherches: 0 };
    }
    gameState.stats7Jours[cleJour][typeStat] = (gameState.stats7Jours[cleJour][typeStat] || 0) + quantite;

    const cles = Object.keys(gameState.stats7Jours).sort();
    while (cles.length > 10) {
        delete gameState.stats7Jours[cles.shift()];
    }
}

function enregistrerDuelPvpWanted(adversaireEmail, adversairePseudo, roleMoi, victoireMoi) {
    if (!gameState || !adversaireEmail) return;
    const mailNorm = adversaireEmail.trim().toLowerCase();
    if (!gameState.historiquePvp || typeof gameState.historiquePvp !== "object") gameState.historiquePvp = new Object();
    if (!gameState.historiquePvp[mailNorm]) {
        gameState.historiquePvp[mailNorm] = {
            email: mailNorm,
            pseudo: adversairePseudo || mailNorm,
            atkTotal: 0, atkVictoires: 0, atkDefaites: 0,
            defTotal: 0, defVictoires: 0, defDefaites: 0,
            dernierDuel: ""
        };
    }
    const entry = gameState.historiquePvp[mailNorm];
    if (adversairePseudo) entry.pseudo = adversairePseudo;
    entry.dernierDuel = new Date().toLocaleDateString("fr-FR");
    if (roleMoi === "attaquant") {
        entry.atkTotal += 1;
        if (victoireMoi) entry.atkVictoires += 1;
        else entry.atkDefaites += 1;
    } else {
        entry.defTotal += 1;
        if (victoireMoi) entry.defVictoires += 1;
        else entry.defDefaites += 1;
    }
}

function genererGraphiqueSVG7Jours() {
    const stats = (gameState && gameState.stats7Jours) ? gameState.stats7Jours : new Object();
    const jours = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const cle = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        const label = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
        const s = stats[cle] || { ressources: 0, armee: 0, defenses: 0, recherches: 0 };
        jours.push({
            label: label,
            ressources: Math.round(s.ressources || 0),
            armee: Math.round(s.armee || 0),
            defenses: Math.round(s.defenses || 0),
            recherches: Math.round(s.recherches || 0)
        });
    }

    const series = [
        { key: "ressources", nom: "Ressources produites", couleur: "#4ade80" },
        { key: "armee", nom: "Armée produite", couleur: "#f87171" },
        { key: "defenses", nom: "Défenses construites", couleur: "#38bdf8" },
        { key: "recherches", nom: "Recherches améliorées", couleur: "#fbbf24" }
    ];

    const W = 760, H = 220, padL = 45, padR = 20, padT = 20, padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let polylinesHtml = "";
    series.forEach(function(ser) {
        const maxVal = Math.max(1, Math.max.apply(null, jours.map(function(j) { return j[ser.key]; })));
        const pts = jours.map(function(j, idx) {
            const x = padL + (idx * (plotW / 6));
            const y = padT + plotH - ((j[ser.key] / maxVal) * plotH);
            return x.toFixed(1) + "," + y.toFixed(1);
        }).join(" ");

        polylinesHtml += "<polyline fill='none' stroke='" + ser.couleur + "' stroke-width='2.5' points='" + pts + "' />";
        jours.forEach(function(j, idx) {
            const x = padL + (idx * (plotW / 6));
            const y = padT + plotH - ((j[ser.key] / maxVal) * plotH);
            polylinesHtml += "<circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='3.5' fill='" + ser.couleur + "'><title>" + ser.nom + " (" + j.label + ") : " + j[ser.key].toLocaleString("fr-FR") + "</title></circle>";
        });
    });

    let axesHtml = "<line x1='" + padL + "' y1='" + (padT + plotH) + "' x2='" + (W - padR) + "' y2='" + (padT + plotH) + "' stroke='#57534e' stroke-width='1' />";
    jours.forEach(function(j, idx) {
        const x = padL + (idx * (plotW / 6));
        axesHtml += "<text x='" + x.toFixed(1) + "' y='" + (H - 8) + "' fill='#d6d3d1' font-size='11' text-anchor='middle'>" + j.label + "</text>";
    });

    const legendeHtml = series.map(function(ser) {
        const tot = jours.reduce(function(acc, j) { return acc + j[ser.key]; }, 0);
        return "<span style='display:inline-flex;align-items:center;gap:6px;margin-right:14px;font-size:0.84rem;'>" +
            "<span style='width:12px;height:12px;border-radius:3px;background:" + ser.couleur + ";display:inline-block;'></span>" +
            "<strong style='color:" + ser.couleur + ";'>" + ser.nom + " :</strong> " + tot.toLocaleString("fr-FR") +
        "</span>";
    }).join("");

    return "<div style='margin-bottom:10px;display:flex;flex-wrap:wrap;gap:6px;'>" + legendeHtml + "</div>" +
        "<svg viewBox='0 0 " + W + " " + H + "' style='width:100%;max-height:230px;background:rgba(12,10,9,0.75);border:1px solid #44403c;border-radius:8px;'>" +
            axesHtml + polylinesHtml +
        "</svg>" +
        "<p style='font-size:0.78rem;color:#a8a29e;margin:6px 0 0 0;'>Survolez un point sur la courbe pour voir la valeur exacte du jour (chaque courbe est normalisée à son pic sur 7 jours).</p>";
}

function renderPosteCommandement() {
    const root = document.getElementById("commandement-dynamic-root");
    if (!root || !gameState) return;
    const zones = getAllPlayerZones();
    const ctx = getActiveQuartierContext();

    // 1. Renseignements Stratégiques (Espionnage, Colonies disponibles, Armée totale)
    const espActives = ((ctx.unitesSol || []).find(function(u) { return u.id === "espion"; }) || { quantite: 0 }).quantite;
    const tourNiv = getBatMilLevel("tour_observation");
    const forceSpyTotale = 50 + (espActives * 5) + (tourNiv * 10);
    const resistanceSpy = tourNiv * 10;
    const maxSpySim = 1 + Math.floor(tourNiv / 2);

    const nivRechCol = getRechLevel("rech_colonisation");
    const maxCol = getMaxColoniesJoueur();
    const nbColActuelles = (gameState.colonies || []).length;
    const resteCol = Math.max(0, maxCol - nbColActuelles);

    let totalEspToutesZones = 0, totalInfToutesZones = 0, totalVehToutesZones = 0, totalDefToutesZones = 0;
    const inventaireParUnite = new Object();
    zones.forEach(function(z) {
        (z.unitesSol || []).forEach(function(u) {
            if (u.quantite > 0) {
                if (u.id === "espion") totalEspToutesZones += u.quantite;
                else totalInfToutesZones += u.quantite;
                inventaireParUnite[u.nom] = (inventaireParUnite[u.nom] || 0) + u.quantite;
            }
        });
        (z.vehicules || []).forEach(function(v) {
            if (v.quantite > 0) {
                totalVehToutesZones += v.quantite;
                inventaireParUnite[v.nom] = (inventaireParUnite[v.nom] || 0) + v.quantite;
            }
        });
        (z.defenses || []).forEach(function(d) {
            if (d.quantite > 0) {
                totalDefToutesZones += d.quantite;
                inventaireParUnite[d.nom] = (inventaireParUnite[d.nom] || 0) + d.quantite;
            }
        });
    });

    const listeInventaireTxt = Object.keys(inventaireParUnite).length > 0
        ? Object.keys(inventaireParUnite).map(function(k) { return "<strong>" + inventaireParUnite[k] + "x</strong> " + k; }).join(" • ")
        : "<span style='color:#a8a29e;'>Aucune troupe ou défense construite pour le moment.</span>";

        const htmlIntel =
        "<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:16px;'>" +
            "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);border-color:#38bdf8;'>" +
                "<h3 style='color:#38bdf8;margin:0 0 8px 0;font-size:1rem;'>🕵️‍♀️ Renseignement & Espionnage</h3>" +
                "<div style='font-size:0.88rem;line-height:1.55;'>" +
                    "• Espionnes sur ce quartier : <strong style='color:#fbbf24;'>" + espActives + "</strong> (Total empire : " + totalEspToutesZones + ")<br>" +
                    "• Force d'infiltration (quartier actif) : <strong style='color:#4ade80;'>" + forceSpyTotale + " %</strong> <small>(50% + " + (espActives * 5) + "% commando + " + (tourNiv * 10) + "% Tour, plafond 99%)</small><br>" +
                    "• Résistance contre-espionnage : <strong style='color:#f87171;'>-" + resistanceSpy + " %</strong> (Tour Niv. " + tourNiv + ")<br>" +
                    "• Missions simultanées autorisées : <strong>" + maxSpySim + "</strong>" +
                "</div>" +
            "</div>" +

            "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);border-color:#f59e0b;'>" +
                "<h3 style='color:#fbbf24;margin:0 0 8px 0;font-size:1rem;'>🚩 Expansion & Colonies</h3>" +
                "<div style='font-size:0.88rem;line-height:1.55;'>" +
                    "• Souveraineté Territoriale : <strong>Niv. " + nivRechCol + "</strong><br>" +
                    "• Colonies occupées : <strong style='color:#fbbf24;'>" + nbColActuelles + " / " + maxCol + "</strong> (+ 1 QG Principal)<br>" +
                    "• Quartiers encore colonisables : <strong style='color:" + (resteCol > 0 ? "#4ade80" : "#f87171") + ";'>" + resteCol + " quartier(s) disponible(s)</strong>" +
                "</div>" +
            "</div>" +

            "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);border-color:#ef4444;'>" +
                "<h3 style='color:#f87171;margin:0 0 8px 0;font-size:1rem;'>⚔️ Forces Militaires Globales</h3>" +
                "<div style='font-size:0.88rem;line-height:1.55;'>" +
                    "• Infanterie : <strong>" + totalInfToutesZones + "</strong> | Véhicules : <strong>" + totalVehToutesZones + "</strong> | Défenses : <strong>" + totalDefToutesZones + "</strong><br>" +
                    "<div style='margin-top:6px;font-size:0.83rem;color:#e7e5e4;'>" + listeInventaireTxt + "</div>" +
                "</div>" +
            "</div>" +
        "</div>";
    // 2. Vue d'ensemble détaillée de tous vos quartiers
    const lignesQuartiers = zones.map(function(z) {
        const caps = getCapacitesStockageZone(z);
        const consoR = getConsommationRenfortsHoraire(z);
        const estActif = (z.id === ctx.id);
        return "<tr style='" + (estActif ? "background:rgba(180,83,9,0.28);" : "") + "'>" +
            "<td><strong>" + z.nom + "</strong><br><small style='color:#a8a29e;'>" + z.pays + " - " + z.ville + " #" + z.quartier + "</small></td>" +
            "<td>" + Math.floor(z.ressources.nourriture).toLocaleString("fr-FR") + " / " + caps.nourriture.toLocaleString("fr-FR") + "</td>" +
            "<td>" + Math.floor(z.ressources.eau).toLocaleString("fr-FR") + " / " + caps.eau.toLocaleString("fr-FR") + "</td>" +
            "<td>" + Math.floor(z.ressources.metaux).toLocaleString("fr-FR") + " / " + caps.metaux.toLocaleString("fr-FR") + "</td>" +
            "<td>" + Math.floor(z.ressources.metauxRares).toLocaleString("fr-FR") + " / " + caps.metauxRares.toLocaleString("fr-FR") + "</td>" +
            "<td>" + Math.floor(z.ressources.carburant).toLocaleString("fr-FR") + " / " + caps.carburant.toLocaleString("fr-FR") + "</td>" +
            "<td>" + (consoR.placesBande + consoR.placesAmi) + " pl.</td>" +
            "<td><button type='button' onclick='changerQuartierActif(\"" + z.id + "\")' style='padding:4px 8px;background:" + (estActif ? "#d97706" : "#292524") + ";color:#fff;border:1px solid #f59e0b;border-radius:4px;cursor:pointer;'>" + (estActif ? "Actif" : "Sélectionner") + "</button></td>" +
        "</tr>";
    }).join("");

    const htmlQuartiers =
        "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);margin-bottom:16px;'>" +
            "<h3 style='color:#fbbf24;margin:0 0 8px 0;'>🏙️ Situation détaillée de vos quartiers (" + zones.length + ")</h3>" +
            "<div style='overflow-x:auto;'>" +
                "<table class='galaxy-table'>" +
                    "<thead><tr><th>Quartier</th><th>Nourriture</th><th>Eau</th><th>Métaux</th><th>Rares</th><th>Carburant</th><th>Renforts</th><th>Action</th></tr></thead>" +
                    "<tbody>" + lignesQuartiers + "</tbody>" +
                "</table>" +
            "</div>" +
        "</div>";

    // 3. Liste WANTED & Historique des duels PvP
    const histPvp = gameState.historiquePvp || new Object();
    const rivaux = Object.keys(histPvp).map(function(k) { return histPvp[k]; });
    let htmlWanted = "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);border-color:#ef4444;margin-bottom:16px;'>" +
        "<h3 style='color:#f87171;margin:0 0 8px 0;'>🎯 Liste WANTED — Rivaux & Historique des affrontements PvP</h3>";

    if (rivaux.length === 0) {
        htmlWanted += "<p style='color:#a8a29e;font-size:0.88rem;'>Aucun affrontement PvP enregistré pour le moment. Dès que vous attaquerez un joueur ou subirez une attaque, son nom et votre bilan (Victoires / Défaites) apparaîtront ici.</p>";
    } else {
        const rowsWanted = rivaux.map(function(r) {
            return "<tr>" +
                "<td><strong style='color:#fca5a5;'>" + r.pseudo + "</strong></td>" +
                "<td>" + r.atkTotal + " (<span style='color:#4ade80;'>" + r.atkVictoires + "V</span> / <span style='color:#f87171;'>" + r.atkDefaites + "D</span>)</td>" +
                "<td>" + r.defTotal + " (<span style='color:#4ade80;'>" + r.defVictoires + "V</span> / <span style='color:#f87171;'>" + r.defDefaites + "D</span>)</td>" +
                "<td>" + (r.dernierDuel || "—") + "</td>" +
                "<td><button type='button' onclick='ouvrirMessageDirectJoueur(\"" + r.email + "\", \"" + r.pseudo + "\")' style='padding:4px 8px;'>✉️ Contacter</button></td>" +
            "</tr>";
        }).join("");
        htmlWanted += "<table class='galaxy-table'><thead><tr><th>Survivant</th><th>Nos Attaques (V / D)</th><th>Nos Défenses (V / D)</th><th>Dernier contact</th><th>Action</th></tr></thead><tbody>" + rowsWanted + "</tbody></table>";
    }
    htmlWanted += "</div>";

    // 4. Graphique d'évolution des 7 derniers jours
    const htmlGraph =
        "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);border-color:#4ade80;margin-bottom:16px;'>" +
            "<h3 style='color:#4ade80;margin:0 0 8px 0;'>📈 Évolution de l'empire sur les 7 derniers jours</h3>" +
            genererGraphiqueSVG7Jours() +
        "</div>";
        // 5. Convois logistiques inter-quartiers & Garnisons
    let htmlConvois = "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);margin-bottom:16px;'>" +
        "<h3 style='color:#fbbf24;margin:0 0 8px 0;'>🚚 Convois logistiques inter-quartiers (QG ↔ Colonies)</h3>";

    if (zones.length < 2) {
        htmlConvois += "<p style='color:#a8a29e;'>Vous ne possédez actuellement qu'un seul quartier. Fondez une colonie via la Carte d'Europe avec un Convoi exceptionnel pour envoyer des ressources et redéployer des troupes entre vos quartiers.</p>";
    } else {
        const unitsRows = (ctx.unitesSol || []).concat(ctx.vehicules || []).map(function(u) {
            const cat = (u.transportCap !== undefined) ? "veh" : "sol";
            return "<div style='display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #292524;'>" +
                "<span>" + u.nom + " <small style='color:#a8a29e;'>(Dispo : " + u.quantite + " | Fret : " + (u.fret || 0) + ")</small></span>" +
                "<input type='number' id='cmd-unit-" + cat + "-" + u.id + "' min='0' max='" + u.quantite + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:80px;padding:4px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'>" +
            "</div>";
        }).join("");

        htmlConvois +=
            "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;'>" +
                "<div><label style='font-size:0.85rem;color:#fbbf24;'>Quartier de départ :</label>" +
                "<select id='cmd-orig-zone' onchange='changerQuartierActif(this.value)' style='width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                zones.map(function(z) {
                    return "<option value='" + z.id + "'" + (z.id === ctx.id ? " selected" : "") + ">" + z.nom + "</option>";
                }).join("") +
                "</select></div>" +
                "<div><label style='font-size:0.85rem;color:#fbbf24;'>Quartier de destination :</label>" +
                "<select id='cmd-dest-zone' onchange='recalculerConvoiInterQuartiers()' style='width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                zones.filter(function(z) { return z.id !== ctx.id; }).map(function(z) {
                    return "<option value='" + z.id + "'>" + z.nom + "</option>";
                }).join("") +
                "</select></div>" +
            "</div>" +

            "<div style='display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:10px;'>" +
                "<div style='background:#141210;border:1px solid #44403c;border-radius:6px;padding:10px;'>" +
                    "<strong style='color:#4ade80;font-size:0.9rem;'>1. Troupes & Véhicules du convoi</strong>" +
                    "<div style='margin-top:6px;max-height:220px;overflow-y:auto;'>" + unitsRows + "</div>" +
                "</div>" +
                "<div style='background:#141210;border:1px solid #44403c;border-radius:6px;padding:10px;'>" +
                    "<strong style='color:#38bdf8;font-size:0.9rem;'>2. Ressources à transporter</strong>" +
                    "<div style='display:flex;flex-direction:column;gap:6px;margin-top:6px;'>" +
                        "<label style='font-size:0.83rem;'>Nourriture (Dispo : " + Math.floor(ctx.ressources.nourriture) + ") : <input type='number' id='cmd-res-nourriture' min='0' max='" + Math.floor(ctx.ressources.nourriture) + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:100px;float:right;padding:3px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'></label>" +
                        "<label style='font-size:0.83rem;'>Eau (Dispo : " + Math.floor(ctx.ressources.eau) + ") : <input type='number' id='cmd-res-eau' min='0' max='" + Math.floor(ctx.ressources.eau) + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:100px;float:right;padding:3px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'></label>" +
                        "<label style='font-size:0.83rem;'>Métaux (Dispo : " + Math.floor(ctx.ressources.metaux) + ") : <input type='number' id='cmd-res-metaux' min='0' max='" + Math.floor(ctx.ressources.metaux) + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:100px;float:right;padding:3px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'></label>" +
                        "<label style='font-size:0.83rem;'>Métaux rares (Dispo : " + Math.floor(ctx.ressources.metauxRares) + ") : <input type='number' id='cmd-res-metauxRares' min='0' max='" + Math.floor(ctx.ressources.metauxRares) + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:100px;float:right;padding:3px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'></label>" +
                        "<label style='font-size:0.83rem;'>Carburant (Dispo : " + Math.floor(ctx.ressources.carburant) + ") : <input type='number' id='cmd-res-carburant' min='0' max='" + Math.floor(ctx.ressources.carburant) + "' value='0' oninput='recalculerConvoiInterQuartiers()' style='width:100px;float:right;padding:3px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'></label>" +
                    "</div>" +
                "</div>" +
            "</div>" +

            "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;'>" +
                "<div><label style='font-size:0.85rem;'>Mode de mission :</label>" +
                "<select id='cmd-mission-mode' style='width:100%;padding:7px;background:#1c1917;color:#fbbf24;border:1px solid #57534e;border-radius:6px;'>" +
                    "<option value='livraison'>🚚 Livraison de ressources (les troupes rentrent après déchargement)</option>" +
                    "<option value='stationner'>🏕️ Redéploiement définitif (les troupes restent stationnées sur place)</option>" +
                "</select></div>" +
                "<div><label style='font-size:0.85rem;'>Vitesse du convoi :</label>" +
                "<select id='cmd-speed-pct' onchange='recalculerConvoiInterQuartiers()' style='width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                    "<option value='100'>100 % (Rapide)</option><option value='80'>80 %</option><option value='60'>60 %</option><option value='40'>40 %</option><option value='20'>20 %</option><option value='10'>10 % (Économique)</option>" +
                "</select></div>" +
            "</div>" +

            "<div id='cmd-logi-preview' style='background:#141210;border:1px solid #57534e;border-radius:6px;padding:10px;margin-bottom:10px;font-size:0.88rem;color:#e7e5e4;'></div>" +
            "<button type='button' class='start-game-btn' onclick='executerConvoiInterQuartiers()'>📡 Lancer le convoi logistique</button>";
    }
    htmlConvois += "</div>";

        const capBande = getCapaciteGarnisonAllieeZone(ctx);
    const capAmi = getCapaciteAccueilAmiZone(ctx);
    const conso = getConsommationRenfortsHoraire(ctx);

    let htmlGarnisons = "<div class='logistics-summary' style='background:rgba(20,18,16,0.88);'>" +
        "<h3 style='color:#38bdf8;margin:0 0 8px 0;'>🛡️ Garnisons de Renforts (Bande & Ami) — Quartier actif</h3>" +
        "<p style='font-size:0.88rem;color:#e7e5e4;margin-bottom:8px;'>" +
            "• <strong>Garnison de Coalition (Bande) :</strong> " + conso.placesBande + " / " + capBande + " places utilisées<br>" +
            "• <strong>Camp d'Accueil d'Ami (1 Ami hors-bande max, entretien +25 %) :</strong> " + conso.placesAmi + " / " + capAmi + " places utilisées" +
            (ctx.accueilAmi ? (" — Occupé par : <strong style='color:#fbbf24;'>" + ctx.accueilAmi.amiPseudo + "</strong>") : " — Libre") + "<br>" +
            "• <strong>Coût d'entretien continu déduit de votre production :</strong> <span style='color:" + ((conso.eau > 0 || conso.carburant > 0) ? "#f87171;font-weight:bold;" : "#4ade80;") + "'>-" + conso.eau + " Eau/h | -" + conso.carburant + " Carburant/h</span>" +
        "</p>";

    const renfortsBande = ctx.garnisonAlliee || new Array();
    if (renfortsBande.length === 0 && !ctx.accueilAmi) {
        htmlGarnisons += "<p style='color:#a8a29e;font-size:0.86rem;'>Aucune troupe alliée ou amie stationnée sur ce quartier pour le moment.</p>";
    } else {
        renfortsBande.forEach(function(r, idx) {
            const descU = (r.unites || new Array()).map(function(u) { return u.qty + "x " + u.nom; }).join(", ");
            htmlGarnisons += "<div style='display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#141210;border:1px solid #38bdf8;border-radius:6px;margin-bottom:6px;'>" +
                "<span>🛡️ <strong>" + r.pseudo + "</strong> [Bande] : " + descU + "</span>" +
                "<button type='button' onclick='renvoyerRenfortStationne(\"bande\", " + idx + ")' style='padding:4px 10px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;'>Renvoyer</button>" +
            "</div>";
        });
        if (ctx.accueilAmi) {
            const descA = (ctx.accueilAmi.unites || new Array()).map(function(u) { return u.qty + "x " + u.nom; }).join(", ");
            htmlGarnisons += "<div style='display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#141210;border:1px solid #f59e0b;border-radius:6px;margin-bottom:6px;'>" +
                "<span>🤝 <strong>" + ctx.accueilAmi.amiPseudo + "</strong> [Ami +25% entretien] : " + descA + "</span>" +
                "<button type='button' onclick='renvoyerRenfortStationne(\"ami\", 0)' style='padding:4px 10px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;'>Renvoyer</button>" +
            "</div>";
        }
    }
    htmlGarnisons += "</div>";
root.innerHTML = htmlIntel + htmlQuartiers + htmlWanted + htmlGraph + htmlConvois + htmlGarnisons;
if (zones.length >= 2) recalculerConvoiInterQuartiers();
}
function recalculerConvoiInterQuartiers() {
    const prevEl = document.getElementById("cmd-logi-preview");
    const destSel = document.getElementById("cmd-dest-zone");
    if (!prevEl || !destSel) return null;
    const ctx = getActiveQuartierContext();
    const zones = getAllPlayerZones();
    const dest = zones.find(function(z) { return z.id === destSel.value; });
    if (!ctx || !dest) return null;

    let totalInf = 0, nbVeh = 0, capTrans = 0, fretTotal = 0, consoBase = 0, vitMin = 9999;
    const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
    const bonusVitVeh = 1 + getRechLevel("rech_salle_mun") * 0.2;

    (ctx.unitesSol || []).forEach(function(u) {
        const inp = document.getElementById("cmd-unit-sol-" + u.id);
        const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            totalInf += q;
            fretTotal += (u.fret || 0) * q;
            const v = Math.round(u.vitesse * bonusVitInf);
            if (v < vitMin) vitMin = v;
        }
    });
    (ctx.vehicules || []).forEach(function(v) {
        const inp = document.getElementById("cmd-unit-veh-" + v.id);
        const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            nbVeh += q;
            capTrans += (v.transportCap || 0) * q;
            fretTotal += (v.fret || 0) * q;
            consoBase += (v.consoCarburant || 0) * q;
            const vit = Math.round(v.vitesse * bonusVitVeh);
            if (vit < vitMin) vitMin = vit;
        }
    });

    const resKeys = ["nourriture", "eau", "metaux", "metauxRares", "carburant"];
    const cargaison = {};
    let poidsRes = 0;
    resKeys.forEach(function(k) {
        const inp = document.getElementById("cmd-res-" + k);
        const q = Math.max(0, Math.min(Math.floor(ctx.ressources[k] || 0), parseInt(inp ? inp.value : "0", 10) || 0));
        cargaison[k] = q;
        poidsRes += q;
    });

    const speedPct = parseInt(document.getElementById("cmd-speed-pct").value, 10) || 100;
    const dist = getFacteurDistance(dest);
    const distTemps = getDistanceTrajetUnites(dest);
    const vitEff = (totalInf === 0 && nbVeh === 0) ? 0 : Math.max(1, Math.round(vitMin * (speedPct / 100)));
    const tempsSec = vitEff > 0 ? Math.max(10, Math.round(distTemps / vitEff)) : 0;
    const fuelReq = Math.ceil(consoBase * dist * (0.4 + 0.6 * Math.pow(speedPct / 100, 1.6)));

    prevEl.innerHTML =
        "Fret utilisé : <strong style='color:" + (poidsRes > fretTotal ? "#f87171" : "#4ade80") + ";'>" + poidsRes.toLocaleString("fr-FR") + " / " + fretTotal.toLocaleString("fr-FR") + "</strong> | " +
        "Trajet Aller : <strong>" + (tempsSec > 0 ? formatDureeSecondes(tempsSec) : "—") + "</strong> | " +
        "Carburant requis : <strong>" + fuelReq + "</strong>";

    return { dest: dest, totalInf: totalInf, nbVeh: nbVeh, fretTotal: fretTotal, poidsRes: poidsRes, cargaison: cargaison, speedPct: speedPct, tempsSec: tempsSec, fuelReq: fuelReq };
}
function executerConvoiInterQuartiers() {
    const calc = recalculerConvoiInterQuartiers();
    if (!calc) return;
    const ctx = getActiveQuartierContext();
    if (calc.totalInf === 0 && calc.nbVeh === 0) { alert("Sélectionnez au moins une unité ou un véhicule pour escorter le convoi !"); return; }
    if (calc.poidsRes > calc.fretTotal) { alert("Capacité de fret insuffisante (" + calc.poidsRes + " / " + calc.fretTotal + ") ! Ajoutez des Camions mitrailleuse."); return; }
    if (ctx.ressources.carburant < calc.fuelReq + calc.cargaison.carburant) { alert("Pas assez de Carburant sur ce quartier !"); return; }

    const mode = document.getElementById("cmd-mission-mode").value;
    ctx.ressources.carburant -= calc.fuelReq;
    Object.keys(calc.cargaison).forEach(function(k) { ctx.ressources[k] -= calc.cargaison[k]; });

    const unitesConvoi = [];
    (ctx.unitesSol || []).forEach(function(u) {
        const inp = document.getElementById("cmd-unit-sol-" + u.id);
        const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) { u.quantite -= q; unitesConvoi.push({ id: u.id, nom: u.nom, categorie: "sol", qty: q }); }
    });
    (ctx.vehicules || []).forEach(function(v) {
        const inp = document.getElementById("cmd-unit-veh-" + v.id);
        const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) { v.quantite -= q; unitesConvoi.push({ id: v.id, nom: v.nom, categorie: "veh", qty: q }); }
    });

    const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    gameState.deplacementsEnCours.push({
        id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
        type: "convoi_interne",
        modeConvoi: mode,
        labelMission: (mode === "stationner") ? "Redéploiement interne" : "Convoi logistique",
        phase: "Aller",
        origineZoneId: ctx.id,
        destZoneId: calc.dest.id,
        origine: ctx.nom,
        destination: calc.dest.nom,
        cible: { pays: calc.dest.pays, ville: calc.dest.ville, quartier: calc.dest.quartier },
        speedPct: calc.speedPct,
        fuel: calc.fuelReq,
        dureeAllerMs: calc.tempsSec * 1000,
        debutTimestamp: now,
        arriveeTimestamp: now + (calc.tempsSec * 1000),
        retourTimestamp: now + (calc.tempsSec * 2000),
        unites: unitesConvoi,
        butin: calc.cargaison,
        resoluAller: false
    });

    saveCurrentPlayerState();
    renderTout();
    alert("🚚 Convoi logistique envoyé vers " + calc.dest.nom + " !");
}
function renvoyerRenfortStationne(typeRenfort, idx) {
const ctx = getActiveQuartierContext();
if (!ctx) return;
if (typeRenfort === "bande" && Array.isArray(ctx.garnisonAlliee) && ctx.garnisonAlliee[idx]) {
const r = ctx.garnisonAlliee.splice(idx, 1)[0];
if (r && r.expediteurEmail && typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(r.expediteurEmail, {
id: "renf_ret_" + Date.now(),
categorie: "rapport",
sousType: "renfort_retour",
unitesRetour: r.unites,
origineZoneId: r.origineZoneId || "main",
expediteur: gameState.joueur.pseudo,
sujet: "🛡️ Renforts renvoyés par " + gameState.joueur.pseudo,
contenu: gameState.joueur.pseudo + " a renvoyé vos troupes stationnées chez lui : " + (r.unites || []).map(function(u) { return u.qty + "x " + u.nom; }).join(", "),
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
} else if (typeRenfort === "ami" && ctx.accueilAmi) {
const r = ctx.accueilAmi;
if (ctx.estPrincipal) gameState.accueilAmi = null;
else {
const col = (gameState.colonies || []).find(function(c) { return c.id === ctx.id; });
if (col) col.accueilAmi = null;
}
if (r && r.amiEmail && typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(r.amiEmail, {
id: "renf_ret_" + Date.now(),
categorie: "rapport",
sousType: "renfort_retour",
unitesRetour: r.unites,
origineZoneId: r.origineZoneId || "main",
expediteur: gameState.joueur.pseudo,
sujet: "🤝 Renforts renvoyés par " + gameState.joueur.pseudo,
contenu: gameState.joueur.pseudo + " a renvoyé vos troupes stationnées dans son Camp d'Accueil : " + (r.unites || []).map(function(u) { return u.qty + "x " + u.nom; }).join(", "),
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
}
saveCurrentPlayerState();
renderTout();
}
let pendingRenfortCible = null;
function ouvrirModalRenfortsAllies(cible) {
    pendingRenfortCible = cible;
    const ctx = getActiveQuartierContext();
    let modal = document.getElementById("renfort-allie-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "renfort-allie-modal";
        document.body.appendChild(modal);
    }

    const rowsU = (ctx.unitesSol || new Array()).filter(function(u) { return u.id !== "espion"; }).concat(ctx.vehicules || new Array()).map(function(u) {
        const cat = (u.transportCap !== undefined) ? "veh" : "sol";
        return "<div style='display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #292524;'>" +
            "<span>" + u.nom + " <small style='color:#a8a29e;'>(Dispo : " + u.quantite + " | " + (u.capMilitaire || 1) + " place(s))</small></span>" +
            "<input type='number' id='renf-inp-" + cat + "-" + u.id + "' min='0' max='" + u.quantite + "' value='0' style='width:80px;padding:4px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;'>" +
        "</div>";
    }).join("");

    const labelMode = (cible.modeRenfort === "bande")
        ? "Garnison de Coalition (Membre de votre Bande)"
        : "Camp d'Accueil d'Ami (Ami hors-bande — 1 seul ami accueilli à la fois, entretien +25 %)";

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.onclick = function(e) { if (e.target === modal) modal.style.display = "none"; };

    modal.innerHTML =
        "<div style='width:100%;max-width:540px;background:#1c1917;border:2px solid #38bdf8;border-radius:12px;padding:20px;color:#e7e5e4;'>" +
            "<h2 style='color:#38bdf8;margin:0 0 6px 0;'>🛡️ Envoyer des renforts à " + cible.nom + "</h2>" +
            "<p style='color:#fbbf24;font-size:0.86rem;margin:0 0 12px 0;'>" + labelMode + " — Destination : " + cible.ville + " #" + cible.quartier + "</p>" +
            "<div style='max-height:260px;overflow-y:auto;background:#141210;padding:10px;border-radius:6px;border:1px solid #44403c;margin-bottom:12px;'>" + rowsU + "</div>" +
            "<div style='display:flex;gap:10px;'>" +
                "<button type='button' onclick='executerEnvoiRenfortsAllies()' class='start-game-btn' style='margin:0;'>🚀 Envoyer les renforts</button>" +
                "<button type='button' onclick='document.getElementById(\"renfort-allie-modal\").style.display=\"none\"' class='random-btn'>Annuler</button>" +
            "</div>" +
        "</div>";
}

function executerEnvoiRenfortsAllies() {
    if (!pendingRenfortCible) return;
    const ctx = getActiveQuartierContext();
    const unites = new Array();
    let totalPlaces = 0, consoBase = 0, vitMin = 9999;

    (ctx.unitesSol || new Array()).forEach(function(u) {
        if (u.id === "espion") return;
        const inp = document.getElementById("renf-inp-sol-" + u.id);
        const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            unites.push({ id: u.id, nom: u.nom, categorie: "sol", qty: q });
            totalPlaces += (u.capMilitaire || 1) * q;
            if (u.vitesse < vitMin) vitMin = u.vitesse;
        }
    });
    (ctx.vehicules || new Array()).forEach(function(v) {
        const inp = document.getElementById("renf-inp-veh-" + v.id);
        const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            unites.push({ id: v.id, nom: v.nom, categorie: "veh", qty: q });
            totalPlaces += (v.capMilitaire || 4) * q;
            consoBase += (v.consoCarburant || 0) * q;
            if (v.vitesse < vitMin) vitMin = v.vitesse;
        }
    });

    if (unites.length === 0) { alert("Sélectionnez au moins une unité ou un véhicule !"); return; }
    const dist = getFacteurDistance(pendingRenfortCible);
    const fuelReq = Math.ceil(consoBase * dist);
    if (ctx.ressources.carburant < fuelReq) { alert("Pas assez de Carburant (" + fuelReq + " requis) !"); return; }

    ctx.ressources.carburant -= fuelReq;
    unites.forEach(function(item) {
        const ref = (ctx.unitesSol || new Array()).find(function(x) { return x.id === item.id; }) || (ctx.vehicules || new Array()).find(function(x) { return x.id === item.id; });
        if (ref) ref.quantite -= item.qty;
    });

        const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    const distTemps = getDistanceTrajetUnites(pendingRenfortCible);
    const tempsSec = Math.max(10, Math.round(distTemps / Math.max(1, vitMin)));
    gameState.deplacementsEnCours.push({
        id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
        type: "renfort_allie",
        modeRenfort: pendingRenfortCible.modeRenfort,
        labelMission: "Renforts alliés (" + totalPlaces + " pl.)",
        phase: "Aller",
        origineZoneId: ctx.id,
        origine: ctx.nom,
        destination: pendingRenfortCible.ville + " #" + pendingRenfortCible.quartier + " (" + pendingRenfortCible.nom + ")",
        cible: JSON.parse(JSON.stringify(pendingRenfortCible)),
        speedPct: 100,
        fuel: fuelReq,
        dureeAllerMs: tempsSec * 1000,
        debutTimestamp: now,
        arriveeTimestamp: now + tempsSec * 1000,
        retourTimestamp: now + tempsSec * 2000,
        unites: unites,
        resoluAller: false
    });

    document.getElementById("renfort-allie-modal").style.display = "none";
    saveCurrentPlayerState();
    renderTout();
    alert("🛡️ Renforts en route vers " + pendingRenfortCible.nom + " !");
}
async function chargerListeJoueursAdmin() {
    const liste = new Array();
    if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
        try {
                        const hdrs = (typeof getCloudHeaders === "function")
                ? getCloudHeaders(false)
                : { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + SUPABASE_ANON_KEY };
            const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=like.joueur_*&select=cle,valeur", {
                headers: hdrs
            });
            if (res.ok) {
                const rows = await res.json();
                rows.forEach(function(r) {
                    const email = r.cle.substring(7).trim().toLowerCase();
                    const j = r.valeur && r.valeur.gameState && r.valeur.gameState.joueur;
                    if (j && j.pseudo && j.pseudo !== "Survivant_01") {
                        liste.push({
                            email: email,
                            pseudo: j.pseudo,
                            pays: j.pays || "Belgique",
                            ville: j.ville || "",
                            quartier: j.quartier || 1,
                            acc: r.valeur
                        });
                    }
                });
            }
        } catch (e) {}
    }
    return liste;
}

async function ouvrirPanelAdmin() {
    if (!estCompteAdminPerso()) return;
    const modal = document.getElementById("admin-modal");
    if (!modal) return;

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.innerHTML =
        "<div style='width:100%;max-width:640px;max-height:90vh;overflow-y:auto;background:#1c1917;border:2px solid #f59e0b;border-radius:12px;padding:22px;box-shadow:0 15px 40px rgba(0,0,0,0.9);color:#e7e5e4;'>" +
            "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #44403c;padding-bottom:12px;margin-bottom:16px;'>" +
                "<div>" +
                    "<h2 style='color:#f59e0b;margin:0;font-size:1.3rem;'>🛠️ Panel Admin — Survie 2100</h2>" +
                    "<p style='color:#a8a29e;font-size:0.85rem;margin:4px 0 0 0;'>Gestion des survivants, ravitaillements et annonces globales</p>" +
                "</div>" +
                            "<div style='background:#292524;border:1px solid #ef4444;border-radius:8px;padding:14px;margin-bottom:16px;'>" +
                "<h3 style='color:#f87171;font-size:0.95rem;margin:0 0 10px 0;'>⚠️ Modération : Suppression de compte & Bannissement définitif</h3>" +
                "<div style='display:grid;grid-template-columns:1fr;gap:8px;'>" +
                    "<select id='admin-mod-target' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'><option value=''>Chargement des survivants...</option></select>" +
                    "<div style='display:grid;grid-template-columns:1fr 1fr;gap:8px;'>" +
                        "<button type='button' onclick='adminSupprimerOuBannirJoueur(false)' style='padding:9px;background:#b45309;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>🗑️ Supprimer le compte (Peut recréer)</button>" +
                        "<button type='button' onclick='adminSupprimerOuBannirJoueur(true)' style='padding:9px;background:#991b1b;color:#fff;border:1px solid #fca5a5;border-radius:6px;font-weight:bold;cursor:pointer;'>🔨 BANNIR (Supprime + Bloque e-mail)</button>" +
                    "</div>" +
                "</div>" +
            "</div>" +
                "<button type='button' onclick='fermerAdminPanel()' style='background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;padding:6px 12px;cursor:pointer;'>✕</button>" +
            "</div>" +

            "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:14px;margin-bottom:14px;'>" +
                "<h3 style='color:#fbbf24;font-size:0.95rem;margin:0 0 10px 0;'>⚡ Actions rapides (Quartier actif)</h3>" +
                "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px;'>" +
                    "<button type='button' onclick='adminAjouterRessources(10000)' style='padding:9px;background:#b45309;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>+10 000 Ressources</button>" +
                    "<button type='button' onclick='adminTerminerFilesInstantanement()' style='padding:9px;background:#047857;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>⚡ Terminer toutes les files</button>" +
                "</div>" +
            "</div>" +

            "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:14px;margin-bottom:14px;'>" +
                "<h3 style='color:#fbbf24;font-size:0.95rem;margin:0 0 10px 0;'>🎁 Largage de ressources (Un joueur ou Tous)</h3>" +
                "<div style='display:grid;grid-template-columns:1fr;gap:8px;'>" +
                    "<select id='admin-gift-target' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'><option value=''>Chargement des survivants...</option></select>" +
                    "<div style='display:grid;grid-template-columns:1fr 140px;gap:8px;'>" +
                        "<select id='admin-gift-res' style='padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                            "<option value='nourriture'>Nourriture</option>" +
                            "<option value='eau'>Eau</option>" +
                            "<option value='metaux' selected>Métaux</option>" +
                            "<option value='metauxRares'>Métaux rares</option>" +
                            "<option value='carburant'>Carburant</option>" +
                        "</select>" +
                        "<input id='admin-gift-qty' type='number' min='1' value='1000' style='padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                    "</div>" +
                    "<button type='button' onclick='adminEnvoyerCadeauRessources()' style='padding:9px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>🎁 Envoyer le ravitaillement</button>" +
                "</div>" +
            "</div>" +

            "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:14px;margin-bottom:14px;'>" +
                "<h3 style='color:#fbbf24;font-size:0.95rem;margin:0 0 10px 0;'>📢 Transmission Radio Admin (Message privé ou Annonce globale)</h3>" +
                "<div style='display:grid;grid-template-columns:1fr;gap:8px;'>" +
                    "<select id='admin-msg-target' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'><option value=''>Chargement des survivants...</option></select>" +
                    "<input id='admin-msg-subject' type='text' placeholder='Sujet de la transmission...' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;box-sizing:border-box;'>" +
                    "<textarea id='admin-msg-body' rows='3' placeholder='Contenu du message...' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;box-sizing:border-box;resize:vertical;'></textarea>" +
                    "<button type='button' onclick='adminEnvoyerMessageJoueurs()' style='padding:9px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>📨 Envoyer la transmission</button>" +
                "</div>" +
            "</div>" +

            "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:14px;margin-bottom:16px;'>" +
                "<h3 style='color:#fbbf24;font-size:0.95rem;margin:0 0 10px 0;'>📍 Téléportation / Correction de quartier</h3>" +
                "<div style='display:grid;grid-template-columns:1fr;gap:8px;'>" +
                    "<select id='admin-move-target' style='width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'><option value=''>Chargement des survivants...</option></select>" +
                    "<div style='display:grid;grid-template-columns:1fr 1fr 90px;gap:8px;'>" +
                        "<input id='admin-move-pays' type='text' value='Belgique' placeholder='Pays' style='padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;box-sizing:border-box;'>" +
                        "<input id='admin-move-ville' type='text' value='Louvain' placeholder='Ville' style='padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;box-sizing:border-box;'>" +
                        "<input id='admin-move-quartier' type='number' min='1' max='20' value='6' style='padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;box-sizing:border-box;'>" +
                    "</div>" +
                    "<button type='button' onclick='adminDeplacerJoueurCarte()' style='padding:9px;background:#7c3aed;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>🚚 Déplacer ce survivant</button>" +
                "</div>" +
            "</div>" +

            "<button type='button' onclick='fermerAdminPanel()' style='width:100%;padding:10px;background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;font-weight:bold;cursor:pointer;'>Fermer le Panel Admin</button>" +
        "</div>";

        modal.classList.remove("hidden");

    const joueurs = await chargerListeJoueursAdmin();
    window._adminJoueursCache = joueurs;

    const optsAvecTous = "<option value='ALL'>🌍 Tous les survivants (" + joueurs.length + ")</option>" +
        joueurs.map(function(j) {
            return "<option value='" + j.email + "'>" + j.pseudo + " (" + j.pays + " - " + j.ville + " #" + j.quartier + ")</option>";
        }).join("");

    const optsSansTous = joueurs.map(function(j) {
        return "<option value='" + j.email + "'>" + j.pseudo + " (" + j.pays + " - " + j.ville + " #" + j.quartier + ")</option>";
    }).join("");

    const selGift = document.getElementById("admin-gift-target");
    const selMsg = document.getElementById("admin-msg-target");
    const selMove = document.getElementById("admin-move-target");
    const selMod = document.getElementById("admin-mod-target");
    if (selGift) selGift.innerHTML = optsAvecTous;
    if (selMsg) selMsg.innerHTML = optsAvecTous;
    if (selMove) selMove.innerHTML = optsSansTous;
    if (selMod) selMod.innerHTML = optsSansTous;
}

async function adminEnvoyerCadeauRessources() {
    if (!estCompteAdminPerso()) return;
    const cible = document.getElementById("admin-gift-target").value;
    const resKey = document.getElementById("admin-gift-res").value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById("admin-gift-qty").value) || 0));
    const joueurs = window._adminJoueursCache || new Array();
    const destinataires = (cible === "ALL") ? joueurs : joueurs.filter(function(j) { return j.email === cible; });
    if (destinataires.length === 0) { alert("Aucun destinataire sélectionné."); return; }

    for (let i = 0; i < destinataires.length; i++) {
        const dest = destinataires[i];
        if (dest.email === (currentAccountEmail || "").trim().toLowerCase()) {
            gameState.ressources[resKey] = (gameState.ressources[resKey] || 0) + qty;
            saveCurrentPlayerState();
            updateUI();
        } else if (typeof cloudPosterCourrierDirect === "function") {
            await cloudPosterCourrierDirect(dest.email, {
                id: "adm_gift_" + Date.now() + "_" + i,
                categorie: "joueur",
                sousType: "admin_gift",
                giftData: { resKey: resKey, qty: qty },
                expediteur: "🛠️ Administration",
                sujet: "🎁 Ravitaillement Admin : +" + qty + " " + nomsRessourcesMarche[resKey],
                contenu: "L'administration vous a envoyé un largage de +" + qty + " " + nomsRessourcesMarche[resKey] + " !",
                date: new Date().toLocaleString("fr-FR"),
                lu: false
            });
        }
    }
    alert("✅ Ressources envoyées à " + destinataires.length + " joueur(s) !");
}

async function adminEnvoyerMessageJoueurs() {
    if (!estCompteAdminPerso()) return;
    const cible = document.getElementById("admin-msg-target").value;
    const sujet = document.getElementById("admin-msg-subject").value.trim() || "Annonce Administration";
const corps = document.getElementById("admin-msg-body").value.trim();
if (!corps) { alert("Écrivez un message !"); return; }
const joueurs = window._adminJoueursCache || new Array();
const destinataires = (cible === "ALL") ? joueurs : joueurs.filter(function(j) { return j.email === cible; });
if (destinataires.length === 0) { alert("Aucun destinataire sélectionné."); return; }
for (let i = 0; i < destinataires.length; i++) {
const dest = destinataires[i];
const msg = {
id: "adm_msg_" + Date.now() + "_" + i,
categorie: "joueur",
sousType: "message",
expediteur: "🛠️ Administration",
sujet: sujet,
contenu: corps,
date: new Date().toLocaleString("fr-FR"),
lu: false
};
if (dest.email === (currentAccountEmail || "").trim().toLowerCase()) {
gameState.courrier.unshift(msg);
saveCurrentPlayerState();
renderCourrier();
updateUI();
} else if (typeof cloudPosterCourrierDirect === "function") {
await cloudPosterCourrierDirect(dest.email, msg);
}
}
document.getElementById("admin-msg-subject").value = "";
document.getElementById("admin-msg-body").value = "";
alert("✅ Message envoyé à " + destinataires.length + " joueur(s) !");
}
async function adminDeplacerJoueurCarte() {
if (!estCompteAdminPerso()) return;
const email = document.getElementById("admin-move-target").value;
const pays = document.getElementById("admin-move-pays").value.trim();
const ville = document.getElementById("admin-move-ville").value.trim();
const quartier = Math.min(20, Math.max(1, parseInt(document.getElementById("admin-move-quartier").value, 10) || 1));
const joueurs = window._adminJoueursCache || new Array();
const cible = joueurs.find(function(j) { return j.email === email; });
if (!cible || !cible.acc || !cible.acc.gameState) { alert("Joueur introuvable !"); return; }
cible.acc.gameState.joueur.pays = pays;
cible.acc.gameState.joueur.ville = ville;
cible.acc.gameState.joueur.quartier = quartier;
cible.acc.gameState.lastTickTimestamp = Date.now();
if (typeof cloudPushRow === "function") {
delete cloudDernierPush["joueur_" + email];
await cloudPushRow("joueur_" + email, purgerDonneesPriveesPourCloud(cible.acc));
await publierPositionsJoueurSurCarte(cible.acc, email);
}
if (typeof chargerOccupantsVilleCloud === "function") {
await chargerOccupantsVilleCloud(pays, ville);
}
alert("✅ " + cible.pseudo + " déplacé vers " + pays + " - " + ville + " #" + quartier + " !");
}
async function adminSupprimerOuBannirJoueur(avecBan) {
    if (!estCompteAdminPerso()) return;
    const sel = document.getElementById("admin-mod-target");
    if (!sel || !sel.value) { alert("Aucun joueur sélectionné."); return; }
    const email = sel.value.trim().toLowerCase();
    if (email === (currentAccountEmail || "").trim().toLowerCase()) {
        alert("Impossible de supprimer ou bannir votre propre compte administrateur !");
        return;
    }

    const joueurs = window._adminJoueursCache || new Array();
    const cible = joueurs.find(function(j) { return j.email === email; });
    const nomAffiche = cible ? (cible.pseudo + " (" + email + ")") : email;

    const msgConfirm = avecBan
        ? ("🔨 BANNISSEMENT DÉFINITIF : Supprimer intégralement le compte de « " + nomAffiche + " » ET bloquer définitivement son adresse e-mail ?")
        : ("🗑️ SUPPRESSION DE COMPTE : Supprimer intégralement le compte de « " + nomAffiche + " » ? (Le joueur pourra recréer un nouveau compte avec cette adresse e-mail s'il le souhaite)");
    if (!confirm(msgConfirm)) return;

    try {
        // 1. Si BAN : inscrire l'e-mail dans public.banned_emails côté serveur
        if (avecBan && typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
            await fetch(SUPABASE_URL + "/rest/v1/banned_emails?on_conflict=email", {
                method: "POST",
                headers: getCloudHeaders(true),
                body: JSON.stringify({ email: email, reason: "Banni par administration" })
            });
        }

        // 2. Retirer le joueur de la carte (QG + Colonies)
        const pubId = (typeof getPublicIdPourEmail === "function") ? getPublicIdPourEmail(email) : "";
        if (cible && cible.acc && cible.acc.gameState) {
            const st = cible.acc.gameState;
            const zonesCible = [{ pays: st.joueur.pays, ville: st.joueur.ville }].concat(st.colonies || new Array());
            const villesUniques = new Object();
            zonesCible.forEach(function(z) {
                if (z && z.pays && z.ville) villesUniques["carte_" + z.pays + "_" + z.ville] = true;
            });
            const clesVilles = Object.keys(villesUniques);
            for (let i = 0; i < clesVilles.length; i++) {
                const cleV = clesVilles[i];
                const rGet = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cleV) + "&select=valeur", {
                    headers: getCloudHeaders(false)
                });
                if (rGet.ok) {
                    const rows = await rGet.json();
                    const first = rows.at(0);
                    if (first && first.valeur && typeof first.valeur === "object") {
                        const mapV = first.valeur;
                        Object.keys(mapV).forEach(function(qKey) {
                            if (mapV[qKey] && (mapV[qKey].email === email || (pubId && mapV[qKey].publicId === pubId))) {
                                delete mapV[qKey];
                            }
                        });
                        cloudCarteVilleCache[cleV] = mapV;
                        delete cloudDernierPush[cleV];
                        await cloudPushRow(cleV, mapV);
                    }
                }
            }
        }

        // 3. Supprimer toutes ses lignes dans survie_kv (joueur_, boite_, attaques_vers_, profil_)
        const clesASupprimer = ["joueur_" + email, "boite_" + email, "attaques_vers_" + email];
        if (pubId) clesASupprimer.push("profil_" + pubId);

        for (let k = 0; k < clesASupprimer.length; k++) {
            await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(clesASupprimer[k]), {
                method: "DELETE",
                headers: getCloudHeaders(false)
            });
            delete cloudDernierPush[clesASupprimer[k]];
        }

        // 4. Nettoyer le cache local et rafraîchir
        const allAcc = getAllAccounts();
        delete allAcc[email];
        if (pubId) delete allAcc["public_" + pubId];
        saveAllAccounts(allAcc);

        if (typeof updateMap === "function") updateMap();
        if (typeof renderClassementSection === "function") renderClassementSection();

        alert(avecBan
            ? ("🔨 Compte supprimé et adresse « " + email + " » bannie définitivement !")
            : ("🗑️ Compte de « " + nomAffiche + " » supprimé ! L'utilisateur peut recréer un compte s'il le souhaite."));
        ouvrirPanelAdmin();
    } catch (err) {
        alert("❌ Erreur lors de l'opération : " + err.message);
    }
}
function fermerAdminPanel() {
    const modal = document.getElementById("admin-modal");
    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "none";
    }
}
function adminAjouterRessources(montant) {
const ctx = getActiveQuartierContext();
if (!ctx) return;
ctx.ressources.nourriture += montant;
ctx.ressources.eau += montant;
ctx.ressources.metaux += montant;
ctx.ressources.metauxRares += montant;
ctx.ressources.carburant += montant;
saveCurrentPlayerState();
updateUI();
}
function adminTerminerFilesInstantanement() {
    if (!estCompteAdminPerso()) return;
    const now = Date.now() - 1000;
    function viderZone(z) {
        if (!z || !z.filesProduction) return;
        while (z.filesProduction.batiments && z.filesProduction.batiments.length > 0) {
            z.filesProduction.batiments[0].finTimestamp = now;
            traiterFilesPourZone(z, Date.now());
        }
        if (z.filesProduction.armee) {
            const totSecA = (z.filesProduction.armee.restants || 1) * (z.filesProduction.armee.dureeUniteSec || 10);
            z.filesProduction.armee.finUniteTimestamp = now - (totSecA * 1000);
            traiterFilesPourZone(z, Date.now());
        }
        if (z.filesProduction.defense) {
            const totSecD = (z.filesProduction.defense.restants || 1) * (z.filesProduction.defense.dureeUniteSec || 10);
            z.filesProduction.defense.finUniteTimestamp = now - (totSecD * 1000);
            traiterFilesPourZone(z, Date.now());
        }
    }
    viderZone(gameState);
    (gameState.colonies || new Array()).forEach(viderZone);
    if (gameState.filesProduction && gameState.filesProduction.recherche) {
        gameState.filesProduction.recherche.finTimestamp = now;
    }
    (gameState.deplacementsEnCours || new Array()).forEach(function(tr) {
        if (!tr.resoluAller) tr.arriveeTimestamp = now;
        else tr.retourTimestamp = now;
    });
    traiterFilesProductionTempsReel();
    traiterDeplacementsTempsReel();
    saveCurrentPlayerState();
    renderTout();
}
// =========================================================
// FICHE TECHNIQUE DÉTAILLÉE D'UN BÂTIMENT (10 PROCHAINS NIVEAUX)
// =========================================================
function getValeurEffetBatimentAuNiveau(bat, niv) {
    if (!bat || niv <= 0) return "—";
    if (bat.typeEffet && bat.typeEffet.indexOf("prod_") === 0) {
        const prodH = Math.round(bat.valeurEffet * niv * Math.pow(1.1, niv));
        return "+" + prodH.toLocaleString("fr-FR") + " / h";
    }
    if (bat.typeEffet === "capCivile") {
        return "+" + (bat.valeurEffet * niv).toLocaleString("fr-FR") + " Civils max";
    }
    if (bat.typeEffet === "energieProd") {
        return "+" + (bat.valeurEffet * niv).toLocaleString("fr-FR") + " Énergie";
    }
    if (bat.typeEffet === "capMilitaire") {
        return "+" + (bat.valeurEffet * niv).toLocaleString("fr-FR") + " Cap. militaire";
    }
    if (bat.typeEffet && bat.typeEffet.indexOf("stock_") === 0) {
        const capNiv = Math.round(bat.valeurEffet * Math.pow(1.6, niv));
        return capNiv.toLocaleString("fr-FR") + " max";
    }
        if (bat.id === "qg") {
        return "Niv. max bâtiments : " + niv + " | Terrain +" + (niv * 15);
    }
    if (bat.id === "grue") {
        return "Temps civils : " + Math.round(Math.pow(0.75, niv) * 100) + " %";
    }
    if (bat.id === "bibliotheque") {
        return "Recherches Niv. " + niv + " | Temps : " + Math.round(Math.pow(0.9, niv) * 100) + " %";
    }
    if (bat.id === "marche") {
        const taxe = Math.max(0, Math.round((10 - niv * 0.2) * 10) / 10);
        return "Taxe marchands : " + taxe + " %";
    }
    if (bat.id === "bunker") {
        return "Temps défenses : " + Math.round(Math.pow(0.9, niv) * 100) + " %";
    }
        if (bat.id === "caserne") {
        return "+" + (niv * 30).toLocaleString("fr-FR") + " Cap. militaire";
    }
    if (bat.id === "centre_entrainement") {
        return "Temps infanterie : " + Math.round(Math.pow(0.9, niv) * 100) + " %";
    }
    if (bat.id === "hangars") {
        return "Temps véhicules : " + Math.round(Math.pow(0.9, niv) * 100) + " %";
    }
    if (bat.id === "muraille") {
        return "+" + (niv * 20) + " % Défense camp";
    }
    if (bat.id === "tour_observation") {
        return "+" + (niv * 10) + " % Espionnage (" + (1 + Math.floor(niv / 2)) + " sim.)";
    }
    return "Niveau " + niv;
}

function ouvrirFicheDetailBatiment(categorie, index) {
    const ctx = getActiveQuartierContext();
    if (!ctx) return;
    const liste = (categorie === "civil") ? ctx.batimentsCivils : ctx.batimentsMilitaires;
    const bat = liste[index];
    if (!bat) return;

    let modal = document.getElementById("batiment-detail-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "batiment-detail-modal";
        document.body.appendChild(modal);
    }

    const stats = getStatsGlobales();
    const isQG = bat.id === "qg";
    const nivPlanifie = getNiveauPlanifieBatiment(categorie, bat.id);
    const pre = verifierPrerequis(bat.id);
    const bloqueParQG = !isQG && (nivPlanifie >= stats.qgLvl);
    const fp = ctx.filesProduction || { batiments: new Array() };
    const filePleine = fp.batiments.length >= getMaxFileBatiments();

    const estStockage = (bat.id === "stockage_vivres" || bat.id === "stockage_metaux" || bat.id === "stockage_carburant");
    const nivLogi = estStockage ? getRechLevel("rech_logistique") : 0;
    const facteurLogi = Math.max(0.1, Math.pow(0.9, nivLogi));

    const cAct = getCoutBatimentEffectif(bat);
    const dureeActuelle = getDureeBatimentSec(Object.assign({}, bat, { coutMetaux: cAct.metaux, coutMetauxRares: cAct.metauxRares }), categorie);

    // Génération des 10 prochains niveaux
    const mult = bat.multCout || 1.6;
    let simMetauxBase = bat.coutMetaux;
    let simRaresBase = bat.coutMetauxRares || 0;
    let simEauBase = getCoutEauBatiment(bat);
    let lignesTableau = "";

    for (let step = 1; step <= 10; step++) {
        const nivCible = bat.niveau + step;
        const estActuel = (step === 1);
        const bgRow = estActuel ? "background:#451a03;font-weight:bold;" : (step % 2 === 0 ? "background:#1c1917;" : "background:#292524;");
        const rentabiliteTxt = getValeurEffetBatimentAuNiveau(bat, nivCible);

        const mEff = Math.max(10, Math.floor(simMetauxBase * facteurLogi));
        const rEff = Math.floor(simRaresBase * facteurLogi);
        const eEff = simEauBase > 0 ? Math.max(5, Math.floor(simEauBase * facteurLogi)) : 0;

        const batSim = Object.assign({}, bat, { coutMetaux: mEff, coutMetauxRares: rEff });
        const dureeStep = getDureeBatimentSec(batSim, categorie);

        lignesTableau += "<tr style='" + bgRow + "'>" +
            "<td style='padding:7px 8px;color:#fbbf24;'>Niv. " + nivCible + (estActuel ? " (Prochain)" : "") + "</td>" +
            "<td style='padding:7px 8px;color:#4ade80;'>" + rentabiliteTxt + "</td>" +
            "<td style='padding:7px 8px;'>" + mEff.toLocaleString("fr-FR") + "</td>" +
            "<td style='padding:7px 8px;'>" + (rEff > 0 ? rEff.toLocaleString("fr-FR") : "—") + "</td>" +
            "<td style='padding:7px 8px;'>" + (eEff > 0 ? eEff.toLocaleString("fr-FR") : "—") + "</td>" +
            "<td style='padding:7px 8px;'>" + (bat.coutTerrain > 0 ? bat.coutTerrain : "—") + "</td>" +
            "<td style='padding:7px 8px;'>" + (bat.coutEnergie > 0 ? bat.coutEnergie : "—") + "</td>" +
            "<td style='padding:7px 8px;'>" + (bat.coutCivils > 0 ? bat.coutCivils : "—") + "</td>" +
            "<td style='padding:7px 8px;color:#a8a29e;'>" + formatDureeSecondes(dureeStep) + "</td>" +
        "</tr>";

        simMetauxBase = Math.floor(simMetauxBase * mult);
        if (simRaresBase > 0) simRaresBase = Math.ceil(simRaresBase * (mult - 0.1));
        if (simEauBase > 0) simEauBase = Math.floor(simEauBase * mult);
    }

    let boutonActionHtml = "";
    if (!pre.ok) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert : " + pre.manquants.join(", ") + "</button>";
    } else if (bloqueParQG) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert QG Niv. " + (nivPlanifie + 1) + "</button>";
    } else if (filePleine) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>File chantier pleine</button>";
    } else {
        const labelBtn = nivPlanifie === 0 ? "Construire (Niv. 1)" : "Lancer l'amélioration (Niv. " + (nivPlanifie + 1) + ")";
        boutonActionHtml = "<button type='button' onclick='upgradeBatiment(\"" + categorie + "\", " + index + "); fermerFicheDetailBatiment();' style='padding:10px 18px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>🔨 " + labelBtn + "</button>";
    }

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.onclick = function(e) { if (e.target === modal) fermerFicheDetailBatiment(); };

    modal.innerHTML =
        "<div style='width:100%;max-width:860px;max-height:92vh;overflow-y:auto;background:#1c1917;border:2px solid #f59e0b;border-radius:12px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.95);color:#e7e5e4;'>" +
            "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #44403c;padding-bottom:12px;margin-bottom:18px;'>" +
                "<h2 style='color:#f59e0b;margin:0;font-size:1.35rem;'>" + bat.nom + " <span style='color:#a8a29e;font-size:1rem;'>(Niveau actuel : " + bat.niveau + ")</span></h2>" +
                "<button type='button' onclick='fermerFicheDetailBatiment()' style='background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;padding:6px 12px;cursor:pointer;font-weight:bold;'>✕</button>" +
            "</div>" +

            "<div style='display:grid;grid-template-columns:230px 1fr;gap:20px;align-items:start;margin-bottom:20px;'>" +
                "<div style='background:#292524;border:1px solid #57534e;border-radius:10px;padding:10px;text-align:center;'>" +
                    "<img src='" + bat.image + "' alt='" + bat.nom + "' style='width:205px;height:205px;object-fit:cover;border-radius:8px;display:block;margin:0 auto;' onerror='this.style.display=\"none\"'>" +
                    "<div style='margin-top:8px;font-size:0.85rem;color:#fbbf24;font-weight:bold;'>Actuel : " + getValeurEffetBatimentAuNiveau(bat, bat.niveau) + "</div>" +
                "</div>" +

                "<div style='display:flex;flex-direction:column;gap:10px;'>" +
                    "<p style='font-style:italic;color:#d6d3d1;background:#292524;padding:10px 12px;border-left:3px solid #f59e0b;border-radius:4px;margin:0;'>« " + bat.blague + " »</p>" +
                    "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:12px;'>" +
                        "<div style='color:#4ade80;font-weight:bold;margin-bottom:6px;'>Effet : " + bat.effetTexte + "</div>" +
                        "<div style='font-size:0.9rem;color:#e7e5e4;line-height:1.5;'>" +
                            "<strong>Coût prochain niveau (Niv. " + (bat.niveau + 1) + ") :</strong><br>" +
                            "• Métaux : <strong>" + cAct.metaux.toLocaleString("fr-FR") + "</strong>" +
                            (cAct.metauxRares > 0 ? (" | Métaux rares : <strong>" + cAct.metauxRares.toLocaleString("fr-FR") + "</strong>") : "") +
                            (cAct.eau > 0 ? (" | Eau : <strong>" + cAct.eau.toLocaleString("fr-FR") + "</strong>") : "") + "<br>" +
                            "• Emprise : Terrain <strong>" + (bat.coutTerrain || 0) + "</strong> | Énergie <strong>" + (bat.coutEnergie || 0) + "</strong> | Civils <strong>" + (bat.coutCivils || 0) + "</strong><br>" +
                            "• Durée de construction : <strong>" + formatDureeSecondes(dureeActuelle) + "</strong>" +
                        "</div>" +
                    "</div>" +
                    "<div style='display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;'>" +
                        boutonActionHtml +
                        "<button type='button' onclick='fermerFicheDetailBatiment()' style='padding:10px 16px;background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;cursor:pointer;'>Fermer</button>" +
                    "</div>" +
                "</div>" +
            "</div>" +

            "<h3 style='color:#fbbf24;font-size:1.05rem;margin:0 0 10px 0;'>📊 Projection des 10 prochains niveaux</h3>" +
            "<div style='overflow-x:auto;border:1px solid #44403c;border-radius:8px;'>" +
                "<table style='width:100%;border-collapse:collapse;font-size:0.86rem;text-align:left;'>" +
                    "<thead>" +
                        "<tr style='background:#292524;color:#fbbf24;border-bottom:1px solid #57534e;'>" +
                            "<th style='padding:8px;'>Niveau</th>" +
                            "<th style='padding:8px;'>Rendement / Capacité</th>" +
                            "<th style='padding:8px;'>Métaux</th>" +
                            "<th style='padding:8px;'>Métaux rares</th>" +
                            "<th style='padding:8px;'>Eau</th>" +
                            "<th style='padding:8px;'>Terrain</th>" +
                            "<th style='padding:8px;'>Énergie</th>" +
                            "<th style='padding:8px;'>Civils</th>" +
                            "<th style='padding:8px;'>Durée</th>" +
                        "</tr>" +
                    "</thead>" +
                    "<tbody>" + lignesTableau + "</tbody>" +
                "</table>" +
            "</div>" +
        "</div>";
}

function fermerFicheDetailBatiment() {
    const modal = document.getElementById("batiment-detail-modal");
    if (modal) modal.style.display = "none";
}

// =========================================================
// FICHE TECHNIQUE DÉTAILLÉE D'UNE UNITÉ / VÉHICULE / DÉFENSE
// =========================================================
function ouvrirFicheDetailMilitaire(type, index) {
    const ctx = getActiveQuartierContext();
    if (!ctx) return;
    const liste = type === "sol" ? ctx.unitesSol : (type === "vehicule" ? ctx.vehicules : ctx.defenses);
    const item = liste[index];
    if (!item) return;

    let modal = document.getElementById("batiment-detail-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "batiment-detail-modal";
        document.body.appendChild(modal);
    }

    const valDef = (item.defence !== undefined) ? item.defence : (item.defense || 0);
    const vitDefMap = { canon_aa: 160, mitrailleuse_toit: 95, tour_garde: 70, bunker_sol: 30 };
    const valVit = (type === "defense" && vitDefMap[item.id]) ? vitDefMap[item.id] : (item.vitesse || 0);
    const dureeSec = getDureeUnitaireSec(type, item, item);
    const pre = verifierPrerequis(item.id);

    const bonusAtkPct = type === "sol" ? (getRechLevel("rech_tir") * 10) : (type === "vehicule" ? (getRechLevel("rech_munitions") * 10) : 0);
    const bonusDefPct = type === "sol" ? (getRechLevel("rech_muscu") * 10) : (type === "vehicule" ? (getRechLevel("rech_blindage") * 10) : 0);
    const bonusVitPct = type === "sol" ? (getRechLevel("rech_athletisme") * 20) : (type === "vehicule" ? (getRechLevel("rech_salle_mun") * 20) : 0);

    const atkEff = Math.round((item.attaque || 0) * (1 + bonusAtkPct / 100));
    const defEff = Math.round(valDef * (1 + bonusDefPct / 100));
    const vitEff = Math.round(valVit * (1 + bonusVitPct / 100));

    let coutsList = [];
    if (item.coutNourriture > 0) coutsList.push("Nourriture : <strong>" + item.coutNourriture.toLocaleString("fr-FR") + "</strong>");
    if (item.coutMetaux > 0) coutsList.push("Métaux : <strong>" + item.coutMetaux.toLocaleString("fr-FR") + "</strong>");
    if (item.coutMetauxRares > 0) coutsList.push("Métaux rares : <strong>" + item.coutMetauxRares.toLocaleString("fr-FR") + "</strong>");
    if (item.coutCarburant > 0) coutsList.push("Carburant : <strong>" + item.coutCarburant.toLocaleString("fr-FR") + "</strong>");

    let extraStatsHtml = "";
    if (type !== "defense") {
        extraStatsHtml +=
            "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Vitesse (Trajet & Initiative)</td><td style='padding:6px 8px;color:#38bdf8;font-weight:bold;'>" + valVit + (bonusVitPct > 0 ? (" -> " + vitEff + " (+" + bonusVitPct + "%)") : "") + "</td></tr>" +
            "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Capacité de pillage (Fret)</td><td style='padding:6px 8px;color:#fbbf24;font-weight:bold;'>" + (item.fret || 0).toLocaleString("fr-FR") + " ressources</td></tr>";
    } else {
        extraStatsHtml +=
            "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Vitesse de réaction (Initiative tour)</td><td style='padding:6px 8px;color:#38bdf8;font-weight:bold;'>" + valVit + "</td></tr>";
    }
    if (type === "vehicule") {
        extraStatsHtml +=
            "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Transport d'infanterie</td><td style='padding:6px 8px;color:#4ade80;font-weight:bold;'>" + (item.transportCap || 0) + " places</td></tr>" +
            "<tr><td style='padding:6px 8px;color:#a8a29e;'>Consommation carburant (base)</td><td style='padding:6px 8px;color:#f87171;font-weight:bold;'>" + (item.consoCarburant || 0) + " / trajet</td></tr>";
    }

    let boutonProdHtml = "";
    if (!pre.ok) {
        boutonProdHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert : " + pre.manquants.join(", ") + "</button>";
    } else {
        boutonProdHtml =
            "<div style='display:flex;gap:8px;align-items:center;'>" +
                "<input type='number' id='modal-mil-qty' min='1' value='1' style='width:80px;padding:9px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                "<button type='button' onclick='lancerProductionMilitaire(\"" + type + "\", " + index + ", parseInt(document.getElementById(\"modal-mil-qty\").value, 10) || 1); fermerFicheDetailBatiment();' style='padding:10px 18px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>⚔️ Produire</button>" +
            "</div>";
    }

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.onclick = function(e) { if (e.target === modal) fermerFicheDetailBatiment(); };

    modal.innerHTML =
        "<div style='width:100%;max-width:780px;max-height:92vh;overflow-y:auto;background:#1c1917;border:2px solid #f59e0b;border-radius:12px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.95);color:#e7e5e4;'>" +
            "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #44403c;padding-bottom:12px;margin-bottom:18px;'>" +
                "<h2 style='color:#f59e0b;margin:0;font-size:1.35rem;'>" + item.nom + " <span style='color:#a8a29e;font-size:1rem;'>(En garnison : " + (item.quantite || 0) + ")</span></h2>" +
                "<button type='button' onclick='fermerFicheDetailBatiment()' style='background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;padding:6px 12px;cursor:pointer;font-weight:bold;'>✕</button>" +
            "</div>" +

            "<div style='display:grid;grid-template-columns:230px 1fr;gap:20px;align-items:start;'>" +
                "<div style='background:#292524;border:1px solid #57534e;border-radius:10px;padding:10px;text-align:center;'>" +
                    "<img src='" + item.image + "' alt='" + item.nom + "' style='width:205px;height:205px;object-fit:cover;border-radius:8px;display:block;margin:0 auto;' onerror='this.style.display=\"none\"'>" +
                    "<div style='margin-top:8px;font-size:0.85rem;color:#fbbf24;font-weight:bold;'>Emprise militaire : " + (item.capMilitaire || 1) + " place(s)</div>" +
                "</div>" +

                "<div style='display:flex;flex-direction:column;gap:12px;'>" +
                    "<p style='font-style:italic;color:#d6d3d1;background:#292524;padding:10px 12px;border-left:3px solid #f59e0b;border-radius:4px;margin:0;'>« " + item.blague + " »</p>" +
                    "<div style='color:#4ade80;font-weight:bold;font-size:0.92rem;'>Spécialité : " + (item.effetTexte || "Combat standard") + "</div>" +

                    "<table style='width:100%;border-collapse:collapse;background:#292524;border:1px solid #44403c;border-radius:8px;font-size:0.9rem;'>" +
                        "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Puissance d'Attaque</td><td style='padding:6px 8px;color:#f87171;font-weight:bold;'>" + (item.attaque || 0) + (bonusAtkPct > 0 ? (" -> " + atkEff + " (+" + bonusAtkPct + "%)") : "") + "</td></tr>" +
                        "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Points de Défense</td><td style='padding:6px 8px;color:#4ade80;font-weight:bold;'>" + valDef + (bonusDefPct > 0 ? (" -> " + defEff + " (+" + bonusDefPct + "%)") : "") + "</td></tr>" +
                        "<tr style='border-bottom:1px solid #44403c;'><td style='padding:6px 8px;color:#a8a29e;'>Cadence de tir</td><td style='padding:6px 8px;color:#e7e5e4;font-weight:bold;'>" + (item.cadence || 1) + " tir(s) / tour</td></tr>" +
                        extraStatsHtml +
                    "</table>" +

                    "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:10px 12px;font-size:0.9rem;'>" +
                        "<strong>Coût unitaire :</strong> " + (coutsList.length > 0 ? coutsList.join(" | ") : "Gratuit") + "<br>" +
                        "<strong>Temps de production :</strong> " + formatDureeSecondes(dureeSec) +
                    "</div>" +

                    "<div style='display:flex;gap:10px;flex-wrap:wrap;align-items:center;'>" +
                        boutonProdHtml +
                        "<button type='button' onclick='fermerFicheDetailBatiment()' style='padding:10px 16px;background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;cursor:pointer;'>Fermer</button>" +
                    "</div>" +
                "</div>" +
            "</div>" +
        "</div>";
}
// =========================================================
// FICHE TECHNIQUE DÉTAILLÉE D'UNE RECHERCHE (10 PROCHAINS NIVEAUX)
// =========================================================
function ouvrirFicheDetailRecherche(index) {
    const rech = gameState.recherches[index];
    if (!rech) return;

    let modal = document.getElementById("batiment-detail-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "batiment-detail-modal";
        document.body.appendChild(modal);
    }

    const nivPlanifie = rech.niveau;
    const biblioLvl = getBatCivilLevel("bibliotheque");
    const pre = verifierPrerequis(rech.id);
    const bloqueParBiblio = nivPlanifie >= biblioLvl;
    const rechEnCours = gameState.filesProduction ? gameState.filesProduction.recherche : null;
    const coutActuel = getCoutRecherche(rech);
    const dureeActuelle = getDureeRechercheSec(Object.assign({}, rech, coutActuel));

    const nivImprimerie = getRechLevel("rech_imprimerie");
    const facteurImp = Math.max(0.1, Math.pow(0.9, nivImprimerie));
    let simMetaux = rech.coutMetaux;
    let simRares = rech.coutMetauxRares || 0;
    let lignesTableau = "";

    for (let step = 1; step <= 10; step++) {
        const nivCible = rech.niveau + step;
        const estActuel = (step === 1);
        const bgRow = estActuel ? "background:#451a03;font-weight:bold;" : (step % 2 === 0 ? "background:#1c1917;" : "background:#292524;");
        const mEff = Math.max(10, Math.floor(simMetaux * facteurImp));
        const rEff = Math.floor(simRares * facteurImp);
        const rechSim = Object.assign({}, rech, { coutMetaux: mEff, coutMetauxRares: rEff });
        const dureeStep = getDureeRechercheSec(rechSim);

        lignesTableau += "<tr style='" + bgRow + "'>" +
            "<td style='padding:7px 8px;color:#fbbf24;'>Niv. " + nivCible + (estActuel ? " (Prochain)" : "") + "</td>" +
            "<td style='padding:7px 8px;color:#4ade80;'>" + getApercuEffetRechercheAuNiveau(rech, nivCible) + "</td>" +
            "<td style='padding:7px 8px;'>" + mEff.toLocaleString("fr-FR") + "</td>" +
            "<td style='padding:7px 8px;'>" + (rEff > 0 ? rEff.toLocaleString("fr-FR") : "—") + "</td>" +
            "<td style='padding:7px 8px;color:#a8a29e;'>" + formatDureeSecondes(dureeStep) + "</td>" +
        "</tr>";

        simMetaux = Math.floor(simMetaux * 1.65);
        if (simRares > 0) simRares = Math.ceil(simRares * 1.55);
    }

    let boutonActionHtml = "";
    if (biblioLvl <= 0) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert Bibliothèque Niv. 1</button>";
    } else if (rechEnCours) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Laboratoire occupé</button>";
    } else if (!pre.ok) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert : " + pre.manquants.join(", ") + "</button>";
    } else if (bloqueParBiblio) {
        boutonActionHtml = "<button type='button' disabled style='padding:10px 16px;background:#44403c;color:#a8a29e;border:1px solid #57534e;border-radius:6px;cursor:not-allowed;'>Requiert Bibliothèque Niv. " + (nivPlanifie + 1) + "</button>";
    } else {
        boutonActionHtml = "<button type='button' onclick='lancerRecherche(" + index + "); fermerFicheDetailBatiment();' style='padding:10px 18px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>🔬 Lancer Niv. " + (nivPlanifie + 1) + "</button>";
    }

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.onclick = function(e) { if (e.target === modal) fermerFicheDetailBatiment(); };

    modal.innerHTML =
        "<div style='width:100%;max-width:780px;max-height:92vh;overflow-y:auto;background:#1c1917;border:2px solid #f59e0b;border-radius:12px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.95);color:#e7e5e4;'>" +
            "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #44403c;padding-bottom:12px;margin-bottom:18px;'>" +
                "<h2 style='color:#f59e0b;margin:0;font-size:1.35rem;'>" + rech.nom + " <span style='color:#a8a29e;font-size:1rem;'>(Niveau actuel : " + rech.niveau + ")</span></h2>" +
                "<button type='button' onclick='fermerFicheDetailBatiment()' style='background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;padding:6px 12px;cursor:pointer;font-weight:bold;'>✕</button>" +
            "</div>" +

            "<div style='display:grid;grid-template-columns:230px 1fr;gap:20px;align-items:start;margin-bottom:20px;'>" +
                "<div style='background:#292524;border:1px solid #57534e;border-radius:10px;padding:10px;text-align:center;'>" +
                    "<img src='" + (rech.image || ("assets/images/" + rech.id + ".png")) + "' alt='" + rech.nom + "' style='width:205px;height:205px;object-fit:cover;border-radius:8px;display:block;margin:0 auto;' onerror='this.style.display=\"none\"'>" +
                    "<div style='margin-top:8px;font-size:0.85rem;color:#fbbf24;font-weight:bold;'>Bibliothèque requise : Niv. " + (rech.niveau + 1) + "</div>" +
                "</div>" +

                "<div style='display:flex;flex-direction:column;gap:10px;'>" +
                    "<p style='font-style:italic;color:#d6d3d1;background:#292524;padding:10px 12px;border-left:3px solid #f59e0b;border-radius:4px;margin:0;'>« " + (rech.blague || "Technologie avancée de survie.") + " »</p>" +
                    "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:12px;'>" +
                        "<div style='color:#4ade80;font-weight:bold;margin-bottom:6px;'>Effet : " + rech.effetTexte + "</div>" +
                        "<div style='font-size:0.9rem;color:#e7e5e4;line-height:1.5;'>" +
                            "<strong>Coût prochain niveau (Niv. " + (rech.niveau + 1) + ") :</strong><br>" +
                            "• Métaux : <strong>" + coutActuel.metaux.toLocaleString("fr-FR") + "</strong>" +
                            (coutActuel.metauxRares > 0 ? (" | Métaux rares : <strong>" + coutActuel.metauxRares.toLocaleString("fr-FR") + "</strong>") : "") + "<br>" +
                            "• Durée de recherche : <strong>" + formatDureeSecondes(dureeActuelle) + "</strong>" +
                        "</div>" +
                    "</div>" +
                    "<div style='display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;'>" +
                        boutonActionHtml +
                        "<button type='button' onclick='fermerFicheDetailBatiment()' style='padding:10px 16px;background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;cursor:pointer;'>Fermer</button>" +
                    "</div>" +
                "</div>" +
            "</div>" +

            "<h3 style='color:#fbbf24;font-size:1.05rem;margin:0 0 10px 0;'>📊 Projection des 10 prochains niveaux</h3>" +
            "<div style='overflow-x:auto;border:1px solid #44403c;border-radius:8px;'>" +
                "<table style='width:100%;border-collapse:collapse;font-size:0.86rem;text-align:left;'>" +
                    "<thead>" +
                        "<tr style='background:#292524;color:#fbbf24;border-bottom:1px solid #57534e;'>" +
                            "<th style='padding:8px;'>Niveau</th>" +
                            "<th style='padding:8px;'>Effet</th>" +
                            "<th style='padding:8px;'>Métaux</th>" +
                            "<th style='padding:8px;'>Métaux rares</th>" +
                            "<th style='padding:8px;'>Durée</th>" +
                        "</tr>" +
                    "</thead>" +
                    "<tbody>" + lignesTableau + "</tbody>" +
                "</table>" +
            "</div>" +
        "</div>";
        }
 // =========================================================
// SUPPORT / CONTACT ADMIN PAR E-MAIL (FORMSPREE + COPIE JEU)
// =========================================================
const FORMSPREE_ENDPOINT_URL = "https://formspree.io/f/xvkrgykl";

function injecterBoutonSupportAdmin() {
    if (document.getElementById("btn-support-admin-global")) return;
    const nav = document.querySelector("nav") || document.querySelector(".sidebar") || document.body;
    const btn = document.createElement("button");
    btn.id = "btn-support-admin-global";
    btn.type = "button";
    btn.textContent = "🆘 Aide / Contact Admin";
    btn.style.cssText = "margin-top:10px;width:100%;padding:9px 12px;background:#1e3a8a;color:#bfdbfe;border:1px solid #3b82f6;border-radius:6px;font-weight:bold;cursor:pointer;";
    btn.onclick = ouvrirModalSupportAdmin;
    nav.appendChild(btn);
}

function ouvrirModalSupportAdmin() {
    if (!gameState || !gameState.joueur) return;
    let modal = document.getElementById("support-admin-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "support-admin-modal";
        document.body.appendChild(modal);
    }

    const j = gameState.joueur;
    const emailParDefaut = (currentAccountEmail && currentAccountEmail.indexOf("@") !== -1) ? currentAccountEmail : "";

    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.onclick = function(e) { if (e.target === modal) modal.style.display = "none"; };

    modal.innerHTML =
        "<div style='width:100%;max-width:540px;background:#1c1917;border:2px solid #3b82f6;border-radius:12px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.95);color:#e7e5e4;'>" +
            "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #44403c;padding-bottom:12px;margin-bottom:16px;'>" +
                "<h2 style='color:#60a5fa;margin:0;font-size:1.25rem;'>🆘 Contacter l'Administration</h2>" +
                "<button type='button' onclick='document.getElementById(\"support-admin-modal\").style.display=\"none\"' style='background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;padding:5px 10px;cursor:pointer;'>✕</button>" +
            "</div>" +

            "<div style='background:#292524;border:1px solid #44403c;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:0.85rem;color:#a8a29e;'>" +
                "Infos jointes automatiquement : <strong style='color:#e7e5e4;'>" + j.pseudo + "</strong> • Quartier principal : <strong style='color:#e7e5e4;'>" + j.pays + " - " + j.ville + " #" + j.quartier + "</strong>" +
            "</div>" +

            "<div style='display:flex;flex-direction:column;gap:10px;'>" +
                "<label style='font-size:0.9rem;font-weight:bold;color:#fbbf24;'>Catégorie de la demande :</label>" +
                "<select id='support-cat-select' style='padding:9px;background:#292524;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +
                    "<option value='🐛 Bug trouvé'>🐛 Bug trouvé dans le jeu</option>" +
                    "<option value='🚨 Tricherie avérée / Faille'>🚨 Tricherie avérée / Exploitation de faille</option>" +
                    "<option value='⚠️ Problème avec un autre joueur'>⚠️ Problème avec un autre joueur (insultes, harcèlement...)</option>" +
                    "<option value='💡 Idée / Suggestion'>💡 Idée ou suggestion d'amélioration</option>" +
                    "<option value='❓ Question / Autre'>❓ Question générale / Autre</option>" +
                "</select>" +

                "<label style='font-size:0.9rem;font-weight:bold;color:#fbbf24;'>Votre adresse e-mail (pour vous répondre) :</label>" +
                "<input type='email' id='support-email-input' value='" + emailParDefaut + "' placeholder='votre.email@exemple.com' style='padding:9px;background:#292524;color:#fff;border:1px solid #57534e;border-radius:6px;'>" +

                "<label style='font-size:0.9rem;font-weight:bold;color:#fbbf24;'>Détails de votre demande :</label>" +
                "<textarea id='support-msg-input' rows='5' placeholder='Expliquez en détail ce qui s’est passé (pseudo concerné, heure, manipulation effectuée...)' style='padding:9px;background:#292524;color:#fff;border:1px solid #57534e;border-radius:6px;resize:vertical;'></textarea>" +

                "<div style='display:flex;gap:10px;margin-top:6px;'>" +
                    "<button type='button' id='btn-send-support-mail' onclick='envoyerTicketSupportAdmin()' style='flex:1;padding:11px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;'>📨 Envoyer à l'Admin</button>" +
                    "<button type='button' onclick='document.getElementById(\"support-admin-modal\").style.display=\"none\"' style='padding:11px 16px;background:#44403c;color:#fff;border:1px solid #78716c;border-radius:6px;cursor:pointer;'>Annuler</button>" +
                "</div>" +
            "</div>" +
        "</div>";
}

async function envoyerTicketSupportAdmin() {
    const cat = document.getElementById("support-cat-select").value;
    const emailJoueur = document.getElementById("support-email-input").value.trim();
    const details = document.getElementById("support-msg-input").value.trim();
    const btnSend = document.getElementById("btn-send-support-mail");

    if (!emailJoueur || emailJoueur.indexOf("@") === -1) {
        alert("Veuillez indiquer une adresse e-mail valide pour que l'administration puisse vous répondre.");
        return;
    }
    if (details.length < 10) {
        alert("Veuillez décrire votre demande un peu plus en détail (minimum 10 caractères).");
        return;
    }

    const j = gameState.joueur;
    const dateHeure = new Date().toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "medium" });
    const quartierPrincipal = j.pays + " - " + j.ville + " - Quartier #" + j.quartier;

    btnSend.disabled = true;
    btnSend.textContent = "⏳ Envoi en cours...";

    const payload = {
        _subject: "[Survie 2100] " + cat + " — " + j.pseudo,
        _replyto: emailJoueur,
        Categorie: cat,
        Pseudo_Joueur: j.pseudo,
        Quartier_Principal: quartierPrincipal,
        Date_et_Heure: dateHeure,
        Email_Contact_Joueur: emailJoueur,
        Compte_Connecte: currentAccountEmail || "Non renseigné",
        Message_Detaille: details
    };

    try {
        const res = await fetch(FORMSPREE_ENDPOINT_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("Erreur HTTP Formspree");

        if (typeof cloudPosterCourrierDirect === "function") {
            await cloudPosterCourrierDirect("joakim.bosmans@gmail.com", {
                id: "ticket_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
                categorie: "joueur",
                sousType: "message",
                expediteur: "🆘 Ticket : " + j.pseudo,
                expediteurEmail: currentAccountEmail || "",
                sujet: cat + " (" + j.pseudo + ")",
                contenu: "📅 Date/Heure : " + dateHeure + "\n📍 Quartier principal : " + quartierPrincipal + "\n📧 E-mail : " + emailJoueur + "\n\n📝 Détails :\n" + details,
                date: dateHeure,
                lu: false
            });
        }

        document.getElementById("support-admin-modal").style.display = "none";
        alert("✅ Votre demande a bien été transmise à l'administrateur ! Nous vous répondrons par e-mail dès que possible.");
    } catch (err) {
        alert("❌ Erreur lors de l'envoi de l'e-mail. Vérifiez votre connexion et réessayez.");
    } finally {
        if (btnSend) {
            btnSend.disabled = false;
            btnSend.textContent = "📨 Envoyer à l'Admin";
        }
    }
}

window.addEventListener("load", injecterBoutonSupportAdmin);

