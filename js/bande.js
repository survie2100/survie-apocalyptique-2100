// GESTION COMPLÈTE DES BANDES : BLASON, RANGS OGAME, ALLIANCES TRANSITIVES, TCHAT BANDE & ALLIANCE (50 MSG), GUERRES & DÉFENSE COLLECTIVE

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

function getMaBandeObj() {
    if (!gameState.bande || !gameState.bande.id) return null;
    const bandes = getAllBandes();
    let maBande = bandes[gameState.bande.id] || null;

    if (!maBande && typeof getAllAccounts === "function") {
        const allAcc = getAllAccounts();
        let chefEm = currentAccountEmail;
        const membresInit = new Array();
        Object.keys(allAcc).forEach(function(em) {
            const st = allAcc[em] && allAcc[em].gameState;
            if (st && st.bande && st.bande.id === gameState.bande.id) {
                const isChef = (st.bande.role === "Chef");
                if (isChef) chefEm = em;
                membresInit.push({ email: em, pseudo: st.joueur.pseudo, rangId: isChef ? "chef" : "membre" });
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
                alliances: new Array(),
                rangs: [
                    { id: "officier", nom: "Officier", perms: { inviter: true, exclure: true, description: true, gererRangs: false, construire: true, guerre: false, msgCollectif: true, tchat: true } },
                    { id: "membre", nom: "Membre", perms: { inviter: false, exclure: false, description: false, gererRangs: false, construire: false, guerre: false, msgCollectif: false, tchat: true } }
                ],
                membres: membresInit,
                guerres: new Array(),
                tchat: new Array()
            };
            bandes[maBande.id] = maBande;
            saveAllBandes(bandes);
        }
    }

    if (maBande && typeof getAllAccounts === "function") {
        const allAcc = getAllAccounts();
        let syncMembres = false;
        Object.keys(allAcc).forEach(function(em) {
            const st = allAcc[em] && allAcc[em].gameState;
            if (st && st.bande && st.bande.id === maBande.id) {
                const dejaPresent = (maBande.membres || new Array()).some(function(m) { return m.email === em; });
                if (!dejaPresent) {
                    maBande.membres.push({ email: em, pseudo: st.joueur.pseudo, rangId: "membre" });
                    syncMembres = true;
                }
            }
        });
        if (syncMembres) {
            bandes[maBande.id] = maBande;
            saveAllBandes(bandes);
        }
    }
    return maBande;
}

function getPermissionsMembreDansBande(bandeObj, email) {
    if (!bandeObj || !email) return null;
    if (bandeObj.chefEmail === email) {
        return {
            estChef: true,
            rangNom: "Chef",
            inviter: true,
            exclure: true,
            description: true,
            gererRangs: true,
            construire: true,
            guerre: true,
            msgCollectif: true,
            tchat: true
        };
    }
    const membre = (bandeObj.membres || new Array()).find(function(m) { return m.email === email; });
    if (!membre) {
        return {
            estChef: false,
            rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
            inviter: false,
            exclure: false,
            description: false,
            gererRangs: false,
            construire: false,
            guerre: false,
            msgCollectif: false,
            tchat: true
        };
    }
    const rang = (bandeObj.rangs || new Array()).find(function(r) { return r.id === membre.rangId; }) || { nom: "Membre", perms: {} };
    return Object.assign({ estChef: false, rangNom: rang.nom }, rang.perms || {});
}

function getMesPermissionsBande() {
    return getPermissionsMembreDansBande(getMaBandeObj(), currentAccountEmail);
}

function getCoalitionIds(bandeId, bandesOpt) {
    const bandes = bandesOpt || getAllBandes();
    if (!bandes[bandeId]) return new Array();
    const visite = {};
    const file = [bandeId];
    visite[bandeId] = true;
    while (file.length > 0) {
        const cur = file.shift();
        const alli = (bandes[cur] && Array.isArray(bandes[cur].alliances)) ? bandes[cur].alliances : new Array();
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
    const coal = getCoalitionIds(bandeId, bandesOpt).sort();
    return coal.join("_");
}

function sontBandesEnGuerre(bandeIdA, bandeIdB, bandesOpt) {
    const bandes = bandesOpt || getAllBandes();
    if (!bandeIdA || !bandeIdB || !bandes[bandeIdA]) return false;
    return (bandes[bandeIdA].guerres || new Array()).some(function(g) { return g.contreId === bandeIdB; });
}

function sontBandesAlliees(bandeIdA, bandeIdB, bandesOpt) {
    if (!bandeIdA || !bandeIdB || bandeIdA === bandeIdB) return false;
    const coal = getCoalitionIds(bandeIdA, bandesOpt);
    return coal.indexOf(bandeIdB) !== -1;
}

function genererBlasonSVG(cfg, sizePx) {
    const c = cfg || { forme: "ecu", icone: "crane", bgColor: "#78350f", borderColor: "#f59e0b", iconColor: "#fbbf24" };
    const sz = sizePx || 90;
    const ns = "http:" + "//" + "www.w3.org/2000/svg";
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

    if (c.forme === "rond") {
        addEl("circle", { cx: "50", cy: "50", r: "44", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
    } else if (c.forme === "hexagone") {
        addEl("polygon", { points: "50,5 91,27 91,73 50,95 9,73 9,27", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
    } else if (c.forme === "losange") {
        addEl("polygon", { points: "50,5 93,50 50,95 7,50", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
    } else if (c.forme === "fanion") {
        addEl("polygon", { points: "15,8 85,8 85,72 50,94 15,72", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
    } else {
        addEl("path", { d: "M14,10 L86,10 L86,52 Q86,80 50,94 Q14,80 14,52 Z", fill: c.bgColor, stroke: c.borderColor, "stroke-width": "4" });
    }

    const ic = c.iconColor || "#fbbf24";
    if (c.icone === "eclair") {
        addEl("polygon", { points: "54,22 32,54 48,54 42,78 68,46 52,46", fill: ic });
    } else if (c.icone === "engrenage") {
        addEl("circle", { cx: "50", cy: "50", r: "16", fill: "none", stroke: ic, "stroke-width": "7" });
        addEl("circle", { cx: "50", cy: "50", r: "6", fill: ic });
        addEl("rect", { x: "47", y: "24", width: "6", height: "9", fill: ic });
        addEl("rect", { x: "47", y: "67", width: "6", height: "9", fill: ic });
        addEl("rect", { x: "24", y: "47", width: "9", height: "6", fill: ic });
        addEl("rect", { x: "67", y: "47", width: "9", height: "6", fill: ic });
    } else if (c.icone === "epees") {
        addEl("line", { x1: "30", y1: "28", x2: "70", y2: "72", stroke: ic, "stroke-width": "6", "stroke-linecap": "round" });
        addEl("line", { x1: "70", y1: "28", x2: "30", y2: "72", stroke: ic, "stroke-width": "6", "stroke-linecap": "round" });
        addEl("circle", { cx: "50", cy: "50", r: "6", fill: ic });
    } else if (c.icone === "flamme") {
        addEl("path", { d: "M50,22 C66,38 72,54 62,70 C56,78 44,78 38,70 C28,56 36,42 44,34 C43,43 49,46 50,22 Z", fill: ic });
    } else if (c.icone === "radiation") {
        addEl("circle", { cx: "50", cy: "50", r: "7", fill: ic });
        addEl("path", { d: "M50,50 L36,28 A25,25 0 0,1 64,28 Z", fill: ic });
        addEl("path", { d: "M50,50 L72,62 A25,25 0 0,1 56,74 Z", fill: ic });
        addEl("path", { d: "M50,50 L44,74 A25,25 0 0,1 28,62 Z", fill: ic });
    } else if (c.icone === "couronne") {
        addEl("polygon", { points: "26,66 30,36 42,50 50,30 58,50 70,36 74,66", fill: ic });
    } else if (c.icone === "coeur") {
        addEl("path", { d: "M50,74 C50,74 24,56 24,39 C24,30 31,24 39,24 C44,24 48,27 50,31 C52,27 56,24 61,24 C69,24 76,30 76,39 C76,56 50,74 50,74 Z", fill: ic });
    } else if (c.icone === "licorne") {
        addEl("polygon", { points: "54,32 76,16 62,38", fill: ic });
        addEl("polygon", { points: "45,33 48,21 53,32", fill: ic });
        addEl("path", { d: "M33,73 L35,44 Q38,32 52,32 L68,43 Q72,48 67,54 L56,56 L54,73 Z", fill: ic });
        addEl("path", { d: "M33,44 Q24,50 27,60 Q23,65 28,72 L35,72 L36,44 Z", fill: ic, opacity: "0.8" });
        addEl("circle", { cx: "56", cy: "42", r: "2.5", fill: c.bgColor });
    } else {
addEl("circle", { cx: "50", cy: "43", r: "17", fill: ic });
addEl("rect", { x: "40", y: "54", width: "20", height: "14", rx: "4", fill: ic });
addEl("circle", { cx: "44", cy: "43", r: "4", fill: c.bgColor });
addEl("circle", { cx: "56", cy: "43", r: "4", fill: c.bgColor });
addEl("line", { x1: "45", y1: "61", x2: "45", y2: "68", stroke: c.bgColor, "stroke-width": "2.5" });
addEl("line", { x1: "50", y1: "61", x2: "50", y2: "68", stroke: c.bgColor, "stroke-width": "2.5" });
addEl("line", { x1: "55", y1: "61", x2: "55", y2: "68", stroke: c.bgColor, "stroke-width": "2.5" });
}
return new XMLSerializer().serializeToString(svg);
}
function updateBlasonCreatorPreview() {
const box = document.getElementById("blason-preview-container");
if (!box) return;
const cfg = {
forme: document.getElementById("blason-forme").value,
icone: document.getElementById("blason-icone").value,
bgColor: document.getElementById("blason-bg-color").value,
borderColor: document.getElementById("blason-border-color").value,
iconColor: document.getElementById("blason-icon-color").value
};
box.innerHTML = genererBlasonSVG(cfg, 120);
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
bandes[bandeId] = {
id: bandeId,
nom: nom,
tag: tag,
description: desc || "Aucune description renseignée.",
blason: blason,
chefEmail: currentAccountEmail,
alliances: new Array(),
rangs: [
{
id: "officier",
nom: "Officier",
perms: { inviter: true, exclure: true, description: true, gererRangs: false, construire: true, guerre: false, msgCollectif: true, tchat: true }
},
{
id: "membre",
nom: "Membre",
perms: { inviter: false, exclure: false, description: false, gererRangs: false, construire: false, guerre: false, msgCollectif: false, tchat: true }
}
],
membres: [
{ email: currentAccountEmail, pseudo: gameState.joueur.pseudo, rangId: "chef" }
],
guerres: new Array(),
tchat: [
{
id: "chat_init_" + Date.now(),
auteur: "Radio de la Bande",
rang: "Système",
texte: "Canal radio de " + nom + " [" + tag + "] ouvert ! (50 derniers messages conservés)",
heure: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
}
]
};
saveAllBandes(bandes);
gameState.bande = { id: bandeId, nom: nom, tag: tag, role: "Chef" };
saveCurrentPlayerState();
renderBandeSection(true);
updateUI();
alert("La Bande « " + nom + " [" + tag + "] » a été fondée !");
}
function validerParametresBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms) return;
const bandes = getAllBandes();
const cible = bandes[b.id];
if (!cible) return;
const taDesc = document.getElementById("bande-edit-desc");
if (perms.description && taDesc) {
cible.description = (taDesc.value || "").trim();
}
if (perms.gererRangs) {
(cible.rangs || new Array()).forEach(function(r) {
if (!r.perms) r.perms = {};
["inviter", "exclure", "description", "gererRangs", "construire", "guerre", "msgCollectif", "tchat"].forEach(function(pk) {
const cb = document.getElementById("chk-perm-" + r.id + "-" + pk);
if (cb) r.perms[pk] = cb.checked;
});
});
const accounts = getAllAccounts();
(cible.membres || new Array()).forEach(function(m) {
if (m.email === cible.chefEmail) return;
const selR = document.getElementById("sel-rank-member-" + m.email);
if (selR) {
m.rangId = selR.value;
if (accounts[m.email] && accounts[m.email].gameState && accounts[m.email].gameState.bande) {
const rObj = (cible.rangs || new Array()).find(function(r) { return r.id === m.rangId; });
accounts[m.email].gameState.bande.role = rObj ? rObj.nom : "Membre";
}
}
});
saveAllAccounts(accounts);
}
saveAllBandes(bandes);
saveCurrentPlayerState();
renderBandeSection(true);
updateUI();
if (typeof cloudPosterCourrierDirect === "function") {
(cible.membres || new Array()).forEach(function(m) {
if (m.email === currentAccountEmail) return;
const rObj = (cible.rangs || new Array()).find(function(r) { return r.id === m.rangId; });
const roleStr = (m.email === cible.chefEmail) ? "Chef" : (rObj ? rObj.nom : "Membre");
cloudPosterCourrierDirect(m.email, {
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
const rangId = "rng_" + Date.now();
bandes[b.id].rangs.push({
id: rangId,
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
if (!b || !perms || !perms.gererRangs) return;
if (rangId === "membre") { alert("Le rang de base Membre ne peut pas être supprimé."); return; }
const bandes = getAllBandes();
bandes[b.id].rangs = bandes[b.id].rangs.filter(function(r) { return r.id !== rangId; });
bandes[b.id].membres.forEach(function(m) {
if (m.rangId === rangId) m.rangId = "membre";
});
saveAllBandes(bandes);
renderBandeSection(true);
}
function exclureMembreBande(membreEmail) {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.exclure || membreEmail === b.chefEmail) return;
if (!confirm("Exclure ce membre de la Bande ?")) return;
const bandes = getAllBandes();
bandes[b.id].membres = bandes[b.id].membres.filter(function(m) { return m.email !== membreEmail; });
saveAllBandes(bandes);
const accounts = getAllAccounts();
if (accounts[membreEmail] && accounts[membreEmail].gameState) {
accounts[membreEmail].gameState.bande = null;
saveAllAccounts(accounts);
}
renderBandeSection(true);
}
function quitterOuDissoudreBande() {
const b = getMaBandeObj();
if (!b) return;
const bandes = getAllBandes();
const accounts = getAllAccounts();
if (b.chefEmail === currentAccountEmail) {
if (!confirm("⚠️ DISSOLUTION : Vous êtes le Chef. Dissoudre définitivement la Bande « " + b.nom + " » pour tous ses membres ?")) return;
(b.membres || new Array()).forEach(function(m) {
if (accounts[m.email] && accounts[m.email].gameState) {
accounts[m.email].gameState.bande = null;
}
});
Object.keys(bandes).forEach(function(otherId) {
if (Array.isArray(bandes[otherId].alliances)) {
bandes[otherId].alliances = bandes[otherId].alliances.filter(function(x) { return x !== b.id; });
}
});
delete bandes[b.id];
saveAllBandes(bandes);
saveAllAccounts(accounts);
gameState.bande = null;
saveCurrentPlayerState();
} else {
if (!confirm("Quitter la Bande « " + b.nom + " » ?")) return;
bandes[b.id].membres = bandes[b.id].membres.filter(function(m) { return m.email !== currentAccountEmail; });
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
if (coalA.indexOf(bandeIdB) !== -1) {
return { ok: false, raison: "Vous êtes déjà dans la même alliance !" };
}
for (let i = 0; i < coalA.length; i++) {
for (let j = 0; j < coalB.length; j++) {
const id1 = coalA[i];
const id2 = coalB[j];
if (sontBandesEnGuerre(id1, id2, bandes)) {
return {
ok: false,
raison: "Alliance impossible : " + bandes[id1].nom + " [" + bandes[id1].tag + "] est en guerre contre " + bandes[id2].nom + " [" + bandes[id2].tag + "] !"
};
}
}
}
return { ok: true };
}
function proposerAllianceBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) {
alert("Seul le Chef ou un Officier habilité (Diplomatie/Guerre) peut proposer une alliance !");
return;
}
const cibleId = document.getElementById("ally-target-select").value;
if (!cibleId) { alert("Aucune Bande disponible !"); return; }
const bandes = getAllBandes();
const check = verifierCompatibiliteAlliance(b.id, cibleId, bandes);
if (!check.ok) {
alert(check.raison);
return;
}
const cibleBande = bandes[cibleId];
const accounts = getAllAccounts();
const reqId = "ally_" + Date.now() + "" + Math.floor(Math.random() * 1000);
let nbNotifies = 0;
(cibleBande.membres || new Array()).forEach(function(m) {
const pDest = getPermissionsMembreDansBande(cibleBande, m.email);
if (pDest && pDest.guerre && accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = new Array();
const msgObj = {
id: reqId + "" + m.email,
allyReqId: reqId,
categorie: "joueur",
sousType: "alliance_bande",
statutAction: "en_attente",
allyData: {
bandeDemandeurId: b.id,
bandeDemandeurNom: b.nom,
bandeDemandeurTag: b.tag,
bandeCibleId: cibleBande.id
},
expediteur: gameState.joueur.pseudo + " [" + b.tag + "]",
expediteurEmail: currentAccountEmail,
sujet: "Pacte d'Alliance : " + b.nom + " [" + b.tag + "]",
contenu: "La Bande " + b.nom + " [" + b.tag + "] propose une ALLIANCE avec votre Bande " + cibleBande.nom + " [" + cibleBande.tag + "].\n\n" +
"Règles de l'alliance :\n" +
"• Tchat commun d'alliance accessible à tous les alliés.\n" +
"• Fusion automatique avec toutes les autres Bandes déjà alliées à chacun.\n" +
"• Défense collective automatique en cas d'attaque ou de déclaration de guerre.",
date: new Date().toLocaleString("fr-FR"),
lu: false
};
st.courrier.unshift(msgObj);
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
accounts[m.email].gameState = st;
nbNotifies++;
}
});
saveAllAccounts(accounts);
alert("Proposition d'alliance envoyée par courrier radio au Chef et aux Officiers de " + cibleBande.nom + " [" + cibleBande.tag + "] (" + nbNotifies + " destinataire(s)) !");
}
function repondreDemandeAllianceBande(msgId, accepter) {
const msg = (gameState.courrier || new Array()).find(function(m) { return m.id === msgId; });
if (!msg || msg.statutAction !== "en_attente" || !msg.allyData) return;
const ad = msg.allyData;
const bandes = getAllBandes();
const accounts = getAllAccounts();
if (accepter) {
const check = verifierCompatibiliteAlliance(ad.bandeDemandeurId, ad.bandeCibleId, bandes);
if (!check.ok) {
alert(check.raison);
return;
}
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
(bObj.membres || new Array()).forEach(function(m) {
if (accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = new Array();
st.courrier.unshift({
id: "ally_ok_" + Date.now() + "_" + m.email,
categorie: "rapport",
expediteur: "Commandement d'Alliance",
sujet: "🤝 Nouvelle Alliance conclue : " + ad.bandeDemandeurNom + " & " + (bandes[ad.bandeCibleId] ? bandes[ad.bandeCibleId].nom : ""),
contenu: "Un pacte d'alliance unit désormais toutes les Bandes de la coalition (" + union.map(function(x) { return "[" + bandes[x].tag + "]"; }).join(", ") + ").\nLe tchat d'alliance et la défense mutuelle automatique sont actifs !",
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
alert(accepter ? "🤝 Pacte d'alliance signé ! Toutes les Bandes liées sont désormais alliées." : "Proposition d'alliance refusée.");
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
if (bandes[myId]) bandes[myId].alliances = new Array();
saveAllBandes(bandes);
renderBandeSection(true);
updateMap();
}

#### Morceau 2B (Seconde moitié : de `declencherGuerreAllianceAutomatique` jusqu'à la fin)
Placez votre curseur **tout à la fin** du Morceau 2A (après le dernier `}`) et collez ce **Morceau 2B** :

```javascript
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
            if (!Array.isArray(bandes[vId].guerres)) bandes[vId].guerres = new Array();
            if (!Array.isArray(bandes[aId].guerres)) bandes[aId].guerres = new Array();
            if (!sontBandesEnGuerre(vId, aId, bandes)) {
                bandes[vId].guerres.push({ contreId: aId, contreNom: bandes[aId].nom, contreTag: bandes[aId].tag, date: dateStr, totale: false });
                bandes[aId].guerres.push({ contreId: vId, contreNom: bandes[vId].nom, contreTag: bandes[vId].tag, date: dateStr, totale: false });
                nouvellesGuerres = true;
                (bandes[vId].membres || new Array()).forEach(function(m) {
                    if (accounts[m.email] && accounts[m.email].gameState) {
                        const st = accounts[m.email].gameState;
                        if (!Array.isArray(st.courrier)) st.courrier = new Array();
                        st.courrier.unshift({
                            id: "war_ally_" + Date.now() + "_" + m.email + "_" + aId,
                            categorie: "rapport",
                            expediteur: "Alerte Pacte d'Alliance",
                            sujet: "🚨 ALERTE ALLIANCE : Entrée en guerre contre " + bandes[aId].nom + " [" + bandes[aId].tag + "]",
                            contenu: motifTexte + "\n\nConformément à votre pacte d'alliance, votre Bande [" + bandes[vId].tag + "] est automatiquement passée en GUERRE contre " + bandes[aId].nom + " [" + bandes[aId].tag + "] !",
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
    if (!b || !perms || !perms.guerre) {
        alert("Seul le Chef (ou un rang autorisé par le Chef) peut déclarer la guerre !");
        return;
    }
    const cibleVal = document.getElementById("war-target-
select").value;
const bandes = getAllBandes();
const coalMoi = getCoalitionIds(b.id, bandes);
const autresIds = Object.keys(bandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
if (autresIds.length === 0) {
alert("Aucune Bande ennemie ou neutre disponible !");
return;
}
const estTotale = (cibleVal === "ALL");
if (estTotale) {
if (!confirm("⚠️ ATTENTION : La GUERRE TOTALE contre toutes les Bandes est IRRÉVERSIBLE ! Vous ne pourrez jamais demander la paix. Confirmer ?")) return;
}
const ciblesAEngager = estTotale ? autresIds : [cibleVal];
let nbDeclarations = 0;
ciblesAEngager.forEach(function(targetId) {
const cibleBande = bandes[targetId];
if (!cibleBande) return;
if (!Array.isArray(bandes[b.id].guerres)) bandes[b.id].guerres = new Array();
if (!Array.isArray(cibleBande.guerres)) cibleBande.guerres = new Array();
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
if (nbDeclarations === 0) {
alert("Vous êtes déjà en guerre contre cette ou ces Bandes !");
return;
}
saveAllBandes(bandes);
ciblesAEngager.forEach(function(targetId) {
declencherGuerreAllianceAutomatique(b.id, targetId, "La Bande " + b.nom + " [" + b.tag + "] a déclaré la guerre à votre allié " + bandes[targetId].nom + " [" + bandes[targetId].tag + "] !");
});
renderBandeSection(true);
updateMap();
alert(estTotale
? ("🔥 GUERRE TOTALE IRRÉVERSIBLE DÉCLARÉE contre " + nbDeclarations + " Bande(s) !")
: ("⚔️ Guerre déclarée contre " + bandes[cibleVal].nom + " [" + bandes[cibleVal].tag + "] !"));
}
function demanderAnnulationGuerre(contreId) {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.guerre) {
alert("Seul le Chef ou un Officier habilité peut proposer la paix !");
return;
}
const bandes = getAllBandes();
const cibleBande = bandes[contreId];
if (!cibleBande) return;
const guerreObj = (b.guerres || new Array()).find(function(g) { return g.contreId === contreId; });
if (!guerreObj) return;
if (guerreObj.totale) {
alert("Cette guerre est une GUERRE TOTALE : elle est irréversible !");
return;
}
const accounts = getAllAccounts();
const reqId = "peace_" + Date.now() + "" + Math.floor(Math.random() * 1000);
let nbNotifies = 0;
(cibleBande.membres || new Array()).forEach(function(m) {
const pDest = getPermissionsMembreDansBande(cibleBande, m.email);
if (pDest && pDest.guerre && accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = new Array();
const msgObj = {
id: reqId + "" + m.email,
peaceReqId: reqId,
categorie: "joueur",
sousType: "paix_bande",
statutAction: "en_attente",
peaceData: {
bandeDemandeurId: b.id,
bandeDemandeurNom: b.nom,
bandeDemandeurTag: b.tag,
bandeCibleId: cibleBande.id
},
expediteur: gameState.joueur.pseudo + " [" + b.tag + "]",
expediteurEmail: currentAccountEmail,
sujet: "Demande de cessez-le-feu : " + b.nom + " [" + b.tag + "]",
contenu: "La Bande " + b.nom + " [" + b.tag + "] propose d'annuler la guerre en cours contre votre Bande " + cibleBande.nom + " [" + cibleBande.tag + "].\n\nSeul le Chef ou un Officier habilité peut valider ou refuser cette demande de paix.",
date: new Date().toLocaleString("fr-FR"),
lu: false
};
st.courrier.unshift(msgObj);
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
accounts[m.email].gameState = st;
nbNotifies++;
}
});
saveAllAccounts(accounts);
alert("Demande de paix envoyée par courrier radio au Chef et aux Officiers de " + cibleBande.nom + " [" + cibleBande.tag + "] (" + nbNotifies + " destinataire(s)) !");
}
function repondreDemandePaixBande(msgId, accepter) {
const msg = (gameState.courrier || new Array()).find(function(m) { return m.id === msgId; });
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
if (c.peaceReqId === msg.peaceReqId) {
c.statutAction = accepter ? "accepte" : "refuse";
c.lu = true;
}
});
}
});
msg.statutAction = accepter ? "accepte" : "refuse";
msg.lu = true;
if (accepter) {
if (bandeA && Array.isArray(bandeA.guerres)) {
bandeA.guerres = bandeA.guerres.filter(function(g) { return g.contreId !== pd.bandeCibleId; });
}
if (bandeB && Array.isArray(bandeB.guerres)) {
bandeB.guerres = bandeB.guerres.filter(function(g) { return g.contreId !== pd.bandeDemandeurId; });
}
saveAllBandes(bandes);
if (accounts[msg.expediteurEmail] && accounts[msg.expediteurEmail].gameState) {
accounts[msg.expediteurEmail].gameState.courrier.unshift({
id: "rep_paix_" + Date.now(),
categorie: "joueur",
expediteur: gameState.joueur.pseudo,
sujet: "Paix acceptée avec " + (bandeB ? bandeB.nom : "la Bande adverse"),
contenu: "Votre demande d'annulation de guerre a été acceptée ! Les hostilités sont officiellement terminées.",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
saveAllAccounts(accounts);
saveCurrentPlayerState();
renderCourrier();
renderBandeSection(true);
updateMap();
alert("🕊️ Paix signée ! La guerre entre les deux Bandes est annulée.");
} else {
if (accounts[msg.expediteurEmail] && accounts[msg.expediteurEmail].gameState) {
accounts[msg.expediteurEmail].gameState.courrier.unshift({
id: "rep_paix_" + Date.now(),
categorie: "joueur",
expediteur: gameState.joueur.pseudo,
sujet: "Demande de paix refusée",
contenu: gameState.joueur.pseudo + " a refusé votre demande de cessez-le-feu. La guerre continue !",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
saveAllAccounts(accounts);
saveCurrentPlayerState();
renderCourrier();
alert("Demande de paix refusée. La guerre continue !");
}
}
function envoyerMessageCollectifBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.msgCollectif) {
alert("Vous n'avez pas la permission d'envoyer un message collectif à toute la Bande !");
return;
}
const sujet = (document.getElementById("bande-mass-subject").value || "").trim() || ("Message de la Bande [" + b.tag + "]");
const contenu = (document.getElementById("bande-mass-body").value || "").trim();
if (!contenu) { alert("Écrivez un message avant d'envoyer !"); return; }
const accounts = getAllAccounts();
let nbEnvoyes = 0;
(b.membres || new Array()).forEach(function(m) {
if (m.email === currentAccountEmail) return;
if (accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = new Array();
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
st.courrier.unshift(msgObj);
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
accounts[m.email].gameState = st;
nbEnvoyes++;
}
});
saveAllAccounts(accounts);
document.getElementById("bande-mass-subject").value = "";
document.getElementById("bande-mass-body").value = "";
alert("Message circulaire envoyé à " + nbEnvoyes + " membre(s) de la Bande !");
}
let activeBandeChatTab = "bande";
function switchBandeChatTab(mode) {
activeBandeChatTab = mode;
renderBandeSection(true);
}
function envoyerMessageTchatBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande() || {
estChef: false,
rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
tchat: true
};
if (!b || !perms.tchat) {
alert("Vous n'avez pas l'autorisation d'écrire dans le tchat.");
return;
}
const inp = document.getElementById("bande-chat-input");
if (!inp) return;
const texte = (inp.value || "").trim();
if (!texte) return;
const bandes = getAllBandes();
const heureStr = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const msgId = "chat_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
if (activeBandeChatTab === "alliance") {
const coal = getCoalitionIds(b.id, bandes);
if (coal.length <= 1) {
alert("Vous n'avez aucune Bande alliée pour le moment.");
return;
}
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(b.id, bandes);
if (!Array.isArray(logs[key])) logs[key] = new Array();
logs[key].push({
id: msgId,
auteur: gameState.joueur.pseudo + " [" + b.tag + "]",
rang: perms.rangNom,
texte: texte,
heure: heureStr
});
if (logs[key].length > 50) logs[key] = logs[key].slice(logs[key].length - 50);
saveAllAlliancesLogs(logs);
} else {
if (!Array.isArray(bandes[b.id].tchat)) bandes[b.id].tchat = new Array();
bandes[b.id].tchat.push({
id: msgId,
auteur: gameState.joueur.pseudo,
rang: perms.rangNom,
texte: texte,
heure: heureStr
});
if (bandes[b.id].tchat.length > 50) {
bandes[b.id].tchat = bandes[b.id].tchat.slice(bandes[b.id].tchat.length - 50);
}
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
(bObjDest.membres || new Array()).forEach(function(m) {
if (m.email === currentAccountEmail) return;
cloudPosterCourrierDirect(m.email, {
id: "bchat_" + msgId + "_" + m.email,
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
let msgsAffiches = new Array();
if (activeBandeChatTab === "alliance" && aDesAllies) {
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(maBande.id, toutesBandes);
msgsAffiches = (logs[key] || new Array()).slice(-50);
} else {
msgsAffiches = (maBande.tchat || new Array()).slice(-50);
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
function renderBandeSection(forcerRebuilt) {
const root = document.getElementById("bande-dynamic-root");
if (!root) return;
if (forcerRebuilt !== true && root.children.length > 0 && document.getElementById("bande-chat-messages")) {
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
header.appendChild(mk("h2", "", "Fonder votre Bande (Alliance 2100)"));
header.appendChild(mk("p", "", "Taxe commerciale interne : 5 % (au lieu de 10 %)"));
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
[["ecu", "Écu blindé"], ["rond", "Bouclier rond"], ["hexagone", "Hexagone"], ["losange", "Losange"], ["fanion", "Fanion"]].forEach(function(o) {
const opt = mk("option", "", o[1]); opt.value = o[0]; selForme.appendChild(opt);
});
dForme.appendChild(selForme);
const dIcone = mk("div", "");
dIcone.appendChild(mk("label", "", "Emblème intérieur :"));
const selIcone = mk("select", "width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
selIcone.id = "blason-icone"; selIcone.onchange = updateBlasonCreatorPreview;
[["crane", "Crâne"], ["eclair", "Éclair"], ["engrenage", "Roue dentée"], ["epees", "Épées croisées"], ["flamme", "Flamme"], ["radiation", "Radiation"], ["couronne", "Couronne"], ["coeur", "Cœur"], ["licorne", "Tête de licorne"]].forEach(function(o) {
const opt = mk("option", "", o[1]); opt.value = o[0]; selIcone.appendChild(opt);
});
dIcone.appendChild(selIcone);
rowSel.appendChild(dForme); rowSel.appendChild(dIcone);
formCol.appendChild(rowSel);
const rowColors = mk("div", "display:flex;gap:12px;align-items:center;margin-top:4px;");
[["Fond : ", "blason-bg-color", "#78350f"], ["Bordure : ", "blason-border-color", "#f59e0b"], ["Emblème : ", "blason-icon-color", "#fbbf24"]].forEach(function(col) {
const lbl = mk("label", "", col[0]);
const inpC = mk("input", ""); inpC.type = "color"; inpC.id = col[1]; inpC.value = col[2]; inpC.oninput = updateBlasonCreatorPreview;
lbl.appendChild(inpC); rowColors.appendChild(lbl);
});
formCol.appendChild(rowColors);
grid.appendChild(formCol);
box.appendChild(grid);
box.appendChild(mk("label", "margin-top:8px;", "Description de la Bande (modifiable ensuite) :"));
const txtDesc = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtDesc.id = "bande-create-desc"; txtDesc.rows = 3; txtDesc.placeholder = "Devise, règles de recrutement, diplomatie...";
box.appendChild(txtDesc);
const btnCreate = mk("button", "", "Fonder la Bande");
btnCreate.type = "button"; btnCreate.className = "start-game-btn"; btnCreate.onclick = creerNouvelleBande;
box.appendChild(btnCreate);
root.appendChild(box);
const listBox = mk("div", "max-width:780px;margin-top:16px;"); listBox.className = "logistics-summary";
listBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "Bandes existantes en Europe"));
const ids = Object.keys(toutesBandes);
if (ids.length === 0) {
listBox.appendChild(mk("p", "color:#a8a29e;", "Aucune Bande fondée pour l'instant. Soyez le premier chef de gang d'Europe !"));
} else {
ids.forEach(function(id) {
const bd = toutesBandes[id];
const item = mk("div", "display:flex;align-items:center;gap:12px;padding:8px;border-bottom:1px solid #44403c;");
const svgWrap = mk("div", ""); svgWrap.innerHTML = genererBlasonSVG(bd.blason, 48);
const info = mk("div", "");
info.appendChild(mk("strong", "color:#fbbf24;", bd.nom + " [" + bd.tag + "] — Membres : " + (bd.membres || new Array()).length));
info.appendChild(mk("p", "font-size:0.85rem;color:#d6d3d1;", bd.description));
item.appendChild(svgWrap); item.appendChild(info);
listBox.appendChild(item);
});
}
root.appendChild(listBox);
return;
}
const perms = getMesPermissionsBande() || {
estChef: false,
rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
inviter: false,
exclure: false,
description: false,
gererRangs: false,
construire: false,
guerre: false,
msgCollectif: false,
tchat: true
};
const coalMoi = getCoalitionIds(maBande.id, toutesBandes);
const alliesIds = coalMoi.filter(function(id) { return id !== maBande.id; });
const nonAlliesIds = Object.keys(toutesBandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
const header = mk("div", ""); header.className = "section-header";
const leftH = mk("div", "display:flex;align-items:center;gap:14px;");
const blasonWrap = mk("div", ""); blasonWrap.innerHTML = genererBlasonSVG(maBande.blason, 72);
const titleWrap = mk("div", "");
titleWrap.appendChild(mk("h2", "", maBande.nom + " [" + maBande.tag + "]"));
titleWrap.appendChild(mk("p", "", "Votre rang : " + perms.rangNom + " | Taxe interne : 5 % fixe"));
leftH.appendChild(blasonWrap); leftH.appendChild(titleWrap);
const btnLeave = mk("button", "padding:8px 14px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:6px;font-weight:bold;cursor:pointer;", perms.estChef ? "Dissoudre la Bande" : "Quitter la Bande");
btnLeave.type = "button"; btnLeave.onclick = quitterOuDissoudreBande;
header.appendChild(leftH); header.appendChild(btnLeave);
root.appendChild(header);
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
const memBox = mk("div", "margin-top:14px;"); memBox.className = "logistics-summary";
memBox.appendChild(mk("h3", "color:#fbbf24;", "Membres de la Bande (" + (maBande.membres || new Array()).length + ")"));
const memTable = mk("table", ""); memTable.className = "galaxy-table";
const mHead = mk("thead", ""); const mTrH = mk("tr", "");
["Survivant", "Rang", "Action"].forEach(function(h) { mTrH.appendChild(mk("th", "", h)); });
mHead.appendChild(mTrH); memTable.appendChild(mHead);
const mBody = mk("tbody", "");
(maBande.membres || new Array()).forEach(function(m) {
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
rBox.appendChild(mk("h3", "color:#fbbf24;", "Gestion des Rangs & Droits (Style OGame)"));
const rTable = mk("table", "font-size:0.83rem;"); rTable.className = "galaxy-table";
const rHead = mk("thead", ""); const rTrH = mk("tr", "");
["Rang", "Inviter", "Exclure", "Desc.", "Rangs", "Repaire", "Guerre", "Msg Tous", "Tchat", "Suppr."].forEach(function(h) {
rTrH.appendChild(mk("th", "", h));
});
rHead.appendChild(rTrH); rTable.appendChild(rHead);
const rBody = mk("tbody", "");
(maBande.rangs || new Array()).forEach(function(r) {
const p = r.perms || {};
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
} else {
tdDel.textContent = "-";
}
tr.appendChild(tdDel); rBody.appendChild(tr);
});
rTable.appendChild(rBody); rBox.appendChild(rTable);
const newRankRow = mk("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;background:#141210;padding:10px;border-radius:6px;");
const inpNewR = mk("input", "padding:6px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;");
inpNewR.type = "text"; inpNewR.id = "new-rank-name"; inpNewR.placeholder = "Nom du nouveau rang";
newRankRow.appendChild(inpNewR);
[["perm-inviter", "Inviter", false], ["perm-exclure", "Exclure", false], ["perm-description", "Desc.", false], ["perm-rangs", "Rangs", false], ["perm-construire", "Repaire", false], ["perm-guerre", "Guerre", false], ["perm-msg-collectif", "Msg Tous", false], ["perm-tchat", "Tchat", true]].forEach(function(chk) {
const lbl = mk("label", "");
const cb = mk("input", ""); cb.type = "checkbox"; cb.id = chk[0]; cb.checked = chk[2];
lbl.appendChild(cb); lbl.appendChild(document.createTextNode(" " + chk[1]));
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
const btnValiderParams = mk("button", "padding:10px 22px;background:#16a34a;color:#fff;border:2px solid #4ade80;border-radius:8px;font-weight:bold;font-size:0.95rem;cursor:pointer;box-shadow:0 3px 12px rgba(22,163,74,0.4);", "✅ Valider et enregistrer les paramètres de la Bande");
btnValiderParams.type = "button";
btnValiderParams.onclick = validerParametresBande;
saveBar.appendChild(btnValiderParams);
root.appendChild(saveBar);
}
if (perms.msgCollectif) {
const mBox = mk("div", "margin-top:14px;"); mBox.className = "logistics-summary";
mBox.appendChild(mk("h3", "color:#fbbf24;", "Envoyer un message radio à toute la Bande"));
const inpSuj = mk("input", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
inpSuj.type = "text"; inpSuj.id = "bande-mass-subject"; inpSuj.placeholder = "Sujet du message collectif...";
const txtB = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtB.id = "bande-mass-body"; txtB.rows = 2; txtB.placeholder = "Annonce à tous les membres de la Bande...";
const btnMass = mk("button", "width:auto;align-self:flex-start;padding:7px 14px;background:#d97706;color:#fff;border:none;border-radius:5px;font-weight:bold;cursor:pointer;", "Diffuser à tous les membres");
btnMass.type = "button"; btnMass.onclick = envoyerMessageCollectifBande;
mBox.appendChild(inpSuj); mBox.appendChild(txtB); mBox.appendChild(btnMass);
root.appendChild(mBox);
}
const allyBox = mk("div", "margin-top:14px;border-color:#38bdf8;"); allyBox.className = "logistics-summary";
allyBox.appendChild(mk("h3", "color:#38bdf8;", "🤝 Alliances de Bandes (Défense mutuelle & Tchat commun)"));
if (alliesIds.length === 0) {
allyBox.appendChild(mk("p", "color:#a8a29e;", "Aucune Bande alliée pour le moment."));
} else {
alliesIds.forEach(function(aId) {
const al = toutesBandes[aId];
if (al) allyBox.appendChild(mk("p", "color:#7dd3fc;font-weight:bold;margin:3px 0;", "🤝 ALLIÉ : " + al.nom + " [" + al.tag + "] (" + (al.membres || new Array()).length + " membres)"));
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
const opt = mk("option", "", toutesBandes[id].nom + " [" + toutesBandes[id].tag + "]" + (!compat.ok ? " (Bloqué : guerre en cours dans la coalition)" : ""));
opt.value = id;
if (!compat.ok) opt.disabled = true;
selAlly.appendChild(opt);
});
const btnAlly = mk("button", "padding:9px 16px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "🤝 Proposer une alliance");
btnAlly.type = "button"; btnAlly.onclick = proposerAllianceBande;
rowAlly.appendChild(selAlly); rowAlly.appendChild(btnAlly);
allyBox.appendChild(rowAlly);
}
root.appendChild(allyBox);
const warBox = mk("div", "margin-top:14px;border-color:#ef4444;"); warBox.className = "logistics-summary";
warBox.appendChild(mk("h3", "color:#ef4444;", "⚔️ Guerres en cours (Bandes ennemies en rouge)"));
if ((maBande.guerres || new Array()).length === 0) {
warBox.appendChild(mk("p", "color:#a8a29e;", "Aucune guerre en cours."));
} else {
maBande.guerres.forEach(function(g) {
const pWar = mk("p", "color:#ef4444;font-weight:bold;margin:4px 0;", "⚔️ ENNEMI : " + g.contreNom + " [" + g.contreTag + "] (depuis le " + g.date + ") ");
if (g.totale) {
pWar.appendChild(mk("span", "color:#ef4444;font-size:0.82rem;border:1px solid #ef4444;padding:2px 6px;border-radius:4px;", "[GUERRE TOTALE — IRRÉVERSIBLE]"));
} else if (perms.guerre) {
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
const optAll = mk("option", "", "🔥 TOUTES LES BANDES (Guerre Totale — Irréversible)"); optAll.value = "ALL";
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
const btnTabA = mk("button", "padding:5px 12px;border-radius:5px;border:1px solid #38bdf8;cursor:pointer;font-weight:bold;background:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#292524") + ";color:" + (activeBandeChatTab === "alliance" ? "#1c1917" : "#7dd3fc") + ";", "🤝 Tchat de l'Alliance (" + (alliesIds.length + 1) + " Bandes)");
btnTabA.type = "button"; btnTabA.onclick = function() { switchBandeChatTab("alliance"); };
tabsRow.appendChild(btnTabA);
}
chatCard.appendChild(tabsRow);
let msgsAffiches = new Array();
if (activeBandeChatTab === "alliance" && aDesAllies) {
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(maBande.id, toutesBandes);
msgsAffiches = (logs[key] || new Array()).slice(-50);
} else {
msgsAffiches = (maBande.tchat || new Array()).slice(-50);
}
const msgListDiv = mk("div", "background:#141210;border:1px solid #44403c;border-radius:6px;height:210px;overflow-y:auto;padding:6px;");
msgListDiv.id = "bande-chat-messages";
if (msgsAffiches.length === 0) {
msgListDiv.appendChild(mk("p", "color:#78716c;padding:8px;", "Aucun message sur ce canal pour le moment."));
} else {
msgsAffiches.forEach(function(msg) {
const line = mk("div", "padding:5px 8px;border-bottom:1px solid #292524;font-size:0.88rem;");
line.appendChild(mk("span", "color:#78716c;", "[" + msg.heure + "] "));
line.appendChild(mk("strong", "color:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#fbbf24") + ";", msg.auteur + " "));
line.appendChild(mk("span", "color:#a8a29e;font-size:0.78rem;", "(" + msg.rang + ") : "));
line.appendChild(mk("span", "color:#e7e5e4;", msg.texte));
msgListDiv.appendChild(line);
});
}
chatCard.appendChild(msgListDiv);
if (perms.tchat) {
const inpRow = mk("div", "display:flex;gap:8px;margin-top:8px;");
const chatInp = mk("input", "flex:1;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
chatInp.type = "text"; chatInp.id = "bande-chat-input"; chatInp.maxLength = 250;
chatInp.placeholder = activeBandeChatTab === "alliance" ? "Écrire à toute l'Alliance..." : "Écrire dans le tchat de la Bande...";
chatInp.onkeydown = function(e) { if (e.key === "Enter") envoyerMessageTchatBande(); };
const btnSend = mk("button", "padding:8px 16px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "Envoyer");
btnSend.type = "button"; btnSend.onclick = envoyerMessageTchatBande;
inpRow.appendChild(chatInp); inpRow.appendChild(btnSend);
chatCard.appendChild(inpRow);
} else {
chatCard.appendChild(mk("p", "color:#f87171;font-size:0.85rem;margin-top:6px;", "Votre rang ne vous autorise pas à écrire dans le tchat."));
}
root.appendChild(chatCard);
msgListDiv.scrollTop = msgListDiv.scrollHeight;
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
            if (!Array.isArray(bandes[vId].guerres)) bandes[vId].guerres = new Array();
            if (!Array.isArray(bandes[aId].guerres)) bandes[aId].guerres = new Array();
            if (!sontBandesEnGuerre(vId, aId, bandes)) {
                bandes[vId].guerres.push({ contreId: aId, contreNom: bandes[aId].nom, contreTag: bandes[aId].tag, date: dateStr, totale: false });
                bandes[aId].guerres.push({ contreId: vId, contreNom: bandes[vId].nom, contreTag: bandes[vId].tag, date: dateStr, totale: false });
                nouvellesGuerres = true;
                (bandes[vId].membres || new Array()).forEach(function(m) {
                    if (accounts[m.email] && accounts[m.email].gameState) {
                        const st = accounts[m.email].gameState;
                        if (!Array.isArray(st.courrier)) st.courrier = new Array();
                        st.courrier.unshift({
                            id: "war_ally_" + Date.now() + "_" + m.email + "_" + aId,
                            categorie: "rapport",
                            expediteur: "Alerte Pacte d'Alliance",
                            sujet: "🚨 ALERTE ALLIANCE : Entrée en guerre contre " + bandes[aId].nom + " [" + bandes[aId].tag + "]",
                            contenu: motifTexte + "\n\nConformément à votre pacte d'alliance, votre Bande [" + bandes[vId].tag + "] est automatiquement passée en GUERRE contre " + bandes[aId].nom + " [" + bandes[aId].tag + "] !",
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
    if (!b || !perms || !perms.guerre) {
        alert("Seul le Chef (ou un rang autorisé par le Chef) peut déclarer la guerre !");
        return;
    }
    const cibleVal = document.getElementById("war-target-select").value;
    const bandes = getAllBandes();
    const coalMoi = getCoalitionIds(b.id, bandes);
    const autresIds = Object.keys(bandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
    if (autresIds.length === 0) {
        alert("Aucune Bande ennemie ou neutre disponible !");
        return;
    }
    const estTotale = (cibleVal === "ALL");
    if (estTotale) {
        if (!confirm("⚠️ ATTENTION : La GUERRE TOTALE contre toutes les Bandes est IRRÉVERSIBLE ! Vous ne pourrez jamais demander la paix. Confirmer ?")) return;
    }
    const ciblesAEngager = estTotale ? autresIds : [cibleVal];
    let nbDeclarations = 0;
    ciblesAEngager.forEach(function(targetId) {
        const cibleBande = bandes[targetId];
        if (!cibleBande) return;
        if (!Array.isArray(bandes[b.id].guerres)) bandes[b.id].guerres = new Array();
        if (!Array.isArray(cibleBande.guerres)) cibleBande.guerres = new Array();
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
    if (nbDeclarations === 0) {
        alert("Vous êtes déjà en guerre contre cette ou ces Bandes !");
        return;
    }
    saveAllBandes(bandes);
    ciblesAEngager.forEach(function(targetId) {
        declencherGuerreAllianceAutomatique(b.id, targetId, "La Bande " + b.nom + " [" + b.tag + "] a déclaré la guerre à votre allié " + bandes[targetId].nom + " [" + bandes[targetId].tag + "] !");
    });
    renderBandeSection(true);
    updateMap();
    alert(estTotale
        ? ("🔥 GUERRE TOTALE IRRÉVERSIBLE DÉCLARÉE contre " + nbDeclarations + " Bande(s) !")
        : ("⚔️ Guerre déclarée contre " + bandes[cibleVal].nom + " [" + bandes[cibleVal].tag + "] !"));
}

function demanderAnnulationGuerre(contreId) {
    const b = getMaBandeObj();
    const perms = getMesPermissionsBande();
    if (!b || !perms || !perms.guerre) {
        alert("Seul le Chef ou un Officier habilité peut proposer la paix !");
        return;
    }
    const bandes = getAllBandes();
    const cibleBande = bandes[contreId];
    if (!cibleBande) return;
    const guerreObj = (b.guerres || new Array()).find(function(g) { return g.contreId === contreId; });
    if (!guerreObj) return;
    if (guerreObj.totale) {
        alert("Cette guerre est une GUERRE TOTALE : elle est irréversible !");
        return;
    }
    const accounts = getAllAccounts();
    const reqId = "peace_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    let nbNotifies = 0;
    (cibleBande.membres || new Array()).forEach(function(m) {
        const pDest = getPermissionsMembreDansBande(cibleBande, m.email);
        if (pDest && pDest.guerre && accounts[m.email] && accounts[m.email].gameState) {
            const st = accounts[m.email].gameState;
            if (!Array.isArray(st.courrier)) st.courrier = new Array();
            const msgObj = {
                id: reqId + "_" + m.email,
                peaceReqId: reqId,
                categorie: "joueur",
                sousType: "paix_bande",
                statutAction: "en_attente",
                peaceData: {
                    bandeDemandeurId: b.id,
                    bandeDemandeurNom: b.nom,
                    bandeDemandeurTag: b.tag,
                    bandeCibleId: cibleBande.id
                },
                expediteur: gameState.joueur.pseudo + " [" + b.tag + "]",
                expediteurEmail: currentAccountEmail,
                sujet: "Demande de cessez-le-feu : " + b.nom + " [" + b.tag + "]",
                contenu: "La Bande " + b.nom + " [" + b.tag + "] propose d'annuler la guerre en cours contre votre Bande " + cibleBande.nom + " [" + cibleBande.tag + "].\n\nSeul le Chef ou un Officier habilité peut valider ou refuser cette demande de paix.",
                date: new Date().toLocaleString("fr-FR"),
                lu: false
            };
            st.courrier.unshift(msgObj);
            if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
            accounts[m.email].gameState = st;
            nbNotifies++;
        }
    });
    saveAllAccounts(accounts);
    alert("Demande de paix envoyée par courrier radio au Chef et aux Officiers de " + cibleBande.nom + " [" + cibleBande.tag + "] (" + nbNotifies + " destinataire(s)) !");
}

function repondreDemandePaixBande(msgId, accepter) {
    const msg = (gameState.courrier || new Array()).find(function(m) { return m.id === msgId; });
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
                if (c.peaceReqId === msg.peaceReqId) {
                    c.statutAction = accepter ? "accepte" : "refuse";
                    c.lu = true;
                }
            });
        }
    });
    msg.statutAction = accepter ? "accepte" : "refuse";
    msg.lu = true;
    if (accepter) {
        if (bandeA && Array.isArray(bandeA.guerres)) {
            bandeA.guerres = bandeA.guerres.filter(function(g) { return g.contreId !== pd.bandeCibleId; });
        }
        if (bandeB && Array.isArray(bandeB.guerres)) {
            bandeB.guerres = bandeB.guerres.filter(function(g) { return g.contreId !== pd.bandeDemandeurId; });
        }
        saveAllBandes(bandes);
        if (accounts[msg.expediteurEmail] && accounts[msg.expediteurEmail].gameState) {
            accounts[msg.expediteurEmail].gameState.courrier.unshift({
                id: "rep_paix_" + Date.now(),
                categorie: "joueur",
                expediteur: gameState.joueur.pseudo,
                sujet: "Paix acceptée avec " + (bandeB ? bandeB.nom : "la Bande adverse"),
                contenu: "Votre demande d'annulation de guerre a été acceptée ! Les hostilités sont officiellement terminées.",
                date: new Date().toLocaleString("fr-FR"),
                lu: false
            });
        }
        saveAllAccounts(accounts);
        saveCurrentPlayerState();
        renderCourrier();
renderBandeSection(true);
updateMap();
alert("🕊️ Paix signée ! La guerre entre les deux Bandes est annulée.");
} else {
if (accounts[msg.expediteurEmail] && accounts[msg.expediteurEmail].gameState) {
accounts[msg.expediteurEmail].gameState.courrier.unshift({
id: "rep_paix_" + Date.now(),
categorie: "joueur",
expediteur: gameState.joueur.pseudo,
sujet: "Demande de paix refusée",
contenu: gameState.joueur.pseudo + " a refusé votre demande de cessez-le-feu. La guerre continue !",
date: new Date().toLocaleString("fr-FR"),
lu: false
});
}
saveAllAccounts(accounts);
saveCurrentPlayerState();
renderCourrier();
alert("Demande de paix refusée. La guerre continue !");
}
}
function envoyerMessageCollectifBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande();
if (!b || !perms || !perms.msgCollectif) {
alert("Vous n'avez pas la permission d'envoyer un message collectif à toute la Bande !");
return;
}
const sujet = (document.getElementById("bande-mass-subject").value || "").trim() || ("Message de la Bande [" + b.tag + "]");
const contenu = (document.getElementById("bande-mass-body").value || "").trim();
if (!contenu) { alert("Écrivez un message avant d'envoyer !"); return; }
const accounts = getAllAccounts();
let nbEnvoyes = 0;
(b.membres || new Array()).forEach(function(m) {
if (m.email === currentAccountEmail) return;
if (accounts[m.email] && accounts[m.email].gameState) {
const st = accounts[m.email].gameState;
if (!Array.isArray(st.courrier)) st.courrier = new Array();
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
st.courrier.unshift(msgObj);
if (typeof cloudPosterCourrierDirect === "function") cloudPosterCourrierDirect(m.email, msgObj);
accounts[m.email].gameState = st;
nbEnvoyes++;
}
});
saveAllAccounts(accounts);
document.getElementById("bande-mass-subject").value = "";
document.getElementById("bande-mass-body").value = "";
alert("Message circulaire envoyé à " + nbEnvoyes + " membre(s) de la Bande !");
}
let activeBandeChatTab = "bande";
function switchBandeChatTab(mode) {
activeBandeChatTab = mode;
renderBandeSection(true);
}
function envoyerMessageTchatBande() {
const b = getMaBandeObj();
const perms = getMesPermissionsBande() || {
estChef: false,
rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
tchat: true
};
if (!b || !perms.tchat) {
alert("Vous n'avez pas l'autorisation d'écrire dans le tchat.");
return;
}
const inp = document.getElementById("bande-chat-input");
if (!inp) return;
const texte = (inp.value || "").trim();
if (!texte) return;
const bandes = getAllBandes();
const heureStr = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const msgId = "chat_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
if (activeBandeChatTab === "alliance") {
const coal = getCoalitionIds(b.id, bandes);
if (coal.length <= 1) {
alert("Vous n'avez aucune Bande alliée pour le moment.");
return;
}
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(b.id, bandes);
if (!Array.isArray(logs[key])) logs[key] = new Array();
logs[key].push({
id: msgId,
auteur: gameState.joueur.pseudo + " [" + b.tag + "]",
rang: perms.rangNom,
texte: texte,
heure: heureStr
});
if (logs[key].length > 50) logs[key] = logs[key].slice(logs[key].length - 50);
saveAllAlliancesLogs(logs);
} else {
if (!Array.isArray(bandes[b.id].tchat)) bandes[b.id].tchat = new Array();
bandes[b.id].tchat.push({
id: msgId,
auteur: gameState.joueur.pseudo,
rang: perms.rangNom,
texte: texte,
heure: heureStr
});
if (bandes[b.id].tchat.length > 50) {
bandes[b.id].tchat = bandes[b.id].tchat.slice(bandes[b.id].tchat.length - 50);
}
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
(bObjDest.membres || new Array()).forEach(function(m) {
if (m.email === currentAccountEmail) return;
cloudPosterCourrierDirect(m.email, {
id: "bchat_" + msgId + "_" + m.email,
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
let msgsAffiches = new Array();
if (activeBandeChatTab === "alliance" && aDesAllies) {
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(maBande.id, toutesBandes);
msgsAffiches = (logs[key] || new Array()).slice(-50);
} else {
msgsAffiches = (maBande.tchat || new Array()).slice(-50);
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
function renderBandeSection(forcerRebuilt) {
const root = document.getElementById("bande-dynamic-root");
if (!root) return;
if (forcerRebuilt !== true && root.children.length > 0 && document.getElementById("bande-chat-messages")) {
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
header.appendChild(mk("h2", "", "Fonder votre Bande (Alliance 2100)"));
header.appendChild(mk("p", "", "Taxe commerciale interne : 5 % (au lieu de 10 %)"));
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
[["ecu", "Écu blindé"], ["rond", "Bouclier rond"], ["hexagone", "Hexagone"], ["losange", "Losange"], ["fanion", "Fanion"]].forEach(function(o) {
const opt = mk("option", "", o[1]); opt.value = o[0]; selForme.appendChild(opt);
});
dForme.appendChild(selForme);
const dIcone = mk("div", "");
dIcone.appendChild(mk("label", "", "Emblème intérieur :"));
const selIcone = mk("select", "width:100%;padding:7px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
selIcone.id = "blason-icone"; selIcone.onchange = updateBlasonCreatorPreview;
[["crane", "Crâne"], ["eclair", "Éclair"], ["engrenage", "Roue dentée"], ["epees", "Épées croisées"], ["flamme", "Flamme"], ["radiation", "Radiation"], ["couronne", "Couronne"], ["coeur", "Cœur"], ["licorne", "Tête de licorne"]].forEach(function(o) {
const opt = mk("option", "", o[1]); opt.value = o[0]; selIcone.appendChild(opt);
});
dIcone.appendChild(selIcone);
rowSel.appendChild(dForme); rowSel.appendChild(dIcone);
formCol.appendChild(rowSel);
const rowColors = mk("div", "display:flex;gap:12px;align-items:center;margin-top:4px;");
[["Fond : ", "blason-bg-color", "#78350f"], ["Bordure : ", "blason-border-color", "#f59e0b"], ["Emblème : ", "blason-icon-color", "#fbbf24"]].forEach(function(col) {
const lbl = mk("label", "", col[0]);
const inpC = mk("input", ""); inpC.type = "color"; inpC.id = col[1]; inpC.value = col[2]; inpC.oninput = updateBlasonCreatorPreview;
lbl.appendChild(inpC); rowColors.appendChild(lbl);
});
formCol.appendChild(rowColors);
grid.appendChild(formCol);
box.appendChild(grid);
box.appendChild(mk("label", "margin-top:8px;", "Description de la Bande (modifiable ensuite) :"));
const txtDesc = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtDesc.id = "bande-create-desc"; txtDesc.rows = 3; txtDesc.placeholder = "Devise, règles de recrutement, diplomatie...";
box.appendChild(txtDesc);
const btnCreate = mk("button", "", "Fonder la Bande");
btnCreate.type = "button"; btnCreate.className = "start-game-btn"; btnCreate.onclick = creerNouvelleBande;
box.appendChild(btnCreate);
root.appendChild(box);
const listBox = mk("div", "max-width:780px;margin-top:16px;"); listBox.className = "logistics-summary";
listBox.appendChild(mk("h3", "color:#fbbf24;margin-bottom:8px;", "Bandes existantes en Europe"));
const ids = Object.keys(toutesBandes);
if (ids.length === 0) {
listBox.appendChild(mk("p", "color:#a8a29e;", "Aucune Bande fondée pour l'instant. Soyez le premier chef de gang d'Europe !"));
} else {
ids.forEach(function(id) {
const bd = toutesBandes[id];
const item = mk("div", "display:flex;align-items:center;gap:12px;padding:8px;border-bottom:1px solid #44403c;");
const svgWrap = mk("div", ""); svgWrap.innerHTML = genererBlasonSVG(bd.blason, 48);
const info = mk("div", "");
info.appendChild(mk("strong", "color:#fbbf24;", bd.nom + " [" + bd.tag + "] — Membres : " + (bd.membres || new Array()).length));
info.appendChild(mk("p", "font-size:0.85rem;color:#d6d3d1;", bd.description));
item.appendChild(svgWrap); item.appendChild(info);
listBox.appendChild(item);
});
}
root.appendChild(listBox);
return;
}
const perms = getMesPermissionsBande() || {
estChef: false,
rangNom: (gameState.bande && gameState.bande.role) ? gameState.bande.role : "Membre",
inviter: false,
exclure: false,
description: false,
gererRangs: false,
construire: false,
guerre: false,
msgCollectif: false,
tchat: true
};
const coalMoi = getCoalitionIds(maBande.id, toutesBandes);
const alliesIds = coalMoi.filter(function(id) { return id !== maBande.id; });
const nonAlliesIds = Object.keys(toutesBandes).filter(function(id) { return coalMoi.indexOf(id) === -1; });
const header = mk("div", ""); header.className = "section-header";
const leftH = mk("div", "display:flex;align-items:center;gap:14px;");
const blasonWrap = mk("div", ""); blasonWrap.innerHTML = genererBlasonSVG(maBande.blason, 72);
const titleWrap = mk("div", "");
titleWrap.appendChild(mk("h2", "", maBande.nom + " [" + maBande.tag + "]"));
titleWrap.appendChild(mk("p", "", "Votre rang : " + perms.rangNom + " | Taxe interne : 5 % fixe"));
leftH.appendChild(blasonWrap); leftH.appendChild(titleWrap);
const btnLeave = mk("button", "padding:8px 14px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:6px;font-weight:bold;cursor:pointer;", perms.estChef ? "Dissoudre la Bande" : "Quitter la Bande");
btnLeave.type = "button"; btnLeave.onclick = quitterOuDissoudreBande;
header.appendChild(leftH); header.appendChild(btnLeave);
root.appendChild(header);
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
const memBox = mk("div", "margin-top:14px;"); memBox.className = "logistics-summary";
memBox.appendChild(mk("h3", "color:#fbbf24;", "Membres de la Bande (" + (maBande.membres || new Array()).length + ")"));
const memTable = mk("table", ""); memTable.className = "galaxy-table";
const mHead = mk("thead", ""); const mTrH = mk("tr", "");
["Survivant", "Rang", "Action"].forEach(function(h) { mTrH.appendChild(mk("th", "", h)); });
mHead.appendChild(mTrH); memTable.appendChild(mHead);
const mBody = mk("tbody", "");
(maBande.membres || new Array()).forEach(function(m) {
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
rBox.appendChild(mk("h3", "color:#fbbf24;", "Gestion des Rangs & Droits (Style OGame)"));
const rTable = mk("table", "font-size:0.83rem;"); rTable.className = "galaxy-table";
const rHead = mk("thead", ""); const rTrH = mk("tr", "");
["Rang", "Inviter", "Exclure", "Desc.", "Rangs", "Repaire", "Guerre", "Msg Tous", "Tchat", "Suppr."].forEach(function(h) {
rTrH.appendChild(mk("th", "", h));
});
rHead.appendChild(rTrH); rTable.appendChild(rHead);
const rBody = mk("tbody", "");
(maBande.rangs || new Array()).forEach(function(r) {
const p = r.perms || {};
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
} else {
tdDel.textContent = "-";
}
tr.appendChild(tdDel); rBody.appendChild(tr);
});
rTable.appendChild(rBody); rBox.appendChild(rTable);
const newRankRow = mk("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;background:#141210;padding:10px;border-radius:6px;");
const inpNewR = mk("input", "padding:6px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:4px;");
inpNewR.type = "text"; inpNewR.id = "new-rank-name"; inpNewR.placeholder = "Nom du nouveau rang";
newRankRow.appendChild(inpNewR);
[["perm-inviter", "Inviter", false], ["perm-exclure", "Exclure", false], ["perm-description", "Desc.", false], ["perm-rangs", "Rangs", false], ["perm-construire", "Repaire", false], ["perm-guerre", "Guerre", false], ["perm-msg-collectif", "Msg Tous", false], ["perm-tchat", "Tchat", true]].forEach(function(chk) {
const lbl = mk("label", "");
const cb = mk("input", ""); cb.type = "checkbox"; cb.id = chk[0]; cb.checked = chk[2];
lbl.appendChild(cb); lbl.appendChild(document.createTextNode(" " + chk[1]));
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
const btnValiderParams = mk("button", "padding:10px 22px;background:#16a34a;color:#fff;border:2px solid #4ade80;border-radius:8px;font-weight:bold;font-size:0.95rem;cursor:pointer;box-shadow:0 3px 12px rgba(22,163,74,0.4);", "✅ Valider et enregistrer les paramètres de la Bande");
btnValiderParams.type = "button";
btnValiderParams.onclick = validerParametresBande;
saveBar.appendChild(btnValiderParams);
root.appendChild(saveBar);
}
if (perms.msgCollectif) {
const mBox = mk("div", "margin-top:14px;"); mBox.className = "logistics-summary";
mBox.appendChild(mk("h3", "color:#fbbf24;", "Envoyer un message radio à toute la Bande"));
const inpSuj = mk("input", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
inpSuj.type = "text"; inpSuj.id = "bande-mass-subject"; inpSuj.placeholder = "Sujet du message collectif...";
const txtB = mk("textarea", "padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
txtB.id = "bande-mass-body"; txtB.rows = 2; txtB.placeholder = "Annonce à tous les membres de la Bande...";
const btnMass = mk("button", "width:auto;align-self:flex-start;padding:7px 14px;background:#d97706;color:#fff;border:none;border-radius:5px;font-weight:bold;cursor:pointer;", "Diffuser à tous les membres");
btnMass.type = "button"; btnMass.onclick = envoyerMessageCollectifBande;
mBox.appendChild(inpSuj); mBox.appendChild(txtB); mBox.appendChild(btnMass);
root.appendChild(mBox);
}
const allyBox = mk("div", "margin-top:14px;border-color:#38bdf8;"); allyBox.className = "logistics-summary";
allyBox.appendChild(mk("h3", "color:#38bdf8;", "🤝 Alliances de Bandes (Défense mutuelle & Tchat commun)"));
if (alliesIds.length === 0) {
allyBox.appendChild(mk("p", "color:#a8a29e;", "Aucune Bande alliée pour le moment."));
} else {
alliesIds.forEach(function(aId) {
const al = toutesBandes[aId];
if (al) allyBox.appendChild(mk("p", "color:#7dd3fc;font-weight:bold;margin:3px 0;", "🤝 ALLIÉ : " + al.nom + " [" + al.tag + "] (" + (al.membres || new Array()).length + " membres)"));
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
const opt = mk("option", "", toutesBandes[id].nom + " [" + toutesBandes[id].tag + "]" + (!compat.ok ? " (Bloqué : guerre en cours dans la coalition)" : ""));
opt.value = id;
if (!compat.ok) opt.disabled = true;
selAlly.appendChild(opt);
});
const btnAlly = mk("button", "padding:9px 16px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "🤝 Proposer une alliance");
btnAlly.type = "button"; btnAlly.onclick = proposerAllianceBande;
rowAlly.appendChild(selAlly); rowAlly.appendChild(btnAlly);
allyBox.appendChild(rowAlly);
}
root.appendChild(allyBox);
const warBox = mk("div", "margin-top:14px;border-color:#ef4444;"); warBox.className = "logistics-summary";
warBox.appendChild(mk("h3", "color:#ef4444;", "⚔️ Guerres en cours (Bandes ennemies en rouge)"));
if ((maBande.guerres || new Array()).length === 0) {
warBox.appendChild(mk("p", "color:#a8a29e;", "Aucune guerre en cours."));
} else {
maBande.guerres.forEach(function(g) {
const pWar = mk("p", "color:#ef4444;font-weight:bold;margin:4px 0;", "⚔️ ENNEMI : " + g.contreNom + " [" + g.contreTag + "] (depuis le " + g.date + ") ");
if (g.totale) {
pWar.appendChild(mk("span", "color:#ef4444;font-size:0.82rem;border:1px solid #ef4444;padding:2px 6px;border-radius:4px;", "[GUERRE TOTALE — IRRÉVERSIBLE]"));
} else if (perms.guerre) {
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
const optAll = mk("option", "", "🔥 TOUTES LES BANDES (Guerre Totale — Irréversible)"); optAll.value = "ALL";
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
const btnTabA = mk("button", "padding:5px 12px;border-radius:5px;border:1px solid #38bdf8;cursor:pointer;font-weight:bold;background:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#292524") + ";color:" + (activeBandeChatTab === "alliance" ? "#1c1917" : "#7dd3fc") + ";", "🤝 Tchat de l'Alliance (" + (alliesIds.length + 1) + " Bandes)");
btnTabA.type = "button"; btnTabA.onclick = function() { switchBandeChatTab("alliance"); };
tabsRow.appendChild(btnTabA);
}
chatCard.appendChild(tabsRow);
let msgsAffiches = new Array();
if (activeBandeChatTab === "alliance" && aDesAllies) {
const logs = getAllAlliancesLogs();
const key = getAllianceChatKey(maBande.id, toutesBandes);
msgsAffiches = (logs[key] || new Array()).slice(-50);
} else {
msgsAffiches = (maBande.tchat || new Array()).slice(-50);
}
const msgListDiv = mk("div", "background:#141210;border:1px solid #44403c;border-radius:6px;height:210px;overflow-y:auto;padding:6px;");
msgListDiv.id = "bande-chat-messages";
if (msgsAffiches.length === 0) {
msgListDiv.appendChild(mk("p", "color:#78716c;padding:8px;", "Aucun message sur ce canal pour le moment."));
} else {
msgsAffiches.forEach(function(msg) {
const line = mk("div", "padding:5px 8px;border-bottom:1px solid #292524;font-size:0.88rem;");
line.appendChild(mk("span", "color:#78716c;", "[" + msg.heure + "] "));
line.appendChild(mk("strong", "color:" + (activeBandeChatTab === "alliance" ? "#38bdf8" : "#fbbf24") + ";", msg.auteur + " "));
line.appendChild(mk("span", "color:#a8a29e;font-size:0.78rem;", "(" + msg.rang + ") : "));
line.appendChild(mk("span", "color:#e7e5e4;", msg.texte));
msgListDiv.appendChild(line);
});
}
chatCard.appendChild(msgListDiv);
if (perms.tchat) {
const inpRow = mk("div", "display:flex;gap:8px;margin-top:8px;");
const chatInp = mk("input", "flex:1;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;");
chatInp.type = "text"; chatInp.id = "bande-chat-input"; chatInp.maxLength = 250;
chatInp.placeholder = activeBandeChatTab === "alliance" ? "Écrire à toute l'Alliance..." : "Écrire dans le tchat de la Bande...";
chatInp.onkeydown = function(e) { if (e.key === "Enter") envoyerMessageTchatBande(); };
const btnSend = mk("button", "padding:8px 16px;background:#d97706;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;", "Envoyer");
btnSend.type = "button"; btnSend.onclick = envoyerMessageTchatBande;
inpRow.appendChild(chatInp); inpRow.appendChild(btnSend);
chatCard.appendChild(inpRow);
} else {
chatCard.appendChild(mk("p", "color:#f87171;font-size:0.85rem;margin-top:6px;", "Votre rang ne vous autorise pas à écrire dans le tchat."));
}
root.appendChild(chatCard);
msgListDiv.scrollTop = msgListDiv.scrollHeight;
}