import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "../../lib/seo";
import { COMPETITION, isWinnerRevealed } from "../../lib/competition";
import { createPublicClient } from "../../lib/supabase/public";
import InkFlourish from "../../components/InkFlourish";
import EnterButton from "./EnterButton";
import CompetitionEntries from "./CompetitionEntries";

const headingFont = "font-[family-name:var(--font-heading)]";
const bodyFont = "font-[family-name:var(--font-body)]";
const arabicFont = "font-[family-name:var(--font-arabic)]";

export const metadata: Metadata = pageMetadata({
  title: "Change Within: A Poetry Competition",
  description:
    "A poetry competition from Qalam and Ireland's Week for Change. Write a poem about change, in yourself, your community, or the world.",
  path: COMPETITION.path,
});

// Regenerated every few minutes so the winner tab appears on its own once
// COMPETITION.winnerRevealsAt has passed.
export const revalidate = 300;

// The opening lines of the winning poem for the featured card. The stored
// content is HTML and repeats the title as its first line.
async function loadWinnerExcerpt() {
  if (!isWinnerRevealed() || !COMPETITION.winnerId) return null;
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("drafts")
    .select("title, content")
    .eq("id", COMPETITION.winnerId)
    .eq("status", "published")
    .maybeSingle<{ title: string; content: string }>();
  if (!data) return null;
  const lines = data.content
    .replace(/<\/(p|div|h\d)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "\u2019")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines[0]?.toLowerCase() === data.title.trim().toLowerCase()) lines.shift();
  return { title: data.title, lines: lines.slice(0, 4) };
}

export default async function WeekForChangePage() {
  const winnerRevealed = isWinnerRevealed();
  const winner = await loadWinnerExcerpt();

  return (
    <main className="min-h-screen bg-cream text-ink-900">
      <section className="mx-auto max-w-[1180px] px-6 py-16 md:px-8">

        {/* HEADER */}
        <div className="mb-10 grid gap-10 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className={`${bodyFont} text-[11px] font-medium uppercase tracking-[0.3em] text-brand-600`}>
              QALAM × IRELAND&apos;S WEEK FOR CHANGE
            </p>

            <h1 className={`${headingFont} mt-4 text-5xl font-medium text-brand-900`}>
              {COMPETITION.title}
            </h1>

            <InkFlourish className="mt-3 w-[90px]" />

            <p className={`${bodyFont} mt-4 max-w-2xl text-[16px] leading-7 text-ink-600`}>
              A poetry competition with Ireland&apos;s Week for Change. Write a
              poem about change: in yourself, your community, or the world.
            </p>

            <p className={`${bodyFont} mt-3 max-w-2xl text-[16px] leading-7 text-ink-600`}>
              The winning poem, chosen by our judges, will feature on the
              thank-you cards at the Week for Change annual dinner and on
              Qalam.
            </p>

            <div className="mt-6">
              <EnterButton />
            </div>
          </div>

          <div className="max-w-[400px] text-center">
            <p
              dir="rtl"
              lang="ar"
              className={`${arabicFont} text-[26px] font-bold leading-[2] text-brand-900`}
            >
              إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ
            </p>

            <p className={`${bodyFont} mt-3 text-[13px] italic leading-6 text-ink-600 sm:text-sm`}>
              &ldquo;Indeed, Allah will not change the condition of a people
              until they change what is within themselves.&rdquo;
            </p>

            <p className={`${bodyFont} mt-2 text-[10px] font-medium uppercase tracking-[0.2em] text-ink-600 sm:text-xs`}>
              Surah Ar-Ra&apos;d 13:11
            </p>
          </div>
        </div>

        {winnerRevealed && (
          <Link
            href={COMPETITION.winnerPath}
            className="group relative mb-8 block overflow-hidden rounded-2xl border border-gold-600/60 bg-[#00142A] px-6 py-8 text-[#FBF6EC] shadow-sm transition hover:shadow-lg md:px-10 md:py-10"
          >
            <div className="pointer-events-none absolute inset-2 rounded-xl border border-[#E8C878]/30" />
            <p className={`${bodyFont} text-center text-[11px] font-medium uppercase tracking-[0.3em] text-[#E8C878]`}>
              The winning poem
            </p>
            <h2 className={`${headingFont} mt-3 text-center text-3xl font-medium italic text-[#F4C84A] md:text-4xl`}>
              {winner?.title ?? "A Week For Change, A Lifetime to Act"}
            </h2>
            {COMPETITION.winnerName && (
              <p className={`${bodyFont} mt-2 text-center text-[15px] text-[#FBF6EC]/80`}>
                by {COMPETITION.winnerName}
              </p>
            )}
            {winner && winner.lines.length > 0 && (
              <p className={`${headingFont} mx-auto mt-6 max-w-xl text-center text-[19px] leading-8 text-[#FBF6EC]/90`}>
                {winner.lines.map((line, i) => (
                  <span key={i}>
                    {line}
                    <br />
                  </span>
                ))}
                <span className="text-[#E8C878]">&hellip;</span>
              </p>
            )}
            <p className={`${bodyFont} mt-6 text-center`}>
              <span className="inline-flex items-center rounded-full bg-maroon-700 px-6 py-2.5 text-sm font-medium text-white transition group-hover:bg-maroon-800">
                Read the winning poem &rarr;
              </span>
            </p>
          </Link>
        )}

        {/* TABS */}
        <nav
          aria-label="Competition sections"
          className={`${bodyFont} mb-6 flex gap-7 border-b border-border`}
        >
          <span
            aria-current="page"
            className="-mb-px border-b-2 border-brand-900 pb-3 text-[15px] font-medium text-brand-900"
          >
            Entries
          </span>
          {winnerRevealed && (
            <Link
              href={COMPETITION.winnerPath}
              className="-mb-px border-b-2 border-transparent pb-3 text-[15px] font-medium text-ink-600 transition hover:text-brand-900"
            >
              The winner
            </Link>
          )}
        </nav>

        <CompetitionEntries />

      </section>
    </main>
  );
}
