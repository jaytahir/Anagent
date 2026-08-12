"use client";

import { useState } from "react";

const inputClass =
  "w-full border border-line rounded-lg px-3 py-2 bg-paper-raised text-ink placeholder:text-ink-soft/70 focus:outline-none focus:ring-2 focus:ring-accent";

export default function Submit() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    const form = new FormData(e.currentTarget);
    const payload = {
      submitted_via: "form",
      name: form.get("name"),
      homepage_url: form.get("homepage_url"),
      interface_type: form.get("interface_type"),
      description: form.get("description"),
    };
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setStatus(res.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className="max-w-xl mx-auto px-6 py-14">
        <h1 className="text-2xl font-semibold tracking-tight mb-3">Submitted</h1>
        <p className="text-ink-soft">
          Your tool is in the review queue. Approved listings appear in{" "}
          <a href="/browse" className="underline decoration-line hover:decoration-ink">
            Browse
          </a>{" "}
          once reviewed.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-6 py-14">
      <h1 className="text-2xl font-semibold tracking-tight mb-2">Submit a tool</h1>
      <p className="text-ink-soft mb-8">
        Every submission is reviewed before it&apos;s listed. Building an agent
        and want to submit programmatically instead? See{" "}
        <a href="/for-agents" className="underline decoration-line hover:decoration-ink">
          /for-agents
        </a>
        .
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm">
          Name
          <input name="name" required className={inputClass} placeholder="BrowserPilot MCP" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Homepage or repo URL
          <input
            name="homepage_url"
            type="url"
            required
            className={inputClass}
            placeholder="https://github.com/you/your-tool"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Interface type
          <select name="interface_type" className={inputClass} defaultValue="mcp">
            <option value="mcp">MCP server</option>
            <option value="api">API</option>
            <option value="cli">CLI</option>
            <option value="sdk">SDK</option>
            <option value="plugin">Plugin</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          What does it do?
          <textarea
            name="description"
            required
            rows={4}
            className={inputClass}
            placeholder="One or two sentences an agent could act on."
          />
        </label>
        <button
          type="submit"
          disabled={status === "sending"}
          className="mt-2 bg-ink text-paper rounded-lg px-4 py-2.5 font-medium hover:opacity-90 disabled:opacity-50"
        >
          {status === "sending" ? "Submitting…" : "Submit for review"}
        </button>
        {status === "error" && (
          <p className="text-sm text-amber">
            Something went wrong — try again in a moment.
          </p>
        )}
      </form>
    </div>
  );
}
