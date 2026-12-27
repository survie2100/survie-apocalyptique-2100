let currentTarget = null;

function formatDureeSecondes(secTotal) {
    const s = Math.max(0, Math.floor(secTotal));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return (h > 0 ? (h < 10 ? "0" + h : h) + "h " : "") + (m < 10 ? "0" + m : m) + "m " + (sec < 10 ? "0" + sec : sec) + "s";
}

function getValeurCombatUnite(id) {
    if (typeof pointsCombatUnites !== "undefined" && typeof pointsCombatUnites[id] === "number") {
        return pointsCombatUnites[id];
    }
    return 1;
}

function getZoneCombatActive() {
    if (typeof getActiveQuartierContext === "function") {
        const ctx = getActiveQuartierContext();
        if (ctx) return ctx;
    }
    return {
        estPrincipal: true,
        id: "main",
        pays: gameState.joueur.pays,
        ville: gameState.joueur.ville,
        quartier: gameState.joueur.quartier,
        ressources: gameState.ressources,
        unitesSol: gameState.unitesSol,
        vehicules: gameState.vehicules,
        defenses: gameState.defenses
    };
}

function ouvrirCombatModal(target) {
    currentTarget = target;
    const ctx = getZoneCombatActive();
    document.getElementById("combat-modal-target").textContent = "Cible : " + target.nom + " (" + target.pays + " - " + target.ville + " #" + target.quartier + ")";
    document.getElementById("combat-report-box").classList.add("hidden");
    document.getElementById("combat-report-box").textContent = "";

    const selDiv = document.getElementById("raid-units-selector");
    selDiv.innerHTML = "";

    (ctx.unitesSol || []).forEach(function(u) {
        if (u.id === "espion") return;
        const row = document.createElement("div"); row.className = "raid-unit-row";
        const lbl = document.createElement("label"); lbl.textContent = u.nom + " (Dispo : " + u.quantite + ")";
        const inp = document.createElement("input"); inp.type = "number"; inp.min = "0"; inp.max = String(u.quantite); inp.value = "0";
        inp.id = "raid-inp-" + u.id;
        inp.oninput = recalculerLogistiqueRaid;
        row.appendChild(lbl); row.appendChild(inp);
        selDiv.appendChild(row);
    });

    (ctx.vehicules || []).forEach(function(v) {
        const row = document.createElement("div"); row.className = "raid-unit-row";
        const lbl = document.createElement("label"); lbl.textContent = v.nom + " (Dispo : " + v.quantite + ")";
        const inp = document.createElement("input"); inp.type = "number"; inp.min = "0"; inp.max = String(v.quantite); inp.value = "0";
        inp.id = "raid-inp-" + v.id;
        inp.oninput = recalculerLogistiqueRaid;
        row.appendChild(lbl); row.appendChild(inp);
        selDiv.appendChild(row);
    });

    const esp = (ctx.unitesSol || []).find(function(u) { return u.id === "espion"; });
    const tourNiv = getBatMilLevel("tour_observation");
    const maxSpy = esp ? Math.max(1, esp.quantite) : 1;
    const spyInp = document.getElementById("spy-count-input");
    if (spyInp) {
        spyInp.value = "1";
        spyInp.max = String(maxSpy);
    }
    document.getElementById("spy-info-text").textContent = "Espionnes disponibles : " + (esp ? esp.quantite : 0) + " | Tour d'observation Niv. " + tourNiv + " (+" + (tourNiv * 10) + "% réussite / -" + (tourNiv * 10) + "% contre-espionnage, " + (1 + Math.floor(tourNiv / 2)) + " mission(s) simultanée(s)).";

    const misInp = document.getElementById("missile-count-input");
    if (misInp) misInp.oninput = recalculerLogistiqueMissile;
    recalculerLogistiqueMissile();
    rafraichirSelecteurPresetsArmee();
    switchCombatTab("raid");
    recalculerLogistiqueRaid();
    recalculerLogistiqueSpy();
    document.getElementById("combat-modal").classList.remove("hidden");
}

function fermerCombatModal() {
    document.getElementById("combat-modal").classList.add("hidden");
}

function switchCombatTab(tab) {
    document.getElementById("ctab-raid").classList.toggle("active", tab === "raid");
    document.getElementById("ctab-spy").classList.toggle("active", tab === "spy");
    document.getElementById("ctab-missile").classList.toggle("active", tab === "missile");
    document.getElementById("cpanel-raid").classList.toggle("hidden", tab !== "raid");
    document.getElementById("cpanel-spy").classList.toggle("hidden", tab !== "spy");
    document.getElementById("cpanel-missile").classList.toggle("hidden", tab !== "missile");
}

function getFacteurDistance(target) {
    const orig = getZoneCombatActive();
    if (!orig || !target) return 2.5;
    const diffQ = Math.max(1, Math.abs((Number(target.quartier) || 1) - (Number(orig.quartier) || 1)));
    if (target.pays !== orig.pays) return 18.0 + (diffQ * 0.25);
    if (target.ville !== orig.ville) return 8.0 + (diffQ * 0.2);
    return 2.5 + ((diffQ - 1) * 0.2);
}

function getDistanceTrajetUnites(target) {
    const orig = getZoneCombatActive();
    if (!orig || !target) return 1500;
    const diffQ = Math.abs((Number(target.quartier) || 1) - (Number(orig.quartier) || 1));

    if (target.pays !== orig.pays) {
        return 180000 + (diffQ * 750);
    }
    if (target.ville !== orig.ville) {
        return 45000 + (diffQ * 750);
    }
    const d = Math.max(1, diffQ);
    return Math.round(1500 + ((d - 1) * 750));
}

function recalculerLogistiqueRaid() {
    if (!currentTarget) return null;
    const ctx = getZoneCombatActive();
    let totalInf = 0;
    let vitInfMin = 9999;
    let capTransport = 0;
    let vitVehMin = 9999;
    let fretTotal = 0;
    let consoBaseVeh = 0;
    let nbVehicules = 0;

    const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
    const bonusVitVeh = 1 + getRechLevel("rech_salle_mun") * 0.2;

    (ctx.unitesSol || []).forEach(function(u) {
        if (u.id === "espion") return;
        const inp = document.getElementById("raid-inp-" + u.id);
        const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            totalInf += q;
            fretTotal += u.fret * q;
            const vEff = Math.round(u.vitesse * bonusVitInf);
            if (vEff < vitInfMin) vitInfMin = vEff;
        }
    });

    (ctx.vehicules || []).forEach(function(v) {
        const inp = document.getElementById("raid-inp-" + v.id);
        const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            nbVehicules += q;
            capTransport += v.transportCap * q;
            fretTotal += v.fret * q;
            consoBaseVeh += v.consoCarburant * q;
            const vEff = Math.round(v.vitesse * bonusVitVeh);
            if (vEff < vitVehMin) vitVehMin = vEff;
        }
    });

    let vitesseConvoi = 0;
    let raisonVitesse = "";
    if (totalInf === 0 && nbVehicules === 0) {
        vitesseConvoi = 0;
    } else if (nbVehicules === 0) {
        vitesseConvoi = vitInfMin;
        raisonVitesse = " (Marche à pied : troupe au sol la plus lente)";
    } else if (totalInf <= capTransport) {
        vitesseConvoi = vitVehMin;
        raisonVitesse = " (Convoi motorisé : véhicule le plus lent)";
    } else {
        vitesseConvoi = vitInfMin;
        raisonVitesse = " (Places véhicules insuffisantes : troupe au sol la plus lente)";
    }

    const speedPct = parseInt(document.getElementById("raid-speed-pct").value, 10) || 100;
    const dist = getFacteurDistance(currentTarget);
    const distTemps = getDistanceTrajetUnites(currentTarget);
    const vitEffective = Math.round(vitesseConvoi * (speedPct / 100));
    const tempsAllerSec = vitEffective > 0 ? Math.max(10, Math.round(distTemps / vitEffective)) : 0;
    const fuelReq = Math.ceil(consoBaseVeh * dist * 2 * (0.4 + 0.6 * Math.pow(speedPct / 100, 1.6)));

    document.getElementById("logi-transport").textContent = "Capacité transport infanterie : " + totalInf + " soldats / " + capTransport + " places véhicules" + raisonVitesse;
    document.getElementById("logi-fret").textContent = "Capacité de pillage (Fret) : " + fretTotal + " ressources";
    document.getElementById("logi-vitesse").textContent = "Vitesse effective du convoi : " + vitEffective + " (" + speedPct + " %)";
    document.getElementById("logi-temps").textContent = vitEffective > 0
        ? ("Temps Aller : " + formatDureeSecondes(tempsAllerSec) + " | Temps Aller-Retour : " + formatDureeSecondes(tempsAllerSec * 2))
        : "Temps Aller : - | Temps Aller-Retour : -";
    document.getElementById("logi-fuel").textContent = "Carburant requis (Aller-Retour) : " + fuelReq + " Carburant";
    return { totalInf: totalInf, nbVehicules: nbVehicules, fuelReq: fuelReq, speedPct: speedPct, vitEffective: vitEffective, tempsAllerSec: tempsAllerSec };
}

function rafraichirSelecteurPresetsArmee() {
    const sel = document.getElementById("raid-preset-select");
    if (!sel || !gameState) return;
    if (!Array.isArray(gameState.presetsArmee)) gameState.presetsArmee = new Array();
    sel.innerHTML = "<option value=''>📋 Charger un groupe d'armée pré-enregistré (" + gameState.presetsArmee.length + ")...</option>" +
        gameState.presetsArmee.map(function(p, i) {
            return "<option value='" + i + "'>⚔️ " + p.nom + "</option>";
        }).join("");
}

function sauvegarderPresetArmeeRaid() {
    const ctx = getZoneCombatActive();
    const unites = new Object();
    let total = 0;
    (ctx.unitesSol || new Array()).forEach(function(u) {
        if (u.id === "espion") return;
        const inp = document.getElementById("raid-inp-" + u.id);
        const q = Math.max(0, parseInt(inp ? inp.value : "0", 10) || 0);
        if (q > 0) { unites[u.id] = q; total += q; }
    });
    (ctx.vehicules || new Array()).forEach(function(v) {
        const inp = document.getElementById("raid-inp-" + v.id);
        const q = Math.max(0, parseInt(inp ? inp.value : "0", 10) || 0);
        if (q > 0) { unites[v.id] = q; total += q; }
    });
if (total === 0) { alert("Sélectionnez d'abord au moins une unité ou un véhicule !"); return; }
const nom = prompt("Nom de ce groupe d'armée (ex : Pillage Rapide, Assaut Lourd...) :");
if (!nom || !nom.trim()) return;
if (!Array.isArray(gameState.presetsArmee)) gameState.presetsArmee = new Array();
gameState.presetsArmee.push({ nom: nom.trim(), unites: unites });
saveCurrentPlayerState();
rafraichirSelecteurPresetsArmee();
alert("✅ Groupe « " + nom.trim() + " » enregistré !");
}
function appliquerPresetArmeeRaid() {
const sel = document.getElementById("raid-preset-select");
if (!sel || sel.value === "") return;
const preset = (gameState.presetsArmee || new Array())[parseInt(sel.value, 10)];
if (!preset || !preset.unites) return;
const ctx = getZoneCombatActive();
(ctx.unitesSol || new Array()).forEach(function(u) {
if (u.id === "espion") return;
const inp = document.getElementById("raid-inp-" + u.id);
if (inp) inp.value = String(Math.min(u.quantite, preset.unites[u.id] || 0));
});
(ctx.vehicules || new Array()).forEach(function(v) {
const inp = document.getElementById("raid-inp-" + v.id);
if (inp) inp.value = String(Math.min(v.quantite, preset.unites[v.id] || 0));
});
recalculerLogistiqueRaid();
}
function supprimerPresetArmeeRaid() {
const sel = document.getElementById("raid-preset-select");
if (!sel || sel.value === "") { alert("Sélectionnez d'abord un groupe dans la liste."); return; }
const idx = parseInt(sel.value, 10);
const preset = (gameState.presetsArmee || new Array())[idx];
if (!preset) return;
if (!confirm("Supprimer le groupe « " + preset.nom + " » ?")) return;
gameState.presetsArmee.splice(idx, 1);
saveCurrentPlayerState();
rafraichirSelecteurPresetsArmee();
}
function recalculerLogistiqueSpy() {
if (!currentTarget) return null;
const ctx = getZoneCombatActive();
const esp = (ctx.unitesSol || []).find(function(u) { return u.id === "espion"; });
const dispo = esp ? esp.quantite : 0;
const inp = document.getElementById("spy-count-input");
const qty = Math.max(1, Math.min(Math.max(1, dispo), parseInt(inp ? inp.value : "1", 10) || 1));
if (inp && dispo > 0) inp.value = String(qty);
const speedPct = parseInt(document.getElementById("spy-speed-pct").value, 10) || 100;
const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
const vitBase = esp ? esp.vitesse : 120;
const vitEffective = Math.round(vitBase * bonusVitInf * (speedPct / 100));
const distTemps = getDistanceTrajetUnites(currentTarget);
const tempsAllerSec = Math.max(8, Math.round(distTemps / Math.max(1, vitEffective)));
const fuelReq = 0;
const tourNiv = getBatMilLevel("tour_observation");
const chanceBrute = 50 + (qty * 5) + (tourNiv * 10);
const chanceEl = document.getElementById("spy-logi-chance");
if (chanceEl) {
chanceEl.textContent = "Force d'infiltration : " + chanceBrute + "% (50% base + " + (qty * 5) + "% commando + " + (tourNiv * 10) + "% Tour) — avant déduction de la Tour ennemie (plafond final : 99 %).";
}
document.getElementById("spy-logi-temps").textContent = "Temps Aller : " + formatDureeSecondes(tempsAllerSec) + " | Temps Aller-Retour : " + formatDureeSecondes(tempsAllerSec * 2);
document.getElementById("spy-logi-fuel").textContent = "Carburant requis (Aller-Retour) : " + fuelReq + " Carburant";
return { qty: qty, speedPct: speedPct, vitEffective: vitEffective, tempsAllerSec: tempsAllerSec, fuelReq: fuelReq };
}
function recalculerLogistiqueMissile() {
if (!currentTarget) return null;
const ctx = getZoneCombatActive();
const mis = (ctx.defenses || []).find(function(d) { return d.id === "missile"; });
const nbTires = Math.max(1, parseInt(document.getElementById("missile-count-input") ? document.getElementById("missile-count-input").value : "1", 10) || 1);
const dist = getFacteurDistance(currentTarget);
const vitBalistique = 600;
const tempsVolSec = Math.max(3, Math.round((dist * 1800) / vitBalistique));
const fuelReq = Math.ceil(nbTires * 80 * dist);
const infoEl = document.getElementById("missile-info-text");
if (infoEl) {
infoEl.textContent = "Missiles en silo : " + (mis ? mis.quantite : 0) +
" | Vitesse balistique fixe : " + vitBalistique + " (Temps de vol : " + formatDureeSecondes(tempsVolSec) + ")" +
" | Carburant requis : " + fuelReq + " Carburant (80/missile × distance) — Interception défense : 0 carburant.";
}
return { nbTires: nbTires, vitBalistique: vitBalistique, tempsVolSec: tempsVolSec, fuelReq: fuelReq };
}
function executerEspionnage() {
if (!currentTarget) return;
const ctx = getZoneCombatActive();
const logi = recalculerLogistiqueSpy();
const esp = (ctx.unitesSol || []).find(function(u) { return u.id === "espion"; });
if (!esp || esp.quantite < logi.qty) { alert("Vous n'avez pas assez d'Espionnes disponibles sur ce quartier !"); return; }
const tourNiv = getBatMilLevel("tour_observation");
const maxSpySimultanes = 1 + Math.floor(tourNiv / 2);
const spyEnCours = (gameState.deplacementsEnCours || []).filter(function(d) { return d.type === "espionnage"; }).length;
if (spyEnCours >= maxSpySimultanes) {
alert("Limite d'espionnages simultanés atteinte (" + maxSpySimultanes + "). Améliorez votre Tour d'observation !");
return;
}
if (ctx.ressources.carburant < logi.fuelReq) { alert("Pas assez de Carburant (" + logi.fuelReq + " requis) !"); return; }
if (!verifierEtRompreProtection(currentTarget.nom, currentTarget.estBot)) return;
ctx.ressources.carburant -= logi.fuelReq;
esp.quantite -= logi.qty;
const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
const trajet = {
id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
type: "espionnage",
labelMission: "Espionnage (" + logi.qty + " Espionne" + (logi.qty > 1 ? "s" : "") + ")",
phase: "Aller",
origineZoneId: ctx.id,
origine: ctx.ville + " #" + ctx.quartier,
destination: currentTarget.ville + " #" + currentTarget.quartier + " (" + currentTarget.nom + ")",
cible: JSON.parse(JSON.stringify(currentTarget)),
speedPct: logi.speedPct,
fuel: logi.fuelReq,
dureeAllerMs: logi.tempsAllerSec * 1000,
debutTimestamp: now,
arriveeTimestamp: now + (logi.tempsAllerSec * 1000),
retourTimestamp: now + (logi.tempsAllerSec * 2000),
espionsQty: logi.qty,
butin: null,
resoluAller: false
};
gameState.deplacementsEnCours.push(trajet);
saveCurrentPlayerState();
renderTout();
fermerCombatModal();
alert(logi.qty + " Espionne(s) envoyée(s) en infiltration ! Suivez le trajet sur la Vue d'ensemble.");
}
function executerRaid() {
if (!currentTarget) return;
const ctx = getZoneCombatActive();
const logi = recalculerLogistiqueRaid();
if (!logi || (logi.totalInf === 0 && logi.nbVehicules === 0)) { alert("Sélectionnez au moins une unité ou un véhicule !"); return; }
if (ctx.ressources.carburant < logi.fuelReq) { alert("Pas assez de Carburant (" + logi.fuelReq + " requis) !"); return; }
if (!verifierEtRompreProtection(currentTarget.nom, currentTarget.estBot)) return;
ctx.ressources.carburant -= logi.fuelReq;
const unitesEnvoyees = [];
(ctx.unitesSol || []).forEach(function(u) {
if (u.id === "espion") return;
const inp = document.getElementById("raid-inp-" + u.id);
const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
if (q > 0) {
u.quantite -= q;
unitesEnvoyees.push({ id: u.id, nom: u.nom, categorie: "sol", qty: q });
}
});
(ctx.vehicules || []).forEach(function(v) {
const inp = document.getElementById("raid-inp-" + v.id);
const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
if (q > 0) {
v.quantite -= q;
unitesEnvoyees.push({ id: v.id, nom: v.nom, categorie: "veh", qty: q });
}
});
const now = (typeof getServerNow === "function") ? getServerNow() : Date.now();
const trajet = {
id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
type: "attaque",
labelMission: "Attaque / Pillage",
phase: "Aller",
origineZoneId: ctx.id,
origine: ctx.ville + " #" + ctx.quartier,
destination: currentTarget.ville + " #" + currentTarget.quartier + " (" + currentTarget.nom + ")",
cible: JSON.parse(JSON.stringify(currentTarget)),
speedPct: logi.speedPct,
fuel: logi.fuelReq,
dureeAllerMs: logi.tempsAllerSec * 1000,
debutTimestamp: now,
arriveeTimestamp: now + (logi.tempsAllerSec * 1000),
retourTimestamp: now + (logi.tempsAllerSec * 2000),
unites: unitesEnvoyees,
butin: null,
resoluAller: false
};
gameState.deplacementsEnCours.push(trajet);
if (!currentTarget.estBot && currentTarget.email && typeof notifierAttaqueEntranteCloud === "function") {
    notifierAttaqueEntranteCloud(currentTarget.email, {
        id: trajet.id,
        attaquantEmail: currentAccountEmail,
        attaquantPseudo: gameState.joueur.pseudo,
        attaquantTag: gameState.bande ? "[" + gameState.bande.tag + "]" : "",
        typeAction: "attaque",
        pays: currentTarget.pays,
        ville: currentTarget.ville,
        quartier: currentTarget.quartier,
        impactTimestamp: trajet.arriveeTimestamp,
        tourAtkNiv: getBatMilLevel("tour_observation"),
        unites: unitesEnvoyees.map(function(u) { return { nom: u.nom, qty: u.qty }; })
    });
}
saveCurrentPlayerState();
renderTout();
fermerCombatModal();
alert("Convoi d'attaque en route ! Suivez sa progression sur la Vue d'ensemble.");
}
async function resoudreImpactRaid(trajet) {
    const cible = trajet.cible;
    const atkForce = [];
    const bonusAtkInf = 1 + getRechLevel("rech_tir") * 0.1;
    const bonusDefInf = 1 + getRechLevel("rech_muscu") * 0.1;
    const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
    const bonusAtkVeh = 1 + getRechLevel("rech_munitions") * 0.1;
    const bonusDefVeh = 1 + getRechLevel("rech_blindage") * 0.1;
    const bonusVitVeh = 1 + getRechLevel("rech_salle_mun") * 0.2;
    const bonusBandeMil = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("mil_global") : 0;

    trajet.unites.forEach(function(item) {
        const bonusElem = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("elem_effet", item.id) : 0;
        const multSpherier = 1 + (bonusBandeMil + bonusElem) / 100;
        if (item.categorie === "sol") {
            const u = gameState.unitesSol.find(function(x) { return x.id === item.id; });
            if (u) atkForce.push({ id: u.id, nom: u.nom, type: "inf", categorie: "sol", qty: item.qty, qtyInitiale: item.qty, atk: u.attaque * bonusAtkInf * multSpherier, def: u.defence * bonusDefInf * multSpherier, vit: u.vitesse * bonusVitInf * multSpherier, cadence: u.cadence, fret: u.fret });
        } else {
            const v = gameState.vehicules.find(function(x) { return x.id === item.id; });
            if (v) atkForce.push({ id: v.id, nom: v.nom, type: "veh", categorie: "veh", qty: item.qty, qtyInitiale: item.qty, atk: v.attaque * bonusAtkVeh * multSpherier, def: v.defence * bonusDefVeh * multSpherier, vit: v.vitesse * bonusVitVeh * multSpherier, cadence: v.cadence, fret: v.fret });
        }
    });
    const defForce = [];
    let murailleNiv = 0;
    let nbRadars = 0;
    let resCible = null;
    let botRef = null;
    let joueurCibleState = null;
    const vitDefMap = { canon_aa: 160, mitrailleuse_toit: 95, tour_garde: 70, bunker_sol: 30 };
    if (cible.estBot) {
        const camps = getPillardsPourVille(cible.pays, cible.ville);
        botRef = camps[cible.quartier] || cible.botData;
        resCible = botRef.ressources;
        Object.keys(botRef.unites).forEach(function(uId) {
            const q = botRef.unites[uId];
            const ref = gameState.unitesSol.find(function(x) { return x.id === uId; }) || gameState.vehicules.find(function(x) { return x.id === uId; });
            if (ref && q > 0) defForce.push({ id: ref.id, nom: ref.nom, type: ref.transportCap ? "veh" : "inf", qty: q, qtyInitiale: q, atk: ref.attaque, def: ref.defence, vit: ref.vitesse, cadence: ref.cadence });
        });
        Object.keys(botRef.defenses).forEach(function(dId) {
            const q = botRef.defenses[dId];
            if (dId === "radar" && q > 0) { nbRadars += q; return; }
            if (dId === "missile") return;
            const ref = gameState.defenses.find(function(x) { return x.id === dId; });
            const vitReel = vitDefMap[dId] || (ref ? ref.vitesse : 0) || 0;
            if (ref && q > 0 && ref.attaque > 0) defForce.push({ id: ref.id, nom: ref.nom, type: "def", qty: q, qtyInitiale: q, atk: ref.attaque, def: ref.defence, vit: vitReel, cadence: ref.cadence });
        });
    } else {
        const defCloud = (typeof chargerDefenseCibleCloud === "function")
            ? await chargerDefenseCibleCloud(cible.email, cible)
            : null;
        if (!defCloud) {
            ajouterRapportCourrier(
                "Raid annulé sur " + cible.nom,
                "Vos troupes sont arrivées sur " + cible.nom + " (" + cible.ville + " #" + cible.quartier + "), mais les données défensives de ce joueur n'ont pas pu être synchronisées. Vos unités font demi-tour sans perte."
            );
            return;
        }
        joueurCibleState = defCloud;
        const zoneDef = (Number(cible.quartier) === Number(defCloud.principal.quartier) && cible.ville === defCloud.principal.ville)
            ? defCloud.principal
            : ((defCloud.colonies || []).find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); }) || defCloud.principal);
        resCible = zoneDef.ressources || { nourriture: 0, eau: 0, metaux: 0, metauxRares: 0, carburant: 0 };
        const bMur = (zoneDef.batimentsMilitaires || []).find(function(b) { return b.id === "muraille"; });
        murailleNiv = bMur ? bMur.niveau : 0;

        function getDefRechLvl(id) {
            const r = (defCloud.recherches || []).find(function(x) { return x.id === id; });
            return r ? (r.niveau || 0) : 0;
        }
        const defBonusAtkInf = 1 + getDefRechLvl("rech_tir") * 0.1;
        const defBonusDefInf = 1 + getDefRechLvl("rech_muscu") * 0.1;
        const defBonusVitInf = 1 + getDefRechLvl("rech_athletisme") * 0.2;
        const defBonusAtkVeh = 1 + getDefRechLvl("rech_munitions") * 0.1;
        const defBonusDefVeh = 1 + getDefRechLvl("rech_blindage") * 0.1;
        const defBonusVitVeh = 1 + getDefRechLvl("rech_salle_mun") * 0.2;

        (zoneDef.unitesSol || []).forEach(function(u) {
            if (u.quantite > 0 && u.id !== "espion") {
                const refLocal = (gameState.unitesSol || []).find(function(x) { return x.id === u.id; });
                const baseDef = (u.defence > 0) ? u.defence : ((u.defense > 0) ? u.defense : (refLocal ? refLocal.defence : 10));
                const baseCad = (u.cadence && u.cadence > 1) ? u.cadence : (refLocal ? (refLocal.cadence || 1) : 1);
                defForce.push({ id: u.id, nom: u.nom, type: "inf", qty: u.quantite, qtyInitiale: u.quantite, atk: (u.attaque || 0) * defBonusAtkInf, def: baseDef * defBonusDefInf, vit: (u.vitesse || 0) * defBonusVitInf, cadence: baseCad, refObj: u });
            }
        });
        (zoneDef.vehicules || []).forEach(function(v) {
            if (v.quantite > 0) {
                const refLocal = (gameState.vehicules || []).find(function(x) { return x.id === v.id; });
                const baseDef = (v.defence > 0) ? v.defence : ((v.defense > 0) ? v.defense : (refLocal ? refLocal.defence : 20));
                const baseCad = (v.cadence && v.cadence > 1) ? v.cadence : (refLocal ? (refLocal.cadence || 1) : 1);
                defForce.push({ id: v.id, nom: v.nom, type: "veh", qty: v.quantite, qtyInitiale: v.quantite, atk: (v.attaque || 0) * defBonusAtkVeh, def: baseDef * defBonusDefVeh, vit: (v.vitesse || 0) * defBonusVitVeh, cadence: baseCad, refObj: v });
            }
        });
        const renfortsDef = [].concat(zoneDef.garnisonAlliee || [], zoneDef.accueilAmi ? [zoneDef.accueilAmi] : []);
        renfortsDef.forEach(function(rObj) {
            (rObj.unites || []).forEach(function(u) {
                if ((u.qty || 0) <= 0) return;
                const ref = gameState.unitesSol.find(function(x) { return x.id === u.id; }) || gameState.vehicules.find(function(x) { return x.id === u.id; });
                if (ref) {
                    const isVeh = Boolean(ref.transportCap);
                    defForce.push({ id: ref.id, nom: ref.nom + " (Renfort)", type: isVeh ? "veh" : "inf", qty: u.qty, qtyInitiale: u.qty, atk: ref.attaque * (isVeh ? defBonusAtkVeh : defBonusAtkInf), def: ref.defence * (isVeh ? defBonusDefVeh : defBonusDefInf), vit: ref.vitesse * (isVeh ? defBonusVitVeh : defBonusVitInf), cadence: ref.cadence || 1, renfortUnitRef: u });
                }
            });
        });
        (zoneDef.defenses || []).forEach(function(d) {
            if (d.id === "radar" && d.quantite > 0) { nbRadars += d.quantite; return; }
            if (d.id === "missile") return;
            const refLocal = (gameState.defenses || []).find(function(x) { return x.id === d.id; });
            const baseDef = (d.defence > 0) ? d.defence : ((d.defense > 0) ? d.defense : (refLocal ? refLocal.defence : 20));
            const baseCad = (d.cadence && d.cadence > 1) ? d.cadence : (refLocal ? (refLocal.cadence || 1) : 1);
            const vitReel = vitDefMap[d.id] || d.vitesse || (refLocal ? refLocal.vitesse : 0) || 0;
            if (d.quantite > 0 && d.attaque > 0) defForce.push({ id: d.id, nom: d.nom, type: "def", qty: d.quantite, qtyInitiale: d.quantite, atk: d.attaque, def: baseDef, vit: vitReel, cadence: baseCad, refObj: d });
        });
    }
    const journalCombat = [];
    journalCombat.push("=== RAPPORT DE COMBAT DÉTAILLÉ (MAX 20 TOURS) ===");
    journalCombat.push("Attaquant : " + gameState.joueur.pseudo + " (" + trajet.origine + ")");
    journalCombat.push("Défenseur : " + cible.nom + " (" + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + ")");
    if (nbRadars > 0) {
        const malusRadarPct = Math.min(50, nbRadars * 5);
        const coefRadar = 1 - (malusRadarPct / 100);
        atkForce.forEach(function(u) { u.def *= coefRadar; });
        journalCombat.push("• Brouillage Radar défenseur (" + nbRadars + " Radar(s)) : -" + malusRadarPct + " % de défense pour l'attaquant.");
    }
    if (murailleNiv > 0) {
        defForce.forEach(function(u) { u.def *= (1 + murailleNiv * 0.2); });
        journalCombat.push("• Muraille défenseur Niv. " + murailleNiv + " : +" + (murailleNiv * 20) + " % de défense pour le camp.");
    }
    journalCombat.push("\n--- FORCES EN PRÉSENCE ---");
    journalCombat.push("Attaquant : " + atkForce.map(function(u) { return u.qty + "x " + u.nom; }).join(", "));
    journalCombat.push("Défenseur : " + (defForce.length > 0 ? defForce.map(function(u) { return u.qty + "x " + u.nom; }).join(", ") : "Aucune défense"));
    let tour = 0;
    while (tour < 20 && atkForce.some(function(x) { return x.qty > 0; }) && defForce.some(function(x) { return x.qty > 0; })) {
        tour++;
        journalCombat.push("\n========== TOUR " + tour + " ==========");
        const acteurs = [];
atkForce.forEach(function(u) { if (u.qty > 0) acteurs.push({ camp: "atk", unit: u }); });
defForce.forEach(function(u) { if (u.qty > 0) acteurs.push({ camp: "def", unit: u }); });
acteurs.sort(function(a, b) { return b.unit.vit - a.unit.vit; });
acteurs.forEach(function(act) {
const u = act.unit;
if (u.qty <= 0) return;
const campAdverse = (act.camp === "atk") ? defForce : atkForce;
const coups = Math.max(1, u.cadence || 1);
const tagCamp = (act.camp === "atk") ? "[ATK]" : "[DEF]";
const tagCible = (act.camp === "atk") ? "[DEF]" : "[ATK]";
function getMultiplicateurAvantage(attaquant, ciblePotentielle) {
let m = 1.0;
if (attaquant.id === "soldat" && (ciblePotentielle.id === "fous" || ciblePotentielle.id === "combattant")) m *= 1.1;
if (attaquant.id === "artilleur" && ciblePotentielle.type === "veh") m *= 1.5;
if (attaquant.id === "buggy" && ciblePotentielle.type === "inf") m *= 1.3;
if (attaquant.id === "helicoptere" && ciblePotentielle.type === "inf") m *= 2.0;
if (attaquant.id === "canon_aa" && ciblePotentielle.id === "helicoptere") m *= 1.5;
if (attaquant.id === "mitrailleuse_toit" && ciblePotentielle.type === "inf") m *= 1.1;
if (attaquant.id === "zeppelin" && ciblePotentielle.id !== "canon_aa") m *= 1.35;
if (attaquant.id === "canon_aa" && ciblePotentielle.id === "zeppelin") m *= 1.8;
return m;
}
for (let c = 0; c < coups; c++) {
const ciblesActuelles = campAdverse.filter(function(x) { return x.qty > 0; });
if (ciblesActuelles.length === 0) break;
const ciblesPrioritaires = ciblesActuelles.filter(function(cand) {
return getMultiplicateurAvantage(u, cand) > 1.0;
});
const poolCibles = (ciblesPrioritaires.length > 0 && Math.random() < 0.75) ? ciblesPrioritaires : ciblesActuelles;
const cibleRand = getItem(poolCibles, Math.floor(Math.random() * poolCibles.length));
let mult = getMultiplicateurAvantage(u, cibleRand);
if (cibleRand.id === "artilleur" && u.type === "inf") mult *= 1.1;
if (cibleRand.id === "helicoptere" && u.id === "tank") mult *= 1.5;
if (cibleRand.id === "bunker_sol" && u.type === "inf") mult *= 0.9;
const degatsBrutsSalve = Math.round((u.atk * u.qty * mult) / coups);
cibleRand.poolDegats = (cibleRand.poolDegats || 0) + degatsBrutsSalve;
let pertesMaxTheoriques = Math.floor(cibleRand.poolDegats / Math.max(1, cibleRand.def));
if (cibleRand.type === "inf" && u.type !== "inf") {
const maxMortsParUniteTireuse = (u.id === "buggy" || u.id === "helicoptere" || u.id === "mitrailleuse_toit") ? 4 : 3;
const plafondSalve = Math.max(1, Math.ceil((u.qty * maxMortsParUniteTireuse) / coups));
if (pertesMaxTheoriques > plafondSalve) {
pertesMaxTheoriques = plafondSalve;
cibleRand.poolDegats = pertesMaxTheoriques * cibleRand.def;
}
}
const pertes = Math.min(cibleRand.qty, pertesMaxTheoriques);
if (pertes > 0) {
cibleRand.qty -= pertes;
cibleRand.poolDegats = Math.max(0, cibleRand.poolDegats - pertes * cibleRand.def);
}
journalCombat.push(
tagCamp + " " + u.qty + "x " + u.nom + " tire sur " + tagCible + " " + cibleRand.nom +
" -> " + degatsBrutsSalve + " dégâts" + (mult !== 1.0 ? " (x" + mult.toFixed(1) + ")" : "") +
(pertes > 0 ? (" | -" + pertes + " éliminé(s) (reste " + cibleRand.qty + ")") : " (blindage entamé)")
);
}
});
}
let fretSurvivant = 0;
const survivantsList = [];
atkForce.forEach(function(a) {
if (a.qty > 0) {
fretSurvivant += a.fret * a.qty;
survivantsList.push({ id: a.id, nom: a.nom, categorie: a.categorie, qty: a.qty });
}
});
trajet.unites = survivantsList;
if (survivantsList.length > 0) {
let totalInfSurv = 0;
let vitInfMinSurv = 9999;
let capTransportSurv = 0;
let vitVehMinSurv = 9999;
let nbVehSurv = 0;
survivantsList.forEach(function(s) {
if (s.categorie === "sol") {
const refU = gameState.unitesSol.find(function(x) { return x.id === s.id; });
if (refU) {
totalInfSurv += s.qty;
const vEff = Math.round(refU.vitesse * bonusVitInf);
if (vEff < vitInfMinSurv) vitInfMinSurv = vEff;
}
} else {
const refV = gameState.vehicules.find(function(x) { return x.id === s.id; });
if (refV) {
nbVehSurv += s.qty;
capTransportSurv += (refV.transportCap || 0) * s.qty;
const vEff = Math.round(refV.vitesse * bonusVitVeh);
if (vEff < vitVehMinSurv) vitVehMinSurv = vEff;
}
}
});
let vitesseRetourBase = 0;
if (nbVehSurv === 0) {
vitesseRetourBase = vitInfMinSurv;
} else if (totalInfSurv <= capTransportSurv) {
vitesseRetourBase = vitVehMinSurv;
} else {
vitesseRetourBase = Math.min(vitInfMinSurv, vitVehMinSurv);
}
const speedPctRetour = trajet.speedPct || 100;
const vitRetourEff = Math.max(1, Math.round(vitesseRetourBase * (speedPctRetour / 100)));
const distRetourTemps = getDistanceTrajetUnites(cible);
const tempsRetourSec = Math.max(10, Math.round(distRetourTemps / vitRetourEff));
const momentImpact = trajet.arriveeTimestamp || Date.now();
trajet.retourTimestamp = momentImpact + (tempsRetourSec * 1000);
}
const defRestants = defForce.reduce(function(sum, x) { return sum + x.qty; }, 0);
const atkRestants = atkForce.reduce(function(sum, x) { return sum + x.qty; }, 0);
const pertesUnitesDef = {};
const pertesDefensesDef = {};
if (cible.estBot && botRef) {
defForce.forEach(function(d) {
if (typeof botRef.unites[d.id] !== "undefined") botRef.unites[d.id] = d.qty;
if (typeof botRef.defenses[d.id] !== "undefined") botRef.defenses[d.id] = d.qty;
});
if (defRestants === 0 && !botRef.respawnTimestamp) {
botRef.respawnTimestamp = Date.now() + (48 * 3600 * 1000);
}
if (typeof sauvegarderPillardsCache === "function") sauvegarderPillardsCache();
} else if (joueurCibleState) {
defForce.forEach(function(d) {
const detruits = Math.max(0, (d.qtyInitiale || d.qty) - d.qty);
if (d.type === "def") pertesDefensesDef[d.id] = (pertesDefensesDef[d.id] || 0) + detruits;
else pertesUnitesDef[d.id] = (pertesUnitesDef[d.id] || 0) + detruits;
if (d.refObj) d.refObj.quantite = d.qty;
});
}
let butin = { nourriture: 0, eau: 0, metaux: 0, metauxRares: 0, carburant: 0 };
let resultatFinalTexte = "";
if (atkRestants === 0) {
resultatFinalTexte = "💀 DÉFAITE TOTALE (Tour " + tour + ") : Toutes vos troupes ont été éliminées au combat. Aucun trajet de retour.";
} else if (defRestants === 0 && fretSurvivant > 0 && resCible) {
let pctCachette = 0;
if (!cible.estBot && joueurCibleState) {
const zDefPille = (Number(cible.quartier) === Number(joueurCibleState.principal.quartier) && cible.ville === joueurCibleState.principal.ville)
? joueurCibleState.principal
: ((joueurCibleState.colonies || []).find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); }) || joueurCibleState.principal);
const cNiv = (zDefPille && zDefPille.cachetteNiv) ? zDefPille.cachetteNiv : 0;
pctCachette = cNiv === 0 ? 0 : Math.min(25, 5 + cNiv);
}
const ratioPillage = (cible.estBot ? 1.0 : 0.5) * (1 - pctCachette / 100);
let capReste = fretSurvivant;
butin.nourriture = Math.min(Math.floor(resCible.nourriture * ratioPillage), Math.floor(capReste / 5));
resCible.nourriture -= butin.nourriture; capReste -= butin.nourriture;
butin.eau = Math.min(Math.floor(resCible.eau * ratioPillage), Math.floor(capReste / 4));
resCible.eau -= butin.eau; capReste -= butin.eau;
butin.metaux = Math.min(Math.floor(resCible.metaux * ratioPillage), Math.floor(capReste / 3));
resCible.metaux -= butin.metaux; capReste -= butin.metaux;
butin.metauxRares = Math.min(Math.floor((resCible.metauxRares || 0) * ratioPillage), Math.floor(capReste / 2));
resCible.metauxRares = Math.max(0, (resCible.metauxRares || 0) - butin.metauxRares); capReste -= butin.metauxRares;
butin.carburant = Math.min(Math.floor(resCible.carburant * ratioPillage), capReste);
resCible.carburant -= butin.carburant;
if (cible.estBot && typeof sauvegarderPillardsCache === "function") sauvegarderPillardsCache();
if (joueurCibleState && joueurCibleState.estCampFantomeInactif && joueurCibleState.ghostLootKey) {
try { localStorage.setItem(joueurCibleState.ghostLootKey, String(Date.now())); } catch (e) {}
}
trajet.butin = butin;
resultatFinalTexte = "🏆 VICTOIRE au Tour " + tour + " ! Survivants en route retour : " + atkRestants + "\n" +
"Butin embarqué (déchargé à l'arrivée au camp) :\n" +
"+ " + butin.nourriture + " Nourriture | + " + butin.eau + " Eau | + " + butin.metaux + " Métaux | + " + butin.metauxRares + " Métaux rares | + " + butin.carburant + " Carburant";
} else if (defRestants === 0) {
resultatFinalTexte = "🏆 VICTOIRE au Tour " + tour + " ! Survivants en route retour : " + atkRestants + " (aucun butin disponible).";
} else {
resultatFinalTexte = "🤝 MATCH NUL (Limite des 20 tours atteinte) : Il reste des troupes des deux côtés (Attaquant : " + atkRestants + " | Défenseur : " + defRestants + "). Vos survivants entament le trajet du retour sans butin.";
}
let ptsGagnesAttaquant = 0;
let ptsGagnesDefenseur = 0;
if (!cible.estBot && joueurCibleState) {
defForce.forEach(function(d) {
const detruits = Math.max(0, (d.qtyInitiale || d.qty) - d.qty);
ptsGagnesAttaquant += detruits * getValeurCombatUnite(d.id);
});
atkForce.forEach(function(a) {
const detruits = Math.max(0, (a.qtyInitiale || a.qty) - a.qty);
ptsGagnesDefenseur += detruits * getValeurCombatUnite(a.id);
});
if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
gameState.statsCombat.attaque += ptsGagnesAttaquant;
if (typeof enregistrerDuelPvpWanted === "function" && cible.email) {
enregistrerDuelPvpWanted(cible.email, cible.nom, "attaquant", (defRestants === 0 && atkRestants > 0));
}
journalCombat.push("\n🎖️ POINTS MILITAIRES PVP : Attaquant +" + ptsGagnesAttaquant + " pts Attaque | Défenseur +" + ptsGagnesDefenseur + " pts Défense");
}
journalCombat.push("\n=== RÉSULTAT FINAL ===");
journalCombat.push(resultatFinalTexte);
const texteRapportComplet = journalCombat.join("\n");
ajouterRapportCourrier("Rapport de combat : " + cible.nom, texteRapportComplet);
if (!cible.estBot && joueurCibleState) {
const cibleMail = (cible.email || "").trim().toLowerCase();
const rapportDefObj = {
id: "rep_def_" + Date.now() + "" + Math.floor(Math.random() * 1000),
categorie: "rapport",
sousType: "impact_combat",
expediteur: "Tour de Guet",
sujet: "🚨 Vous avez été attaqué par " + gameState.joueur.pseudo + " !",
contenu: texteRapportComplet,
date: new Date().toLocaleString("fr-FR"),
lu: false,
impactData: {
attaquantEmail: (currentAccountEmail || "").trim().toLowerCase(),
attaquantPseudo: gameState.joueur.pseudo,
attaquantVainqueur: (defRestants === 0 && atkRestants > 0),
pays: cible.pays,
ville: cible.ville,
quartier: cible.quartier,
pertesUnites: pertesUnitesDef,
pertesDefenses: pertesDefensesDef,
butinPille: butin,
ptsDefenceGagnes: ptsGagnesDefenseur
}
};
if (typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(cibleMail, rapportDefObj);
}
if (ptsGagnesDefenseur > 0 && typeof getPublicIdPourEmail === "function" && typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
const pubIdDef = getPublicIdPourEmail(cibleMail);
const cleProfDef = "profil_" + pubIdDef;
fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cleProfDef) + "&select=valeur", {
headers: getCloudHeaders(false)
}).then(function(r) { return r.ok ? r.json() : []; }).then(function(rows) {
const first = rows.at(0);
if (first && first.valeur) {
const profObj = first.valeur;
if (!profObj.statsCombat) profObj.statsCombat = { attaque: 0, defence: 0 };
profObj.statsCombat.defence = (profObj.statsCombat.defence || 0) + ptsGagnesDefenseur;
cloudPushRow(cleProfDef, profObj);
}
}).catch(function() {});
}
if (gameState.bande && joueurCibleState.bande && typeof declencherGuerreAllianceAutomatique === "function") {
declencherGuerreAllianceAutomatique(
gameState.bande.id,
joueurCibleState.bande.id,
"🚨 AGRESSION : " + gameState.joueur.pseudo + " [" + gameState.bande.tag + "] a attaqué " + joueurCibleState.pseudo + " [" + joueurCibleState.bande.tag + "] !"
);
}
}
}
async function resoudreImpactEspionnage(trajet) {
const cible = trajet.cible;
const tourAtk = getBatMilLevel("tour_observation");
let tourDef = 0;
let resCible = { nourriture: 0, eau: 0, metaux: 0, metauxRares: 0, carburant: 0 };
let lignesArmee = [];
let lignesDefenses = [];
let defCloudRef = null;
if (cible.estBot) {
const camps = getPillardsPourVille(cible.pays, cible.ville);
const botRef = camps[cible.quartier] || cible.botData;
resCible = botRef.ressources;
tourDef = 1;
Object.keys(botRef.unites || {}).forEach(function(uId) {
const q = botRef.unites[uId];
if (q > 0) {
const ref = gameState.unitesSol.find(function(x) { return x.id === uId; }) || gameState.vehicules.find(function(x) { return x.id === uId; });
lignesArmee.push("- " + (ref ? ref.nom : uId) + " : " + q);
}
});
Object.keys(botRef.defenses || {}).forEach(function(dId) {
const q = botRef.defenses[dId];
if (q > 0) {
const ref = gameState.defenses.find(function(x) { return x.id === dId; });
lignesDefenses.push("- " + (ref ? ref.nom : dId) + " : " + q);
}
});
} else {
defCloudRef = (typeof chargerDefenseCibleCloud === "function")
? await chargerDefenseCibleCloud(cible.email, cible)
: null;
if (!defCloudRef) {
ajouterRapportCourrier(
"Espionnage annulé : " + cible.nom,
"Votre commando d'Espionnes est arrivé sur " + cible.nom + " (" + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + "), mais les données de ce quartier n'ont pas pu être synchronisées. Vos espionnes rentrent sans perte."
);
return;
}
const zoneDef = (Number(cible.quartier) === Number(defCloudRef.principal.quartier) && cible.ville === defCloudRef.principal.ville)
? defCloudRef.principal
: ((defCloudRef.colonies || []).find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); }) || defCloudRef.principal);
resCible = zoneDef.ressources || resCible;
const bTour = (zoneDef.batimentsMilitaires || []).find(function(b) { return b.id === "tour_observation"; });
tourDef = bTour ? bTour.niveau : 0;
(zoneDef.unitesSol || []).forEach(function(u) {
if (u.quantite > 0) lignesArmee.push("- " + u.nom + " : " + u.quantite);
});
(zoneDef.vehicules || []).forEach(function(v) {
if (v.quantite > 0) lignesArmee.push("- " + v.nom + " : " + v.quantite);
});
(zoneDef.defenses || []).forEach(function(d) {
if (d.quantite > 0) lignesDefenses.push("- " + d.nom + " : " + d.quantite);
});
}
const nbEsp = Math.max(1, trajet.espionsQty || 1);
const chanceBrute = 50 + (nbEsp * 5) + (tourAtk * 10) - (tourDef * 10);
const chance = Math.min(99, Math.max(5, chanceBrute));
const reussi = (Math.random() * 100) <= chance;
if (reussi) {
let multVisible = 1;
if (!cible.estBot && defCloudRef) {
const zEsp = (Number(cible.quartier) === Number(defCloudRef.principal.quartier) && cible.ville === defCloudRef.principal.ville)
? defCloudRef.principal
: ((defCloudRef.colonies || []).find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); }) || defCloudRef.principal);
const cNivEsp = (zEsp && zEsp.cachetteNiv) ? zEsp.cachetteNiv : 0;
const pctCacheEsp = cNivEsp === 0 ? 0 : Math.min(25, 5 + cNivEsp);
multVisible = 1 - pctCacheEsp / 100;
}
const msg = "Infiltration réussie sur " + cible.nom + " (" + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + ") avec " + nbEsp + " Espionne(s) — Chances : " + chance + "% (50% base + " + (nbEsp * 5) + "% commando + " + (tourAtk * 10) + "% Tour - " + (tourDef * 10) + "% résistance ennemie, max 99%).\n\n" +
"📦 RESSOURCES REPÉRÉES :\n" +
"- Nourriture : " + Math.floor((resCible.nourriture || 0) * multVisible) + "\n" +
"- Eau : " + Math.floor((resCible.eau || 0) * multVisible) + "\n" +
"- Métaux : " + Math.floor((resCible.metaux || 0) * multVisible) + "\n" +
"- Métaux rares : " + Math.floor((resCible.metauxRares || 0) * multVisible) + "\n" +
"- Carburant : " + Math.floor((resCible.carburant || 0) * multVisible) + "\n\n" +
"🛡️ DÉFENSES EN PLACE :\n" + (lignesDefenses.length > 0 ? lignesDefenses.join("\n") : "- Aucune défense") + "\n\n" +
"⚔️ ARMÉE STATIONNÉE :\n" + (lignesArmee.length > 0 ? lignesArmee.join("\n") : "- Aucune troupe") + "\n\n" +
"Vos " + nbEsp + " Espionne(s) rentrent au camp.";
ajouterRapportCourrier("Rapport d'espionnage : " + cible.nom, msg);
} else {
const capturee = Math.random() < 0.5;
if (capturee) {
trajet.espionsQty = 0;
const msg = "Échec de l'infiltration sur " + cible.nom + " (" + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + ") avec " + nbEsp + " Espionne(s) — Chances : " + chance + "%.\n" +
"❌ Votre commando de " + nbEsp + " Espionne(s) a été repéré, capturé et définitivement perdu !";
ajouterRapportCourrier("Espionnes capturées : " + cible.nom, msg);
} else {
trajet.espionsQty = nbEsp;
const msg = "Échec de l'infiltration sur " + cible.nom + " (" + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + ") avec " + nbEsp + " Espionne(s) — Chances : " + chance + "%.\n" +
"🏃 Vos " + nbEsp + " Espionne(s) ont été repérées mais ont réussi à s'échapper ! Elles rentrent au camp bredouilles.";
ajouterRapportCourrier("Espionnage raté (Fuite) : " + cible.nom, msg);
}
if (!cible.estBot && cible.email && typeof cloudPosterCourrierDirect === "function") {
const sortEsp = capturee
? "Votre garnison a repéré, capturé et éliminé le commando d'espionnes !"
: "Les espionnes ont été repérées par votre Tour d'observation et ont dû prendre la fuite !";
cloudPosterCourrierDirect(cible.email.trim().toLowerCase(), {
id: "rep_spy_fail_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
categorie: "rapport",
expediteur: "Tour d'observation",
sujet: "🕵️ Tentative d'espionnage déjouée (" + gameState.joueur.pseudo + ") !",
contenu: "Alerte sécurité sur " + (cible.pays || "Europe") + " - " + cible.ville + " #" + cible.quartier + " :\n\n" +
"Une tentative d'espionnage menée par " + gameState.joueur.pseudo + " a heureusement ÉCHOUÉ !\n" + sortEsp,
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
}
}
async function executerTirMissiles() {
if (!currentTarget) return;
if (!verifierEtRompreProtection(currentTarget.nom, currentTarget.estBot)) return;
const ctx = getZoneCombatActive();
const logiMis = recalculerLogistiqueMissile();
const misAtk = (ctx.defenses || []).find(function(d) { return d.id === "missile"; });
const nbTires = logiMis ? logiMis.nbTires : Math.max(1, parseInt(document.getElementById("missile-count-input").value, 10) || 1);
const fuelReq = logiMis ? logiMis.fuelReq : Math.ceil(nbTires * 80 * getFacteurDistance(currentTarget));
if (!misAtk || misAtk.quantite < nbTires) { alert("Pas assez de Missiles en silo sur ce quartier !"); return; }
if ((ctx.ressources.carburant || 0) < fuelReq) {
alert("Pas assez de Carburant pour le lancement balistique (" + fuelReq + " Carburant requis) !");
return;
}
let defCloud = null;
if (!currentTarget.estBot) {
defCloud = (typeof chargerDefenseCibleCloud === "function")
? await chargerDefenseCibleCloud(currentTarget.email, currentTarget)
: null;
if (!defCloud) {
alert("Combat entre joueurs temporairement indisponible : la cible n'a pas encore synchronisé ses défenses.");
return;
}
}
ctx.ressources.carburant -= fuelReq;
misAtk.quantite -= nbTires;
let interceptes = 0;
let touches = 0;
let logDetails = [];
let ptsAttaqueMissiles = 0;
let ptsDefenceMissiles = 0;
const pertesUnitesMissile = {};
const pertesDefensesMissile = {};
if (currentTarget.estBot) {
const camps = getPillardsPourVille(currentTarget.pays, currentTarget.ville);
const botRef = camps[currentTarget.quartier] || currentTarget.botData;
const botDefs = botRef.defenses || {};
const botUnits = botRef.unites || {};
for (let m = 1; m <= nbTires; m++) {
if ((botDefs.missile || 0) > 0) {
botDefs.missile -= 1;
if (Math.random() < 0.5) {
interceptes++;
logDetails.push("Missile #" + m + " : INTERCEPTÉ en plein vol !");
} else {
touches++;
logDetails.push("Missile #" + m + " : L'interception a échoué -> IMPACT (-15 %) !");
}
} else {
touches++;
logDetails.push("Missile #" + m + " : Aucun missile défenseur -> IMPACT (-15 %) !");
}
}
if (touches > 0) {
const coefRestant = Math.pow(0.85, touches);
Object.keys(botUnits).forEach(function(uKey) {
const avant = botUnits[uKey] || 0;
if (avant > 0) {
const apres = Math.floor(avant * coefRestant);
const detruits = avant - apres;
botUnits[uKey] = apres;
if (detruits > 0) logDetails.push("• Pillards (" + uKey + ") : -" + detruits + " (reste " + apres + ")");
}
});
Object.keys(botDefs).forEach(function(dKey) {
if (dKey === "missile") return;
const avant = botDefs[dKey] || 0;
if (avant > 0) {
const apres = (dKey === "radar") ? 0 : Math.floor(avant * coefRestant);
const detruits = avant - apres;
botDefs[dKey] = apres;
if (detruits > 0) logDetails.push("• Défense pillarde (" + dKey + ") : -" + detruits + (dKey === "radar" ? " détruit à 100% par l'impact balistique !" : (" (reste " + apres + ")")));
}
});
const resteTotalBot = Object.keys(botUnits).reduce(function(s, k) { return s + (botUnits[k] || 0); }, 0) +
Object.keys(botDefs).reduce(function(s, k) { return k === "missile" ? s : s + (botDefs[k] || 0); }, 0);
if (resteTotalBot === 0 && !botRef.respawnTimestamp) {
botRef.respawnTimestamp = Date.now() + (48 * 3600 * 1000);
}
}
} else {
const cibleMail = (currentTarget.email || "").trim().toLowerCase();
const zoneDef = (Number(currentTarget.quartier) === Number(defCloud.principal.quartier) && currentTarget.ville === defCloud.principal.ville)
? defCloud.principal
: ((defCloud.colonies || []).find(function(c) {
return c.pays === currentTarget.pays && c.ville === currentTarget.ville && Number(c.quartier) === Number(currentTarget.quartier);
}) || defCloud.principal);
const misDef = (zoneDef.defenses || []).find(function(d) { return d.id === "missile"; });
for (let m = 1; m <= nbTires; m++) {
if (misDef && misDef.quantite > 0) {
misDef.quantite -= 1;
pertesDefensesMissile.missile = (pertesDefensesMissile.missile || 0) + 1;
ptsAttaqueMissiles += getValeurCombatUnite("missile");
if (Math.random() < 0.5) {
interceptes++;
ptsDefenceMissiles += getValeurCombatUnite("missile");
logDetails.push("Missile #" + m + " : INTERCEPTÉ en plein vol !");
} else {
touches++;
logDetails.push("Missile #" + m + " : L'interception a échoué -> IMPACT (-15 %) !");
}
} else {
touches++;
logDetails.push("Missile #" + m + " : Aucun missile défenseur -> IMPACT (-15 %) !");
}
}
if (touches > 0) {
const coefRestant = Math.pow(0.85, touches);
(zoneDef.unitesSol || []).forEach(function(uObj) {
if (uObj.id === "espion" || uObj.quantite <= 0) return;
const avant = uObj.quantite;
const apres = Math.floor(avant * coefRestant);
const detruits = avant - apres;
if (detruits > 0) {
uObj.quantite = apres;
pertesUnitesMissile[uObj.id] = (pertesUnitesMissile[uObj.id] || 0) + detruits;
ptsAttaqueMissiles += detruits * getValeurCombatUnite(uObj.id);
logDetails.push("• " + uObj.nom + " : -" + detruits + " éliminé(s) (reste " + apres + ")");
}
});
(zoneDef.vehicules || []).forEach(function(vObj) {
if (vObj.quantite <= 0) return;
const avant = vObj.quantite;
const apres = Math.floor(avant * coefRestant);
const detruits = avant - apres;
if (detruits > 0) {
vObj.quantite = apres;
pertesUnitesMissile[vObj.id] = (pertesUnitesMissile[vObj.id] || 0) + detruits;
ptsAttaqueMissiles += detruits * getValeurCombatUnite(vObj.id);
logDetails.push("• " + vObj.nom + " : -" + detruits + " détruit(s) (reste " + apres + ")");
}
});
(zoneDef.defenses || []).forEach(function(dObj) {
if (dObj.id === "missile" || dObj.quantite <= 0) return;
const avant = dObj.quantite;
const apres = (dObj.id === "radar") ? 0 : Math.floor(avant * coefRestant);
const detruits = avant - apres;
if (detruits > 0) {
dObj.quantite = apres;
pertesDefensesMissile[dObj.id] = (pertesDefensesMissile[dObj.id] || 0) + detruits;
ptsAttaqueMissiles += detruits * getValeurCombatUnite(dObj.id);
logDetails.push("• " + dObj.nom + " : -" + detruits + (dObj.id === "radar" ? " détruit à 100% par l'impact balistique !" : (" détruit(s) (reste " + apres + ")")));
}
});
}
if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
gameState.statsCombat.attaque += ptsAttaqueMissiles;
const pctRestantTxt = touches > 0 ? (" (Forces restantes : " + Math.round(Math.pow(0.85, touches) * 100) + " %)") : "";
const texteRapportBase = "Frappe de " + nbTires + " missile(s) sur " + currentTarget.nom + " (" + currentTarget.ville + " #" + currentTarget.quartier + ") :\n" +
"Interceptés : " + interceptes + " | Impacts au but : " + touches + pctRestantTxt + "\n" +
"🎖️ Points militaires PvP : Attaquant +" + ptsAttaqueMissiles + " pts Attaque | Défenseur +" + ptsDefenceMissiles + " pts Défense\n\n" +
logDetails.join("\n");
const rapportDefMissile = {
id: "rep_mis_" + Date.now() + "" + Math.floor(Math.random() * 1000),
categorie: "rapport",
sousType: "impact_combat",
expediteur: "Alerte Balistique",
sujet: "🚀 Frappe de missiles subie de " + gameState.joueur.pseudo + " !",
contenu: texteRapportBase,
date: new Date().toLocaleString("fr-FR"),
lu: false,
impactData: {
attaquantEmail: (currentAccountEmail || "").trim().toLowerCase(),
attaquantPseudo: gameState.joueur.pseudo,
attaquantVainqueur: touches > 0,
pays: currentTarget.pays,
ville: currentTarget.ville,
quartier: currentTarget.quartier,
pertesUnites: pertesUnitesMissile,
pertesDefenses: pertesDefensesMissile,
butinPille: null,
ptsDefenceGagnes: ptsDefenceMissiles
}
};
if (typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(cibleMail, rapportDefMissile);
}
if (ptsDefenceMissiles > 0 && typeof getPublicIdPourEmail === "function" && typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
const pubIdDef = getPublicIdPourEmail(cibleMail);
const cleProfDef = "profil_" + pubIdDef;
fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cleProfDef) + "&select=valeur", {
headers: getCloudHeaders(false)
}).then(function(r) { return r.ok ? r.json() : []; }).then(function(rows) {
const first = rows.at(0);
if (first && first.valeur) {
const profObj = first.valeur;
if (!profObj.statsCombat) profObj.statsCombat = { attaque: 0, defence: 0 };
profObj.statsCombat.defence = (profObj.statsCombat.defence || 0) + ptsDefenceMissiles;
cloudPushRow(cleProfDef, profObj);
}
}).catch(function() {});
}
if (gameState.bande && defCloud.bande && typeof declencherGuerreAllianceAutomatique === "function") {
declencherGuerreAllianceAutomatique(
gameState.bande.id,
defCloud.bande.id,
"🚨 FRAPPE DE MISSILES : " + gameState.joueur.pseudo + " [" + gameState.bande.tag + "] a bombardé " + defCloud.pseudo + " [" + defCloud.bande.tag + "] !"
);
}
}
const pctRestantAtk = touches > 0 ? (" (Forces adverses restantes : " + Math.round(Math.pow(0.85, touches) * 100) + " %)") : "";
const texteRapport = "Frappe de " + nbTires + " missile(s) sur " + currentTarget.nom + " (" + currentTarget.ville + " #" + currentTarget.quartier + ") :\n" +
"Carburant consommé : -" + fuelReq + " | Interceptés : " + interceptes + " | Impacts au but : " + touches + pctRestantAtk +
(!currentTarget.estBot ? ("\n🎖️ Points militaires PvP gagnés : +" + ptsAttaqueMissiles + " pts Attaque") : "") +
"\n\n" + logDetails.join("\n");
ajouterRapportCourrier("Frappe de missiles : " + currentTarget.nom, texteRapport);
saveCurrentPlayerState();
renderDefenses();
const report = document.getElementById("combat-report-box");
report.classList.remove("hidden");
report.textContent = texteRapport;
}