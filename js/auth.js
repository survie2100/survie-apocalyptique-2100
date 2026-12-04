let gameState = createDefaultGameState();
let currentAccountEmail = null;
let autoSaveCounter = 0;

function estAdminAutorise(email) {
    const m = (email || "").trim().toLowerCase();
    return m === "test_dev@survie2100.local" || m === "casualgamerbelge@gmail.com" || m === "joakim.bosmans@gmail.com";
}

async function hasherMotDePasseSHA256(texte) {
    if (!texte) return "";
    try {
        const enc = new TextEncoder().encode("survie2100_salt_" + texte);
        const buf = await crypto.subtle.digest("SHA-256", enc);
        return Array.from(new Uint8Array(buf)).map(function(b) {
            return b.toString(16).padStart(2, "0");
        }).join("");
    } catch (e) {
        return "h_" + btoa(unescape(encodeURIComponent(texte)));
    }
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
        accounts[mailNorm] = { passwordHash: null, provider: "cloud", personnageCree: false, gameState: gameState };
    } else {
        delete accounts[mailNorm].password;
        accounts[mailNorm].gameState = gameState;
    }
    if (gameState && gameState.joueur && gameState.joueur.pseudo && gameState.joueur.pseudo !== "Survivant_01") {
        accounts[mailNorm].personnageCree = true;
    }
    saveAllAccounts(accounts);
}

async function recupererCompteDepuisCloud(email) {
    if (typeof cloudEstConfigure !== "function" || !cloudEstConfigure()) return null;
    const cle = "joueur_" + email.trim().toLowerCase();
    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": "Bearer " + SUPABASE_ANON_KEY
            }
        });
        if (!res.ok) return null;
        const rows = await res.json();
        const firstRow = rows.at(0);
        if (firstRow && firstRow.valeur && firstRow.valeur.gameState) {
            delete firstRow.valeur.password;
            return firstRow.valeur;
        }
    } catch (e) {}
    return null;
}

async function handleRegister() {
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const pass = document.getElementById("reg-pass").value;
    const confirmPass = document.getElementById("reg-pass-confirm").value;
    if (!email || email.indexOf("@") === -1) { alert("Veuillez entrer une adresse e-mail valide !"); return; }
    if (pass.length < 6) { alert("Le mot de passe doit contenir au moins 6 caractères !"); return; }
    if (pass !== confirmPass) { alert("Les deux mots de passe ne correspondent pas !"); return; }
    const accounts = getAllAccounts();
    const compteCloud = await recupererCompteDepuisCloud(email);
    if (accounts[email] || compteCloud) {
        if (compteCloud) {
            accounts[email] = compteCloud;
            saveAllAccounts(accounts);
        }
        alert("Un compte existe déjà avec cette adresse. Connectez-vous !");
        switchAuthTab("login");
        return;
    }
    const passHash = await hasherMotDePasseSHA256(pass);
    const nouvelEtat = createDefaultGameState();
    nouvelEtat.protectionFinTimestamp = Date.now() + (3 * 24 * 3600 * 1000);
    accounts[email] = { passwordHash: passHash, provider: "email", personnageCree: false, gameState: nouvelEtat };
    saveAllAccounts(accounts);
    ouvrirSessionJoueur(email);
}

async function handleLogin() {
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pass = document.getElementById("login-pass").value;
    const chkRem = document.getElementById("login-remember");
    const accounts = getAllAccounts();
    let compte = accounts[email];

    if (!compte) {
        const compteCloud = await recupererCompteDepuisCloud(email);
        if (compteCloud) {
            compte = compteCloud;
            accounts[email] = compte;
            saveAllAccounts(accounts);
        }
    }

    if (!compte) {
        alert("Adresse e-mail ou mot de passe incorrect !");
        return;
    }

    const passHash = await hasherMotDePasseSHA256(pass);

    if (compte.provider === "email") {
        if (compte.passwordHash) {
            if (compte.passwordHash !== passHash) {
                alert("Adresse e-mail ou mot de passe incorrect !");
                return;
            }
        } else if (compte.password) {
            if (compte.password !== pass) {
                alert("Adresse e-mail ou mot de passe incorrect !");
                return;
            }
            compte.passwordHash = passHash;
            delete compte.password;
            accounts[email] = compte;
            saveAllAccounts(accounts);
        } else {
            if (pass.length < 6) {
                alert("Veuillez entrer un nouveau mot de passe (6 caractères minimum) pour sécuriser votre compte.");
                return;
            }
            compte.passwordHash = passHash;
            accounts[email] = compte;
            saveAllAccounts(accounts);
        }
    }

    if (chkRem && chkRem.checked) {
        localStorage.setItem("survie2100_remember_creds", JSON.stringify({ email: email }));
    } else {
        localStorage.removeItem("survie2100_remember_creds");
    }
    ouvrirSessionJoueur(email);
}

async function handleGoogleAuth() {
    const emailGoogle = prompt("Connexion avec un compte Google :\nEntrez votre adresse Gmail :", "survivant@gmail.com");
    if (!emailGoogle) return;
    const emailClean = emailGoogle.trim().toLowerCase();
    if (emailClean.indexOf("@") === -1) { alert("Adresse Gmail invalide !"); return; }
    const accounts = getAllAccounts();
    if (!accounts[emailClean] || !accounts[emailClean].personnageCree) {
        const compteCloud = await recupererCompteDepuisCloud(emailClean);
        if (compteCloud) {
            compteCloud.personnageCree = true;
            accounts[emailClean] = compteCloud;
            saveAllAccounts(accounts);
        } else if (!accounts[emailClean]) {
            const nouvelEtat = createDefaultGameState();
            nouvelEtat.protectionFinTimestamp = Date.now() + (3 * 24 * 3600 * 1000);
            accounts[emailClean] = { passwordHash: null, provider: "google", personnageCree: false, gameState: nouvelEtat };
            saveAllAccounts(accounts);
        }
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
            passwordHash: null,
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

    const aUnPerso = Boolean(
        compte.personnageCree ||
        (compte.gameState && compte.gameState.joueur && compte.gameState.joueur.pseudo && compte.gameState.joueur.pseudo !== "Survivant_01")
    );

    if (aUnPerso && compte.gameState) {
        const def = createDefaultGameState();
        const ancienTick = compte.gameState.lastTickTimestamp || 0;
        gameState = Object.assign(def, compte.gameState);
        gameState.joueur = Object.assign({}, def.joueur, compte.gameState.joueur || {});
        gameState.lastTickTimestamp = ancienTick;

        if (!Array.isArray(gameState.colonies)) gameState.colonies = new Array();
        if (!Array.isArray(gameState.deplacementsEnCours)) gameState.deplacementsEnCours = new Array();
        if (!Array.isArray(gameState.courrier)) gameState.courrier = def.courrier;
        if (!Array.isArray(gameState.courrierSupprimesIds)) gameState.courrierSupprimesIds = new Array();
        gameState.courrier = gameState.courrier.filter(function(m) {
            return m && gameState.courrierSupprimesIds.indexOf(String(m.id)) === -1;
        });
        if (!Array.isArray(gameState.amis)) gameState.amis = new Array();
if (!Array.isArray(gameState.demandesAmisEnvoyees)) gameState.demandesAmisEnvoyees = new Array();
if (!gameState.statsCombat) gameState.statsCombat = { attaque: 0, defence: 0 };
if (!gameState.filesProduction) gameState.filesProduction = { batiments: new Array(), recherche: null, armee: null, defense: null };
if (!Array.isArray(gameState.filesProduction.batiments)) gameState.filesProduction.batiments = new Array();
const bQg = (gameState.batimentsCivils || new Array()).find(function(b) { return b.id === "qg"; });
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
} else {
recupererCompteDepuisCloud(emailNorm).then(function(compteCloud) {
if (compteCloud && compteCloud.gameState && compteCloud.gameState.joueur && compteCloud.gameState.joueur.pseudo && compteCloud.gameState.joueur.pseudo !== "Survivant_01") {
compteCloud.personnageCree = true;
const allAcc = getAllAccounts();
allAcc[emailNorm] = compteCloud;
saveAllAccounts(allAcc);
ouvrirSessionJoueur(emailNorm);
return;
}
gameState = compte.gameState || createDefaultGameState();
initCreationModal();
document.getElementById("creation-modal").classList.remove("hidden");
});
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
gameState.ressources.nourriture += 50000;
gameState.ressources.eau += 50000;
gameState.ressources.metaux += 99999;
gameState.ressources.metauxRares += 9999;
gameState.ressources.carburant += 10000;
saveCurrentPlayerState();
updateUI();
}
function handleAdminFinishTimers() {
if (!estAdminAutorise(currentAccountEmail)) return;
const fp = gameState.filesProduction || { batiments: new Array(), recherche: null, armee: null, defense: null };
while (fp.batiments && fp.batiments.length > 0) {
const actif = fp.batiments.shift();
const liste = (actif.categorie === "civil") ? gameState.batimentsCivils : gameState.batimentsMilitaires;
const bat = liste.find(function(b) { return b.id === actif.id; });
if (bat) {
bat.niveau++;
const mult = bat.multCout || 1.6;
bat.coutMetaux = Math.floor(bat.coutMetaux * mult);
if (bat.coutMetauxRares > 0) bat.coutMetauxRares = Math.ceil(bat.coutMetauxRares * (mult - 0.1));
}
}
if (fp.recherche) {
const rech = gameState.recherches.find(function(r) { return r.id === fp.recherche.id; });
if (rech) {
rech.niveau++;
rech.coutMetaux = Math.floor(rech.coutMetaux * 1.65);
rech.coutMetauxRares = Math.ceil(rech.coutMetauxRares * 1.55);
}
fp.recherche = null;
}
if (fp.armee) {
const listeA = (fp.armee.type === "sol") ? gameState.unitesSol : gameState.vehicules;
const objA = listeA.find(function(x) { return x.id === fp.armee.id; });
if (objA) objA.quantite += fp.armee.restants;
fp.armee = null;
}
if (fp.defense) {
const defObj = gameState.defenses.find(function(x) { return x.id === fp.defense.id; });
if (defObj) defObj.quantite += fp.defense.restants;
fp.defense = null;
}
if (Array.isArray(gameState.deplacementsEnCours) && gameState.deplacementsEnCours.length > 0) {
const now = Date.now();
gameState.deplacementsEnCours.forEach(function(tr) {
tr.arriveeTimestamp = now - 1000;
tr.retourTimestamp = now - 1000;
});
traiterDeplacementsTempsReel();
}
saveCurrentPlayerState();
renderTout();
}
function handleAdminResetWorld() {
if (!estAdminAutorise(currentAccountEmail)) return;
if (!confirm("⚠️ ADMIN : Réinitialiser complètement le monde et votre compte actuel ?")) return;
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
async function restaurerSessionAuChargement() {
    const activeUser = localStorage.getItem("survie2100_active_user");
    if (!activeUser) return;
    const emailNorm = activeUser.trim().toLowerCase();
    const accounts = getAllAccounts();
    if (!accounts[emailNorm]) {
        const compteCloud = await recupererCompteDepuisCloud(emailNorm);
        if (compteCloud) {
            accounts[emailNorm] = compteCloud;
            saveAllAccounts(accounts);
        }
    }
    if (accounts[emailNorm]) {
        ouvrirSessionJoueur(emailNorm);
    }
}

if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", restaurerSessionAuChargement);
} else {
    restaurerSessionAuChargement();
}