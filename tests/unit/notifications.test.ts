import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { badgeCount, deviceLabel, notifLink, urlBase64ToUint8Array } from "@/lib/push";
import { NAV } from "@/lib/nav";

describe("notifications du back-office", () => {
  it("n’ouvre que des pages du back-office", () => {
    assert.equal(notifLink("/admin/support?ticket=3"), "/admin/support?ticket=3");
    for (const bad of ["//pirate.com", "/\\pirate.com", "https://pirate.com", "javascript:alert(1)", "", null, undefined]) {
      assert.equal(notifLink(bad as string | null | undefined), null, String(bad));
    }
  });

  it("compteur de la cloche plafonné à 9+", () => {
    assert.equal(badgeCount(3), "3");
    assert.equal(badgeCount(9), "9");
    assert.equal(badgeCount(42), "9+");
  });

  it("clé du serveur décodée (base64url)", () => {
    assert.deepEqual([...urlBase64ToUint8Array("AQID_-8")], [1, 2, 3, 255, 239]);
  });

  it("nom lisible de l’appareil", () => {
    assert.equal(deviceLabel("Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/131.0 Mobile Safari/537.36"), "Chrome sur Android");
    assert.equal(deviceLabel("Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36 Edg/131.0"), "Edge sur Windows");
    assert.equal(deviceLabel("inconnu"), "Navigateur");
  });

  it("la page personnelle n’est pas un module soumis à permission", () => {
    assert.equal(NAV.some((i) => i.href.startsWith("/admin/mes-notifications")), false);
    assert.ok(NAV.some((i) => i.href === "/admin/notifications"), "le module d’annonces garde son adresse");
  });
});
