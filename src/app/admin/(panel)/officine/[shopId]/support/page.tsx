"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ReplyBox, Thread, type ThreadMessage } from "@/components/support/Thread";
import { Alert, Card, Empty, Field, Loading, Modal, PageHeader, StatusBadge, Table } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { ago, TICKET_STATUS } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi, useShopId } from "@/lib/officine";
import { useOpenFromQuery } from "@/lib/linkParam";

type Ticket = { id: number; reference: string; subject: string; category_label: string; status: string; assigned_name: string | null; last_message_at: string | null; messages: ThreadMessage[] | null };

/** Assistance PharmaConnect : l'officine ouvre une demande et suit les réponses. */
export default function OfficineSupport() {
  const shopId = useShopId();
  const { data, error, isPending } = useApi<{ tickets: Ticket[]; categories: Record<string, string> }>(officineApi(shopId, "/support"));
  const [open, setOpen] = useState<number | null>(null);
  useOpenFromQuery("ticket", setOpen);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Assistance PharmaConnect"
        subtitle="Un problème technique, une question sur une commande, l’abonnement ou votre compte : écrivez à l’équipe PharmaConnect et suivez la réponse ici."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={15} /> Nouvelle demande
          </button>
        }
      />
      <div className={`grid gap-4 ${open ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)]" : ""}`}>
        <Card padded={false}>
          {isPending ? (
            <Loading />
          ) : error || !data ? (
            <div className="p-4">
              <Alert>{errorMessage(error)}</Alert>
            </div>
          ) : data.tickets.length === 0 ? (
            <Empty title="Aucune demande" />
          ) : (
            <Table head={["Demande", "Catégorie", "Statut", "Suivi par", "Activité"]}>
              {data.tickets.map((t) => (
                <tr key={t.id} className={`cursor-pointer ${open === t.id ? "bg-brand-soft/60" : ""}`} onClick={() => setOpen(t.id)}>
                  <td className="td">
                    <span className="font-mono text-[11px] text-muted">{t.reference}</span>
                    <p className="font-medium">{t.subject}</p>
                  </td>
                  <td className="td">{t.category_label}</td>
                  <td className="td">
                    <StatusBadge map={TICKET_STATUS} value={t.status} />
                  </td>
                  <td className="td text-muted">{t.assigned_name ?? "—"}</td>
                  <td className="td whitespace-nowrap text-muted">{ago(t.last_message_at)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        {open && <TicketPanel shopId={shopId} id={open} onClose={() => setOpen(null)} />}
      </div>
      {creating && data && <NewTicket shopId={shopId} categories={data.categories} onClose={() => setCreating(false)} />}
    </>
  );
}

function TicketPanel({ shopId, id, onClose }: { shopId: number; id: number; onClose: () => void }) {
  const { data, error, isPending, refetch } = useApi<{ ticket: Ticket }>(officineApi(shopId, `/support/${id}`));
  const t = data?.ticket;
  if (isPending) return <Card><Loading /></Card>;
  if (error || !t) return <Alert>{errorMessage(error)}</Alert>;
  return (
    <Card
      title={t.subject}
      actions={
        <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={onClose}>
          Fermer
        </button>
      }
    >
      <div className="max-h-[50vh] overflow-y-auto pr-1">
        <Thread messages={t.messages ?? []} />
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <ReplyBox
          disabled={t.status === "closed" ? "Demande fermée : ouvrez une nouvelle demande si besoin." : null}
          onSend={async (body) => {
            await api.post(officineApi(shopId, `/support/${id}/reply`), { body });
            await refetch();
          }}
        />
      </div>
    </Card>
  );
}

function NewTicket({ shopId, categories, onClose }: { shopId: number; categories: Record<string, string>; onClose: () => void }) {
  const [f, setF] = useState({ subject: "", category: "technique", priority: "normale", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const create = useAction<Record<string, unknown>>("post", officineApi(shopId, "/support"));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await create.mutateAsync(f);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Nouvelle demande d’assistance" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Sujet" error={errors.subject}>
          <input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} required minLength={4} maxLength={200} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Catégorie" error={errors.category}>
            <select className="select w-full" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {Object.entries(categories).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priorité" error={errors.priority}>
            <select className="select w-full" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
              <option value="basse">Basse</option>
              <option value="normale">Normale</option>
              <option value="haute">Haute</option>
            </select>
          </Field>
        </div>
        <Field label="Décrivez votre demande" error={errors.message}>
          <textarea className="input" rows={6} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} required minLength={10} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>
            Envoyer
          </button>
        </div>
      </form>
    </Modal>
  );
}
