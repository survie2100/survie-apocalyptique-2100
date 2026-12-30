(function buildGameInterface() {
    const root = document.getElementById("app-root");
    if (!root) return;

    function el(tag, props, children) {
        const node = document.createElement(tag);
        if (props) {
            Object.keys(props).forEach(function(k) {
                if (k === "className") node.className = props[k];
                else if (k === "text") node.textContent = props[k];
                else if (k.indexOf("on") === 0 && typeof props[k] === "function") {
                    node.addEventListener(k.substring(2).toLowerCase(), props[k]);
                } else {
                    node.setAttribute(k, props[k]);
                }
            });
        }
        if (children) {
            children.forEach(function(c) {
                if (typeof c === "string") node.appendChild(document.createTextNode(c));
                else if (c) node.appendChild(c);
            });
        }
        return node;
    }

    function opt(val, label) {
        return el("option", { value: val, text: label });
    }

    function injecterPubAdSense(containerId, parentBoxId, slotId, widthPx, heightPx) {
        const container = document.getElementById(containerId);
        const parentBox = document.getElementById(parentBoxId);
        if (!container || !slotId) return;
        const ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "inline-block";
        ins.style.width = widthPx + "px";
        ins.style.height = heightPx + "px";
                ins.setAttribute("data-ad-client", "ca-pub-4181143771368128");
        ins.setAttribute("data-ad-slot", slotId);
        container.appendChild(ins);
        if (parentBox) parentBox.classList.remove("ad-empty");
        try {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (e) {}
    }

    // 1. PAGE D'ACCUEIL OFFICIELLE (CONNEXION EN HAUT + CACHET BÊTA + TEASER + ROADMAP + DONATION)
    const LIEN_DONATION_PROJET = "https://www.paypal." + "me/KazualGamerBelge";

    const estLocal = (window.location.protocol === "file:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

    const teaserVideo = el("video", {
        id: "landing-teaser-video",
        src: "assets/video/teaser.mp4",
        controls: "true",
        muted: "true",
        loop: "true",
        playsinline: "true"
    });

    function stopTeaserVideo() {
        teaserVideo.removeAttribute("autoplay");
        teaserVideo.pause();
        teaserVideo.muted = true;
        teaserVideo.currentTime = 0;
        const btn = document.getElementById("btn-teaser-unmute");
        if (btn) btn.textContent = "🔊 Activer le son de la bande-annonce (25s)";
    }

    function startTeaserVideo() {
        if (!landingPage.classList.contains("hidden")) {
            teaserVideo.currentTime = 0;
            teaserVideo.play().catch(function() {});
        }
    }

    const btnUnmute = el("button", {
        type: "button",
        id: "btn-teaser-unmute",
        className: "random-btn",
        style: "padding:6px 10px;font-size:0.85rem;",
        text: "🔊 Activer le son de la bande-annonce (25s)",
        onclick: function() {
            teaserVideo.muted = !teaserVideo.muted;
            if (!teaserVideo.muted) {
                teaserVideo.currentTime = 0;
                teaserVideo.play();
                btnUnmute.textContent = "🔇 Couper le son";
            } else {
                btnUnmute.textContent = "🔊 Activer le son de la bande-annonce (25s)";
            }
        }
    });

    const authBoxChildren = [
        el("div", { className: "landing-auth-tabs" }, [
            el("button", { type: "button", id: "tab-login", className: "auth-tab active", text: "Connexion", onclick: function() { switchAuthTab("login"); } }),
            el("button", { type: "button", id: "tab-register", className: "auth-tab", text: "Inscription (Gratuit)", onclick: function() { switchAuthTab("register"); } })
        ]),
        el("div", { id: "form-login", className: "landing-auth-row", style: "flex-wrap:wrap;align-items:center;" }, [
            el("input", { type: "email", id: "login-email", placeholder: "Adresse e-mail", autocomplete: "username" }),
            el("input", { type: "password", id: "login-pass", placeholder: "Mot de passe", autocomplete: "current-password" }),
            el("label", { style: "display:inline-flex;align-items:center;gap:4px;font-size:0.78rem;color:#d6d3d1;cursor:pointer;user-select:none;" }, [
                el("input", { type: "checkbox", id: "login-remember", style: "width:auto;margin:0;cursor:pointer;" }),
                "Se souvenir"
            ]),
            el("button", { type: "button", className: "start-game-btn", style: "width:auto;padding:7px 14px;margin:0;", text: "Jouer", onclick: function() { handleLogin(); } }),
            el("button", { type: "button", className: "google-btn", style: "width:auto;padding:7px 10px;margin:0;", text: "G", title: "Continuer avec Google", onclick: function() { handleGoogleAuth(); } })
        ]),
        el("div", { id: "form-register", className: "landing-auth-row hidden" }, [
            el("input", { type: "email", id: "reg-email", placeholder: "E-mail" }),
            el("input", { type: "password", id: "reg-pass", placeholder: "Mot de passe (6+ car.)" }),
            el("input", { type: "password", id: "reg-pass-confirm", placeholder: "Confirmer" }),
            el("button", { type: "button", className: "start-game-btn", style: "width:auto;padding:7px 14px;margin:0;", text: "Créer compte", onclick: function() { handleRegister(); } })
        ])
    ];

    if (estLocal) {
        authBoxChildren.push(
            el("button", {
                type: "button",
                className: "random-btn",
                style: "padding:4px 8px;font-size:0.78rem;border-color:#22c55e;color:#86efac;",
                text: "Mode Test Local (Admin)",
                onclick: function() { handleDevQuickLogin(); }
            })
        );
    }

    const landingPage = el("div", { id: "auth-modal", className: "" }, [
        el("div", { id: "landing-page" }, [
            el("div", { className: "landing-topbar" }, [
                el("div", { className: "landing-brand" }, [
                    el("h1", { text: "SURVIE APOCALYPTIQUE : EUROPE 2100" }),
                    el("span", { className: "beta-stamp", text: "BÊTA OUVERTE — 90 % VERS LA V1.0" })
                ]),
                el("div", { className: "landing-auth-box" }, authBoxChildren)
            ]),

            el("div", { className: "landing-container" }, [
                el("div", { className: "landing-hero" }, [
                    el("div", {}, [
                        el("h2", { text: "Reconstruisez la civilisation sur les ruines de l'Europe" }),
                        el("p", { text: "An 2100. Après l'effondrement mondial, prenez le commandement d'un quartier de survivants dans l'un des 44 pays d'Europe. Jeu de stratégie et de gestion en temps réel 100 % gratuit sur navigateur PC, sans aucun téléchargement." }),
                        el("ul", { className: "landing-features-list" }, [
                            el("li", { text: "🏗️ 26 bâtiments civils & militaires évolutifs visuellement (dont entrepôts & garnisons)" }),
                            el("li", { text: "🔬 24 technologies scientifiques et production en temps réel" }),
                            el("li", { text: "⚔️ Armée terrestre, véhicules blindés, commandos d'espionnes et combats tactiques" }),
                            el("li", { text: "🚩 Convois logistiques, colonisation de quartiers, liste WANTED & classement général" }),
                            el("li", { text: "🛡️ Création de Bandes avec blason personnalisé, alliances, guerres et 3 jours de protection débutant" })
                        ]),
                                                el("div", { className: "landing-links-row" }, [
                            el("a", {
                                href: "guide.html",
                                className: "start-game-btn",
                                style: "text-decoration:none;width:auto;padding:8px 16px;margin:0;",
                                text: "📖 Guide Officiel & Wiki"
                            }),
                            el("a", {
                                href: "https://discord.gg/rdAdanPzsE",
                                target: "_blank",
                                rel: "noopener noreferrer",
                                className: "random-btn",
                                style: "text-decoration:none;padding:8px 14px;border-color:#5865F2;color:#c7d2fe;",
                                text: "💬 Rejoindre le Discord"
                            }),
                            el("a", {
                                href: "https://www.youtube.com/watch?v=E-TFsNiJ2bk&list=PLMuL02h-MWjs&index=2",
                                target: "_blank",
                                rel: "noopener noreferrer",
                                className: "random-btn",
                                style: "text-decoration:none;padding:8px 14px;border-color:#ef4444;color:#fecaca;",
                                text: "📺 Chaîne YouTube"
                            }),
                             el("a", {
                                href: "https://www.facebook.com/profile.php?id=61596583846667",
                                target: "_blank",
                                rel: "noopener noreferrer",
                                className: "random-btn",
                                style: "text-decoration:none;padding:8px 14px;border-color:#3b82f6;color:#bfdbfe;",
                                text: "📘 Facebook"
                            }),
                                                         el("a", {
                                href: "confidentialite.html",
                                className: "random-btn",
                                style: "text-decoration:none;padding:8px 14px;",
                                text: "🔒 Confidentialité"
                            })
                        ])
                    ]),
                    el("div", { className: "landing-video-card" }, [
                        teaserVideo,
                        btnUnmute
                    ])
                ]),

                el("div", { className: "landing-grid-2" }, [
                                        el("div", { className: "landing-card" }, [
                        el("h3", { text: "🗺️ Feuille de route — Avancement V1.0 : 90 %" }),
                        el("div", { style: "background:#1c1917;border:1px solid #f59e0b;border-radius:8px;overflow:hidden;margin-bottom:12px;" }, [
                            el("div", { style: "width:90%;background:linear-gradient(90deg,#d97706,#4ade80);color:#141210;font-weight:bold;font-size:0.82rem;text-align:center;padding:3px 0;", text: "90 % VERS LA VERSION 1.0" })
                        ]),
                        el("div", { className: "roadmap-item" }, [
                            el("span", { className: "roadmap-badge-done", text: "✅ TERMINÉ — ÉTAPE 1 : CONVOIS, COLONIES & NOUVEAUTÉS BÊTA" }),
                            el("p", { text: "Campement visuel zoomable, 26 bâtiments, 24 recherches, convois logistiques inter-quartiers, colonies, commandos d'espionnes, Poste de commandement (Liste WANTED, graphique 7J), combats PvP/PvE, marché, amis, classement et sécurité serveur." })
                        ]),
                        el("div", { className: "roadmap-item" }, [
                            el("span", { className: "roadmap-badge-done", text: "✅ TERMINÉ — ÉTAPE 2 : SPHÉRIER, BÂTIMENTS DE BANDE, ZEPPELIN & BOSS" }),
                            el("p", { text: "Donations collectives & Sphérier de Bande (20 paliers), 4 bâtiments personnels de Bande (Centre de Recherche, Chantier Logistique, Hangar à Dirigeables, Cachette Souterraine), Zeppelin blindé (500 places / 50 000 fret) et Boss hebdomadaire Araignée Mécanique." })
                        ]),
                        el("div", { className: "roadmap-item" }, [
                            el("span", { className: "roadmap-badge-wip", text: "🚧 ÉTAPES 3 & 4 — ÉVÉNEMENTS ALÉATOIRES, DERNIÈRE MERVEILLE & V1.0" }),
                            el("p", { text: "Événements mondiaux aléatoires en Europe, construction de la Dernière Merveille, lancement officiel de la V1.0 et ouverture des saisons compétitives." })
                        ])
                    ]),
el("div", { className: "landing-card donation-box" }, [
el("div", {}, [
el("h3", { text: "☕ Soutenir le développement du projet" }),
el("p", { text: "Survie Apocalyptique : Europe 2100 est un projet indépendant développé avec passion. Le jeu est 100 % gratuit et garanti sans Pay-to-Win : aucun avantage en jeu ni ressource n'est vendu." }),
el("p", { style: "font-size:0.9rem;color:#a8a29e;", text: "Si vous appréciez le jeu et souhaitez encourager son évolution (outils créatifs, hébergement et futures mises à jour), vous pouvez faire un don libre et facultatif :" })
]),
el("a", {
href: LIEN_DONATION_PROJET,
target: "_blank",
rel: "noopener noreferrer",
className: "donation-btn",
text: "❤️ Faire un don libre pour soutenir le projet"
}),
el("p", { style: "font-size:0.78rem;color:#78716c;margin:0;", text: "Contribution volontaire sans contrepartie en jeu. Paiements sécurisés gérés directement par PayPal." })
])
]),
el("div", { id: "ad-landing-footer", className: "ad-footer-banner ad-empty" }, [
el("span", { className: "ad-label-tag", text: "Publicité — Soutient l'hébergement gratuit du jeu" }),
el("div", { id: "ad-slot-landing-728x90" })
]),
el("div", { className: "landing-footer" }, [
el("p", { text: "Contact & Retours Bêta : casualgamerbelge@gmail.com" }),
el("p", { text: "Survie Apocalyptique : Europe 2100 (Version Bêta) — Jeu indépendant développé en Belgique." }),
el("p", { text: "Confidentialité & RGPD : Votre adresse e-mail est utilisée uniquement pour l'authentification à votre compte. Des bannières publicitaires discrètes peuvent utiliser des cookies uniquement avec votre consentement explicite." }),
el("button", {
type: "button",
style: "margin-top:6px;padding:4px 10px;background:#292524;color:#a8a29e;border:1px solid #57534e;border-radius:4px;font-size:0.78rem;cursor:pointer;",
text: "🍪 Politique de confidentialité & Gestion des cookies",
onclick: function() {
if (window.googlefc && typeof window.googlefc.callbackQueue !== "undefined") {
window.googlefc.callbackQueue.push(function() { window.googlefc.showRevocationMessage(); });
} else {
alert("🔒 Confidentialité & Cookies :\n\n• Aucun cookie publicitaire n'est déposé sans votre accord explicite via le bandeau de consentement européen.\n• Votre e-mail sert uniquement à sécuriser votre compte de jeu.\n• Contact DPO / Admin : casualgamerbelge@gmail.com");
}
}
})
])
]),
el("aside", { id: "ad-rail-left", className: "ad-side-rail ad-empty" }, [
el("span", { className: "ad-label-tag", text: "Pub" }),
el("div", { id: "ad-slot-left-160x600" })
]),
el("aside", { id: "ad-rail-right", className: "ad-side-rail ad-empty" }, [
el("span", { className: "ad-label-tag", text: "Pub" }),
el("div", { id: "ad-slot-right-160x600" })
])
])
]);
const landingObserver = new MutationObserver(function() {
if (landingPage.classList.contains("hidden")) {
stopTeaserVideo();
} else {
startTeaserVideo();
}
});
landingObserver.observe(landingPage, { attributes: true, attributeFilter: ["class"] });
landingPage.addEventListener("click", function(e) {
const t = e.target;
if (t && (t.classList.contains("start-game-btn") || t.classList.contains("google-btn") || t.textContent.indexOf("Mode Test") !== -1)) {
stopTeaserVideo();
}
});
setTimeout(function() {
if (landingPage.classList.contains("hidden")) stopTeaserVideo();
else startTeaserVideo();
}, 150);
// 2. MODALE CRÉATION PERSONNAGE
const creationModal = el("div", { id: "creation-modal", className: "modal-overlay hidden" }, [
el("div", { className: "modal-box" }, [
el("h2", { text: "Nouveau Survivant - Europe 2100" }),
el("p", { className: "modal-subtitle", text: "Choisissez votre identité et votre pays de départ en Europe" }),
el("div", { className: "form-group" }, [
el("label", { text: "Sexe du personnage :" }),
el("div", { className: "sexe-selector" }, [
el("button", { type: "button", id: "btn-sexe-h", className: "sexe-btn active", text: "Homme", onclick: function() { setCreationSexe("H"); } }),
el("button", { type: "button", id: "btn-sexe-f", className: "sexe-btn", text: "Femme", onclick: function() { setCreationSexe("F"); } })
])
]),
el("div", { className: "portrait-preview-box" }, [
el("img", { id: "creation-avatar-preview", src: "", alt: "Portrait" }),
el("button", { type: "button", className: "random-btn", text: "Changer de visage", onclick: function() { randomizePortrait(); } })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Pseudo du survivant :" }),
el("input", { type: "text", id: "input-pseudo", maxlength: "18", placeholder: "Ex: MadMax_2100" })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Pays de départ (Europe) :" }),
el("select", { id: "creation-pays", onchange: function() { updateCreationPaysInfo(); } }),
el("div", { id: "pays-dispo-info", className: "dispo-box" })
]),
el("button", { type: "button", className: "start-game-btn", text: "Fonder mon campement", onclick: function() { validerCreationPersonnage(); } })
])
]);
// 3. MODALE EXPÉDITION / COMBAT / ESPIONNAGE / MISSILES
const combatModal = el("div", { id: "combat-modal", className: "modal-overlay hidden" }, [
el("div", { className: "modal-box modal-wide" }, [
el("h2", { id: "combat-modal-title", text: "Expédition Militaire" }),
el("p", { id: "combat-modal-target", className: "modal-subtitle" }),
el("div", { className: "auth-tabs" }, [
el("button", { type: "button", id: "ctab-raid", className: "auth-tab active", text: "Attaque / Pillage", onclick: function() { switchCombatTab("raid"); } }),
el("button", { type: "button", id: "ctab-spy", className: "auth-tab", text: "Espionnage", onclick: function() { switchCombatTab("spy"); } }),
el("button", { type: "button", id: "ctab-missile", className: "auth-tab", text: "Tir de Missiles", onclick: function() { switchCombatTab("missile"); } })
]),
el("div", { id: "cpanel-raid" }, [
el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center;background:#141210;border:1px solid #57534e;border-radius:6px;padding:8px;margin-bottom:10px;" }, [
el("select", { id: "raid-preset-select", onchange: function() { appliquerPresetArmeeRaid(); }, style: "flex:1;min-width:180px;padding:6px;background:#1c1917;color:#fbbf24;border:1px solid #57534e;border-radius:4px;" }),
el("button", { type: "button", className: "random-btn", style: "padding:6px 10px;", text: "💾 Enregistrer cette compo", onclick: function() { sauvegarderPresetArmeeRaid(); } }),
el("button", { type: "button", style: "padding:6px 10px;background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:4px;cursor:pointer;", text: "🗑️", title: "Supprimer ce groupe", onclick: function() { supprimerPresetArmeeRaid(); } })
]),
el("div", { id: "raid-units-selector", className: "raid-units-list" }),
el("div", { className: "form-group", style: "margin-top:10px;" }, [
el("label", { text: "Vitesse du convoi (10% = économique, 100% = rapide) :" }),
el("select", { id: "raid-speed-pct", onchange: function() { recalculerLogistiqueRaid(); } }, [
opt("100", "100 % (Vitesse maximale)"),
opt("90", "90 %"), opt("80", "80 %"), opt("70", "70 %"), opt("60", "60 %"),
opt("50", "50 %"), opt("40", "40 %"), opt("30", "30 %"), opt("20", "20 %"),
opt("10", "10 % (Économie de carburant maximale)")
])
]),
el("div", { className: "logistics-summary" }, [
el("span", { id: "logi-transport" }),
el("span", { id: "logi-fret" }),
el("span", { id: "logi-vitesse" }),
el("span", { id: "logi-temps" }),
el("span", { id: "logi-fuel" })
]),
el("button", { type: "button", className: "start-game-btn", text: "Envoyer les troupes (Aller-Retour)", onclick: function() { executerRaid(); } })
]),
el("div", { id: "cpanel-spy", className: "hidden" }, [
el("p", { id: "spy-info-text", className: "modal-subtitle" }),
el("div", { className: "form-group" }, [
el("label", { text: "Nombre d'Espionnes à envoyer (+5 % de réussite par espionne, max 99 %) :" }),
el("input", { type: "number", id: "spy-count-input", min: "1", value: "1", oninput: function() { recalculerLogistiqueSpy(); } })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Vitesse d'infiltration :" }),
el("select", { id: "spy-speed-pct", onchange: function() { recalculerLogistiqueSpy(); } }, [
opt("100", "100 % (Rapide)"), opt("80", "80 %"), opt("60", "60 %"), opt("40", "40 %"), opt("20", "20 %"), opt("10", "10 % (Discret)")
])
]),
el("div", { className: "logistics-summary" }, [
el("span", { id: "spy-logi-chance" }),
el("span", { id: "spy-logi-temps" }),
el("span", { id: "spy-logi-fuel" })
]),
el("button", { type: "button", className: "start-game-btn", text: "Envoyer le commando d'Espionnes", onclick: function() { executerEspionnage(); } })
]),
el("div", { id: "cpanel-missile", className: "hidden" }, [
el("p", { id: "missile-info-text", className: "modal-subtitle" }),
el("div", { className: "form-group" }, [
el("label", { text: "Nombre de missiles à tirer :" }),
el("input", { type: "number", id: "missile-count-input", min: "1", value: "1" })
]),
el("button", { type: "button", className: "start-game-btn", text: "Lancer la frappe balistique", onclick: function() { executerTirMissiles(); } })
]),
el("div", { id: "combat-report-box", className: "combat-report hidden" }),
el("button", { type: "button", className: "random-btn", style: "margin-top:12px;width:100%;", text: "Fermer", onclick: function() { fermerCombatModal(); } })
])
]);
// 4. MODALE DÉPLACEMENT CIVIL (RÉCLAMER QUARTIER / DÉMÉNAGER)
const moveModal = el("div", { id: "move-modal", className: "modal-overlay hidden" }, [
el("div", { className: "modal-box" }, [
el("h2", { id: "move-modal-title", text: "Déplacement de Convoi" }),
el("p", { id: "move-modal-desc", className: "modal-subtitle" }),
el("div", { className: "form-group" }, [
el("label", { text: "Vitesse du convoi (10% = économique, 100% = rapide) :" }),
el("select", { id: "move-speed-pct", onchange: function() { recalculerLogistiqueDeplacementCivil(); } }, [
opt("100", "100 % (Vitesse maximale)"),
opt("90", "90 %"), opt("80", "80 %"), opt("70", "70 %"), opt("60", "60 %"),
opt("50", "50 %"), opt("40", "40 %"), opt("30", "30 %"), opt("20", "20 %"),
opt("10", "10 % (Économie de carburant maximale)")
])
]),
el("div", { className: "logistics-summary" }, [
el("span", { id: "move-logi-vitesse" }),
el("span", { id: "move-logi-temps" }),
el("span", { id: "move-logi-fuel" })
]),
el("button", { type: "button", className: "start-game-btn", text: "Lancer le déplacement", onclick: function() { confirmerDeplacementCivil(); } }),
el("button", { type: "button", className: "random-btn", style: "margin-top:8px;width:100%;", text: "Annuler", onclick: function() { fermerMoveModal(); } })
])
]);
// 5. MODALE DÉTAIL D'UN DÉPLACEMENT EN COURS
const travelDetailModal = el("div", { id: "travel-detail-modal", className: "modal-overlay hidden" }, [
el("div", { className: "modal-box" }, [
el("h2", { id: "tdetail-title", text: "Détail du déplacement" }),
el("div", { id: "tdetail-body", className: "combat-report" }),
el("button", { type: "button", className: "random-btn", style: "margin-top:12px;width:100%;", text: "Fermer", onclick: function() { document.getElementById("travel-detail-modal").classList.add("hidden"); } })
])
]);
// 5b. MODALE PANEL ADMIN
const adminModal = el("div", { id: "admin-modal", className: "modal-overlay hidden" }, [
el("div", { className: "modal-box" }, [
el("h2", { text: "🛠️ Panel Admin" }),
el("p", { className: "modal-subtitle", text: "Outils de test et d'administration" }),
el("div", { style: "display:flex;flex-direction:column;gap:8px;margin-top:10px;" }, [
el("button", { type: "button", className: "start-game-btn", text: "+10 000 Ressources (Quartier actif)", onclick: function() { adminAjouterRessources(10000); } }),
el("button", { type: "button", className: "start-game-btn", text: "⚡ Terminer toutes les files", onclick: function() { adminTerminerFilesInstantanement(); } }),
el("button", { type: "button", className: "random-btn", text: "Fermer", onclick: function() { fermerAdminPanel(); } })
])
])
]);
// 6. BARRE SUPÉRIEURE
const topBar = el("header", { id: "top-bar" }, [
el("div", { className: "res-box", style: "border-color:#f59e0b;display:flex;align-items:center;gap:6px;" }, [
"Quartier actif : ",
el("select", { id: "active-quartier-select", onchange: function() { changerQuartierActif(this.value); }, style: "background:#1c1917;color:#fbbf24;border:1px solid #d97706;border-radius:4px;padding:2px 6px;font-weight:bold;" }),
el("button", { type: "button", text: "✏️", title: "Renommer ce quartier", onclick: function() { renommerQuartierActif(); }, style: "background:#292524;color:#fbbf24;border:1px solid #d97706;border-radius:4px;padding:2px 6px;cursor:pointer;" })
]),
el("div", { className: "res-box" }, ["Nourriture : ", el("span", { id: "res-nourriture", text: "100" }), el("small", { id: "rate-nourriture", style: "color:#4ade80;margin-left:4px;font-weight:normal;", text: "(+15/h)" })]),
el("div", { className: "res-box" }, ["Eau : ", el("span", { id: "res-eau", text: "100" }), el("small", { id: "rate-eau", style: "color:#4ade80;margin-left:4px;font-weight:normal;", text: "(+15/h)" })]),
el("div", { className: "res-box" }, ["Métaux : ", el("span", { id: "res-metaux", text: "1200" }), el("small", { id: "rate-metaux", style: "color:#4ade80;margin-left:4px;font-weight:normal;", text: "(+30/h)" })]),
el("div", { className: "res-box" }, ["Métaux rares : ", el("span", { id: "res-metaux-rares", text: "500" }), el("small", { id: "rate-metaux-rares", style: "color:#4ade80;margin-left:4px;font-weight:normal;", text: "(+5/h)" })]),
el("div", { className: "res-box" }, ["Carburant : ", el("span", { id: "res-carburant", text: "0" }), el("small", { id: "rate-carburant", style: "color:#4ade80;margin-left:4px;font-weight:normal;", text: "(+0/h)" })]),
el("div", { className: "res-box" }, ["Terrain : ", el("span", { id: "res-terrain", text: "0 / 100" })]),
el("div", { className: "res-box" }, ["Énergie : ", el("span", { id: "res-energie", text: "0 / 50" })]),
el("div", { className: "res-box" }, ["Civils : ", el("span", { id: "res-cap-civile", text: "0 / 20" })]),
el("div", { className: "res-box" }, ["Cap. Militaire : ", el("span", { id: "res-cap-militaire", text: "0 / 30" })]),
el("div", { className: "audio-controls" }, [
el("audio", { id: "bg-music", loop: "true", src: "assets/audio/ambiance.mp3" }),
el("button", { id: "btn-admin-panel", style: "display:none;background:#7c3aed;color:#fff;border:1px solid #c4b5fd;font-weight:bold;", text: "🛠️ Panel Admin", onclick: function() { ouvrirPanelAdmin(); } }),
el("button", { id: "btn-music", text: "Musique OFF", onclick: function() { toggleMusic(); } }),
el("button", { id: "btn-test-res", text: "+Test Res", onclick: function() { handleAdminAddTestResources(); } }),
el("button", { id: "btn-finish-timers", text: "⚡ Finir Timers", onclick: function() { handleAdminFinishTimers(); } }),
el("button", { id: "btn-reset-admin", text: "🔄 Reset Monde", onclick: function() { handleAdminResetWorld(); } }),
el("button", { id: "btn-logout", text: "Quitter", onclick: function() { handleLogout(); } })
])
]);
// 7. MENU LATÉRAL
function navBtn(secId, label, active, customId) {
const props = {
className: active ? "nav-btn active" : "nav-btn",
text: label,
onclick: function() { showSection(secId, this); }
};
if (customId) props.id = customId;
return el("button", props);
}
const sidebar = el("nav", { id: "sidebar" }, [
navBtn("vue-ensemble", "Vue d'ensemble", true, "nav-vue-ensemble"),
navBtn("batiments-civils", "Bâtiments civils", false),
navBtn("batiments-militaires", "Bâtiments militaires", false),
navBtn("defenses", "Défenses", false),
navBtn("recherche", "Recherche", false),
navBtn("armee", "Armée", false),
navBtn("poste-commandement", "📡 Poste de commandement", false, "nav-commandement"),
navBtn("marche", "Le Marché", false),
navBtn("carte", "Carte (Europe)", false),
navBtn("courrier", "Courrier", false, "nav-courrier"),
navBtn("bande", "Ma Bande", false),
navBtn("classement", "Classement", false)
]);
// 8. SECTIONS PRINCIPALES
const secVue = el("section", { id: "vue-ensemble", className: "game-section active" }, [
el("div", { className: "player-card" }, [
el("img", { id: "player-avatar-img", src: "", alt: "Avatar", className: "avatar-box" }),
el("div", { className: "player-info" }, [
el("div", { className: "player-header-row" }, [
el("h2", { id: "player-name", text: "Survivant" }),
el("span", { id: "player-sexe-badge", className: "sexe-badge", text: "Homme" })
]),
el("p", { id: "player-location", text: "Europe - Chargement..." }),
el("p", { id: "player-protection-status", style: "font-size:0.85rem;font-weight:bold;margin-top:2px;" }),
el("p", {}, ["Classement Perso : ", el("strong", { id: "player-rank-display", text: "#1" }), " (", el("span", { id: "player-points-display", text: "0" }), " pts) | Bande : ", el("strong", { id: "player-bande-status", text: "Aucune bande" })])
])
]),
el("div", { className: "logistics-summary", style: "margin-bottom:14px;" }, [
el("h3", { style: "color:#fbbf24;margin-bottom:6px;font-size:1rem;", text: "Constructions, Recherches & Productions en cours" }),
el("div", { id: "overview-queues-box" })
]),
el("div", { className: "logistics-summary", style: "margin-bottom:14px;" }, [
el("h3", { style: "color:#fbbf24;margin-bottom:6px;font-size:1rem;", text: "Déplacements en cours (Cliquez sur une ligne pour le détail)" }),
el("table", { className: "galaxy-table" }, [
el("thead", {}, [
el("tr", {}, [
el("th", { text: "Mission" }),
el("th", { text: "Phase" }),
el("th", { text: "Origine" }),
el("th", { text: "Destination" }),
el("th", { text: "Vitesse" }),
el("th", { text: "Temps restant" })
])
]),
el("tbody", { id: "active-travels-body" })
])
]),
el("div", { className: "yield-toggle-bar" }, [
el("button", { type: "button", id: "btn-toggle-yield", className: "random-btn", text: "Afficher le rendement des ressources (Heure / Jour)", onclick: function() { toggleYieldPanel(); } })
]),
el("div", { id: "yield-panel", className: "yield-panel hidden" }, [
    el("table", { className: "yield-table" }, [
        el("thead", {}, [
            el("tr", {}, [
                el("th", { text: "Ressource" }),
                el("th", { text: "Base / h" }),
                el("th", { text: "Bâtiments / h" }),
                el("th", { text: "Bonus Recherche" }),
                el("th", { text: "Conso Unités / h" }),
                el("th", { text: "Total Net / Heure" }),
                el("th", { text: "Total Net / Jour (24h)" })
            ])
        ]),
        el("tbody", { id: "yield-table-body" })
    ])
]),
el("div", { className: "camp-visual-box" }, [
el("div", { className: "camp-header-bar" }, [
el("h3", {}, ["Votre Quartier (Niveau global : ", el("span", { id: "camp-level", text: "1" }), ")"]),
el("div", { className: "camp-zoom-controls" }, [
el("button", { type: "button", className: "random-btn", text: "Zoom -", onclick: function() { changeCampZoom(-0.2); } }),
el("span", { id: "camp-zoom-label", text: "100%" }),
el("button", { type: "button", className: "random-btn", text: "Zoom +", onclick: function() { changeCampZoom(0.2); } }),
el("button", { type: "button", className: "random-btn", text: "Recentrer", onclick: function() { resetCampZoom(); } })
])
]),
el("div", { id: "camp-map-container", className: "camp-map-container" }, [
el("div", { id: "camp-zoom-stage", className: "camp-zoom-stage" }, [
el("img", { id: "camp-bg", src: "assets/images/camp_base.png", alt: "Campement", draggable: "false" }),
el("div", { id: "camp-buildings-layer", className: "camp-buildings-layer" })
])
]),
el("p", { className: "camp-hint", text: "Molette ou boutons pour zoomer (jusqu'à 250 %). Cliquez-glissez pour parcourir le quartier." })
])
]);
const secCiv = el("section", { id: "batiments-civils", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Bâtiments civils" }),
el("p", {}, ["Plafond actuel : ", el("strong", { id: "qg-max-lvl", text: "1" }), " (lié au Quartier général) | File chantier : ", el("strong", { id: "build-queue-cap-civ", text: "0 / 1" })])
]),
el("div", { id: "queue-box-civils", style: "margin-bottom:14px;" }),
el("div", { className: "cards-grid", id: "list-bat-civils" })
]);
const secMil = el("section", { id: "batiments-militaires", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Bâtiments militaires" }),
el("p", {}, ["Plafond actuel : ", el("strong", { className: "qg-max-sync", text: "1" }), " (lié au Quartier général) | File chantier : ", el("strong", { id: "build-queue-cap-mil", text: "0 / 1" })])
]),
el("div", { id: "queue-box-militaires", style: "margin-bottom:14px;" }),
el("div", { className: "cards-grid", id: "list-bat-militaires" })
]);
const secDef = el("section", { id: "defenses", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Systèmes de Défense" }),
el("p", { id: "bunker-status-info", text: "Construisez le Bunker (Bâtiments militaires) pour débloquer les défenses." })
]),
el("div", { id: "queue-box-usine-def", style: "margin-bottom:14px;" }),
el("div", { className: "cards-grid", id: "list-bat-defenses" })
]);
const secRech = el("section", { id: "recherche", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Bibliothèque & Recherches Partagées" }),
el("p", { id: "biblio-bonus-info", text: "Construisez la Bibliothèque municipale pour profiter des connaissances partagées." })
]),
el("div", { id: "queue-box-recherche", style: "margin-bottom:14px;" }),
el("div", { className: "cards-grid", id: "list-recherches" })
]);
const secArmee = el("section", { id: "armee", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Armée & Véhicules" }),
el("p", {}, ["Capacité militaire utilisée : ", el("strong", { id: "armee-cap-sync", text: "0 / 30" }), " (augmente avec la Caserne)"])
]),
el("div", { id: "queue-box-usine-armee", style: "margin-bottom:14px;" }),
el("h3", { className: "sub-title", text: "Unités terrestres" }),
el("div", { className: "cards-grid", id: "list-unites-sol" }),
el("h3", { className: "sub-title", text: "Véhicules" }),
el("div", { className: "cards-grid", id: "list-vehicules" })
]);
const secMarche = el("section", { id: "marche", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Le Marché (Troc des Survivants)" }),
el("p", { id: "market-status-info", text: "Construisez Le marché (Bâtiments civils) pour troquer vos ressources." })
]),
el("div", { id: "market-locked-banner", className: "logistics-summary" }, [
el("span", { style: "color:#f87171;font-weight:bold;", text: "Le marché n'est pas encore construit ! Rendez-vous dans Bâtiments civils pour bâtir Le marché (Niv. 1)." })
]),
el("div", { id: "market-panel", className: "modal-box hidden", style: "max-width:650px;margin:0 auto;" }, [
el("p", { className: "modal-subtitle", text: "Taux de base : 1 Eau = 1 Nourriture = 1/3 Métaux = 1/5 Carburant = 1/7 Métaux rares (Eau <-> Nourriture : 75%)." }),
el("p", { id: "market-tax-display", style: "color:#fbbf24;font-weight:bold;margin-bottom:12px;" }),
el("div", { className: "form-group" }, [
el("label", { text: "Ressource que vous cédez :" }),
el("select", { id: "market-sell-res", onchange: function() { recalculerMarche(); } }, [
opt("eau", "Eau (Valeur 1)"),
opt("nourriture", "Nourriture (Valeur 1)"),
opt("metaux", "Métaux (Valeur 3)"),
opt("carburant", "Carburant (Valeur 5)"),
opt("metauxRares", "Métaux rares (Valeur 7)")
])
]),
el("div", { className: "form-group" }, [
el("label", { text: "Quantité à céder :" }),
el("input", { type: "number", id: "market-sell-qty", min: "1", value: "100", oninput: function() { recalculerMarche(); } })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Ressource que vous souhaitez recevoir :" }),
el("select", { id: "market-buy-res", onchange: function() { recalculerMarche(); } }, [
opt("metaux", "Métaux (Valeur 3)"),
opt("eau", "Eau (Valeur 1)"),
opt("nourriture", "Nourriture (Valeur 1)"),
opt("carburant", "Carburant (Valeur 5)"),
opt("metauxRares", "Métaux rares (Valeur 7)")
])
]),
el("div", { id: "market-preview-box", className: "logistics-summary" }),
el("button", { type: "button", className: "start-game-btn", text: "Valider l'échange au Marché", onclick: function() { executerEchangeMarche(); } })
])
]);
const secCarte = el("section", { id: "carte", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Carte d'Europe" }),
el("div", { className: "map-selectors" }, [
el("label", { text: "Pays : " }),
el("select", { id: "select-pays", onchange: function() { onPaysChange(); } }),
el("label", { text: " Ville : " }),
el("select", { id: "select-ville", onchange: function() { updateMap(); } })
])
]),
el("table", { className: "galaxy-table" }, [
el("thead", {}, [
el("tr", {}, [
el("th", { text: "Quartier" }),
el("th", { text: "État" }),
el("th", { text: "Nom du Camp" }),
el("th", { text: "Joueur" }),
el("th", { text: "Bande" }),
el("th", { text: "Actions" })
])
]),
el("tbody", { id: "quartiers-list" })
])
]);
const secCourrier = el("section", { id: "courrier", className: "game-section" }, [
el("div", { className: "section-header" }, [
el("h2", { text: "Centre de Communications & Rapports" }),
el("button", { type: "button", className: "random-btn", text: "Tout marquer comme lu", onclick: function() { marquerToutCourrierLu(); } })
]),
el("div", { className: "auth-tabs", style: "max-width:650px;margin-bottom:14px;" }, [
el("button", { type: "button", id: "mtab-rapports", className: "auth-tab active", text: "Rapports (Combats / Espionnage)", onclick: function() { switchMailTab("rapports"); } }),
el("button", { type: "button", id: "mtab-joueurs", className: "auth-tab", text: "Messages & Échanges", onclick: function() { switchMailTab("joueurs"); } }),
el("button", { type: "button", id: "mtab-ecrire", className: "auth-tab", text: "Nouvel envoi", onclick: function() { switchMailTab("ecrire"); } })
]),
el("div", { id: "mpanel-rapports" }),
el("div", { id: "mpanel-joueurs", className: "hidden" }),
el("div", { id: "mpanel-ecrire", className: "modal-box hidden", style: "max-width:650px;" }, [
el("div", { className: "form-group" }, [
el("label", { text: "Destinataire (Survivant) :" }),
el("select", { id: "mail-to-select", onchange: function() { recalculerApercuTrocJoueur(); } })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Type d'envoi :" }),
el("select", { id: "mail-type-select", onchange: function() { onMailTypeChange(); } }, [
opt("message", "Message radio simple"),
opt("echange", "Proposition d'échange de ressources (Taxe 5% Bande / 10% Hors Bande)"),
opt("invite_bande", "Invitation à rejoindre ma Bande")
])
]),
el("div", { id: "mail-trade-fields", className: "hidden", style: "background:#141210;border:1px solid #44403c;padding:10px;border-radius:6px;margin-bottom:10px;" }, [
el("p", { id: "mail-trade-tax-preview", style: "color:#fbbf24;font-size:0.88rem;font-weight:bold;margin-bottom:8px;" }),
el("div", { className: "form-group" }, [
el("label", { text: "Ressource que VOUS donnez :" }),
el("select", { id: "mail-trade-give-res", onchange: function() { recalculerApercuTrocJoueur(); } }, [
opt("nourriture", "Nourriture"), opt("eau", "Eau"), opt("metaux", "Métaux"), opt("carburant", "Carburant"), opt("metauxRares", "Métaux rares")
])
]),
el("div", { className: "form-group" }, [
el("label", { text: "Quantité que vous donnez :" }),
el("input", { type: "number", id: "mail-trade-give-qty", min: "1", value: "100", oninput: function() { recalculerApercuTrocJoueur(); } })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Ressource que VOUS demandez en échange :" }),
el("select", { id: "mail-trade-want-res", onchange: function() { recalculerApercuTrocJoueur(); } }, [
opt("metaux", "Métaux"), opt("nourriture", "Nourriture"), opt("eau", "Eau"), opt("carburant", "Carburant"), opt("metauxRares", "Métaux rares")
])
]),
el("div", { className: "form-group" }, [
el("label", { text: "Quantité demandée :" }),
el("input", { type: "number", id: "mail-trade-want-qty", min: "1", value: "100", oninput: function() { recalculerApercuTrocJoueur(); } })
])
]),
el("div", { id: "mail-invite-fields", className: "hidden", style: "background:#141210;border:1px solid #44403c;padding:10px;border-radius:6px;margin-bottom:10px;" }, [
el("p", { id: "mail-invite-info", style: "color:#86efac;font-size:0.9rem;" })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Sujet :" }),
el("input", { type: "text", id: "mail-subject-input", placeholder: "Objet du message ou de l'échange" })
]),
el("div", { className: "form-group" }, [
el("label", { text: "Message :" }),
el("textarea", { id: "mail-body-input", rows: "4", style: "width:100%;padding:8px;background:#1c1917;color:#fff;border:1px solid #57534e;border-radius:6px;", placeholder: "Écrivez votre message ici..." })
]),
el("button", { type: "button", className: "start-game-btn", text: "Envoyer", onclick: function() { envoyerMessageJoueur(); } })
])
]);
const secCommandement = el("section", {
id: "poste-commandement",
className: "game-section",
style: "background-image: linear-gradient(rgba(12, 10, 9, 0.80), rgba(12, 10, 9, 0.88)), url('assets/images/poste_commandement.png'); background-size: cover; background-position: center; background-attachment: fixed; border-radius: 12px; padding: 18px;"
}, [
el("div", { className: "section-header", style: "background:rgba(28,25,23,0.85);padding:12px 16px;border-radius:8px;border:1px solid #57534e;margin-bottom:14px;" }, [
el("h2", { text: "📡 Poste de commandement & Renseignements Tactiques" }),
el("p", { text: "Vue stratégique globale, espionnage, liste WANTED, statistiques 7 jours et convois inter-quartiers" })
]),
el("div", { style: "background:rgba(20,18,16,0.85);padding:12px 16px;border-radius:8px;border-left:4px solid #f59e0b;margin-bottom:16px;" }, [
el("h3", { style: "color:#fbbf24;margin:0 0 4px 0;", text: "« Ici Radio-Brouette : si ça roule pas, on pousse ; si ça pèse trop lourd, on laisse les tomates ! »" }),
el("p", { style: "color:#e7e5e4;margin:0;font-size:0.9rem;", text: "Supervisez l'ensemble de vos quartiers, vos capacités d'infiltration, vos rivaux PvP et vos convois logistiques." })
]),
el("div", { id: "commandement-dynamic-root" })
]);
const secBande = el("section", { id: "bande", className: "game-section" }, [
el("div", { id: "bande-dynamic-root" })
]);
const secClassement = el("section", { id: "classement", className: "game-section" }, [
el("div", { id: "classement-dynamic-root" })
]);
// Bannière publicitaire horizontale discrète tout en bas du contenu défilant du jeu
const gameFooterAd = el("div", { id: "ad-game-footer", className: "ad-footer-banner ad-empty" }, [
el("span", { className: "ad-label-tag", text: "Publicité — Soutient l'hébergement gratuit du jeu" }),
el("div", { id: "ad-slot-game-728x90" })
]);
const contentArea = el("main", { id: "content-area" }, [secVue, secCiv, secMil, secDef, secRech, secArmee, secCommandement, secMarche, secCarte, secCourrier, secBande, secClassement, gameFooterAd]);
const mainContainer = el("div", { id: "main-container" }, [sidebar, contentArea]);
root.appendChild(landingPage);
root.appendChild(creationModal);
root.appendChild(combatModal);
root.appendChild(moveModal);
root.appendChild(travelDetailModal);
root.appendChild(adminModal);
root.appendChild(topBar);
root.appendChild(mainContainer);
injecterPubAdSense("ad-slot-landing-728x90", "ad-landing-footer", "4828847279", 728, 90);
injecterPubAdSense("ad-slot-left-160x600", "ad-rail-left", "3424229241", 160, 600);
injecterPubAdSense("ad-slot-right-160x600", "ad-rail-right", "3424229241", 160, 600);
try {
const savedCreds = JSON.parse(localStorage.getItem("survie2100_remember_creds") || "null");
if (savedCreds && savedCreds.email) {
const inpEmail = document.getElementById("login-email");
const inpPass = document.getElementById("login-pass");
const chkRem = document.getElementById("login-remember");
if (inpEmail) inpEmail.value = savedCreds.email;
if (inpPass && savedCreds.pass) inpPass.value = savedCreds.pass;
if (chkRem) chkRem.checked = true;
}
} catch (e) {}
})();