"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Ban, Check, FileDown, Lock, Minus, Plus, Printer, ScanBarcode, Trash2, Unlock } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { useToast } from "@/components/Toast";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, Pagination, Select, Stat, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { CashSession, CashState, DayReport, downloadPdf, openPdf, PosProduct, Sale, SALE_STATUS, today } from "@/lib/cash";
import { date, fcfa, num } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Paginated } from "@/lib/types";

type Perms = { sell: boolean; manage: boolean; cancel: boolean; view: boolean };
type Line = { product: PosProduct; quantity: number };

const time = (v: string) => new Date(v).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/**
 * Caisse de l'officine : vente au comptoir, encaissement, reçu, ouverture et fermeture de caisse, rapport du jour.
 * `base` = préfixe de l'API (/officine/{shop}/cash). Les droits affichés ici sont revérifiés par le serveur.
 */
export function CashRegister({ base, perms }: { base: string; perms: Perms }) {
  const state = useApi<CashState>(base);
  type Tab = "sell" | "sales" | "session" | "report";
  const tabs: [Tab, string][] = [];
  if (perms.sell) tabs.push(["sell", "Vente"]);
  if (perms.sell || perms.view) tabs.push(["sales", "Ventes"]);
  tabs.push(["session", "Caisse"]);
  if (perms.sell || perms.view) tabs.push(["report", "Rapport du jour"]);
  const [tab, setTab] = useState<Tab>(tabs[0][0]);

  if (state.isPending) return <Loading />;
  if (state.error || !state.data) return <Alert>{errorMessage(state.error)}</Alert>;
  const { session, shop } = state.data;

  return (
    <>
      <SessionBar session={session} />
      {!shop.active && <Alert>Cette pharmacie est suspendue : la caisse est indisponible.</Alert>}
      {!session && shop.active && (perms.manage ? <OpenForm base={base} /> : perms.sell && <Alert tone="info">La caisse est fermée. Demandez au titulaire ou à un caissier de l’ouvrir.</Alert>)}
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === "sell" && (session ? <Pos base={base} state={state.data} /> : <Card><Empty title="Caisse fermée">Ouvrez la caisse pour enregistrer des ventes.</Empty></Card>)}
      {tab === "sales" && <Sales base={base} canCancel={perms.cancel} />}
      {tab === "session" && <SessionTab base={base} session={session} manage={perms.manage} />}
      {tab === "report" && <Report base={base} />}
    </>
  );
}

function SessionBar({ session }: { session: CashSession | null }) {
  return (
    <div className={`panel mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2.5 text-[13px] ${session ? "" : "bg-chip"}`}>
      <span className="flex items-center gap-1.5 font-semibold">
        {session ? <Unlock size={15} className="text-brand" /> : <Lock size={15} className="text-muted" />}
        {session ? "Caisse ouverte" : "Caisse fermée"}
      </span>
      {session && (
        <>
          <span className="text-muted">depuis {time(session.opened_at)} · {session.opened_by}</span>
          <span>{num(session.sales_count)} vente(s) · <strong className="tabular-nums">{fcfa(session.sales_total)}</strong></span>
          <span className="text-muted">Espèces attendues : <strong className="text-ink tabular-nums">{fcfa(session.expected_cash)}</strong></span>
        </>
      )}
    </div>
  );
}

function OpenForm({ base }: { base: string }) {
  const [float, setFloat] = useState("");
  const [note, setNote] = useState("");
  const act = useAction<{ opening_float: number; note: string }>("post", `${base}/open`);
  const errors = fieldErrors(act.error);

  return (
    <Card title="Ouvrir la caisse" className="mb-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate({ opening_float: Number(float || 0), note });
        }}
      >
        <div className="w-48">
          <Field label="Fond de caisse (FCFA)" error={errors.opening_float} hint="Espèces présentes dans le tiroir.">
            <input className="input tabular-nums" inputMode="numeric" value={float} onChange={(e) => setFloat(e.target.value.replace(/\D/g, ""))} placeholder="0" />
          </Field>
        </div>
        <div className="min-w-56 flex-1">
          <Field label="Note (facultatif)" error={errors.note}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
          </Field>
        </div>
        <button type="submit" className="btn btn-primary mb-5" disabled={act.isPending}>
          <Unlock size={15} /> Ouvrir la caisse
        </button>
      </form>
      {act.error && !Object.keys(errors).length && <Alert>{errorMessage(act.error)}</Alert>}
      {errors.session && <Alert>{errors.session}</Alert>}
    </Card>
  );
}

/* ---------- Vente ---------- */

function Pos({ base, state }: { base: string; state: CashState }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [method, setMethod] = useState("cash");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [prescription, setPrescription] = useState({ checked: false, ref: "" });
  const [done, setDone] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const search = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);
  const results = useApi<PosProduct[]>(`${base}/products`, { q: debounced });

  const total = cart.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const needsPrescription = cart.some((l) => l.product.prescription_required);
  const m = state.methods.find((x) => x.value === method);
  const cash = Number(received || 0);
  const change = method === "cash" && received !== "" ? cash - total : null;
  const errors = fieldErrors(error);

  const add = (p: PosProduct) => {
    setError(null);
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id);
      if (i === -1) return p.stock > 0 ? [...c, { product: p, quantity: 1 }] : c;
      return c.map((l, j) => (j === i ? { ...l, quantity: Math.min(l.quantity + 1, p.stock) } : l));
    });
    setQ("");
    search.current?.focus();
  };
  const setQty = (id: number, qty: number) => setCart((c) => c.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, Math.min(qty || 1, l.product.stock)) } : l)));
  const reset = () => {
    setCart([]);
    setReceived("");
    setReference("");
    setCustomer({ name: "", phone: "" });
    setPrescription({ checked: false, ref: "" });
    setMethod("cash");
    setError(null);
    search.current?.focus();
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string; sale: Sale }>(`${base}/sales`, {
        items: cart.map((l) => ({ product_id: l.product.id, quantity: l.quantity })),
        payment_method: method,
        amount_received: method === "cash" && received !== "" ? cash : undefined,
        payment_reference: reference || undefined,
        customer_name: customer.name || undefined,
        customer_phone: customer.phone || undefined,
        prescription_checked: needsPrescription ? prescription.checked : undefined,
        prescription_ref: needsPrescription ? prescription.ref || undefined : undefined,
      });
      setDone(res.data.sale);
      toast(res.data.message);
      reset();
      queryClient.invalidateQueries();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  // Douchette : le code-barres est tapé puis « Entrée » → ajout direct si un seul produit correspond.
  const onEnter = () => {
    const list = results.data ?? [];
    const exact = list.find((p) => p.barcode && p.barcode === q.trim());
    if (exact) add(exact);
    else if (list.length === 1) add(list[0]);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Card padded={false}>
        <div className="border-b border-line p-3">
          <div className="relative">
            <ScanBarcode size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              ref={search}
              autoFocus
              className="input pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onEnter())}
              placeholder="Nom, DCI ou code-barres (douchette)…"
              aria-label="Rechercher un produit"
            />
          </div>
        </div>
        {results.isPending ? (
          <Loading />
        ) : !results.data?.length ? (
          <Empty title="Aucun produit">{debounced ? "Aucun produit de l’officine ne correspond." : "Le catalogue de l’officine est vide."}</Empty>
        ) : (
          <Table head={["Produit", "Stock", "Prix", ""]} busy={results.isFetching}>
            {results.data.map((p) => (
              <tr key={p.id} className={p.stock > 0 ? "cursor-pointer" : "opacity-50"} onClick={() => add(p)}>
                <td className="td">
                  <span className="font-medium">{p.name}</span>
                  {p.prescription_required && <span className="ml-1.5"><Badge tone="amber">Ordonnance</Badge></span>}
                  <div className="text-xs text-muted">{[p.dci, p.dosage, p.form].filter(Boolean).join(" · ") || p.barcode || "—"}</div>
                </td>
                <td className="td tabular-nums">{p.stock > 0 ? p.stock : <Badge tone="red">Rupture</Badge>}</td>
                <td className="td tabular-nums whitespace-nowrap">{fcfa(p.price)}</td>
                <td className="td text-right">
                  <button type="button" className="btn btn-secondary h-8 px-2.5" disabled={p.stock <= 0} aria-label={`Ajouter ${p.name}`}>
                    <Plus size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title={`Panier${cart.length ? ` · ${cart.reduce((s, l) => s + l.quantity, 0)} article(s)` : ""}`} actions={cart.length > 0 && <button type="button" className="btn btn-ghost h-8" onClick={reset}>Vider</button>}>
        {cart.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">Cliquez sur un produit ou scannez son code-barres.</p>
        ) : (
          <ul className="-mt-1 divide-y divide-line">
            {cart.map((l) => (
              <li key={l.product.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{l.product.name}</p>
                  <p className="text-xs text-muted tabular-nums">{fcfa(l.product.price)} · stock {l.product.stock}</p>
                </div>
                <div className="flex items-center">
                  <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => setQty(l.product.id, l.quantity - 1)} aria-label="Moins"><Minus size={14} /></button>
                  <input className="input h-8 w-12 px-1 text-center tabular-nums" inputMode="numeric" value={l.quantity} onChange={(e) => setQty(l.product.id, Number(e.target.value.replace(/\D/g, "")))} aria-label="Quantité" />
                  <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => setQty(l.product.id, l.quantity + 1)} aria-label="Plus"><Plus size={14} /></button>
                </div>
                <span className="w-24 text-right text-[13px] font-medium tabular-nums">{fcfa(l.product.price * l.quantity)}</span>
                <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => setCart((c) => c.filter((x) => x.product.id !== l.product.id))} aria-label="Retirer"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
          <span className="eyebrow">Total</span>
          <span className="text-2xl font-semibold tabular-nums">{fcfa(total)}</span>
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <span className="label">Paiement</span>
            <div className="grid grid-cols-3 gap-1.5">
              {state.methods.map((x) => (
                <button key={x.value} type="button" className={`btn h-8 px-2 text-xs ${method === x.value ? "btn-primary" : "btn-secondary"}`} onClick={() => setMethod(x.value)}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
          {method === "cash" && (
            <Field label="Montant reçu (FCFA)" error={errors.amount_received} hint={change !== null && change >= 0 ? <span className="text-sm font-semibold text-ink">Monnaie à rendre : {fcfa(change)}</span> : "Laissez vide si le client donne le montant exact."}>
              <input className="input tabular-nums" inputMode="numeric" value={received} onChange={(e) => setReceived(e.target.value.replace(/\D/g, ""))} placeholder={String(total)} />
            </Field>
          )}
          {method === "cash" && total > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {[...new Set([total, Math.ceil(total / 1000) * 1000, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000])].map((v) => (
                <button key={v} type="button" className="btn btn-secondary h-7 px-2 text-xs tabular-nums" onClick={() => setReceived(String(v))}>
                  {fcfa(v)}
                </button>
              ))}
            </div>
          )}
          {method !== "cash" && (
            <Field label={`Référence de la transaction${m?.needs_reference ? "" : " (facultatif)"}`} error={errors.payment_reference}>
              <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} />
            </Field>
          )}
          {needsPrescription && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
              <label className="flex items-start gap-2 text-[13px]">
                <input type="checkbox" className="mt-0.5" checked={prescription.checked} onChange={(e) => setPrescription((p) => ({ ...p, checked: e.target.checked }))} />
                <span>J’ai vérifié l’ordonnance (produit soumis à prescription).</span>
              </label>
              <input className="input mt-2" value={prescription.ref} onChange={(e) => setPrescription((p) => ({ ...p, ref: e.target.value }))} placeholder="N° ou référence de l’ordonnance (facultatif)" maxLength={80} />
              {errors.prescription_checked && <p className="mt-1 text-xs text-red-700">{errors.prescription_checked}</p>}
            </div>
          )}
          <details className="text-[13px]">
            <summary className="cursor-pointer text-muted">Client (facultatif)</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input className="input" value={customer.name} onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value }))} placeholder="Nom" maxLength={120} />
              <input className="input" value={customer.phone} onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))} placeholder="Téléphone" maxLength={30} />
            </div>
            {errors.customer_phone && <p className="mt-1 text-xs text-red-700">{errors.customer_phone}</p>}
          </details>
          {error != null && (errors.items || errors.session || !Object.keys(errors).length) ? <Alert>{errors.items ?? errors.session ?? errorMessage(error)}</Alert> : null}
          <button type="button" className="btn btn-primary h-11 w-full text-[15px]" disabled={!cart.length || busy || (change !== null && change < 0)} onClick={submit}>
            <Check size={17} /> {busy ? "Encaissement…" : `Encaisser ${fcfa(total)}`}
          </button>
        </div>
      </Card>

      {done && <SaleDone base={base} sale={done} onClose={() => { setDone(null); search.current?.focus(); }} />}
    </div>
  );
}

function SaleDone({ base, sale, onClose }: { base: string; sale: Sale; onClose: () => void }) {
  const toast = useToast();
  return (
    <Modal title={`Vente ${sale.number} enregistrée`} onClose={onClose}>
      <div className="space-y-1 text-center">
        <p className="text-3xl font-semibold tabular-nums">{fcfa(sale.total)}</p>
        <p className="text-[13px] text-muted">{sale.payment_label}{sale.payment_reference ? ` · réf. ${sale.payment_reference}` : ""}</p>
        {sale.payment_method === "cash" && sale.amount_received !== null && (
          <p className="pt-2 text-lg">Monnaie à rendre : <strong className="tabular-nums">{fcfa(sale.change_given)}</strong></p>
        )}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => openPdf(`${base}/sales/${sale.id}/receipt`).catch((e) => toast(errorMessage(e)))}>
          <Printer size={15} /> Imprimer le reçu
        </button>
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          Nouvelle vente
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Ventes ---------- */

function Sales({ base, canCancel }: { base: string; canCancel: boolean }) {
  const { filters, set, setPage } = useFilters({ date: today(), status: "", q: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Sale>>(`${base}/sales`, filters);
  const [open, setOpen] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState<Sale | null>(null);
  const cancel = useAction<{ reason: string }>("post", `${base}/sales/${cancelling?.id}/cancel`);
  const toast = useToast();

  return (
    <>
      <Toolbar>
        <input type="date" className="input w-40" value={filters.date} max={today()} onChange={(e) => set("date", e.target.value || today())} aria-label="Jour" />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Toutes"], ["completed", "Payées"], ["cancelled", "Annulées"]]} />
        <input className="input w-56" value={filters.q} onChange={(e) => set("q", e.target.value)} placeholder="N° de vente ou client" />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5"><Alert>{errorMessage(error)}</Alert></div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucune vente">Aucune vente au comptoir ce jour-là.</Empty>
        ) : (
          <>
            <Table head={["N°", "Heure", "Articles", "Total", "Paiement", "Vendeur", "Statut", ""]} busy={isFetching}>
              {data.data.map((s) => (
                <tr key={s.id} className="cursor-pointer" onClick={() => setOpen(s)}>
                  <td className="td font-medium tabular-nums">{s.number}</td>
                  <td className="td tabular-nums">{time(s.created_at)}</td>
                  <td className="td tabular-nums">{s.items_count}</td>
                  <td className="td font-medium tabular-nums whitespace-nowrap">{fcfa(s.total)}</td>
                  <td className="td">{s.payment_label}</td>
                  <td className="td">{s.seller_name}</td>
                  <td className="td"><StatusBadge map={SALE_STATUS} value={s.status} /></td>
                  <td className="td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="btn btn-ghost h-8 px-2" onClick={() => openPdf(`${base}/sales/${s.id}/receipt`).catch((e) => toast(errorMessage(e)))} aria-label="Reçu"><Printer size={15} /></button>
                    {canCancel && s.status === "completed" && (
                      <button type="button" className="btn btn-ghost h-8 px-2 text-red-700" onClick={() => setCancelling(s)} aria-label="Annuler"><Ban size={15} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
      {open && <SaleDetail base={base} sale={open} onClose={() => setOpen(null)} />}
      {cancelling && (
        <ReasonDialog
          title={`Annuler la vente ${cancelling.number}`}
          description={<>Le montant de {fcfa(cancelling.total)} sort des recettes et les produits reviennent en stock. Possible seulement tant que la caisse de cette vente est ouverte.</>}
          confirmLabel="Annuler la vente"
          danger
          onConfirm={(reason) => cancel.mutateAsync({ reason })}
          onClose={() => setCancelling(null)}
        />
      )}
    </>
  );
}

function SaleDetail({ base, sale, onClose }: { base: string; sale: Sale; onClose: () => void }) {
  const toast = useToast();
  return (
    <Modal title={`Vente ${sale.number}`} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <StatusBadge map={SALE_STATUS} value={sale.status} /> {date(sale.created_at, true)} · {sale.seller_name}
      </div>
      <Table head={["Produit", "Qté", "Prix", "Total"]}>
        {(sale.items ?? []).map((i, k) => (
          <tr key={k}>
            <td className="td">{i.name}</td>
            <td className="td tabular-nums">{i.quantity}</td>
            <td className="td tabular-nums whitespace-nowrap">{fcfa(i.unit_price)}</td>
            <td className="td tabular-nums whitespace-nowrap">{fcfa(i.line_total)}</td>
          </tr>
        ))}
      </Table>
      <dl className="mt-4 grid grid-cols-[150px_1fr] gap-y-1.5 text-[13px]">
        <dt className="text-muted">Total</dt><dd className="font-semibold tabular-nums">{fcfa(sale.total)}</dd>
        <dt className="text-muted">Paiement</dt><dd>{sale.payment_label}{sale.payment_reference ? ` · réf. ${sale.payment_reference}` : ""}</dd>
        {sale.amount_received !== null && (<><dt className="text-muted">Reçu / rendu</dt><dd className="tabular-nums">{fcfa(sale.amount_received)} / {fcfa(sale.change_given)}</dd></>)}
        {sale.customer_name && (<><dt className="text-muted">Client</dt><dd>{sale.customer_name}{sale.customer_phone ? ` · ${sale.customer_phone}` : ""}</dd></>)}
        {sale.prescription_checked && (<><dt className="text-muted">Ordonnance</dt><dd>Vérifiée{sale.prescription_ref ? ` · ${sale.prescription_ref}` : ""}</dd></>)}
        {sale.status === "cancelled" && (<><dt className="text-muted">Annulation</dt><dd>{date(sale.cancelled_at, true)} · {sale.cancelled_by} · {sale.cancel_reason}</dd></>)}
      </dl>
      <div className="mt-5 flex justify-end">
        <button type="button" className="btn btn-secondary" onClick={() => openPdf(`${base}/sales/${sale.id}/receipt`).catch((e) => toast(errorMessage(e)))}>
          <Printer size={15} /> Reçu
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Caisse (session) ---------- */

function SessionTab({ base, session, manage }: { base: string; session: CashSession | null; manage: boolean }) {
  const [movement, setMovement] = useState<"in" | "out" | null>(null);
  const [closing, setClosing] = useState(false);

  return (
    <div className="space-y-4">
      {session ? (
        <Card
          title="Caisse en cours"
          actions={
            manage && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setMovement("in")}><ArrowDownToLine size={15} /> Entrée d’espèces</button>
                <button type="button" className="btn btn-secondary" onClick={() => setMovement("out")}><ArrowUpFromLine size={15} /> Sortie d’espèces</button>
                <button type="button" className="btn btn-primary" onClick={() => setClosing(true)}><Lock size={15} /> Fermer la caisse</button>
              </div>
            )
          }
        >
          <SessionSummary session={session} />
        </Card>
      ) : (
        <Card><Empty title="Aucune caisse ouverte">{manage ? "Ouvrez la caisse avec le formulaire ci-dessus." : "La caisse est fermée."}</Empty></Card>
      )}
      <SessionHistory base={base} />
      {movement && <MovementForm base={base} type={movement} onClose={() => setMovement(null)} />}
      {closing && session && <CloseForm base={base} session={session} onClose={() => setClosing(false)} />}
    </div>
  );
}

function SessionSummary({ session: s }: { session: CashSession }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Fond de caisse" value={fcfa(s.opening_float)} hint={`${s.opened_by} · ${date(s.opened_at, true)}`} />
        <Stat label="Ventes" value={fcfa(s.sales_total)} hint={`${num(s.sales_count)} vente(s)${s.cancelled_count ? ` · ${s.cancelled_count} annulée(s)` : ""}`} />
        <Stat label="Espèces attendues" value={fcfa(s.expected_cash)} hint="Fond + espèces + entrées − sorties" />
        {s.open ? <Stat label="Statut" value="Ouverte" /> : <Stat label="Écart" value={<span className={s.difference ? "text-red-700" : ""}>{fcfa(s.difference)}</span>} hint={`Compté ${fcfa(s.counted_cash)}`} />}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Table head={["Paiement", "Ventes", "Montant"]}>
          {s.by_method.map((m) => (
            <tr key={m.method} className={m.count ? "" : "text-muted"}>
              <td className="td">{m.label}</td>
              <td className="td tabular-nums">{m.count}</td>
              <td className="td tabular-nums">{fcfa(m.total)}</td>
            </tr>
          ))}
        </Table>
        {s.movements.length === 0 ? (
          <p className="text-[13px] text-muted">Aucune entrée ni sortie d’espèces.</p>
        ) : (
          <Table head={["Mouvement", "Montant", "Motif", "Par"]}>
            {s.movements.map((m) => (
              <tr key={m.id}>
                <td className="td">{m.type === "in" ? "Entrée" : "Sortie"} · {time(m.created_at)}</td>
                <td className={`td tabular-nums ${m.type === "out" ? "text-red-700" : ""}`}>{m.type === "out" ? "−" : "+"}{fcfa(m.amount)}</td>
                <td className="td">{m.reason}</td>
                <td className="td">{m.actor_name}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

function SessionHistory({ base }: { base: string }) {
  const { filters, setPage } = useFilters({});
  const { data, isPending, isFetching } = useApi<Paginated<CashSession>>(`${base}/sessions`, filters);
  if (isPending || !data?.data.length) return null;

  return (
    <Card title="Historique des caisses" padded={false}>
      <Table head={["Ouverture", "Fermeture", "Ventes", "Attendu", "Compté", "Écart"]} busy={isFetching}>
        {data.data.map((s) => (
          <tr key={s.id}>
            <td className="td">{date(s.opened_at, true)}<div className="text-xs text-muted">{s.opened_by}</div></td>
            <td className="td">{s.open ? <Badge tone="green">Ouverte</Badge> : <>{date(s.closed_at, true)}<div className="text-xs text-muted">{s.closed_by}</div></>}</td>
            <td className="td tabular-nums">{s.sales_count} · {fcfa(s.sales_total)}</td>
            <td className="td tabular-nums">{fcfa(s.expected_cash)}</td>
            <td className="td tabular-nums">{s.open ? "—" : fcfa(s.counted_cash)}</td>
            <td className="td tabular-nums">
              {s.open ? "—" : s.difference ? <span className="text-red-700" title={s.closing_note ?? ""}>{fcfa(s.difference)}</span> : <span className="text-brand">0</span>}
            </td>
          </tr>
        ))}
      </Table>
      <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
    </Card>
  );
}

function MovementForm({ base, type, onClose }: { base: string; type: "in" | "out"; onClose: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const act = useAction<{ type: string; amount: number; reason: string }>("post", `${base}/movements`);
  const errors = fieldErrors(act.error);

  return (
    <Modal title={type === "in" ? "Entrée d’espèces" : "Sortie d’espèces"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ type, amount: Number(amount || 0), reason }, { onSuccess: onClose }); }}>
        <Field label="Montant (FCFA)" error={errors.amount}>
          <input className="input tabular-nums" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Motif" error={errors.reason} hint={type === "in" ? "Ex. : appoint de monnaie" : "Ex. : dépôt en banque, achat de fournitures"}>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
        </Field>
        {act.error && !Object.keys(errors).length ? <Alert>{errorMessage(act.error)}</Alert> : errors.session && <Alert>{errors.session}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={act.isPending}>Enregistrer</button>
        </div>
      </form>
    </Modal>
  );
}

function CloseForm({ base, session, onClose }: { base: string; session: CashSession; onClose: () => void }) {
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const act = useAction<{ counted_cash: number; closing_note: string }>("post", `${base}/close`);
  const errors = fieldErrors(act.error);
  const diff = counted === "" ? null : Number(counted) - session.expected_cash;

  return (
    <Modal title="Fermer la caisse" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ counted_cash: Number(counted || 0), closing_note: note }, { onSuccess: onClose }); }}>
        <p className="text-[13px]">Espèces attendues dans le tiroir : <strong className="tabular-nums">{fcfa(session.expected_cash)}</strong></p>
        <Field label="Espèces comptées (FCFA)" error={errors.counted_cash}>
          <input className="input tabular-nums" inputMode="numeric" autoFocus value={counted} onChange={(e) => setCounted(e.target.value.replace(/\D/g, ""))} />
        </Field>
        {diff !== null && (
          <p className={`text-[13px] font-medium ${diff === 0 ? "text-brand" : "text-red-700"}`}>
            {diff === 0 ? "Aucun écart." : `Écart : ${diff > 0 ? "+" : "−"}${fcfa(Math.abs(diff))} (${diff > 0 ? "excédent" : "manque"})`}
          </p>
        )}
        <Field label={`Motif de l’écart${diff ? "" : " (facultatif)"}`} error={errors.closing_note}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
        </Field>
        {act.error && !Object.keys(errors).length ? <Alert>{errorMessage(act.error)}</Alert> : errors.session && <Alert>{errors.session}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={act.isPending || counted === ""}><Lock size={15} /> Fermer la caisse</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Rapport du jour ---------- */

function Report({ base }: { base: string }) {
  const [day, setDay] = useState(today());
  const { data, error, isPending } = useApi<DayReport>(`${base}/report`, { date: day });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const maxHour = useMemo(() => Math.max(1, ...(data?.by_hour ?? []).map((h) => h.total)), [data]);

  return (
    <>
      <Toolbar>
        <input type="date" className="input w-40" value={day} max={today()} onChange={(e) => setDay(e.target.value || today())} aria-label="Jour" />
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !data}
          onClick={async () => {
            setBusy(true);
            await downloadPdf(`${base}/report`, { date: day, format: "pdf" }, `rapport-caisse-${day}.pdf`).catch((e) => toast(errorMessage(e)));
            setBusy(false);
          }}
        >
          <FileDown size={15} /> Télécharger le PDF
        </button>
      </Toolbar>
      {isPending ? (
        <Loading />
      ) : error || !data ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Chiffre d’affaires" value={fcfa(data.sales_total)} hint={`${num(data.sales_count)} vente(s)`} />
            <Stat label="Panier moyen" value={fcfa(data.average_basket)} />
            <Stat label="Articles vendus" value={num(data.items_sold)} />
            <Stat label="Annulations" value={num(data.cancelled_count)} hint={data.cancelled_count ? fcfa(data.cancelled_total) : undefined} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Par moyen de paiement" padded={false}>
              <Table head={["Paiement", "Ventes", "Montant"]}>
                {data.by_method.map((m) => (
                  <tr key={m.method} className={m.count ? "" : "text-muted"}>
                    <td className="td">{m.label}</td>
                    <td className="td tabular-nums">{m.count}</td>
                    <td className="td tabular-nums">{fcfa(m.total)}</td>
                  </tr>
                ))}
              </Table>
            </Card>
            <Card title="Ventes par heure">
              {data.by_hour.length === 0 ? (
                <p className="text-[13px] text-muted">Aucune vente.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data.by_hour.map((h) => (
                    <li key={h.hour} className="grid grid-cols-[44px_1fr_110px] items-center gap-2 text-[13px]">
                      <span className="text-muted tabular-nums">{String(h.hour).padStart(2, "0")} h</span>
                      <span className="h-2.5 rounded-sm bg-brand/80" style={{ width: `${Math.max(3, (h.total / maxHour) * 100)}%` }} />
                      <span className="text-right tabular-nums">{fcfa(h.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <Card title="Produits les plus vendus" padded={false}>
            {data.top_products.length === 0 ? (
              <Empty title="Aucune vente ce jour-là" />
            ) : (
              <Table head={["Produit", "Quantité", "Montant"]}>
                {data.top_products.map((p) => (
                  <tr key={p.name}>
                    <td className="td">{p.name}</td>
                    <td className="td tabular-nums">{p.quantity}</td>
                    <td className="td tabular-nums">{fcfa(p.amount)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          {data.sessions.length > 0 && (
            <Card title="Caisses de la journée" padded={false}>
              <Table head={["Ouverture", "Fermeture", "Attendu", "Compté", "Écart", "Motif"]}>
                {data.sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="td">{time(s.opened_at)} · {s.opened_by}</td>
                    <td className="td">{s.open ? <Badge tone="green">Ouverte</Badge> : `${time(s.closed_at!)} · ${s.closed_by}`}</td>
                    <td className="td tabular-nums">{fcfa(s.expected_cash)}</td>
                    <td className="td tabular-nums">{s.open ? "—" : fcfa(s.counted_cash)}</td>
                    <td className={`td tabular-nums ${s.difference ? "text-red-700" : ""}`}>{s.open ? "—" : fcfa(s.difference)}</td>
                    <td className="td">{s.closing_note ?? "—"}</td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
