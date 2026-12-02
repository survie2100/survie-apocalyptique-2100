// SYNCHRONISATION MULTIJOUEUR EN LIGNE (SUPABASE GRATUIT)
const SUPABASE_URL = "https://ikfkefvikalwqmhssxmh." + "supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlrZmtlZnZpa2Fsd3FtaHNzeG1oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNDUzNjksImV4cCI6MjExMTgyMTM2OX0.Rs_YygCJoVJQgfqXZvVuTGQJTCXiVYp_yvVqeJbV990";

const CLOUD_KEYS = ["survie2100_accounts", "survie2100_bandes", "survie2100_alliance_chats"];
let cloudSyncEnCours = false;
let cloudDernierPush = {};

function cloudEstConfigure() {
    return SUPABASE_URL.indexOf("https://") === 0 && SUPABASE_ANON_KEY.length > 20;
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
        let aChange = false;

        rows.forEach(function(row) {
            if (CLOUD_KEYS.indexOf(row.cle) === -1) return;
            const distantStr = JSON.stringify(row.valeur);
            const localStr = localStorage.getItem(row.cle);

            if (row.cle === "survie2100_accounts" && currentAccountEmail && localStr) {
                try {
                    const localObj = JSON.parse(localStr);
                    const distObj = row.valeur || {};
                    if (localObj[currentAccountEmail]) {
                        const monLocal = localObj[currentAccountEmail];
                        const monDistant = distObj[currentAccountEmail];
                        // Vérifier si un cadeau serveur a été crédité sur Supabase
                        if (monDistant && monDistant.cadeauBeta1 && !monLocal.cadeauBeta1 && monLocal.gameState && monLocal.gameState.quartiers && monLocal.gameState.quartiers[0]) {
                            monLocal.gameState.quartiers[0].ressources.metaux += 1000;
                            monLocal.gameState.quartiers[0].ressources.metauxRares += 500;
                            monLocal.cadeauBeta1 = true;
                            if (typeof gameState !== "undefined" && gameState && gameState.quartiers && gameState.quartiers[0]) {
                                gameState.quartiers[0].ressources.metaux += 1000;
                                gameState.quartiers[0].ressources.metauxRares += 500;
                            }
                            alert("🎁 Cadeau de bienvenue Bêta reçu : +1 000 Métaux et +500 Métaux rares !");
                        }
                        if (monDistant && monDistant.gameState && Array.isArray(monDistant.gameState.courrier) && monLocal.gameState) {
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
                        distObj[currentAccountEmail] = monLocal;
                    }
                    const fusionStr = JSON.stringify(distObj);
                    if (fusionStr !== localStr) {
                        localStorage.setItem(row.cle, fusionStr);
                        aChange = true;
                    }
                } catch (e) {}
            } else if (distantStr !== localStr) {
                localStorage.setItem(row.cle, distantStr);
                aChange = true;
            }
        });

        if (aChange && currentAccountEmail && typeof updateUI === "function") {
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
}

async function cloudPushKey(cle, valeurObj) {
    if (!cloudEstConfigure()) return;
    const str = JSON.stringify(valeurObj);
    if (cloudDernierPush[cle] === str) return;
    cloudDernierPush[cle] = str;

    try {
        await fetch(SUPABASE_URL + "/rest/v1/survie_kv", {
            method: "POST",
            headers: {
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": "Bearer " + SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            },
            body: JSON.stringify({ cle: cle, valeur: valeurObj, updated_at: new Date().toISOString() })
        });
    } catch (e) {}
}

(function hookLocalStorageToCloud() {
    const origSetItem = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function(k, v) {
        origSetItem(k, v);
        if (CLOUD_KEYS.indexOf(k) !== -1) {
            try {
                cloudPushKey(k, JSON.parse(v));
            } catch (e) {}
        }
    };
})();

cloudPullAll();
setInterval(cloudPullAll, 6000);
