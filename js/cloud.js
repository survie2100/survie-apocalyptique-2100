// SYNCHRONISATION MULTIJOUEUR TEMPS RÉEL (SUPABASE REALTIME + COURRIER + AMIS + IMPACTS COMBAT PVP)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";

let cloudSyncEnCours = false;
let cloudDernierPush = {};
let cloudMessagesTraites = {};
let cloudAttaquesEntrantes = [];
let realtimeSocket = null;
let realtimeHeartbeat = null;

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    return localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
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
        let liste = new Array();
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

function appliquerImpactCombatSubi(mDist) {
    if (!gameState || !mDist || !mDist.impactData) return;
    const imp = mDist.impactData;

    if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
    gameState.statsCombat.defence += (imp.ptsDefenceGagnes || 0);

    let zone = gameState;
    if (imp.quartier && imp.quartier !== gameState.joueur.quartier && Array.isArray(gameState.colonies)) {
        const col = gameState.colonies.find(function(c) { return c.pays === imp.pays && c.ville === imp.ville && c.quartier === imp.quartier; });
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
            headers: { "apikey": SUPABASE_ANON_KEY }
        });
        if (!res.ok) return;
        const rows = await res.json();

        const localAccountsStr = localStorage.getItem("survie2100_accounts");
        const accountsObj = localAccountsStr ? JSON.parse(localAccountsStr) : {};
        const monEmail = getActiveEmailCloud();
        let aChange = false;
        let nouveauCourrierRecu = false;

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
                }
            } else if (monEmail && row.cle === "boite_" + monEmail.toLowerCase()) {
                const boiteDist = Array.isArray(row.valeur) ? row.valeur : [];
                if (typeof gameState !== "undefined" && gameState) {
                    if (!Array.isArray(gameState.courrier)) gameState.courrier = [];
                    const idsLocaux = gameState.courrier.map(function(m) { return String(m.id); });
                    const supprimesIds = Array.isArray(gameState.courrierSupprimesIds) ? gameState.courrierSupprimesIds.map(String) : [];

                    boiteDist.forEach(function(item) {
                        const mDist = Array.isArray(item) ? item[0] : item;
                        if (!mDist || !mDist.id) return;
                        const mid = String(mDist.id);
                        if (idsLocaux.indexOf(mid) === -1 && supprimesIds.indexOf(mid) === -1 && !cloudMessagesTraites[mid]) {
                            cloudMessagesTraites[mid] = true;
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
            if (mDist.sousType === "bande_sync" && mDist.bandeObj) {
                const bAll = (typeof getAllBandes === "function") ? getAllBandes() : new Object();
                bAll[mDist.bandeObj.id] = mDist.bandeObj;
                origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
                if (gameState.bande && gameState.bande.id === mDist.bandeObj.id && mDist.nouveauRole) {
                    gameState.bande.role = mDist.nouveauRole;
                    if (accountsObj[monEmail] && accountsObj[monEmail].gameState && accountsObj[monEmail].gameState.bande) {
                        accountsObj[monEmail].gameState.bande.role = mDist.nouveauRole;
                    }
                }
                aChange = true;
                return;
            }
            if (mDist.sousType === "bande_chat" && mDist.chatMsg) {
                if (mDist.mode === "alliance" && mDist.allianceKey) {
                    const aLogs = (typeof getAllAlliancesLogs === "function") ? getAllAlliancesLogs() : new Object();
                    if (!Array.isArray(aLogs[mDist.allianceKey])) aLogs[mDist.allianceKey] = new Array();
                    if (!aLogs[mDist.allianceKey].some(function(x) { return x.id === mDist.chatMsg.id; })) {
                        aLogs[mDist.allianceKey].push(mDist.chatMsg);
                        if (aLogs[mDist.allianceKey].length > 50) aLogs[mDist.allianceKey] = aLogs[mDist.allianceKey].slice(-50);
                        origLocalSetItem("survie2100_alliance_chats", JSON.stringify(aLogs));
                    }
                } else if (mDist.bandeId) {
                    const bAll = (typeof getAllBandes === "function") ? getAllBandes() : new Object();
                    if (bAll[mDist.bandeId]) {
                        if (!Array.isArray(bAll[mDist.bandeId].tchat)) bAll[mDist.bandeId].tchat = new Array();
                        if (!bAll[mDist.bandeId].tchat.some(function(x) { return x.id === mDist.chatMsg.id; })) {
                            bAll[mDist.bandeId].tchat.push(mDist.chatMsg);
                            if (bAll[mDist.bandeId].tchat.length > 50) bAll[mDist.bandeId].tchat = bAll[mDist.bandeId].tchat.slice(-50);
                            origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
                        }
                    }
                }
                aChange = true;
                return;
            }
            gameState.courrier.unshift(mDist);
            if (accountsObj[monEmail] && accountsObj[monEmail].gameState) {
                accountsObj[monEmail].gameState = gameState;
            }
            aChange = true;
            nouveauCourrierRecu = true;
        }
    });
}
            } else if (monEmail && row.cle === "attaques_vers_" + monEmail.toLowerCase()) {
                const now = Date.now();
                const nouvelles = (Array.isArray(row.valeur) ? row.valeur : []).filter(function(a) { return a && a.impactTimestamp > now; });
                cloudAttaquesEntrantes = nouvelles;
                renderIncomingAttacksBanner();
                                   } else if (row.cle === "survie2100_bandes" || row.cle === "survie2100_alliance_chats") {
                const localValStr = localStorage.getItem(row.cle);
                const localVal = localValStr ? JSON.parse(localValStr) : new Object();
                const distVal = row.valeur || new Object();
                const fusion = Object.assign(new Object(), localVal, distVal);

                if (row.cle === "survie2100_bandes") {
                    Object.keys(fusion).forEach(function(bId) {
                        const locB = localVal[bId];
                        const distB = distVal[bId];
                        if (locB && distB) {
                            // Le Chef fait toujours foi pour la liste des membres, les rangs et la description
                            fusion[bId].description = distB.description || locB.description;
                            fusion[bId].rangs = distB.rangs || locB.rangs;
                            fusion[bId].membres = distB.membres || locB.membres;

                            // Fusionner le tchat de Bande (50 derniers messages)
                            const tchatMix = (locB.tchat || new Array()).concat(distB.tchat || new Array());
                            const seenMsg = new Object();
                            fusion[bId].tchat = tchatMix.filter(function(msg) {
                                const k = (msg.id || ((msg.heure || "") + "|" + (msg.auteur || "") + "|" + (msg.texte || "")));
                                if (seenMsg[k]) return false;
                                seenMsg[k] = true;
                                return true;
                            }).slice(-50);
                        }
                    });

                    // Synchroniser automatiquement mon rôle (ex: Officier) si le Chef vient de le changer
                    if (typeof gameState !== "undefined" && gameState && gameState.bande && fusion[gameState.bande.id]) {
                        const maB = fusion[gameState.bande.id];
                        const moiMem = (maB.membres || new Array()).find(function(m) { return m.email === monEmail; });
                        if (moiMem) {
                            const rObj = (maB.rangs || new Array()).find(function(r) { return r.id === moiMem.rangId; });
                            const nouveauRole = (moiMem.email === maB.chefEmail) ? "Chef" : (rObj ? rObj.nom : "Membre");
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
                        const mixA = (localVal[kAlli] || new Array()).concat(distVal[kAlli] || new Array());
                        const seenA = new Object();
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

        const newAccountsStr = JSON.stringify(accountsObj);
        if (newAccountsStr !== localAccountsStr) {
            origLocalSetItem("survie2100_accounts", newAccountsStr);
            aChange = true;
        }

        if (monEmail && accountsObj[monEmail]) {
            await cloudPushRow("joueur_" + monEmail, accountsObj[monEmail]);
            if (typeof gameState !== "undefined" && gameState && Array.isArray(gameState.courrier)) {
                await cloudPushRow("boite_" + monEmail.toLowerCase(), gameState.courrier);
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
                    cloudPushRow("boite_" + monEmail.toLowerCase(), obj[monEmail].gameState.courrier);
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