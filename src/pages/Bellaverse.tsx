// /bellaverse: the game, full screen, behind the same sign-in as the rest of the app.
// Her world saves to her account. Feeds and kick counts are shared with the Baby tab, so nothing is kept twice.
import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  bellaverseSeason, carriedWorld, forgetCarried, lanterns, loadWorld, mirrorToApp, saveWorld, withAppFeeds,
} from "@/lib/bellaverse";

const STARTS = new Set(["outside", "calm", "run", "watch"]);

const Bellaverse = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const frame = useRef<HTMLIFrameElement>(null);
  const season = useRef(bellaverseSeason(profile?.season));
  season.current = bellaverseSeason(profile?.season);
  const userId = user?.id;
  const start = params.get("start");

  useEffect(() => {
    if (!userId) return;
    // One save at a time, always the latest one last.
    let saving = false, next: Record<string, unknown> | null = null;
    const save = async (state: Record<string, unknown>) => {
      next = state;
      if (saving) return;
      saving = true;
      while (next) {
        const s = next; next = null;
        if (await saveWorld(userId, s)) forgetCarried();
        await mirrorToApp(userId, s).catch(() => { /* the Baby tab catches up on the next save */ });
      }
      saving = false;
    };
    const answer = async (name: string, data: { line?: unknown } | null) => {
      if (name === "load") {
        const { state, ok } = await loadWorld(userId);
        if (!ok) return null; // the game keeps what's on this device
        const world = await withAppFeeds(userId, (state ?? carriedWorld()) as never);
        return { user: userId, state: world, season: season.current, lanterns: true, talk: true };
      }
      if (name === "lantern:send") return lanterns.send(data?.line);
      if (name === "lantern:next") return lanterns.next();
      if (name === "awake") return lanterns.awake();
      return null;
    };
    const hear = async (e: MessageEvent) => {
      const win = frame.current?.contentWindow, m = e.data;
      if (!win || e.source !== win || e.origin !== window.location.origin || !m?.bellaverse) return;
      if (m.type === "ask") {
        let data = null;
        try { data = await answer(m.name, m.data); } catch { /* the game falls back */ }
        win.postMessage({ bellaverse: 1, type: "answer", id: m.id, data }, window.location.origin);
      }
      if (m.type === "save" && m.state && typeof m.state === "object") void save(m.state);
      if (m.type === "talk") navigate("/ask");
      // Game events are not sent anywhere: her stage, log, kicks and waves stay hers.
    };
    window.addEventListener("message", hear);
    // Listen first, then load the game, so its first question is never missed.
    if (frame.current) frame.current.src = `/bellaverse/index.html?mode=app${start && STARTS.has(start) ? `&start=${start}` : ""}`;
    return () => window.removeEventListener("message", hear);
  }, [userId, start, navigate]);

  return (
    <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: "#1d1330", zIndex: 50 }}>
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
        style={{
          alignSelf: "flex-start", minHeight: 44, marginTop: "env(safe-area-inset-top)", padding: "0 18px",
          border: 0, background: "none", color: "#fff1de", font: "600 14px Inter, system-ui, sans-serif", cursor: "pointer",
        }}
      >
        ‹ Back to Belly
      </button>
      <iframe
        ref={frame}
        title="Bellaverse"
        allow="autoplay; fullscreen; screen-wake-lock; web-share; clipboard-write"
        style={{ flex: 1, minHeight: 0, width: "100%", border: 0, display: "block", background: "#1d1330" }}
      />
    </div>
  );
};

export default Bellaverse;
