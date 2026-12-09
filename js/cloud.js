// SYNCHRONISATION MULTIJOUEUR SÉCURISÉE (CARTE PAR VILLE + PROFILS PUBLICS ANONYMISÉS + BOÎTE PRIVÉE)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";
let _supabaseClientInstance = null;
function getSupabaseClient() {
    if (_supabaseClientInstance) return _supabaseClientInstance;
    try {
        if (window.supabase && typeof window.supabase.createClient === "function") {
            _supabaseClientInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        }
    } catch (e) {}
    return _supabaseClientInstance;
}

function recupererTokenSupabaseStocke() {
    try {
        const raw = localStorage.getItem("sb-ikfkefvikalwqmhssxmh-auth-token");
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.access_token) return parsed.access_token;
        }
    } catch (e) {}
    return localStorage.getItem("survie2100_jwt") || null;
}

let supabaseAccessToken = recupererTokenSupabaseStocke();
let serveurEstAdminVerifie = false;

function getCloudHeaders(avecJson) {
    if (!supabaseAccessToken) supabaseAccessToken = recupererTokenSupabaseStocke();
    const token = supabaseAccessToken || SUPABASE_ANON_KEY;
    const h = {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + token
    };
    if (avecJson) {
        h["Content-Type"] = "application/json";
        h["Prefer"] = "resolution=merge-duplicates";
    }
    return h;
}

async function verifierStatutAdminServeur() {
    if (!supabaseAccessToken) {
        const sb = getSupabaseClient();
        if (sb) {
            try {
                const { data } = await sb.auth.getSession();
                if (data && data.session && data.session.access_token) {
                    supabaseAccessToken = data.session.access_token;
                    localStorage.setItem("survie2100_jwt", supabaseAccessToken);
                }
            } catch (e) {}
        }
    }
    if (!supabaseAccessToken) {
        serveurEstAdminVerifie = false;
        return false;
    }
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/admins?select=user_id&limit=1", {
            headers: getCloudHeaders(false)
        });
        if (res.ok) {
            const rows = await res.json();
            serveurEstAdminVerifie = Array.isArray(rows) && rows.length > 0;
        } else {
            serveurEstAdminVerifie = false;
        }
    } catch (e) {
        serveurEstAdminVerifie = false;
    }
    const btnAdmin = document.getElementById("btn-admin-panel");
    if (btnAdmin) btnAdmin.style.display = serveurEstAdminVerifie ? "inline-block" : "none";
    return serveurEstAdminVerifie;
}

async function verifierEmailBanniServeur(email) {
    if (!cloudEstConfigure() || !email) return false;
    const mailNorm = email.trim().toLowerCase();
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/banned_emails?email=eq." + encodeURIComponent(mailNorm) + "&select=email&limit=1", {
            headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + SUPABASE_ANON_KEY }
        });
        if (res.ok) {
            const rows = await res.json();
            return Array.isArray(rows) && rows.length > 0;
        }
    } catch (e) {}
    return false;
}

let cloudSyncEnCours = false;
let cloudDernierPush = new Object();
let cloudMessagesTraites = new Object();
let cloudAttaquesEntrantes = new Array();
let cloudCarteVilleCache = new Object();
let realtimeSocket = null;
let realtimeHeartbeat = null;
let serverTimeOffsetMs = 0;

function getServerNow() {
    return Date.now() + serverTimeOffsetMs;
}

function majHorlogeServeurDepuisHeader(res) {
    if (!res || !res.headers) return;
    const dateHdr = res.headers.get("Date");
    if (dateHdr) {
        const srvMs = Date.parse(dateHdr);
        if (!isNaN(srvMs)) {
            serverTimeOffsetMs = srvMs - Date.now();
        }
    }
}

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    const raw = localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
    return raw ? raw.trim().toLowerCase() : null;
}

function getPublicIdPourEmail(email) {
    const m = (email || "").trim().toLowerCase();
    let h = 2166136261;
    for (let i = 0; i < m.length; i++) {
        h ^= m.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return "surv_" + (h >>> 0).toString(16);
}

function construireProfilPublicClassement(accObj, email) {
    if (!accObj || !accObj.gameState || !accObj.gameState.joueur) return null;
    const st = accObj.gameState;
    const pts = (typeof calculerPointsJoueurOgame === "function")
        ? calculerPointsJoueurOgame(st)
        : { total: 0, batiments: 0, recherches: 0, armee: 0, defenses: 0, nbQuartiers: 1 };
    const sc = st.statsCombat || { attaque: 0, defence: 0 };
    return {
        publicId: getPublicIdPourEmail(email),
        pseudo: st.joueur.pseudo,
        bande: st.bande ? { id: st.bande.id, nom: st.bande.nom, tag: st.bande.tag } : null,
        statsCombat: { attaque: sc.attaque || 0, defence: sc.defence || 0 },
        pointsOgame: pts
    };
}

function purgerDonneesPriveesPourCloud(accObj) {
    if (!accObj) return null;
    const copie = JSON.parse(JSON.stringify(accObj));
    delete copie.password;
        if (copie.gameState) {
        delete copie.gameState.courrier;
    }
    return copie;
}

function estCompteValidePourCloud(accObj) {
    return Boolean(
        accObj &&
        accObj.personnageCree === true &&
        accObj.gameState &&
        accObj.gameState.joueur &&
        accObj.gameState.joueur.pseudo &&
        accObj.gameState.joueur.pseudo !== "Survivant_01"
    );
}

async function publierPositionsJoueurSurCarte(accObj, email) {
    if (!cloudEstConfigure() || !estCompteValidePourCloud(accObj)) return;
    const st = accObj.gameState;
    const mailNorm = email.trim().toLowerCase();
    const pubId = getPublicIdPourEmail(mailNorm);

    const zones = [{
        pays: st.joueur.pays,
        ville: st.joueur.ville,
        quartier: Number(st.joueur.quartier),
        estColonie: false,
        nomCamp: st.joueur.nomCamp || "Campement"
    }];
    (st.colonies || new Array()).forEach(function(col) {
        zones.push({
            pays: col.pays,
            ville: col.ville,
            quartier: Number(col.quartier),
            estColonie: true,
            nomCamp: col.nom || "Colonie"
        });
    });

    const parVille = new Object();
    zones.forEach(function(z) {
        const cleVille = "carte_" + z.pays + "_" + z.ville;
        if (!parVille[cleVille]) parVille[cleVille] = new Array();
        parVille[cleVille].push({
            quartier: z.quartier,
            publicId: pubId,
            email: mailNorm,
            pseudo: st.joueur.pseudo,
            nomCamp: z.nomCamp,
            estColonie: z.estColonie,
            bande: st.bande ? { id: st.bande.id, nom: st.bande.nom, tag: st.bande.tag } : null
        });
    });

    const clesVilles = Object.keys(parVille);
    for (let i = 0; i < clesVilles.length; i++) {
        const cleV = clesVilles[i];
        try {
            const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cleV) + "&select=valeur", {
                headers: getCloudHeaders(false)
            });
            let mapVille = new Object();
            if (res.ok) {
                const rows = await res.json();
                const firstRow = rows.at(0);
                if (firstRow && firstRow.valeur && typeof firstRow.valeur === "object") {
                    mapVille = firstRow.valeur;
                }
            }
            Object.keys(mapVille).forEach(function(qKey) {
                if (mapVille[qKey] && mapVille[qKey].publicId === pubId) {
                    delete mapVille[qKey];
                }
            });
            parVille[cleV].forEach(function(entry) {
                mapVille[String(entry.quartier)] = entry;
            });
            cloudCarteVilleCache[cleV] = mapVille;
            await cloudPushRow(cleV, mapVille);
        } catch (e) {}
    }
}

async function chargerOccupantsVilleCloud(pays, ville) {
    if (!cloudEstConfigure() || !pays || !ville) return new Object();
    const cleV = "carte_" + pays + "_" + ville;
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cleV) + "&select=valeur", {
            headers: getCloudHeaders(false)
        });
        if (res.ok) {
            const rows = await res.json();
            const firstRow = rows.at(0);
            if (firstRow && firstRow.valeur && typeof firstRow.valeur === "object") {
                cloudCarteVilleCache[cleV] = firstRow.valeur;
                if (typeof updateMap === "function") updateMap();
                return firstRow.valeur;
            }
        }
    } catch (e) {}
    return cloudCarteVilleCache[cleV] || new Object();
}

async function cloudPosterCourrierDirect(destEmail, messageObj) {
    if (!cloudEstConfigure() || !destEmail || !messageObj) return;
    const cle = "boite_" + destEmail.trim().toLowerCase();
    try {
        const resGet = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
            headers: getCloudHeaders(false)
        });
        let liste = new Array();
        if (resGet.ok) {
            const rows = await resGet.json();
            const firstRow = rows.at(0);
            if (firstRow && Array.isArray(firstRow.valeur)) liste = firstRow.valeur;
        }
        liste.unshift(messageObj);
        if (liste.length > 60) liste = liste.slice(0, 60);

        await fetch(SUPABASE_URL + "/rest/v1/survie_kv?on_conflict=cle", {
            method: "POST",
            headers: getCloudHeaders(true),
            body: JSON.stringify({ cle: cle, valeur: liste, updated_at: new Date().toISOString() })
        });
    } catch (e) {}
}

function notifierAttaqueEntranteCloud(cibleEmail, attaqueData) {
    if (!cloudEstConfigure() || !cibleEmail) return;
    const cle = "attaques_vers_" + cibleEmail.trim().toLowerCase();
    fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
        headers: getCloudHeaders(false)
    }).then(function(r) { return r.ok ? r.json() : new Array(); }).then(function(rows) {
        const firstRow = rows.at(0);
        let liste = (firstRow && Array.isArray(firstRow.valeur)) ? firstRow.valeur : new Array();
        const now = Date.now();
        liste = liste.filter(function(a) { return a && a.impactTimestamp > now; });
        liste.push(attaqueData);
        cloudPushRow(cle, liste);
    }).catch(function() {});
}

function renderIncomingAttacksBanner() {
    let banner = document.getElementById("incoming-attack-banner");
    const now = Date.now();
    const actives = (cloudAttaquesEntrantes || new Array()).filter(function(a) { return a && a.impactTimestamp > now; });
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
const uObj = (zone.unitesSol || new Array()).find(function(x) { return x.id === uId; }) || (zone.vehicules || new Array()).find(function(x) { return x.id === uId; });
if (uObj && perte > 0) uObj.quantite = Math.max(0, uObj.quantite - perte);
});
}
if (imp.pertesDefenses) {
Object.keys(imp.pertesDefenses).forEach(function(dId) {
const perte = imp.pertesDefenses[dId] || 0;
const dObj = (zone.defenses || new Array()).find(function(x) { return x.id === dId; });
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
const monEmail = getActiveEmailCloud();
const urlFiltre = SUPABASE_URL + "/rest/v1/survie_kv?or=(cle.like.profil_*,cle.eq.survie2100_bandes,cle.eq.survie2100_alliance_chats" +
(monEmail ? (",cle.eq.joueur_" + encodeURIComponent(monEmail) + ",cle.eq.boite_" + encodeURIComponent(monEmail) + ",cle.eq.attaques_vers_" + encodeURIComponent(monEmail)) : "") +
")&select=cle,valeur";
const res = await fetch(urlFiltre, {
headers: getCloudHeaders(false)
});
if (!res.ok) return;
majHorlogeServeurDepuisHeader(res);
const rows = await res.json();
const localAccountsStr = localStorage.getItem("survie2100_accounts");
const accountsObj = localAccountsStr ? JSON.parse(localAccountsStr) : new Object();
let aChange = false;
        Object.keys(accountsObj).forEach(function(k) {
            if (k.indexOf("@") !== -1 && k.trim().toLowerCase() !== monEmail) {
                delete accountsObj[k];
                aChange = true;
            }
        });
rows.forEach(function(row) {
    if (monEmail && row.cle === "joueur_" + monEmail && row.valeur && row.valeur.gameState) {
    const distAcc = row.valeur;
    const locAcc = accountsObj[monEmail];
    const distTick = (distAcc.gameState && distAcc.gameState.lastTickTimestamp) || 0;
    const locTick = (locAcc && locAcc.gameState && locAcc.gameState.lastTickTimestamp) || 0;

    if (distTick > locTick + 4000) {
        // Le joueur a avancé sur un autre PC : on adopte la sauvegarde cloud plus récente !
        if (locAcc && locAcc.passwordHash && !distAcc.passwordHash) {
            distAcc.passwordHash = locAcc.passwordHash;
        }
        accountsObj[monEmail] = distAcc;
        if (typeof gameState !== "undefined" && gameState) {
            gameState = distAcc.gameState;
            if (typeof rattraperTempsHorsLigne === "function") rattraperTempsHorsLigne();
        }
        aChange = true;
    }
    return;
}
if (row.cle.indexOf("profil_") === 0) {
    const pubId = row.cle.substring(7);
    const prof = row.valeur;
    if (!prof || !prof.pseudo) return;
    const monPubId = monEmail ? getPublicIdPourEmail(monEmail) : "";
    const pseudoNorm = prof.pseudo.trim().toLowerCase();
    const existeDejaEnReel = Object.keys(accountsObj).some(function(k) {
        if (k.indexOf("public_") === 0) return false;
        const p = accountsObj[k] && accountsObj[k].gameState && accountsObj[k].gameState.joueur && accountsObj[k].gameState.joueur.pseudo;
        return p && p.trim().toLowerCase() === pseudoNorm;
    });
    if (pubId === monPubId || existeDejaEnReel || (gameState && gameState.joueur && gameState.joueur.pseudo.trim().toLowerCase() === pseudoNorm)) {
        if (accountsObj["public_" + pubId]) {
            delete accountsObj["public_" + pubId];
            aChange = true;
        }
        return;
    }
    const fakeKey = "public_" + pubId;
    const fakeAcc = {
        personnageCree: true,
        gameState: {
            joueur: { pseudo: prof.pseudo, pays: "Europe", ville: "Masquée", quartier: 0 },
            bande: prof.bande || null,
            statsCombat: prof.statsCombat || { attaque: 0, defence: 0 },
            pointsOgamePrecalc: prof.pointsOgame || null
        }
    };
        if (JSON.stringify(accountsObj[fakeKey] || null) !== JSON.stringify(fakeAcc)) {
        accountsObj[fakeKey] = fakeAcc;
        aChange = true;
    }
}
else if (monEmail && row.cle === "boite_" + monEmail) {
const boiteDist = Array.isArray(row.valeur) ? row.valeur : new Array();
if (typeof gameState !== "undefined" && gameState) {
if (!Array.isArray(gameState.courrier)) gameState.courrier = new Array();
if (!Array.isArray(gameState.courrierSupprimesIds)) gameState.courrierSupprimesIds = new Array();
const idsLocaux = gameState.courrier.map(function(m) { return String(m.id); });
const supprimesIds = gameState.courrierSupprimesIds.map(String);
boiteDist.forEach(function(item) {
const mDist = Array.isArray(item) ? item.at(0) : item;
if (!mDist || !mDist.id) return;
const mid = String(mDist.id);
if (idsLocaux.indexOf(mid) === -1 && supprimesIds.indexOf(mid) === -1 && !cloudMessagesTraites[mid]) {
cloudMessagesTraites[mid] = true;
if (mDist.sousType === "bande_sync" && mDist.bandeObj) {
    if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
    const bAll = (typeof getAllBandes === "function") ? getAllBandes() : new Object();
    bAll[mDist.bandeObj.id] = mDist.bandeObj;
    origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
    if (gameState.bande && gameState.bande.id === mDist.bandeObj.id && mDist.nouveauRole) {
        gameState.bande.role = mDist.nouveauRole;
    }
    if (typeof renderBandeSection === "function") renderBandeSection(true);
    aChange = true;
    return;
}
if (mDist.sousType === "bande_chat" && mDist.chatMsg) {
if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
if (mDist.mode === "alliance" && mDist.allianceKey) {
const aLogs = (typeof getAllAlliancesLogs === "function") ? getAllAlliancesLogs() : new Object();
if (!Array.isArray(aLogs[mDist.allianceKey])) aLogs[mDist.allianceKey] = new Array();
if (!aLogs[mDist.allianceKey].some(function(x) { return x.id === mDist.chatMsg.id; })) {
aLogs[mDist.allianceKey].push(mDist.chatMsg);
origLocalSetItem("survie2100_alliance_chats", JSON.stringify(aLogs));
}
} else if (mDist.bandeId) {
const bAll = (typeof getAllBandes === "function") ? getAllBandes() : new Object();
if (bAll[mDist.bandeId]) {
if (!Array.isArray(bAll[mDist.bandeId].tchat)) bAll[mDist.bandeId].tchat = new Array();
if (!bAll[mDist.bandeId].tchat.some(function(x) { return x.id === mDist.chatMsg.id; })) {
bAll[mDist.bandeId].tchat.push(mDist.chatMsg);
origLocalSetItem("survie2100_bandes", JSON.stringify(bAll));
}
}
}
aChange = true;
return;
}
if (!mDist.sujet && !mDist.contenu) {
if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
return;
}
                            if (mDist.sousType === "thread_reply" && mDist.threadId && mDist.replyEntry) {
                                if (gameState.courrierSupprimesIds.indexOf(mid) === -1) gameState.courrierSupprimesIds.push(mid);
                                const filExistant = gameState.courrier.find(function(x) {
                                    return String(x.threadId || x.id) === String(mDist.threadId);
                                });
                                if (filExistant) {
                                    if (!Array.isArray(filExistant.messagesFil)) {
                                        filExistant.messagesFil = [{
                                            auteur: filExistant.expediteur || "Survivant",
                                            auteurEmail: filExistant.expediteurEmail || "",
                                            texte: filExistant.contenu || "",
                                            date: filExistant.date || ""
                                        }];
                                    }
                                    filExistant.messagesFil.push(mDist.replyEntry);
                                    filExistant.date = mDist.date || filExistant.date;
                                    filExistant.lu = false;
                                    gameState.courrier = [filExistant].concat(gameState.courrier.filter(function(x) { return x !== filExistant; }));
                                    aChange = true;
                                    return;
                                }
                            }
                                                        if (mDist.sousType === "ami_accepte" && mDist.amiEmail) {
                                if (!Array.isArray(gameState.amis)) gameState.amis = new Array();
                                const aNorm = mDist.amiEmail.trim().toLowerCase();
                                if (gameState.amis.indexOf(aNorm) === -1) gameState.amis.push(aNorm);
                                gameState.demandesAmisEnvoyees = (gameState.demandesAmisEnvoyees || new Array()).filter(function(e) { return e !== aNorm; });
                            }
                            if (mDist.sousType === "renfort_arrivee" && mDist.renfortData) {
    const rd = mDist.renfortData;
    let zoneCible = gameState;
    if (Number(rd.quartier) !== Number(gameState.joueur.quartier) && Array.isArray(gameState.colonies)) {
        const colC = gameState.colonies.find(function(c) { return c.pays === rd.pays && c.ville === rd.ville && Number(c.quartier) === Number(rd.quartier); });
        if (colC) zoneCible = colC;
    }
    if (rd.modeRenfort === "bande") {
        if (!Array.isArray(zoneCible.garnisonAlliee)) zoneCible.garnisonAlliee = new Array();
        zoneCible.garnisonAlliee.push(rd);
    } else if (rd.modeRenfort === "ami") {
        if (!zoneCible.accueilAmi || zoneCible.accueilAmi.amiEmail === rd.expediteurEmail) {
            if (!zoneCible.accueilAmi) {
                zoneCible.accueilAmi = { amiEmail: rd.expediteurEmail, amiPseudo: rd.pseudo, origineZoneId: rd.origineZoneId, unites: rd.unites };
            } else {
                zoneCible.accueilAmi.unites = zoneCible.accueilAmi.unites.concat(rd.unites || new Array());
            }
        }
    }
}
if (mDist.sousType === "renfort_retour" && Array.isArray(mDist.unitesRetour)) {
    const zRet = (mDist.origineZoneId && mDist.origineZoneId !== "main" && Array.isArray(gameState.colonies))
        ? (gameState.colonies.find(function(c) { return c.id === mDist.origineZoneId; }) || gameState)
        : gameState;
    mDist.unitesRetour.forEach(function(u) {
        const orig = (zRet.unitesSol || new Array()).find(function(x) { return x.id === u.id; }) || (zRet.vehicules || new Array()).find(function(x) { return x.id === u.id; });
        if (orig) orig.quantite += (u.qty || 0);
    });
}
if (mDist.sousType === "impact_combat") appliquerImpactCombatSubi(mDist);
if (mDist.sousType === "admin_gift" && mDist.giftData && gameState && gameState.ressources) {
const rk = mDist.giftData.resKey;
const q = Number(mDist.giftData.qty) || 0;
if (rk && q > 0) gameState.ressources[rk] = (gameState.ressources[rk] || 0) + q;
}
gameState.courrier.unshift(mDist);
aChange = true;
}
});
}
} else if (monEmail && row.cle === "attaques_vers_" + monEmail) {
const now = Date.now();
cloudAttaquesEntrantes = (Array.isArray(row.valeur) ? row.valeur : new Array()).filter(function(a) { return a && a.impactTimestamp > now; });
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
                            const tchatMix = (distB.tchat || new Array()).concat(locB.tchat || new Array());
                            const seenMsg = new Object();
                            fusion[bId].tchat = tchatMix.filter(function(msg) {
                                const k = msg.id || ((msg.heure || "") + "|" + (msg.auteur || "") + "|" + (msg.texte || ""));
                                if (seenMsg[k]) return false;
                                seenMsg[k] = true;
                                return true;
                            }).slice(-50);
                        }
                                    if (Array.isArray(fusion[bId].membres)) {
                const chefMail = (fusion[bId].chefEmail || "").trim().toLowerCase();
                const tries = fusion[bId].membres.slice().sort(function(a, b) {
                    const aChef = (a.email || "").trim().toLowerCase() === chefMail || a.role === "Chef";
                    const bChef = (b.email || "").trim().toLowerCase() === chefMail || b.role === "Chef";
                    return aChef === bChef ? 0 : (aChef ? -1 : 1);
                });
                const seenMem = new Object();
                const seenPseudo = new Object();
                fusion[bId].membres = tries.filter(function(m) {
                    const em = (m.email || "").trim().toLowerCase();
                    const ps = (m.pseudo || "").trim().toLowerCase();
                    if (!em || seenMem[em] || (ps && seenPseudo[ps])) return false;
                    seenMem[em] = true;
                    if (ps) seenPseudo[ps] = true;
                    return true;
                });
                if (monEmail && typeof gameState !== "undefined" && gameState && gameState.bande && gameState.bande.id === bId) {
                    const moiDansBande = fusion[bId].membres.find(function(m) { return (m.email || "").trim().toLowerCase() === monEmail; });
                    if (moiDansBande && moiDansBande.role && gameState.bande.role !== moiDansBande.role) {
                        gameState.bande.role = moiDansBande.role;
                        aChange = true;
                    }
                }
            }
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
if (monEmail && accountsObj[monEmail] && estCompteValidePourCloud(accountsObj[monEmail])) {
const monAcc = accountsObj[monEmail];
await cloudPushRow("joueur_" + monEmail, purgerDonneesPriveesPourCloud(monAcc));
const profPub = construireProfilPublicClassement(monAcc, monEmail);
if (profPub) await cloudPushRow("profil_" + profPub.publicId, profPub);
await publierPositionsJoueurSurCarte(monAcc, monEmail);
if (typeof gameState !== "undefined" && gameState && Array.isArray(gameState.courrier)) {
await cloudPushRow("boite_" + monEmail, gameState.courrier);
}
}
if (aChange && monEmail) {
if (typeof updateUI === "function") updateUI();
if (typeof renderCourrier === "function") renderCourrier();
if (typeof remplirDestinatairesCourrier === "function") remplirDestinatairesCourrier();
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
headers: getCloudHeaders(true),
body: JSON.stringify({ cle: cle, valeur: valeurObj, updated_at: new Date().toISOString() })
});
if (res.ok) cloudDernierPush[cle] = str;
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
payload: { config: { postgres_changes: [{ event: "*", schema: "public", table: "survie_kv" }] } },
ref: String(refCounter++)
}));
if (realtimeHeartbeat) clearInterval(realtimeHeartbeat);
realtimeHeartbeat = setInterval(function() {
if (realtimeSocket && realtimeSocket.readyState === WebSocket.OPEN) {
realtimeSocket.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(refCounter++) }));
}
}, 25000);
};
realtimeSocket.onmessage = function(evt) {
try {
const msg = JSON.parse(evt.data);
if (msg.event === "postgres_changes") cloudPullAll();
} catch (e) {}
};
realtimeSocket.onclose = function() { setTimeout(initSupabaseRealtime, 3000); };
} catch (e) {}
}
const origLocalSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(k, v) {
origLocalSetItem(k, v);
if (k === "survie2100_accounts") {
try {
const obj = JSON.parse(v);
const monEmail = getActiveEmailCloud();
if (monEmail && obj[monEmail] && estCompteValidePourCloud(obj[monEmail])) {
const monAcc = obj[monEmail];
cloudPushRow("joueur_" + monEmail, purgerDonneesPriveesPourCloud(monAcc));
const profPub = construireProfilPublicClassement(monAcc, monEmail);
if (profPub) cloudPushRow("profil_" + profPub.publicId, profPub);
publierPositionsJoueurSurCarte(monAcc, monEmail);
if (monAcc.gameState && Array.isArray(monAcc.gameState.courrier)) {
cloudPushRow("boite_" + monEmail, monAcc.gameState.courrier);
}
}
} catch (e) {}
        } else if (k === "survie2100_bandes" || k === "survie2100_alliance_chats") {
        try {
            delete cloudDernierPush[k];
            cloudPushRow(k, JSON.parse(v)).then(function() { setTimeout(cloudPullAll, 300); });
        } catch (e) {}
    }
};
cloudPullAll();
initSupabaseRealtime();
setInterval(cloudPullAll, 5000);
setInterval(renderIncomingAttacksBanner, 1000);