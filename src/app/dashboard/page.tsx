"use client";
import { useState } from "react";
import useSWR from "swr";

type Lead = { id: string; customerName: string; mobileNumber: string; city: string; serviceId: number; description: string; assignedAt: string };
type Provider = { id: number; name: string; isActive: boolean; services: number[]; quota: number; total: number; remaining: number; page: number; pages: number; leads: Lead[] };

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error();
    return r.json();
  });

export default function Dashboard() {
  const [q, setQ] = useState("");
  const [service, setService] = useState("");
  const [pages, setPages] = useState<Record<number, number>>({});
  const params = new URLSearchParams({ q, service });
  Object.entries(pages).forEach(([id, page]) => params.set(`p${id}`, String(page)));
  const { data, error } = useSWR<Provider[]>(`/api/dashboard?${params}`, fetcher, { refreshInterval: 2500, keepPreviousData: true });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="min-w-56 flex-1"><input aria-label="Search" placeholder="Search name, mobile or city" value={q} onChange={(e) => { setQ(e.target.value); setPages({}); }} /></div>
        <div className="w-40">
          <select aria-label="Service" value={service} onChange={(e) => { setService(e.target.value); setPages({}); }}>
            <option value="">All services</option>
            {[1, 2, 3].map((n) => <option key={n} value={n}>Service {n}</option>)}
          </select>
        </div>
      </div>
      {error && <p role="alert">Updates failed. Retrying.</p>}
      {!data && !error && <p>Loading providers</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((p) => (
          <section key={p.id} className="rounded-lg border bg-white p-4">
            <h2 className="font-semibold">{p.name} <span className="text-sm font-normal">({p.isActive ? "Active" : "Inactive"})</span></h2>
            <p className="text-sm text-slate-600">{p.services.map((s) => `Service ${s}`).join(", ")}</p>
            <p className="my-2 text-sm">Monthly quota: {p.quota}. Total received: {p.total}. Remaining: {p.remaining}.</p>
            <ul className="divide-y">
              {p.leads.map((l) => (
                <li key={l.id} className="break-words py-2 text-sm">
                  <strong>{l.customerName}</strong>, {l.mobileNumber}, {l.city}
                  <div>Service {l.serviceId}: {l.description}</div>
                  <div className="text-slate-500">{new Date(l.assignedAt).toLocaleString()}</div>
                </li>
              ))}
              {!p.leads.length && <li className="py-2 text-sm text-slate-500">No leads to show</li>}
            </ul>
            <div className="mt-2 flex items-center gap-3 text-sm">
              <button disabled={p.page <= 1} onClick={() => setPages({ ...pages, [p.id]: p.page - 1 })}>Previous</button>
              <span>Page {p.page} of {p.pages}</span>
              <button disabled={p.page >= p.pages} onClick={() => setPages({ ...pages, [p.id]: p.page + 1 })}>Next</button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
