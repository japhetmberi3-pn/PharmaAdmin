/* Back-office PharmaConnect — service worker des notifications sur l'appareil (Web Push).
 * Le serveur envoie {title, body, url, tag} chiffré ; le navigateur le déchiffre
 * et l'affiche ici comme une notification système, même site fermé. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/* Hors connexion : aucune donnée du back-office n'est gardée sur l'appareil (stocks, caisse,
 * comptabilité doivent toujours être à jour). Une page qui ne charge pas faute de réseau
 * affiche simplement une explication et se recharge seule au retour de la connexion. */
const OFFLINE_HTML = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hors connexion — PharmaConnect Admin</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f5f7;color:#111827;font:15px/1.5 system-ui,sans-serif}
main{max-width:420px;margin:24px;padding:32px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;text-align:center}
h1{font-size:20px;margin:12px 0 8px}p{color:#6b7280;margin:0 0 20px}
a{display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600}</style></head>
<body><main><div style="font-size:34px">📡</div><h1>Vous êtes hors connexion</h1>
<p>Le back-office a besoin d'Internet pour afficher des stocks, des commandes et une caisse toujours à jour. La page se recharge toute seule au retour de la connexion.</p>
<a href="">Réessayer</a></main>
<script>addEventListener("online",function(){location.reload()})</script></body></html>`;

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } })),
  );
});

/** N'ouvre que des pages du site (jamais un lien externe reçu dans un message). */
function safeUrl(url) {
  return typeof url === "string" && /^\/(?![\/\\])/.test(url) ? url : "/admin/mes-notifications";
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Back-office PharmaConnect";
  const url = safeUrl(data.url);

  event.waitUntil(
    (async () => {
      // Prévient les onglets ouverts : compteurs et bandeau « en direct ».
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      tabs.forEach((tab) => tab.postMessage({ type: "bo:push", title, body: data.body || "", url }));
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icon-192.png",
        badge: "/badge-72.png",
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url },
        lang: "fr",
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const tab of tabs) {
        if (new URL(tab.url).origin === self.location.origin && "focus" in tab) {
          await tab.focus();
          if ("navigate" in tab) await tab.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
