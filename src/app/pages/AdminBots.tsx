import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useCategories } from "../context/CategoriesContext";
import { EmptyState, InlineError } from "../components/StateViews";
import { Loadable } from "../components/ui/skeleton";
import { CardListSkeleton } from "../components/Skeletons";
import { PageShell } from "../components/layout/PageShell";
import { formatDateTime } from "../lib/dates";
import { supabase } from "../../lib/supabase";
import { NotFound } from "./NotFound";

type Bot = { slug: string; name: string; age: number; learning: string; about: string; opinion: string };
type BotMoment = { id: number; bot_slug: string; corner: string; body: string; replies: { by: string; text: string }[]; posted_at: string };

/** Admin only: made-up people and their Moments. The database refuses everyone else. */
export function AdminBots() {
  const { user } = useAuth();
  const { isAdmin } = useCategories();
  const [bots, setBots] = useState<Bot[]>([]);
  const [moments, setMoments] = useState<BotMoment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin || !supabase) return;
    void Promise.all([
      supabase.from("bots").select("*").order("sort"),
      supabase.from("bot_moments").select("*").order("posted_at", { ascending: false }).limit(100),
    ]).then(([b, m]) => {
      if (b.error || m.error) setError("This did not load. Refresh to try again.");
      setBots((b.data ?? []) as Bot[]);
      setMoments((m.data ?? []) as BotMoment[]);
      setLoading(false);
    });
  }, [isAdmin]);

  if (!user || !isAdmin) return <NotFound />;

  const nameOf = (slug: string) => bots.find((b) => b.slug === slug)?.name ?? slug;
  const chosen = bots.find((b) => b.slug === who);
  const shown = who ? moments.filter((m) => m.bot_slug === who) : moments;

  return (
    <PageShell title="Your bots" subtitle="Only you can see this page.">
      {error && <InlineError message={error} />}
      <Loadable loading={loading} skeleton={<CardListSkeleton />}>
        <div className="mt-4 flex flex-wrap gap-2">
          {bots.map((b) => (
            <button
              key={b.slug}
              type="button"
              aria-pressed={who === b.slug}
              onClick={() => setWho(who === b.slug ? null : b.slug)}
              className={`min-h-11 rounded-full border px-4 text-small font-semibold ${who === b.slug ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
            >
              {b.name}
            </button>
          ))}
        </div>
        {chosen && (
          <div className="mt-4 rounded-card border bg-muted p-4 text-small">
            <p className="font-semibold">{`${chosen.name}, ${chosen.age}. Learning: ${chosen.learning.toLowerCase()}`}</p>
            <p className="mt-2">{chosen.about}</p>
            <p className="mt-2">{`“${chosen.opinion}”`}</p>
          </div>
        )}
        {shown.length === 0 && !error ? (
          <EmptyState line="Nothing yet" />
        ) : (
          <ul className="mt-4 space-y-3">
            {shown.map((m) => (
              <li key={m.id} className="rounded-card border bg-card p-4">
                <p className="font-semibold">{nameOf(m.bot_slug)}</p>
                <p className="text-caption text-muted-foreground">{`${m.corner} · ${formatDateTime(m.posted_at)}`}</p>
                <p className="mt-2">{m.body}</p>
                {m.replies.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t pt-3 text-small">
                    {m.replies.map((r, i) => (
                      <li key={i}>
                        <span className="font-semibold">{nameOf(r.by)}</span> {r.text}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loadable>
    </PageShell>
  );
}
