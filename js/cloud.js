// SYNCHRONISATION MULTIJOUEUR TEMPS RÉEL (SUPABASE REALTIME + COURRIER + ALERTE ATTAQUE)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";

let cloudSyncEnCours = false;
let cloudDernierPush = {};
let cloudMessagesConnuIds = {};
let cloudAttaquesEntrantes = [];
let realtimeSocket = null;
let realtimeHeartbeat = null;

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    return localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
}

function getAllMessagesFromState(gs) {
    if (!gs) return [];
    const list = [];
    const seen = {};
    ["courrier", "messages"].forEach(function(champ) {
        if (Array.isArray(gs[champ])) {
            gs[champ].forEach(function(m) {
                if (m && m.id && !seen[String(m.id)]) {
                    seen[String(m.id)] = true;
                    list.push(m);
                }
            });
        }
    });
    return list;
}

function notifierAttaqueEntranteCloud(cibleEmail, attaqueData) {
    if (!cloudEstConfigure() || !cibleEmail) return;
    const cle = "attaques_vers_" + cibleEmail;
    fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
        headers: { "apikey": SUPABASE_ANON_KEY }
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

async function cloudPullAll() {
    if (!cloudEstConfigure() || cloudSyncEnCours) return;
    cloudSyncEnCours = true;
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?select=cle,valeur", {
            headers: { "apikey": SUPABASE_ANON_KEY }
        });
        if (!res.ok) return;
        const rows = await res.json();

        const localAccountsStr = localStorage.getItem("survie2100_accounts");
        const accountsObj = localAccountsStr ? JSON.parse(localAccountsStr) : {};
        const monEmail = getActiveEmailCloud();
        let aChange = false;
        let nouveauCourrierRecu = false;
        let maBoiteDistante = null;

        rows.forEach(function(row) {
            if (row.cle.indexOf("joueur_") === 0) {
                const emailJoueur = row.cle.substring(7);
                const distAcc = row.valeur;
                if (!distAcc) return;

                if (emailJoueur !== monEmail) {
                    const avant = JSON.stringify(accountsObj[emailJoueur] || null);
                    const apres = JSON.stringify(distAcc);
                    if (avant !== apres) {
                        accountsObj[emailJoueur] = distAcc;
                        aChange = true;
                    }
                } else if (!maBoiteDistante && distAcc.gameState) {
                    const sqlMsgs = getAllMessagesFromState(distAcc.gameState);
                    if (sqlMsgs.length > 0 && accountsObj[monEmail] && accountsObj[monEmail].gameState) {
                        const locMsgs = getAllMessagesFromState(accountsObj[monEmail].gameState);
                        const locIds = locMsgs.map(function(m) { return String(m.id); });
                        sqlMsgs.forEach(function(m) {
                            const mid = String(m.id);
                            if (locIds.indexOf(mid) === -1 && !cloudMessagesConnuIds[mid]) {
                                cloudMessagesConnuIds[mid] = true;
                                if (!Array.isArray(accountsObj[monEmail].gameState.courrier)) accountsObj[monEmail].gameState.courrier = [];
                                accountsObj[monEmail].gameState.courrier.unshift(m);
                                if (typeof gameState !== "undefined" && gameState) {
                                    if (!Array.isArray(gameState.courrier)) gameState.courrier = [];
                                    gameState.courrier.unshift(m);
                                }
                                aChange = true;
                                nouveauCourrierRecu = true;
                            }
                        });
                    }
                }
            } else if (monEmail && row.cle === "courrier_" + monEmail) {
                maBoiteDistante = Array.isArray(row.valeur) ? row.valeur : [];
            } else if (monEmail && row.cle === "attaques_vers_" + monEmail) {
                const now = Date.now();
                const nouvelles = (Array.isArray(row.valeur) ? row.valeur : []).filter(function(a) { return a && a.impactTimestamp > now; });
                if (nouvelles.length > cloudAttaquesEntrantes.length && typeof addLog === "function") {
                    addLog("🚨 ALERTE RADAR : Une troupe ennemie approche de votre secteur !");
                }
                cloudAttaquesEntrantes = nouvelles;
                renderIncomingAttacksBanner();
            } else if (row.cle === "survie2100_bandes" || row.cle === "survie2100_alliance_chats") {
                const localValStr = localStorage.getItem(row.cle);
                const localVal = localValStr ? JSON.parse(localValStr) : {};
                const fusion = Object.assign({}, row.valeur || {}, localVal);
                const fusionStr = JSON.stringify(fusion);
                if (fusionStr !== localValStr) {
                    origLocalSetItem(row.cle, fusionStr);
                    aChange = true;
                }
            }
        });

        if (monEmail && accountsObj[monEmail] && accountsObj[monEmail].gameState && Array.isArray(maBoiteDistante)) {
            const monGs = accountsObj[monEmail].gameState;
            const locMsgs = getAllMessagesFromState(monGs);
            const locIds = locMsgs.map(function(m) { return String(m.id); });
            locIds.forEach(function(id) { cloudMessagesConnuIds[id] = true; });

            maBoiteDistante.forEach(function(mDist) {
                const mid = String(mDist.id);
                if (locIds.indexOf(mid) === -1 && !cloudMessagesConnuIds[mid]) {
                    cloudMessagesConnuIds[mid] = true;
                    if (!Array.isArray(monGs.courrier)) monGs.courrier = [];
                    if (!Array.isArray(monGs.messages)) monGs.messages = [];
                    monGs.courrier.unshift(mDist);
                    monGs.messages.unshift(mDist);
                    if (typeof gameState !== "undefined" && gameState) {
                        if (!Array.isArray(gameState.courrier)) gameState.courrier = [];
                        if (!Array.isArray(gameState.messages)) gameState.messages = [];
                        gameState.courrier.unshift(mDist);
                        gameState.messages.unshift(mDist);
                    }
                    aChange = true;
                    nouveauCourrierRecu = true;
                }
            });
        }

        const newAccountsStr = JSON.stringify(accountsObj);
        if (newAccountsStr !== localAccountsStr) {
            origLocalSetItem("survie2100_accounts", newAccountsStr);
            aChange = true;
        }

        if (monEmail && accountsObj[monEmail]) {
            await cloudPushRow("joueur_" + monEmail, accountsObj[monEmail]);
            await cloudPushRow("courrier_" + monEmail, getAllMessagesFromState(accountsObj[monEmail].gameState));
        }

        if (aChange && monEmail) {
            if (typeof updateUI === "function") updateUI();
            if (typeof updateCourrierBadge === "function") updateCourrierBadge();
            const secCarte = document.getElementById("carte");
            if (secCarte && secCarte.classList.contains("active") && typeof updateMap === "function") updateMap();
            const secClassement = document.getElementById("classement");
            if (secClassement && secClassement.classList.contains("active") && typeof renderClassementSection === "function") renderClassementSection();
const secBande = document.getElementById("bande");
if (secBande && secBande.classList.contains("active") && typeof renderBandeSection === "function") renderBandeSection();
const secCourrier = document.getElementById("courrier");
if (secCourrier && secCourrier.classList.contains("active")) {
if (typeof renderCourrierSection === "function") renderCourrierSection();
else if (typeof renderCourrier === "function") renderCourrier();
}
if (nouveauCourrierRecu && typeof addLog === "function") {
addLog("📨 Nouveau message reçu dans votre Courrier !");
}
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
cloudDernierPush[cle] = str;
try {
await fetch(SUPABASE_URL + "/rest/v1/survie_kv", {
method: "POST",
headers: {
"apikey": SUPABASE_ANON_KEY,
"Content-Type": "application/json",
"Prefer": "resolution=merge-duplicates"
},
body: JSON.stringify({ cle: cle, valeur: valeurObj, updated_at: new Date().toISOString() })
});
} catch (e) {}
}
// CONNEXION WEBSOCKET TEMPS RÉEL (SUPABASE REALTIME)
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
const mesMsgs = getAllMessagesFromState(obj[monEmail].gameState);
mesMsgs.forEach(function(m) { cloudMessagesConnuIds[String(m.id)] = true; });
cloudPushRow("joueur_" + monEmail, obj[monEmail]);
cloudPushRow("courrier_" + monEmail, mesMsgs);
}
Object.keys(obj).forEach(function(em) {
if (em !== monEmail && obj[em] && obj[em].gameState) {
const msgsDest = getAllMessagesFromState(obj[em].gameState);
if (msgsDest.length > 0) {
cloudPushRow("courrier_" + em, msgsDest);
}
cloudPushRow("joueur_" + em, obj[em]);
}
});
} catch (e) {}
} else if (k === "survie2100_bandes" || k === "survie2100_alliance_chats") {
try {
cloudPushRow(k, JSON.parse(v));
} catch (e) {}
}
};
cloudPullAll();
initSupabaseRealtime();
setInterval(cloudPullAll, 15000);
setInterval(renderIncomingAttacksBanner, 1000);