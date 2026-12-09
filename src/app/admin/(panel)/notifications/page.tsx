"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Alert, Card, Empty, Field, Loading, PageHeader, Pagination, Table } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { date, num } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import type { Paginated, Pharmacy } from "@/lib/types";

type Broadcast = { id: number; title: string; message: string; audience: string; email: boolean; recipients: number; emails_sent: number; sent_by: string | null; created_at: string };
type Data = Paginated<Broadcast> & { audiences: Record<string, string>; max_emails: number };

/** Notifications : annonces de MUZAYA aux pharmacies et utilisateurs (dans l'application, e-mail en option). */
export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useApi<Data>("/broadcasts", { page });

  return (
    <>
      <PageHeader title="Notifications" subtitle="Envoyez une annonce : elle apparaît dans la page « Notifications » des destinataires sur PharmaConnect, et par e-mail si vous le cochez." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,460px)_1fr]">
        {data ? <Compose audiences={data.audiences} maxEmails={data.max_emails} /> : <Card><Loading /></Card>}
        <Card title="Annonces envoyées" padded={false}>
          {isPending ? (
            <Loading />
          ) : error || !data ? (
            <div className="p-4">
              <Alert>{errorMessage(error)}</Alert>
            </div>
          ) : data.data.length === 0 ? (
            <Empty title="Aucune annonce envoyée" />
          ) : (
            <>
              <Table head={["Date", "Annonce", "Audience", "Destinataires", "Par"]}>
                {data.data.map((b) => (
                  <tr key={b.id}>
                    <td className="td whitespace-nowrap text-muted">{date(b.created_at, true)}</td>
                    <td className="td max-w-[320px]">
                      <p className="font-medium">{b.title}</p>
                      <p className="line-clamp-2 text-xs text-muted">{b.message}</p>
                    </td>
                    <td className="td">{data.audiences[b.audience] ?? b.audience}</td>
                    <td className="td tabular-nums">
                      {num(b.recipients)}
                      {b.email && <p className="text-xs text-muted">{num(b.emails_sent)} e-mail(s)</p>}
                    </td>
                    <td className="td text-muted">{b.sent_by ?? "—"}</td>
                  </tr>
                ))}
              </Table>
              <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
            </>
          )}
        </Card>
      </div>
    </>
  );
}

function Compose({ audiences, maxEmails }: { audiences: Record<string, string>; maxEmails: number }) {
  const [f, setF] = useState({ title: "", message: "", audience: "pharmacies", shop_id: "", email: false });
  const [count, setCount] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const shops = useApi<Paginated<Pharmacy>>(f.audience === "pharmacy" ? "/pharmacies" : null, { per_page: 100 });
  const send = useAction<Record<string, unknown>>("post", "/broadcasts");

  useEffect(() => {
    let alive = true;
    if (f.audience === "pharmacy" && !f.shop_id) return;
    api
      .post<{ recipients: number }>("/broadcasts/preview", { audience: f.audience, shop_id: f.shop_id ? Number(f.shop_id) : null })
      .then((r) => alive && setCount(r.data.recipients))
      .catch(() => alive && setCount(null));
    return () => {
      alive = false;
    };
  }, [f.audience, f.shop_id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm) return setConfirm(true);
    setErrors({});
    setError(null);
    try {
      await send.mutateAsync({ ...f, shop_id: f.shop_id ? Number(f.shop_id) : null });
      setF({ ...f, title: "", message: "" });
      setConfirm(false);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
      setConfirm(false);
    }
  };

  return (
    <Card title="Nouvelle annonce">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Destinataires" error={errors.audience}>
          <select className="select w-full" value={f.audience} onChange={(e) => { setF({ ...f, audience: e.target.value, shop_id: "" }); setConfirm(false); setCount(null); }}>
            {Object.entries(audiences).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        {f.audience === "pharmacy" && (
          <Field label="Pharmacie" error={errors.shop_id}>
            <select className="select w-full" value={f.shop_id} onChange={(e) => setF({ ...f, shop_id: e.target.value })} required>
              <option value="">Choisir…</option>
              {shops.data?.data.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <p className="text-xs text-muted">{count === null ? "…" : `${num(count)} destinataire(s) (comptes actifs).`}</p>
        <Field label="Titre" error={errors.title}>
          <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={150} />
        </Field>
        <Field label="Message" error={errors.message}>
          <textarea className="input" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} required maxLength={3000} />
        </Field>
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" className="size-4 accent-brand" checked={f.email} onChange={(e) => setF({ ...f, email: e.target.checked })} /> Envoyer aussi par e-mail {count !== null && count > maxEmails && <span className="text-xs text-amber-800">(au-delà de {maxEmails} destinataires : dans l’application seulement)</span>}
        </label>
        {error && <Alert>{error}</Alert>}
        <div className="flex items-center justify-end gap-2">
          {confirm && <span className="text-[12px] text-amber-800">Confirmez l’envoi à {num(count ?? 0)} destinataire(s)</span>}
          <button type="submit" className="btn btn-primary" disabled={send.isPending || count === 0}>
            <Send size={14} /> {send.isPending ? "Envoi…" : confirm ? "Confirmer l’envoi" : "Envoyer l’annonce"}
          </button>
        </div>
      </form>
    </Card>
  );
}
