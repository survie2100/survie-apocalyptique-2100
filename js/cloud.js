// SYNCHRONISATION MULTIJOUEUR TEMPS RÉEL (SUPABASE REALTIME + COURRIER + AMIS + IMPACTS COMBAT PVP + BANDES & TCHAT)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";

let cloudSyncEnCours = false;
let cloudPremierChargementFait = false;
let cloudDernierPush = {};
let cloudMessagesTraites = {};
let cloudAttaquesEntrantes = [];
let realtimeSocket = null;
let realtimeHeartbeat = null;

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    const raw = localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
    return raw ? raw.trim().toLowerCase() : null;
}

async function cloudPosterCourrierDirect(destEmail, messageObj) {
    if (!cloudEstConfigure() || !destEmail || !messageObj) return;
    const cle = "boite_" + destEmail.trim().toLowerCase();
    try {
        const resGet = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": "Bearer " + SUPABASE_ANON_KEY
            }
        });
        let liste = [];
        if (resGet.ok) {
            const rows = await resGet.json();
            if (rows && rows[0] && Array.isArray(rows[0].valeur)) {
                liste = rows[0].valeur;
            }
        }
        liste.unshift(messageObj);
        if (liste.length > 60) liste = liste.slice(0, 60);

        await fetch(SUPABASE_URL + "/rest/v1/survie_kv?on_conflict=cle", {
            method: "POST",
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": "Bearer " + SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            },
            body: JSON.stringify({ cle: cle, valeur: liste, updated_at: new Date().toISOString() })
        });
    } catch (e) {}
}

function notifierAttaqueEntranteCloud(cibleEmail, attaqueData) {
    if (!cloudEstConfigure() || !cibleEmail) return;
    const cle = "attaques_vers_" + cibleEmail.trim().toLowerCase();
    fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
        headers: {
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": "Bearer " + SUPABASE_ANON_KEY
        }
    }).then(function(r) { return r.ok ? r.json() : []; }).then(function(rows) {
        let liste = (rows && rows[0] && Array.isArray(rows[0].valeur)) ? rows[0].valeur : [];
        const now = Date.now();
        liste = liste.filter(function(a) { return a && a.impactTimestamp > now; });
        liste.push(attaqueData);
        cloudPushRow(cle, liste);
    }).catch(function() {});
}

function renderIncomingAttacksBanner() {
    let banner = document.getElementById("incoming-attack-banner");
    const now = Date.now();
    const actives = (cloudAttaquesEntrantes || []).filter(function(a) { return a && a.impactTimestamp > now; });

    if (actives.length === 0) {
        if (banner) banner.style.display = "none";
        return;
    }

    if (!banner) {
        banner = document.createElement("div");
        banner.id = "incoming-attack-banner";
        banner.style.cssText = "position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:9999;background:linear-gradient(90deg,#7f1d1d,#b91c1c,#7f1d1d);color:#fff;border:2px solid #fca5a5;border-radius:8px;padding:10px 18px;box-shadow:0 4px 20px rgba(220,38,38,0.65);font-weight:bold;text-align:center;min-width:320px;max-width:92vw;";
        document.body.appendChild(banner);
    }

    banner.style.display = "block";
    banner.innerHTML = actives.map(function(a) {
        const sec = Math.max(0, Math.ceil((a.impactTimestamp - now) / 1000));
        const min = Math.floor(sec / 60);
        const rem = sec % 60;
        const chrono = (min < 10 ? "0" : "") + min + "m " + (rem < 10 ? "0" : "") + rem + "s";
        const typeTxt = (a.typeAction === "espionnage") ? "🕵️ ESPIONNAGE DÉTECTÉ" : "🚨 ALERTE ATTAQUE ENTRANTE";
        return "<div style='margin:2px 0;'>" + typeTxt + " — <strong>" + (a.attaquantPseudo || "Inconnu") + "</strong> " + (a.attaquantTag || "") + " approche de <strong>" + a.ville + " #" + a.quartier + "</strong> | Impact dans <span style='color:#fde047;font-size:1.08em;'>" + chrono + "</span></div>";
    }).join("");
}

function appliquerImpactCombatSubi(mDist) {
    if (!gameState || !mDist || !mDist.impactData) return;
    const imp = mDist.impactData;

    if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
    gameState.statsCombat.defence += (imp.ptsDefenceGagnes || 0);

    let zone = gameState;
    if (imp.quartier && Number(imp.quartier) !== Number(gameState.joueur.quartier) && Array.isArray(gameState.colonies)) {
        const col = gameState.colonies.find(function(c) { return c.pays === imp.pays && c.ville === imp.ville && Number(c.quartier) === Number(imp.quartier); });
        if (col) zone = col;
    }

    if (imp.pertesUnites) {
        Object.keys(imp.pertesUnites).forEach(function(uId) {
            const perte = imp.pertesUnites[uId] || 0;
            const uObj = (zone.unitesSol || []).find(function(x) { return x.id === uId; }) || (zone.vehicules || []).find(function(x) { return x.id === uId; });
            if (uObj && perte > 0) uObj.quantite = Math.max(0, uObj.quantite - perte);
        });
    }
    if (imp.pertesDefenses) {
        Object.keys(imp.pertesDefenses).forEach(function(dId) {
            const perte = imp.pertesDefenses[dId] || 0;
            const dObj = (zone.defenses || []).find(function(x) { return x.id === dId; });
            if (dObj && perte > 0) dObj.quantite = Math.max(0, dObj.quantite - perte);
        });
    }

    if (imp.butinPille && zone.ressources) {
        zone.ressources.nourriture = Math.max(0, zone.ressources.nourriture - (imp.butinPille.nourriture || 0));
        zone.ressources.eau = Math.max(0, zone.ressources.eau - (imp.butinPille.eau || 0));
        zone.ressources.metaux = Math.max(0, zone.ressources.metaux - (imp.butinPille.metaux || 0));
        zone.ressources.carburant = Math.max(0, zone.ressources.carburant - (imp.butinPille.carburant || 0));
    }
}

async function cloudPullAll() {
    if (!cloudEstConfigure() || cloudSyncEnCours) return;
    cloudSyncEnCours = true;
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?select=cle,valeur", {
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": "Bearer " + SUPABASE_ANON_KEY
            }
        });
        if (!res.ok) return;
        const rows = await res.json();

        const localAccountsStr = localStorage.getItem("survie2100_accounts");
        const accountsObj = localAccountsStr ? JSON.parse(localAccountsStr) : {};
        const monEmail = getActiveEmailCloud();
        let aChange = !cloudPremierChargementFait;
        cloudPremierChargementFait = true;

        rows.forEach(function(row) {
            if (row.cle.indexOf("joueur_") === 0) {
                const emailJoueur = row.cle.substring(7).trim().toLowerCase();
                const distAcc = row.valeur;
                if (!distAcc || !distAcc.gameState || !distAcc.gameState.joueur) return;

                if (emailJoueur !== monEmail) {
                    const avant = JSON.stringify(accountsObj[emailJoueur] || null);
                    const apres = JSON.stringify(distAcc);
                    if (avant !== apres) {
                        accountsObj[emailJoueur] = distAcc;
                        aChange = true;
                    }
                }
            } else if (monEmail && row.cle === "boite_" + monEmail) {
                const boiteDist = Array.isArray(row.valeur) ? row.valeur : [];
                if (typeof gameState !== "undefined" && gameState) {
                    if (!Array.isArray(gameState.courrier)) gameState.courrier = [];
                    if (!Array.isArray(gameState.courrierSupprimesIds)) gameState.courrierSupprimesIds = [];
                    const idsLocaux = gameState.courrier.map(function(m) { return String(m.id); });
                    const supprimesIds = gameState.courrierSupprimesIds.map(String);

                    boiteDist.forEach(function(item) {
                        const mDist = Array.isArray(item) ? item[0] : item;
                        if (!mDist || !mDist.id) return;
                        const mid = String(mDist.id);
                        if (idsLocaux.indexOf(mid) === -1 && supprimesIds.indexOf(mid) === -1 && !cloudMessagesTraites[mid]) {
                            cloudMessagesTraites[mid] = true;

                            if (mDist.sousType === "bande_sync" && mDist.bandeObj) {
                                if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
                                const bAll = (typeof getAllBandes === "function") ? getAllBandes() : {};
                                bAll[mDist.bandeObj.id] = mDist.bandeObj;
                                origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
                                if (gameState.bande && gameState.bande.id === mDist.bandeObj.id && mDist.nouveauRole) {
                                    gameState.bande.role = mDist.nouveauRole;
                                }
                                if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
                                    accountsObj[monEmail].gameState = gameState;
                                }
                                if (typeof renderBandeSection === "function") renderBandeSection(true);
aChange = true;
return;
}
if (mDist.sousType === "bande_chat" && mDist.chatMsg) {
if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
if (mDist.mode === "alliance" && mDist.allianceKey) {
const aLogs = (typeof getAllAlliancesLogs === "function") ? getAllAlliancesLogs() : {};
if (!Array.isArray(aLogs[mDist.allianceKey])) aLogs[mDist.allianceKey] = [];
if (!aLogs[mDist.allianceKey].some(function(x) { return x.id === mDist.chatMsg.id; })) {
aLogs[mDist.allianceKey].push(mDist.chatMsg);
if (aLogs[mDist.allianceKey].length > 50) aLogs[mDist.allianceKey] = aLogs[mDist.allianceKey].slice(-50);
origLocalSetItem("survie2100_alliance_chats", JSON.stringify(aLogs));
}
} else if (mDist.bandeId) {
const bAll = (typeof getAllBandes === "function") ? getAllBandes() : {};
if (bAll[mDist.bandeId]) {
if (!Array.isArray(bAll[mDist.bandeId].tchat)) bAll[mDist.bandeId].tchat = [];
if (!bAll[mDist.bandeId].tchat.some(function(x) { return x.id === mDist.chatMsg.id; })) {
bAll[mDist.bandeId].tchat.push(mDist.chatMsg);
if (bAll[mDist.bandeId].tchat.length > 50) bAll[mDist.bandeId].tchat = bAll[mDist.bandeId].tchat.slice(-50);
origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
}
}
}
if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
accountsObj[monEmail].gameState = gameState;
}
aChange = true;
return;
}
if (!mDist.sujet && !mDist.titre && !mDist.contenu) {
if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
return;
}
if (mDist.sousType === "ami_accepte" && mDist.amiEmail) {
if (!Array.isArray(gameState.amis)) gameState.amis = [];
if (gameState.amis.indexOf(mDist.amiEmail) === -1) gameState.amis.push(mDist.amiEmail);
gameState.demandesAmisEnvoyees = (gameState.demandesAmisEnvoyees || []).filter(function(e) { return e !== mDist.amiEmail; });
}
if (mDist.sousType === "ami_supprime" && mDist.amiEmail) {
if (Array.isArray(gameState.amis)) {
gameState.amis = gameState.amis.filter(function(e) { return e !== mDist.amiEmail; });
}
gameState.demandesAmisEnvoyees = (gameState.demandesAmisEnvoyees || []).filter(function(e) { return e !== mDist.amiEmail; });
if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
accountsObj[monEmail].gameState.amis = gameState.amis;
accountsObj[monEmail].gameState.demandesAmisEnvoyees = gameState.demandesAmisEnvoyees;
}
}
if (mDist.sousType === "impact_combat") {
appliquerImpactCombatSubi(mDist);
}
if (mDist.sousType === "admin_gift" && mDist.giftData && gameState && gameState.ressources) {
const rk = mDist.giftData.resKey;
const q = Number(mDist.giftData.qty) || 0;
if (rk && q > 0) gameState.ressources[rk] = (gameState.ressources[rk] || 0) + q;
}
gameState.courrier.unshift(mDist);
if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
accountsObj[monEmail].gameState = gameState;
}
aChange = true;
}
});
}
} else if (monEmail && row.cle === "attaques_vers_" + monEmail) {
const now = Date.now();
const nouvelles = (Array.isArray(row.valeur) ? row.valeur : []).filter(function(a) { return a && a.impactTimestamp > now; });
cloudAttaquesEntrantes = nouvelles;
renderIncomingAttacksBanner();
} else if (row.cle === "survie2100_bandes" || row.cle === "survie2100_alliance_chats") {
const localValStr = localStorage.getItem(row.cle);
const localVal = localValStr ? JSON.parse(localValStr) : {};
const distVal = row.valeur || {};
const fusion = Object.assign({}, localVal, distVal);
if (row.cle === "survie2100_bandes") {
Object.keys(fusion).forEach(function(bId) {
const locB = localVal[bId];
const distB = distVal[bId];
if (locB && distB) {
fusion[bId].description = distB.description || locB.description;
fusion[bId].rangs = distB.rangs || locB.rangs;
fusion[bId].membres = distB.membres || locB.membres;
const tchatMix = (locB.tchat || []).concat(distB.tchat || []);
const seenMsg = {};
fusion[bId].tchat = tchatMix.filter(function(msg) {
const k = (msg.id || ((msg.heure || "") + "|" + (msg.auteur || "") + "|" + (msg.texte || "")));
if (seenMsg[k]) return false;
seenMsg[k] = true;
return true;
}).slice(-50);
}
});
if (typeof gameState !== "undefined" && gameState && gameState.bande && fusion[gameState.bande.id]) {
const maB = fusion[gameState.bande.id];
const moiMem = (maB.membres || []).find(function(m) { return (m.email || "").toLowerCase() === monEmail; });
if (moiMem) {
const rObj = (maB.rangs || []).find(function(r) { return r.id === moiMem.rangId; });
const nouveauRole = (moiMem.email.toLowerCase() === (maB.chefEmail || "").toLowerCase()) ? "Chef" : (rObj ? rObj.nom : "Membre");
if (gameState.bande.role !== nouveauRole) {
gameState.bande.role = nouveauRole;
if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
accountsObj[monEmail].gameState.bande.role = nouveauRole;
}
aChange = true;
}
}
}
} else if (row.cle === "survie2100_alliance_chats") {
Object.keys(fusion).forEach(function(kAlli) {
const mixA = (localVal[kAlli] || []).concat(distVal[kAlli] || []);
const seenA = {};
fusion[kAlli] = mixA.filter(function(msg) {
const k = (msg.id || ((msg.heure || "") + "|" + (msg.auteur || "") + "|" + (msg.texte || "")));
if (seenA[k]) return false;
seenA[k] = true;
return true;
}).slice(-50);
});
}
const fusionStr = JSON.stringify(fusion);
if (fusionStr !== localValStr) {
origLocalSetItem(row.cle, fusionStr);
aChange = true;
}
}
});
if (typeof gameState !== "undefined" && gameState && Array.isArray(gameState.courrier)) {
const avantLen = gameState.courrier.length;
gameState.courrier = gameState.courrier.filter(function(m) { return m && (m.sujet || m.titre || m.contenu); });
if (gameState.courrier.length !== avantLen) aChange = true;
}
const newAccountsStr = JSON.stringify(accountsObj);
if (newAccountsStr !== localAccountsStr) {
origLocalSetItem("survie2100_accounts", newAccountsStr);
aChange = true;
}
if (monEmail && accountsObj[monEmail]) {
await cloudPushRow("joueur_" + monEmail, accountsObj[monEmail]);
if (typeof gameState !== "undefined" && gameState && Array.isArray(gameState.courrier)) {
await cloudPushRow("boite_" + monEmail, gameState.courrier);
}
}
if (aChange && monEmail) {
if (typeof updateUI === "function") updateUI();
if (typeof renderCourrier === "function") renderCourrier();
if (typeof remplirDestinatairesCourrier === "function") remplirDestinatairesCourrier();
if (typeof updateMap === "function") updateMap();
if (typeof renderClassementSection === "function") renderClassementSection();
if (typeof renderBandeSection === "function") renderBandeSection();
}
} catch (e) {
} finally {
cloudSyncEnCours = false;
}
}
async function cloudPushRow(cle, valeurObj) {
if (!cloudEstConfigure()) return;
const str = JSON.stringify(valeurObj);
if (cloudDernierPush[cle] === str) return;
try {
const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?on_conflict=cle", {
method: "POST",
headers: {
"apikey": SUPABASE_ANON_KEY,
"Authorization": "Bearer " + SUPABASE_ANON_KEY,
"Content-Type": "application/json",
"Prefer": "resolution=merge-duplicates"
},
body: JSON.stringify({ cle: cle, valeur: valeurObj, updated_at: new Date().toISOString() })
});
if (res.ok) {
cloudDernierPush[cle] = str;
}
} catch (e) {}
}
function initSupabaseRealtime() {
if (!cloudEstConfigure()) return;
if (realtimeSocket && (realtimeSocket.readyState === WebSocket.OPEN || realtimeSocket.readyState === WebSocket.CONNECTING)) return;
const wsUrl = SUPABASE_URL.replace("https://", "wss://") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(SUPABASE_ANON_KEY) + "&vsn=1.0.0";
try {
realtimeSocket = new WebSocket(wsUrl);
let refCounter = 1;
realtimeSocket.onopen = function() {
realtimeSocket.send(JSON.stringify({
topic: "realtime:public:survie_kv",
event: "phx_join",
payload: {
config: {
postgres_changes: [{ event: "*", schema: "public", table: "survie_kv" }]
}
},
ref: String(refCounter++)
}));
if (realtimeHeartbeat) clearInterval(realtimeHeartbeat);
realtimeHeartbeat = setInterval(function() {
if (realtimeSocket && realtimeSocket.readyState === WebSocket.OPEN) {
realtimeSocket.send(JSON.stringify({
topic: "phoenix",
event: "heartbeat",
payload: {},
ref: String(refCounter++)
}));
}
}, 25000);
};
realtimeSocket.onmessage = function(evt) {
try {
const msg = JSON.parse(evt.data);
if (msg.event === "postgres_changes") {
cloudPullAll();
}
} catch (e) {}
};
realtimeSocket.onclose = function() {
setTimeout(initSupabaseRealtime, 3000);
};
} catch (e) {}
}
const origLocalSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(k, v) {
origLocalSetItem(k, v);
if (k === "survie2100_accounts") {
try {
const obj = JSON.parse(v);
const monEmail = getActiveEmailCloud();
if (monEmail && obj[monEmail]) {
cloudPushRow("joueur_" + monEmail, obj[monEmail]);
if (obj[monEmail].gameState && Array.isArray(obj[monEmail].gameState.courrier)) {
cloudPushRow("boite_" + monEmail, obj[monEmail].gameState.courrier);
}
}
} catch (e) {}
} else if (k === "survie2100_bandes" || k === "survie2100_alliance_chats") {
try {
delete cloudDernierPush[k];
cloudPushRow(k, JSON.parse(v)).then(function() {
setTimeout(cloudPullAll, 300);
});
} catch (e) {}
}
};
cloudPullAll();
initSupabaseRealtime();
setInterval(cloudPullAll, 5000);
setInterval(renderIncomingAttacksBanner, 1000);

---

### Fichier 3/4 : `combat.js` (Copier-coller intégral)

```javascript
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
    document.getElementById("spy-info-text").textContent = "Espionnes disponibles : " + (esp ? esp.quantite : 0) + " | Tour d'observation Niv. " + tourNiv + " (+" + (tourNiv * 10) + "% réussite, " + (1 + Math.floor(tourNiv / 2)) + " espionnage(s) simultané(s)).";

    const mis = (ctx.defenses || []).find(function(d) { return d.id === "missile"; });
    document.getElementById("missile-info-text").textContent = "Missiles en silo : " + (mis ? mis.quantite : 0) + ". Chaque missile ennemi a 50% de chance d'être intercepté individuellement par un missile adverse.";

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
    if (!orig || !target) return 1.0;
    if (target.pays !== orig.pays) return 3.0;
    if (target.ville !== orig.ville) return 1.8;
    const diffQuartier = Math.max(1, Math.abs((Number(target.quartier) || 1) - (Number(orig.quartier) || 1)));
    return 1.0 + (diffQuartier * 0.03);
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
    const vitEffective = Math.round(vitesseConvoi * (speedPct / 100));
    const tempsAllerSec = vitEffective > 0 ? Math.max(10, Math.round((dist * 1800) / vitEffective)) : 0;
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

function recalculerLogistiqueSpy() {
    if (!currentTarget) return null;
    const ctx = getZoneCombatActive();
    const esp = (ctx.unitesSol || []).find(function(u) { return u.id === "espion"; });
    const qty = 1;
    const speedPct = parseInt(document.getElementById("spy-speed-pct").value, 10) || 100;
    const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
    const vitBase = esp ? esp.vitesse : 120;
    const vitEffective = Math.round(vitBase * bonusVitInf * (speedPct / 100));
    const dist = getFacteurDistance(currentTarget);
    const tempsAllerSec = Math.max(8, Math.round((dist * 1500) / Math.max(1, vitEffective)));
    const fuelReq = Math.ceil(5 * dist * 2 * (0.4 + 0.6 * Math.pow(speedPct / 100, 1.6)));

    document.getElementById("spy-logi-temps").textContent = "Temps Aller : " + formatDureeSecondes(tempsAllerSec) + " | Temps Aller-Retour : " + formatDureeSecondes(tempsAllerSec * 2);
    document.getElementById("spy-logi-fuel").textContent = "Carburant requis (Aller-Retour) : " + fuelReq + " Carburant";
    return { qty: qty, speedPct: speedPct, vitEffective: vitEffective, tempsAllerSec: tempsAllerSec, fuelReq: fuelReq };
}

function executerEspionnage() {
    if (!currentTarget) return;
    const ctx = getZoneCombatActive();
    const logi = recalculerLogistiqueSpy();
    const esp = (ctx.unitesSol || []).find(function(u) { return u.id === "espion"; });
    if (!esp || esp.quantite < 1) { alert("Vous n'avez aucune Espionne disponible sur ce quartier !"); return; }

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
esp.quantite -= 1;
const now = Date.now();
const trajet = {
id: "tr_" + now + "_" + Math.floor(Math.random() * 1000),
type: "espionnage",
labelMission: "Espionnage (1 Espionne)",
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
espionsQty: 1,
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
typeAction: "espionnage",
pays: currentTarget.pays,
ville: currentTarget.ville,
quartier: currentTarget.quartier,
impactTimestamp: trajet.arriveeTimestamp
});
}
saveCurrentPlayerState();
renderTout();
fermerCombatModal();
alert("Espionne envoyée en infiltration ! Suivez le trajet sur la Vue d'ensemble.");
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
const now = Date.now();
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
impactTimestamp: trajet.arriveeTimestamp
});
}
saveCurrentPlayerState();
renderTout();
fermerCombatModal();
alert("Convoi d'attaque en route ! Suivez sa progression sur la Vue d'ensemble.");
}
function resoudreImpactRaid(trajet) {
const cible = trajet.cible;
const atkForce = [];
const bonusAtkInf = 1 + getRechLevel("rech_tir") * 0.1;
const bonusDefInf = 1 + getRechLevel("rech_muscu") * 0.1;
const bonusVitInf = 1 + getRechLevel("rech_athletisme") * 0.2;
const bonusAtkVeh = 1 + getRechLevel("rech_munitions") * 0.1;
const bonusDefVeh = 1 + getRechLevel("rech_blindage") * 0.1;
const bonusVitVeh = 1 + getRechLevel("rech_salle_mun") * 0.2;
trajet.unites.forEach(function(item) {
if (item.categorie === "sol") {
const u = gameState.unitesSol.find(function(x) { return x.id === item.id; });
if (u) atkForce.push({ id: u.id, nom: u.nom, type: "inf", categorie: "sol", qty: item.qty, qtyInitiale: item.qty, atk: u.attaque * bonusAtkInf, def: u.defence * bonusDefInf, vit: u.vitesse * bonusVitInf, cadence: u.cadence, fret: u.fret });
} else {
const v = gameState.vehicules.find(function(x) { return x.id === item.id; });
if (v) atkForce.push({ id: v.id, nom: v.nom, type: "veh", categorie: "veh", qty: item.qty, qtyInitiale: item.qty, atk: v.attaque * bonusAtkVeh, def: v.defence * bonusDefVeh, vit: v.vitesse * bonusVitVeh, cadence: v.cadence, fret: v.fret });
}
});
const defForce = [];
let murailleNiv = 0;
let aRadar = false;
let resCible = null;
let botRef = null;
let joueurCibleState = null;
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
if (dId === "radar" && q > 0) aRadar = true;
if (dId === "missile") return;
const ref = gameState.defenses.find(function(x) { return x.id === dId; });
if (ref && q > 0 && ref.attaque > 0) defForce.push({ id: ref.id, nom: ref.nom, type: "def", qty: q, qtyInitiale: q, atk: ref.attaque, def: ref.defence, vit: ref.vitesse, cadence: ref.cadence });
});
} else {
const accounts = getAllAccounts();
const cibleMail = (cible.email || "").trim().toLowerCase();
if (accounts[cibleMail] && accounts[cibleMail].gameState) {
joueurCibleState = accounts[cibleMail].gameState;
let zoneDef = joueurCibleState;
if (Number(cible.quartier) !== Number(joueurCibleState.joueur.quartier) && Array.isArray(joueurCibleState.colonies)) {
const colDef = joueurCibleState.colonies.find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); });
if (colDef) zoneDef = colDef;
}
resCible = zoneDef.ressources;
const bMur = (zoneDef.batimentsMilitaires || []).find(function(b) { return b.id === "muraille"; });
murailleNiv = bMur ? bMur.niveau : 0;
(zoneDef.unitesSol || []).forEach(function(u) {
if (u.quantite > 0 && u.id !== "espion") defForce.push({ id: u.id, nom: u.nom, type: "inf", qty: u.quantite, qtyInitiale: u.quantite, atk: u.attaque, def: u.defence, vit: u.vitesse, cadence: u.cadence, refObj: u });
});
(zoneDef.vehicules || []).forEach(function(v) {
if (v.quantite > 0) defForce.push({ id: v.id, nom: v.nom, type: "veh", qty: v.quantite, qtyInitiale: v.quantite, atk: v.attaque, def: v.defence, vit: v.vitesse, cadence: v.cadence, refObj: v });
});
(zoneDef.defenses || []).forEach(function(d) {
if (d.id === "radar" && d.quantite > 0) aRadar = true;
if (d.id === "missile") return;
if (d.quantite > 0 && d.attaque > 0) defForce.push({ id: d.id, nom: d.nom, type: "def", qty: d.quantite, qtyInitiale: d.quantite, atk: d.attaque, def: d.defence, vit: d.vitesse, cadence: d.cadence, refObj: d });
});
}
}
const journalCombat = [];
journalCombat.push("=== RAPPORT DE COMBAT DÉTAILLÉ (MAX 20 TOURS) ===");
journalCombat.push("Attaquant : " + gameState.joueur.pseudo + " (" + trajet.origine + ")");
journalCombat.push("Défenseur : " + cible.nom + " (" + cible.ville + " #" + cible.quartier + ")");
if (aRadar) {
atkForce.forEach(function(u) { u.def *= 0.95; });
journalCombat.push("• Brouillage Radar défenseur actif : -5 % de défense pour l'attaquant.");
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
const ciblesVivantes = campAdverse.filter(function(x) { return x.qty > 0; });
if (ciblesVivantes.length === 0) return;
const coups = Math.max(1, u.cadence || 1);
const tagCamp = (act.camp === "atk") ? "[ATK]" : "[DEF]";
const tagCible = (act.camp === "atk") ? "[DEF]" : "[ATK]";
for (let c = 0; c < coups; c++) {
const ciblesActuelles = campAdverse.filter(function(x) { return x.qty > 0; });
if (ciblesActuelles.length === 0) break;
const cibleRand = getItem(ciblesActuelles, Math.floor(Math.random() * ciblesActuelles.length));
let mult = 1.0;
if (u.id === "soldat" && (cibleRand.id === "fous" || cibleRand.id === "combattant")) mult *= 1.1;
if (u.id === "artilleur" && cibleRand.type === "veh") mult *= 1.5;
if (u.id === "buggy" && cibleRand.type === "inf") mult *= 1.3;
if (u.id === "helicoptere" && cibleRand.type === "inf") mult *= 2.0;
if (u.id === "canon_aa" && cibleRand.id === "helicoptere") mult *= 1.5;
if (u.id === "mitrailleuse_toit" && cibleRand.type === "inf") mult *= 1.1;
if (cibleRand.id === "artilleur" && u.type === "inf") mult *= 1.1;
if (cibleRand.id === "helicoptere" && u.id === "tank") mult *= 1.5;
if (cibleRand.id === "bunker_sol" && u.type === "inf") mult *= 0.9;
const dmg = Math.round((u.atk * u.qty * mult) / coups);
cibleRand.poolDegats = (cibleRand.poolDegats || 0) + dmg;
const pertes = Math.min(cibleRand.qty, Math.floor(cibleRand.poolDegats / Math.max(1, cibleRand.def)));
if (pertes > 0) {
cibleRand.qty -= pertes;
cibleRand.poolDegats -= pertes * cibleRand.def;
}
journalCombat.push(
tagCamp + " " + u.qty + "x " + u.nom + " attaque " + tagCible + " " + cibleRand.nom +
" -> " + dmg + " dégâts" + (mult !== 1.0 ? " (x" + mult.toFixed(1) + ")" : "") +
(pertes > 0 ? (" | -" + pertes + " détruit(s) (reste " + cibleRand.qty + ")") : "")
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
const defRestants = defForce.reduce(function(sum, x) { return sum + x.qty; }, 0);
const atkRestants = atkForce.reduce(function(sum, x) { return sum + x.qty; }, 0);
const pertesUnitesDef = {};
const pertesDefensesDef = {};
if (cible.estBot && botRef) {
defForce.forEach(function(d) {
if (typeof botRef.unites[d.id] !== "undefined") botRef.unites[d.id] = d.qty;
if (typeof botRef.defenses[d.id] !== "undefined") botRef.defenses[d.id] = d.qty;
});
} else if (joueurCibleState) {
defForce.forEach(function(d) {
const detruits = Math.max(0, (d.qtyInitiale || d.qty) - d.qty);
if (d.type === "def") pertesDefensesDef[d.id] = (pertesDefensesDef[d.id] || 0) + detruits;
else pertesUnitesDef[d.id] = (pertesUnitesDef[d.id] || 0) + detruits;
if (d.refObj) d.refObj.quantite = d.qty;
});
}
let butin = { nourriture: 0, eau: 0, metaux: 0, carburant: 0 };
let resultatFinalTexte = "";
if (atkRestants === 0) {
resultatFinalTexte = "💀 DÉFAITE TOTALE (Tour " + tour + ") : Toutes vos troupes ont été éliminées au combat. Aucun trajet de retour.";
} else if (defRestants === 0 && fretSurvivant > 0 && resCible) {
let capReste = fretSurvivant;
butin.nourriture = Math.min(Math.floor(resCible.nourriture * 0.5), Math.floor(capReste / 4));
resCible.nourriture -= butin.nourriture; capReste -= butin.nourriture;
butin.eau = Math.min(Math.floor(resCible.eau * 0.5), Math.floor(capReste / 3));
resCible.eau -= butin.eau; capReste -= butin.eau;
butin.metaux = Math.min(Math.floor(resCible.metaux * 0.5), Math.floor(capReste / 2));
resCible.metaux -= butin.metaux; capReste -= butin.metaux;
butin.carburant = Math.min(Math.floor(resCible.carburant * 0.5), capReste);
resCible.carburant -= butin.carburant;
trajet.butin = butin;
resultatFinalTexte = "🏆 VICTOIRE au Tour " + tour + " ! Survivants en route retour : " + atkRestants + "\n" +
"Butin embarqué (déchargé à l'arrivée au camp) :\n" +
"+ " + butin.nourriture + " Nourriture | + " + butin.eau + " Eau | + " + butin.metaux + " Métaux | + " + butin.carburant + " Carburant";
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
if (!joueurCibleState.statsCombat) joueurCibleState.statsCombat = { attaque: 0, defence: 0 };
joueurCibleState.statsCombat.defence += ptsGagnesDefenseur;
journalCombat.push("\n🎖️ POINTS MILITAIRES PVP : Attaquant +" + ptsGagnesAttaquant + " pts Attaque | Défenseur +" + ptsGagnesDefenseur + " pts Défense");
}
journalCombat.push("\n=== RÉSULTAT FINAL ===");
journalCombat.push(resultatFinalTexte);
const texteRapportComplet = journalCombat.join("\n");
ajouterRapportCourrier("Rapport de combat : " + cible.nom, texteRapportComplet);
if (!cible.estBot && joueurCibleState) {
const cibleMail = (cible.email || "").trim().toLowerCase();
const rapportDefObj = {
id: "rep_def_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
categorie: "rapport",
sousType: "impact_combat",
expediteur: "Tour de Guet",
sujet: "🚨 Vous avez été attaqué par " + gameState.joueur.pseudo + " !",
contenu: texteRapportComplet,
date: new Date().toLocaleString("fr-FR"),
lu: false,
impactData: {
pays: cible.pays,
ville: cible.ville,
quartier: cible.quartier,
pertesUnites: pertesUnitesDef,
pertesDefenses: pertesDefensesDef,
butinPille: butin,
ptsDefenceGagnes: ptsGagnesDefenseur
}
};
if (!Array.isArray(joueurCibleState.courrier)) joueurCibleState.courrier = [];
joueurCibleState.courrier.unshift(rapportDefObj);
if (typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(cibleMail, rapportDefObj);
}
const accounts = getAllAccounts();
if (accounts[cibleMail]) {
accounts[cibleMail].gameState = joueurCibleState;
saveAllAccounts(accounts);
}
if (gameState.bande && joueurCibleState.bande && typeof declencherGuerreAllianceAutomatique === "function") {
declencherGuerreAllianceAutomatique(
gameState.bande.id,
joueurCibleState.bande.id,
"🚨 AGRESSION : " + gameState.joueur.pseudo + " [" + gameState.bande.tag + "] a attaqué " + joueurCibleState.joueur.pseudo + " [" + joueurCibleState.bande.tag + "] !"
);
}
}
}
function resoudreImpactEspionnage(trajet) {
const cible = trajet.cible;
const tourAtk = getBatMilLevel("tour_observation");
let tourDef = 0;
let resCible = { nourriture: 0, eau: 0, metaux: 0, metauxRares: 0, carburant: 0 };
let lignesArmee = [];
let lignesDefenses = [];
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
const accounts = getAllAccounts();
const cibleMail = (cible.email || "").trim().toLowerCase();
if (accounts[cibleMail] && accounts[cibleMail].gameState) {
const st = accounts[cibleMail].gameState;
let zoneDef = st;
if (Number(cible.quartier) !== Number(st.joueur.quartier) && Array.isArray(st.colonies)) {
const colDef = st.colonies.find(function(c) { return c.pays === cible.pays && c.ville === cible.ville && Number(c.quartier) === Number(cible.quartier); });
if (colDef) zoneDef = colDef;
}
resCible = zoneDef.ressources;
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
}
const chance = Math.min(95, Math.max(10, 55 + (tourAtk * 10) - (tourDef * 20)));
const reussi = (Math.random() * 100) <= chance;
if (reussi) {
const msg = "Infiltration réussie sur " + cible.nom + " (" + cible.ville + " #" + cible.quartier + ") — Chances : " + chance + "%.\n\n" +
"📦 RESSOURCES REPÉRÉES :\n" +
"- Nourriture : " + Math.floor(resCible.nourriture) + "\n" +
"- Eau : " + Math.floor(resCible.eau) + "\n" +
"- Métaux : " + Math.floor(resCible.metaux) + "\n" +
"- Métaux rares : " + Math.floor(resCible.metauxRares) + "\n" +
"- Carburant : " + Math.floor(resCible.carburant) + "\n\n" +
"🛡️ DÉFENSES EN PLACE :\n" + (lignesDefenses.length > 0 ? lignesDefenses.join("\n") : "- Aucune défense") + "\n\n" +
"⚔️ ARMÉE STATIONNÉE :\n" + (lignesArmee.length > 0 ? lignesArmee.join("\n") : "- Aucune troupe") + "\n\n" +
"Votre Espionne rentre au camp.";
ajouterRapportCourrier("Rapport d'espionnage : " + cible.nom, msg);
} else {
const capturee = Math.random() < 0.5;
if (capturee) {
trajet.espionsQty = 0;
const msg = "Échec de l'infiltration sur " + cible.nom + " (" + cible.ville + " #" + cible.quartier + ") — Chances : " + chance + "%.\n" +
"❌ Votre Espionne a été repérée, capturée et définitivement perdue !";
ajouterRapportCourrier("Espionne capturée : " + cible.nom, msg);
} else {
trajet.espionsQty = 1;
const msg = "Échec de l'infiltration sur " + cible.nom + " (" + cible.ville + " #" + cible.quartier + ") — Chances : " + chance + "%.\n" +
"🏃 Votre Espionne a été repérée mais a réussi à s'échapper ! Elle rentre au camp bredouille.";
ajouterRapportCourrier("Espionnage raté (Fuite) : " + cible.nom, msg);
}
}
}
function executerTirMissiles() {
if (!currentTarget) return;
if (!verifierEtRompreProtection(currentTarget.nom, currentTarget.estBot)) return;
const ctx = getZoneCombatActive();
const misAtk = (ctx.defenses || []).find(function(d) { return d.id === "missile"; });
const nbTires = Math.max(1, parseInt(document.getElementById("missile-count-input").value, 10) || 1);
if (!misAtk || misAtk.quantite < nbTires) { alert("Pas assez de Missiles en silo sur ce quartier !"); return; }
misAtk.quantite -= nbTires;
let interceptes = 0;
let touches = 0;
let logDetails = [];
let ptsAttaqueMissiles = 0;
let ptsDefenceMissiles = 0;
const pertesDefensesMissile = {};
if (currentTarget.estBot) {
const botDefs = currentTarget.botData.defenses;
for (let m = 1; m <= nbTires; m++) {
if ((botDefs.missile || 0) > 0) {
botDefs.missile -= 1;
if (Math.random() < 0.5) {
interceptes++;
logDetails.push("Missile #" + m + " : INTERCEPTÉ en plein vol !");
} else {
touches++;
logDetails.push("Missile #" + m + " : L'interception a échoué -> IMPACT !");
}
} else {
touches++;
logDetails.push("Missile #" + m + " : Aucun missile défenseur -> IMPACT !");
}
}
if (touches > 0) {
let degatsRestants = touches * 500;
["tour_garde", "mitrailleuse_toit", "bunker_sol", "canon_aa", "radar"].forEach(function(dKey) {
while ((botDefs[dKey] || 0) > 0 && degatsRestants >= 120) {
botDefs[dKey] -= 1;
degatsRestants -= 120;
}
});
}
} else {
const cibleMail = (currentTarget.email || "").trim().toLowerCase();
const cibleState = currentTarget.state;
let zoneDef = cibleState;
if (Number(currentTarget.quartier) !== Number(cibleState.joueur.quartier) && Array.isArray(cibleState.colonies)) {
const colDef = cibleState.colonies.find(function(c) { return c.pays === currentTarget.pays && c.ville === currentTarget.ville && Number(c.quartier) === Number(currentTarget.quartier); });
if (colDef) zoneDef = colDef;
}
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
logDetails.push("Missile #" + m + " : L'interception a échoué -> IMPACT !");
}
} else {
touches++;
logDetails.push("Missile #" + m + " : Aucun missile défenseur -> IMPACT !");
}
}
if (touches > 0) {
let degatsRestants = touches * 500;
(zoneDef.defenses || []).forEach(function(dObj) {
if (dObj.id === "missile") return;
while (dObj.quantite > 0 && degatsRestants >= dObj.defence) {
dObj.quantite -= 1;
degatsRestants -= dObj.defence;
pertesDefensesMissile[dObj.id] = (pertesDefensesMissile[dObj.id] || 0) + 1;
ptsAttaqueMissiles += getValeurCombatUnite(dObj.id);
}
});
}
if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
gameState.statsCombat.attaque += ptsAttaqueMissiles;
if (!cibleState.statsCombat) cibleState.statsCombat = { attaque: 0, defence: 0 };
cibleState.statsCombat.defence += ptsDefenceMissiles;
const texteRapportBase = "Frappe de " + nbTires + " missile(s) sur " + currentTarget.nom + " (" + currentTarget.ville + " #" + currentTarget.quartier + ") :\n" +
"Interceptés : " + interceptes + " | Impacts au but : " + touches + "\n" +
"🎖️ Points militaires PvP : Attaquant +" + ptsAttaqueMissiles + " pts Attaque | Défenseur +" + ptsDefenceMissiles + " pts Défense\n\n" +
logDetails.join("\n");
const rapportDefMissile = {
id: "rep_mis_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
categorie: "rapport",
sousType: "impact_combat",
expediteur: "Alerte Balistique",
sujet: "🚀 Frappe de missiles subie de " + gameState.joueur.pseudo + " !",
contenu: texteRapportBase,
date: new Date().toLocaleString("fr-FR"),
lu: false,
impactData: {
pays: currentTarget.pays,
ville: currentTarget.ville,
quartier: currentTarget.quartier,
pertesUnites: {},
pertesDefenses: pertesDefensesMissile,
butinPille: null,
ptsDefenceGagnes: ptsDefenceMissiles
}
};
if (!Array.isArray(cibleState.courrier)) cibleState.courrier = [];
cibleState.courrier.unshift(rapportDefMissile);
if (typeof cloudPosterCourrierDirect === "function") {
cloudPosterCourrierDirect(cibleMail, rapportDefMissile);
}
const accounts = getAllAccounts();
if (accounts[cibleMail]) {
accounts[cibleMail].gameState = cibleState;
saveAllAccounts(accounts);
}
if (gameState.bande && cibleState.bande && typeof declencherGuerreAllianceAutomatique === "function") {
declencherGuerreAllianceAutomatique(
gameState.bande.id,
cibleState.bande.id,
"🚨 FRAPPE DE MISSILES : " + gameState.joueur.pseudo + " [" + gameState.bande.tag + "] a bombardé " + cibleState.joueur.pseudo + " [" + cibleState.bande.tag + "] !"
);
}
}
const texteRapport = "Frappe de " + nbTires + " missile(s) sur " + currentTarget.nom + " (" + currentTarget.ville + " #" + currentTarget.quartier + ") :\n" +
"Interceptés : " + interceptes + " | Impacts au but : " + touches +
(!currentTarget.estBot ? ("\n🎖️ Points militaires PvP gagnés : +" + ptsAttaqueMissiles + " pts Attaque") : "") +
"\n\n" + logDetails.join("\n");
ajouterRapportCourrier("Frappe de missiles : " + currentTarget.nom, texteRapport);
saveCurrentPlayerState();
renderDefenses();
const report = document.getElementById("combat-report-box");
report.classList.remove("hidden");
report.textContent = texteRapport;
}