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
        if (actuel < r.niv) manquants.push(r.nom + " Niv. " + r.niv);
    });
    return { ok: manquants.length === 0, manquants: manquants };
}

const pillardsParVille = {};
const nomsCampsPillards = ["Planque des Rouillés", "Avant-poste de Bébert la Masse", "Bunker des Pneus Crevés", "Repaire des Ferrailleurs Fous", "Casse des Rats Mutants", "Barrage de la Clé à Molette"];

function hashPillardSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
}

function getPillardsPourVille(pays, ville) {
    const cle = pays + "_" + ville;
    if (!pillardsParVille[cle]) {
        const camps = {};
        for (let q = 1; q <= 20; q++) {
            const rPres = hashPillardSeed(pays + "|" + ville + "|" + q + "|presence");
            if (rPres < 0.15) {
                const rChef = hashPillardSeed(pays + "|" + ville + "|" + q + "|chef");
                const rCamp = hashPillardSeed(pays + "|" + ville + "|" + q + "|camp");
                camps[q] = {
                    chef: "Chef Pillard #" + (Math.floor(rChef * 90) + 10),
                    camp: getItem(nomsCampsPillards, Math.floor(rCamp * nomsCampsPillards.length)),
                    estBot: true,
                    ressources: { nourriture: 800, eau: 800, metaux: 1500, metauxRares: 150, carburant: 300 },
                    unites: { fous: 12, combattant: 5, soldat: 3, artilleur: 2, buggy: 1 },
                    defenses: { tour_garde: 3, bunker_sol: 1, mitrailleuse_toit: 1, missile: 2 }
                };
            }
        }
        pillardsParVille[cle] = camps;
    }
    return pillardsParVille[cle];
}

function getDisponibilitePays(pays) {
    const villes = europeData[pays] || [];
    const totalQuartiers = villes.length * 20;
    let occupes = 0;
    villes.forEach(function(ville) { occupes += Object.keys(getPillardsPourVille(pays, ville)).length; });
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
tbody.innerHTML = "";
listeRessources.forEach(function(res) {
const baseH = ctx.productionBaseHoraire[res.key] || 0;
let batH = 0;
ctx.batimentsCivils.forEach(function(bat) {
if (bat.niveau > 0 && bat.typeEffet === "prod_" + res.key) batH += bat.valeurEffet * bat.niveau;
});
const bonusPct = getBonusRechRessource(res.key);
const totalH = Math.round((baseH + batH) * (1 + bonusPct / 100) * 10) / 10;
const totalJ = Math.round(totalH * 24);
const tr = document.createElement("tr");
const tdNom = document.createElement("td"); tdNom.textContent = res.label;
const tdBase = document.createElement("td"); tdBase.textContent = "+" + baseH + " / h";
const tdBat = document.createElement("td"); tdBat.textContent = "+" + batH + " / h";
const tdRech = document.createElement("td"); tdRech.textContent = "+" + bonusPct + " %";
const tdTotH = document.createElement("td"); tdTotH.className = "yield-total"; tdTotH.textContent = "+" + totalH + " / h";
const tdTotJ = document.createElement("td"); tdTotJ.className = "yield-total"; tdTotJ.textContent = "+" + totalJ + " / jour";
tr.appendChild(tdNom); tr.appendChild(tdBase); tr.appendChild(tdBat); tr.appendChild(tdRech); tr.appendChild(tdTotH); tr.appendChild(tdTotJ);
tbody.appendChild(tr);
});
}
function getMaxFileBatiments() {
return 1 + Math.floor(getRechLevel("rech_planification") / 2);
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
function getDureeBatimentSec(bat, categorie) {
const base = Math.max(5, Math.round((bat.coutMetaux + (bat.coutMetauxRares || 0) * 2) / 12));
const qgLvl = getBatCivilLevel("qg");
const grueLvl = (categorie === "civil") ? getBatCivilLevel("grue") : 0;
const facteur = Math.pow(0.95, qgLvl) * Math.pow(0.75, grueLvl);
return Math.max(3, Math.round(base * facteur));
}
function getDureeRechercheSec(cout) {
const base = Math.max(6, Math.round((cout.metaux + (cout.metauxRares || 0) * 2) / 10));
const biblioLvl = getBatCivilLevel("bibliotheque");
const facteur = Math.pow(0.9, biblioLvl);
return Math.max(3, Math.round(base * facteur));
}
function getDureeUnitaireSec(type, item, cout) {
const base = Math.max(4, Math.round(((cout.nourriture || 0) * 0.5 + (cout.metaux || 0) + (cout.metauxRares || 0) * 2) / 15));
let facteur = 1.0;
if (type === "sol") {
facteur = Math.pow(0.9, getBatMilLevel("centre_entrainement")) * Math.pow(0.8, getRechLevel("rech_engage"));
} else if (type === "vehicule") {
facteur = Math.pow(0.9, getBatMilLevel("hangars")) * Math.pow(0.9, getRechLevel("rech_travail"));
} else if (type === "defense") {
facteur = Math.pow(0.9, getBatMilLevel("bunker"));
}
return Math.max(2, Math.round(base * facteur));
}
function traiterFilesPourZone(zone, now) {
if (!zone.filesProduction) zone.filesProduction = { batiments: [], armee: null, defense: null };
const fp = zone.filesProduction;
let modifie = false;
if (Array.isArray(fp.batiments) && fp.batiments.length > 0) {
const actif = fp.batiments[0];
if (now >= actif.finTimestamp) {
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
fp.batiments[0].debutTimestamp = now;
fp.batiments[0].finTimestamp = now + (fp.batiments[0].dureeSec * 1000);
}
modifie = true;
}
}
if (fp.armee) {
while (fp.armee && now >= fp.armee.finUniteTimestamp) {
const liste = (fp.armee.type === "sol") ? zone.unitesSol : zone.vehicules;
const obj = liste.find(function(x) { return x.id === fp.armee.id; });
if (obj) obj.quantite += 1;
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
rech.coutMetaux = Math.floor(rech.coutMetaux * 1.65);
rech.coutMetauxRares = Math.ceil(rech.coutMetauxRares * 1.55);
}
fp.recherche = null;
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
// VÉRIFICATION SI UN QUARTIER EST ENCORE LIBRE À L'ARRIVÉE DU CONVOI EXCEPTIONNEL
function estQuartierLibrePourColonisation(pays, ville, quartier) {
    const j = gameState.joueur;
    if (j && j.pays === pays && j.ville === ville && j.quartier === quartier) return false;
    if ((gameState.colonies || []).some(function(c) { return c.pays === pays && c.ville === ville && c.quartier === quartier; })) {
        return false;
    }
    const campsPillards = getPillardsPourVille(pays, ville);
    if (campsPillards && campsPillards[quartier]) return false;
    const allAccounts = getAllAccounts();
    const prisParAutre = Object.keys(allAccounts).some(function(email) {
        if (email === currentAccountEmail) return false;
        const acc = allAccounts[email];
        if (!acc || !acc.personnageCree || !acc.gameState) return false;
        const st = acc.gameState;
        if (st.joueur && st.joueur.pays === pays && st.joueur.ville === ville && st.joueur.quartier === quartier) return true;
        return (st.colonies || []).some(function(c) { return c.pays === pays && c.ville === ville && c.quartier === quartier; });
    });
    return !prisParAutre;
}

// PLANIFICATION DES DÉPLACEMENTS CIVILS (RÉCLAMER / DÉMÉNAGER) AVEC JAUGE OGAME
let pendingCivilMove = null;
function ouvrirMoveModal(type, pays, ville, quartier) {
    if (getTempsRestantPenalite10H()) {
        alert("Action impossible pendant la pénalité d'installation de 10 heures !");
        return;
    }
    const ctx = getActiveQuartierContext();
    if (type === "reclamer") {
        const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
        if (!convoi || convoi.quantite <= 0) {
            alert("Vous n'avez aucun Convoi exceptionnel disponible sur ce quartier ! Construisez-en un dans l'onglet Armée.");
            return;
        }
    } else if (type === "demenager") {
        if (!ctx.estPrincipal) {
            alert("Le déménagement principal ne peut être lancé que depuis votre QG Principal.");
            return;
        }
        const limiteMois = getInfosDemenagementMensuel();
        if (!limiteMois.autorise) {
            alert("Limite atteinte : 1 seul déménagement par mois (prochain dans " + limiteMois.joursRestants + " jour(s)).");
            return;
        }
        if (pays !== gameState.joueur.pays && getDisponibilitePays(pays).pourcentageLibre <= 10) {
            alert("Ce pays a moins de 10% de places libres !");
            return;
        }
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
    let vitBase = 35;
    let consoBase = 120;
    if (pendingCivilMove.type === "reclamer") {
        const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
        vitBase = convoi ? convoi.vitesse : 35;
        consoBase = convoi ? convoi.consoCarburant : 120;
    } else {
        vitBase = 40;
        consoBase = getCoutDemenagement(pendingCivilMove.pays, pendingCivilMove.ville);
    }
    const vitEffective = Math.max(1, Math.round(vitBase * bonusVitVeh * (speedPct / 100)));
    const tempsAllerSec = Math.max(12, Math.round((dist * 2200) / vitEffective));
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
    if (ctx.ressources.carburant < logi.fuelReq) {
        alert("Pas assez de Carburant sur ce quartier (" + logi.fuelReq + " requis) !");
        return;
    }
    if (pendingCivilMove.type === "reclamer") {
        const convoi = ctx.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
        if (!convoi || convoi.quantite <= 0) { alert("Aucun Convoi exceptionnel disponible !"); return; }
        convoi.quantite -= 1;
    }
    ctx.ressources.carburant -= logi.fuelReq;
    const now = Date.now();
    const trajet = {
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
    };
    gameState.deplacementsEnCours.push(trajet);
    fermerMoveModal();
    saveCurrentPlayerState();
    renderTout();
    alert("Convoi en route ! Suivez le compte à rebours sur la Vue d'ensemble.");
}

function reclamerQuartier(pays, ville, quartier) {
    ouvrirMoveModal("reclamer", pays, ville, quartier);
}

function demenagerVers(nouveauPays, nouvelleVille, nouveauQuartier) {
    ouvrirMoveModal("demenager", nouveauPays, nouvelleVille, nouveauQuartier);
}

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

function traiterDeplacementsTempsReel() {
    if (!Array.isArray(gameState.deplacementsEnCours)) gameState.deplacementsEnCours = [];
    const now = Date.now();
    let modifie = false;
    const restants = [];
    gameState.deplacementsEnCours.forEach(function(tr) {
        if (!tr.resoluAller && now >= tr.arriveeTimestamp) {
            tr.resoluAller = true;
            modifie = true;
            if (tr.type === "attaque") {
                resoudreImpactRaid(tr);
                if (!tr.unites || tr.unites.length === 0) {
                    return;
                }
                tr.phase = "Retour";
            } else if (tr.type === "espionnage") {
                resoudreImpactEspionnage(tr);
                if ((tr.espionsQty || 0) <= 0) {
                    return;
                }
                tr.phase = "Retour";
            } else if (tr.type === "reclamer") {
                const libre = estQuartierLibrePourColonisation(tr.cible.pays, tr.cible.ville, tr.cible.quartier);
                if (libre) {
                    const numCol = (gameState.colonies || []).length + 1;
                    const nouvelleCol = createDefaultColonyState(
                        tr.cible.pays,
                        tr.cible.ville,
                        tr.cible.quartier,
                        "Colonie #" + numCol + " (" + tr.cible.ville + " #" + tr.cible.quartier + ")"
                    );
                    gameState.colonies.push(nouvelleCol);
                    ajouterRapportCourrier(
                        "🚩 Nouveau quartier fondé !",
                        "Votre Convoi exceptionnel est arrivé à " + tr.cible.pays + " - " + tr.cible.ville + " (Quartier #" + tr.cible.quartier + ").\n" +
                        "Le convoi a été démantelé pour bâtir les infrastructures de départ. Vous pouvez désormais gérer ce nouveau quartier depuis le sélecteur en haut de l'écran !"
);
return;
} else {
tr.phase = "Retour (Zone occupée)";
tr.retourTimestamp = now + (tr.dureeAllerMs || (tr.arriveeTimestamp - tr.debutTimestamp));
ajouterRapportCourrier(
"⚠️ Colonisation annulée — Demi-tour du convoi",
"À son arrivée à " + tr.cible.pays + " - " + tr.cible.ville + " (Quartier #" + tr.cible.quartier + "), un autre survivant avait déjà réclamé la zone !\n" +
"Votre Convoi exceptionnel fait demi-tour et rentre à son quartier d'origine."
);
}
} else if (tr.type === "demenager") {
gameState.joueur.pays = tr.cible.pays;
gameState.joueur.ville = tr.cible.ville;
gameState.joueur.quartier = tr.cible.quartier;
gameState.demenagement.dernierDemenagementTimestamp = now;
gameState.demenagement.finPenaliteTimestamp = now + (10 * 3600 * 1000);
ajouterRapportCourrier("Déménagement terminé", "Votre campement est installé à " + tr.cible.pays + " - " + tr.cible.ville + " (Quartier #" + tr.cible.quartier + "). Pénalité d'installation active pendant 10 heures.");
return;
} else if (tr.type === "transfert_ressources" || tr.type === "stationnement_troupes") {
const destZone = (tr.destZoneId === "main")
? gameState
: ((gameState.colonies || []).find(function(c) { return c.id === tr.destZoneId; }) || null);
if (!destZone) {
tr.phase = "Retour (Quartier introuvable)";
tr.retourTimestamp = now + (tr.dureeAllerMs || (tr.arriveeTimestamp - tr.debutTimestamp));
ajouterRapportCourrier("⚠️ Convoi logistique annulé", "Le quartier de destination n'existe plus. Votre convoi fait demi-tour.");
} else if (tr.type === "transfert_ressources") {
const carg = tr.cargaison || {};
destZone.ressources.nourriture += (carg.nourriture || 0);
destZone.ressources.eau += (carg.eau || 0);
destZone.ressources.metaux += (carg.metaux || 0);
destZone.ressources.metauxRares += (carg.metauxRares || 0);
destZone.ressources.carburant += (carg.carburant || 0);
tr.cargaison = null;
tr.phase = "Retour";
ajouterRapportCourrier(
"📦 Livraison effectuée à " + tr.destination,
"Votre convoi a déchargé le ravitaillement sur " + tr.destination + " :\n" +
"Nourriture : +" + (carg.nourriture || 0) + " | Eau : +" + (carg.eau || 0) + " | Métaux : +" + (carg.metaux || 0) + " | Rares : +" + (carg.metauxRares || 0) + " | Carburant : +" + (carg.carburant || 0) + "\n" +
"L'escorte entame maintenant son trajet retour vers " + tr.origine + "."
);
} else if (tr.type === "stationnement_troupes") {
let capReq = 0;
(tr.unites || []).forEach(function(u) {
const ref = destZone.unitesSol.find(function(x) { return x.id === u.id; }) || destZone.vehicules.find(function(x) { return x.id === u.id; });
capReq += ((ref && ref.capMilitaire) ? ref.capMilitaire : 1) * u.qty;
});
let capMaxDest = destZone.ressources.capMilitaireBase || 30;
(destZone.batimentsMilitaires || []).forEach(function(b) {
if (b.niveau > 0 && b.typeEffet === "capMilitaire") capMaxDest += b.valeurEffet * b.niveau;
});
let capUsedDest = 0;
(destZone.unitesSol || []).forEach(function(u) { capUsedDest += (u.capMilitaire || 1) * (u.quantite || 0); });
(destZone.vehicules || []).forEach(function(v) { capUsedDest += (v.capMilitaire || 2) * (v.quantite || 0); });
(destZone.defenses || []).forEach(function(d) { capUsedDest += (d.capMilitaire || 1) * (d.quantite || 0); });
if (capUsedDest + capReq > capMaxDest) {
tr.phase = "Retour (Caserne pleine)";
tr.retourTimestamp = now + (tr.dureeAllerMs || (tr.arriveeTimestamp - tr.debutTimestamp));
ajouterRapportCourrier(
"⚠️ Stationnement impossible à " + tr.destination,
"La Capacité Militaire de " + tr.destination + " (" + capUsedDest + "/" + capMaxDest + ") est insuffisante pour accueillir ces " + capReq + " places de troupes !\n" +
"Le convoi fait demi-tour avec ses troupes et sa cargaison vers " + tr.origine + "."
);
} else {
(tr.unites || []).forEach(function(u) {
const cibleU = destZone.unitesSol.find(function(x) { return x.id === u.id; }) || destZone.vehicules.find(function(x) { return x.id === u.id; });
if (cibleU) cibleU.quantite += u.qty;
});
const carg = tr.cargaison || {};
destZone.ressources.nourriture += (carg.nourriture || 0);
destZone.ressources.eau += (carg.eau || 0);
destZone.ressources.metaux += (carg.metaux || 0);
destZone.ressources.metauxRares += (carg.metauxRares || 0);
destZone.ressources.carburant += (carg.carburant || 0);
ajouterRapportCourrier(
"🏕️ Troupes stationnées à " + tr.destination,
"Votre détachement est arrivé à " + tr.destination + " et a pris ses quartiers sur place !"
);
return;
}
}
}
}
if (tr.resoluAller && now >= tr.retourTimestamp) {
modifie = true;
const zoneRetour = (tr.origineZoneId && tr.origineZoneId !== "main")
? ((gameState.colonies || []).find(function(c) { return c.id === tr.origineZoneId; }) || gameState)
: gameState;
if (tr.type === "attaque") {
(tr.unites || []).forEach(function(u) {
const orig = zoneRetour.unitesSol.find(function(x) { return x.id === u.id; }) || zoneRetour.vehicules.find(function(x) { return x.id === u.id; });
if (orig) orig.quantite += u.qty;
});
if (tr.butin) {
zoneRetour.ressources.nourriture += (tr.butin.nourriture || 0);
zoneRetour.ressources.eau += (tr.butin.eau || 0);
zoneRetour.ressources.metaux += (tr.butin.metaux || 0);
zoneRetour.ressources.carburant += (tr.butin.carburant || 0);
}
ajouterRapportCourrier("Retour de convoi", "Vos survivants sont rentrés à " + tr.origine + (tr.butin ? " et ont déchargé le butin." : "."));
} else if (tr.type === "espionnage") {
const esp = zoneRetour.unitesSol.find(function(x) { return x.id === "espion"; });
if (esp && tr.espionsQty > 0) {
esp.quantite += tr.espionsQty;
ajouterRapportCourrier("Retour de l'Espionne", "Votre Espionne est rentrée saine et sauve à " + tr.origine + ".");
}
} else if (tr.type === "reclamer") {
const convoi = zoneRetour.vehicules.find(function(v) { return v.id === "convoi_exceptionnel"; });
if (convoi) convoi.quantite += 1;
ajouterRapportCourrier("Retour du Convoi exceptionnel", "Votre Convoi exceptionnel est rentré intact à " + tr.origine + " suite à l'échec de la colonisation.");
} else if (tr.type === "transfert_ressources" || tr.type === "stationnement_troupes") {
(tr.unites || []).forEach(function(u) {
const orig = zoneRetour.unitesSol.find(function(x) { return x.id === u.id; }) || zoneRetour.vehicules.find(function(x) { return x.id === u.id; });
if (orig) orig.quantite += u.qty;
});
if (tr.cargaison) {
zoneRetour.ressources.nourriture += (tr.cargaison.nourriture || 0);
zoneRetour.ressources.eau += (tr.cargaison.eau || 0);
zoneRetour.ressources.metaux += (tr.cargaison.metaux || 0);
zoneRetour.ressources.metauxRares += (tr.cargaison.metauxRares || 0);
zoneRetour.ressources.carburant += (tr.cargaison.carburant || 0);
}
ajouterRapportCourrier("Retour du convoi logistique", "Votre convoi est rentré à " + tr.origine + ".");
}
return;
}
restants.push(tr);
});
gameState.deplacementsEnCours = restants;
if (modifie) {
saveCurrentPlayerState();
renderQuartierSelectorUI();
renderArmee();
renderCourrier();
updateMap();
}
renderDeplacementsTable();
}
function renderDeplacementsTable() {
const tbody = document.getElementById("active-travels-body");
if (!tbody) return;
tbody.innerHTML = "";
const liste = gameState.deplacementsEnCours || [];
if (liste.length === 0) {
const tr = document.createElement("tr");
const td = document.createElement("td");
td.colSpan = 6;
td.style.color = "#a8a29e";
td.textContent = "Aucun déplacement en cours.";
tr.appendChild(td);
tbody.appendChild(tr);
return;
}
const now = Date.now();
liste.forEach(function(tr) {
const cibleTs = tr.resoluAller ? tr.retourTimestamp : tr.arriveeTimestamp;
const resteSec = Math.max(0, Math.ceil((cibleTs - now) / 1000));
const row = document.createElement("tr");
row.style.cursor = "pointer";
row.title = "Cliquez pour voir le détail";
row.onclick = function() { ouvrirDetailDeplacement(tr.id); };
const c1 = document.createElement("td"); c1.style.color = "#fbbf24"; c1.style.fontWeight = "bold"; c1.textContent = tr.labelMission;
const c2 = document.createElement("td"); c2.style.color = tr.resoluAller ? "#4ade80" : "#60a5fa"; c2.textContent = tr.phase;
const c3 = document.createElement("td"); c3.textContent = tr.origine;
const c4 = document.createElement("td"); c4.textContent = tr.destination;
const c5 = document.createElement("td"); c5.textContent = tr.speedPct + " %";
const c6 = document.createElement("td"); c6.style.fontWeight = "bold"; c6.textContent = formatDureeSecondes(resteSec);
row.appendChild(c1); row.appendChild(c2); row.appendChild(c3); row.appendChild(c4); row.appendChild(c5); row.appendChild(c6);
tbody.appendChild(row);
});
}
function ouvrirDetailDeplacement(id) {
const tr = (gameState.deplacementsEnCours || []).find(function(x) { return x.id === id; });
if (!tr) return;
const now = Date.now();
const cibleTs = tr.resoluAller ? tr.retourTimestamp : tr.arriveeTimestamp;
const resteSec = Math.max(0, Math.ceil((cibleTs - now) / 1000));
let lignes = [
"Mission : " + tr.labelMission + " (" + tr.phase + ")",
"Origine : " + tr.origine,
"Destination : " + tr.destination,
"Vitesse sélectionnée : " + tr.speedPct + " %",
"Carburant consommé : " + tr.fuel + " Carburant",
"Temps restant phase actuelle : " + formatDureeSecondes(resteSec)
];
if ((tr.type === "attaque" || tr.type === "transfert_ressources" || tr.type === "stationnement_troupes") && tr.unites) {
lignes.push("\nTroupes / Véhicules dans le convoi :");
tr.unites.forEach(function(u) { lignes.push("- " + u.nom + " : " + u.qty); });
if (tr.butin) {
lignes.push("\nButin transporté :");
lignes.push("Nourriture : " + tr.butin.nourriture + " | Eau : " + tr.butin.eau + " | Métaux : " + tr.butin.metaux + " | Carburant : " + tr.butin.carburant);
}
if (tr.cargaison) {
lignes.push("\nCargaison transportée :");
lignes.push("Nourriture : " + tr.cargaison.nourriture + " | Eau : " + tr.cargaison.eau + " | Métaux : " + tr.cargaison.metaux + " | Rares : " + tr.cargaison.metauxRares + " | Carburant : " + tr.cargaison.carburant);
}
} else if (tr.type === "espionnage") {
lignes.push("\nEspionnes en mission : " + (tr.espionsQty || 0));
}
document.getElementById("tdetail-title").textContent = "Détail : " + tr.labelMission;
document.getElementById("tdetail-body").textContent = lignes.join("\n");
document.getElementById("travel-detail-modal").classList.remove("hidden");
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
if (sectionId === "poste-commandement" && typeof renderPosteCommandement === "function") renderPosteCommandement();
if (sectionId === "marche") recalculerMarche();
if (sectionId === "courrier") {
renderCourrier();
remplirDestinatairesCourrier();
}
if (sectionId === "bande" && typeof renderBandeSection === "function") renderBandeSection();
if (sectionId === "classement" && typeof renderClassementSection === "function") renderClassementSection();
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
const bonusTerrainPct = getRechLevel("rech_baliser") * 10;
const terrainMax = Math.floor((ctx.ressources.terrainBase + (qgLvl * 10)) * (1 + bonusTerrainPct / 100));
let terrainUsed = 0;
const bonusEnergiePct = getRechLevel("rech_courant") * 10;
let energieProdBase = ctx.ressources.energieBase;
let energieUsed = 0;
let civilsMax = ctx.ressources.capCivileBase;
let civilsUsed = 0;
let capMilitaireMax = ctx.ressources.capMilitaireBase || 30;
let capMilitaireUsed = 0;
ctx.batimentsCivils.concat(ctx.batimentsMilitaires).forEach(function(bat) {
if (bat.niveau > 0) {
terrainUsed += (bat.coutTerrain || 0) * bat.niveau;
energieUsed += (bat.coutEnergie || 0) * bat.niveau;
civilsUsed += (bat.coutCivils || 0) * bat.niveau;
if (bat.typeEffet === "capCivile") civilsMax += bat.valeurEffet * bat.niveau;
if (bat.typeEffet === "energieProd") energieProdBase += bat.valeurEffet * bat.niveau;
if (bat.typeEffet === "capMilitaire") capMilitaireMax += bat.valeurEffet * bat.niveau;
}
});
const fp = ctx.filesProduction || { batiments: [], armee: null, defense: null };
(fp.batiments || []).forEach(function(b) {
terrainUsed += (b.coutTerrain || 0);
energieUsed += (b.coutEnergie || 0);
civilsUsed += (b.coutCivils || 0);
});
const energieMax = Math.floor(energieProdBase * (1 + bonusEnergiePct / 100));
ctx.unitesSol.forEach(function(u) {
if (u.quantite > 0) capMilitaireUsed += (u.capMilitaire || 1) * u.quantite;
});
ctx.vehicules.forEach(function(v) {
if (v.quantite > 0) capMilitaireUsed += (v.capMilitaire || 2) * v.quantite;
});
ctx.defenses.forEach(function(d) {
if (d.quantite > 0) capMilitaireUsed += (d.capMilitaire || 1) * d.quantite;
});
if (fp.armee) capMilitaireUsed += (fp.armee.capMilitaire || 1) * fp.armee.restants;
if (fp.defense) capMilitaireUsed += (fp.defense.capMilitaire || 1) * fp.defense.restants;
return { qgLvl: qgLvl, terrainUsed: terrainUsed, terrainMax: terrainMax, energieUsed: energieUsed, energieMax: energieMax, civilsUsed: civilsUsed, civilsMax: civilsMax, capMilitaireUsed: capMilitaireUsed, capMilitaireMax: capMilitaireMax };
}
function produireRessourcesPourZone(zone) {
if (!zone || !zone.productionBaseHoraire || !zone.ressources) return;
Object.keys(zone.productionBaseHoraire).forEach(function(resKey) {
const baseH = zone.productionBaseHoraire[resKey];
let batH = 0;
(zone.batimentsCivils || []).forEach(function(bat) {
if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += bat.valeurEffet * bat.niveau;
});
const bonusPct = getBonusRechRessource(resKey);
const totalH = (baseH + batH) * (1 + bonusPct / 100);
zone.ressources[resKey] += totalH / 3600;
});
}
function rattraperTempsHorsLigne() {
if (!currentAccountEmail || !gameState) return;
const now = Date.now();
const dernierTick = gameState.lastTickTimestamp || now;
const secEcoulees = Math.floor((now - dernierTick) / 1000);
if (secEcoulees > 2) {
function crediterProductionAbsence(zone, secondes) {
if (!zone || !zone.productionBaseHoraire || !zone.ressources) return;
Object.keys(zone.productionBaseHoraire).forEach(function(resKey) {
const baseH = zone.productionBaseHoraire[resKey];
let batH = 0;
(zone.batimentsCivils || []).forEach(function(bat) {
if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += bat.valeurEffet * bat.niveau;
});
const bonusPct = getBonusRechRessource(resKey);
const totalH = (baseH + batH) * (1 + bonusPct / 100);
zone.ressources[resKey] += (totalH / 3600) * secondes;
});
}
crediterProductionAbsence(gameState, secEcoulees);
(gameState.colonies || []).forEach(function(col) {
crediterProductionAbsence(col, secEcoulees);
});
traiterFilesProductionTempsReel();
traiterDeplacementsTempsReel();
}
gameState.lastTickTimestamp = now;
}
setInterval(function() {
if (!currentAccountEmail) return;
gameState.lastTickTimestamp = Date.now();
produireRessourcesPourZone(gameState);
(gameState.colonies || []).forEach(function(col) {
produireRessourcesPourZone(col);
});
traiterFilesProductionTempsReel();
traiterDeplacementsTempsReel();
updateUI();
autoSaveCounter++;
if (autoSaveCounter >= 5) { autoSaveCounter = 0; saveCurrentPlayerState(); }
}, 1000);
function renderCampVisual() {
const ctx = getActiveQuartierContext();
const campBg = document.getElementById("camp-bg");
if (campBg) {
const murailleLvl = getBatMilLevel("muraille");
const cibleBg = murailleLvl > 0 ? "assets/images/camp_base_muraille.png" : "assets/images/camp_base.png";
if (campBg.getAttribute("src") !== cibleBg) {
campBg.onerror = function() {
this.onerror = null;
this.src = "assets/images/camp_base.png";
};
campBg.src = cibleBg;
}
}
const layer = document.getElementById("camp-buildings-layer");
if (!layer || !ctx) return;
layer.innerHTML = "";
const aAfficher = ctx.batimentsCivils.concat(ctx.batimentsMilitaires).filter(function(bat) {
return bat.id !== "muraille" && bat.niveau > 0 && emplacementsCamp[bat.id];
});
aAfficher.sort(function(a, b) {
return emplacementsCamp[a.id].top - emplacementsCamp[b.id].top;
});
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
imgEl.onerror = function() {
this.onerror = null;
this.style.display = "none";
};
layer.appendChild(imgEl);
});
}
function updateUI() {
    if (!document.getElementById("res-nourriture") || !document.getElementById("qg-max-lvl")) return;
    const ctx = getActiveQuartierContext();
    const stats = getStatsGlobales();
    const j = gameState.joueur;

    document.getElementById("res-nourriture").textContent = Math.floor(ctx.ressources.nourriture);
    document.getElementById("res-eau").textContent = Math.floor(ctx.ressources.eau);
    document.getElementById("res-metaux").textContent = Math.floor(ctx.ressources.metaux);
    document.getElementById("res-metaux-rares").textContent = Math.floor(ctx.ressources.metauxRares);
    document.getElementById("res-carburant").textContent = Math.floor(ctx.ressources.carburant);

    const mapRates = {
        nourriture: "rate-nourriture",
        eau: "rate-eau",
        metaux: "rate-metaux",
        metauxRares: "rate-metaux-rares",
        carburant: "rate-carburant"
    };
    Object.keys(mapRates).forEach(function(resKey) {
        const rateEl = document.getElementById(mapRates[resKey]);
        if (!rateEl) return;
        const baseH = ctx.productionBaseHoraire[resKey] || 0;
        let batH = 0;
        ctx.batimentsCivils.forEach(function(bat) {
            if (bat.niveau > 0 && bat.typeEffet === "prod_" + resKey) batH += bat.valeurEffet * bat.niveau;
        });
        const bonusPct = getBonusRechRessource(resKey);
        const totalH = Math.round((baseH + batH) * (1 + bonusPct / 100) * 10) / 10;
        rateEl.textContent = "(+" + totalH + "/h)";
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
    if (bandeEl) {
        bandeEl.textContent = gameState.bande ? (gameState.bande.nom + " [" + gameState.bande.tag + "] (" + gameState.bande.role + ")") : "Aucune bande";
    }

    if (typeof getClassementComplet === "function") {
        const cl = getClassementComplet();
        const moiCl = cl.joueurs.find(function(x) { return x.email === currentAccountEmail; });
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
            locEl.textContent = prefixZone + ctx.pays + " - " + ctx.ville + " - Quartier #" + ctx.quartier + " (" + (1 + (gameState.colonies || []).length) + " quartier(s))";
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
            ? "Bunker Niv. " + bunkerLvl + " actif : défenses débloquées (-" + (bunkerLvl * 10) + "% temps de construction) | Cap. militaire : " + stats.capMilitaireUsed + " / " + stats.capMilitaireMax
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

    const nonLus = (gameState.courrier || []).filter(function(m) { return !m.lu; }).length;
    const navMail = document.getElementById("nav-courrier");
    if (navMail) navMail.textContent = nonLus > 0 ? ("Courrier (" + nonLus + ")") : "Courrier";

    const totalCiv = ctx.batimentsCivils.reduce(function(sum, b) { return sum + b.niveau; }, 0);
    const totalMil = ctx.batimentsMilitaires.reduce(function(sum, b) { return sum + b.niveau; }, 0);
    document.getElementById("camp-level").textContent = totalCiv + totalMil;

    const btnAdminPanel = document.getElementById("btn-admin-panel");
    if (btnAdminPanel) {
        btnAdminPanel.style.display = estCompteAdminPerso() ? "inline-block" : "none";
    }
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
    const taxePrelevee = brut - net;

    box.textContent = "Vous cédez : " + qty + " " + nomsRessourcesMarche[resSell] +
        " -> Gain brut : " + brut + " " + nomsRessourcesMarche[resBuy] +
        " | Taxe (" + taxePct + " %) : -" + taxePrelevee +
        " | Vous recevez au final : " + net + " " + nomsRessourcesMarche[resBuy];

    return { resSell: resSell, resBuy: resBuy, qty: qty, brut: brut, net: net, taxePct: taxePct };
}

function executerEchangeMarche() {
    if (getBatCivilLevel("marche") <= 0) {
        alert("Construisez d'abord Le marché (Bâtiments civils) !");
        return;
    }
    const ctx = getActiveQuartierContext();
    const calc = recalculerMarche();
    if (!calc || calc.qty <= 0) { alert("Entrez une quantité valide et deux ressources différentes !"); return; }
    if (calc.net <= 0) { alert("La quantité cédée est trop faible pour obtenir au moins 1 unité après taxe !"); return; }
    if (ctx.ressources[calc.resSell] < calc.qty) {
        alert("Vous n'avez pas assez de " + nomsRessourcesMarche[calc.resSell] + " sur ce quartier !");
        return;
    }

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
const dureeSec = getDureeBatimentSec(bat, categorie);
let listeCouts = ["Métaux: " + bat.coutMetaux];
if (bat.coutMetauxRares > 0) listeCouts.push("Métaux rares: " + bat.coutMetauxRares);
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
const title = document.createElement("h3"); title.textContent = bat.nom + " (Niv. " + bat.niveau + ")";
const desc = document.createElement("p"); desc.className = "card-desc"; desc.textContent = "« " + bat.blague + " »";
const effect = document.createElement("p"); effect.className = "card-effect"; effect.textContent = bat.effetTexte;
topDiv.appendChild(img); topDiv.appendChild(title); topDiv.appendChild(desc); topDiv.appendChild(effect);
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
const costsDiv = document.createElement("div"); costsDiv.className = "card-costs"; costsDiv.textContent = "Coût prochain niveau : " + listeCouts.join(" | ");
const btn = document.createElement("button");
if (!pre.ok) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert : " + pre.manquants.join(", ");
} else if (bloqueParQG) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert QG Niv. " + (nivPlanifie + 1);
} else if (filePleine) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "File chantier pleine (" + fp.batiments.length + "/" + getMaxFileBatiments() + ")";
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
btnDemolish.style.marginTop = "6px";
btnDemolish.style.background = "#7f1d1d";
btnDemolish.style.color = "#fca5a5";
btnDemolish.style.border = "1px solid #ef4444";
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
if (ctx.ressources.metaux < bat.coutMetaux) { alert("Pas assez de Métaux !"); return; }
if (ctx.ressources.metauxRares < bat.coutMetauxRares) { alert("Pas assez de Métaux rares !"); return; }
if (stats.terrainUsed + bat.coutTerrain > stats.terrainMax) { alert("Plus assez de terrain !"); return; }
if (stats.energieUsed + bat.coutEnergie > stats.energieMax) { alert("Pas assez d'énergie !"); return; }
if (stats.civilsUsed + bat.coutCivils > stats.civilsMax) { alert("Pas assez de réfugiés !"); return; }
ctx.ressources.metaux -= bat.coutMetaux;
ctx.ressources.metauxRares -= bat.coutMetauxRares;
const now = Date.now();
const dureeSec = getDureeBatimentSec(bat, categorie);
const estPremier = fp.batiments.length === 0;
fp.batiments.push({
categorie: categorie,
id: bat.id,
nom: bat.nom,
cibleNiv: nivPlanifie + 1,
coutMetaux: bat.coutMetaux,
coutMetauxRares: bat.coutMetauxRares,
coutTerrain: bat.coutTerrain || 0,
coutEnergie: bat.coutEnergie || 0,
coutCivils: bat.coutCivils || 0,
dureeSec: dureeSec,
debutTimestamp: estPremier ? now : 0,
finTimestamp: estPremier ? (now + dureeSec * 1000) : 0
});
saveCurrentPlayerState();
renderTout();
}
function demolirBatiment(categorie, index) {
const ctx = getActiveQuartierContext();
const liste = (categorie === "civil") ? ctx.batimentsCivils : ctx.batimentsMilitaires;
const bat = liste[index];
if (!bat || bat.niveau <= 0) return;
const ok = confirm(
"⚠️ DÉMOLITION : Voulez-vous démolir 1 niveau de « " + bat.nom + " » (Niv. " + bat.niveau + " -> Niv. " + (bat.niveau - 1) + ") ?\n\n" +
"Aucune ressource ne sera récupérée (Terrain, Énergie et Civils occupés seront libérés)."
);
if (!ok) return;
bat.niveau -= 1;
const mult = bat.multCout || 1.6;
bat.coutMetaux = Math.max(10, Math.ceil(bat.coutMetaux / mult));
if (bat.coutMetauxRares > 0) {
bat.coutMetauxRares = Math.max(1, Math.floor(bat.coutMetauxRares / (mult - 0.1)));
}
saveCurrentPlayerState();
renderTout();
}
function getCoutRecherche(rech) {
const nivImprimerie = getRechLevel("rech_imprimerie");
const facteur = Math.max(0.1, Math.pow(0.9, nivImprimerie));
return {
metaux: Math.max(10, Math.floor(rech.coutMetaux * facteur)),
metauxRares: Math.floor(rech.coutMetauxRares * facteur)
};
}
function renderRecherches() {
const container = document.getElementById("list-recherches");
if (!container) return;
const biblioLvl = getBatCivilLevel("bibliotheque");
const rechEnCours = gameState.filesProduction ? gameState.filesProduction.recherche : null;
container.innerHTML = "";
gameState.recherches.forEach(function(rech, index) {
const cout = getCoutRecherche(rech);
const pre = verifierPrerequis(rech.id);
const bloqueParBiblio = (rech.niveau >= biblioLvl);
const dureeSec = getDureeRechercheSec(cout);
const card = document.createElement("div");
card.className = "card";
const topDiv = document.createElement("div");
const img = document.createElement("img");
img.src = rech.image || ("assets/images/" + rech.id + ".png");
img.alt = rech.nom;
img.className = "card-img";
img.draggable = false;
img.onerror = function() { this.onerror = null; this.style.display = "none"; };
if (biblioLvl <= 0 || !pre.ok || (bloqueParBiblio && rech.niveau === 0)) img.classList.add("img-locked");
const title = document.createElement("h3"); title.textContent = rech.nom + " (Niv. " + rech.niveau + ")";
const effect = document.createElement("p"); effect.className = "card-effect"; effect.textContent = rech.effetTexte;
topDiv.appendChild(img); topDiv.appendChild(title); topDiv.appendChild(effect);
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
if (biblioLvl <= 0) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert Bibliothèque Niv. 1";
} else if (rechEnCours) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Laboratoire occupé";
} else if (!pre.ok) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert : " + pre.manquants.join(", ");
} else if (bloqueParBiblio) {
btn.className = "btn-locked"; btn.disabled = true; btn.textContent = "Requiert Bibliothèque Niv. " + (rech.niveau + 1);
} else {
btn.textContent = "Rechercher (Niv. " + (rech.niveau + 1) + ")";
btn.onclick = function() { lancerRecherche(index); };
}
bottomDiv.appendChild(costsDiv); bottomDiv.appendChild(btn);
card.appendChild(topDiv); card.appendChild(bottomDiv);
container.appendChild(card);
});
}
function lancerRecherche(index) {
const ctx = getActiveQuartierContext();
const biblioLvl = getBatCivilLevel("bibliotheque");
if (biblioLvl <= 0) { alert("Construisez d'abord la Bibliothèque municipale !"); return; }
if (!gameState.filesProduction) gameState.filesProduction = { batiments: new Array(), recherche: null, armee: null, defense: null };
if (gameState.filesProduction.recherche) { alert("Une recherche est déjà en cours !"); return; }
const rech = gameState.recherches[index];
const pre = verifierPrerequis(rech.id);
if (!pre.ok) { alert("Prérequis manquants : " + pre.manquants.join(", ")); return; }
if (rech.niveau >= biblioLvl) {
alert("Améliorez votre Bibliothèque municipale au niveau " + (rech.niveau + 1) + " pour continuer cette recherche !");
return;
}
const cout = getCoutRecherche(rech);
if (ctx.ressources.metaux < cout.metaux) { alert("Pas assez de Métaux sur ce quartier !"); return; }
if (ctx.ressources.metauxRares < cout.metauxRares) { alert("Pas assez de Métaux rares sur ce quartier !"); return; }
ctx.ressources.metaux -= cout.metaux;
ctx.ressources.metauxRares -= cout.metauxRares;
const now = Date.now();
const dureeSec = getDureeRechercheSec(cout);
gameState.filesProduction.recherche = {
id: rech.id,
nom: rech.nom,
cibleNiv: rech.niveau + 1,
coutMetaux: cout.metaux,
coutMetauxRares: cout.metauxRares,
debutTimestamp: now,
finTimestamp: now + (dureeSec * 1000)
};
saveCurrentPlayerState();
renderTout();
}
// SYSTÈME DE COURRIER (RAPPORTS, MESSAGES, AMIS, INVITATION BANDE, ÉCHANGE 5%/10%, PAIX & ALLIANCE)
let destinatairePonctuelCarte = null;

function ajouterRapportCourrier(sujet, contenu) {
    if (!Array.isArray(gameState.courrier)) gameState.courrier = [];
    gameState.courrier.unshift({
        id: "rep_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        categorie: "rapport",
        expediteur: "État-Major & Reconnaissance",
        sujet: sujet,
        contenu: contenu,
        date: new Date().toLocaleString("fr-FR"),
        lu: false
    });
    saveCurrentPlayerState();
    updateUI();
}

function sontDansMemeBande(stateA, stateB) {
    if (!stateA || !stateB || !stateA.bande || !stateB.bande) return false;
    return stateA.bande.id === stateB.bande.id;
}

function onMailTypeChange() {
    const type = document.getElementById("mail-type-select").value;
    document.getElementById("mail-trade-fields").classList.toggle("hidden", type !== "echange");
    document.getElementById("mail-invite-fields").classList.toggle("hidden", type !== "invite_bande");
    if (type === "echange") recalculerApercuTrocJoueur();
    if (type === "invite_bande") {
        const info = document.getElementById("mail-invite-info");
        if (!gameState.bande) {
            info.textContent = "Attention : Vous n'appartenez à aucune Bande pour le moment ! Créez d'abord votre Bande dans l'onglet Ma Bande.";
            info.style.color = "#f87171";
        } else {
            info.textContent = "Invitation officielle pour rejoindre la Bande : " + gameState.bande.nom + " [" + gameState.bande.tag + "].";
            info.style.color = "#86efac";
        }
    }
}

function recalculerApercuTrocJoueur() {
    const preview = document.getElementById("mail-trade-tax-preview");
    const selDest = document.getElementById("mail-to-select");
    if (!preview || !selDest) return null;

    const destEmail = selDest.value;
    const accounts = getAllAccounts();
    const destState = (destEmail && accounts[destEmail]) ? accounts[destEmail].gameState : null;

    const memeBande = sontDansMemeBande(gameState, destState);
    const taxePct = memeBande ? 5 : 10;

    const giveRes = document.getElementById("mail-trade-give-res").value;
    const giveQty = Math.max(1, Math.floor(Number(document.getElementById("mail-trade-give-qty").value) || 0));
    const wantRes = document.getElementById("mail-trade-want-res").value;
    const wantQty = Math.max(1, Math.floor(Number(document.getElementById("mail-trade-want-qty").value) || 0));

    const netPourDest = Math.floor(giveQty * (1 - taxePct / 100));
    const netPourVous = Math.floor(wantQty * (1 - taxePct / 100));

    preview.textContent = "Taxe applicable : " + taxePct + " %" + (memeBande ? " (Tarif Membre de la Bande !)" : " (Hors Bande)") +
        " | Vous donnez " + giveQty + " " + nomsRessourcesMarche[giveRes] + " (il recevra " + netPourDest + ")" +
        " <-> Il donne " + wantQty + " " + nomsRessourcesMarche[wantRes] + " (vous recevrez " + netPourVous + ").";

    return { giveRes: giveRes, giveQty: giveQty, wantRes: wantRes, wantQty: wantQty, taxePct: taxePct, netPourDest: netPourDest, netPourVous: netPourVous };
}

function switchMailTab(tab) {
    if (tab !== "ecrire") destinatairePonctuelCarte = null;
    document.getElementById("mtab-rapports").classList.toggle("active", tab === "rapports");
    document.getElementById("mtab-joueurs").classList.toggle("active", tab === "joueurs");
    document.getElementById("mtab-ecrire").classList.toggle("active", tab === "ecrire");
    document.getElementById("mpanel-rapports").classList.toggle("hidden", tab !== "rapports");
    document.getElementById("mpanel-joueurs").classList.toggle("hidden", tab !== "joueurs");
    document.getElementById("mpanel-ecrire").classList.toggle("hidden", tab !== "ecrire");
    if (tab === "ecrire") {
        remplirDestinatairesCourrier();
        onMailTypeChange();
    }
}

function ouvrirMessageDirectJoueur(email, pseudo) {
    if (!email || email === currentAccountEmail) return;
    destinatairePonctuelCarte = { email: email, pseudo: pseudo };
    const navMail = document.getElementById("nav-courrier");
    showSection("courrier", navMail);
    switchMailTab("ecrire");
    const sel = document.getElementById("mail-to-select");
    if (sel) sel.value = email;
    document.getElementById("mail-type-select").value = "message";
    onMailTypeChange();
    const inpSub = document.getElementById("mail-subject-input");
    if (inpSub) inpSub.focus();
}

function remplirDestinatairesCourrier() {
    const sel = document.getElementById("mail-to-select");
    if (!sel) return;
    const ancienVal = destinatairePonctuelCarte ? destinatairePonctuelCarte.email : sel.value;
    sel.innerHTML = "";
    const accounts = getAllAccounts();
    const mesAmis = Array.isArray(gameState.amis) ? gameState.amis : [];
    const maBandeId = (gameState.bande && gameState.bande.id) ? gameState.bande.id : null;
    let count = 0;

    Object.keys(accounts).forEach(function(email) {
        if (email === currentAccountEmail || !accounts[email].personnageCree || !accounts[email].gameState) return;
        const st = accounts[email].gameState;
        const memeBande = (maBandeId && st.bande && st.bande.id === maBandeId);
        const estAmi = (mesAmis.indexOf(email) !== -1);
        const estPonctuel = (destinatairePonctuelCarte && destinatairePonctuelCarte.email === email);

        if (!memeBande && !estAmi && !estPonctuel) return;

        const j = st.joueur;
        let badgeRel = " [Contact Carte]";
        if (memeBande && estAmi) badgeRel = " [Bande & Ami]";
        else if (memeBande) badgeRel = " [Ma Bande]";
        else if (estAmi) badgeRel = " [Ami]";

        const opt = document.createElement("option");
        opt.value = email;
        opt.textContent = j.pseudo + badgeRel + " (" + j.pays + " - " + j.ville + " #" + j.quartier + ")";
        if (email === ancienVal) opt.selected = true;
        sel.appendChild(opt);
        count++;
    });

    if (count === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Aucun membre de Bande ni Ami disponible (utilisez ✉️ Message ou 🤝 Ami sur la Carte)";
        sel.appendChild(opt);
    }
}

function envoyerMessageJoueur() {
    const sel = document.getElementById("mail-to-select");
    const destEmail = sel ? sel.value : "";
    const typeEnvoi = document.getElementById("mail-type-select").value;
    const sujet = (document.getElementById("mail-subject-input").value || "").trim() || (typeEnvoi === "echange" ? "Proposition d'échange" : (typeEnvoi === "invite_bande" ? "Invitation dans la Bande" : "Message radio"));
    const texte = (document.getElementById("mail-body-input").value || "").trim();

    if (!destEmail) { alert("Aucun destinataire sélectionné !"); return; }

    const accounts = getAllAccounts();
    if (!accounts[destEmail] || !accounts[destEmail].gameState) {
        alert("Joueur introuvable !");
        return;
    }
    const destState = accounts[destEmail].gameState;
    if (!Array.isArray(destState.courrier)) destState.courrier = [];

    if (typeEnvoi === "invite_bande") {
        if (!gameState.bande) {
            alert("Vous devez d'abord créer ou rejoindre une Bande avant d'envoyer une invitation !");
            return;
        }
        const perms = (typeof getMesPermissionsBande === "function") ? getMesPermissionsBande() : null;
        if (!perms || !perms.inviter) {
            alert("Votre rang ne vous autorise pas à inviter un joueur dans la Bande !");
            return;
        }
        if (destState.bande && destState.bande.id === gameState.bande.id) {
            alert("Ce joueur fait déjà partie de votre Bande !");
            return;
        }

        destState.courrier.unshift({
            id: "inv_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
            categorie: "joueur",
            sousType: "invite_bande",
            statutAction: "en_attente",
            bandeData: { id: gameState.bande.id, nom: gameState.bande.nom, tag: gameState.bande.tag },
            expediteur: gameState.joueur.pseudo,
            expediteurEmail: currentAccountEmail,
            sujet: sujet,
            contenu: (texte ? texte + "\n\n" : "") + "Vous êtes invité à rejoindre la Bande : " + gameState.bande.nom + " [" + gameState.bande.tag + "].",
            date: new Date().toLocaleString("fr-FR"),
            lu: false
        });
    } else if (typeEnvoi === "echange") {
        const ctx = getActiveQuartierContext();
        const calc = recalculerApercuTrocJoueur();
        if (!calc || calc.giveQty <= 0 || calc.wantQty <= 0) { alert("Quantités invalides !"); return; }
        if (calc.giveRes === calc.wantRes) { alert("Choisissez deux ressources différentes !"); return; }
        if (ctx.ressources[calc.giveRes] < calc.qty) {
            alert("Vous n'avez pas assez de " + nomsRessourcesMarche[calc.giveRes] + " sur ce quartier !");
            return;
        }

        ctx.ressources[calc.giveRes] -= calc.giveQty;

        destState.courrier.unshift({
            id: "trd_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
            categorie: "joueur",
            sousType: "echange",
            statutAction: "en_attente",
            tradeData: {
                giveRes: calc.giveRes,
                giveQty: calc.giveQty,
                wantRes: calc.wantRes,
                wantQty: calc.wantQty,
                taxePct: calc.taxePct
            },
            expediteur: gameState.joueur.pseudo,
            expediteurEmail: currentAccountEmail,
            sujet: sujet,
            contenu: (texte ? texte + "\n\n" : "") +
                "PROPOSITION D'ÉCHANGE (Taxe " + calc.taxePct + " %) :\n" +
                "• Vous donnez : " + calc.giveQty + " " + nomsRessourcesMarche[calc.giveRes] + " (il recevra " + calc.netPourDest + ")\n" +
                "• Vous demandez : " + calc.wantQty + " " + nomsRessourcesMarche[calc.wantRes] + " (vous recevrez " + calc.netPourVous + ")",
            date: new Date().toLocaleString("fr-FR"),
            lu: false
        });
    } else {
        destState.courrier.unshift({
            id: "msg_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
            categorie: "joueur",
            sousType: "message",
            expediteur: gameState.joueur.pseudo,
            expediteurEmail: currentAccountEmail,
            sujet: sujet,
            contenu: texte || "(Message vide)",
            date: new Date().toLocaleString("fr-FR"),
            lu: false
        });
    }

    saveAllAccounts(accounts);
    saveCurrentPlayerState();
    updateUI();
    document.getElementById("mail-subject-input").value = "";
    document.getElementById("mail-body-input").value = "";
    destinatairePonctuelCarte = null;
    alert("Transmission envoyée à " + destState.joueur.pseudo + " !");
    switchMailTab("joueurs");
    renderCourrier();
}

function renderCourrier() {
    const repContainer = document.getElementById("mail-list-rapports");
    const msgContainer = document.getElementById("mail-list-joueurs");
    if (!repContainer || !msgContainer) return;

    const liste = gameState.courrier || [];
    const rapports = liste.filter(function(m) { return m.categorie === "rapport"; });
    const messages = liste.filter(function(m) { return m.categorie !== "rapport"; });

    repContainer.innerHTML = rapports.length === 0 ? "<p style='color:#a8a29e;'>Aucun rapport d'opération pour le moment.</p>" : "";
    rapports.forEach(function(m) { repContainer.appendChild(creerCarteCourrier(m)); });

    msgContainer.innerHTML = messages.length === 0 ? "<p style='color:#a8a29e;'>Aucun message joueur reçu.</p>" : "";
    messages.forEach(function(m) { msgContainer.appendChild(creerCarteCourrier(m)); });
}

function creerCarteCourrier(m) {
    const card = document.createElement("div");
    card.className = "mail-card" + (m.lu ? "" : " unread");

    const header = document.createElement("div");
    header.className = "mail-card-header";
    const titre = document.createElement("strong");
    titre.style.color = "#fbbf24";
    titre.textContent = (m.lu ? "" : "[NOUVEAU] ") + m.sujet;
    const meta = document.createElement("span");
    meta.style.cssText = "font-size:0.82rem;color:#a8a29e;";
    meta.textContent = "De : " + m.expediteur + " | " + m.date;
    header.appendChild(titre);
    header.appendChild(meta);

    const body = document.createElement("pre");
    body.style.cssText = "white-space:pre-wrap;font-family:inherit;margin:8px 0;color:#e7e5e4;font-size:0.92rem;";
    body.textContent = m.contenu;

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;";

    if (!m.lu) {
        const btnLu = document.createElement("button");
        btnLu.type = "button";
        btnLu.textContent = "Marquer comme lu";
        btnLu.onclick = function() {
            m.lu = true;
            saveCurrentPlayerState();
            updateUI();
            renderCourrier();
        };
        actions.appendChild(btnLu);
    }

    if (m.categorie === "joueur" && m.expediteurEmail && m.statutAction !== "en_attente") {
        const btnRep = document.createElement("button");
        btnRep.type = "button";
        btnRep.textContent = "Répondre";
        btnRep.onclick = function() {
            ouvrirMessageDirectJoueur(m.expediteurEmail, m.expediteur);
        };
        actions.appendChild(btnRep);
    }

    if (m.statutAction === "en_attente") {
        const btnAcc = document.createElement("button");
        btnAcc.type = "button";
        btnAcc.style.background = "#166534";
        btnAcc.textContent = "Accepter";
        btnAcc.onclick = function() { traiterActionCourrier(m.id, true); };

        const btnRef = document.createElement("button");
        btnRef.type = "button";
        btnRef.style.background = "#7f1d1d";
        btnRef.textContent = "Refuser";
        btnRef.onclick = function() { traiterActionCourrier(m.id, false); };

        actions.appendChild(btnAcc);
        actions.appendChild(btnRef);
    }

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.style.background = "#44403c";
    btnDel.textContent = "Supprimer";
    btnDel.onclick = function() {
        gameState.courrier = (gameState.courrier || []).filter(function(x) { return x.id !== m.id; });
        saveCurrentPlayerState();
        updateUI();
        renderCourrier();
    };
    actions.appendChild(btnDel);

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(actions);
    return card;
}

function traiterActionCourrier(mailId, accepter) {
    const m = (gameState.courrier || []).find(function(x) { return x.id === mailId; });
    if (!m || m.statutAction !== "en_attente") return;
    const accounts = getAllAccounts();
    const expAcc = accounts[m.expediteurEmail];

    if (m.sousType === "echange" && m.tradeData) {
        const td = m.tradeData;
        const ctx = getActiveQuartierContext();
        if (!accepter) {
            if (expAcc && expAcc.gameState) {
                expAcc.gameState.ressources[td.giveRes] += td.giveQty;
                if (!Array.isArray(expAcc.gameState.courrier)) expAcc.gameState.courrier = [];
                expAcc.gameState.courrier.unshift({
                    id: "rep_" + Date.now(),
                    categorie: "rapport",
                    expediteur: "Marchands",
                    sujet: "Échange refusé par " + gameState.joueur.pseudo,
                    contenu: "Vos " + td.giveQty + " " + nomsRessourcesMarche[td.giveRes] + " ont été restitués sur votre QG.",
                    date: new Date().toLocaleString("fr-FR"),
                    lu: false
                });
            }
            m.statutAction = "refuse";
            m.lu = true;
            saveAllAccounts(accounts);
            saveCurrentPlayerState();
            renderCourrier();
            return;
        }
        if (ctx.ressources[td.wantRes] < td.wantQty) {
            alert("Vous n'avez pas assez de " + nomsRessourcesMarche[td.wantRes] + " sur ce quartier !");
            return;
        }
        const netPourVous = Math.floor(td.giveQty * (1 - td.taxePct / 100));
        const netPourLui = Math.floor(td.wantQty * (1 - td.taxePct / 100));
        ctx.ressources[td.wantRes] -= td.wantQty;
        ctx.ressources[td.giveRes] += netPourVous;
        if (expAcc && expAcc.gameState) {
            expAcc.gameState.ressources[td.wantRes] += netPourLui;
            if (!Array.isArray(expAcc.gameState.courrier)) expAcc.gameState.courrier = [];
            expAcc.gameState.courrier.unshift({
                id: "rep_" + Date.now(),
                categorie: "rapport",
                expediteur: "Marchands",
                sujet: "Échange accepté par " + gameState.joueur.pseudo,
                contenu: "Vous avez reçu +" + netPourLui + " " + nomsRessourcesMarche[td.wantRes] + " sur votre QG.",
                date: new Date().toLocaleString("fr-FR"),
                lu: false
            });
        }
        m.statutAction = "accepte";
        m.lu = true;
        saveAllAccounts(accounts);
        saveCurrentPlayerState();
        updateUI();
        renderCourrier();
        alert("Échange conclu !");
    } else if (m.sousType === "invite_bande" && m.bandeData) {
        if (!accepter) {
            m.statutAction = "refuse";
            m.lu = true;
            saveCurrentPlayerState();
            renderCourrier();
            return;
        }
        if (gameState.bande) {
            alert("Quittez d'abord votre Bande actuelle avant d'en rejoindre une autre !");
            return;
        }
        gameState.bande = {
            id: m.bandeData.id,
            nom: m.bandeData.nom,
            tag: m.bandeData.tag,
            role: "Recrue"
        };
        m.statutAction = "accepte";
        m.lu = true;
        saveCurrentPlayerState();
        updateUI();
        renderCourrier();
        alert("Bienvenue dans la Bande " + m.bandeData.nom + " [" + m.bandeData.tag + "] !");
    } else if (m.sousType === "demande_ami") {
        if (accepter) {
            if (!Array.isArray(gameState.amis)) gameState.amis = [];
            if (gameState.amis.indexOf(m.expediteurEmail) === -1) gameState.amis.push(m.expediteurEmail);
            if (expAcc && expAcc.gameState) {
                if (!Array.isArray(expAcc.gameState.amis)) expAcc.gameState.amis = [];
                if (expAcc.gameState.amis.indexOf(currentAccountEmail) === -1) expAcc.gameState.amis.push(currentAccountEmail);
            }
            m.statutAction = "accepte";
            alert("Vous êtes désormais ami avec " + m.expediteur + " !");
        } else {
            m.statutAction = "refuse";
        }
        m.lu = true;
        saveAllAccounts(accounts);
        saveCurrentPlayerState();
        renderCourrier();
    }
}

        // RENDU ET RECRUTEMENT ARMÉE (UNITÉS AU SOL & VÉHICULES)
function renderArmee() {
    const ctx = getActiveQuartierContext();
    const armeeEnCours = ctx.filesProduction ? ctx.filesProduction.armee : null;

    function remplirListeUnites(liste, type, containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = "";
        liste.forEach(function(item, index) {
            const pre = verifierPrerequis(item.id);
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
            if (!pre.ok && item.quantite === 0) img.classList.add("img-locked");

            const title = document.createElement("h3");
            title.textContent = item.nom + " (En stock : " + item.quantite + ")";
            const statsP = document.createElement("p");
            statsP.className = "card-effect";
            statsP.textContent = "ATQ: " + item.attaque + " | DEF: " + item.defense + " | Butin: " + (item.butin || 0) + " | Vit: " + (item.vitesse || 10) + " | Pop: " + (item.capMilitaire || 1);

            const coutParts = [];
            if (item.nourriture > 0) coutParts.push("Nourr.: " + item.nourriture);
            if (item.eau > 0) coutParts.push("Eau: " + item.eau);
            if (item.metaux > 0) coutParts.push("Métaux: " + item.metaux);
            if (item.metauxRares > 0) coutParts.push("Rares: " + item.metauxRares);
            if (item.carburant > 0) coutParts.push("Carb.: " + item.carburant);
            coutParts.push("Durée/u: " + formatDureeSecondes(dureeSec));

            const costP = document.createElement("p");
            costP.className = "card-costs";
            costP.textContent = "Coût unitaire : " + coutParts.join(" | ");

            topDiv.appendChild(img);
            topDiv.appendChild(title);
            topDiv.appendChild(statsP);
            topDiv.appendChild(costP);

            const bottomDiv = document.createElement("div");
            if (!pre.ok) {
                const btnLock = document.createElement("button");
                btnLock.className = "btn-locked";
                btnLock.disabled = true;
                btnLock.textContent = "Requiert : " + pre.manquants.join(", ");
                bottomDiv.appendChild(btnLock);
            } else if (armeeEnCours) {
                const btnBusy = document.createElement("button");
                btnBusy.className = "btn-locked";
                btnBusy.disabled = true;
                btnBusy.textContent = "Caserne / Atelier occupé";
                bottomDiv.appendChild(btnBusy);
            } else {
                const row = document.createElement("div");
                row.style.cssText = "display:flex;gap:6px;align-items:center;";
                const inp = document.createElement("input");
                inp.type = "number";
                inp.min = "1";
                inp.value = "1";
                inp.style.width = "70px";
                const btn = document.createElement("button");
                btn.textContent = type === "sol" ? "Recruter" : "Assembler";
                btn.onclick = function() {
                    const qte = Math.max(1, Math.floor(Number(inp.value) || 1));
                    lancerProductionArmee(type, index, qte);
                };
                row.appendChild(inp);
                row.appendChild(btn);
                bottomDiv.appendChild(row);
            }
            card.appendChild(topDiv);
            card.appendChild(bottomDiv);
            container.appendChild(card);
        });
    }

    remplirListeUnites(ctx.unitesSol || [], "sol", "list-unites-sol");
    remplirListeUnites(ctx.vehicules || [], "vehicule", "list-vehicules");
}

function lancerProductionArmee(type, index, qte) {
    const ctx = getActiveQuartierContext();
    const liste = (type === "sol") ? ctx.unitesSol : ctx.vehicules;
    const item = liste[index];
    if (!item) return;

    const pre = verifierPrerequis(item.id);
    if (!pre.ok) { alert("Prérequis manquants : " + pre.manquants.join(", ")); return; }
    if (!ctx.filesProduction) ctx.filesProduction = { batiments: [], armee: null, defense: null };
    if (ctx.filesProduction.armee) { alert("Une production militaire est déjà en cours !"); return; }

    const stats = getStatsGlobales();
    const capUnitaire = item.capMilitaire || (type === "sol" ? 1 : 2);
    if (stats.capMilitaireUsed + (capUnitaire * qte) > stats.capMilitaireMax) {
        alert("Capacité militaire insuffisante ! Améliorez votre Caserne / Baraquements.");
        return;
    }

    const totNourr = (item.nourriture || 0) * qte;
    const totEau = (item.eau || 0) * qte;
    const totMet = (item.metaux || 0) * qte;
    const totRares = (item.metauxRares || 0) * qte;
    const totCarb = (item.carburant || 0) * qte;

    if (ctx.ressources.nourriture < totNourr) { alert("Pas assez de Nourriture !"); return; }
    if (ctx.ressources.eau < totEau) { alert("Pas assez d'Eau !"); return; }
    if (ctx.ressources.metaux < totMet) { alert("Pas assez de Métaux !"); return; }
    if (ctx.ressources.metauxRares < totRares) { alert("Pas assez de Métaux rares !"); return; }
    if (ctx.ressources.carburant < totCarb) { alert("Pas assez de Carburant !"); return; }

    ctx.ressources.nourriture -= totNourr;
    ctx.ressources.eau -= totEau;
    ctx.ressources.metaux -= totMet;
    ctx.ressources.metauxRares -= totRares;
    ctx.ressources.carburant -= totCarb;

    const now = Date.now();
    const dureeUniteSec = getDureeUnitaireSec(type, item, item);
    ctx.filesProduction.armee = {
        type: type,
        id: item.id,
        nom: item.nom,
        capMilitaire: capUnitaire,
        restants: qte,
        dureeUniteSec: dureeUniteSec,
        finUniteTimestamp: now + (dureeUniteSec * 1000)
    };
    saveCurrentPlayerState();
    renderTout();
}

// RENDU ET CONSTRUCTION DES DÉFENSES
function renderDefenses() {
    const container = document.getElementById("list-bat-defenses") || document.getElementById("list-defenses");
    if (!container) return;
    const ctx = getActiveQuartierContext();
    const bunkerLvl = getBatMilLevel("bunker");
    const defEnCours = ctx.filesProduction ? ctx.filesProduction.defense : null;
    container.innerHTML = "";

    (ctx.defenses || []).forEach(function(def, index) {
        const pre = verifierPrerequis(def.id);
        const dureeSec = getDureeUnitaireSec("defense", def, def);
        const card = document.createElement("div");
        card.className = "card";

        const topDiv = document.createElement("div");
        const img = document.createElement("img");
        img.src = def.image || ("assets/images/" + def.id + ".png");
        img.alt = def.nom;
        img.className = "card-img";
        img.draggable = false;
        img.onerror = function() { this.onerror = null; this.style.display = "none"; };
        if ((bunkerLvl <= 0 || !pre.ok) && def.quantite === 0) img.classList.add("img-locked");

        const title = document.createElement("h3");
        title.textContent = def.nom + " (Installées : " + def.quantite + ")";
        const statsP = document.createElement("p");
        statsP.className = "card-effect";
        statsP.textContent = "ATQ: " + def.attaque + " | DEF: " + def.defense + " | Pop: " + (def.capMilitaire || 1);

        const coutParts = ["Métaux: " + (def.metaux || 0)];
        if (def.metauxRares > 0) coutParts.push("Rares: " + def.metauxRares);
        if (def.carburant > 0) coutParts.push("Carb.: " + def.carburant);
        coutParts.push("Durée/u: " + formatDureeSecondes(dureeSec));

        const costP = document.createElement("p");
        costP.className = "card-costs";
        costP.textContent = "Coût unitaire : " + coutParts.join(" | ");

        topDiv.appendChild(img);
        topDiv.appendChild(title);
        topDiv.appendChild(statsP);
        topDiv.appendChild(costP);

        const bottomDiv = document.createElement("div");
        if (bunkerLvl <= 0) {
            const btnLock = document.createElement("button");
            btnLock.className = "btn-locked";
            btnLock.disabled = true;
            btnLock.textContent = "Requiert Bunker Niv. 1";
            bottomDiv.appendChild(btnLock);
        } else if (!pre.ok) {
            const btnLock = document.createElement("button");
            btnLock.className = "btn-locked";
            btnLock.disabled = true;
            btnLock.textContent = "Requiert : " + pre.manquants.join(", ");
            bottomDiv.appendChild(btnLock);
        } else if (defEnCours) {
            const btnBusy = document.createElement("button");
            btnBusy.className = "btn-locked";
            btnBusy.disabled = true;
            btnBusy.textContent = "Chantier défensif occupé";
            bottomDiv.appendChild(btnBusy);
        } else {
            const row = document.createElement("div");
            row.style.cssText = "display:flex;gap:6px;align-items:center;";
            const inp = document.createElement("input");
            inp.type = "number";
            inp.min = "1";
            inp.value = "1";
            inp.style.width = "70px";
            const btn = document.createElement("button");
            btn.textContent = "Construire";
            btn.onclick = function() {
                const qte = Math.max(1, Math.floor(Number(inp.value) || 1));
                construireDefense(index, qte);
            };
            row.appendChild(inp);
            row.appendChild(btn);
            bottomDiv.appendChild(row);
}
card.appendChild(topDiv);
card.appendChild(bottomDiv);
container.appendChild(card);
});
}
function construireDefense(index, qte) {
const ctx = getActiveQuartierContext();
const bunkerLvl = getBatMilLevel("bunker");
if (bunkerLvl <= 0) { alert("Construisez d'abord le Bunker !"); return; }
const def = ctx.defenses[index];
if (!def) return;
const pre = verifierPrerequis(def.id);
if (!pre.ok) { alert("Prérequis manquants : " + pre.manquants.join(", ")); return; }
if (!ctx.filesProduction) ctx.filesProduction = { batiments: [], armee: null, defense: null };
if (ctx.filesProduction.defense) { alert("Une construction défensive est déjà en cours !"); return; }
const stats = getStatsGlobales();
const capUnitaire = def.capMilitaire || 1;
if (stats.capMilitaireUsed + (capUnitaire * qte) > stats.capMilitaireMax) {
alert("Capacité militaire insuffisante !");
return;
}
const totMet = (def.metaux || 0) * qte;
const totRares = (def.metauxRares || 0) * qte;
const totCarb = (def.carburant || 0) * qte;
if (ctx.ressources.metaux < totMet) { alert("Pas assez de Métaux !"); return; }
if (ctx.ressources.metauxRares < totRares) { alert("Pas assez de Métaux rares !"); return; }
if (ctx.ressources.carburant < totCarb) { alert("Pas assez de Carburant !"); return; }
ctx.ressources.metaux -= totMet;
ctx.ressources.metauxRares -= totRares;
ctx.ressources.carburant -= totCarb;
const now = Date.now();
const dureeUniteSec = getDureeUnitaireSec("defense", def, def);
ctx.filesProduction.defense = {
id: def.id,
nom: def.nom,
capMilitaire: capUnitaire,
restants: qte,
dureeUniteSec: dureeUniteSec,
finUniteTimestamp: now + (dureeUniteSec * 1000)
};
saveCurrentPlayerState();
renderTout();
}
// POSTE DE COMMANDEMENT (GESTION DES QUARTIERS & CONVOIS LOGISTIQUES)
function renderPosteCommandement() {
const listeEl = document.getElementById("cmd-quartiers-list");
const selDest = document.getElementById("cmd-dest-zone");
if (!listeEl) return;
const zones = getAllPlayerZones();
listeEl.innerHTML = "";
zones.forEach(function(z) {
const card = document.createElement("div");
card.className = "card";
const titre = document.createElement("h3");
titre.textContent = (z.estPrincipal ? "QG Principal" : z.nom) + " — " + z.pays + " (" + z.ville + " #" + z.quartier + ")";
const resP = document.createElement("p");
resP.className = "card-costs";
resP.textContent = "Nourr: " + Math.floor(z.ressources.nourriture) + " | Eau: " + Math.floor(z.ressources.eau) +
" | Métaux: " + Math.floor(z.ressources.metaux) + " | Rares: " + Math.floor(z.ressources.metauxRares) +
" | Carb: " + Math.floor(z.ressources.carburant);
const btnSelect = document.createElement("button");
btnSelect.textContent = "Activer ce quartier";
btnSelect.onclick = function() {
switchActiveColony(z.id);
};
card.appendChild(titre);
card.appendChild(resP);
card.appendChild(btnSelect);
listeEl.appendChild(card);
});
if (selDest) {
const ctx = getActiveQuartierContext();
selDest.innerHTML = "";
zones.forEach(function(z) {
if (z.id === ctx.id) return;
const opt = document.createElement("option");
opt.value = z.id;
opt.textContent = (z.estPrincipal ? "QG Principal" : z.nom) + " (" + z.ville + " #" + z.quartier + ")";
selDest.appendChild(opt);
});
}
}
// PANEL ADMIN PERSONNEL
function ouvrirAdminPanel() {
if (!estCompteAdminPerso()) return;
const modal = document.getElementById("admin-modal");
if (modal) modal.classList.remove("hidden");
}
function fermerAdminPanel() {
const modal = document.getElementById("admin-modal");
if (modal) modal.classList.add("hidden");
}
function adminAjouterRessources(montant) {
if (!estCompteAdminPerso()) return;
const ctx = getActiveQuartierContext();
const val = Number(montant) || 10000;
ctx.ressources.nourriture += val;
ctx.ressources.eau += val;
ctx.ressources.metaux += val;
ctx.ressources.metauxRares += val;
ctx.ressources.carburant += val;
saveCurrentPlayerState();
updateUI();
alert("+" + val + " de chaque ressource ajouté sur le quartier actif !");
}
function adminTerminerFilesInstantanement() {
if (!estCompteAdminPerso()) return;
const ctx = getActiveQuartierContext();
const now = Date.now();
if (ctx.filesProduction) {
if (ctx.filesProduction.batiments && ctx.filesProduction.batiments.length > 0) {
ctx.filesProduction.batiments[0].finTimestamp = now - 1000;
}
if (ctx.filesProduction.armee) {
ctx.filesProduction.armee.finUniteTimestamp = now - 1000;
ctx.filesProduction.armee.restants = 1;
}
if (ctx.filesProduction.defense) {
ctx.filesProduction.defense.finUniteTimestamp = now - 1000;
ctx.filesProduction.defense.restants = 1;
}
}
if (gameState.filesProduction && gameState.filesProduction.recherche) {
gameState.filesProduction.recherche.finTimestamp = now - 1000;
}
traiterFilesProductionTempsReel();
saveCurrentPlayerState();
renderTout();
}