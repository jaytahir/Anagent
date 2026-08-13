"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseAdmin, getCategoryMap, slugify, upsertTool } from "@/lib/ingest/common";

const VALID_INTERFACE_TYPES = new Set(["mcp", "api", "cli", "sdk", "plugin"]);

interface SubmissionPayload {
  name?: string;
  homepage_url?: string;
  interface_type?: string;
  description?: string;
}

export async function approveSubmission(submissionId: string) {
  const admin = getSupabaseAdmin();

  const { data: submission, error: fetchError } = await admin
    .from("submissions")
    .select("*")
    .eq("id", submissionId)
    .single();
  if (fetchError || !submission) throw new Error(fetchError?.message ?? "submission not found");

  const payload = submission.payload as SubmissionPayload;
  if (!payload.name || !payload.homepage_url) {
    throw new Error("submission is missing name or homepage_url");
  }

  const categoryIdBySlug = await getCategoryMap(admin);
  const interfaceType = VALID_INTERFACE_TYPES.has(payload.interface_type ?? "")
    ? (payload.interface_type as "mcp" | "api" | "cli" | "sdk" | "plugin")
    : "sdk";

  const isRepo = /github\.com|gitlab\.com/.test(payload.homepage_url);

  const { error } = await upsertTool(
    admin,
    {
      slug: slugify(payload.name),
      name: payload.name,
      tagline: payload.description?.slice(0, 140) ?? null,
      description: payload.description ?? null,
      interface_type: interfaceType,
      repo_url: isRepo ? payload.homepage_url : null,
      homepage_url: payload.homepage_url,
      pricing_model: "unknown",
      // Human/agent-submitted, unverified by an automated source yet —
      // deliberately below the auto-ingested baseline until it accrues
      // its own signals.
      trust_score: 0.4,
      categoryText: `${payload.name} ${payload.description ?? ""}`,
    },
    "manual",
    payload.homepage_url,
    payload,
    categoryIdBySlug
  );
  if (error) throw new Error(error);

  const { data: tool } = await admin
    .from("tools")
    .select("id")
    .eq("slug", slugify(payload.name))
    .single();

  await admin
    .from("submissions")
    .update({ status: "approved", tool_id: tool?.id ?? null, reviewed_at: new Date().toISOString() })
    .eq("id", submissionId);

  revalidatePath("/admin");
  revalidatePath("/browse");
}

export async function rejectSubmission(submissionId: string) {
  const admin = getSupabaseAdmin();
  await admin
    .from("submissions")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", submissionId);

  revalidatePath("/admin");
}
