import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { OFFICINE_NAV, officineAllowed } from "@/lib/nav";
import { cleanLines, draftTotal, leftToPay, remaining } from "@/lib/purchasing";

describe("achats de l’officine", () => {
  it("total d’une commande en cours de saisie (lignes incomplètes ignorées)", () => {
    assert.equal(draftTotal([{ product_id: "1", quantity: "10", unit_cost: "900" }, { product_id: "2", quantity: "", unit_cost: "50" }, { product_id: "3", quantity: "2", unit_cost: "abc" }]), 9000);
    assert.equal(draftTotal([]), 0);
  });

  it("lignes envoyées : produit choisi, quantité ≥ 1, doublons regroupés", () => {
    assert.deepEqual(
      cleanLines([
        { product_id: "1", quantity: "5", unit_cost: "100" },
        { product_id: "", quantity: "3", unit_cost: "1" },
        { product_id: "2", quantity: "0", unit_cost: "1" },
        { product_id: "1", quantity: "2", unit_cost: "999" },
      ]),
      [{ product_id: 1, quantity: 7, unit_cost: 100 }],
    );
  });

  it("reste à recevoir et reste à payer jamais négatifs", () => {
    assert.equal(remaining({ quantity: 20, received_quantity: 5 }), 15);
    assert.equal(remaining({ quantity: 20, received_quantity: 25 }), 0);
    assert.equal(leftToPay({ amount: 90000, paid_amount: 40000 }), 50000);
    assert.equal(leftToPay({ amount: 100, paid_amount: 100 }), 0);
  });

  it("le menu « Achats » suit la permission d’officine", () => {
    const item = OFFICINE_NAV.find((n) => n.path === "purchases")!;
    assert.ok(item);
    assert.equal(officineAllowed(item, ["officine.purchases.view"]), true);
    assert.equal(officineAllowed(item, ["officine.sales.sell"]), false);
  });
});
