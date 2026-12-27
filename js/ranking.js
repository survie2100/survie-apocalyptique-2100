// GESTION MULTI-QUARTIERS, RENOMMAGE & CLASSEMENTS (GÉNÉRAL, ATTAQUE PVP, DÉFENSE PVP & BANDES)

let activeColonyId = "main";
let activeRankingTab = "general";

function switchRankingTab(tab) {
    activeRankingTab = tab;
    renderClassementSection();
}

function getActiveQuartierContext() {
    if (!gameState) return null;
    if (!Array.isArray(gameState.colonies)) gameState.colonies = [];
    if (!Array.isArray(gameState.garnisonAlliee)) gameState.garnisonAlliee = [];
    if (gameState.accueilAmi === undefined) gameState.accueilAmi = null;

    if (activeColonyId && activeColonyId !== "main") {
        const col = gameState.colonies.find(function(c) { return c.id === activeColonyId; });
        if (col) {
            if (!col.filesProduction) col.filesProduction = { batiments: [], armee: null, defense: null };
            if (!Array.isArray(col.filesProduction.batiments)) col.filesProduction.batiments = [];
            if (!Array.isArray(col.garnisonAlliee)) col.garnisonAlliee = [];
            if (col.accueilAmi === undefined) col.accueilAmi = null;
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
                garnisonAlliee: col.garnisonAlliee,
                accueilAmi: col.accueilAmi,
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
        garnisonAlliee: gameState.garnisonAlliee,
        accueilAmi: gameState.accueilAmi,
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
    const pseudosVus = {};
    const monMail = (currentAccountEmail || "").trim().toLowerCase();

    // Trier les clés pour traiter les vrais comptes (avec '@') avant les fiches 'public_'
    const clesTriees = Object.keys(accounts).sort(function(a, b) {
        const aPub = a.indexOf("public_") === 0 ? 1 : 0;
        const bPub = b.indexOf("public_") === 0 ? 1 : 0;
        return aPub - bPub;
    });

    clesTriees.forEach(function(email) {
        const acc = accounts[email];
        if (!acc || !acc.gameState || !acc.gameState.joueur || !acc.gameState.joueur.pseudo) return;
        const pseudoNorm = acc.gameState.joueur.pseudo.trim().toLowerCase();
        if (pseudoNorm === "survivant_01" || pseudosVus[pseudoNorm]) return;
        pseudosVus[pseudoNorm] = true;

        const st = (email.trim().toLowerCase() === monMail) ? gameState : acc.gameState;
        const pts = st.pointsOgamePrecalc || calculerPointsJoueurOgame(st);
        const sc = st.statsCombat || { attaque: 0, defence: 0 };
        joueurs.push({
            email: email,
            pseudo: st.joueur.pseudo,
            bandeId: st.bande ? st.bande.id : null,
            bandeNom: st.bande ? (st.bande.nom + " [" + st.bande.tag + "]") : "-",
            pays: st.joueur.pays,
            nbQuartiers: pts.nbQuartiers,
            points: pts.total,
            ptsAttaque: sc.attaque || 0,
            ptsDefence: sc.defence || 0,
            detail: pts
        });
    });

    joueurs.sort(function(a, b) {
        if (b.points !== a.points) return b.points - a.points;
        return a.pseudo.localeCompare(b.pseudo);
    });
    joueurs.forEach(function(j, idx) { j.rang = idx + 1; });

    const joueursAttaque = joueurs.slice().sort(function(a, b) {
        if (b.ptsAttaque !== a.ptsAttaque) return b.ptsAttaque - a.ptsAttaque;
        return a.pseudo.localeCompare(b.pseudo);
    });
    joueursAttaque.forEach(function(j, idx) { j.rangAttaque = idx + 1; });

    const joueursDefence = joueurs.slice().sort(function(a, b) {
        if (b.ptsDefence !== a.ptsDefence) return b.ptsDefence - a.ptsDefence;
        return a.pseudo.localeCompare(b.pseudo);
    });
    joueursDefence.forEach(function(j, idx) { j.rangDefence = idx + 1; });

        const toutesBandes = (typeof getAllBandes === "function") ? getAllBandes() : {};
    const bandesMap = Object.assign({}, toutesBandes);
    joueurs.forEach(function(j) {
        if (!j.bandeId) return;
        if (!bandesMap[j.bandeId]) {
            const idxCroch = (j.bandeNom || "").lastIndexOf("[");
            const nomB = idxCroch > 0 ? j.bandeNom.substring(0, idxCroch).trim() : j.bandeNom;
            const tagB = idxCroch > 0 ? j.bandeNom.substring(idxCroch + 1).replace("]", "").trim() : "BND";
            bandesMap[j.bandeId] = { id: j.bandeId, nom: nomB, tag: tagB, blason: null, membres: [] };
        }
        const dejaMembre = (bandesMap[j.bandeId].membres || []).some(function(m) {
            return (m.email || "").trim().toLowerCase() === j.email.trim().toLowerCase() ||
                   (m.pseudo || "").trim().toLowerCase() === j.pseudo.trim().toLowerCase();
        });
        if (!dejaMembre) {
            if (!Array.isArray(bandesMap[j.bandeId].membres)) bandesMap[j.bandeId].membres = [];
            bandesMap[j.bandeId].membres.push({ email: j.email, pseudo: j.pseudo, rangId: "membre" });
        }
    });
    const bandesList = [];
    Object.keys(bandesMap).forEach(function(bId) {
        const bd = bandesMap[bId];
        let totalPts = 0;
        let totalAtk = 0;
        let totalDef = 0;
        (bd.membres || []).forEach(function(m) {
            const mMail = (m.email || "").trim().toLowerCase();
            const mPubKey = (typeof getPublicIdPourEmail === "function") ? ("public_" + getPublicIdPourEmail(mMail)) : "";
            const mPseudo = (m.pseudo || "").trim().toLowerCase();
            const jObj = joueurs.find(function(x) {
                return x.email.trim().toLowerCase() === mMail ||
                    (mPubKey && x.email === mPubKey) ||
                    (mPseudo && x.pseudo.trim().toLowerCase() === mPseudo);
            });
            if (jObj) {
                totalPts += jObj.points;
                totalAtk += jObj.ptsAttaque;
                totalDef += jObj.ptsDefence;
            }
        });
                const nbM = Math.max(1, (bd.membres || []).length);
        bandesList.push({
            id: bId,
            nom: bd.nom,
            tag: bd.tag,
            blason: bd.blason,
            membresCount: (bd.membres || []).length,
            points: totalPts,
            ptsAttaque: totalAtk,
            ptsDefence: totalDef,
            moyenne: Math.round(totalPts / nbM),
            maxBossNiv: (bd.bossAraignee && bd.bossAraignee.maxNiveauTue) || 0,
            bossHpRestants: (bd.bossAraignee && bd.bossAraignee.hpActuels) || 0
        });
    });

    bandesList.sort(function(a, b) {
        if (b.points !== a.points) return b.points - a.points;
        return a.nom.localeCompare(b.nom);
    });
    bandesList.forEach(function(b, idx) { b.rang = idx + 1; });

    const bandesBoss = bandesList.slice().sort(function(a, b) {
        if (b.maxBossNiv !== a.maxBossNiv) return b.maxBossNiv - a.maxBossNiv;
        if (b.points !== a.points) return b.points - a.points;
        return a.nom.localeCompare(b.nom);
    });
    bandesBoss.forEach(function(b, idx) { b.rangBoss = idx + 1; });

    return { joueurs: joueurs, joueursAttaque: joueursAttaque, joueursDefence: joueursDefence, bandes: bandesList, bandesBoss: bandesBoss };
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
    header.appendChild(mk("h2", "", "🏆 Classements (Europe 2100)"));
    header.appendChild(mk("p", "", "Général (1 pt = 1 000 res.) | Attaque & Défense PvP | Bandes & Boss Araignée Mécanique"));
    root.appendChild(header);

    const tabs = mk("div", "max-width:920px;margin-bottom:14px;"); tabs.className = "auth-tabs";
    [
        ["general", "🏆 Général (Économie)"],
        ["attaque", "⚔️ Attaque (PvP)"],
        ["defence", "🛡️ Défense (PvP)"],
        ["bandes", "🏴 Bandes"],
        ["boss_bande", "🕷️ Boss de Bande"]
    ].forEach(function(t) {
        const b = mk("button", "", t[1]);
        b.type = "button";
        b.className = (activeRankingTab === t[0]) ? "auth-tab active" : "auth-tab";
        b.onclick = function() { switchRankingTab(t[0]); };
        tabs.appendChild(b);
    });
    root.appendChild(tabs);

    if (activeRankingTab === "general") {
        const soloBox = mk("div", ""); soloBox.className = "logistics-summary";
        soloBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "Classement Général des Survivants"));
        const tSolo = mk("table", ""); tSolo.className = "galaxy-table";
        const hSolo = mk("thead", ""); const trHS = mk("tr", "");
        ["Rang", "Survivant", "Bande", "Quartiers", "Points Totaux", "Bâtiments", "Recherches", "Armée", "Défenses"].forEach(function(h) {
            trHS.appendChild(mk("th", "", h));
        });
        hSolo.appendChild(trHS); tSolo.appendChild(hSolo);
        const bSolo = mk("tbody", "");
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
        tSolo.appendChild(bSolo); soloBox.appendChild(tSolo); root.appendChild(soloBox);
    } else if (activeRankingTab === "attaque") {
        const atkBox = mk("div", ""); atkBox.className = "logistics-summary";
        atkBox.appendChild(mk("h3", "color:#f87171;margin-bottom:8px;", "⚔️ Classement Attaque (Unités, Véhicules & Défenses ennemis détruits en PvP)"));
        const tAtk = mk("table", ""); tAtk.className = "galaxy-table";
        const hAtk = mk("thead", ""); const trHA = mk("tr", "");
        ["Rang", "Survivant", "Bande", "Points d'Attaque"].forEach(function(h) { trHA.appendChild(mk("th", "", h)); });
        hAtk.appendChild(trHA); tAtk.appendChild(hAtk);
        const bAtk = mk("tbody", "");
        data.joueursAttaque.forEach(function(j) {
            const estMoi = (j.email === currentAccountEmail);
            const tr = mk("tr", estMoi ? "background:rgba(239, 68, 68, 0.14);" : "");
            tr.appendChild(mk("td", "font-weight:bold;color:#fbbf24;", "#" + j.rangAttaque));
            tr.appendChild(mk("td", "font-weight:bold;", j.pseudo + (estMoi ? " (Vous)" : "")));
            tr.appendChild(mk("td", "", j.bandeNom));
            tr.appendChild(mk("td", "font-weight:bold;color:#f87171;", j.ptsAttaque.toLocaleString("fr-FR") + " pts"));
            bAtk.appendChild(tr);
        });
        tAtk.appendChild(bAtk); atkBox.appendChild(tAtk); root.appendChild(atkBox);
    } else if (activeRankingTab === "defence") {
        const defBox = mk("div", ""); defBox.className = "logistics-summary";
        defBox.appendChild(mk("h3", "color:#38bdf8;margin-bottom:8px;", "🛡️ Classement Défense (Assaillants éliminés & Missiles interceptés en PvP)"));
        const tDef = mk("table", ""); tDef.className = "galaxy-table";
        const hDef = mk("thead", ""); const trHD = mk("tr", "");
        ["Rang", "Survivant", "Bande", "Points de Défense"].forEach(function(h) { trHD.appendChild(mk("th", "", h)); });
        hDef.appendChild(trHD); tDef.appendChild(hDef);
        const bDef = mk("tbody", "");
        data.joueursDefence.forEach(function(j) {
            const estMoi = (j.email === currentAccountEmail);
            const tr = mk("tr", estMoi ? "background:rgba(56, 189, 248, 0.14);" : "");
            tr.appendChild(mk("td", "font-weight:bold;color:#fbbf24;", "#" + j.rangDefence));
            tr.appendChild(mk("td", "font-weight:bold;", j.pseudo + (estMoi ? " (Vous)" : "")));
            tr.appendChild(mk("td", "", j.bandeNom));
            tr.appendChild(mk("td", "font-weight:bold;color:#38bdf8;", j.ptsDefence.toLocaleString("fr-FR") + " pts"));
            bDef.appendChild(tr);
        });
        tDef.appendChild(bDef); defBox.appendChild(tDef); root.appendChild(defBox);
    } else if (activeRankingTab === "boss_bande") {
        const bossBox = mk("div", ""); bossBox.className = "logistics-summary";
        bossBox.appendChild(mk("h3", "color:#f87171;margin-bottom:8px;", "🕷️ Classement Inter-Bandes — Record d'Araignée Mécanique vaincue"));
        const tBoss = mk("table", ""); tBoss.className = "galaxy-table";
        const hBoss = mk("thead", ""); const trHBoss = mk("tr", "");
        ["Rang", "Blason", "Bande", "Membres", "Plus haut niveau vaincu", "Prochain Boss"].forEach(function(h) {
            trHBoss.appendChild(mk("th", "", h));
        });
        hBoss.appendChild(trHBoss); tBoss.appendChild(hBoss);
        const bBoss = mk("tbody", "");
        if (data.bandesBoss.length === 0) {
            const tr = mk("tr", ""); const td = mk("td", "color:#a8a29e;", "Aucune Bande fondée pour le moment."); td.colSpan = 6; tr.appendChild(td); bBoss.appendChild(tr);
        } else {
            data.bandesBoss.forEach(function(bd) {
                const estMaBande = (gameState.bande && gameState.bande.id === bd.id);
                const tr = mk("tr", estMaBande ? "background:rgba(239, 68, 68, 0.14);" : "");
                tr.appendChild(mk("td", "font-weight:bold;color:#fbbf24;", "#" + bd.rangBoss));
                const tdSvg = mk("td", "");
                if (typeof genererBlasonSVG === "function") tdSvg.innerHTML = genererBlasonSVG(bd.blason, 36);
                tr.appendChild(tdSvg);
                tr.appendChild(mk("td", "font-weight:bold;", bd.nom + " [" + bd.tag + "]"));
                tr.appendChild(mk("td", "", String(bd.membresCount)));
                tr.appendChild(mk("td", "font-weight:bold;color:#4ade80;", bd.maxBossNiv > 0 ? ("Niveau " + bd.maxBossNiv) : "Aucun vaincu"));
                tr.appendChild(mk("td", "color:#f87171;font-weight:bold;", "Araignée Niv. " + (bd.maxBossNiv + 1)));
                bBoss.appendChild(tr);
            });
        }
        tBoss.appendChild(bBoss); bossBox.appendChild(tBoss); root.appendChild(bossBox);
    } else {
        const bandeBox = mk("div", ""); bandeBox.className = "logistics-summary";
        bandeBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "🏴 Classement des Bandes"));
        const tBande = mk("table", ""); tBande.className = "galaxy-table";
        const hBande = mk("thead", ""); const trHB = mk("tr", "");
        ["Rang", "Blason", "Bande", "Membres", "Points Généraux", "⚔️ Attaque", "🛡️ Défense", "Moyenne / Membre"].forEach(function(h) {
            trHB.appendChild(mk("th", "", h));
        });
        hBande.appendChild(trHB); tBande.appendChild(hBande);
        const bBande = mk("tbody", "");
        if (data.bandes.length === 0) {
            const tr = mk("tr", ""); const td = mk("td", "color:#a8a29e;", "Aucune Bande fondée pour le moment."); td.colSpan = 8; tr.appendChild(td); bBande.appendChild(tr);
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
tr.appendChild(mk("td", "color:#f87171;", bd.ptsAttaque.toLocaleString("fr-FR")));
tr.appendChild(mk("td", "color:#38bdf8;", bd.ptsDefence.toLocaleString("fr-FR")));
tr.appendChild(mk("td", "", bd.moyenne.toLocaleString("fr-FR") + " pts"));
bBande.appendChild(tr);
});
}
tBande.appendChild(bBande); bandeBox.appendChild(tBande); root.appendChild(bandeBox);
}
}