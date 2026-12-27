// GESTION COMPLÈTE DES BANDES : BLASON, RANGS, ALLIANCES, TCHAT, GUERRES, SPHÉRIER & DONATIONS, BÂTIMENTS DE BANDE & BOSS ARAIGNÉE MÉCANIQUE

let activeBandeMainTab = "general";
let activeBandeChatTab = "bande";

function switchBandeMainTab(tab) {
    activeBandeMainTab = tab;
    renderBandeSection(true);
}

function switchBandeChatTab(mode) {
    activeBandeChatTab = mode;
    renderBandeSection(true);
}

function getAllBandes() {
    try { return JSON.parse(localStorage.getItem("survie2100_bandes") || "{}"); }
    catch (e) { return {}; }
}

function saveAllBandes(bandes) {
    localStorage.setItem("survie2100_bandes", JSON.stringify(bandes));
}

function getAllAlliancesLogs() {
    try { return JSON.parse(localStorage.getItem("survie2100_alliance_chats") || "{}"); }
    catch (e) { return {}; }
}

function saveAllAlliancesLogs(logs) {
    localStorage.setItem("survie2100_alliance_chats", JSON.stringify(logs));
}

function getBossAraigneeBande(bandeObj) {
    if (!bandeObj) return null;
    if (!bandeObj.bossAraignee || typeof bandeObj.bossAraignee !== "object") {
        const st1 = getStatsBossAraignee(1);
        bandeObj.bossAraignee = {
            niveau: 1,
            hpActuels: st1.hpMax,
            hpMax: st1.hpMax,
            attaque: st1.attaque,
            vitesse: st1.vitesse,
            cadence: st1.cadence,
            maxNiveauTue: 0,
            degatsMembres: []
        };
    }
    if (!Array.isArray(bandeObj.bossAraignee.degatsMembres)) {
        bandeObj.bossAraignee.degatsMembres = [];
    }
    return bandeObj.bossAraignee;
}

function getSpherierDataBande(bandeObj) {
    if (!bandeObj) return null;
    if (!bandeObj.spherier || typeof bandeObj.spherier !== "object") {
        bandeObj.spherier = { pointsDispo: 0, restePointsRes: 0, niveaux: {}, donsMembres: {} };
    }
    if (!bandeObj.spherier.niveaux || typeof bandeObj.spherier.niveaux !== "object") bandeObj.spherier.niveaux = {};
    if (!bandeObj.spherier.donsMembres || typeof bandeObj.spherier.donsMembres !== "object") bandeObj.spherier.donsMembres = {};
    return bandeObj.spherier;
}

function getMaBandeObj() {
    if (!gameState || !gameState.bande || !gameState.bande.id) return null;
    const bandes = getAllBandes();
    let maBande = bandes[gameState.bande.id] || null;
    const monMail = (currentAccountEmail || "").trim().toLowerCase();

    if (!maBande && typeof getAllAccounts === "function") {
        const allAcc = getAllAccounts();
        let chefEm = monMail;
        const membresInit = [];
        Object.keys(allAcc).forEach(function(em) {
            if (em.indexOf("public_") === 0) return;
            const emNorm = em.trim().toLowerCase();
            const st = allAcc[em] && allAcc[em].gameState;
            if (st && st.bande && st.bande.id === gameState.bande.id) {
                const isChef = (st.bande.role === "Chef");
                if (isChef) chefEm = emNorm;
                membresInit.push({ email: emNorm, pseudo: st.joueur.pseudo, rangId: isChef ? "chef" : "membre" });
            }
        });
        if (membresInit.length > 0) {
            maBande = {
                id: gameState.bande.id,
                nom: gameState.bande.nom,
                tag: gameState.bande.tag,
                description: "Synchronisation en cours...",
                blason: null,
                chefEmail: chefEm,
                alliances: [],
                rangs: [
                    { id: "officier", nom: "Officier", perms: { inviter: true, exclure: true, description: true, gererRangs: false, construire: true, guerre: false, msgCollectif: true, tchat: true } },
                    { id: "membre", nom: "Membre", perms: { inviter: false, exclure: false, description: false, gererRangs: false, construire: false, guerre: false, msgCollectif: false, tchat: true } }
                ],
                membres: membresInit,
                guerres: [],
                tchat: []
            };
            getSpherierDataBande(maBande);
            getBossAraigneeBande(maBande);
            bandes[maBande.id] = maBande;
            saveAllBandes(bandes);
        }
    }

    if (maBande) {
        getSpherierDataBande(maBande);
        getBossAraigneeBande(maBande);
    }

    if (maBande && Array.isArray(maBande.membres)) {
        const avantLen = maBande.membres.length;
        const chefMail = (maBande.chefEmail || "").trim().toLowerCase();
        const tries = maBande.membres.slice().sort(function(a, b) {
            const aChef = (a.email || "").trim().toLowerCase() === chefMail || a.rangId === "chef" || a.role === "Chef";
            const bChef = (b.email || "").trim().toLowerCase() === chefMail || b.rangId === "chef" || b.role === "Chef";
            return aChef === bChef ? 0 : (aChef ? -1 : 1);
        });
        const vusMail = {};
        const vusPseudo = {};
        maBande.membres = tries.filter(function(m) {
            const em = (m.email || "").trim().toLowerCase();
            const ps = (m.pseudo || "").trim().toLowerCase();
            if (!em || em.indexOf("public_") === 0 || em === "casualgamerbelge@gmail.com") return false;
            if (vusMail[em] || (ps && vusPseudo[ps])) return false;
            vusMail[em] = true;
            if (ps) vusPseudo[ps] = true;
            m.email = em;
            return true;
        });

        if (monMail && !vusMail[monMail]) {
            const isChef = (chefMail === monMail);
            maBande.membres.push({ email: monMail, pseudo: gameState.joueur.pseudo, rangId: isChef ? "chef" : "membre" });
        }

        const moiMembre = maBande.membres.find(function(m) { return m.email === monMail; });
        if (moiMembre) {
            if (moiMembre.pseudo !== gameState.joueur.pseudo) moiMembre.pseudo = gameState.joueur.pseudo;
            const rObj = (maBande.rangs || []).find(function(r) { return r.id === moiMembre.rangId; });
            const nomRangReel = (monMail === chefMail) ? "Chef" : (rObj ? rObj.nom : (moiMembre.role || "Membre"));
            if (gameState.bande.role !== nomRangReel) gameState.bande.role = nomRangReel;
        }

        if (maBande.membres.length !== avantLen) {
            bandes[maBande.id] = maBande;
            saveAllBandes(bandes);
        }
    }
    return maBande;
}

function getPermissionsMembreDansBande(bandeObj, email) {
    if (!bandeObj || !email) return null;
    const mailNorm = email.trim().toLowerCase();
    const chefNorm = (bandeObj.chefEmail || "").trim().toLowerCase();
    if (chefNorm === mailNorm) {
        return {
            estChef: true, rangNom: "Chef",
            inviter: true, exclure: true, description: true, gererRangs: true,
            construire: true, guerre: true, msgCollectif: true, tchat: true
        };
    }
    const membre = (bandeObj.membres || []).find(function(m) { return (m.email || "").trim().toLowerCase() === mailNorm; });
    if (!membre) {
        return {
            estChef: false,
            rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
            inviter: false, exclure: false, description: false, gererRangs: false,
            construire: false, guerre: false, msgCollectif: false, tchat: true
        };
    }
    const rang = (bandeObj.rangs || []).find(function(r) { return r.id === membre.rangId; }) || { nom: "Membre", perms: { tchat: true } };
    const permsObj = Object.assign({ tchat: true }, rang.perms || {});
    return Object.assign({ estChef: false, rangNom: rang.nom }, permsObj);
}

function getMesPermissionsBande() {
    const mail = (typeof currentAccountEmail !== "undefined" && currentAccountEmail) ? currentAccountEmail : localStorage.getItem("survie2100_active_user");
    return getPermissionsMembreDansBande(getMaBandeObj(), mail);
}

function getCoalitionIds(bandeId, bandesOpt) {
    const bandes = bandesOpt || getAllBandes();
    if (!bandes[bandeId]) return [];
    const visite = {};
    const file = [bandeId];
    visite[bandeId] = true;
    while (file.length > 0) {
        const cur = file.shift();
        const alli = (bandes[cur] && Array.isArray(bandes[cur].alliances)) ? bandes[cur].alliances : [];
        alli.forEach(function(nextId) {
            if (bandes[nextId] && !visite[nextId]) {
                visite[nextId] = true;
                file.push(nextId);
            }
        });
    }
    return Object.keys(visite);
}

function getAllianceChatKey(bandeId, bandesOpt) {
    return getCoalitionIds(bandeId, bandesOpt).sort().join("_");
}

function sontBandesEnGuerre(bandeIdA, bandeIdB, bandesOpt) {
    const bandes = bandesOpt || getAllBandes();
    if (!bandeIdA || !bandeIdB || !bandes[bandeIdA]) return false;
    return (bandes[bandeIdA].guerres || []).some(function(g) { return g.contreId === bandeIdB; });
}

function sontBandesAlliees(bandeIdA, bandeIdB, bandesOpt) {
    if (!bandeIdA || !bandeIdB || bandeIdA === bandeIdB) return false;
    return getCoalitionIds(bandeIdA, bandesOpt).indexOf(bandeIdB) !== -1;
}

function genererBlasonSVG(cfg, sizePx) {
    const c = cfg || { forme: "ecu", icone: "crane", bgColor: "#78350f", borderColor: "#f59e0b", iconColor: "#fbbf24" };
    const sz = sizePx || 90;
    const ns = "http://w3.org" + "/2000/svg";
const svg = document.createElementNS(ns, "svg");
svg.setAttribute("xmlns", ns);
svg.setAttribute("width", String(sz));
svg.setAttribute("height", String(sz));
svg.setAttribute("viewBox", "0 0 100 100");
function addEl(tag, attrs) {
const el = document.createElementNS(ns, tag);
Object.keys(attrs).forEach(function(k) { el.setAttribute(k, attrs[k]); });
svg.appendChild(el);
}
if (c.forme === "rond") addEl("circle", { cx: "50", cy: "50", r: "44", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
else if (c.forme === "hexagone") addEl("polygon", { points: "50,5 91,27 91,73 50,95 9,73 9,27", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
else if (c.forme === "losange") addEl("polygon", { points: "50,5 93,50 50,95 7,50", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
else if (c.forme === "fanion") addEl("polygon", { points: "15,8 85,8 85,72 50,94 15,72", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
else addEl("path", { d: "M14,10 L86,10 L86,52 Q86,80 50,94 Q14,80 14,52 Z", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
const ic = c.iconColor || "#fbbf24";
if (c.icone === "eclair") addEl("polygon", { points: "54,22 32,54 48,54 42,78 68,46 52,46", fill: ic });
else if (c.icone === "engrenage") {
addEl("circle", { cx: "50", cy: "50", r: "16", fill: "none", stroke: ic, "stroke-width": "7" });
addEl("circle", { cx: "50", cy: "50", r: "6", fill: ic });
} else if (c.icone === "epees") {
addEl("line", { x1: "30", y1: "28", x2: "70", y2: "72", stroke: ic, "stroke-width": "6", "stroke-linecap": "round" });
addEl("line", { x1: "70", y1: "28", x2: "30", y2: "72", stroke: ic, "stroke-width": "6", "stroke-linecap": "round" });
} else if (c.icone === "flamme") addEl("path", { d: "M50,22 C66,38 72,54 62,70 C56,78 44,78 38,70 C28,56 36,42 44,34 C43,43 49,46 50,22 Z", fill: ic });
else if (c.icone === "radiation") {
addEl("circle", { cx: "50", cy: "50", r: "7", fill: ic });
addEl("path", { d: "M50,50 L36,28 A25,25 0 0,1 64,28 Z", fill: ic });
addEl("path", { d: "M50,50 L72,62 A25,25 0 0,1 56,74 Z", fill: ic });
addEl("path", { d: "M50,50 L44,74 A25,25 0 0,1 28,62 Z", fill: ic });
} else if (c.icone === "couronne") addEl("polygon", { points: "26,66 30,36 42,50 50,30 58,50 70,36 74,66", fill: ic });
else if (c.icone === "coeur") addEl("path", { d: "M50,74 C50,74 24,56 24,39 C24,30 31,24 39,24 C44,24 48,27 50,31 C52,27 56,24 61,24 C69,24 76,30 76,39 C76,56 50,74 50,74 Z", fill: ic });
else if (c.icone === "licorne") {
addEl("polygon", { points: "54,32 76,16 62,38", fill: ic });
addEl("path", { d: "M33,73 L35,44 Q38,32 52,32 L68,43 Q72,48 67,54 L56,56 L54,73 Z", fill: ic });
} else {
addEl("circle", { cx: "50", cy: "43", r: "17", fill: ic });
addEl("rect", { x: "40", y: "54", width: "20", height: "14", rx: "4", fill: ic });
addEl("circle", { cx: "44", cy: "43", r: "4", fill: c.bgColor });
addEl("circle", { cx: "56", cy: "43", r: "4", fill: c.bgColor });
}
return new XMLSerializer().serializeToString(svg);
}
function updateBlasonCreatorPreview() {
const box = document.getElementById("blason-preview-container");
if (!box) return;
box.innerHTML = genererBlasonSVG({
forme: document.getElementById("blason-forme").value,
icone: document.getElementById("blason-icone").value,
bgColor: document.getElementById("blason-bg-color").value,
borderColor: document.getElementById("blason-border-color").value,
iconColor: document.getElementById("blason-icon-color").value
}, 120);
}
function creerNouvelleBande() {
if (gameState.bande) { alert("Vous appartenez déjà à une Bande !"); return; }
const nom = (document.getElementById("bande-create-nom").value || "").trim();
const tag = (document.getElementById("bande-create-tag").value || "").trim().toUpperCase();
const desc = (document.getElementById("bande-create-desc").value || "").trim();
if (nom.length < 3) { alert("Le nom de la Bande doit contenir au moins 3 caractères !"); return; }
if (tag.length < 2 || tag.length > 5) { alert("L'abréviation (Tag) doit contenir entre 2 et 5 caractères !"); return; }
const bandes = getAllBandes();
const existe = Object.keys(bandes).some(function(id) {
return bandes[id].nom.toLowerCase() === nom.toLowerCase() || bandes[id].tag.toLowerCase() === tag.toLowerCase();
});
if (existe) { alert("Ce nom ou cette abréviation de Bande est déjà utilisé !"); return; }
const blason = {
forme: document.getElementById("blason-forme").value,
icone: document.getElementById("blason-icone").value,
bgColor: document.getElementById("blason-bg-color").value,
borderColor: document.getElementById("blason-border-color").value,
iconColor: document.getElementById("blason-icon-color").value
};
const bandeId = "bnd_" + Date.now();
const bObj = {
id: bandeId,
nom: nom,
tag: tag,
description: desc || "Aucune description renseignée.",
blason: blason,
chefEmail: currentAccountEmail,
alliances: [],
rangs: [
{ id: "officier", nom: "Officier", perms: { inviter: true, exclure: true, description: true, gererRangs: false, construire: true, guerre: false, msgCollectif: true, tchat: true } },
{ id: "membre", nom: "Membre", perms: { inviter: false, exclure: false, description: false, gererRangs: false, construire: false, guerre: false, msgCollectif: false, tchat: true } }
],
membres: [{ email: currentAccountEmail, pseudo: gameState.joueur.pseudo, rangId: "chef" }],
guerres: [],
tchat: [{ id: "chat_init_" + Date.now(), auteur: "Radio de la Bande", rang: "Système", texte: "Canal radio de " + nom + " [" + tag + "] ouvert !", heure: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) }]
};
getSpherierDataBande(bObj);
getBossAraigneeBande(bObj);
bandes[bandeId] = bObj;
saveAllBandes(bandes);
gameState.bande = { id: bandeId, nom: nom, tag: tag, role: "Chef" };
saveCurrentPlayerState();
renderBandeSection(true);
updateUI();
alert("La Bande « " + nom + " [" + tag + "] » a été fondée !");
}
async function validerParametresBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms) return;
const bandes = getAllBandes();
const cible = bandes[b.id];
if (!cible) return;
const chefNorm = (cible.chefEmail || "").trim().toLowerCase();
const monMailNorm = (currentAccountEmail || "").trim().toLowerCase();
const taDesc = document.getElementById("bande-edit-desc");
if (perms.description && taDesc) cible.description = (taDesc.value || "").trim();
if (perms.gererRangs) {
(cible.rangs || []).forEach(function(r) {
if (!r.perms) r.perms = {};
["inviter", "exclure", "description", "gererRangs", "construire", "guerre", "msgCollectif", "tchat"].forEach(function(pk) {
const cb = document.getElementById("chk-perm-" + r.id + "-" + pk);
if (cb) r.perms[pk] = cb.checked;
});
});
const accounts = getAllAccounts();
(cible.membres || []).forEach(function(m) {
const mNorm = (m.email || "").trim().toLowerCase();
if (mNorm === chefNorm) return;
const selR = document.getElementById("sel-rank-member-" + mNorm) || document.getElementById("sel-rank-member-" + m.email);
if (selR) {
m.rangId = selR.value;
const rObj = (cible.rangs || []).find(function(r) { return r.id === m.rangId; });
m.role = rObj ? rObj.nom : "Membre";
if (accounts[mNorm] && accounts[mNorm].gameState && accounts[mNorm].gameState.bande) {
accounts[mNorm].gameState.bande.role = m.role;
}
}
});
saveAllAccounts(accounts);
}
saveAllBandes(bandes);
if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
try {
delete cloudDernierPush["survie2100_bandes"];
await cloudPushRow("survie2100_bandes", bandes);
} catch (e) {}
}
saveCurrentPlayerState();
renderBandeSection(true);
updateUI();
if (typeof cloudPosterCourrierDirect === "function") {
(cible.membres || []).forEach(function(m) {
const mNorm = (m.email || "").trim().toLowerCase();
if (mNorm === monMailNorm) return;
const rObj = (cible.rangs || []).find(function(r) { return r.id === m.rangId; });
const roleStr = (mNorm === chefNorm) ? "Chef" : (rObj ? rObj.nom : "Membre");
cloudPosterCourrierDirect(mNorm, {
id: "bnd_sync_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
sousType: "bande_sync",
bandeObj: cible,
nouveauRole: roleStr
});
});
}
alert("✅ Paramètres de la Bande validés et enregistrés !");
}
function creerNouveauRangBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.gererRangs) { alert("Permission refusée !"); return; }
const nom = (document.getElementById("new-rank-name").value || "").trim();
if (nom.length < 2) { alert("Entrez un nom de rang valide !"); return; }
const bandes = getAllBandes();
bandes[b.id].rangs.push({
id: "rng_" + Date.now(),
nom: nom,
perms: {
inviter: document.getElementById("perm-inviter").checked,
exclure: document.getElementById("perm-exclure").checked,
description: document.getElementById("perm-description").checked,
gererRangs: document.getElementById("perm-rangs").checked,
construire: document.getElementById("perm-construire").checked,
guerre: document.getElementById("perm-guerre").checked,
msgCollectif: document.getElementById("perm-msg-collectif").checked,
tchat: document.getElementById("perm-tchat").checked
}
});
saveAllBandes(bandes);
renderBandeSection(true);
}
function supprimerRangBande(rangId) {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.gererRangs || rangId === "membre") return;
const bandes = getAllBandes();
bandes[b.id].rangs = bandes[b.id].rangs.filter(function(r) { return r.id !== rangId; });
bandes[b.id].membres.forEach(function(m) { if (m.rangId === rangId) m.rangId = "membre"; });
saveAllBandes(bandes);
renderBandeSection(true);
}
function exclureMembreBande(membreEmail) {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
const cibleNorm = (membreEmail || "").trim().toLowerCase();
const chefNorm = (b && b.chefEmail ? b.chefEmail : "").trim().toLowerCase();
if (!b || !perms || !perms.exclure || cibleNorm === chefNorm) return;
if (!confirm("Exclure ce membre de la Bande ?")) return;
    const bandes = getAllBandes();
    bandes[b.id].membres = bandes[b.id].membres.filter(function(m) { return (m.email || "").trim().toLowerCase() !== cibleNorm; });
    saveAllBandes(bandes);
    if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
        delete cloudDernierPush["survie2100_bandes"];
        cloudPushRow("survie2100_bandes", bandes);
    }
    const accounts = getAllAccounts();
if (accounts[cibleNorm] && accounts[cibleNorm].gameState) {
accounts[cibleNorm].gameState.bande = null;
saveAllAccounts(accounts);
}
renderBandeSection(true);
}
function quitterOuDissoudreBande() {
const b = getMaBandeObj();
if (!b) return;
const bandes = getAllBandes();
const accounts = getAllAccounts();
const monMailNorm = (currentAccountEmail || "").trim().toLowerCase();
const chefNorm = (b.chefEmail || "").trim().toLowerCase();
if (chefNorm === monMailNorm) {
if (!confirm("⚠️ DISSOLUTION : Dissoudre définitivement la Bande « " + b.nom + " » ?")) return;
(b.membres || []).forEach(function(m) {
const mNorm = (m.email || "").trim().toLowerCase();
if (accounts[mNorm] && accounts[mNorm].gameState) accounts[mNorm].gameState.bande = null;
});
Object.keys(bandes).forEach(function(otherId) {
if (Array.isArray(bandes[otherId].alliances)) bandes[otherId].alliances = bandes[otherId].alliances.filter(function(x) { return x !== b.id; });
});
delete bandes[b.id];
saveAllBandes(bandes);
saveAllAccounts(accounts);
gameState.bande = null;
saveCurrentPlayerState();
} else {
if (!confirm("Quitter la Bande « " + b.nom + " » ?")) return;
bandes[b.id].membres = bandes[b.id].membres.filter(function(m) { return (m.email || "").trim().toLowerCase() !== monMailNorm; });
saveAllBandes(bandes);
gameState.bande = null;
saveCurrentPlayerState();
}
renderBandeSection(true);
updateUI();
}
function verifierCompatibiliteAlliance(bandeIdA, bandeIdB, bandesOpt) {
const bandes = bandesOpt || getAllBandes();
if (!bandes[bandeIdA] || !bandes[bandeIdB]) return { ok: false, raison: "Bande introuvable." };
const coalA = getCoalitionIds(bandeIdA, bandes);
const coalB = getCoalitionIds(bandeIdB, bandes);
if (coalA.indexOf(bandeIdB) !== -1) return { ok: false, raison: "Déjà dans la même alliance !" };
for (let i = 0; i < coalA.length; i++) {
for (let j = 0; j < coalB.length; j++) {
if (sontBandesEnGuerre(coalA[i], coalB[j], bandes)) {
return { ok: false, raison: "Alliance impossible : guerre en cours dans la coalition !" };
}
}
}
return { ok: true };
}
function proposerAllianceBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) { alert("Permission refusée !"); return; }
const cibleId = document.getElementById("ally-target-select").value;
if (!cibleId) return;
const bandes = getAllBandes();
const check = verifierCompatibiliteAlliance(b.id, cibleId, bandes);
if (!check.ok) { alert(check.raison); return; }
const cibleBande = bandes[cibleId];
const reqId = "ally_" + Date.now() + "" + Math.floor(Math.random() * 1000);
(cibleBande.membres || []).forEach(function(m) {
const pDest = getPermissionsMembreDansBande(cibleBande, m.email);
if (pDest && pDest.guerre && typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(m.email, {
id: reqId + "" + m.email,
allyReqId: reqId,
categorie: "joueur",
sousType: "alliance_bande",
statutAction: "en_attente",
allyData: { bandeDemandeurId: b.id, bandeDemandeurNom: b.nom, bandeDemandeurTag: b.tag, bandeCibleId: cibleBande.id },
expediteur: gameState.joueur.pseudo + " [" + b.tag + "]",
expediteurEmail: currentAccountEmail,
sujet: "Pacte d'Alliance : " + b.nom + " [" + b.tag + "]",
contenu: "La Bande " + b.nom + " [" + b.tag + "] propose une ALLIANCE avec votre Bande " + cibleBande.nom + " [" + cibleBande.tag + "].",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
});
alert("Proposition d'alliance envoyée !");
}
function repondreDemandeAllianceBande(msgId, accepter) {
const msg = (gameState.courrier || []).find(function(m) { return m.id === msgId; });
if (!msg || msg.statutAction !== "en_attente" || !msg.allyData) return;
const ad = msg.allyData;
const bandes = getAllBandes();
const accounts = getAllAccounts();
if (accepter) {
const check = verifierCompatibiliteAlliance(ad.bandeDemandeurId, ad.bandeCibleId, bandes);
if (!check.ok) { alert(check.raison); return; }
const coalA = getCoalitionIds(ad.bandeDemandeurId, bandes);
const coalB = getCoalitionIds(ad.bandeCibleId, bandes);
const union = Array.from(new Set(coalA.concat(coalB)));
union.forEach(function(id1) {
if (!bandes[id1]) return;
bandes[id1].alliances = union.filter(function(id2) { return id2 !== id1; });
});
saveAllBandes(bandes);
union.forEach(function(bId) {
const bObj = bandes[bId];
if (!bObj) return;
(bObj.membres || []).forEach(function(m) {
if (accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = [];
st.courrier.unshift({
id: "ally_ok_" + Date.now() + "_" + m.email,
categorie: "rapport",
expediteur: "Commandement d'Alliance",
sujet: "🤝 Nouvelle Alliance conclue : " + ad.bandeDemandeurNom + " & " + (bandes[ad.bandeCibleId] ? bandes[ad.bandeCibleId].nom : ""),
contenu: "Un pacte d'alliance unit désormais toutes les Bandes de la coalition (" + union.map(function(x) { return "[" + bandes[x].tag + "]"; }).join(", ") + ").",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
});
});
}
Object.keys(accounts).forEach(function(em) {
const st = accounts[em].gameState;
if (st && Array.isArray(st.courrier)) {
st.courrier.forEach(function(c) {
if (c.allyReqId === msg.allyReqId) {
c.statutAction = accepter ? "accepte" : "refuse";
c.lu = true;
}
});
}
});
msg.statutAction = accepter ? "accepte" : "refuse";
msg.lu = true;
saveAllAccounts(accounts);
saveCurrentPlayerState();
renderCourrier();
renderBandeSection(true);
updateMap();
alert(accepter ? "🤝 Pacte d'alliance signé !" : "Proposition d'alliance refusée.");
}
function quitterAllianceCoalition() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) return;
if (!confirm("Quitter votre alliance actuelle avec les autres Bandes ?")) return;
const bandes = getAllBandes();
const myId = b.id;
Object.keys(bandes).forEach(function(id) {
if (Array.isArray(bandes[id].alliances)) {
bandes[id].alliances = bandes[id].alliances.filter(function(x) { return x !== myId; });
}
});
if (bandes[myId]) bandes[myId].alliances = [];
saveAllBandes(bandes);
renderBandeSection(true);
updateMap();
}
function declencherGuerreAllianceAutomatique(bandeAgresseurId, bandeVictimeId, motifTexte) {
if (!bandeAgresseurId || !bandeVictimeId || bandeAgresseurId === bandeVictimeId) return;
const bandes = getAllBandes();
const bAgr = bandes[bandeAgresseurId];
const bVic = bandes[bandeVictimeId];
if (!bAgr || !bVic) return;
if (sontBandesAlliees(bandeAgresseurId, bandeVictimeId, bandes)) return;
const coalVictime = getCoalitionIds(bandeVictimeId, bandes);
const coalAgresseur = getCoalitionIds(bandeAgresseurId, bandes);
const dateStr = new Date().toLocaleDateString("fr-FR");
const accounts = getAllAccounts();
let nouvellesGuerres = false;
coalVictime.forEach(function(vId) {
coalAgresseur.forEach(function(aId) {
if (vId === aId || !bandes[vId] || !bandes[aId]) return;
if (!Array.isArray(bandes[vId].guerres)) bandes[vId].guerres = [];
if (!Array.isArray(bandes[aId].guerres)) bandes[aId].guerres = [];
if (!sontBandesEnGuerre(vId, aId, bandes)) {
bandes[vId].guerres.push({ contreId: aId, contreNom: bandes[aId].nom, contreTag: bandes[aId].tag, date: dateStr, totale: false });
bandes[aId].guerres.push({ contreId: vId, contreNom: bandes[vId].nom, contreTag: bandes[vId].tag, date: dateStr, totale: false });
nouvellesGuerres = true;
(bandes[vId].membres || []).forEach(function(m) {
if (accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = [];
st.courrier.unshift({
id: "war_ally_" + Date.now() + "" + m.email + "" + aId,
categorie: "rapport",
expediteur: "Alerte Pacte d'Alliance",
sujet: "🚨 ALERTE ALLIANCE : Entrée en guerre contre " + bandes[aId].nom + " [" + bandes[aId].tag + "]",
contenu: motifTexte + "\n\nVotre Bande [" + bandes[vId].tag + "] est automatiquement passée en GUERRE contre " + bandes[aId].nom + " [" + bandes[aId].tag + "] !",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
});
}
});
});
if (nouvellesGuerres) {
saveAllBandes(bandes);
saveAllAccounts(accounts);
}
}
function declarerGuerreBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) { alert("Permission refusée !"); return; }
const cibleVal = document.getElementById("war-target-select").value;
const bandes = getAllBandes();
const coalMoi = getCoalitionIds(b.id, bandes);
const autresIds = Object.keys(bandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
if (autresIds.length === 0) { alert("Aucune Bande ennemie disponible !"); return; }
const estTotale = (cibleVal === "ALL");
if (estTotale && !confirm("⚠️ ATTENTION : La GUERRE TOTALE est IRRÉVERSIBLE ! Confirmer ?")) return;
const ciblesAEngager = estTotale ? autresIds : [cibleVal];
let nbDeclarations = 0;
ciblesAEngager.forEach(function(targetId) {
const cibleBande = bandes[targetId];
if (!cibleBande) return;
if (!Array.isArray(bandes[b.id].guerres)) bandes[b.id].guerres = [];
if (!Array.isArray(cibleBande.guerres)) cibleBande.guerres = [];
const existante = bandes[b.id].guerres.find(function(g) { return g.contreId === targetId; });
if (!existante) {
const dateStr = new Date().toLocaleDateString("fr-FR");
bandes[b.id].guerres.push({ contreId: targetId, contreNom: cibleBande.nom, contreTag: cibleBande.tag, date: dateStr, totale: estTotale });
cibleBande.guerres.push({ contreId: b.id, contreNom: b.nom, contreTag: b.tag, date: dateStr, totale: estTotale });
nbDeclarations++;
} else if (estTotale && !existante.totale) {
existante.totale = true;
const rev = cibleBande.guerres.find(function(g) { return g.contreId === b.id; });
if (rev) rev.totale = true;
nbDeclarations++;
}
});
if (nbDeclarations === 0) { alert("Vous êtes déjà en guerre contre cette Bande !"); return; }
saveAllBandes(bandes);
ciblesAEngager.forEach(function(targetId) {
declencherGuerreAllianceAutomatique(b.id, targetId, "La Bande " + b.nom + " [" + b.tag + "] a déclaré la guerre à votre allié " + bandes[targetId].nom + " [" + bandes[targetId].tag + "] !");
});
renderBandeSection(true);
updateMap();
alert("⚔️ Guerre déclarée !");
}
function demanderAnnulationGuerre(contreId) {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) return;
const bandes = getAllBandes();
const cibleBande = bandes[contreId];
if (!cibleBande) return;
const guerreObj = (b.guerres || []).find(function(g) { return g.contreId === contreId; });
if (!guerreObj || guerreObj.totale) { alert("Cette guerre est irréversible !"); return; }
const accounts = getAllAccounts();
const reqId = "peace_" + Date.now() + "" + Math.floor(Math.random() * 1000);
(cibleBande.membres || []).forEach(function(m) {
const pDest = getPermissionsMembreDansBande(cibleBande, m.email);
if (pDest && pDest.guerre && accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = [];
const msgObj = {
id: reqId + "" + m.email,
peaceReqId: reqId,
categorie: "joueur",
sousType: "paix_bande",
statutAction: "en_attente",
peaceData: { bandeDemandeurId: b.id, bandeDemandeurNom: b.nom, bandeDemandeurTag: b.tag, bandeCibleId: cibleBande.id },
expediteur: gameState.joueur.pseudo + " [" + b.tag + "]",
expediteurEmail: currentAccountEmail,
sujet: "Demande de cessez-le-feu : " + b.nom + " [" + b.tag + "]",
contenu: "La Bande " + b.nom + " [" + b.tag + "] propose d'annuler la guerre en cours contre votre Bande " + cibleBande.nom + " [" + cibleBande.tag + "].",
date: new Date().toLocaleString("fr-FR"),
lu: false
};
st.courrier.unshift(msgObj);
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
accounts[m.email].gameState = st;
}
});
saveAllAccounts(accounts);
alert("Demande de paix envoyée !");
}
function repondreDemandePaixBande(msgId, accepter) {
const msg = (gameState.courrier || []).find(function(m) { return m.id === msgId; });
if (!msg || msg.statutAction !== "en_attente" || !msg.peaceData) return;
const pd = msg.peaceData;
const bandes = getAllBandes();
const accounts = getAllAccounts();
const bandeA = bandes[pd.bandeDemandeurId];
const bandeB = bandes[pd.bandeCibleId];
Object.keys(accounts).forEach(function(em) {
const st = accounts[em].gameState;
if (st && Array.isArray(st.courrier)) {
st.courrier.forEach(function(c) {
if (c.peaceReqId === msg.peaceReqId) { c.statutAction = accepter ? "accepte" : "refuse"; c.lu = true; }
});
}
});
msg.statutAction = accepter ? "accepte" : "refuse";
msg.lu = true;
if (accepter) {
if (bandeA && Array.isArray(bandeA.guerres)) bandeA.guerres = bandeA.guerres.filter(function(g) { return g.contreId !== pd.bandeCibleId; });
if (bandeB && Array.isArray(bandeB.guerres)) bandeB.guerres = bandeB.guerres.filter(function(g) { return g.contreId !== pd.bandeDemandeurId; });
saveAllBandes(bandes);
}
saveAllAccounts(accounts);
saveCurrentPlayerState();
renderCourrier();
renderBandeSection(true);
updateMap();
alert(accepter ? "🕊️ Paix signée !" : "Demande de paix refusée.");
}
function envoyerMessageCollectifBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.msgCollectif) { alert("Permission refusée !"); return; }
const sujet = (document.getElementById("bande-mass-subject").value || "").trim() || ("Message de la Bande [" + b.tag + "]");
const contenu = (document.getElementById("bande-mass-body").value || "").trim();
if (!contenu) { alert("Écrivez un message !"); return; }
const accounts = getAllAccounts();
let nbEnvoyes = 0;
(b.membres || []).forEach(function(m) {
if (m.email === currentAccountEmail) return;
const msgObj = {
id: "bnd_msg_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
categorie: "joueur",
sousType: "message",
expediteur: gameState.joueur.pseudo + " [" + b.tag + " — " + perms.rangNom + "]",
expediteurEmail: currentAccountEmail,
sujet: "[BANDE] " + sujet,
contenu: contenu,
date: new Date().toLocaleString("fr-FR"),
lu: false
};
if (accounts[m.email] && accounts[m.email].gameState) {
if (!Array.isArray(accounts[m.email].gameState.courrier)) accounts[m.email].gameState.courrier = [];
accounts[m.email].gameState.courrier.unshift(msgObj);
}
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
nbEnvoyes++;
});
saveAllAccounts(accounts);
document.getElementById("bande-mass-subject").value = "";
document.getElementById("bande-mass-body").value = "";
alert("Message circulaire envoyé à " + nbEnvoyes + " membre(s) !");
}
function envoyerMessageTchatBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande() || { estChef: false, rangNom: "Membre", tchat: true };
if (!b || !perms.tchat) { alert("Permission refusée."); return; }
const inp = document.getElementById("bande-chat-input");
if (!inp) return;
const texte = (inp.value || "").trim();
if (!texte) return;
const bandes = getAllBandes();
const heureStr = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const msgId = "chat_" + Date.now() + "" + Math.floor(Math.random() * 10000);
if (activeBandeChatTab === "alliance") {
const coal = getCoalitionIds(b.id, bandes);
if (coal.length <= 1) { alert("Aucune Bande alliée."); return; }
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(b.id, bandes);
if (!Array.isArray(logs[key])) logs[key] = [];
logs[key].push({ id: msgId, auteur: gameState.joueur.pseudo + " [" + b.tag + "]", rang: perms.rangNom, texte: texte, heure: heureStr });
if (logs[key].length > 50) logs[key] = logs[key].slice(-50);
saveAllAlliancesLogs(logs);
} else {
if (!Array.isArray(bandes[b.id].tchat)) bandes[b.id].tchat = [];
bandes[b.id].tchat.push({ id: msgId, auteur: gameState.joueur.pseudo, rang: perms.rangNom, texte: texte, heure: heureStr });
if (bandes[b.id].tchat.length > 50) bandes[b.id].tchat = bandes[b.id].tchat.slice(-50);
saveAllBandes(bandes);
}
if (typeof cloudPosterCourrierDirect === "function") {
const msgChatPayload = {
id: msgId,
auteur: (activeBandeChatTab === "alliance") ? (gameState.joueur.pseudo + " [" + b.tag + "]") : gameState.joueur.pseudo,
rang: perms.rangNom,
texte: texte,
heure: heureStr
};
const ciblesBandesIds = (activeBandeChatTab === "alliance") ? getCoalitionIds(b.id, bandes) : [b.id];
ciblesBandesIds.forEach(function(bIdDest) {
const bObjDest = bandes[bIdDest];
if (!bObjDest) return;
(bObjDest.membres || []).forEach(function(m) {
if (m.email === currentAccountEmail) return;
cloudPosterCourrierDirect(m.email, {
id: "bchat" + msgId + "_" + m.email,
sousType: "bande_chat",
mode: activeBandeChatTab,
bandeId: b.id,
allianceKey: getAllianceChatKey(b.id, bandes),
chatMsg: msgChatPayload
});
});
});
}
inp.value = "";
renderBandeSection(true);
}
function actualiserListeMessagesTchatBande() {
const msgListDiv = document.getElementById("bande-chat-messages");
const maBande = getMaBandeObj();
if (!msgListDiv || !maBande) return;
const toutesBandes = getAllBandes();
const coalMoi = getCoalitionIds(maBande.id, toutesBandes);
const aDesAllies = coalMoi.length > 1;
let msgsAffiches = [];
if (activeBandeChatTab === "alliance" && aDesAllies) {
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(maBande.id, toutesBandes);
msgsAffiches = (logs[key] || []).slice(-50);
} else {
msgsAffiches = (maBande.tchat || []).slice(-50);
}
msgListDiv.innerHTML = "";
if (msgsAffiches.length === 0) {
const pVide = document.createElement("p");
pVide.style.cssText = "color:#78716c;padding:8px;";
pVide.textContent = "Aucun message sur ce canal pour le moment.";
msgListDiv.appendChild(pVide);
} else {
msgsAffiches.forEach(function(msg) {
const line = document.createElement("div");
line.style.cssText = "padding:5px 8px;border-bottom:1px solid #292524;font-size:0.88rem;";
const spH = document.createElement("span"); spH.style.cssText = "color:#78716c;"; spH.textContent = "[" + msg.heure + "] ";
const stA = document.createElement("strong"); stA.style.cssText = "color:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#fbbf24") + ";"; stA.textContent = msg.auteur + " ";
const spR = document.createElement("span"); spR.style.cssText = "color:#a8a29e;font-size:0.78rem;"; spR.textContent = "(" + msg.rang + ") : ";
const spT = document.createElement("span"); spT.style.cssText = "color:#e7e5e4;"; spT.textContent = msg.texte;
line.appendChild(spH); line.appendChild(stA); line.appendChild(spR); line.appendChild(spT);
msgListDiv.appendChild(line);
});
}
msgListDiv.scrollTop = msgListDiv.scrollHeight;
}
// =========================================================
// SPHÉRIER DE BANDE (100 000 PTS RESSOURCES = 1 PB | NIV 20 MAX | COÛT = NIV * 2)
// =========================================================
const TAUX_DON_BANDE = { nourriture: 1, eau: 1, metaux: 3, carburant: 5, metauxRares: 7 };
const SEUIL_POINTS_PB = 100000;
const MAX_NIV_SPHERIER = 20;
function getCatalogueNoeudsSpherier() {
const def = (typeof createDefaultGameState === "function") ? createDefaultGameState() : { batimentsCivils: [], batimentsMilitaires: [], recherches: [], unitesSol: [], vehicules: [], defenses: [] };
const noeuds = [
{ id: "noyau_bande", nom: "Niveau de Bande (Noyau)", cat: "noyau", parent: null, desc: "+1 % Prod & Cap. ressources + +1 % Stats armée/défenses / niv | Débloque le plafond max des autres nœuds" },
{ id: "pilier_civil", nom: "Branche Civile", cat: "pilier", parent: "noyau_bande", desc: "+1 % Production & Capacité de stockage de toutes les ressources / niv" },
{ id: "pilier_militaire", nom: "Branche Militaire", cat: "pilier", parent: "noyau_bande", desc: "+1 % Attaque, Défense & Vitesse de toute l'armée et défenses / niv" }
];
(def.batimentsCivils || []).forEach(function(b) {
const baseId = "civ_bat_" + b.id;
noeuds.push({ id: baseId, nom: b.nom, cat: "element_civil", itemId: b.id, parent: "pilier_civil", desc: "-1 % temps de construction (" + b.nom + ") / niv" });
noeuds.push({ id: baseId + "_cout", nom: b.nom + " — Coût", cat: "spec_cout", itemId: b.id, parent: baseId, desc: "-1,5 % coût en ressources (" + b.nom + ") / niv" });
noeuds.push({ id: baseId + "_effet", nom: b.nom + " — Effet", cat: "spec_effet", itemId: b.id, parent: baseId, desc: "+2 % rendement/effet (" + b.nom + ") / niv" });
});
(def.recherches || []).forEach(function(r) {
const estMil = ["rech_chaine", "rech_engage", "rech_travail", "rech_muscu", "rech_tir", "rech_athletisme", "rech_blindage", "rech_munitions", "rech_salle_mun", "rech_cap_militaire"].indexOf(r.id) !== -1;
const parentPil = estMil ? "pilier_militaire" : "pilier_civil";
const baseId = (estMil ? "mil_rech_" : "civ_rech_") + r.id;
noeuds.push({ id: baseId, nom: "Rech. " + r.nom, cat: estMil ? "element_mil" : "element_civil", itemId: r.id, parent: parentPil, desc: "-1 % temps de recherche (" + r.nom + ") / niv" });
noeuds.push({ id: baseId + "_cout", nom: r.nom + " — Coût", cat: "spec_cout", itemId: r.id, parent: baseId, desc: "-1,5 % coût de recherche (" + r.nom + ") / niv" });
noeuds.push({ id: baseId + "_effet", nom: r.nom + " — Bonus", cat: "spec_effet", itemId: r.id, parent: baseId, desc: "+1,5 % efficacité (" + r.nom + ") / niv" });
});
(def.batimentsMilitaires || []).forEach(function(b) {
const baseId = "mil_bat_" + b.id;
noeuds.push({ id: baseId, nom: b.nom, cat: "element_mil", itemId: b.id, parent: "pilier_militaire", desc: "-1 % temps de construction (" + b.nom + ") / niv" });
noeuds.push({ id: baseId + "_cout", nom: b.nom + " — Coût", cat: "spec_cout", itemId: b.id, parent: baseId, desc: "-1,5 % coût en ressources (" + b.nom + ") / niv" });
noeuds.push({ id: baseId + "_effet", nom: b.nom + " — Effet", cat: "spec_effet", itemId: b.id, parent: baseId, desc: "+2 % capacité/effet (" + b.nom + ") / niv" });
});
(def.unitesSol || []).concat(def.vehicules || [], def.defenses || []).forEach(function(u) {
const baseId = "mil_unit_" + u.id;
noeuds.push({ id: baseId, nom: u.nom, cat: "element_mil", itemId: u.id, parent: "pilier_militaire", desc: "-1 % temps de production (" + u.nom + ") / niv" });
noeuds.push({ id: baseId + "_cout", nom: u.nom + " — Coût", cat: "spec_cout", itemId: u.id, parent: baseId, desc: "-1,5 % coût en ressources (" + u.nom + ") / niv" });
noeuds.push({ id: baseId + "_effet", nom: u.nom + " — Stats", cat: "spec_effet", itemId: u.id, parent: baseId, desc: "+1,5 % Attaque, Défense & Vitesse (" + u.nom + ") / niv" });
});
return noeuds;
}
function getBonusSpherierBande(typeBonus, itemId) {
    const b = getMaBandeObj();
    if (!b || !b.spherier || !b.spherier.niveaux) return 0;
    const nivs = b.spherier.niveaux;
    const nivNoyau = nivs["noyau_bande"] || 0;
    if (typeBonus === "civil_global") return nivNoyau + (nivs["pilier_civil"] || 0);
    if (typeBonus === "mil_global") return nivNoyau + (nivs["pilier_militaire"] || 0);
    if (typeBonus === "elem_cout" && itemId) {
        const n = (nivs["civ_bat_" + itemId + "_cout"] || 0) +
                  (nivs["mil_bat_" + itemId + "_cout"] || 0) +
                  (nivs["civ_rech_" + itemId + "_cout"] || 0) +
                  (nivs["mil_rech_" + itemId + "_cout"] || 0) +
                  (nivs["mil_unit_" + itemId + "_cout"] || 0);
        return n * 1.5;
    }
    if (typeBonus === "elem_effet" && itemId) {
        const n = (nivs["civ_bat_" + itemId + "_effet"] || 0) +
                  (nivs["mil_bat_" + itemId + "_effet"] || 0) +
                  (nivs["civ_rech_" + itemId + "_effet"] || 0) +
                  (nivs["mil_rech_" + itemId + "_effet"] || 0) +
                  (nivs["mil_unit_" + itemId + "_effet"] || 0);
        return n * 1.5;
    }
    if (typeBonus === "elem_temps" && itemId) {
        return (nivs["civ_bat_" + itemId] || 0) +
               (nivs["mil_bat_" + itemId] || 0) +
               (nivs["civ_rech_" + itemId] || 0) +
               (nivs["mil_rech_" + itemId] || 0) +
               (nivs["mil_unit_" + itemId] || 0);
    }
    return 0;
}
async function faireDonationBande() {
const b = getMaBandeObj();
if (!b) return;
const ctx = getActiveQuartierContext();
if (!ctx) return;
const dons = {};
let totalPointsRes = 0;
["nourriture", "eau", "metaux", "metauxRares", "carburant"].forEach(function(rk) {
const inp = document.getElementById("don-bande-" + rk);
const q = Math.max(0, Math.min(Math.floor(ctx.ressources[rk] || 0), parseInt(inp ? inp.value : "0", 10) || 0));
dons[rk] = q;
totalPointsRes += q * TAUX_DON_BANDE[rk];
});
if (totalPointsRes <= 0) { alert("Entrez au moins une quantité de ressource à donner !"); return; }
["nourriture", "eau", "metaux", "metauxRares", "carburant"].forEach(function(rk) {
ctx.ressources[rk] -= dons[rk];
});
const bandes = getAllBandes();
const cible = bandes[b.id];
const sph = getSpherierDataBande(cible);
const monMail = (currentAccountEmail || "").trim().toLowerCase();
const cumulPoints = (sph.restePointsRes || 0) + totalPointsRes;
const nouveauxPB = Math.floor(cumulPoints / SEUIL_POINTS_PB);
sph.restePointsRes = cumulPoints % SEUIL_POINTS_PB;
sph.pointsDispo = (sph.pointsDispo || 0) + nouveauxPB;
if (!sph.donsMembres[monMail]) sph.donsMembres[monMail] = { pseudo: gameState.joueur.pseudo, points: 0 };
sph.donsMembres[monMail].pseudo = gameState.joueur.pseudo;
sph.donsMembres[monMail].points += totalPointsRes;
saveAllBandes(bandes);
if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
try {
delete cloudDernierPush["survie2100_bandes"];
await cloudPushRow("survie2100_bandes", bandes);
} catch (e) {}
}
saveCurrentPlayerState();
updateUI();
renderBandeSection(true);
alert("🎁 Donation enregistrée : +" + totalPointsRes.toLocaleString("fr-FR") + " pts de ressources" + (nouveauxPB > 0 ? (" -> +" + nouveauxPB + " Point(s) de Bande (PB) généré(s) !") : (" (Cumul : " + sph.restePointsRes.toLocaleString("fr-FR") + " / 100 000 pts pour le prochain PB)")));
}
async function ameliorerNoeudSpherier(nodeId) {
    const b = getMaBandeObj();
    const perms = getMesPermissionsBande();
    if (!b || !perms || !perms.construire) {
        alert("Seul le Chef de Bande (ou un rang ayant le droit Sphérier/Repaire) peut dépenser les Points de Bande !");
        return;
    }
    const catalogue = getCatalogueNoeudsSpherier();
    const node = catalogue.find(function(n) { return n.id === nodeId; });
    if (!node) return;

    const bandes = getAllBandes();
    const cible = bandes[b.id];
    const sph = getSpherierDataBande(cible);
    const nivActuel = sph.niveaux[nodeId] || 0;
    const nivNoyau = sph.niveaux["noyau_bande"] || 0;

    if (nivActuel >= MAX_NIV_SPHERIER) { alert("Ce point est déjà au niveau maximum (Niv. 20) !"); return; }
    if (node.parent) {
        const nivParent = sph.niveaux[node.parent] || 0;
        if (nivParent <= 0) { alert("Vous devez d'abord débloquer le point précédent !"); return; }
        if (nivActuel + 1 > nivNoyau) { alert("Vous devez d'abord augmenter le Niveau de Bande (Noyau central) au niveau " + (nivActuel + 1) + " !"); return; }
    }

    const coutPB = (nivActuel + 1) * 2;
    if ((sph.pointsDispo || 0) < coutPB) {
        alert("Points de Bande insuffisants (" + coutPB + " PB requis, " + (sph.pointsDispo || 0) + " PB disponibles) !");
        return;
    }

    sph.pointsDispo -= coutPB;
    sph.niveaux[nodeId] = nivActuel + 1;

    saveAllBandes(bandes);
    if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
        try {
            delete cloudDernierPush["survie2100_bandes"];
            await cloudPushRow("survie2100_bandes", bandes);
        } catch (e) {}
    }
    renderBandeSection(true);
    updateUI();
}

const CATALOGUE_BATIMENTS_BANDE = [
    {
        id: "centre_recherche",
        nom: "Centre de Recherche Collectif",
        image: "assets/images/bande_centre_recherche.png",
        desc: "Permet de programmer +1 recherche supplémentaire en file d'attente par niveau (jusqu'à 21 recherches enchaînées).",
        effetFn: function(niv) { return niv === 0 ? "1 recherche à la fois" : ("File de " + (1 + niv) + " recherches consécutives"); },
        coutBase: { nourriture: 10000, eau: 10000, metaux: 25000, metauxRares: 6000, carburant: 4000 }
    },
    {
        id: "chantier_logistique",
        nom: "Chantier Logistique de Bande",
        image: "assets/images/bande_chantier_logistique.png",
        desc: "Augmente de +1 par niveau le nombre de constructions de bâtiments réalisables en simultané.",
        effetFn: function(niv) { return "+" + niv + " construction(s) simultanée(s) supplémentaire(s)"; },
        coutBase: { nourriture: 10000, eau: 10000, metaux: 30000, metauxRares: 7500, carburant: 5000 }
    },
    {
        id: "hangar_dirigeable",
        nom: "Hangar à Dirigeables",
        image: "assets/images/bande_hangar_dirigeable.png",
        desc: "Débloque la construction du Zeppelin blindé (transport 500 unités, fret 50 000) au Niv. 1 et accélère son assemblage de 2 % / niv.",
        effetFn: function(niv) { return niv === 0 ? "Verrouillé (Débloque le Zeppelin au Niv. 1)" : ("Zeppelin débloqué | Vitesse assemblage +" + (niv * 2) + " %"); },
        coutBase: { nourriture: 12000, eau: 12000, metaux: 35000, metauxRares: 9000, carburant: 8000 }
    },
    {
        id: "cachette_souterraine",
        nom: "Cachette Souterraine (Par colonie)",
        image: "assets/images/bande_cachette_souterraine.png",
        desc: "Protège et masque vos ressources contre l'espionnage et le pillage sur ce quartier : 6 % au Niv. 1, +1 %/niv jusqu'à 25 % au Niv. 20.",
        effetFn: function(niv) { const pct = niv === 0 ? 0 : Math.min(25, 5 + niv); return pct + " % des ressources cachées & protégées sur ce quartier"; },
        coutBase: { nourriture: 10000, eau: 10000, metaux: 20000, metauxRares: 5000, carburant: 3000 }
    }
];

function getBatimentBandeNiveau(batId, zoneIdOpt) {
    if (!gameState || !gameState.bande) return 0;
    if (batId === "cachette_souterraine") {
        const ctx = (zoneIdOpt && zoneIdOpt !== "main")
            ? ((gameState.colonies || new Array()).find(function(c) { return c.id === zoneIdOpt; }) || gameState)
            : (zoneIdOpt === "main" ? gameState : getActiveQuartierContext());
        if (!ctx || !ctx.batimentsBandePersonnels) return 0;
        return Math.min(20, Number(ctx.batimentsBandePersonnels.cachette_souterraine) || 0);
    }
    if (!gameState.batimentsBandePersonnels) return 0;
    return Math.min(20, Number(gameState.batimentsBandePersonnels[batId]) || 0);
}

function getCoutBatimentBande(defBat, nivActuel) {
    const mult = Math.pow(2.5, nivActuel);
    return {
        nourriture: Math.round(defBat.coutBase.nourriture * mult),
        eau: Math.round(defBat.coutBase.eau * mult),
        metaux: Math.round(defBat.coutBase.metaux * mult),
        metauxRares: Math.round(defBat.coutBase.metauxRares * mult),
        carburant: Math.round(defBat.coutBase.carburant * mult)
    };
}

function getTempsRestantCooldownBatimentBande() {
    if (!gameState || !gameState.dernierUpgradeBatimentBandeMs) return 0;
    const nowSrv = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    const reste = (gameState.dernierUpgradeBatimentBandeMs + 24 * 3600 * 1000) - nowSrv;
    return Math.max(0, reste);
}

function ameliorerBatimentPersonnelBande(batId) {
    if (!gameState || !gameState.bande) { alert("Vous devez faire partie d'une Bande !"); return; }
    const defBat = CATALOGUE_BATIMENTS_BANDE.find(function(b) { return b.id === batId; });
    if (!defBat) return;

    const resteMs = getTempsRestantCooldownBatimentBande();
    if (resteMs > 0) {
        alert("Limite quotidienne atteinte : 1 seule amélioration de bâtiment de Bande par jour (prochaine dans " + formatDureeSecondes(Math.ceil(resteMs / 1000)) + ").");
        return;
    }

    const nivActuel = getBatimentBandeNiveau(batId);
    if (nivActuel >= 20) { alert("Niveau maximum (Niv. 20) atteint !"); return; }

    const ctx = getActiveQuartierContext();
    const cout = getCoutBatimentBande(defBat, nivActuel);
    if (ctx.ressources.nourriture < cout.nourriture || ctx.ressources.eau < cout.eau || ctx.ressources.metaux < cout.metaux || ctx.ressources.metauxRares < cout.metauxRares || ctx.ressources.carburant < cout.carburant) {
        alert("Ressources insuffisantes sur ce quartier pour cette amélioration titanesque !");
        return;
    }

    ctx.ressources.nourriture -= cout.nourriture;
    ctx.ressources.eau -= cout.eau;
    ctx.ressources.metaux -= cout.metaux;
    ctx.ressources.metauxRares -= cout.metauxRares;
    ctx.ressources.carburant -= cout.carburant;

    if (batId === "cachette_souterraine") {
        if (!ctx.batimentsBandePersonnels) ctx.batimentsBandePersonnels = new Object();
        ctx.batimentsBandePersonnels.cachette_souterraine = nivActuel + 1;
    } else {
        if (!gameState.batimentsBandePersonnels) gameState.batimentsBandePersonnels = new Object();
        gameState.batimentsBandePersonnels[batId] = nivActuel + 1;
    }

    gameState.dernierUpgradeBatimentBandeMs = (typeof getServerNow === "function") ? getServerNow() : Date.now();
    saveCurrentPlayerState();
    renderTout();
    alert("🏗️ " + defBat.nom + " amélioré au Niveau " + (nivActuel + 1) + " !");
}

function getCleSemaineActuelle() {
    const d = new Date();
    const day = d.getDay() || 7;
    d.setDate(d.getDate() + 4 - day);
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return d.getFullYear() + "-W" + weekNo;
}

function getStatsBossAraignee(niveau) {
    const n = Math.max(1, niveau || 1);
    const mult = Math.pow(1.45, n - 1);
    return {
        niveau: n,
        hpMax: Math.round(1200 * mult),
        attaque: Math.round(900 * mult),
        vitesse: 165,
        cadence: 4
    };
}

function getBossAraigneeBande(bandeObj) {
    if (!bandeObj) return null;
    if (!bandeObj.bossAraignee || typeof bandeObj.bossAraignee !== "object") {
        const st1 = getStatsBossAraignee(1);
        bandeObj.bossAraignee = {
            niveau: 1,
            hpActuels: st1.hpMax,
            hpMax: st1.hpMax,
            attaque: st1.attaque,
            vitesse: st1.vitesse,
            cadence: st1.cadence,
            maxNiveauTue: 0,
            degatsMembres: new Array()
        };
    }
    return bandeObj.bossAraignee;
}

function aDejaCombattuBossCetteSemaine(bandeId) {
    if (!gameState) return false;
    const sem = getCleSemaineActuelle();
    if (gameState.dernierBossHebdoSemaine === sem) return true;
    if (gameState.bossBandeHebdo && bandeId && gameState.bossBandeHebdo[bandeId] === sem) return true;
    return false;
}

async function attaquerBossAraigneeBande() {
    const b = getMaBandeObj();
    if (!b) return;
    if (aDejaCombattuBossCetteSemaine(b.id)) {
        alert("Vous avez déjà mené votre assaut hebdomadaire contre l'Araignée Mécanique cette semaine !");
        return;
    }

    const ctx = getActiveQuartierContext();
    const atkForce = [];
    const bonusAtkInf = 1 + getRechLevel("rech_tir") * 0.1;
    const bonusDefInf = 1 + getRechLevel("rech_muscu") * 0.1;
    const bonusAtkVeh = 1 + getRechLevel("rech_munitions") * 0.1;
    const bonusDefVeh = 1 + getRechLevel("rech_blindage") * 0.1;
    const bonusBandeMil = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("mil_global") : 0;

    (ctx.unitesSol || []).forEach(function(u) {
        if (u.id === "espion" || u.quantite <= 0) return;
        const inp = document.getElementById("boss-unit-qty-" + u.id);
        const q = Math.max(0, Math.min(u.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            const bonusElem = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("elem_effet", u.id) : 0;
            const multS = 1 + (bonusBandeMil + bonusElem) / 100;
            atkForce.push({ id: u.id, nom: u.nom, type: "inf", qty: q, atk: u.attaque * bonusAtkInf * multS, def: (u.defence || 10) * bonusDefInf * multS, refObj: u });
        }
    });
    (ctx.vehicules || []).forEach(function(v) {
        if (v.quantite <= 0 || v.id === "convoi_exceptionnel") return;
        const inp = document.getElementById("boss-unit-qty-" + v.id);
        const q = Math.max(0, Math.min(v.quantite, parseInt(inp ? inp.value : "0", 10) || 0));
        if (q > 0) {
            const bonusElem = (typeof getBonusSpherierBande === "function") ? getBonusSpherierBande("elem_effet", v.id) : 0;
            const multS = 1 + (bonusBandeMil + bonusElem) / 100;
            atkForce.push({ id: v.id, nom: v.nom, type: "veh", qty: q, atk: v.attaque * bonusAtkVeh * multS, def: (v.defence || 20) * bonusDefVeh * multS, refObj: v });
        }
    });

    if (atkForce.length === 0) {
        alert("Sélectionnez au moins 1 unité ou véhicule à envoyer contre l'Araignée Mécanique !");
        return;
    }
const bandes = getAllBandes();
const cibleBande = bandes[b.id];
const boss = getBossAraigneeBande(cibleBande);
const monMail = (currentAccountEmail || "").trim().toLowerCase();
let degatsTotauxJoueur = 0;
let tour = 0;
const journal = new Array();
journal.push("=== COMBAT CONTRE L'ARAIGNÉE MÉCANIQUE (NIV. " + boss.niveau + ") ===");
journal.push("PV initiaux du Boss : " + boss.hpActuels.toLocaleString("fr-FR") + " / " + boss.hpMax.toLocaleString("fr-FR"));
while (tour < 20 && boss.hpActuels > 0 && atkForce.some(function(u) { return u.qty > 0; })) {
tour++;
journal.push("\n--- TOUR " + tour + " ---");
for (let c = 0; c < boss.cadence; c++) {
const cibles = atkForce.filter(function(u) { return u.qty > 0; });
if (cibles.length === 0) break;
const cible = cibles[Math.floor(Math.random() * cibles.length)];
const dmgBoss = Math.round(boss.attaque / boss.cadence);
cible.poolDegats = (cible.poolDegats || 0) + dmgBoss;
const morts = Math.min(cible.qty, Math.floor(cible.poolDegats / Math.max(1, cible.def)));
if (morts > 0) {
cible.qty -= morts;
cible.poolDegats = Math.max(0, cible.poolDegats - morts * cible.def);
}
journal.push("[BOSS] Araignée Niv." + boss.niveau + " frappe " + cible.nom + " -> " + dmgBoss + " dégâts" + (morts > 0 ? (" (-" + morts + " éliminé(s), reste " + cible.qty + ")") : ""));
}
atkForce.forEach(function(u) {
if (u.qty <= 0 || boss.hpActuels <= 0) return;
const dmgJoueur = Math.round(u.atk * u.qty);
boss.hpActuels = Math.max(0, boss.hpActuels - dmgJoueur);
degatsTotauxJoueur += dmgJoueur;
journal.push("[ATK] " + u.qty + "x " + u.nom + " inflige " + dmgJoueur.toLocaleString("fr-FR") + " dégâts (PV Boss : " + boss.hpActuels.toLocaleString("fr-FR") + ")");
});
}
atkForce.forEach(function(u) {
if (u.refObj) u.refObj.quantite = Math.max(0, u.qty);
});
if (!Array.isArray(boss.degatsMembres)) boss.degatsMembres = new Array();
let entryMem = boss.degatsMembres.find(function(x) { return (x.email || "").trim().toLowerCase() === monMail; });
if (!entryMem) {
entryMem = { email: monMail, pseudo: gameState.joueur.pseudo, degats: 0 };
boss.degatsMembres.push(entryMem);
}
entryMem.pseudo = gameState.joueur.pseudo;
entryMem.degats += degatsTotauxJoueur;
const cleSemaine = getCleSemaineActuelle();
if (!gameState.bossBandeHebdo) gameState.bossBandeHebdo = new Object();
gameState.bossBandeHebdo[b.id] = cleSemaine;
gameState.dernierBossHebdoSemaine = cleSemaine;
const niveauVaincu = boss.niveau;
const recompenseChaque = 10000 * niveauVaincu;
let estTue = false;
if (boss.hpActuels <= 0) {
estTue = true;
boss.maxNiveauTue = Math.max(boss.maxNiveauTue || 0, niveauVaincu);
const nextNiv = niveauVaincu + 1;
const statsNext = getStatsBossAraignee(nextNiv);
boss.niveau = nextNiv;
boss.hpMax = statsNext.hpMax;
boss.hpActuels = statsNext.hpMax;
boss.attaque = statsNext.attaque;
boss.vitesse = statsNext.vitesse;
boss.cadence = statsNext.cadence;
journal.push("\n🏆 VICTOIRE ! L'Araignée Mécanique Niv. " + niveauVaincu + " est détruite !");
journal.push("🎁 Chaque membre de la Bande reçoit +" + recompenseChaque.toLocaleString("fr-FR") + " de chaque ressource sur sa colonie principale !");
["nourriture", "eau", "metaux", "metauxRares", "carburant"].forEach(function(rk) {
gameState.ressources[rk] = (gameState.ressources[rk] || 0) + recompenseChaque;
});
if (typeof cloudPosterCourrierDirect === "function") {
(cibleBande.membres || new Array()).forEach(function(m) {
const mNorm = (m.email || "").trim().toLowerCase();
if (!mNorm || mNorm === monMail) return;
cloudPosterCourrierDirect(mNorm, {
id: "boss_kill_" + Date.now() + "_" + mNorm,
categorie: "rapport",
sousType: "boss_reward",
rewardQty: recompenseChaque,
expediteur: "Commandement de Bande [" + b.tag + "]",
sujet: "🕷️ Araignée Mécanique Niv. " + niveauVaincu + " vaincue ! (+" + recompenseChaque.toLocaleString("fr-FR") + " res.)",
contenu: gameState.joueur.pseudo + " a vaincu l'Araignée Mécanique Niv. " + niveauVaincu + " !\n\n🎁 Récompense créditée sur votre colonie principale : +" + recompenseChaque.toLocaleString("fr-FR") + " de chaque ressource !",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
});
}
} else {
journal.push("\n⚔️ FIN DES 20 TOURS : Dégâts infligés : " + degatsTotauxJoueur.toLocaleString("fr-FR") + " | PV restants du Boss : " + boss.hpActuels.toLocaleString("fr-FR"));
}
saveAllBandes(bandes);
if (typeof cloudEstConfigure === "function" && cloudEstConfigure()) {
try {
delete cloudDernierPush["survie2100_bandes"];
await cloudPushRow("survie2100_bandes", bandes);
} catch (e) {}
}
if (typeof ajouterRapportCourrier === "function") {
ajouterRapportCourrier("🕷️ Boss de Bande : Araignée Niv. " + niveauVaincu, journal.join("\n"));
}
saveCurrentPlayerState();
renderTout();
alert(estTue
? ("🏆 Araignée Mécanique Niv. " + niveauVaincu + " détruite ! +" + recompenseChaque.toLocaleString("fr-FR") + " de chaque ressource crédités sur votre colonie principale !")
: ("⚔️ Combat terminé ! Dégâts infligés : " + degatsTotauxJoueur.toLocaleString("fr-FR") + ". PV restants du Boss : " + boss.hpActuels.toLocaleString("fr-FR") + "."));
}
function renderBandeSection(forcerRebuilt) {
const root = document.getElementById("bande-dynamic-root");
if (!root) return;
if (forcerRebuilt !== true && root.children.length > 0 && activeBandeMainTab === "general" && document.getElementById("bande-chat-messages")) {
actualiserListeMessagesTchatBande();
return;
}
root.innerHTML = "";
function mk(tag, styleStr, textVal) {
const el = document.createElement(tag);
if (styleStr) el.style.cssText = styleStr;
if (textVal !== undefined && textVal !== null) el.textContent = textVal;
return el;
}
const maBande = getMaBandeObj();
const toutesBandes = getAllBandes();
if (!maBande) {
const header = mk("div", ""); header.className = "section-header";
header.style.cssText = "background-image:linear-gradient(rgba(12,10,9,0.75),rgba(12,10,9,0.88)),url('assets/images/bande_repaire_bg.png');background-size:cover;background-position:center;border-radius:10px;padding:16px;";
header.appendChild(mk("h2", "", "Fonder votre Bande (Alliance 2100)"));
header.appendChild(mk("p", "", "Taxe commerciale interne : 5 % | Accès au Sphérier, Bâtiments de Bande & Boss Hebdomadaire"));
root.appendChild(header);
const box = mk("div", "max-width:780px;"); box.className = "logistics-summary";
box.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "1. Identité & Créateur de Blason"));
const grid = mk("div", "display:grid;grid-template-columns:160px 1fr;gap:18px;align-items:center;");
const prevCol = mk("div", "text-align:center;background:#141210;padding:12px;border-radius:10px;border:1px solid #57534e;");
const prevDiv = mk("div", ""); prevDiv.id = "blason-preview-container";
prevDiv.innerHTML = genererBlasonSVG(null, 120);
prevCol.appendChild(prevDiv);
prevCol.appendChild(mk("span", "font-size:0.8rem;color:#a8a29e;", "Aperçu du Blason"));
grid.appendChild(prevCol);
const formCol = mk("div", "display:flex;flex-direction:column;gap:8px;");
formCol.appendChild(mk("label", "", "Nom de la Bande :"));
const inpNom = mk("input", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
inpNom.type = "text"; inpNom.id = "bande-create-nom"; inpNom.placeholder = "Ex: Les Seigneurs de la Rouille"; inpNom.maxLength = 30;
formCol.appendChild(inpNom);
formCol.appendChild(mk("label", "", "Abréviation / Tag (2 à 5 lettres) :"));
const inpTag = mk("input", "padding:8px;background:#1c1917;color:#fbbf24;border:1px solid #57534e;border-radius:6px;text-transform:uppercase;");
inpTag.type = "text"; inpTag.id = "bande-create-tag"; inpTag.placeholder = "Ex: ROUIL"; inpTag.maxLength = 5;
formCol.appendChild(inpTag);
const rowSel = mk("div", "display:grid;grid-template-columns:1fr 1fr;gap:8px;");
const dForme = mk("div", "");
dForme.appendChild(mk("label", "", "Forme du blason :"));
const selForme = mk("select", "width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
selForme.id = "blason-forme"; selForme.onchange = updateBlasonCreatorPreview;
[{ val: "ecu", txt: "Écu blindé" }, { val: "rond", txt: "Bouclier rond" }, { val: "hexagone", txt: "Hexagone" }, { val: "losange", txt: "Losange" }, { val: "fanion", txt: "Fanion" }].forEach(function(item) {
const opt = mk("option", "", item.txt); opt.value = item.val; selForme.appendChild(opt);
});
dForme.appendChild(selForme);
const dIcone = mk("div", "");
dIcone.appendChild(mk("label", "", "Emblème intérieur :"));
const selIcone = mk("select", "width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
selIcone.id = "blason-icone"; selIcone.onchange = updateBlasonCreatorPreview;
[{ val: "crane", txt: "Crâne" }, { val: "eclair", txt: "Éclair" }, { val: "engrenage", txt: "Roue dentée" }, { val: "epees", txt: "Épées croisées" }, { val: "flamme", txt: "Flamme" }, { val: "radiation", txt: "Radiation" }, { val: "couronne", txt: "Couronne" }, { val: "coeur", txt: "Cœur" }, { val: "licorne", txt: "Tête de licorne" }].forEach(function(item) {
const opt = mk("option", "", item.txt); opt.value = item.val; selIcone.appendChild(opt);
});
dIcone.appendChild(selIcone);
rowSel.appendChild(dForme); rowSel.appendChild(dIcone);
formCol.appendChild(rowSel);
const rowColors = mk("div", "display:flex;gap:12px;align-items:center;margin-top:4px;");
[{ label: "Fond : ", id: "blason-bg-color", def: "#78350f" }, { label: "Bordure : ", id: "blason-border-color", def: "#f59e0b" }, { label: "Emblème : ", id: "blason-icon-color", def: "#fbbf24" }].forEach(function(col) {
const lbl = mk("label", "", col.label);
const inpC = mk("input", ""); inpC.type = "color"; inpC.id = col.id; inpC.value = col.def; inpC.oninput = updateBlasonCreatorPreview;
lbl.appendChild(inpC); rowColors.appendChild(lbl);
});
formCol.appendChild(rowColors);
grid.appendChild(formCol);
box.appendChild(grid);
box.appendChild(mk("label", "margin-top:8px;", "Description de la Bande :"));
const txtDesc = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtDesc.id = "bande-create-desc"; txtDesc.rows = 3;
box.appendChild(txtDesc);
const btnCreate = mk("button", "", "Fonder la Bande");
btnCreate.type = "button"; btnCreate.className = "start-game-btn"; btnCreate.onclick = creerNouvelleBande;
box.appendChild(btnCreate);
root.appendChild(box);
return;
}
const perms = getMesPermissionsBande() || { estChef: false, rangNom: "Membre", inviter: false, exclure: false, description: false, gererRangs: false, construire: false, guerre: false, msgCollectif: false, tchat: true };
const header = mk("div", ""); header.className = "section-header";
const leftH = mk("div", "display:flex;align-items:center;gap:14px;");
const blasonWrap = mk("div", ""); blasonWrap.innerHTML = genererBlasonSVG(maBande.blason, 72);
const titleWrap = mk("div", "");
titleWrap.appendChild(mk("h2", "", maBande.nom + " [" + maBande.tag + "]"));
titleWrap.appendChild(mk("p", "", "Votre rang : " + perms.rangNom + " | Taxe interne : 5 % | Points de Bande : " + ((maBande.spherier && maBande.spherier.pointsDispo) || 0) + " PB"));
leftH.appendChild(blasonWrap); leftH.appendChild(titleWrap);
const btnLeave = mk("button", "padding:8px 14px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:6px;font-weight:bold;cursor:pointer;", perms.estChef ? "Dissoudre la Bande" : "Quitter la Bande");
btnLeave.type = "button"; btnLeave.onclick = quitterOuDissoudreBande;
header.appendChild(leftH); header.appendChild(btnLeave);
root.appendChild(header);
const navTabs = mk("div", "max-width:960px;margin-bottom:16px;"); navTabs.className = "auth-tabs";
[
["general", "🏛️ Membres, Rangs & Tchat"],
["spherier", "🌌 Sphérier & Donations (PB)"],
["batiments", "🏗️ Bâtiments de Bande"],
["boss", "🕷️ Boss : Araignée Mécanique"]
].forEach(function(t) {
const b = mk("button", "", t[1]);
b.type = "button";
b.className = (activeBandeMainTab === t[0]) ? "auth-tab active" : "auth-tab";
b.onclick = function() { switchBandeMainTab(t[0]); };
navTabs.appendChild(b);
});
root.appendChild(navTabs);
if (activeBandeMainTab === "spherier") {
const sph = getSpherierDataBande(maBande);
const ctx = getActiveQuartierContext();
const sphWrap = mk("div", "background-image:linear-gradient(rgba(12,10,9,0.82),rgba(12,10,9,0.88)),url('assets/images/bande_spherier_bg.png');background-size:cover;background-position:center;border-radius:12px;padding:16px;border:1px solid #d97706;");
const donBox = mk("div", "margin-bottom:16px;border-color:#4ade80;"); donBox.className = "logistics-summary";
donBox.appendChild(mk("h3", "color:#4ade80;", "🎁 Trésorerie & Donations de Ressources (100 000 pts = 1 Point de Bande)"));
donBox.appendChild(mk("p", "font-size:0.86rem;color:#d6d3d1;", "Taux : Nourriture = 1 pt | Eau = 1 pt | Métaux = 3 pts | Carburant = 5 pts | Métaux rares = 7 pts — Points de Bande disponibles : " + (sph.pointsDispo || 0) + " PB (Progression vers prochain PB : " + (sph.restePointsRes || 0).toLocaleString("fr-FR") + " / 100 000 pts)"));
const donGrid = mk("div", "display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:8px 0;");
[["nourriture", "Nourriture (×1)"], ["eau", "Eau (×1)"], ["metaux", "Métaux (×3)"], ["carburant", "Carburant (×5)"], ["metauxRares", "Métaux rares (×7)"]].forEach(function(r) {
const d = mk("div", "background:#141210;padding:8px;border-radius:6px;border:1px solid #44403c;");
d.appendChild(mk("label", "font-size:0.8rem;color:#fbbf24;display:block;margin-bottom:4px;", r[1] + " (Dispo: " + Math.floor((ctx && ctx.ressources[r[0]]) || 0).toLocaleString("fr-FR") + ")"));
const inp = mk("input", "width:100%;padding:6px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;");
inp.type = "number"; inp.min = "0"; inp.value = "0"; inp.id = "don-bande-" + r[0];
d.appendChild(inp); donGrid.appendChild(d);
});
donBox.appendChild(donGrid);
const btnDon = mk("button", "width:auto;padding:8px 18px;", "💰 Donner ces ressources à la Bande");
btnDon.type = "button"; btnDon.className = "start-game-btn"; btnDon.onclick = faireDonationBande;
donBox.appendChild(btnDon);
sphWrap.appendChild(donBox);
const treeBox = mk("div", ""); treeBox.className = "logistics-summary";
const nivNoyau = sph.niveaux["noyau_bande"] || 0;
treeBox.appendChild(mk("h3", "color:#fbbf24;", "🌌 Sphérier de Bande — Noyau Central : Niv. " + nivNoyau + " / 20 (Coût d'amélioration : Niveau suivant × 2 PB)"));
treeBox.appendChild(mk("p", "font-size:0.84rem;color:#a8a29e;margin-bottom:10px;", perms.construire ? "✅ Vous avez l'autorisation de dépenser les Points de Bande." : "🔒 Lecture seule : seul le Chef ou un rang autorisé (Sphérier/Repaire) peut dépenser les PB."));
const catalogue = getCatalogueNoeudsSpherier();
const filterInp = mk("input", "width:100%;padding:8px;background:#141210;color:#fff;border:1px solid #57534e;border-radius:6px;margin-bottom:10px;");
filterInp.type = "text"; filterInp.placeholder = "🔍 Filtrer un nœud du sphérier (ex: Noyau, Civil, Militaire, Tomates, Tank, Zeppelin...)";
treeBox.appendChild(filterInp);
const nodesGrid = mk("div", "display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;max-height:560px;overflow-y:auto;padding:4px;");
function renderNodesList(filtreTxt) {
nodesGrid.innerHTML = "";
const q = (filtreTxt || "").trim().toLowerCase();
catalogue.forEach(function(n) {
if (q && n.nom.toLowerCase().indexOf(q) === -1 && n.desc.toLowerCase().indexOf(q) === -1) return;
const niv = sph.niveaux[n.id] || 0;
const nivPar = n.parent ? (sph.niveaux[n.parent] || 0) : 1;
const debloque = !n.parent || (nivPar > 0 && nivNoyau > 0);
const plafonneParNoyau = n.parent && (niv + 1 > nivNoyau);
const coutNext = (niv + 1) * 2;
const bord = niv > 0 ? "#4ade80" : (debloque ? "#f59e0b" : "#44403c");
const card = mk("div", "background:#141210;border:1px solid " + bord + ";border-radius:8px;padding:10px;display:flex;flex-direction:column;justify-content:space-between;");
const top = mk("div", "");
top.appendChild(mk("strong", "color:" + (n.cat === "noyau" ? "#fbbf24" : "#e7e5e4") + ";font-size:0.92rem;", n.nom + " (Niv. " + niv + " / 20)"));
top.appendChild(mk("p", "font-size:0.8rem;color:#a8a29e;margin:4px 0;", n.desc));
card.appendChild(top);
if (perms.construire) {
const btn = mk("button", "margin-top:6px;padding:6px 10px;border-radius:5px;border:none;font-weight:bold;cursor:pointer;font-size:0.82rem;");
if (niv >= 20) { btn.disabled = true; btn.style.background = "#44403c"; btn.style.color = "#a8a29e"; btn.textContent = "Niveau Max (20/20)"; }
else if (!debloque) { btn.disabled = true; btn.style.background = "#44403c"; btn.style.color = "#a8a29e"; btn.textContent = "Verrouillé (Parent requis)"; }
else if (plafonneParNoyau) { btn.disabled = true; btn.style.background = "#44403c"; btn.style.color = "#a8a29e"; btn.textContent = "Requiert Noyau Niv. " + (niv + 1); }
else {
btn.style.background = "#d97706"; btn.style.color = "#fff";
btn.textContent = "Améliorer Niv. " + (niv + 1) + " (" + coutNext + " PB)";
btn.onclick = function() { ameliorerNoeudSpherier(n.id); };
}
card.appendChild(btn);
}
nodesGrid.appendChild(card);
});
}
filterInp.oninput = function() { renderNodesList(filterInp.value); };
renderNodesList("");
treeBox.appendChild(nodesGrid);
sphWrap.appendChild(treeBox);
root.appendChild(sphWrap);
return;
}
if (activeBandeMainTab === "batiments") {
const resteCooldownMs = getTempsRestantCooldownBatimentBande();
const infoBox = mk("div", "margin-bottom:14px;border-color:#f59e0b;"); infoBox.className = "logistics-summary";
infoBox.appendChild(mk("h3", "color:#fbbf24;", "🏗️ Bâtiments Spécifiques de la Bande (Progression personnelle — Max 1 amélioration / 24h)"));
infoBox.appendChild(mk("p", "font-size:0.88rem;color:" + (resteCooldownMs > 0 ? "#f87171" : "#4ade80") + ";font-weight:bold;",
resteCooldownMs > 0
? ("⏳ Prochaine amélioration de bâtiment de Bande disponible dans : " + formatDureeSecondes(Math.ceil(resteCooldownMs / 1000)))
: "✅ Quota quotidien disponible : vous pouvez lancer 1 amélioration aujourd'hui !"));
root.appendChild(infoBox);
const gridBats = mk("div", ""); gridBats.className = "cards-grid";
CATALOGUE_BATIMENTS_BANDE.forEach(function(defBat) {
const niv = getBatimentBandeNiveau(defBat.id);
const cout = getCoutBatimentBande(defBat, niv);
const card = mk("div", ""); card.className = "card";
const top = mk("div", "");
const img = document.createElement("img");
img.src = defBat.image; img.alt = defBat.nom; img.className = "card-img";
img.onerror = function() { this.onerror = null; this.style.display = "none"; };
top.appendChild(img);
top.appendChild(mk("h3", "", defBat.nom + " (Niv. " + niv + " / 20)"));
top.appendChild(mk("p", "font-size:0.85rem;color:#d6d3d1;margin-bottom:6px;", defBat.desc));
const eff = mk("p", "", "Actuel : " + defBat.effetFn(niv) + (niv < 20 ? (" → Niv. " + (niv + 1) + " : " + defBat.effetFn(niv + 1)) : ""));
eff.className = "card-effect";
top.appendChild(eff);
card.appendChild(top);
const bot = mk("div", "");
const costDiv = mk("div", "", niv >= 20
? "Niveau maximum atteint (20/20)"
: ("Coût Niv. " + (niv + 1) + " : Nourr. " + cout.nourriture.toLocaleString("fr-FR") + " | Eau " + cout.eau.toLocaleString("fr-FR") + " | Métaux " + cout.metaux.toLocaleString("fr-FR") + " | Rares " + cout.metauxRares.toLocaleString("fr-FR") + " | Carb. " + cout.carburant.toLocaleString("fr-FR")));
costDiv.className = "card-costs";
bot.appendChild(costDiv);
const btn = mk("button", "", niv >= 20 ? "Niveau Max (20/20)" : (resteCooldownMs > 0 ? "Limite 1 / jour atteinte" : "Améliorer au Niv. " + (niv + 1)));
btn.type = "button";
if (niv >= 20 || resteCooldownMs > 0) { btn.className = "btn-locked"; btn.disabled = true; }
else { btn.onclick = function() { ameliorerBatimentPersonnelBande(defBat.id); }; }
bot.appendChild(btn);
card.appendChild(bot);
gridBats.appendChild(card);
});
root.appendChild(gridBats);
return;
}
if (activeBandeMainTab === "boss") {
const boss = getBossAraigneeBande(maBande);
const dejaFait = aDejaCombattuBossCetteSemaine(maBande.id);
const pctHp = Math.max(0, Math.min(100, Math.round((boss.hpActuels / Math.max(1, boss.hpMax)) * 100)));
const recompense = 10000 * boss.niveau;
const bossCard = mk("div", "border-color:#ef4444;"); bossCard.className = "logistics-summary";
const gridB = mk("div", "display:grid;grid-template-columns:260px 1fr;gap:18px;align-items:center;");
const imgB = document.createElement("img");
imgB.src = "assets/images/boss_araignee_mecanique.png";
imgB.alt = "Araignée Mécanique Géante";
imgB.style.cssText = "width:100%;border-radius:10px;border:2px solid #ef4444;";
imgB.onerror = function() { this.onerror = null; this.style.display = "none"; };
gridB.appendChild(imgB);
const infoB = mk("div", "");
infoB.appendChild(mk("h3", "color:#f87171;font-size:1.3rem;", "🕷️ Araignée Mécanique Géante — Niveau " + boss.niveau));
infoB.appendChild(mk("p", "color:#d6d3d1;font-size:0.9rem;margin:6px 0;", "Boss coopératif hebdomadaire : chaque membre peut l'attaquer 1 fois par semaine avec les troupes de son quartier actif. Ses PV ne se régénèrent jamais entre deux assauts !"));
infoB.appendChild(mk("p", "color:#fbbf24;font-weight:bold;", "Stats : Attaque " + boss.attaque.toLocaleString("fr-FR") + " | Vitesse " + boss.vitesse + " | Cadence " + boss.cadence + " tirs/tour | Record Bande : Niv. " + (boss.maxNiveauTue || 0)));
infoB.appendChild(mk("p", "color:#4ade80;font-weight:bold;margin:4px 0;", "🎁 Récompense à la destruction : +" + recompense.toLocaleString("fr-FR") + " de chacune des 5 ressources pour CHAQUE membre sur sa colonie principale !"));
const barOuter = mk("div", "background:#141210;border:1px solid #ef4444;border-radius:8px;overflow:hidden;margin:10px 0;height:24px;");
const barInner = mk("div", "width:" + pctHp + "%;background:linear-gradient(90deg,#991b1b,#ef4444);height:100%;color:#fff;font-weight:bold;font-size:0.82rem;text-align:center;line-height:24px;",
"PV : " + boss.hpActuels.toLocaleString("fr-FR") + " / " + boss.hpMax.toLocaleString("fr-FR") + " (" + pctHp + " %)");
barOuter.appendChild(barInner);
infoB.appendChild(barOuter);
if (!dejaFait) {
    const ctxBoss = getActiveQuartierContext();
    const dispoList = [];
    (ctxBoss.unitesSol || []).forEach(function(u) {
        if (u.id !== "espion" && u.quantite > 0) dispoList.push({ id: u.id, nom: u.nom, max: u.quantite });
    });
    (ctxBoss.vehicules || []).forEach(function(v) {
        if (v.id !== "convoi_exceptionnel" && v.quantite > 0) dispoList.push({ id: v.id, nom: v.nom, max: v.quantite });
    });

    const selBox = mk("div", "background:#141210;border:1px solid #57534e;border-radius:8px;padding:12px;margin:10px 0;");
    const headSel = mk("div", "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;");
    headSel.appendChild(mk("strong", "color:#fbbf24;font-size:0.92rem;", "🎯 Choisissez les forces à engager (Quartier actif) :"));
    const btnsQuick = mk("div", "display:flex;gap:6px;");
    const btnAll = mk("button", "padding:4px 10px;background:#292524;color:#fbbf24;border:1px solid #f59e0b;border-radius:4px;cursor:pointer;font-size:0.8rem;font-weight:bold;", "Tout sélectionner");
    btnAll.type = "button";
    btnAll.onclick = function() {
        dispoList.forEach(function(item) {
            const inp = document.getElementById("boss-unit-qty-" + item.id);
            if (inp) inp.value = String(item.max);
        });
    };
    const btnZero = mk("button", "padding:4px 10px;background:#292524;color:#a8a29e;border:1px solid #57534e;border-radius:4px;cursor:pointer;font-size:0.8rem;", "Remettre à 0");
    btnZero.type = "button";
    btnZero.onclick = function() {
        dispoList.forEach(function(item) {
            const inp = document.getElementById("boss-unit-qty-" + item.id);
            if (inp) inp.value = "0";
        });
    };
    btnsQuick.appendChild(btnAll);
    btnsQuick.appendChild(btnZero);
    headSel.appendChild(btnsQuick);
    selBox.appendChild(headSel);

    if (dispoList.length === 0) {
        selBox.appendChild(mk("p", "color:#f87171;font-size:0.86rem;margin:0;", "Aucune unité ni véhicule combatif disponible sur ce quartier."));
    } else {
        const uGrid = mk("div", "display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;");
        dispoList.forEach(function(item) {
            const row = mk("div", "background:#1c1917;border:1px solid #44403c;border-radius:6px;padding:6px 8px;");
            row.appendChild(mk("label", "display:block;font-size:0.8rem;color:#e7e5e4;margin-bottom:4px;", item.nom + " (Dispo: " + item.max + ")"));
            const inp = mk("input", "width:100%;padding:5px;background:#141210;color:#fbbf24;border:1px solid #57534e;border-radius:4px;font-weight:bold;");
            inp.type = "number";
            inp.min = "0";
            inp.max = String(item.max);
            inp.value = "0";
            inp.id = "boss-unit-qty-" + item.id;
            row.appendChild(inp);
            uGrid.appendChild(row);
        });
        selBox.appendChild(uGrid);
    }
    infoB.appendChild(selBox);
}

const btnAtkBoss = mk("button", "width:auto;padding:10px 20px;", dejaFait ? "✅ Assaut hebdomadaire déjà effectué cette semaine" : "⚔️ Lancer mon assaut hebdomadaire avec ces troupes");
btnAtkBoss.type = "button"; btnAtkBoss.className = "start-game-btn";
if (dejaFait) { btnAtkBoss.disabled = true; btnAtkBoss.style.background = "#44403c"; }
else { btnAtkBoss.onclick = attaquerBossAraigneeBande; }
infoB.appendChild(btnAtkBoss);
gridB.appendChild(infoB);
bossCard.appendChild(gridB);
root.appendChild(bossCard);
const rankBossBox = mk("div", "margin-top:14px;"); rankBossBox.className = "logistics-summary";
rankBossBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "🏆 Classement interne des dégâts infligés aux Araignées Mécaniques"));
const tbl = mk("table", ""); tbl.className = "galaxy-table";
const th = mk("thead", ""); const trh = mk("tr", "");
["Rang", "Membre", "Dégâts totaux infligés"].forEach(function(h) { trh.appendChild(mk("th", "", h)); });
th.appendChild(trh); tbl.appendChild(th);
const tb = mk("tbody", "");
const listeDegats = (boss.degatsMembres || new Array()).slice().sort(function(a, b) { return (b.degats || 0) - (a.degats || 0); });
if (listeDegats.length === 0) {
const trV = mk("tr", ""); const tdV = mk("td", "color:#a8a29e;", "Aucun combat mené contre l'Araignée Mécanique pour le moment."); tdV.colSpan = 3; trV.appendChild(tdV); tb.appendChild(trV);
} else {
listeDegats.forEach(function(item, idx) {
const tr = mk("tr", "");
tr.appendChild(mk("td", "color:#fbbf24;font-weight:bold;", "#" + (idx + 1)));
tr.appendChild(mk("td", "font-weight:bold;", item.pseudo));
tr.appendChild(mk("td", "color:#f87171;font-weight:bold;", Math.round(item.degats || 0).toLocaleString("fr-FR") + " dégâts"));
tb.appendChild(tr);
});
}
tbl.appendChild(tb); rankBossBox.appendChild(tbl);
root.appendChild(rankBossBox);
return;
}
const coalMoi = getCoalitionIds(maBande.id, toutesBandes);
const alliesIds = coalMoi.filter(function(id) { return id !== maBande.id; });
const nonAlliesIds = Object.keys(toutesBandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
const descBox = mk("div", ""); descBox.className = "logistics-summary";
descBox.appendChild(mk("h3", "color:#fbbf24;", "Description de la Bande"));
if (perms.description) {
const ta = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
ta.id = "bande-edit-desc"; ta.rows = 3; ta.value = maBande.description;
descBox.appendChild(ta);
} else {
descBox.appendChild(mk("p", "white-space:pre-wrap;", maBande.description));
}
root.appendChild(descBox);
const vusAffichage = new Object();
const membresUniques = (maBande.membres || new Array()).filter(function(m) {
const em = (m.email || "").trim().toLowerCase();
const ps = (m.pseudo || "").trim().toLowerCase();
if (!em || em.indexOf("public_") === 0 || em === "casualgamerbelge@gmail.com") return false;
if (vusAffichage["e:" + em] || (ps && vusAffichage["p:" + ps])) return false;
vusAffichage["e:" + em] = true;
if (ps) vusAffichage["p:" + ps] = true;
return true;
});
const memBox = mk("div", "margin-top:14px;"); memBox.className = "logistics-summary";
memBox.appendChild(mk("h3", "color:#fbbf24;", "Membres de la Bande (" + membresUniques.length + ")"));
const memTable = mk("table", ""); memTable.className = "galaxy-table";
const mHead = mk("thead", ""); const mTrH = mk("tr", "");
["Survivant", "Rang", "Action"].forEach(function(h) { mTrH.appendChild(mk("th", "", h)); });
mHead.appendChild(mTrH); memTable.appendChild(mHead);
const mBody = mk("tbody", "");
membresUniques.forEach(function(m) {
const tr = mk("tr", "");
const tdPseudo = mk("td", ""); tdPseudo.appendChild(mk("strong", "", m.pseudo));
const tdRang = mk("td", "");
const tdAct = mk("td", "");
const estLeChef = (m.email === maBande.chefEmail);
if (estLeChef) {
tdRang.appendChild(mk("strong", "color:#fbbf24;", "Chef (Fondateur)"));
tdAct.textContent = "-";
} else {
if (perms.gererRangs) {
const selR = mk("select", "padding:4px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;");
selR.id = "sel-rank-member-" + m.email;
(maBande.rangs || new Array()).forEach(function(r) {
const opt = mk("option", "", r.nom); opt.value = r.id;
if (m.rangId === r.id) opt.selected = true;
selR.appendChild(opt);
});
tdRang.appendChild(selR);
} else {
const rObj = (maBande.rangs || new Array()).find(function(r) { return r.id === m.rangId; });
tdRang.textContent = rObj ? rObj.nom : "Membre";
}
if (perms.exclure) {
const btnKick = mk("button", "padding:4px 8px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;", "Exclure");
btnKick.type = "button"; btnKick.onclick = function() { exclureMembreBande(m.email); };
tdAct.appendChild(btnKick);
} else {
tdAct.textContent = "-";
}
}
tr.appendChild(tdPseudo); tr.appendChild(tdRang); tr.appendChild(tdAct);
mBody.appendChild(tr);
});
memTable.appendChild(mBody); memBox.appendChild(memTable);
root.appendChild(memBox);
if (perms.gererRangs) {
const rBox = mk("div", "margin-top:14px;"); rBox.className = "logistics-summary";
rBox.appendChild(mk("h3", "color:#fbbf24;", "Gestion des Rangs & Droits (Sphérier / Repaire inclus)"));
const rTable = mk("table", "font-size:0.83rem;"); rTable.className = "galaxy-table";
const rHead = mk("thead", ""); const rTrH = mk("tr", "");
["Rang", "Inviter", "Exclure", "Desc.", "Rangs", "Sphérier", "Guerre", "Msg Tous", "Tchat", "Suppr."].forEach(function(h) { rTrH.appendChild(mk("th", "", h)); });
rHead.appendChild(rTrH); rTable.appendChild(rHead);
const rBody = mk("tbody", "");
(maBande.rangs || new Array()).forEach(function(r) {
const p = r.perms || new Object();
const tr = mk("tr", "");
const tdN = mk("td", ""); tdN.appendChild(mk("strong", "", r.nom)); tr.appendChild(tdN);
["inviter", "exclure", "description", "gererRangs", "construire", "guerre", "msgCollectif", "tchat"].forEach(function(pk) {
const tdC = mk("td", "");
const cb = mk("input", ""); cb.type = "checkbox"; cb.id = "chk-perm-" + r.id + "-" + pk; cb.checked = Boolean(p[pk]);
tdC.appendChild(cb); tr.appendChild(tdC);
});
const tdDel = mk("td", "");
if (r.id !== "membre") {
const btnDelR = mk("button", "padding:2px 6px;background:#7f1d1d;color:#fca5a5;border:none;border-radius:4px;cursor:pointer;", "X");
btnDelR.type = "button"; btnDelR.onclick = function() { supprimerRangBande(r.id); };
tdDel.appendChild(btnDelR);
} else { tdDel.textContent = "-"; }
tr.appendChild(tdDel); rBody.appendChild(tr);
});
rTable.appendChild(rBody); rBox.appendChild(rTable);
const newRankRow = mk("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;background:#141210;padding:10px;border-radius:6px;");
const inpNewR = mk("input", "padding:6px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;");
inpNewR.type = "text"; inpNewR.id = "new-rank-name"; inpNewR.placeholder = "Nom du nouveau rang";
newRankRow.appendChild(inpNewR);
[
{ id: "perm-inviter", label: "Inviter", def: false },
{ id: "perm-exclure", label: "Exclure", def: false },
{ id: "perm-description", label: "Desc.", def: false },
{ id: "perm-rangs", label: "Rangs", def: false },
{ id: "perm-construire", label: "Sphérier", def: false },
{ id: "perm-guerre", label: "Guerre", def: false },
{ id: "perm-msg-collectif", label: "Msg Tous", def: false },
{ id: "perm-tchat", label: "Tchat", def: true }
].forEach(function(item) {
const lbl = mk("label", "");
const cb = mk("input", ""); cb.type = "checkbox"; cb.id = item.id; cb.checked = item.def;
lbl.appendChild(cb); lbl.appendChild(document.createTextNode(" " + item.label));
newRankRow.appendChild(lbl);
});
const btnAddR = mk("button", "padding:6px 12px;background:#d97706;color:#fff;border:none;border-radius:4px;font-weight:bold;cursor:pointer;", "Créer le rang");
btnAddR.type = "button"; btnAddR.onclick = creerNouveauRangBande;
newRankRow.appendChild(btnAddR);
rBox.appendChild(newRankRow);
root.appendChild(rBox);
}
if (perms.description || perms.gererRangs) {
const saveBar = mk("div", "margin-top:14px;display:flex;justify-content:flex-end;");
const btnValiderParams = mk("button", "padding:10px 22px;background:#16a34a;color:#fff;border:2px solid #4ade80;border-radius:8px;font-weight:bold;font-size:0.95rem;cursor:pointer;", "✅ Valider et enregistrer les paramètres de la Bande");
btnValiderParams.type = "button"; btnValiderParams.onclick = validerParametresBande;
saveBar.appendChild(btnValiderParams);
root.appendChild(saveBar);
}
if (perms.msgCollectif) {
const mBox = mk("div", "margin-top:14px;"); mBox.className = "logistics-summary";
mBox.appendChild(mk("h3", "color:#fbbf24;", "Envoyer un message radio à toute la Bande"));
const inpSuj = mk("input", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
inpSuj.type = "text"; inpSuj.id = "bande-mass-subject"; inpSuj.placeholder = "Sujet...";
const txtB = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtB.id = "bande-mass-body"; txtB.rows = 2; txtB.placeholder = "Annonce...";
const btnMass = mk("button", "width:auto;align-self:flex-start;padding:7px 14px;background:#d97706;color:#fff;border:none;border-radius:5px;font-weight:bold;cursor:pointer;", "Diffuser");
btnMass.type = "button"; btnMass.onclick = envoyerMessageCollectifBande;
mBox.appendChild(inpSuj); mBox.appendChild(txtB); mBox.appendChild(btnMass);
root.appendChild(mBox);
}
const allyBox = mk("div", "margin-top:14px;border-color:#38bdf8;"); allyBox.className = "logistics-summary";
allyBox.appendChild(mk("h3", "color:#38bdf8;", "🤝 Alliances de Bandes"));
if (alliesIds.length === 0) { allyBox.appendChild(mk("p", "color:#a8a29e;", "Aucune Bande alliée.")); }
else {
alliesIds.forEach(function(aId) {
const al = toutesBandes[aId];
if (al) allyBox.appendChild(mk("p", "color:#7dd3fc;font-weight:bold;margin:3px 0;", "🤝 ALLIÉ : " + al.nom + " [" + al.tag + "]"));
});
if (perms.guerre) {
const btnBreak = mk("button", "margin-top:6px;width:auto;align-self:flex-start;padding:5px 12px;background:#44403c;color:#fca5a5;border:1px solid #78716c;border-radius:5px;cursor:pointer;", "Rompre l'alliance");
btnBreak.type = "button"; btnBreak.onclick = quitterAllianceCoalition;
allyBox.appendChild(btnBreak);
}
}
if (perms.guerre && nonAlliesIds.length > 0) {
const rowAlly = mk("div", "display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap;");
const selAlly = mk("select", "padding:8px;background:#1c1917;color:#7dd3fc;border:1px solid #38bdf8;border-radius:6px;flex:1;");
selAlly.id = "ally-target-select";
nonAlliesIds.forEach(function(id) {
const compat = verifierCompatibiliteAlliance(maBande.id, id, toutesBandes);
const opt = mk("option", "", toutesBandes[id].nom + " [" + toutesBandes[id].tag + "]" + (!compat.ok ? " (Bloqué)" : ""));
opt.value = id; if (!compat.ok) opt.disabled = true;
selAlly.appendChild(opt);
});
const btnAlly = mk("button", "padding:9px 16px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "🤝 Proposer une alliance");
btnAlly.type = "button"; btnAlly.onclick = proposerAllianceBande;
rowAlly.appendChild(selAlly); rowAlly.appendChild(btnAlly);
allyBox.appendChild(rowAlly);
}
root.appendChild(allyBox);
const warBox = mk("div", "margin-top:14px;border-color:#ef4444;"); warBox.className = "logistics-summary";
warBox.appendChild(mk("h3", "color:#ef4444;", "⚔️ Guerres en cours"));
if ((maBande.guerres || new Array()).length === 0) { warBox.appendChild(mk("p", "color:#a8a29e;", "Aucune guerre en cours.")); }
else {
maBande.guerres.forEach(function(g) {
const pWar = mk("p", "color:#ef4444;font-weight:bold;margin:4px 0;", "⚔️ ENNEMI : " + g.contreNom + " [" + g.contreTag + "] (" + g.date + ") ");
if (g.totale) { pWar.appendChild(mk("span", "color:#ef4444;font-size:0.82rem;border:1px solid #ef4444;padding:2px 6px;border-radius:4px;", "[GUERRE TOTALE]")); }
else if (perms.guerre) {
const btnPaix = mk("button", "margin-left:8px;padding:3px 9px;background:#15803d;color:#fff;border:none;border-radius:4px;font-size:0.82rem;cursor:pointer;", "🕊️ Proposer la paix");
btnPaix.type = "button"; btnPaix.onclick = function() { demanderAnnulationGuerre(g.contreId); };
pWar.appendChild(btnPaix);
}
warBox.appendChild(pWar);
});
}
if (perms.guerre) {
const rowWar = mk("div", "display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap;");
const selWar = mk("select", "padding:8px;background:#1c1917;color:#ef4444;border:1px solid #ef4444;border-radius:6px;flex:1;");
selWar.id = "war-target-select";
const optAll = mk("option", "", "🔥 TOUTES LES BANDES (Guerre Totale)"); optAll.value = "ALL";
selWar.appendChild(optAll);
nonAlliesIds.forEach(function(id) {
const opt = mk("option", "", toutesBandes[id].nom + " [" + toutesBandes[id].tag + "]"); opt.value = id;
selWar.appendChild(opt);
});
const btnWar = mk("button", "padding:9px 16px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "⚔️ Déclarer la guerre");
btnWar.type = "button"; btnWar.onclick = declarerGuerreBande;
rowWar.appendChild(selWar); rowWar.appendChild(btnWar);
warBox.appendChild(rowWar);
}
root.appendChild(warBox);
const aDesAllies = alliesIds.length > 0;
if (!aDesAllies && activeBandeChatTab === "alliance") activeBandeChatTab = "bande";
const chatCard = mk("div", "margin-top:16px;border-color:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#f59e0b") + ";");
chatCard.className = "logistics-summary";
chatCard.appendChild(mk("h3", "color:#fbbf24;", "💬 Canaux Radio (50 derniers messages)"));
const tabsRow = mk("div", "display:flex;gap:8px;margin-bottom:8px;");
const btnTabB = mk("button", "padding:5px 12px;border-radius:5px;border:1px solid #f59e0b;cursor:pointer;font-weight:bold;background:" + (activeBandeChatTab === "bande" ? "#f59e0b" : "#292524") + ";color:" + (activeBandeChatTab === "bande" ? "#1c1917" : "#fbbf24") + ";", "Tchat de ma Bande");
btnTabB.type = "button"; btnTabB.onclick = function() { switchBandeChatTab("bande"); };
tabsRow.appendChild(btnTabB);
if (aDesAllies) {
const btnTabA = mk("button", "padding:5px 12px;border-radius:5px;border:1px solid #38bdf8;cursor:pointer;font-weight:bold;background:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#292524") + ";color:" + (activeBandeChatTab === "alliance" ? "#1c1917" : "#7dd3fc") + ";", "🤝 Tchat de l'Alliance (" + (alliesIds.length + 1) + ")");
btnTabA.type = "button"; btnTabA.onclick = function() { switchBandeChatTab("alliance"); };
tabsRow.appendChild(btnTabA);
}
chatCard.appendChild(tabsRow);
const msgListDiv = mk("div", "background:#141210;border:1px solid #44403c;border-radius:6px;height:210px;overflow-y:auto;padding:6px;");
msgListDiv.id = "bande-chat-messages";
chatCard.appendChild(msgListDiv);
actualiserListeMessagesTchatBande();
if (perms.tchat) {
const inpRow = mk("div", "display:flex;gap:8px;margin-top:8px;");
const chatInp = mk("input", "flex:1;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
chatInp.type = "text"; chatInp.id = "bande-chat-input"; chatInp.maxLength = 250;
chatInp.placeholder = activeBandeChatTab === "alliance" ? "Écrire à l'Alliance..." : "Écrire dans le tchat...";
chatInp.onkeydown = function(e) { if (e.key === "Enter") envoyerMessageTchatBande(); };
const btnSend = mk("button", "padding:8px 16px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "Envoyer");
btnSend.type = "button"; btnSend.onclick = envoyerMessageTchatBande;
inpRow.appendChild(chatInp); inpRow.appendChild(btnSend);
chatCard.appendChild(inpRow);
}
root.appendChild(chatCard);
}