"use client";

import { useState } from "react";
import { Bike, Car, Check, Footprints, MapPin, Navigation, Pencil, Phone, Plus, Send, Smartphone, Copy, Printer, Trash2, TriangleAlert, Truck, UserPlus } from "lucide-react";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, SearchInput, Stat, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Paginated } from "@/lib/types";
import { DeliveryMethods } from "./DeliveryMethods";

type DStatus = "to_assign" | "assigned" | "on_the_way" | "delivered" | "failed";
type Vehicle = "moto" | "voiture" | "velo" | "pied" | "tricycle";
type Kind = "person" | "company";
type CourierLite = { id: number; name: string; phone: string; vehicle: Vehicle | null; shop_id?: number | null };
type Courier = CourierLite & {
  kind: Kind;
  contact_name: string | null;
  plate_number: string | null;
  id_number: string | null;
  zone: string | null;
  fee_per_delivery: number | null;
  notes: string | null;
  active: boolean;
  own: boolean;
  ongoing: number;
  delivered: number;
  failed: number;
  delivered_month: number;
  cash_to_remit: number;
  cash_count: number;
  due_month: number | null;
  has_access: boolean;
  access_blocked: boolean;
  last_seen_at: string | null;
};

export type DeliveryRow = {
  id: number;
  tracking_number: string | null;
  status: string;
  delivery_status: DStatus;
  client: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  address: string | null;
  address_details: string | null;
  latitude: number | null;
  longitude: number | null;
  delivery_date: string | null;
  delivery_time: string | null;
  delivery_note: string | null;
  payment_method: string | null;
  payment_status: string | null;
  amount: number;
  delivery_fee: number;
  delivery_method?: string | null;
  items_count: number;
  pharmacies: { id: number; name: string }[];
  courier: CourierLite | null;
  out_for_delivery_at: string | null;
  delivered_at: string | null;
  failed_reason: string | null;
  attempts: number;
};

type ListResponse = Paginated<DeliveryRow> & {
  counts: { to_assign: number; failed: number; ongoing: number; delivered_today: number };
  couriers: CourierLite[];
};

const STATUS: Record<DStatus, [string, "amber" | "blue" | "lime" | "green" | "red"]> = {
  to_assign: ["À organiser", "amber"],
  assigned: ["Livreur choisi", "blue"],
  on_the_way: ["En route", "lime"],
  delivered: ["Livrée", "green"],
  failed: ["Manquée", "red"],
};

const VEHICLES: Record<Vehicle, { label: string; Icon: typeof Bike }> = {
  moto: { label: "Moto", Icon: Bike },
  voiture: { label: "Voiture", Icon: Car },
  velo: { label: "Vélo", Icon: Bike },
  pied: { label: "À pied", Icon: Footprints },
  tricycle: { label: "Tricycle", Icon: Truck },
};

const KINDS: Record<Kind, string> = { person: "Livreur indépendant", company: "Société de livraison" };

/** Bon de livraison imprimable : /admin/livraisons/bon/12 ou /admin/officine/3/deliveries/bon/12. */
const slipHref = (base: string, id: number, print = false) =>
  `${base ? `/admin${base}/deliveries` : "/admin/livraisons"}/bon/${id}${print ? "?imprimer=1" : ""}`;

/** Après avoir choisi le livreur : imprimer le bon tout de suite, ou seulement être prévenu (choix gardé sur ce poste). */
const PRINT_KEY = "pc_delivery_print_on_assign";

/** Ce que la pharmacie doit avoir fait avant que le livreur parte. */
const READY = ["confirmed", "preparing", "shipped"];

/**
 * Module « Livraisons » : le même écran pour l'équipe PharmaConnect (base "")
 * et pour une officine (base "/officine/12"). Le serveur limite ce que chacun voit.
 */
export function Deliveries({ base, canManage, officine, initialView = "orders" }: { base: string; canManage: boolean; officine?: boolean; initialView?: "orders" | "couriers" | "services" }) {
  const [view, setView] = useState<"orders" | "couriers" | "services">(initialView);

  return (
    <>
      <PageHeader
        title="Livraisons et transporteurs"
        subtitle={
          officine
            ? "Les commandes à livrer à domicile : choisissez un livreur, signalez son départ, puis confirmez la remise avec le code à 4 chiffres du client."
            : "Toutes les livraisons à domicile des pharmacies : choisissez un livreur, suivez-le, puis confirmez la remise avec le code à 4 chiffres du client."
        }
      />
      <div className="mb-5">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            ["orders", "Commandes à livrer"],
            ["couriers", "Transporteurs"],
            ...(officine ? [] : ([["services", "Services de livraison"]] as [typeof view, string][])),
          ]}
        />
      </div>
      {view === "orders" ? (
        <Orders base={base} canManage={canManage} />
      ) : view === "services" && !officine ? (
        <DeliveryMethods canManage={canManage} />
      ) : (
        <Couriers base={base} canManage={canManage} officine={officine} />
      )}
    </>
  );
}

function HowItWorks() {
  const steps = [
    ["1", "Choisir un livreur", "dès que la commande arrive."],
    ["2", "« Le livreur part »", "quand la pharmacie a préparé le colis : le client est prévenu avec le nom et le téléphone du livreur."],
    ["3", "« Livrée »", "le livreur demande au client son code à 4 chiffres et vous le donne. Paiement à la livraison : la commande est marquée payée."],
  ];
  return (
    <div className="mb-5 grid gap-3 rounded-xl border border-line bg-white p-4 text-sm sm:grid-cols-3">
      {steps.map(([n, t, d]) => (
        <div key={n} className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{n}</span>
          <p>
            <span className="font-medium">{t}</span> <span className="text-muted">{d}</span>
          </p>
        </div>
      ))}
    </div>
  );
}

function Orders({ base, canManage }: { base: string; canManage: boolean }) {
  const { filters, set, setPage } = useFilters({ tab: "todo", q: "" });
  const q = useApi<ListResponse>(`${base}/deliveries`, filters);
  const [action, setAction] = useState<{ kind: "assign" | "deliver" | "fail"; row: DeliveryRow } | null>(null);
  const depart = useAction<{ id: number }>("post", (v) => `${base}/deliveries/${v.id}/depart`);
  const [error, setError] = useState<string | null>(null);

  const c = q.data?.counts;

  return (
    <>
      <HowItWorks />
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Stat label="À organiser" value={c?.to_assign ?? "—"} hint="sans livreur" />
        <Stat label="Manquées" value={c?.failed ?? "—"} hint="à repasser" />
        <Stat label="En cours" value={c?.ongoing ?? "—"} hint="livreur choisi ou en route" />
        <Stat label="Livrées aujourd’hui" value={c?.delivered_today ?? "—"} />
      </div>

      <Card padded={false}>
        <Toolbar>
          <Tabs
            value={filters.tab}
            onChange={(v) => set("tab", v)}
            tabs={[
              ["todo", "À traiter"],
              ["ongoing", "En cours"],
              ["done", "Terminées"],
              ["all", "Toutes"],
            ]}
          />
          <div className="ml-auto w-64">
            <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Client, n° de suivi, quartier…" />
          </div>
        </Toolbar>
        {error && (
          <div className="px-4 pb-3">
            <Alert>{error}</Alert>
          </div>
        )}
        {q.isLoading ? (
          <Loading />
        ) : !q.data?.data.length ? (
          <Empty title={filters.tab === "todo" ? "Aucune livraison à organiser" : "Aucune livraison"}>
            Les commandes « Livraison à domicile » passées sur le site apparaissent ici.
          </Empty>
        ) : (
          <Table head={["Commande", "Client et adresse", "Créneau", "Livreur", "Statut", ""]} busy={q.isFetching}>
            {q.data.data.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="td">
                  <span className="font-mono text-xs">{r.tracking_number ?? `#${r.id}`}</span>
                  <p className="text-xs text-muted">{r.pharmacies.map((p) => p.name).join(", ")}</p>
                  <p className="text-xs text-muted">
                    {r.delivery_method ? `${r.delivery_method} · ` : ""}{r.items_count} article{r.items_count > 1 ? "s" : ""} · {fcfa(r.amount + r.delivery_fee)}
                    {r.payment_method === "cash_on_delivery" && r.payment_status !== "paid" && " · à encaisser"}
                  </p>
                </td>
                <td className="td">
                  <p className="font-medium">{r.client ?? "—"}</p>
                  {r.phone && (
                    <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
                      <Phone size={12} /> {r.phone}
                    </a>
                  )}
                  <p className="text-xs text-muted">
                    <MapPin size={12} className="mr-0.5 inline" />
                    {[r.address, r.neighborhood, r.city].filter(Boolean).join(", ")}
                  </p>
                  {r.address_details && <p className="text-xs text-muted">{r.address_details}</p>}
                  {r.delivery_note && <p className="mt-1 text-xs italic text-muted">« {r.delivery_note} »</p>}
                  {r.latitude !== null && r.longitude !== null && (
                    <a
                      href={`https://www.openstreetmap.org/directions?to=${r.latitude},${r.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                    >
                      <Navigation size={12} /> Itinéraire
                    </a>
                  )}
                </td>
                <td className="td whitespace-nowrap text-sm">
                  {r.delivery_date ? date(r.delivery_date) : "—"}
                  {r.delivery_time && <p className="text-xs text-muted">vers {r.delivery_time}</p>}
                </td>
                <td className="td text-sm">
                  {r.courier ? (
                    <>
                      <p className="font-medium">{r.courier.name}</p>
                      <p className="text-xs text-muted">{r.courier.phone}</p>
                    </>
                  ) : (
                    <span className="text-muted">Pas encore choisi</span>
                  )}
                </td>
                <td className="td">
                  <Badge tone={STATUS[r.delivery_status][1]}>{STATUS[r.delivery_status][0]}</Badge>
                  {r.delivery_status === "failed" && r.failed_reason && <p className="mt-1 max-w-40 text-xs text-muted">{r.failed_reason}</p>}
                  {r.attempts > 0 && r.delivery_status !== "failed" && <p className="mt-1 text-xs text-muted">{r.attempts + 1}ᵉ passage</p>}
                  {r.delivery_status === "delivered" && r.delivered_at && <p className="mt-1 text-xs text-muted">{date(r.delivered_at, true)}</p>}
                </td>
                <td className="td">
                  <div className="flex flex-col items-end gap-1.5">
                    <a href={slipHref(base, r.id)} className="btn btn-ghost h-8 text-xs">
                      <Printer size={14} /> Bon de livraison
                    </a>
                  {canManage && (
                    <div className="flex flex-col items-end gap-1.5">
                      {["to_assign", "failed"].includes(r.delivery_status) && (
                        <button className="btn btn-primary h-8 text-xs" onClick={() => setAction({ kind: "assign", row: r })}>
                          <UserPlus size={14} /> {r.delivery_status === "failed" ? "Nouveau passage" : "Choisir un livreur"}
                        </button>
                      )}
                      {r.delivery_status === "assigned" && (
                        <>
                          <button
                            className="btn btn-primary h-8 text-xs"
                            disabled={depart.isPending || !READY.includes(r.status)}
                            title={READY.includes(r.status) ? undefined : "La pharmacie doit d’abord confirmer la commande."}
                            onClick={() => {
                              setError(null);
                              depart.mutate({ id: r.id }, { onError: (e) => setError(errorMessage(e)) });
                            }}
                          >
                            <Send size={14} /> Le livreur part
                          </button>
                          {!READY.includes(r.status) && <p className="text-right text-[11px] text-muted">En attente de la pharmacie</p>}
                          <button className="btn btn-ghost h-8 text-xs" onClick={() => setAction({ kind: "assign", row: r })}>
                            Changer de livreur
                          </button>
                        </>
                      )}
                      {r.delivery_status === "on_the_way" && (
                        <button className="btn btn-primary h-8 text-xs" onClick={() => setAction({ kind: "deliver", row: r })}>
                          <Check size={14} /> Livrée
                        </button>
                      )}
                      {["assigned", "on_the_way"].includes(r.delivery_status) && (
                        <button className="btn btn-ghost h-8 text-xs text-red-700" onClick={() => setAction({ kind: "fail", row: r })}>
                          <TriangleAlert size={14} /> Pas pu livrer
                        </button>
                      )}
                    </div>
                  )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {q.data && q.data.last_page > 1 && (
          <Pagination page={q.data.current_page} lastPage={q.data.last_page} total={q.data.total} from={q.data.from} to={q.data.to} onPage={setPage} />
        )}
      </Card>

      {action?.kind === "assign" && <AssignDialog base={base} row={action.row} couriers={q.data?.couriers ?? []} onClose={() => setAction(null)} />}
      {action?.kind === "deliver" && <DeliverDialog base={base} row={action.row} onClose={() => setAction(null)} />}
      {action?.kind === "fail" && <FailDialog base={base} row={action.row} onClose={() => setAction(null)} />}
    </>
  );
}

function AssignDialog({ base, row, couriers, onClose }: { base: string; row: DeliveryRow; couriers: CourierLite[]; onClose: () => void }) {
  const [courierId, setCourierId] = useState<number | null>(row.courier?.id ?? null);
  const assign = useAction<{ courier_id: number }>("post", `${base}/deliveries/${row.id}/assign`);
  const [error, setError] = useState<string | null>(null);
  const [after, setAfter] = useState<"print" | "notify">(() => (typeof window !== "undefined" && window.localStorage.getItem(PRINT_KEY) === "print" ? "print" : "notify"));
  const choose = (v: "print" | "notify") => {
    setAfter(v);
    window.localStorage.setItem(PRINT_KEY, v);
  };

  return (
    <Modal title={`Qui livre la commande ${row.tracking_number ?? `#${row.id}`} ?`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">
        À livrer chez <span className="font-medium text-ink">{row.client}</span>, {[row.neighborhood, row.city].filter(Boolean).join(", ")}.
      </p>
      {couriers.length === 0 ? (
        <Alert tone="info">Aucun livreur enregistré. Ajoutez-en un dans l’onglet « Transporteurs ».</Alert>
      ) : (
        <div className="grid gap-2">
          {couriers.map((c) => {
            const V = c.vehicle ? VEHICLES[c.vehicle] : null;
            return (
              <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${courierId === c.id ? "border-brand bg-brand/5" : "border-line"}`}>
                <input type="radio" name="courier" checked={courierId === c.id} onChange={() => setCourierId(c.id)} />
                {V ? <V.Icon size={16} className="text-muted" /> : <Truck size={16} className="text-muted" />}
                <span className="font-medium">{c.name}</span>
                <span className="text-muted">{c.phone}</span>
                {c.shop_id === null && <Badge tone="gray">PharmaConnect</Badge>}
              </label>
            );
          })}
        </div>
      )}
      <div className="mt-4 rounded-lg border border-line p-3 text-sm">
        <p className="font-medium">Ensuite</p>
        <label className="mt-2 flex items-start gap-2">
          <input type="radio" checked={after === "notify"} onChange={() => choose("notify")} />
          <span>
            Me prévenir par notification
            <span className="block text-xs text-muted">Une notification à chaque étape : départ, remise, problème.</span>
          </span>
        </label>
        <label className="mt-2 flex items-start gap-2">
          <input type="radio" checked={after === "print"} onChange={() => choose("print")} />
          <span>
            Imprimer le bon de livraison maintenant
            <span className="block text-xs text-muted">À remettre au livreur avec le colis. Les notifications arrivent aussi.</span>
          </span>
        </label>
      </div>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <button
          className="btn btn-primary"
          disabled={!courierId || assign.isPending}
          onClick={() =>
            assign.mutate(
              { courier_id: courierId! },
              {
                onSuccess: () => {
                  onClose();
                  if (after === "print") window.open(slipHref(base, row.id, true), "_blank");
                },
                onError: (e) => setError(errorMessage(e)),
              },
            )
          }
        >
          {after === "print" ? "Confier et imprimer le bon" : "Confier la livraison"}
        </button>
      </div>
    </Modal>
  );
}

function DeliverDialog({ base, row, onClose }: { base: string; row: DeliveryRow; onClose: () => void }) {
  const [code, setCode] = useState("");
  const [noCode, setNoCode] = useState(false);
  const [reason, setReason] = useState("");
  const deliver = useAction<{ code?: string; without_code_reason?: string }>("post", `${base}/deliveries/${row.id}/deliver`);
  const [error, setError] = useState<string | null>(null);
  const cash = row.payment_method === "cash_on_delivery" && row.payment_status !== "paid";
  const ok = noCode ? reason.trim().length >= 5 : /^\d{4}$/.test(code);

  return (
    <Modal title="Confirmer la remise au client" onClose={onClose}>
      {!noCode ? (
        <Field label="Code donné par le client" hint="Le client voit ce code à 4 chiffres dans sa commande, sur le site. Il le donne au livreur en recevant le colis.">
          <input
            autoFocus
            inputMode="numeric"
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="input w-40 text-center font-mono text-2xl tracking-[0.4em]"
            placeholder="····"
          />
        </Field>
      ) : (
        <Field label="Pourquoi sans code ?" hint="Par exemple : « client sans téléphone, colis remis à sa sœur, vérifié par appel ». Gardé dans le journal.">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} className="input min-h-20" />
        </Field>
      )}
      <button type="button" className="mt-2 text-xs text-muted underline" onClick={() => setNoCode((v) => !v)}>
        {noCode ? "J’ai le code finalement" : "Le client n’a pas son code"}
      </button>
      {cash && (
        <Alert tone="info">
          Paiement à la livraison : le livreur doit encaisser <span className="font-medium">{fcfa(row.amount + row.delivery_fee)}</span>. La commande sera marquée payée.
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <button
          className="btn btn-primary"
          disabled={!ok || deliver.isPending}
          onClick={() =>
            deliver.mutate(noCode ? { without_code_reason: reason.trim() } : { code }, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })
          }
        >
          <Check size={16} /> Commande livrée
        </button>
      </div>
    </Modal>
  );
}

const FAIL_REASONS = ["Client absent", "Client injoignable", "Adresse introuvable", "Client a refusé le colis", "Problème de moto / panne"];

function FailDialog({ base, row, onClose }: { base: string; row: DeliveryRow; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const fail = useAction<{ reason: string }>("post", `${base}/deliveries/${row.id}/fail`);
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal title="La livraison n’a pas pu se faire" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Le client est prévenu. La commande revient dans « À traiter » pour un nouveau passage.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {FAIL_REASONS.map((r) => (
          <button key={r} type="button" onClick={() => setReason(r)} className={`rounded-full border px-3 py-1 text-xs ${reason === r ? "border-brand bg-brand/10" : "border-line"}`}>
            {r}
          </button>
        ))}
      </div>
      <Field label="Que s’est-il passé ?">
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <button
          className="btn btn-danger"
          disabled={reason.trim().length < 3 || fail.isPending}
          onClick={() => fail.mutate({ reason: reason.trim() }, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}
        >
          Enregistrer
        </button>
      </div>
    </Modal>
  );
}

function Couriers({ base, canManage, officine }: { base: string; canManage: boolean; officine?: boolean }) {
  const q = useApi<Courier[]>(`${base}/couriers`);
  const [editing, setEditing] = useState<Courier | "new" | null>(null);
  const [viewing, setViewing] = useState<Courier | null>(null);
  const [removing, setRemoving] = useState<Courier | null>(null);
  const [settling, setSettling] = useState<Courier | null>(null);
  const [access, setAccess] = useState<Courier | null>(null);
  const list = q.data ?? [];
  const toRemit = list.reduce((n, c) => n + c.cash_to_remit, 0);
  const due = list.reduce((n, c) => n + (c.due_month ?? 0), 0);

  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Stat label="Transporteurs actifs" value={q.data ? list.filter((c) => c.active).length : "—"} />
        <Stat label="En course" value={q.data ? list.reduce((n, c) => n + c.ongoing, 0) : "—"} hint="livraisons en cours" />
        <Stat label="Argent à récupérer" value={q.data ? fcfa(toRemit) : "—"} hint="encaissé chez les clients" />
        <Stat label="À payer ce mois" value={q.data ? fcfa(due) : "—"} hint="tarif par course × courses livrées" />
      </div>
      <Card
        padded={false}
        title="Transporteurs"
        actions={
          canManage && (
            <button className="btn btn-primary h-9" onClick={() => setEditing("new")}>
              <Plus size={16} /> Ajouter un transporteur
            </button>
          )
        }
      >
        <p className="px-5 pb-3 text-sm text-muted">
          {officine
            ? "Vos livreurs et sociétés de livraison. Ceux de PharmaConnect sont aussi disponibles pour vos commandes."
            : "Les livreurs et sociétés de livraison de PharmaConnect, disponibles pour toutes les pharmacies."}{" "}
          Quand un livreur rapporte l’argent des paiements à la livraison, cliquez sur « Argent remis ».
        </p>
        {q.isLoading ? (
          <Loading />
        ) : !list.length ? (
          <Empty title="Aucun transporteur">Ajoutez la personne ou la société qui fait vos livraisons : un nom et un téléphone suffisent pour commencer.</Empty>
        ) : (
          <Table head={["Transporteur", "Moyen", "Courses", "Argent à récupérer", "À payer ce mois", "État", ""]}>
            {list.map((c) => {
              const V = c.vehicle ? VEHICLES[c.vehicle] : null;
              return (
                <tr key={c.id} className="align-top">
                  <td className="td">
                    <button className="text-left font-medium hover:underline" onClick={() => setViewing(c)}>
                      {c.name}
                    </button>
                    <p className="text-xs text-muted">
                      {KINDS[c.kind] ?? KINDS.person}
                      {c.contact_name && ` · ${c.contact_name}`}
                    </p>
                    <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-xs text-brand hover:underline">
                      {c.phone}
                    </a>
                    {officine && !c.own && (
                      <div className="mt-1">
                        <Badge tone="gray">PharmaConnect</Badge>
                      </div>
                    )}
                  </td>
                  <td className="td text-sm">
                    {V?.label ?? "—"}
                    {c.plate_number && <p className="font-mono text-xs text-muted">{c.plate_number}</p>}
                    {c.zone && <p className="text-xs text-muted">{c.zone}</p>}
                  </td>
                  <td className="td text-sm">
                    <p>
                      <span className="tabular-nums font-medium">{c.delivered}</span> livrée{c.delivered > 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-muted">
                      {c.ongoing} en cours · {c.failed} manquée{c.failed > 1 ? "s" : ""}
                    </p>
                  </td>
                  <td className="td text-sm">
                    {c.cash_to_remit > 0 ? (
                      <>
                        <p className="font-medium text-amber-800">{fcfa(c.cash_to_remit)}</p>
                        <p className="text-xs text-muted">
                          {c.cash_count} livraison{c.cash_count > 1 ? "s" : ""}
                        </p>
                        {canManage && (
                          <button className="btn btn-ghost mt-1 h-7 text-xs" onClick={() => setSettling(c)}>
                            <Check size={13} /> Argent remis
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-muted">Rien</span>
                    )}
                  </td>
                  <td className="td text-sm">
                    {c.due_month !== null ? (
                      <>
                        <p className="tabular-nums">{fcfa(c.due_month)}</p>
                        <p className="text-xs text-muted">
                          {c.delivered_month} × {fcfa(c.fee_per_delivery)}
                        </p>
                      </>
                    ) : (
                      <span className="text-muted">Tarif non renseigné</span>
                    )}
                  </td>
                  <td className="td">
                    {c.active ? <Badge tone="green">Actif</Badge> : <Badge tone="gray">Désactivé</Badge>}
                    <p className="mt-1 text-xs text-muted">
                      {c.access_blocked ? "Espace livreur bloqué" : c.has_access ? (c.last_seen_at ? `Vu ${date(c.last_seen_at, true)}` : "Lien envoyé, pas encore ouvert") : "Pas d’espace livreur"}
                    </p>
                  </td>
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      {canManage && c.own && c.active && (
                        <button className="btn btn-ghost h-8 text-xs" onClick={() => setAccess(c)}>
                          <Smartphone size={14} /> Accès livreur
                        </button>
                      )}
                      <button className="btn btn-ghost h-8 text-xs" onClick={() => setViewing(c)}>
                        Voir
                      </button>
                      {canManage && c.own && (
                        <>
                          <button className="btn btn-ghost h-8 text-xs" onClick={() => setEditing(c)} aria-label="Modifier">
                            <Pencil size={14} />
                          </button>
                          <button className="btn btn-ghost h-8 text-xs text-red-700" onClick={() => setRemoving(c)} aria-label="Supprimer">
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {editing && <CourierDialog base={base} courier={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {viewing && <CourierDetail base={base} courier={viewing} onClose={() => setViewing(null)} />}
      {removing && <RemoveCourierDialog base={base} courier={removing} onClose={() => setRemoving(null)} />}
      {settling && <SettleDialog base={base} courier={settling} onClose={() => setSettling(null)} />}
      {access && <AccessDialog base={base} courier={access} onClose={() => setAccess(null)} />}
    </>
  );
}

function CourierDetail({ base, courier, onClose }: { base: string; courier: Courier; onClose: () => void }) {
  const q = useApi<{ courier: Courier; deliveries: DeliveryRow[] }>(`${base}/couriers/${courier.id}`);
  const c = q.data?.courier ?? courier;
  const V = c.vehicle ? VEHICLES[c.vehicle] : null;

  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 text-sm">
          <p className="text-muted">{KINDS[c.kind] ?? KINDS.person}</p>
          {c.contact_name && <p>Responsable : {c.contact_name}</p>}
          <p>
            Téléphone :{" "}
            <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-brand hover:underline">
              {c.phone}
            </a>
          </p>
          <p>
            Se déplace : {V?.label ?? "—"}
            {c.plate_number && ` · plaque ${c.plate_number}`}
          </p>
          {c.id_number && <p>Pièce d’identité : {c.id_number}</p>}
          {c.zone && <p>Quartiers : {c.zone}</p>}
          <p>Tarif par course : {c.fee_per_delivery !== null ? fcfa(c.fee_per_delivery) : "non renseigné"}</p>
          {c.notes && <p className="whitespace-pre-line text-muted">{c.notes}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Livrées" value={c.delivered} hint={`dont ${c.delivered_month} ce mois`} />
          <Stat label="Manquées" value={c.failed} />
          <Stat label="Argent à récupérer" value={fcfa(c.cash_to_remit)} />
          <Stat label="À payer ce mois" value={c.due_month !== null ? fcfa(c.due_month) : "—"} />
        </div>
      </div>
      <h3 className="mb-2 mt-6 text-sm font-semibold">Dernières courses</h3>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.deliveries.length ? (
        <p className="text-sm text-muted">Aucune course pour l’instant.</p>
      ) : (
        <div className="max-h-80 overflow-y-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <tbody>
              {q.data.deliveries.map((d) => (
                <tr key={d.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{d.tracking_number ?? `#${d.id}`}</td>
                  <td className="px-3 py-2">
                    {d.client}
                    <p className="text-xs text-muted">{[d.neighborhood, d.city].filter(Boolean).join(", ")}</p>
                  </td>
                  <td className="px-3 py-2 text-xs text-muted">{d.delivered_at ? date(d.delivered_at, true) : d.delivery_date ? date(d.delivery_date) : "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <Badge tone={STATUS[d.delivery_status][1]}>{STATUS[d.delivery_status][0]}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

/**
 * Espace livreur : un lien personnel + un code PIN, à envoyer au livreur (WhatsApp, SMS).
 * Montrés une seule fois ; en créer un nouveau coupe l'ancien.
 */
function AccessDialog({ base, courier, onClose }: { base: string; courier: Courier; onClose: () => void }) {
  const create = useAction<{ pin?: string }>("post", `${base}/couriers/${courier.id}/access`);
  const revoke = useAction<Record<string, never>>("delete", `${base}/couriers/${courier.id}/access`);
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<{ url: string; pin: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const text = result
    ? `Bonjour ${courier.name}, voici votre espace livreur PharmaConnect : ${result.url}\nVotre code : ${result.pin}\nNe le partagez avec personne.`
    : "";
  // Congo : on garde le 0 (06…, 05…) derrière l'indicatif 242.
  const digits = courier.phone.replace(/\D/g, "");
  const wa = `https://wa.me/${digits.startsWith("242") ? digits : `242${digits}`}?text=${encodeURIComponent(text)}`;

  return (
    <Modal title={`Espace livreur de ${courier.name}`} onClose={onClose}>
      {result ? (
        <>
          <Alert tone="success">Accès créé. Envoyez ce message au livreur maintenant : le lien et le code ne seront plus affichés.</Alert>
          <div className="mt-3 rounded-lg bg-paper p-3 text-sm">
            <p className="break-all font-mono text-xs">{result.url}</p>
            <p className="mt-2">
              Code : <span className="font-mono text-xl font-semibold tracking-[0.3em]">{result.pin}</span>
            </p>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <a href={wa} target="_blank" rel="noreferrer" className="btn btn-primary">
              <Send size={16} /> Envoyer par WhatsApp
            </a>
            <button
              className="btn btn-ghost"
              onClick={() => {
                void navigator.clipboard.writeText(text);
                setCopied(true);
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copié" : "Copier le message"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">
            Le livreur reçoit un <span className="font-medium">lien personnel</span> et un <span className="font-medium">code à 4 chiffres</span>. Sur son téléphone, il voit
            seulement ses courses : adresse du client, bouton pour l’appeler, itinéraire, argent à encaisser. Il signale lui-même « je pars », « colis remis » (avec le code du
            client) ou « pas pu livrer ».
          </p>
          {courier.has_access && (
            <Alert tone="info">
              {courier.name} a déjà un accès{courier.access_blocked ? ", bloqué après 5 codes faux" : ""}. En créer un nouveau coupe l’ancien lien et déconnecte son téléphone.
            </Alert>
          )}
          <Field label="Code à 4 chiffres (facultatif)" hint="Laissez vide pour un code tiré au hasard.">
            <input inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="input w-40 font-mono" />
          </Field>
          {error && <Alert>{error}</Alert>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {courier.has_access && (
              <button
                className="btn btn-danger"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate({}, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}
              >
                Couper l’accès
              </button>
            )}
            <button
              className="btn btn-primary"
              disabled={create.isPending || (pin !== "" && pin.length < 4)}
              onClick={() =>
                create.mutate(pin ? { pin } : {}, {
                  onSuccess: (d) => setResult({ url: String(d.url), pin: String(d.pin) }),
                  onError: (e) => setError(errorMessage(e)),
                })
              }
            >
              <Smartphone size={16} /> {courier.has_access ? "Nouveau lien et code" : "Créer son accès"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function SettleDialog({ base, courier, onClose }: { base: string; courier: Courier; onClose: () => void }) {
  const settle = useAction<Record<string, never>>("post", `${base}/couriers/${courier.id}/settle`);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Argent remis par le transporteur" onClose={onClose}>
      <p className="text-sm">
        <span className="font-medium">{courier.name}</span> vous remet <span className="font-medium">{fcfa(courier.cash_to_remit)}</span>, encaissés chez les clients
        pour {courier.cash_count} livraison{courier.cash_count > 1 ? "s" : ""} payée{courier.cash_count > 1 ? "s" : ""} à la livraison.
      </p>
      <p className="mt-2 text-sm text-muted">Comptez l’argent avant de confirmer. Ces livraisons ne lui seront plus réclamées.</p>
      {error && <Alert>{error}</Alert>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <button className="btn btn-primary" disabled={settle.isPending} onClick={() => settle.mutate({}, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}>
          <Check size={16} /> J’ai reçu {fcfa(courier.cash_to_remit)}
        </button>
      </div>
    </Modal>
  );
}

function RemoveCourierDialog({ base, courier, onClose }: { base: string; courier: Courier; onClose: () => void }) {
  const remove = useAction<Record<string, never>>("delete", `${base}/couriers/${courier.id}`);
  const deactivate = useAction<{ active: boolean }>("patch", `${base}/couriers/${courier.id}`);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasHistory = courier.delivered + courier.ongoing + courier.failed > 0;

  return (
    <Modal title={`Supprimer ${courier.name} ?`} onClose={onClose}>
      {hasHistory ? (
        <>
          <Alert tone="info">
            {courier.name} a déjà fait des livraisons : on ne peut pas le supprimer, pour garder l’historique des commandes. Vous pouvez le désactiver : il ne sera plus
            proposé pour les nouvelles livraisons.
          </Alert>
          {error && <Alert>{error}</Alert>}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={onClose}>
              Annuler
            </button>
            {courier.active && (
              <button
                className="btn btn-danger"
                disabled={deactivate.isPending}
                onClick={() => deactivate.mutate({ active: false }, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}
              >
                Désactiver
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            Êtes-vous vraiment sûr de vouloir supprimer <span className="font-medium">{courier.name}</span> ? Cette action est définitive.
          </p>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            Oui, je suis sûr de vouloir le supprimer
          </label>
          {error && <Alert>{error}</Alert>}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={onClose}>
              Non, annuler
            </button>
            <button className="btn btn-danger" disabled={!sure || remove.isPending} onClick={() => remove.mutate({}, { onSuccess: onClose, onError: (e) => setError(errorMessage(e)) })}>
              <Trash2 size={15} /> Supprimer définitivement
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function CourierDialog({ base, courier, onClose }: { base: string; courier: Courier | null; onClose: () => void }) {
  const [form, setForm] = useState({
    kind: (courier?.kind ?? "person") as Kind,
    name: courier?.name ?? "",
    contact_name: courier?.contact_name ?? "",
    phone: courier?.phone ?? "",
    vehicle: (courier?.vehicle ?? "moto") as Vehicle,
    plate_number: courier?.plate_number ?? "",
    id_number: courier?.id_number ?? "",
    zone: courier?.zone ?? "",
    fee_per_delivery: courier?.fee_per_delivery != null ? String(courier.fee_per_delivery) : "",
    notes: courier?.notes ?? "",
    active: courier?.active ?? true,
  });
  type Payload = Omit<typeof form, "fee_per_delivery"> & { fee_per_delivery: number | null };
  const save = useAction<Payload>(courier ? "patch" : "post", courier ? `${base}/couriers/${courier.id}` : `${base}/couriers`);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const company = form.kind === "company";

  return (
    <Modal title={courier ? `Modifier ${courier.name}` : "Ajouter un transporteur"} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setForm({ ...form, kind: k })}
            className={`rounded-lg border px-4 py-2 text-sm ${form.kind === k ? "border-brand bg-brand/10 font-medium" : "border-line"}`}
          >
            {KINDS[k]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={company ? "Nom de la société" : "Nom et prénom"} error={errors.name}>
          <input autoFocus value={form.name} onChange={set("name")} className="input" />
        </Field>
        {company ? (
          <Field label="Personne à contacter" error={errors.contact_name}>
            <input value={form.contact_name} onChange={set("contact_name")} className="input" />
          </Field>
        ) : (
          <Field label="N° de pièce d’identité (facultatif)" error={errors.id_number} hint="Carte d’identité ou passeport, en cas de litige.">
            <input value={form.id_number} onChange={set("id_number")} className="input" />
          </Field>
        )}
        <Field label="Téléphone" error={errors.phone} hint="Le client le voit pour pouvoir appeler le livreur.">
          <input value={form.phone} onChange={set("phone")} className="input" placeholder="06 123 45 67" />
        </Field>
        <Field label="Tarif par course (FCFA, facultatif)" error={errors.fee_per_delivery} hint="Ce que vous lui payez pour une livraison : sert à calculer ce que vous lui devez.">
          <input inputMode="numeric" value={form.fee_per_delivery} onChange={(e) => setForm({ ...form, fee_per_delivery: e.target.value.replace(/\D/g, "") })} className="input" placeholder="700" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Se déplace">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(VEHICLES) as Vehicle[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setForm({ ...form, vehicle: v })}
                  className={`rounded-full border px-3 py-1 text-sm ${form.vehicle === v ? "border-brand bg-brand/10" : "border-line"}`}
                >
                  {VEHICLES[v].label}
                </button>
              ))}
            </div>
          </Field>
        </div>
        {form.vehicle !== "pied" && form.vehicle !== "velo" && (
          <Field label="Plaque d’immatriculation (facultatif)" error={errors.plate_number}>
            <input value={form.plate_number} onChange={set("plate_number")} className="input font-mono" placeholder="BZ-1234-AB" />
          </Field>
        )}
        <Field label="Quartiers couverts (facultatif)" error={errors.zone}>
          <input value={form.zone} onChange={set("zone")} className="input" placeholder="Moungali, Poto-Poto, Ouenzé" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Remarques (facultatif)" error={errors.notes}>
            <textarea value={form.notes} onChange={set("notes")} className="input min-h-16" placeholder="Disponible le matin seulement, ne livre pas le dimanche…" />
          </Field>
        </div>
      </div>
      {courier && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
          Actif (décochez s’il ne livre plus)
        </label>
      )}
      {error && <Alert>{error}</Alert>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose}>
          Annuler
        </button>
        <button
          className="btn btn-primary"
          disabled={!form.name.trim() || !form.phone.trim() || save.isPending}
          onClick={() =>
            save.mutate(
              { ...form, zone: form.zone.trim(), fee_per_delivery: form.fee_per_delivery === "" ? null : Number(form.fee_per_delivery) },
              {
                onSuccess: onClose,
                onError: (e) => {
                  setErrors(fieldErrors(e));
                  setError(errorMessage(e));
                },
              },
            )
          }
        >
          Enregistrer
        </button>
      </div>
    </Modal>
  );
}
