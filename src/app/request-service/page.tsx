"use client";
import { useState } from "react";

const empty = { customerName: "", mobileNumber: "", city: "", serviceId: "1", description: "" };

export default function RequestService() {
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const bind = (key: keyof typeof empty) => ({
    value: form[key],
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/leads", { method: "POST", body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) return setMessage(data.error);
      setMessage(data.status === "ALLOCATED" ? "Enquiry sent to 3 providers." : "Enquiry saved. It is waiting for providers to become available.");
      setForm(empty);
    } catch {
      setMessage("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-3">
      <h1 className="text-2xl font-semibold">Request a service</h1>
      <label className="block">Name<input {...bind("customerName")} minLength={2} /></label>
      <label className="block">Mobile number<input {...bind("mobileNumber")} pattern="\d{10}" inputMode="numeric" title="10 digits" /></label>
      <label className="block">City<input {...bind("city")} minLength={2} /></label>
      <label className="block">Service
        <select {...bind("serviceId")}>{[1, 2, 3].map((n) => <option key={n} value={n}>Service {n}</option>)}</select>
      </label>
      <label className="block">Requirement<textarea {...bind("description")} minLength={5} rows={4} /></label>
      <button disabled={busy}>{busy ? "Sending" : "Send enquiry"}</button>
      <p role="status">{message}</p>
    </form>
  );
}
