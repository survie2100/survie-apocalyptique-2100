// SYNCHRONISATION MULTIJOUEUR EN LIGNE (SUPABASE GRATUIT - ANTI-ÉCRASEMENT)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__LsTqfIIAF0TqcSswRCPOg_Oz4CZL_1";

const CLOUD_KEYS = ["survie2100_accounts", "survie2100_bandes", "survie2100_alliance_chats"];
let cloudSyncEnCours = false;
let cloudDernierPush = {};
let cloudPullInitialFait = false;

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
}

function getActiveEmailCloud() {
    return localStorage.getItem("survie2100_active_user") || (typeof currentAccountEmail !== "undefined" ? currentAccountEmail : null);
}

function fusionnerAccounts(distObj, localObj) {
    const fusion = Object.assign({}, distObj || {});
    const monEmail = getActiveEmailCloud();

    Object.keys(localObj || {}).forEach(function(email) {
        if (monEmail && monEmail === email) {
            const monLocal = localObj[email];
            const monDistant = fusion[email];
            if (monDistant && monDistant.gameState && Array.isArray(monDistant.gameState.courrier) && monLocal && monLocal.gameState) {
                if (!Array.isArray(monLocal.gameState.courrier)) monLocal.gameState.courrier = [];
                const idsLocaux = monLocal.gameState.courrier.map(function(m) { return m.id; });
                monDistant.gameState.courrier.forEach(function(mDist) {
                    if (idsLocaux.indexOf(mDist.id) === -1) {
                        monLocal.gameState.courrier.unshift(mDist);
                        if (typeof gameState !== "undefined" && gameState && Array.isArray(gameState.courrier)) {
                            gameState.courrier.unshift(mDist);
                        }
                    }
                });
            }
            fusion[email] = monLocal;
        } else if (!fusion[email]) {
            fusion[email] = localObj[email];
        }
    });
    return fusion;
}

async function cloudPullAll(pousserSiManquant) {
    if (!cloudEstConfigure() || cloudSyncEnCours) return;
    cloudSyncEnCours = true;
    let doitPousserApres = false;

    try {
        const res = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?select=cle,valeur", {
            headers: { "apikey": SUPABASE_ANON_KEY }
        });
        if (!res.ok) return;
        const rows = await res.json();
        let aChange = false;
        let accountsTrouveDistant = false;

        rows.forEach(function(row) {
            if (CLOUD_KEYS.indexOf(row.cle) === -1) return;
            const localStr = localStorage.getItem(row.cle);

            if (row.cle === "survie2100_accounts") {
                accountsTrouveDistant = true;
                try {
                    const localObj = localStr ? JSON.parse(localStr) : {};
                    const fusion = fusionnerAccounts(row.valeur, localObj);
                    const fusionStr = JSON.stringify(fusion);
                    if (fusionStr !== localStr) {
                        origLocalSetItem(row.cle, fusionStr);
                        aChange = true;
                    }
                    const monEmail = getActiveEmailCloud();
                    if (monEmail && localObj[monEmail] && (!row.valeur || !row.valeur[monEmail])) {
                        doitPousserApres = true;
                    }
                } catch (e) {}
            } else if (row.cle === "survie2100_bandes") {
                try {
                    const localObj = localStr ? JSON.parse(localStr) : {};
                    const fusion = Object.assign({}, row.valeur || {}, localObj);
                    const fusionStr = JSON.stringify(fusion);
                    if (fusionStr !== localStr) {
                        origLocalSetItem(row.cle, fusionStr);
                        aChange = true;
                    }
                } catch (e) {}
            } else {
                const distantStr = JSON.stringify(row.valeur);
                if (distantStr !== localStr) {
                    origLocalSetItem(row.cle, distantStr);
                    aChange = true;
                }
            }
        });

        cloudPullInitialFait = true;

        if (!accountsTrouveDistant && localStorage.getItem("survie2100_accounts")) {
            doitPousserApres = true;
        }

        if (aChange && getActiveEmailCloud() && typeof updateUI === "function") {
            updateUI();
            const secCarte = document.getElementById("carte");
            if (secCarte && secCarte.classList.contains("active") && typeof updateMap === "function") updateMap();
            const secClassement = document.getElementById("classement");
            if (secClassement && secClassement.classList.contains("active") && typeof renderClassementSection === "function") renderClassementSection();
            const secBande = document.getElementById("bande");
            if (secBande && secBande.classList.contains("active") && typeof renderBandeSection === "function") renderBandeSection();
            const secCourrier = document.getElementById("courrier");
            if (secCourrier && secCourrier.classList.contains("active") && typeof renderCourrier === "function") renderCourrier();
        }
    } catch (e) {
    } finally {
        cloudSyncEnCours = false;
    }

    if ((doitPousserApres || pousserSiManquant) && localStorage.getItem("survie2100_accounts")) {
        try {
            cloudPushKey("survie2100_accounts", JSON.parse(localStorage.getItem("survie2100_accounts")));
        } catch (e) {}
    }
}

async function cloudPushKey(cle, valeurObj) {
    if (!cloudEstConfigure() || !cloudPullInitialFait) return;
    try {
        const resGet = await fetch(SUPABASE_URL + "/rest/v1/survie_kv?cle=eq." + encodeURIComponent(cle) + "&select=valeur", {
            headers: { "apikey": SUPABASE_ANON_KEY }
        });
        let aEnvoyer = valeurObj;
        if (resGet.ok) {
            const rows = await resGet.json();
            const distVal = (rows && rows[0]) ? rows[0].valeur : null;
            if (cle === "survie2100_accounts" && distVal) {
                aEnvoyer = fusionnerAccounts(distVal, valeurObj);
                origLocalSetItem(cle, JSON.stringify(aEnvoyer));
            } else if (cle === "survie2100_bandes" && distVal) {
                aEnvoyer = Object.assign({}, distVal, valeurObj);
                origLocalSetItem(cle, JSON.stringify(aEnvoyer));
            }
        }

        const str = JSON.stringify(aEnvoyer);
        if (cloudDernierPush[cle] === str) return;
        cloudDernierPush[cle] = str;

        await fetch(SUPABASE_URL + "/rest/v1/survie_kv", {
            method: "POST",
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            },
            body: JSON.stringify({ cle: cle, valeur: aEnvoyer, updated_at: new Date().toISOString() })
        });
    } catch (e) {}
}

const origLocalSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(k, v) {
    origLocalSetItem(k, v);
    if (CLOUD_KEYS.indexOf(k) !== -1) {
        try {
            cloudPushKey(k, JSON.parse(v));
        } catch (e) {}
    }
};

cloudPullAll(true);
setInterval(function() { cloudPullAll(false); }, 6000);
