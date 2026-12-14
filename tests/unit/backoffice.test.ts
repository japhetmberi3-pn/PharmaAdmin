import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { action, fcfa, months } from "@/lib/format";
import { homeFor, NAV, navFor, OFFICINE_NAV, officineAllowed, officineFrom, officineHome } from "@/lib/nav";
import { generatePassword } from "@/lib/password";

describe("menu du back-office", () => {
  it("l’adresse la plus précise l’emporte", () => {
    assert.equal(navFor("/admin/pharmacies/inscription")?.label, "Inscrire une pharmacie");
    assert.equal(navFor("/admin/pharmacies/12")?.label, "Pharmacies");
    assert.equal(navFor("/admin/inconnu"), undefined);
  });

  it("chaque module de la plateforme a une adresse unique", () => {
    const hrefs = NAV.map((n) => n.href);
    assert.equal(new Set(hrefs).size, hrefs.length);
    assert.ok(hrefs.every((h) => h.startsWith("/admin/")));
  });

  it("l’assistance s’appelle PharmaConnect, plus MUZAYA", () => {
    assert.ok(OFFICINE_NAV.some((n) => n.label === "Assistance PharmaConnect"));
    assert.ok(!OFFICINE_NAV.some((n) => n.label.includes("MUZAYA")));
  });
});

describe("espace d’une officine", () => {
  it("lit la pharmacie et le module depuis l’adresse", () => {
    assert.deepEqual(officineFrom("/admin/officine/12/stock"), { shopId: 12, path: "stock" });
    assert.deepEqual(officineFrom("/admin/officine/7"), { shopId: 7, path: "dashboard" });
    assert.equal(officineFrom("/admin/pharmacies/7"), null);
  });

  it("n’affiche que les modules permis", () => {
    const cash = OFFICINE_NAV.find((n) => n.path === "cash")!;
    assert.equal(officineAllowed(cash, ["officine.finance.view"]), true); // comptable : consultation
    assert.equal(officineAllowed(cash, ["officine.orders.view"]), false); // préparateur
    const team = OFFICINE_NAV.find((n) => n.path === "team")!;
    assert.equal(officineAllowed(team, ["officine.sales.sell"]), false); // caissier
  });

  it("ouvre le premier module autorisé", () => {
    assert.equal(officineHome(3, ["officine.sales.sell"]), "/admin/officine/3/cash");
    assert.equal(officineHome(3, []), "/admin/officine/3/orders");
  });

  it("page d’accueil selon le profil", () => {
    assert.equal(homeFor({ platform: true, permissions: ["dashboard.view"], pharmacies: [] }), "/admin/dashboard");
    assert.equal(homeFor({ platform: false, permissions: [], pharmacies: [{ id: 5, permissions: ["officine.stock.view"] }] }), "/admin/officine/5/stock");
    assert.equal(homeFor({ platform: false, permissions: [], pharmacies: [] }), "/admin/account");
  });
});

describe("formats et mots de passe", () => {
  it("montants en FCFA", () => {
    assert.equal(fcfa(41300), "41 300 FCFA");
    assert.equal(fcfa(null), "—");
    assert.equal(months(12), "an");
    assert.equal(months(3), "3 mois");
  });

  it("libellés du journal, dont l’inscription d’une pharmacie", () => {
    assert.equal(action("pharmacy.created"), "Pharmacie inscrite par PharmaConnect");
    assert.equal(action("action.inconnue"), "action.inconnue");
  });

  it("mot de passe provisoire robuste et sans caractères ambigus", () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword();
      assert.equal(p.length, 14);
      assert.match(p, /[A-Za-z]/);
      assert.match(p, /\d/);
      assert.doesNotMatch(p, /[0O1lI]/);
    }
    assert.notEqual(generatePassword(), generatePassword());
  });
});
