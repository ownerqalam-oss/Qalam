"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";
import { useToast } from "../../components/ToastProvider";
import ConfirmDialog from "../../components/ConfirmDialog";
import AyahLoader from "../../components/AyahLoader";
import { getGenreColor } from "../../lib/genreColors";
import InkFlourish from "../../components/InkFlourish";
import CoverImage from "../../components/CoverImage";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

const headingFont = "font-[family-name:var(--font-heading)]";
const bodyFont = "font-[family-name:var(--font-body)]";

interface Draft {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  status: string;
  type: string;
  feedback: string | null;
}

interface Profile {
  id: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
}

interface SavedArticle {
  id: string;
  title: string;
  type: string;
  cover_image_url: string | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savedArticles, setSavedArticles] = useState<SavedArticle[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState<string | null>(null);

  const [editStates, setEditStates] = useState<
    Record<string, { status: string; feedback: string | null }>
  >({});
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error("Auth error:", userError.message);
        setLoading(false);
        return;
      }

      if (!user) {
        setLoading(false);
        return;
      }

      /*
       * LOAD DRAFTS
       */
      const { data: draftData, error: draftError } = await supabase
        .from("drafts")
        .select("id, title, created_at, updated_at, status, type, feedback")
        .eq("user_id", user.id)
        // The FIGO reflection is kept off the author's own dashboard.
        .neq("id", 106)
        .order("created_at", { ascending: false });

      if (draftError) {
        console.error("Error loading drafts:", draftError);
      }

      if (draftData) {
        setDrafts(draftData);
      }

      /*
       * LOAD EDITS to published pieces (the latest per piece)
       */
      const { data: editData } = await supabase
        .from("draft_edits")
        .select("draft_id, status, feedback, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (editData) {
        const latest: Record<string, { status: string; feedback: string | null }> = {};
        for (const row of editData) {
          const key = String(row.draft_id);
          if (!latest[key]) latest[key] = { status: row.status, feedback: row.feedback };
        }
        setEditStates(latest);
      }

      /*
       * LOAD SAVED ARTICLES
       */
      const { data: bookmarkData, error: bookmarkError } = await supabase
        .from("bookmarks")
        .select("draft:drafts(id, title, type, cover_image_url)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (bookmarkError) {
        console.error("Error loading saved articles:", bookmarkError);
      }

      if (bookmarkData) {
        const articles: SavedArticle[] = [];

        for (const row of bookmarkData) {
          const draft = Array.isArray(row.draft) ? row.draft[0] : row.draft;
          if (draft) articles.push(draft);
        }

        setSavedArticles(articles);
      }

      /*
       * LOAD PROFILE
       */
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, display_name, bio, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error(
          "Error loading profile:",
          JSON.stringify(profileError, null, 2)
        );
      }

      /*
       * PROFILE DOES NOT EXIST
       * Create it automatically.
       */
      let resolvedProfile: Profile | null = profileData ?? null;

      if (!profileData) {
        const { data: createdProfile, error: createProfileError } =
          await supabase
            .from("profiles")
            .insert({
              id: user.id,
              display_name: null,
              bio: null,
              avatar_url: null,
            })
            .select("id, display_name, bio, avatar_url")
            .single();

        if (createProfileError) {
          console.error(
            "Error creating profile:",
            JSON.stringify(createProfileError, null, 2)
          );

          /*
           * Even if creation fails, keep the dashboard usable.
           * This gives the user a temporary profile object.
           */
          resolvedProfile = {
            id: user.id,
            display_name: null,
            bio: null,
            avatar_url: null,
          };
        } else if (createdProfile) {
          resolvedProfile = createdProfile;
        }
      }

      /*
       * New or incomplete profiles never got a chance to set a
       * display name because nothing routed users to
       * /complete-profile. Send them there before showing the
       * dashboard instead of silently defaulting to "Qalam Writer".
       */
      if (!resolvedProfile?.display_name) {
        router.push("/complete-profile");
        return;
      }

      setProfile(resolvedProfile);
    } catch (error) {
      console.error("Dashboard error:", error);
    }

    setLoading(false);
  }

  async function uploadAvatar(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    try {
      const file = event.target.files?.[0];

      if (!file) return;

      if (!file.type.startsWith("image/")) {
        showToast("Please select an image.", "error");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showToast("Image must be smaller than 5MB.", "error");
        return;
      }

      setUploading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        showToast("You must be logged in.", "error");
        setUploading(false);
        return;
      }

      const filePath = `${user.id}/avatar-${Date.now()}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        console.error(
          "Upload error:",
          JSON.stringify(uploadError, null, 2)
        );
        showToast(uploadError.message, "error");
        setUploading(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const avatarUrl = `${publicUrl}?t=${Date.now()}`;

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          avatar_url: avatarUrl,
        })
        .eq("id", user.id);

      if (profileError) {
        console.error(
          "Profile update error:",
          JSON.stringify(profileError, null, 2)
        );
        showToast(profileError.message, "error");
        setUploading(false);
        return;
      }

      setProfile((current) =>
        current
          ? {
              ...current,
              avatar_url: avatarUrl,
            }
          : current
      );

      showToast("Profile picture updated!", "success");
    } catch (error) {
      console.error("Avatar upload error:", error);
      showToast("Something went wrong uploading your picture.", "error");
    }

    setUploading(false);
  }

  function startEditingProfile() {
    setEditName(profile?.display_name || "");
    setEditBio(profile?.bio || "");
    setEditingProfile(true);
  }

  async function saveProfile() {
    if (!editName.trim()) {
      showToast("Please enter your name.", "error");
      return;
    }

    setSavingProfile(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      showToast("You must be logged in.", "error");
      setSavingProfile(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: editName.trim(),
        bio: editBio.trim() || null,
      })
      .eq("id", user.id);

    if (error) {
      showToast(error.message, "error");
      setSavingProfile(false);
      return;
    }

    setProfile((current) =>
      current
        ? { ...current, display_name: editName.trim(), bio: editBio.trim() || null }
        : current
    );

    setSavingProfile(false);
    setEditingProfile(false);
    showToast("Profile updated.", "success");
  }

  async function deleteDraft(id: string) {
    const { error } = await supabase
      .from("drafts")
      .delete()
      .eq("id", id);

    if (error) {
      showToast(error.message, "error");
      return;
    }

    setDrafts((current) =>
      current.filter((draft) => draft.id !== id)
    );
  }

  function typeLabel(type: string) {
    switch (type) {
      case "reflection":
        return "Reflection";
      case "poetry":
        return "Poetry";
      case "story":
        return "Short Story";
      default:
        return "Article";
    }
  }

  const pendingDrafts = drafts.filter((draft) => draft.status === "submitted");
  const publishedDrafts = drafts.filter((draft) => draft.status === "published");
  const otherDrafts = drafts.filter(
    (draft) => draft.status !== "submitted" && draft.status !== "published"
  );

  const continueDraft = [...drafts]
    .filter((draft) => draft.status === "draft")
    .sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )[0];

  function renderDraftCard(draft: Draft, index: number) {
    const genreColor = getGenreColor(draft.type);

    return (
      <Card
        key={draft.id}
        style={{ animationDelay: `${index * 70}ms` }}
        className={`animate-fade-in-up flex items-center justify-between border-t-4 ${genreColor.cardBorder} p-5`}
      >

        <Link
          href={
            draft.status === "published"
              ? `/journal/${draft.id}/edit`
              : `/editor?id=${draft.id}`
          }
          className="flex-1"
        >

          <div className="mb-2 flex items-center gap-2">

            <span
              className={`${bodyFont} rounded-full ${genreColor.badgeBg} px-3 py-1 text-xs uppercase tracking-wide ${genreColor.badgeText}`}
            >
              {typeLabel(draft.type)}
            </span>

            <span
              className={`${bodyFont} rounded-full px-3 py-1 text-xs capitalize ${
                draft.status === "rejected"
                  ? "bg-red-100 text-red-700"
                  : "bg-brand-100 text-brand-800"
              }`}
            >
              {draft.status}
            </span>

            {draft.status === "published" && editStates[String(draft.id)]?.status === "pending" && (
              <span className={`${bodyFont} rounded-full bg-gold-100 px-3 py-1 text-xs text-gold-700`}>
                Edit under review
              </span>
            )}

          </div>

          <h3
            className={`${headingFont} text-xl font-medium text-ink-900`}
          >
            {draft.title || "Untitled"}
          </h3>

          <p
            className={`${bodyFont} mt-2 text-sm text-ink-400`}
          >
            {draft.created_at
              ? new Date(draft.created_at).toLocaleDateString(
                  "en-GB",
                  { day: "numeric", month: "short", year: "numeric" }
                )
              : ""}
          </p>

          {draft.status === "published" && editStates[String(draft.id)]?.status === "rejected" && (
            <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
              <span className="font-medium">Your edit was sent back: </span>
              {editStates[String(draft.id)]?.feedback}
            </p>
          )}

          {draft.status === "rejected" && draft.feedback && (
            <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
              <span className="font-medium">Feedback: </span>
              {draft.feedback}
            </p>
          )}

        </Link>

        <button
          onClick={() => setDraftToDelete(draft.id)}
          disabled={draft.status === "submitted"}
          className={`${bodyFont} rounded-full border border-red-300 px-4 py-2 text-sm text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:hover:bg-transparent`}
        >
          Delete
        </button>

      </Card>
    );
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
      <div className="mx-auto max-w-5xl px-6 py-12 md:px-8">

        {/* HEADER */}
        <div className="flex items-center justify-between">
          <div>
            <h1
              className={`${headingFont} text-4xl font-medium text-brand-900`}
            >
              Dashboard
            </h1>

            <InkFlourish className="mt-2 w-[90px]" />
          </div>

          <ButtonLink href="/editor" className={bodyFont}>
            New Draft
          </ButtonLink>
        </div>

        {/* CONTINUE DRAFT */}
        {continueDraft && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-brand-50 px-6 py-4">
            <p className={`${bodyFont} text-sm text-ink-900`}>
              You have an unfinished piece —{" "}
              <span className="font-medium">
                {continueDraft.title || "Untitled"}
              </span>
              . Pick up where you left off.
            </p>

            <ButtonLink
              href={`/editor?id=${continueDraft.id}`}
              variant="secondary"
              className={bodyFont}
            >
              Continue writing →
            </ButtonLink>
          </div>
        )}

        {/* PROFILE */}
        <section className="mt-10 rounded-2xl border border-border bg-cream-card p-6">

          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">

            {/* PROFILE IMAGE */}
            <div className="relative">

              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || "Profile"}
                  className="h-24 w-24 rounded-full object-cover"
                />
              ) : (
                <div
                  className={`${headingFont} flex h-24 w-24 items-center justify-center rounded-full bg-brand-900 text-3xl font-medium text-white`}
                >
                  {(profile?.display_name || "Q")[0].toUpperCase()}
                </div>
              )}

            </div>

            {/* PROFILE INFO */}
            <div className="flex-1">

              <p
                className={`${bodyFont} text-xs font-medium uppercase tracking-[0.2em] text-ink-400`}
              >
                Your Profile
              </p>

              {editingProfile ? (
                <div className="mt-2 space-y-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Your name"
                    className={`${bodyFont} w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-900`}
                  />

                  <textarea
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="A short bio (optional)"
                    rows={3}
                    className={`${bodyFont} w-full resize-none rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-900`}
                  />

                  <div className="flex gap-2">
                    <Button
                      onClick={saveProfile}
                      disabled={savingProfile}
                      className={bodyFont}
                    >
                      {savingProfile ? "Saving..." : "Save"}
                    </Button>

                    <Button
                      variant="secondary"
                      onClick={() => setEditingProfile(false)}
                      disabled={savingProfile}
                      className={bodyFont}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <h2
                    className={`${headingFont} mt-1 text-2xl font-medium text-ink-900`}
                  >
                    {profile?.display_name || "Qalam Writer"}
                  </h2>

                  {profile?.bio && (
                    <p
                      className={`${bodyFont} mt-2 max-w-xl text-sm text-ink-600`}
                    >
                      {profile.bio}
                    </p>
                  )}
                </>
              )}

            </div>

            {/* UPLOAD */}
            <div>

              <div className="flex items-center gap-2">
                {!editingProfile && (
                  <Button
                    variant="secondary"
                    onClick={startEditingProfile}
                    className={bodyFont}
                  >
                    Edit
                  </Button>
                )}

                <label
                  htmlFor="avatar-upload"
                  className={`${bodyFont} inline-flex cursor-pointer items-center rounded-full border border-border px-4 py-2 text-sm font-medium text-ink-900 transition hover:border-brand-900 ${
                    uploading
                      ? "pointer-events-none opacity-50"
                      : ""
                  }`}
                >
                  {uploading
                    ? "Uploading..."
                    : profile?.avatar_url
                    ? "Change Picture"
                    : "Upload Picture"}
                </label>
              </div>

              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={uploadAvatar}
                className="hidden"
                disabled={uploading}
              />

              <p
                className={`${bodyFont} mt-2 text-xs text-ink-600`}
              >
                JPG, PNG or WebP · Max 5MB
              </p>

            </div>

          </div>

        </section>

        {/* PENDING REVIEW */}
        {pendingDrafts.length > 0 && (
          <div className="mt-10">
            <h2
              className={`${headingFont} text-2xl font-medium text-brand-900`}
            >
              Pending Review
            </h2>

            <p className={`${bodyFont} mt-1 mb-4 text-sm text-ink-600`}>
              Submitted and waiting on an admin - it&apos;ll stay right here until it&apos;s reviewed.
            </p>

            <div className="space-y-4">
              {pendingDrafts.map((draft, index) =>
                renderDraftCard(draft, index)
              )}
            </div>
          </div>
        )}

        {/* PUBLISHED */}
        {publishedDrafts.length > 0 && (
          <div className="mt-10">
            <h2
              className={`${headingFont} text-2xl font-medium text-brand-900`}
            >
              Published
            </h2>

            <InkFlourish className="mt-2 mb-4 w-[70px]" />

            <div className="space-y-4">
              {publishedDrafts.map((draft, index) =>
                renderDraftCard(draft, index)
              )}
            </div>
          </div>
        )}

        {/* DRAFTS */}
        {pendingDrafts.length === 0 &&
        publishedDrafts.length === 0 &&
        otherDrafts.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-border p-10 text-center">

            <p className={`${bodyFont} text-ink-600`}>
              You don't have any drafts yet.
            </p>

            <ButtonLink href="/editor" className={`${bodyFont} mt-4`}>
              Start Writing
            </ButtonLink>

          </div>
        ) : (
          otherDrafts.length > 0 && (
            <div className="mt-10">
              <h2
                className={`${headingFont} text-2xl font-medium text-brand-900`}
              >
                Drafts
              </h2>

              <InkFlourish className="mt-2 mb-4 w-[70px]" />

              <div className="space-y-4">
                {otherDrafts.map((draft, index) => renderDraftCard(draft, index))}
              </div>
            </div>
          )
        )}

        {/* SAVED ARTICLES */}
        {savedArticles.length > 0 && (
          <div className="mt-14">
            <h2
              className={`${headingFont} text-2xl font-medium text-brand-900`}
            >
              Saved
            </h2>

            <InkFlourish className="mt-2 w-[70px]" />

            <div className="mt-6 space-y-4">
              {savedArticles.map((article) => {
                const genreColor = getGenreColor(article.type);

                return (
                  <Link
                    key={article.id}
                    href={`/journal/${article.id}`}
                    className={`flex items-center gap-4 rounded-xl border border-border border-t-4 ${genreColor.cardBorder} bg-cream-hover p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
                  >
                    <CoverImage
                      src={article.cover_image_url}
                      type={article.type}
                      alt={article.title}
                      className="h-14 w-14 shrink-0 rounded-lg"
                    />

                    <h3
                      className={`${headingFont} text-base font-medium text-ink-900`}
                    >
                      {article.title}
                    </h3>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

      </div>

      <ConfirmDialog
        open={draftToDelete !== null}
        title="Delete this draft?"
        message="This can't be undone."
        confirmLabel="Delete"
        onCancel={() => setDraftToDelete(null)}
        onConfirm={() => {
          if (draftToDelete) deleteDraft(draftToDelete);
          setDraftToDelete(null);
        }}
      />
    </main>
  );
}
