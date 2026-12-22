"use client";
import { useEffect, useState } from "react";

export default function TestTools() {
  const [authed, setAuthed] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [providerId, setProviderId] = useState(1);
  const [last, setLast] = useState<unknown>(null);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/test-tools/state").then((r) => setAuthed(r.ok));
  }, []);

  const write = (title: string, data: unknown) =>
    setLog((old) => [`${new Date().toLocaleTimeString()} ${title}\n${JSON.stringify(data, null, 2)}`, ...old]);

  async function call(url: string, body?: unknown) {
    const res = await fetch(url, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
    return { httpStatus: res.status, ...(await res.json().catch(() => ({}))) };
  }

  async function run(title: string, task: () => Promise<unknown>) {
    setBusy(true);
    try {
      write(title, await task());
    } catch (e) {
      write(title, { error: String(e) });
    } finally {
      setBusy(false);
    }
  }

  const generate = (count: number, fail = false) => () =>
    Promise.all(
      Array.from({ length: count }, (_, i) =>
        call(`/api/leads${fail ? "?simulateNotificationFailure=true" : ""}`, {
          customerName: `Test ${i + 1}`,
          mobileNumber: String(Math.floor(6e9 + Math.random() * 4e9)),
          city: "Mumbai",
          serviceId: 1 + Math.floor(Math.random() * 3),
          description: "Generated test lead",
        }),
      ),
    );

  const simulate = (type: string) => async () => {
    const result = await call("/api/test-tools/simulate", { type, providerId, last });
    if (type === "success" || type === "failed") setLast(result.event);
    return result;
  };

  if (!authed)
    return (
      <form
        className="mx-auto max-w-sm space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await call("/api/test-tools/login", { passcode });
          if (res.httpStatus === 200) setAuthed(true);
          else write("Wrong passcode", res);
        }}
      >
        <label className="block">Passcode<input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} /></label>
        <button>Unlock</button>
        {log[0] && <p role="alert">Wrong passcode. Try again.</p>}
      </form>
    );

  const actions: [string, () => Promise<unknown>][] = [
    ["Generate 1 lead", generate(1)],
    ["Generate 10 leads", generate(10)],
    ["Generate 20 leads", generate(20)],
    ["Lead with failed email", generate(1, true)],
    ["Create pending subscription", () => call("/api/subscribe", { providerId, amount: 499 })],
    ["Successful payment", simulate("success")],
    ["Failed payment", simulate("failed")],
    ["Duplicate webhook", simulate("duplicate")],
    ["Invalid signature", simulate("invalid")],
    ["View quotas and pending leads", () => call("/api/test-tools/state")],
    ["Toggle provider active", () => call("/api/test-tools/state", { providerId })],
    ["Retry notifications", () => call("/api/notifications/retry", {})],
    ["Retry pending leads", () => call("/api/leads/retry-pending", {})],
  ];

  return (
    <div className="space-y-4">
      <label className="block w-40">Provider
        <select value={providerId} onChange={(e) => setProviderId(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Provider {n}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        {actions.map(([title, task]) => <button key={title} disabled={busy} onClick={() => run(title, task)}>{title}</button>)}
      </div>
      <pre className="max-h-[32rem] overflow-auto rounded bg-slate-900 p-4 text-xs text-slate-100">{log.join("\n\n") || "Results appear here"}</pre>
    </div>
  );
}
