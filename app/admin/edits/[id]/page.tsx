"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Poppins, Inter } from "next/font/google";
import { supabase } from "../../../../lib/supabase/client";
import { isAdminEmail } from "../../../../lib/admin";
import { useToast } from "../../../../components/ToastProvider";
import AyahLoader from "../../../../components/AyahLoader";

const poppins = Poppins({ weight: ["400", "500", "600", "700"], subsets: ["latin"] });
const inter = Inter({ weight: ["400", "500", "600"], subsets: ["latin"] });

interface Edit {
  id: number;
  draft_id: number;
  user_id: string;
  title: string;
  content: string;
  status: string;
}

interface Live {
  id: number;
  title: string;
  content: string;
}

// Approving an edit replaces the live text and nothing else: the piece keeps
// its date, its place and its status (see migration 0016).
export default function ReviewEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();

  const [edit, setEdit] = useState<Edit | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [writerName, setWriterName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!isAdminEmail(user?.email)) {
        router.push("/dashboard");
        return;
      }

      const { data: editRow } = await supabase
        .from("draft_edits")
        .select("id, draft_id, user_id, title, content, status")
        .eq("id", id)
        .maybeSingle<Edit>();

      if (editRow) {
        setEdit(editRow);
        const [{ data: liveRow }, { data: profile }] = await Promise.all([
          supabase.from("drafts").select("id, title, content").eq("id", editRow.draft_id).maybeSingle<Live>(),
          supabase.from("profiles").select("display_name").eq("id", editRow.user_id).maybeSingle(),
        ]);
        setLive(liveRow ?? null);
        setWriterName(profile?.display_name ?? null);
      }
      setLoading(false);
    }
    load();
  }, [id, router]);

  async function emailWriter(editId: number) {
    try {
      const res = await fetch("/api/notify-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ editId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function approve() {
    if (!edit) return;
    setBusy(true);
    const { error } = await supabase.rpc("approve_draft_edit", { edit_id: edit.id });
    if (error) {
      showToast(error.message, "error");
      setBusy(false);
      return;
    }
    const emailed = await emailWriter(edit.id);
    showToast(emailed ? "Edit approved. The writer has been emailed." : "Edit approved. The email to the writer didn't send.", emailed ? "success" : "error");
    router.push("/admin");
  }

  async function reject() {
    if (!edit) return;
    if (!rejectReason.trim()) {
      showToast("Please explain what needs to change.", "error");
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("reject_draft_edit", { edit_id: edit.id, reason: rejectReason.trim() });
    if (error) {
      showToast(error.message, "error");
      setBusy(false);
      return;
    }
    const emailed = await emailWriter(edit.id);
    showToast(emailed ? "Sent back. The writer has been emailed." : "Sent back, but the email to the writer didn't send.", emailed ? "success" : "error");
    router.push("/admin");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F1E8]">
        <AyahLoader />
      </main>
    );
  }

  if (!edit || !live) {
    return (
      <main className="min-h-screen bg-[#F7F1E8] text-[#46382F]">
        <div className={`${inter.className} mx-auto max-w-4xl px-6 py-20`}>Edit not found.</div>
      </main>
    );
  }

  const decided = edit.status !== "pending";

  return (
    <main className="min-h-screen bg-[#F7F1E8] text-[#46382F]">
      <div className="mx-auto max-w-6xl px-6 py-12 md:px-8">
        <Link href="/admin" className={`${inter.className} mb-8 inline-block text-sm text-[#81766D] transition hover:text-[#053400]`}>
          ← Back to Admin
        </Link>

        <p className={`${inter.className} text-[11px] font-medium uppercase tracking-[0.3em] text-[#42614A]`}>
          EDIT TO A PUBLISHED PIECE
        </p>
        <p className={`${inter.className} mt-2 text-sm text-[#81766D]`}>
          By {writerName || "a Qalam writer"}. The live piece is unchanged until you approve; approving replaces the text only and keeps its date and position.{" "}
          <Link href={`/journal/${live.id}`} className="underline">View the live piece</Link>
        </p>

        {decided && (
          <p className={`${inter.className} mt-4 rounded-lg bg-[#F5E6C8] px-4 py-3 text-sm text-[#8A6A1E] capitalize`}>
            This edit was already {edit.status}.
          </p>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section>
            <h2 className={`${inter.className} mb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#81766D]`}>Live now</h2>
            <div className="rounded-xl border border-[#DCD4C9] bg-white/60 p-6">
              <h3 className={`${poppins.className} mb-4 text-2xl font-medium text-[#053400]`}>{live.title}</h3>
              <article className="prose max-w-none writing-body" dangerouslySetInnerHTML={{ __html: live.content }} />
            </div>
          </section>
          <section>
            <h2 className={`${inter.className} mb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#42614A]`}>Proposed edit</h2>
            <div className="rounded-xl border-2 border-[#42614A]/40 bg-white p-6">
              <h3 className={`${poppins.className} mb-4 text-2xl font-medium text-[#053400]`}>{edit.title}</h3>
              <article className="prose max-w-none writing-body" dangerouslySetInnerHTML={{ __html: edit.content }} />
            </div>
          </section>
        </div>

        {!decided && (
          <>
            <div className="mt-10 flex gap-4">
              <button
                onClick={approve}
                disabled={busy}
                className={`${inter.className} rounded-full bg-[#053400] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#0B4D2B] active:scale-95 disabled:opacity-60`}
              >
                Approve edit
              </button>
            </div>

            <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-6">
              <label className={`${inter.className} mb-2 block text-sm font-medium text-red-900`}>Send back with feedback</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain what needs to change before this edit can go live..."
                rows={4}
                className={`${inter.className} w-full resize-none rounded-lg border border-red-300 bg-white px-4 py-3 text-sm text-[#46382F] outline-none focus:border-red-500`}
              />
              <button
                onClick={reject}
                disabled={busy}
                className={`${inter.className} mt-4 rounded-full border border-red-300 px-6 py-3 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-60`}
              >
                Send back
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
