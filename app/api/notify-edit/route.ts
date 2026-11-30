import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ADMIN_EMAILS, isAdminEmail } from "../../../lib/admin";
import { createAdminClient } from "../../../lib/supabase/admin";

// Emails about an edit to an already-published piece. One route, two
// directions, decided from who is calling and the edit's state in the
// database (never from the request body):
//   - the writer, right after sending an edit in (pending): emails the admins
//   - an admin, right after approving or returning it: emails the writer
// None of this touches the "new post" digest or follower alerts; the piece
// keeps its original date.

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function layout(body: string) {
  return `<div style="font-family:Georgia,'Times New Roman',serif;color:#46382F;max-width:560px;margin:0 auto;padding:24px;background:#F7F1E8;">
    <p style="margin:0 0 20px;font-size:22px;color:#053400;">Qalam</p>
    ${body}
    <p style="margin:28px 0 0;font-size:13px;color:#70655C;">With thanks,<br>The Qalam team</p>
  </div>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0;"><a href="${href}" style="display:inline-block;background:#8A2E2A;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-family:Arial,sans-serif;font-size:15px;">${label}</a></p>`;

async function send(apiKey: string, to: string[], subject: string, html: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "Qalam <notifications@qalam.ie>", to, subject, html }),
  });
  if (!response.ok) console.error("Resend API error:", await response.text());
  return response.ok;
}

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll() {} } }
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const { editId } = await request.json();
  if (!editId) {
    return NextResponse.json({ error: "Missing editId" }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set");
    return NextResponse.json({ error: "Email service not configured" }, { status: 500 });
  }

  const admin = createAdminClient();
  const { data: edit } = await admin
    .from("draft_edits")
    .select("id, draft_id, user_id, status, feedback")
    .eq("id", editId)
    .maybeSingle();
  if (!edit) {
    return NextResponse.json({ error: "Edit not found" }, { status: 404 });
  }

  const { data: draft } = await admin
    .from("drafts")
    .select("id, title, type")
    .eq("id", edit.draft_id)
    .maybeSingle();
  const title = escapeHtml(draft?.title || "Untitled");

  // Writer -> admins: an edit is waiting
  if (edit.status === "pending") {
    if (user.id !== edit.user_id) {
      return NextResponse.json({ error: "Not your edit" }, { status: 403 });
    }
    const ok = await send(
      apiKey,
      ADMIN_EMAILS,
      `Edit to review: ${draft?.title || "Untitled"}`,
      `<p>A writer has sent in an edit to a published ${escapeHtml(draft?.type || "piece")} on Qalam.</p>
       <p><strong>${title}</strong></p>
       <p>It stays unchanged, with its original date, until you approve it.</p>
       <p><a href="https://qalam.ie/admin/edits/${edit.id}">Review the edit</a></p>`
    );
    return ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Failed to send email" }, { status: 502 });
  }

  // Admin -> writer: the decision
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }

  const [{ data: authUser }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(edit.user_id),
    admin.from("profiles").select("display_name").eq("id", edit.user_id).maybeSingle(),
  ]);
  const to = authUser.user?.email;
  if (!to) {
    return NextResponse.json({ skipped: "writer has no email" });
  }
  const greeting = `<p>Assalamu alaykum${profile?.display_name ? ` ${escapeHtml(profile.display_name)}` : ""},</p>`;

  const message =
    edit.status === "approved"
      ? {
          subject: `Your edit is live: ${draft?.title || "Untitled"}`,
          html: layout(`${greeting}
            <p>Your edit to <strong>${title}</strong> has been approved and is now live on Qalam.</p>
            ${button(`https://qalam.ie/journal/${edit.draft_id}`, "See it on Qalam")}`),
        }
      : {
          subject: `Your edit needs a few changes: ${draft?.title || "Untitled"}`,
          html: layout(`${greeting}
            <p>Thank you for updating <strong>${title}</strong>. Before we can put the change live, our team has asked for a few changes:</p>
            <blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #B8860B;background:#ffffff;white-space:pre-wrap;">${escapeHtml(edit.feedback || "")}</blockquote>
            <p>Your piece is still live exactly as it was. Update your edit and send it again whenever you're ready.</p>
            ${button(`https://qalam.ie/journal/${edit.draft_id}/edit`, "Update your edit")}`),
        };

  const ok = await send(apiKey, [to], message.subject, message.html);
  return ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Failed to send email" }, { status: 502 });
}
