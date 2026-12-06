"use client";

import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { normalizeResume } from "@/lib/resume/document";
import type { Resume } from "@/lib/resume/types";

function encode(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function decode(value: string) { return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "="), (c) => c.charCodeAt(0)); }
const url = "/api/transfer";

export function TransferPanel({ resume, onImport }: { resume: Resume; onImport: (resume: Resume) => void }) {
  const [code, setCode] = useState("");
  const [restore, setRestore] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true); setStatus(""); setCode("");
    try {
      if (!globalThis.crypto?.subtle) throw new Error("Encrypted transfer requires a secure connection.");
      const plaintext = new TextEncoder().encode(JSON.stringify(resume));
      if (plaintext.length > 512 * 1024 - 28) throw new Error("This resume is too large to transfer. Download a JSON backup instead.");
      const secret = crypto.getRandomValues(new Uint8Array(32));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["encrypt"]);
      const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
      const payload = new Uint8Array(12 + data.byteLength);
      payload.set(iv); payload.set(new Uint8Array(data), 12);
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: payload });
      if (!response.ok) throw new Error("Transfer is unavailable. Download a JSON backup instead.");
      const { id } = await response.json();
      if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) throw new Error("Invalid transfer response.");
      setCode(`${id}.${encode(secret)}`); setStatus("Copy the entire code. Anyone with it can open this copy for 24 hours.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Couldn’t create a transfer."); }
    finally { setBusy(false); }
  }
  async function receive() {
    const match = /^([a-f0-9]{32})\.([a-zA-Z0-9_-]{43})$/.exec(restore.trim());
    if (!match) { setStatus("Enter the entire transfer code."); return; }
    setBusy(true); setStatus("");
    try {
      const response = await fetch(`${url}?id=${match[1]}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Missing or expired transfer. Ask for a new code.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      const key = await crypto.subtle.importKey("raw", decode(match[2]), "AES-GCM", false, ["decrypt"]);
      const decoded = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
      const item = normalizeResume(JSON.parse(new TextDecoder().decode(decoded)));
      if (!item) throw new Error("Invalid resume backup.");
      onImport(item);
    } catch (e) { setStatus(e instanceof Error && e.name !== "OperationError" ? e.message : "This transfer code doesn’t match the encrypted backup."); }
    finally { setBusy(false); }
  }
  return <section className="transfer-box">
    <h3 className="dialog-subheading"><LockKeyhole size={16} /> Encrypted device transfer</h3>
    <p>Optional: create a temporary, encrypted server copy for another device. You keep the decryption key, and the code expires after 24 hours.</p>
    <button type="button" className="secondary-button" onClick={() => void create()} disabled={busy}>Create transfer code</button>
    {code && <label className="form-label">Your transfer code<input className="studio-input" readOnly value={code} onFocus={(e) => e.target.select()} /></label>}
    <form className="transfer-form" onSubmit={(e) => { e.preventDefault(); void receive(); }}><input className="studio-input" aria-label="Paste transfer code" placeholder="Paste a transfer code" value={restore} maxLength={100} onChange={(e) => setRestore(e.target.value)} /><button className="secondary-button" disabled={busy || !restore.trim()}>Import copy</button></form>
    {status && <p role="status">{status}</p>}
  </section>;
}
