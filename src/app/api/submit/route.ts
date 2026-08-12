import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// Both humans (via /submit) and agents (direct POST) land here, in the
// review queue described in the spec — nothing auto-publishes from
// this route in P0.
export async function POST(req: NextRequest) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("name" in payload) ||
    !("homepage_url" in payload)
  ) {
    return NextResponse.json(
      { error: "name and homepage_url are required" },
      { status: 400 }
    );
  }

  // The web form always posts submitted_via: "form"; direct API callers
  // (agents) are asked to self-identify in /for-agents docs. Default to
  // "agent" for anything hitting this route without the form's marker.
  const submittedByType =
    (payload as { submitted_via?: string }).submitted_via === "form" ? "human" : "agent";

  const { error } = await supabase.from("submissions").insert({
    submitted_by_type: submittedByType,
    payload,
    status: "pending",
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ status: "received", queued_for_review: true }, { status: 201 });
}
