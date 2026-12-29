/**
 * Meta Graph API helpers for Belly's own Facebook Page + Instagram account.
 *
 * Auth: META_PAGE_TOKEN is a never-expiring System User token (belly-bot) with
 * page content / insights and Instagram publish / insights permissions. It is
 * only ever read server-side. From it we resolve the Page (and its Page token)
 * and the linked Instagram business account.
 */
import { classify, type Intent } from './leads.js';
import { dbSelect, dbUpdate, dbUpsert } from './stripe.js';

const GRAPH = 'https://graph.facebook.com/v25.0';

export class MetaError extends Error {}
/** Meta did not answer in time: the call may still have gone through, so reconcile before trying again. */
export class MetaTimeout extends MetaError {}

async function graph<T = any>(
  path: string,
  opts: { method?: 'GET' | 'POST' | 'DELETE'; params?: Record<string, string>; token: string; timeoutMs?: number },
): Promise<T> {
  const method = opts.method || 'GET';
  const params = new URLSearchParams({ ...(opts.params || {}), access_token: opts.token });
  const url = method === 'GET' ? `${GRAPH}${path}?${params}` : `${GRAPH}${path}`;
  // Dec 14: a slow Meta call let the edge function die mid-publish (FUNCTION_INVOCATION_TIMEOUT), so the row
  // never learned what went out. Abort first and answer, so the caller can mark the row "processing" and reconcile.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 12_000);
  let resp: Response;
  try {
    resp = await fetch(url, {
      method,
      headers: method === 'GET' ? undefined : { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: method === 'GET' ? undefined : params.toString(),
      signal: ctl.signal,
    });
  } catch (e) {
    if (ctl.signal.aborted) throw new MetaTimeout(`${path}: no answer from Meta in time`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
  const body = (await resp.json().catch(() => ({}))) as any;
  if (!resp.ok || body?.error) {
    const msg = body?.error?.message || `HTTP ${resp.status}`;
    throw new MetaError(`${path}: ${String(msg).slice(0, 240)}`);
  }
  return body as T;
}

export interface MetaAccounts {
  pageId: string;
  pageName: string;
  pageToken: string;
  igId: string | null;
  igUsername: string | null;
}

let cached: { at: number; v: MetaAccounts } | null = null;

export async function metaAccounts(): Promise<MetaAccounts> {
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.v;
  const token = process.env.META_PAGE_TOKEN;
  if (!token) throw new MetaError('META_PAGE_TOKEN is not configured');
  const r = await graph<{ data: any[] }>('/me/accounts', {
    token,
    params: { fields: 'id,name,access_token,instagram_business_account{id,username}' },
  });
  const wanted = process.env.META_PAGE_ID;
  const page = (r.data || []).find((p) => !wanted || p.id === wanted);
  if (!page) throw new MetaError('No Facebook Page is assigned to the system user');
  const v: MetaAccounts = {
    pageId: page.id,
    pageName: page.name,
    pageToken: page.access_token,
    igId: page.instagram_business_account?.id ?? null,
    igUsername: page.instagram_business_account?.username ?? null,
  };
  cached = { at: Date.now(), v };
  return v;
}

/** Read-only connection check: who we post as, plus follower counts. */
export async function metaStatus() {
  const a = await metaAccounts();
  const page = await graph<any>(`/${a.pageId}`, { token: a.pageToken, params: { fields: 'name,followers_count,fan_count' } });
  let ig: any = null;
  if (a.igId) {
    ig = await graph<any>(`/${a.igId}`, { token: a.pageToken, params: { fields: 'username,followers_count,media_count' } });
  }
  return {
    facebook: { id: a.pageId, name: page.name, followers: page.followers_count ?? page.fan_count ?? null },
    instagram: ig ? { id: a.igId, username: ig.username, followers: ig.followers_count, posts: ig.media_count } : null,
  };
}

export interface SocialPost {
  id: string;
  caption: string;
  media_url: string | null;
  media_type: 'image' | 'reel' | 'text';
  platforms: string[];
  status: string;
  fb_post_id: string | null;
  ig_container_id: string | null;
  ig_media_id: string | null;
  scheduled_at?: string | null;
}

/** An Instagram reel container not FINISHED this long after its slot is treated as stuck. */
export const IG_STUCK_HOURS = 6;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Publish one queued post. Facebook first, then Instagram. Instagram reels are
 * processed by Meta asynchronously: if the container isn't ready yet the post
 * stays "processing" and the next run (button or daily job) finishes it.
 */
export async function publishPost(post: SocialPost): Promise<{ status: string; error?: string; fb_post_id?: string | null; ig_media_id?: string | null }> {
  const a = await metaAccounts();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const errors: string[] = [];
  const wantFb = post.platforms.includes('facebook');
  const wantIg = post.platforms.includes('instagram');

  let pending = false;
  try {
    if (wantFb && !post.fb_post_id) {
      // Reconcile first: a run that died after Meta accepted the post must not post it twice.
      const existing = await findExistingFb(a, post);
      if (existing) {
        patch.fb_post_id = existing;
        await dbUpdate(`social_posts?id=eq.${encodeURIComponent(post.id)}`, { fb_post_id: existing, updated_at: new Date().toISOString() });
      }
    }
    if (wantFb && !post.fb_post_id && !patch.fb_post_id && post.status === 'processing') {
      // A row left "processing" with no Facebook id timed out mid-post. Not finding it yet is not proof it never
      // went out (a video can still be processing), so never re-post: wait, then hand it to a person.
      const since = Date.parse(post.scheduled_at ?? '') || 0;
      if (since && Date.now() - since > IG_STUCK_HOURS * 3600_000) {
        throw new MetaError(`outcome unknown after a timeout; check the Page by hand before re-posting`);
      }
      pending = true;
    }
    if (wantFb && !post.fb_post_id && !patch.fb_post_id && !pending) {
      let r: any;
      if (post.media_type === 'image' && post.media_url) {
        r = await graph(`/${a.pageId}/photos`, { method: 'POST', token: a.pageToken, params: { url: post.media_url, caption: post.caption } });
      } else if (post.media_type === 'reel' && post.media_url) {
        r = await graph(`/${a.pageId}/videos`, { method: 'POST', token: a.pageToken, params: { file_url: post.media_url, description: post.caption } });
      } else {
        r = await graph(`/${a.pageId}/feed`, { method: 'POST', token: a.pageToken, params: { message: post.caption } });
      }
      patch.fb_post_id = r.post_id || r.id;
      // Checkpoint now: if the function times out later (IG polling), the next run must not post to Facebook again.
      await dbUpdate(`social_posts?id=eq.${encodeURIComponent(post.id)}`, { fb_post_id: patch.fb_post_id, updated_at: new Date().toISOString() });
    }
  } catch (e) {
    if (e instanceof MetaTimeout) pending = true; // next run looks it up instead of re-posting
    else errors.push(`Facebook: ${(e as Error).message}`);
  }

  let igPending = pending;
  try {
    if (wantIg && !post.ig_media_id && !pending) {
      const existing = await findExistingIg(a, post);
      if (existing) patch.ig_media_id = existing;
    }
    if (wantIg && !post.ig_media_id && !patch.ig_media_id && !pending) {
      if (!a.igId) throw new MetaError('No Instagram account is linked to the Page');
      if (!post.media_url || post.media_type === 'text') throw new MetaError('Instagram needs an image or a video');
      let container = post.ig_container_id;
      if (!container) {
        const params: Record<string, string> = { caption: post.caption };
        if (post.media_type === 'reel') { params.media_type = 'REELS'; params.video_url = post.media_url; }
        else params.image_url = post.media_url;
        container = (await graph<{ id: string }>(`/${a.igId}/media`, { method: 'POST', token: a.pageToken, params })).id;
        patch.ig_container_id = container;
        // Checkpoint the container so a timed-out run resumes it instead of creating a second one.
        await dbUpdate(`social_posts?id=eq.${encodeURIComponent(post.id)}`, { ig_container_id: container, updated_at: new Date().toISOString() });
      }
      let ready = false;
      let lastCode = '';
      // Short poll only (edge functions must answer in ~25s). Not ready -> "processing"; the next run finishes it.
      for (let i = 0; i < 3; i++) {
        const s = await graph<{ status_code: string }>(`/${container}`, { token: a.pageToken, params: { fields: 'status_code' } });
        lastCode = s.status_code;
        if (s.status_code === 'FINISHED') { ready = true; break; }
        if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new MetaError(`media container ${s.status_code}`);
        await sleep(2000);
      }
      if (ready) {
        const pub = await graph<{ id: string }>(`/${a.igId}/media_publish`, { method: 'POST', token: a.pageToken, params: { creation_id: container } });
        patch.ig_media_id = pub.id;
      } else {
        // Nov 29: one reel sat IN_PROGRESS 30h and every run_due re-polled it while the next day's post waited behind it.
        // Past IG_STUCK_HOURS the row fails (Facebook id kept) so the queue moves on; re-post Instagram by hand in Admin.
        const since = Date.parse(post.scheduled_at ?? '') || 0;
        if (since && Date.now() - since > IG_STUCK_HOURS * 3600_000) {
          throw new MetaError(`reel still ${lastCode || 'processing'} after ${IG_STUCK_HOURS}h; re-post Instagram by hand in Admin`);
        }
        igPending = true;
      }
    }
  } catch (e) {
    if (e instanceof MetaTimeout) igPending = true;
    else errors.push(`Instagram: ${(e as Error).message}`);
  }

  const fbDone = !wantFb || Boolean(patch.fb_post_id || post.fb_post_id);
  const igDone = !wantIg || Boolean(patch.ig_media_id || post.ig_media_id);
  let status: string;
  if (errors.length) status = 'failed';
  else if (igPending) status = 'processing';
  else status = fbDone && igDone ? 'published' : 'processing';
  patch.status = status;
  patch.error = errors.length ? errors.join(' | ').slice(0, 900) : null;
  if (status === 'published') patch.published_at = new Date().toISOString();
  await dbUpdate(`social_posts?id=eq.${encodeURIComponent(post.id)}`, patch);
  // Provider IDs ride back so agents get a receipt (HERMES: published + provider post ID).
  return {
    status,
    error: patch.error as string | undefined,
    fb_post_id: (patch.fb_post_id as string | undefined) ?? post.fb_post_id ?? null,
    ig_media_id: (patch.ig_media_id as string | undefined) ?? post.ig_media_id ?? null,
  };
}

const sameText = (x?: string | null, y?: string | null) =>
  (x || '').replace(/\s+/g, ' ').trim() === (y || '').replace(/\s+/g, ' ').trim();

/** Earliest moment this row could have gone out: two hours before its slot (or the last day if unscheduled). */
function postedSince(post: SocialPost): number {
  const slot = Date.parse(post.scheduled_at ?? '');
  return (Number.isFinite(slot) ? slot : Date.now() - 24 * 3600_000) - 2 * 3600_000;
}

/** A Page post/video with this exact caption since the slot, if one already exists. */
async function findExistingFb(a: MetaAccounts, post: SocialPost): Promise<string | null> {
  const reel = post.media_type === 'reel';
  const r = await graph<{ data?: any[] }>(`/${a.pageId}/${reel ? 'videos' : 'posts'}`, {
    token: a.pageToken,
    params: { fields: reel ? 'id,description,created_time' : 'id,message,created_time', limit: '25' },
  });
  const since = postedSince(post);
  const hit = (r.data || []).find((p) => Date.parse(p.created_time) >= since && sameText(reel ? p.description : p.message, post.caption));
  return hit ? String(hit.id) : null;
}

/** An Instagram post with this exact caption since the slot, if one already exists. */
async function findExistingIg(a: MetaAccounts, post: SocialPost): Promise<string | null> {
  if (!a.igId) return null;
  const r = await graph<{ data?: any[] }>(`/${a.igId}/media`, { token: a.pageToken, params: { fields: 'id,caption,timestamp', limit: '25' } });
  const since = postedSince(post);
  const hit = (r.data || []).find((m) => Date.parse(m.timestamp) >= since && sameText(m.caption, post.caption));
  return hit ? String(hit.id) : null;
}

export async function getPost(id: string): Promise<SocialPost | null> {
  const rows = await dbSelect<SocialPost>(`social_posts?id=eq.${encodeURIComponent(id)}&select=*`);
  return rows[0] ?? null;
}

/** Posts whose time has come (or Instagram reels still processing), oldest first. */
/** Scheduled posts older than this never auto-publish: a stale slot is publish-by-hand in Admin (Nov 23: one unverified Nov 17 row froze run_due for 6 days). */
export const STALE_HOURS = 36;

export async function duePosts(limit = 3): Promise<SocialPost[]> {
  const now = new Date().toISOString();
  const cut = new Date(Date.now() - STALE_HOURS * 3600_000).toISOString();
  return dbSelect<SocialPost>(
    `social_posts?select=*&or=${encodeURIComponent(`(and(status.eq.scheduled,scheduled_at.lte."${now}",scheduled_at.gte."${cut}"),and(status.eq.processing,or(scheduled_at.is.null,scheduled_at.gte."${cut}")))`)}&order=scheduled_at.asc.nullslast&limit=${limit}`,
  );
}

/** Autopilot: the oldest draft that has media and isn't marked as a test. */
export async function nextAutopilotDraft(): Promise<SocialPost | null> {
  const rows = await dbSelect<SocialPost>(
    `social_posts?select=*&status=eq.draft&media_url=not.is.null&order=created_at.asc&limit=5`,
  );
  return rows.find((r) => !/\btest\b/i.test(r.caption)) ?? null;
}

/** Did anything go out in the last 20 hours? (so autopilot posts at most once a day) */
export async function postedRecently(): Promise<boolean> {
  const since = new Date(Date.now() - 20 * 3600_000).toISOString();
  const rows = await dbSelect(`social_posts?select=id&status=eq.published&published_at=gte.${encodeURIComponent(since)}&limit=1`);
  return rows.length > 0;
}

/**
 * Pull yesterday's account-level numbers into social_metrics. Each metric is
 * tried on its own so one renamed metric never blocks the rest.
 */
export async function pullMetrics(): Promise<{ saved: number; errors: string[] }> {
  const a = await metaAccounts();
  const day = new Date(Date.now() - 24 * 3600_000).toISOString().slice(0, 10);
  const rows: { day: string; source: string; metric: string; value: number }[] = [];
  const errors: string[] = [];
  const add = (source: string, metric: string, value: unknown) => {
    const n = Number(value);
    if (Number.isFinite(n)) rows.push({ day, source, metric, value: n });
  };

  try {
    const st = await metaStatus();
    add('facebook', 'followers', st.facebook.followers);
    if (st.instagram) { add('instagram', 'followers', st.instagram.followers); add('instagram', 'posts', st.instagram.posts); }
  } catch (e) { errors.push((e as Error).message); }

  if (a.igId) {
    for (const metric of ['reach', 'views', 'accounts_engaged', 'total_interactions', 'profile_links_taps']) {
      try {
        const r = await graph<any>(`/${a.igId}/insights`, {
          token: a.pageToken,
          params: { metric, period: 'day', metric_type: 'total_value' },
        });
        add('instagram', metric, r.data?.[0]?.total_value?.value);
      } catch (e) { errors.push((e as Error).message); }
    }
  }
  for (const metric of ['page_views_total', 'page_post_engagements', 'page_follows', 'page_media_view']) {
    try {
      const r = await graph<any>(`/${a.pageId}/insights`, { token: a.pageToken, params: { metric, period: 'day' } });
      const vals = r.data?.[0]?.values || [];
      add('facebook', metric, vals[vals.length - 1]?.value);
    } catch (e) { errors.push((e as Error).message); }
  }

  for (const row of rows) await dbUpsert('social_metrics', row, 'day,source,metric');
  return { saved: rows.length, errors: errors.slice(0, 8) };
}

// ---------------------------------------------------------------- comments inbox
export interface InboxComment {
  platform: 'instagram' | 'facebook';
  id: string;
  text: string;
  author: string;
  at: string;
  postId: string;
  postCaption: string;
  permalink: string | null;
  answered: boolean;
  replies: { author: string; text: string }[];
  intent: Intent;
  score: number;
  why: string;
}

/**
 * Recent comments on Belly's latest posts (Instagram + Facebook), unanswered
 * first. "Answered" = Belly itself already replied in that thread.
 */
export async function listComments(postsPerPlatform = 12): Promise<{ comments: InboxComment[]; errors: string[]; hiddenTags: number }> {
  const a = await metaAccounts();
  const out: Omit<InboxComment, 'intent' | 'score' | 'why'>[] = [];
  const errors: string[] = [];

  if (a.igId) {
    try {
      const media = await graph<{ data: any[] }>(`/${a.igId}/media`, {
        token: a.pageToken,
        params: { fields: 'id,caption,permalink,comments_count', limit: String(postsPerPlatform) },
      });
      for (const m of media.data || []) {
        if (!m.comments_count) continue;
        const cs = await graph<{ data: any[] }>(`/${m.id}/comments`, {
          token: a.pageToken,
          params: { fields: 'id,text,username,timestamp,replies{username,text}', limit: '50' },
        });
        for (const c of cs.data || []) {
          if (c.username === a.igUsername) continue;
          const replies = (c.replies?.data || []).map((r: any) => ({ author: r.username, text: r.text }));
          out.push({
            platform: 'instagram', id: c.id, text: c.text || '', author: c.username || 'someone', at: c.timestamp,
            postId: m.id, postCaption: (m.caption || '').slice(0, 120), permalink: m.permalink || null,
            answered: replies.some((r: any) => r.author === a.igUsername), replies,
          });
        }
      }
    } catch (e) { errors.push(`Instagram: ${(e as Error).message}`); }
  }

  try {
    const posts = await graph<{ data: any[] }>(`/${a.pageId}/posts`, {
      token: a.pageToken,
      params: { fields: 'id,message,permalink_url', limit: String(postsPerPlatform) },
    });
    for (const p of posts.data || []) {
      const cs = await graph<{ data: any[] }>(`/${p.id}/comments`, {
        token: a.pageToken,
        params: { fields: 'id,message,from,created_time,comments{from,message}', limit: '50', filter: 'toplevel' },
      });
      for (const c of cs.data || []) {
        if (c.from?.id === a.pageId) continue;
        const replies = (c.comments?.data || []).map((r: any) => ({ author: r.from?.name || 'someone', text: r.message, fromPage: r.from?.id === a.pageId }));
        out.push({
          platform: 'facebook', id: c.id, text: c.message || '', author: c.from?.name || 'someone', at: c.created_time,
          postId: p.id, postCaption: (p.message || '').slice(0, 120), permalink: p.permalink_url || null,
          answered: replies.some((r: any) => r.fromPage), replies: replies.map(({ author, text }: any) => ({ author, text })),
        });
      }
    }
  } catch (e) { errors.push(`Facebook: ${(e as Error).message}`); }

  // Triage: hide friend-tags, then leads (by score) before chatter, unanswered first.
  const scored = out.map((c) => ({ ...c, ...classify(c.text) }));
  const kept = scored.filter((c) => c.intent !== 'tag');
  const rank = (c: InboxComment) => (c.answered ? 1000 : 0) + (c.intent === 'lead' ? 0 : 500) - c.score;
  kept.sort((x, y) => rank(x) - rank(y) || (y.at || '').localeCompare(x.at || ''));
  return { comments: kept.slice(0, 60), errors, hiddenTags: scored.length - kept.length };
}

/** Reply publicly as Belly under one comment. */
export async function replyToComment(platform: string, commentId: string, message: string): Promise<string> {
  const a = await metaAccounts();
  if (platform === 'instagram') {
    const r = await graph<{ id: string }>(`/${commentId}/replies`, { method: 'POST', token: a.pageToken, params: { message } });
    return r.id;
  }
  const r = await graph<{ id: string }>(`/${commentId}/comments`, { method: 'POST', token: a.pageToken, params: { message } });
  return r.id;
}

/** Draft a short, warm reply in Belly's voice (never sent automatically). */
export async function suggestReply(comment: string, postCaption: string, lead = false): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new MetaError('ANTHROPIC_API_KEY is not configured');
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 200,
      system:
        'You write public comment replies for Belly (@bellycircle), a warm pregnancy-support brand and app. ' +
        'Reply in 1-2 short sentences, friendly and personal, with at most one emoji. Match the commenter\'s energy. ' +
        'Never give medical advice or diagnose; if they describe a symptom or worry, be kind and suggest checking with their OB or midwife. ' +
        'Never ask for personal details. Output only the reply text. ' +
        (lead
          ? 'This commenter is pregnant, expecting or asking for help: be genuinely helpful first, then end with a soft, non-pushy invite such as "Bella, our virtual doula, is free for 7 days (link in bio) if you want 3am answers 💛". Vary the wording.'
          : 'Only mention the app (link in bio) if they ask about it.'),
      messages: [{ role: 'user', content: `Post: ${postCaption}\n\nComment: ${comment}\n\nWrite Belly's reply.` }],
    }),
  });
  const body = (await resp.json().catch(() => ({}))) as any;
  if (!resp.ok) throw new MetaError(`AI suggestion failed: ${body?.error?.message || resp.status}`);
  return String(body?.content?.[0]?.text || '').trim().slice(0, 500);
}
