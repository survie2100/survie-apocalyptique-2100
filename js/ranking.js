// GESTION MULTI-QUARTIERS (COLONIES STYLE OGAME), RENOMMAGE & CLASSEMENT POINTS (1 POINT = 1000 RESSOURCES DÉPENSÉES)

let activeColonyId = "main";

function getActiveQuartierContext() {
    if (!gameState) return null;
    if (!Array.isArray(gameState.colonies)) gameState.colonies = [];

    if (activeColonyId && activeColonyId !== "main") {
        const col = gameState.colonies.find(function(c) { return c.id === activeColonyId; });
        if (col) {
            if (!col.filesProduction) col.filesProduction = { batiments: [], armee: null, defense: null };
            if (!Array.isArray(col.filesProduction.batiments)) col.filesProduction.batiments = [];
            return {
                estPrincipal: false,
                id: col.id,
                nom: col.nom,
                pays: col.pays,
                ville: col.ville,
                quartier: col.quartier,
                ressources: col.ressources,
                productionBaseHoraire: col.productionBaseHoraire,
                batimentsCivils: col.batimentsCivils,
                batimentsMilitaires: col.batimentsMilitaires,
                unitesSol: col.unitesSol,
                vehicules: col.vehicules,
                defenses: col.defenses,
                filesProduction: col.filesProduction
            };
        } else {
            activeColonyId = "main";
        }
    }

    const nomQGDisplay = gameState.joueur.nomCamp
        ? (gameState.joueur.nomCamp + " (" + gameState.joueur.ville + " #" + gameState.joueur.quartier + ")")
        : ("QG Principal (" + gameState.joueur.ville + " #" + gameState.joueur.quartier + ")");

    return {
        estPrincipal: true,
        id: "main",
        nom: nomQGDisplay,
        pays: gameState.joueur.pays,
        ville: gameState.joueur.ville,
        quartier: gameState.joueur.quartier,
        ressources: gameState.ressources,
        productionBaseHoraire: gameState.productionBaseHoraire,
        batimentsCivils: gameState.batimentsCivils,
        batimentsMilitaires: gameState.batimentsMilitaires,
        unitesSol: gameState.unitesSol,
        vehicules: gameState.vehicules,
        defenses: gameState.defenses,
        filesProduction: gameState.filesProduction
    };
}

function changerQuartierActif(val) {
    activeColonyId = val || "main";
    const ctx = getActiveQuartierContext();
    if (ctx) {
        const selectPays = document.getElementById("select-pays");
        if (selectPays) {
            selectPays.value = ctx.pays;
            onPaysChange();
            const selectVille = document.getElementById("select-ville");
            if (selectVille) {
                selectVille.value = ctx.ville;
                updateMap();
            }
        }
    }
    renderTout();
}

function renommerQuartierActif() {
    if (!gameState || !gameState.joueur) return;
    const ctx = getActiveQuartierContext();
    if (!ctx) return;

    const nomActuel = ctx.estPrincipal
        ? (gameState.joueur.nomCamp || ("Camp de " + gameState.joueur.pseudo))
        : (ctx.nom || ("Colonie de " + ctx.ville + " #" + ctx.quartier));

    const nouveauNom = prompt("Entrez le nouveau nom de ce quartier (3 à 28 caractères) :", nomActuel);
    if (nouveauNom === null) return;
    const clean = nouveauNom.trim();
    if (clean.length < 3 || clean.length > 28) {
        alert("Le nom du quartier doit contenir entre 3 et 28 caractères !");
        return;
    }

    if (ctx.estPrincipal) {
        gameState.joueur.nomCamp = clean;
    } else {
        const col = (gameState.colonies || []).find(function(c) { return c.id === ctx.id; });
        if (col) col.nom = clean;
    }

    saveCurrentPlayerState();
    renderQuartierSelectorUI();
    updateUI();
    updateMap();
}

function renderQuartierSelectorUI() {
    const sel = document.getElementById("active-quartier-select");
    if (!sel || !gameState || !gameState.joueur) return;

    const j = gameState.joueur;
    sel.innerHTML = "";

    const optMain = document.createElement("option");
    optMain.value = "main";
    const labelQG = j.nomCamp ? (j.nomCamp + " (" + j.ville + " #" + j.quartier + ")") : (j.ville + " #" + j.quartier);
    optMain.textContent = "🏠 QG : " + labelQG;
    if (activeColonyId === "main") optMain.selected = true;
    sel.appendChild(optMain);

    (gameState.colonies || []).forEach(function(col, idx) {
        if (!col.id) col.id = "col_migr_" + idx + "_" + col.quartier;
        const opt = document.createElement("option");
        opt.value = col.id;
        opt.textContent = "🚩 " + col.nom + " (" + col.ville + " #" + col.quartier + ")";
        if (activeColonyId === col.id) opt.selected = true;
        sel.appendChild(opt);
    });
}

// CALCUL EXACT DES POINTS FAÇON OGAME : 1 POINT = 1 000 RESSOURCES INVESTIES
function calculerPointsJoueurOgame(state) {
    if (!state) return { total: 0, batiments: 0, recherches: 0, armee: 0, defenses: 0, nbQuartiers: 1 };
    const def = createDefaultGameState();

    let resBatiments = 0;
    let resRecherches = 0;
    let resArmee = 0;
    let resDefenses = 0;

    function additionnerBatimentsZone(civList, milList) {
        (civList || []).concat(milList || []).forEach(function(b) {
            if (!b || (b.niveau || 0) <= 0) return;
            const ref = def.batimentsCivils.concat(def.batimentsMilitaires).find(function(x) { return x.id === b.id; }) || b;
            const mult = ref.multCout || 1.6;
            let cMet = ref.coutMetaux || 0;
            let cRar = ref.coutMetauxRares || 0;
            for (let n = 0; n < b.niveau; n++) {
                resBatiments += cMet + cRar;
                cMet = Math.floor(cMet * mult);
                if (cRar > 0) cRar = Math.ceil(cRar * (mult - 0.1));
            }
        });
    }

    function additionnerUnitesEtDefensesZone(solList, vehList, defList) {
        (solList || []).forEach(function(u) {
            if ((u.quantite || 0) > 0) {
                const ref = def.unitesSol.find(function(x) { return x.id === u.id; }) || u;
                resArmee += u.quantite * ((ref.coutNourriture || 0) + (ref.coutMetaux || 0) + (ref.coutMetauxRares || 0));
            }
        });
        (vehList || []).forEach(function(v) {
            if ((v.quantite || 0) > 0) {
                const ref = def.vehicules.find(function(x) { return x.id === v.id; }) || v;
                resArmee += v.quantite * ((ref.coutMetaux || 0) + (ref.coutMetauxRares || 0));
            }
        });
        (defList || []).forEach(function(d) {
            if ((d.quantite || 0) > 0) {
                const ref = def.defenses.find(function(x) { return x.id === d.id; }) || d;
                resDefenses += d.quantite * ((ref.coutMetaux || 0) + (ref.coutMetauxRares || 0));
            }
        });
    }

    additionnerBatimentsZone(state.batimentsCivils, state.batimentsMilitaires);
    additionnerUnitesEtDefensesZone(state.unitesSol, state.vehicules, state.defenses);

    const colonies = Array.isArray(state.colonies) ? state.colonies : [];
    colonies.forEach(function(col) {
        additionnerBatimentsZone(col.batimentsCivils, col.batimentsMilitaires);
        additionnerUnitesEtDefensesZone(col.unitesSol, col.vehicules, col.defenses);
    });

    (state.recherches || []).forEach(function(r) {
        if (!r || (r.niveau || 0) <= 0) return;
        const ref = def.recherches.find(function(x) { return x.id === r.id; }) || r;
        let cMet = ref.coutMetaux || 0;
        let cRar = ref.coutMetauxRares || 0;
        for (let n = 0; n < r.niveau; n++) {
            resRecherches += cMet + cRar;
            cMet = Math.floor(cMet * 1.65);
            cRar = Math.ceil(cRar * 1.55);
        }
    });

    const ptsBat = Math.floor(resBatiments / 1000);
    const ptsRech = Math.floor(resRecherches / 1000);
    const ptsArm = Math.floor(resArmee / 1000);
    const ptsDef = Math.floor(resDefenses / 1000);
    const total = Math.floor((resBatiments + resRecherches + resArmee + resDefenses) / 1000);

    return {
        total: total,
        batiments: ptsBat,
        recherches: ptsRech,
        armee: ptsArm,
        defenses: ptsDef,
        nbQuartiers: 1 + colonies.length
    };
}

function getClassementComplet() {
    const accounts = getAllAccounts();
    const joueurs = [];

    Object.keys(accounts).forEach(function(email) {
        const acc = accounts[email];
        if (!acc || !acc.personnageCree || !acc.gameState) return;
        const st = (email === currentAccountEmail) ? gameState : acc.gameState;
        const pts = calculerPointsJoueurOgame(st);
        joueurs.push({
            email: email,
            pseudo: st.joueur.pseudo,
            bandeId: st.bande ? st.bande.id : null,
            bandeNom: st.bande ? (st.bande.nom + " [" + st.bande.tag + "]") : "-",
            pays: st.joueur.pays,
            nbQuartiers: pts.nbQuartiers,
            points: pts.total,
            detail: pts
        });
    });

    joueurs.sort(function(a, b) {
        if (b.points !== a.points) return b.points - a.points;
        return a.pseudo.localeCompare(b.pseudo);
    });

    joueurs.forEach(function(j, idx) { j.rang = idx + 1; });

    const toutesBandes = (typeof getAllBandes === "function") ? getAllBandes() : {};
    const bandesList = [];

    Object.keys(toutesBandes).forEach(function(bId) {
        const bd = toutesBandes[bId];
        let totalPts = 0;
        (bd.membres || []).forEach(function(m) {
            const jObj = joueurs.find(function(x) { return x.email === m.email; });
            if (jObj) totalPts += jObj.points;
        });
        const nbM = Math.max(1, (bd.membres || []).length);
        bandesList.push({
            id: bId,
            nom: bd.nom,
            tag: bd.tag,
            blason: bd.blason,
            membresCount: (bd.membres || []).length,
            points: totalPts,
            moyenne: Math.round(totalPts / nbM)
        });
    });
bandesList.sort(function(a, b) {
if (b.points !== a.points) return b.points - a.points;
return a.nom.localeCompare(b.nom);
});
bandesList.forEach(function(b, idx) { b.rang = idx + 1; });
return { joueurs: joueurs, bandes: bandesList };
}
function renderClassementSection() {
const root = document.getElementById("classement-dynamic-root");
if (!root) return;
root.innerHTML = "";
function mk(tag, styleStr, textVal) {
const el = document.createElement(tag);
if (styleStr) el.style.cssText = styleStr;
if (textVal !== undefined && textVal !== null) el.textContent = textVal;
return el;
}
const data = getClassementComplet();
const header = mk("div", ""); header.className = "section-header";
header.appendChild(mk("h2", "", "🏆 Classement Général (Europe 2100)"));
header.appendChild(mk("p", "", "Barème OGame : 1 point = 1 000 ressources investies (Bâtiments, Recherches, Armée & Défenses)"));
root.appendChild(header);
const soloBox = mk("div", "margin-bottom:20px;"); soloBox.className = "logistics-summary";
soloBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "Classement des Survivants (Solo)"));
const tSolo = mk("table", ""); tSolo.className = "galaxy-table";
const hSolo = mk("thead", ""); const trHS = mk("tr", "");
["Rang", "Survivant", "Bande", "Quartiers", "Points Totaux", "Bâtiments", "Recherches", "Armée", "Défenses"].forEach(function(h) {
trHS.appendChild(mk("th", "", h));
});
hSolo.appendChild(trHS); tSolo.appendChild(hSolo);
const bSolo = mk("tbody", "");
if (data.joueurs.length === 0) {
const tr = mk("tr", ""); const td = mk("td", "color:#a8a29e;", "Aucun joueur classé."); td.colSpan = 9; tr.appendChild(td); bSolo.appendChild(tr);
} else {
data.joueurs.forEach(function(j) {
const estMoi = (j.email === currentAccountEmail);
const tr = mk("tr", estMoi ? "background:rgba(245, 158, 11, 0.14);" : "");
tr.appendChild(mk("td", "font-weight:bold;color:#fbbf24;", "#" + j.rang));
tr.appendChild(mk("td", "font-weight:bold;", j.pseudo + (estMoi ? " (Vous)" : "")));
tr.appendChild(mk("td", "", j.bandeNom));
tr.appendChild(mk("td", "", String(j.nbQuartiers)));
tr.appendChild(mk("td", "font-weight:bold;color:#4ade80;", j.points.toLocaleString("fr-FR") + " pts"));
tr.appendChild(mk("td", "", String(j.detail.batiments)));
tr.appendChild(mk("td", "", String(j.detail.recherches)));
tr.appendChild(mk("td", "", String(j.detail.armee)));
tr.appendChild(mk("td", "", String(j.detail.defenses)));
bSolo.appendChild(tr);
});
}
tSolo.appendChild(bSolo);
soloBox.appendChild(tSolo);
root.appendChild(soloBox);
const bandeBox = mk("div", ""); bandeBox.className = "logistics-summary";
bandeBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "Classement des Bandes"));
const tBande = mk("table", ""); tBande.className = "galaxy-table";
const hBande = mk("thead", ""); const trHB = mk("tr", "");
["Rang", "Blason", "Bande", "Membres", "Points Totaux", "Moyenne / Membre"].forEach(function(h) {
trHB.appendChild(mk("th", "", h));
});
hBande.appendChild(trHB); tBande.appendChild(hBande);
const bBande = mk("tbody", "");
if (data.bandes.length === 0) {
const tr = mk("tr", ""); const td = mk("td", "color:#a8a29e;", "Aucune Bande fondée pour le moment."); td.colSpan = 6; tr.appendChild(td); bBande.appendChild(tr);
} else {
data.bandes.forEach(function(bd) {
const estMaBande = (gameState.bande && gameState.bande.id === bd.id);
const tr = mk("tr", estMaBande ? "background:rgba(245, 158, 11, 0.14);" : "");
tr.appendChild(mk("td", "font-weight:bold;color:#fbbf24;", "#" + bd.rang));
const tdSvg = mk("td", "");
if (typeof genererBlasonSVG === "function") tdSvg.innerHTML = genererBlasonSVG(bd.blason, 36);
tr.appendChild(tdSvg);
tr.appendChild(mk("td", "font-weight:bold;", bd.nom + " [" + bd.tag + "]"));
tr.appendChild(mk("td", "", String(bd.membresCount)));
tr.appendChild(mk("td", "font-weight:bold;color:#4ade80;", bd.points.toLocaleString("fr-FR") + " pts"));
tr.appendChild(mk("td", "", bd.moyenne.toLocaleString("fr-FR") + " pts"));
bBande.appendChild(tr);
});
}
tBande.appendChild(bBande);
bandeBox.appendChild(tBande);
root.appendChild(bandeBox);
}