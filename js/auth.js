let gameState = createDefaultGameState();
let currentAccountEmail = null;
let autoSaveCounter = 0;

function estAdminAutorise(email) {
    const m = (email || "").trim().toLowerCase();
    return m === "test_dev@survie2100.local" || m === "casualgamerbelge@gmail.com";
}

function switchAuthTab(tab) {
    document.getElementById("tab-login").classList.toggle("active", tab === "login");
    document.getElementById("tab-register").classList.toggle("active", tab === "register");
    document.getElementById("form-login").classList.toggle("hidden", tab !== "login");
    document.getElementById("form-register").classList.toggle("hidden", tab !== "register");
}

function getAllAccounts() {
    try { return JSON.parse(localStorage.getItem("survie2100_accounts") || "{}"); }
    catch (e) { return {}; }
}

function saveAllAccounts(accounts) {
    localStorage.setItem("survie2100_accounts", JSON.stringify(accounts));
}

function saveCurrentPlayerState() {
    if (!currentAccountEmail) return;
    const mailNorm = currentAccountEmail.trim().toLowerCase();
    const accounts = getAllAccounts();
    if (!accounts[mailNorm]) {
        accounts[mailNorm] = { password: null, provider: "cloud", personnageCree: true, gameState: gameState };
    } else {
        accounts[mailNorm].gameState = gameState;
        if (gameState && gameState.joueur && gameState.joueur.pseudo) {
            accounts[mailNorm].personnageCree = true;
        }
    }
    saveAllAccounts(accounts);
}

function handleRegister() {
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const pass = document.getElementById("reg-pass").value;
    const confirmPass = document.getElementById("reg-pass-confirm").value;
    if (!email || email.indexOf("@") === -1) { alert("Veuillez entrer une adresse e-mail valide !"); return; }
    if (pass.length < 6) { alert("Le mot de passe doit contenir au moins 6 caractères !"); return; }
    if (pass !== confirmPass) { alert("Les deux mots de passe ne correspondent pas !"); return; }
    const accounts = getAllAccounts();
    if (accounts[email]) { alert("Un compte existe déjà avec cette adresse. Connectez-vous !"); switchAuthTab("login"); return; }
    const nouvelEtat = createDefaultGameState();
    nouvelEtat.protectionFinTimestamp = Date.now() + (3 * 24 * 3600 * 1000);
    accounts[email] = { password: pass, provider: "email", personnageCree: false, gameState: nouvelEtat };
    saveAllAccounts(accounts);
    ouvrirSessionJoueur(email);
}

function handleLogin() {
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pass = document.getElementById("login-pass").value;
    const chkRem = document.getElementById("login-remember");
    const accounts = getAllAccounts();
    const compte = accounts[email];
    if (!compte || compte.provider !== "email" || compte.password !== pass) { alert("Adresse e-mail ou mot de passe incorrect !"); return; }
    if (chkRem && chkRem.checked) {
        localStorage.setItem("survie2100_remember_creds", JSON.stringify({ email: email, pass: pass }));
    } else {
        localStorage.removeItem("survie2100_remember_creds");
    }
    ouvrirSessionJoueur(email);
}

function handleGoogleAuth() {
    const emailGoogle = prompt("Connexion avec un compte Google :\nEntrez votre adresse Gmail :", "survivant@gmail.com");
    if (!emailGoogle) return;
    const emailClean = emailGoogle.trim().toLowerCase();
    if (emailClean.indexOf("@") === -1) { alert("Adresse Gmail invalide !"); return; }
    const accounts = getAllAccounts();
    if (!accounts[emailClean]) {
        const nouvelEtat = createDefaultGameState();
        nouvelEtat.protectionFinTimestamp = Date.now() + (3 * 24 * 3600 * 1000);
        accounts[emailClean] = { password: null, provider: "google", personnageCree: false, gameState: nouvelEtat };
        saveAllAccounts(accounts);
    }
    ouvrirSessionJoueur(emailClean);
}

function handleDevQuickLogin() {
    const devEmail = "test_dev@survie2100.local";
    const accounts = getAllAccounts();
    if (!accounts[devEmail]) {
        const etatTest = createDefaultGameState();
        etatTest.joueur.pseudo = "Testeur_Dev";
        accounts[devEmail] = {
            password: null,
            provider: "dev",
            personnageCree: true,
            gameState: etatTest
        };
        saveAllAccounts(accounts);
    }
    ouvrirSessionJoueur(devEmail);
}

function ouvrirSessionJoueur(email) {
    const emailNorm = (email || "").trim().toLowerCase();
    currentAccountEmail = emailNorm;
    localStorage.setItem("survie2100_active_user", emailNorm);
    const accounts = getAllAccounts();
    const compte = accounts[emailNorm] || accounts[email];
    if (!compte) return;

    document.getElementById("auth-modal").classList.add("hidden");

    const estAdmin = estAdminAutorise(emailNorm);
    const btnTestRes = document.getElementById("btn-test-res");
    const btnFinishTimers = document.getElementById("btn-finish-timers");
    const btnResetAdmin = document.getElementById("btn-reset-admin");
    const btnAdminPanel = document.getElementById("btn-admin-panel");
    if (btnTestRes) btnTestRes.style.display = estAdmin ? "" : "none";
    if (btnFinishTimers) btnFinishTimers.style.display = estAdmin ? "" : "none";
    if (btnResetAdmin) btnResetAdmin.style.display = estAdmin ? "" : "none";
    if (btnAdminPanel) btnAdminPanel.style.display = estAdmin ? "inline-block" : "none";

    const aUnPerso = (compte.personnageCree || (compte.gameState && compte.gameState.joueur && compte.gameState.joueur.pseudo && compte.gameState.joueur.pseudo !== "Survivant_01"));

    if (aUnPerso && compte.gameState) {
        const def = createDefaultGameState();
        const ancienTick = compte.gameState.lastTickTimestamp || 0;
        gameState = Object.assign(def, compte.gameState);
        gameState.joueur = Object.assign({}, def.joueur, compte.gameState.joueur || {});
        gameState.lastTickTimestamp = ancienTick;

        if (!Array.isArray(gameState.colonies)) gameState.colonies = [];
        if (!Array.isArray(gameState.deplacementsEnCours)) gameState.deplacementsEnCours = [];
        if (!Array.isArray(gameState.courrier)) gameState.courrier = def.courrier;
        if (!Array.isArray(gameState.courrierSupprimesIds)) gameState.courrierSupprimesIds = [];
        gameState.courrier = gameState.courrier.filter(function(m) {
            return m && gameState.courrierSupprimesIds.indexOf(String(m.id)) === -1;
        });
        if (!Array.isArray(gameState.amis)) gameState.amis = [];
        if (!Array.isArray(gameState.demandesAmisEnvoyees)) gameState.demandesAmisEnvoyees = [];
        if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
        if (!gameState.filesProduction) gameState.filesProduction = { batiments: [], recherche: null, armee: null, defense: null };
        if (!Array.isArray(gameState.filesProduction.batiments)) gameState.filesProduction.batiments = [];

        const bQg = (gameState.batimentsCivils || []).find(function(b) { return b.id === "qg"; });
        if (bQg) bQg.coutEnergie = 0;

        def.recherches.forEach(function(rDef) {
            const existante = gameState.recherches.find(function(r) { return r.id === rDef.id; });
            if (!existante) {
                gameState.recherches.unshift(rDef);
            } else {
                existante.image = rDef.image;
                existante.effetTexte = rDef.effetTexte;
            }
        });

        if (typeof rattraperTempsHorsLigne === "function") {
            rattraperTempsHorsLigne();
        }
        saveCurrentPlayerState();

        document.getElementById("creation-modal").classList.add("hidden");
        appliquerProfilJoueurUI();
        renderTout();
        if (typeof cloudPullAll === "function") cloudPullAll();
    } else {
        gameState = compte.gameState || createDefaultGameState();
        initCreationModal();
        document.getElementById("creation-modal").classList.remove("hidden");
    }
}

function handleLogout() {
    if (gameState) gameState.lastTickTimestamp = Date.now();
    saveCurrentPlayerState();
    currentAccountEmail = null;
    localStorage.removeItem("survie2100_active_user");
    document.getElementById("creation-modal").classList.add("hidden");
    document.getElementById("auth-modal").classList.remove("hidden");
}

function handleAdminAddTestResources() {
    if (!estAdminAutorise(currentAccountEmail)) return;
    const ctx = (typeof getActiveQuartierContext === "function") ? getActiveQuartierContext() : gameState;
    ctx.ressources.nourriture += 50000;
    ctx.ressources.eau += 50000;
    ctx.ressources.metaux += 99999;
    ctx.ressources.metauxRares += 9999;
    ctx.ressources.carburant += 10000;
    saveCurrentPlayerState();
    updateUI();
}

function handleAdminFinishTimers() {
    if (!estAdminAutorise(currentAccountEmail)) return;
    if (typeof adminTerminerFilesInstantanement === "function") {
        adminTerminerFilesInstantanement();
        return;
    }
    saveCurrentPlayerState();
    renderTout();
}

function handleAdminResetWorld() {
    if (!estAdminAutorise(currentAccountEmail)) return;
    if (!confirm("⚠️ ADMIN : Réinitialiser complètement le monde et votre compte actuel (bâtiments, recherches, armée, ressources, trajets, chantiers, courrier, bandes) ?")) return;

    Object.keys(pillardsParVille).forEach(function(cle) {
        delete pillardsParVille[cle];
    });
    localStorage.removeItem("survie2100_bandes");
    localStorage.removeItem("survie2100_alliance_chats");

    const pseudoActuel = (gameState && gameState.joueur) ? gameState.joueur.pseudo : "Testeur_Dev";
    const sexeActuel = (gameState && gameState.joueur) ? gameState.joueur.sexe : "H";
const avatarActuel = (gameState && gameState.joueur) ? gameState.joueur.avatarVariant : 1;
gameState = createDefaultGameState();
gameState.joueur.pseudo = pseudoActuel;
gameState.joueur.sexe = sexeActuel;
gameState.joueur.avatarVariant = avatarActuel;
saveCurrentPlayerState();
appliquerProfilJoueurUI();
renderTout();
alert("✅ Monde, quartier et bandes réinitialisés à zéro !");
}
function getTempsRestantProtection() {
const fin = gameState.protectionFinTimestamp || 0;
const resteMs = fin - Date.now();
if (resteMs <= 0) return null;
const totalSec = Math.floor(resteMs / 1000);
const h = Math.floor(totalSec / 3600);
const m = Math.floor((totalSec % 3600) / 60);
const s = totalSec % 60;
return (h < 10 ? "0" + h : h) + "h " + (m < 10 ? "0" + m : m) + "m " + (s < 10 ? "0" + s : s) + "s";
}
function verifierEtRompreProtection(cibleNom, estBot) {
if (!estBot && getTempsRestantProtection()) {
const ok = confirm(
"ATTENTION : Vous êtes sous protection anti-agression débutant (" + getTempsRestantProtection() + " restantes).\n\n" +
"Agir contre un autre joueur (" + cibleNom + ") ANNULERA DÉFINITIVEMENT votre bouclier de protection !\n\nContinuer ?"
);
if (!ok) return false;
gameState.protectionFinTimestamp = 0;
saveCurrentPlayerState();
updateUI();
updateMap();
}
return true;
}
window.addEventListener("DOMContentLoaded", function() {
const activeUser = localStorage.getItem("survie2100_active_user");
if (activeUser) {
const accounts = getAllAccounts();
if (accounts[activeUser] || accounts[activeUser.toLowerCase()]) {
ouvrirSessionJoueur(activeUser);
}
}
});

---

### 2. `cloud.js` (Complet — synchro multijoueur temps réel sans écrasement, courrier, bandes, tchat et alertes)

```javascript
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

                const localAcc = accountsObj[emailJoueur];
                const distTick = (distAcc.gameState && distAcc.gameState.lastTickTimestamp) || 0;
                const localTick = (localAcc && localAcc.gameState && localAcc.gameState.lastTickTimestamp) || 0;

                if (emailJoueur !== monEmail || !localAcc || distTick > localTick) {
                    const avant = JSON.stringify(localAcc || null);
                    const apres = JSON.stringify(distAcc);
                    if (avant !== apres) {
                        accountsObj[emailJoueur] = distAcc;
                        aChange = true;
                        if (emailJoueur === monEmail && typeof gameState !== "undefined") {
                            gameState = Object.assign(createDefaultGameState(), distAcc.gameState);
                        }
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