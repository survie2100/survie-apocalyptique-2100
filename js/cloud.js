// SYNCHRONISATION MULTIJOUEUR EN LIGNE (1 LIGNE PAR JOUEUR + COURRIER/BANDES EN DIRECT)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";

let cloudSyncEnCours = false;
let cloudDernierPush = {};

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    return localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
}

function fusionnerMessagesJoueur(monLocal, distAcc) {
    let modifie = false;
    if (!monLocal || !monLocal.gameState || !distAcc || !distAcc.gameState) return false;

    ["courrier", "messages"].forEach(function(champ) {
        if (Array.isArray(distAcc.gameState[champ])) {
            if (!Array.isArray(monLocal.gameState[champ])) monLocal.gameState[champ] = [];
            const idsLocaux = monLocal.gameState[champ].map(function(m) { return String(m.id); });
            distAcc.gameState[champ].forEach(function(mDist) {
                if (idsLocaux.indexOf(String(mDist.id)) === -1) {
                    monLocal.gameState[champ].unshift(mDist);
                    if (typeof gameState !== "undefined" && gameState) {
                        if (!Array.isArray(gameState[champ])) gameState[champ] = [];
                        gameState[champ].unshift(mDist);
                    }
                    modifie = true;
                }
            });
        }
    });
    return modifie;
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

                if (emailJoueur === monEmail) {
                    const monLocal = accountsObj[monEmail];
                    if (fusionnerMessagesJoueur(monLocal, distAcc)) {
                        aChange = true;
                        nouveauCourrierRecu = true;
                    }
                } else {
                    const avant = JSON.stringify(accountsObj[emailJoueur] || null);
                    const apres = JSON.stringify(distAcc);
                    if (avant !== apres) {
                        accountsObj[emailJoueur] = distAcc;
                        aChange = true;
                    }
                }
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

        const newAccountsStr = JSON.stringify(accountsObj);
        if (newAccountsStr !== localAccountsStr) {
            origLocalSetItem("survie2100_accounts", newAccountsStr);
            aChange = true;
        }

        if (monEmail && accountsObj[monEmail]) {
            await cloudPushRow("joueur_" + monEmail, accountsObj[monEmail]);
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

const origLocalSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(k, v) {
    origLocalSetItem(k, v);
    if (k === "survie2100_accounts") {
        try {
            const obj = JSON.parse(v);
            const monEmail = getActiveEmailCloud();
            if (monEmail && obj[monEmail]) {
                cloudPushRow("joueur_" + monEmail, obj[monEmail]);
            }
            // Pousser immédiatement toute modification faite sur le compte d'un autre joueur (courrier, invitation bande, attaque)
            Object.keys(obj).forEach(function(em) {
                if (em !== monEmail) {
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
setInterval(cloudPullAll, 4000);
