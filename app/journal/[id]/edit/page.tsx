"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "../../../../lib/supabase/client";
import RichTextEditor from "../../../../components/RichTextEditor";
import { useToast } from "../../../../components/ToastProvider";
import AyahLoader from "../../../../components/AyahLoader";
import { Button, ButtonLink } from "../../../../components/ui/Button";

const headingFont = "font-[family-name:var(--font-heading)]";
const bodyFont = "font-[family-name:var(--font-body)]";

interface LiveDraft {
  id: number;
  title: string;
  content: string;
  status: string;
  user_id: string;
}

interface DraftEdit {
  id: number;
  title: string;
  content: string;
  status: "pending" | "approved" | "rejected";
  feedback: string | null;
}

/**
 * Update a piece that is already published. The change is saved as a pending
 * edit and reviewed like any submission; the live piece (and its date and
 * place on the site) is not touched until an admin approves it, and even then
 * only its text changes.
 */
export default function EditPublishedPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [original, setOriginal] = useState({ title: "", content: "" });
  const [pending, setPending] = useState<DraftEdit | null>(null);
  const [returned, setReturned] = useState<DraftEdit | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(`/journal/${id}/edit`)}`);
        return;
      }

      const { data: draft } = await supabase
        .from("drafts")
        .select("id, title, content, status, user_id")
        .eq("id", id)
        .maybeSingle<LiveDraft>();

      // Only the author can update, and only once it's published
      if (!draft || draft.user_id !== user.id) {
        router.replace("/dashboard");
        return;
      }
      if (draft.status !== "published") {
        router.replace(`/editor?id=${draft.id}`);
        return;
      }

      const { data: latest } = await supabase
        .from("draft_edits")
        .select("id, title, content, status, feedback")
        .eq("draft_id", draft.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<DraftEdit>();

      setOriginal({ title: draft.title ?? "", content: draft.content ?? "" });

      if (latest?.status === "pending") {
        setPending(latest);
        setTitle(latest.title);
        setContent(latest.content);
      } else if (latest?.status === "rejected") {
        // Start from what they last sent, with the feedback shown above
        setReturned(latest);
        setTitle(latest.title);
        setContent(latest.content);
      } else {
        setTitle(draft.title ?? "");
        setContent(draft.content ?? "");
      }

      setLoading(false);
    }
    load();
  }, [id, router]);

  const unchanged =
    title.trim() === original.title.trim() && content.trim() === original.content.trim();

  async function submit() {
    if (!title.trim() && !content.trim()) {
      showToast("Write something first.", "error");
      return;
    }
    if (unchanged) {
      showToast("Nothing has changed yet.", "error");
      return;
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }

    let editId = pending?.id ?? null;

    if (pending) {
      const { error } = await supabase
        .from("draft_edits")
        .update({ title, content })
        .eq("id", pending.id);
      if (error) {
        showToast(error.message, "error");
        setSaving(false);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("draft_edits")
        .insert({ draft_id: Number(id), user_id: user.id, title, content })
        .select("id")
        .single();
      if (error || !data) {
        showToast(error?.message ?? "Could not save your edit.", "error");
        setSaving(false);
        return;
      }
      editId = data.id;
    }

    // Tell the team there's an edit to look at (only when it's newly sent in,
    // not every time the writer tweaks one that's already waiting)
    if (!pending && editId) {
      try {
        await fetch("/api/notify-edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ editId }),
        });
      } catch {}
    }

    showToast(
      "Edit sent for review. Your piece stays as it is, with its original date, until it's approved.",
      "success"
    );
    router.push("/dashboard");
  }

  async function withdraw() {
    if (!pending) return;
    setSaving(true);
    const { error } = await supabase.from("draft_edits").delete().eq("id", pending.id);
    if (error) {
      showToast(error.message, "error");
      setSaving(false);
      return;
    }
    showToast("Edit withdrawn.", "success");
    router.push("/dashboard");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-cream">
        <AyahLoader />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-cream text-ink-900">
      <div className="mx-auto max-w-4xl px-6 py-12 md:px-8">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <ButtonLink href="/dashboard" variant="secondary" className={bodyFont}>
            ← Dashboard
          </ButtonLink>

          <div className="flex items-center gap-3">
            {pending && (
              <Button variant="secondary" onClick={withdraw} disabled={saving} className={bodyFont}>
                Withdraw edit
              </Button>
            )}
            <Button onClick={submit} disabled={saving || unchanged} className={bodyFont}>
              {saving ? "Sending..." : pending ? "Update edit" : "Submit edit"}
            </Button>
          </div>
        </div>

        <div className="mb-8 rounded-xl border border-border bg-cream-card px-5 py-4">
          <p className={`${bodyFont} text-xs font-medium uppercase tracking-[0.2em] text-brand-600`}>
            Editing a published piece
          </p>
          <p className={`${bodyFont} mt-2 text-[15px] leading-6 text-ink-900`}>
            {pending
              ? "Your edit is waiting for review. Until it's approved, your piece stays as it is. You can still change it here."
              : "Your changes will be reviewed before they go live. Until then your piece stays exactly as it is, and it keeps its original date and place on Qalam."}
          </p>
        </div>

        {returned && (
          <div className="mb-8 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
            <p className="mb-1 text-sm font-medium">Your last edit was sent back with feedback:</p>
            <p className="text-sm">{returned.feedback}</p>
          </div>
        )}

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled"
          className={`${headingFont} mb-4 w-full border-none bg-transparent text-5xl font-medium text-brand-900 outline-none placeholder:text-[#B8AF9F] md:text-6xl`}
        />

        <RichTextEditor value={content} onChange={setContent} />
      </div>
    </main>
  );
}
