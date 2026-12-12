"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Poppins, Inter } from "next/font/google";
import { supabase } from "../../lib/supabase/client";
import { isAdminEmail } from "../../lib/admin";
import { getGenreColor } from "../../lib/genreColors";
import InkFlourish from "../../components/InkFlourish";
import CoverImage from "../../components/CoverImage";

const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const inter = Inter({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

interface Draft {
  id: string;
  title: string;
  type: string;
  created_at: string;
  submitted_at: string | null;
  user_id: string;
  is_anonymous: boolean;
  cover_image_url: string | null;
}

interface Published {
  id: number;
  title: string;
  type: string;
  published_at: string;
  skip_digest: boolean;
}

interface Writer {
  id: string;
  display_name: string | null;
}

interface PendingEdit {
  id: number;
  draft_id: number;
  user_id: string;
  title: string;
  created_at: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [writers, setWriters] = useState<Writer[]>([]);
<<<<<<< ours
  const [edits, setEdits] = useState<PendingEdit[]>([]);
=======
  const [recent, setRecent] = useState<Published[]>([]);
>>>>>>> theirs

  useEffect(() => {
    loadDrafts();
  }, []);

  async function loadDrafts() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!isAdminEmail(user?.email)) {
      router.push("/dashboard");
      return;
    }

    const { data, error } = await supabase
      .from("drafts")
      .select("*")
      .eq("status", "submitted")
      .order("submitted_at", { ascending: true });

<<<<<<< ours
    // Edits writers have sent in to already-published pieces
    const { data: editRows } = await supabase
      .from("draft_edits")
      .select("id, draft_id, user_id, title, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    setEdits(editRows ?? []);
=======
    const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const { data: recentData } = await supabase
      .from("drafts")
      .select("id, title, type, published_at, skip_digest")
      .eq("status", "published")
      .gte("published_at", since)
      .order("published_at", { ascending: false });

    if (recentData) setRecent(recentData);
>>>>>>> theirs

    if (!error && data) {
      setDrafts(data);

      const authorIds = Array.from(
        new Set([...data.map((draft) => draft.user_id), ...(editRows ?? []).map((edit) => edit.user_id)])
      );

      if (authorIds.length > 0) {
        const { data: writerData } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", authorIds);

        if (writerData) {
          setWriters(writerData);
        }
      }
    }
  }

  async function toggleDigest(piece: Published) {
    const skip = !piece.skip_digest;
    setRecent((list) =>
      list.map((p) => (p.id === piece.id ? { ...p, skip_digest: skip } : p))
    );
    const { error } = await supabase.rpc("set_digest_skip", {
      draft_id: piece.id,
      skip,
    });
    if (error) {
      setRecent((list) =>
        list.map((p) => (p.id === piece.id ? { ...p, skip_digest: !skip } : p))
      );
    }
  }

  function getWriter(userId: string) {
    return writers.find((writer) => writer.id === userId);
  }

  function typeLabel(type: string) {
    switch (type) {
      case "story":
        return "Short Story";
      case "poetry":
        return "Poetry";
      case "reflection":
        return "Reflection";
      default:
        return "Article";
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F1E8] text-[#46382F]">
      <div className="mx-auto max-w-5xl px-6 py-12 md:px-8">

        <p
          className={`${inter.className} text-[11px] font-medium uppercase tracking-[0.3em] text-[#42614A]`}
        >
          REVIEW QUEUE
        </p>

        <div className="flex items-center justify-between">
          <h1
            className={`${poppins.className} mt-3 text-4xl font-medium text-[#053400]`}
          >
            Admin Dashboard
          </h1>

          <div className="flex items-center gap-5">
            <Link
              href="/admin/competition"
              className={`${inter.className} text-sm font-medium text-[#053400] hover:underline`}
            >
              Competition entries
            </Link>
            <Link
              href="/admin/collections"
              className={`${inter.className} text-sm font-medium text-[#053400] hover:underline`}
            >
              Manage Collections →
            </Link>
          </div>
        </div>

        <InkFlourish className="mb-10 mt-2 w-[90px]" />

        {recent.length > 0 && (
          <section className="mb-10 rounded-xl border border-[#DCD4C9] bg-[#E9E2D8] p-6">
            <h2 className={`${poppins.className} text-xl font-medium text-[#053400]`}>
              Daily email
            </h2>
            <p className={`${inter.className} mt-1 text-sm text-[#70655C]`}>
              Recently published pieces. Everything is included unless you untick it
              before the email goes out (10pm Irish time).
            </p>
            <ul className="mt-4 space-y-3">
              {recent.map((piece) => (
                <li key={piece.id}>
                  <label
                    className={`${inter.className} flex cursor-pointer items-center gap-3 text-[15px] text-[#46382F]`}
                  >
                    <input
                      type="checkbox"
                      checked={!piece.skip_digest}
                      onChange={() => toggleDigest(piece)}
                      className="h-4 w-4 accent-[#053400]"
                    />
                    <span className="font-medium">{piece.title || "Untitled"}</span>
                    <span className="text-xs text-[#81766D]">
                      {typeLabel(piece.type)} ·{" "}
                      {new Date(piece.published_at).toLocaleDateString("en-IE", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="space-y-4">
          {drafts.map((draft, index) => {
            const genreColor = getGenreColor(draft.type);
            const writer = getWriter(draft.user_id);

            return (
            <Link
              key={draft.id}
              href={`/admin/review/${draft.id}`}
              style={{ animationDelay: `${index * 70}ms` }}
              className={`animate-fade-in-up flex items-start gap-5 rounded-xl border border-[#DCD4C9] border-t-4 ${genreColor.cardBorder} bg-[#E9E2D8] p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
            >
              <CoverImage
                src={draft.cover_image_url}
                type={draft.type}
                alt={draft.title}
                className="h-20 w-20 shrink-0 rounded-lg"
              />

              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={`${inter.className} rounded-full ${genreColor.badgeBg} px-3 py-1 text-xs uppercase tracking-wide ${genreColor.badgeText}`}
                  >
                    {typeLabel(draft.type)}
                  </span>

                  <span
                    className={`${inter.className} rounded-full bg-[#F5E6C8] px-3 py-1 text-xs text-[#8A6A1E]`}
                  >
                    Submitted
                  </span>

                  {draft.is_anonymous && (
                    <span
                      className={`${inter.className} rounded-full bg-[#E4EDE6] px-3 py-1 text-xs text-[#2E5138]`}
                    >
                      Anonymous to readers
                    </span>
                  )}
                </div>

                <h2
                  className={`${poppins.className} text-2xl font-medium text-[#46382F]`}
                >
                  {draft.title || "Untitled"}
                </h2>

                <p className={`${inter.className} mt-1 text-sm text-[#81766D]`}>
                  {writer?.display_name || "Qalam Writer"}
                </p>

                <p className={`${inter.className} mt-2 text-sm text-[#81766D]`}>
                  Click to review →
                </p>
              </div>
            </Link>
            );
          })}

          {edits.length > 0 && (
            <div className="pt-4">
              <h2 className={`${poppins.className} mb-1 text-2xl font-medium text-[#053400]`}>
                Edits to published pieces
              </h2>
              <p className={`${inter.className} mb-4 text-sm text-[#81766D]`}>
                These pieces are live and unchanged. Approving an edit updates the text only; the date and position stay the same.
              </p>
              <div className="space-y-3">
                {edits.map((edit) => (
                  <Link
                    key={edit.id}
                    href={`/admin/edits/${edit.id}`}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#DCD4C9] bg-[#E9E2D8] p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <span className={`${inter.className} rounded-full bg-[#F5E6C8] px-3 py-1 text-xs text-[#8A6A1E]`}>
                        Edit
                      </span>
                      <h3 className={`${poppins.className} mt-2 truncate text-xl font-medium text-[#46382F]`}>
                        {edit.title || "Untitled"}
                      </h3>
                      <p className={`${inter.className} mt-1 text-sm text-[#81766D]`}>
                        {getWriter(edit.user_id)?.display_name || "Qalam Writer"}
                      </p>
                    </div>
                    <span className={`${inter.className} shrink-0 text-sm text-[#81766D]`}>Review →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {drafts.length === 0 && edits.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#DCD4C9] p-10 text-center">
              <p className={`${inter.className} text-[#70655C]`}>
                No submitted articles.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
