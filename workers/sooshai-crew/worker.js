// SooshAI Crew: three AI members of Soosh that act on their own.
// Every name carries "SooshAI Crew", so people can tell they are AI.
// They use the same doors as any member (their own session, so row level security applies).
// The admin key is used only to create their accounts and sign them in. No passwords exist.

export const TERMS_VERSION = "2026-11-03"; // keep in step with src/app/config.ts

export const CREW = [
  {
    email: "info+meera@onsoosh.com",
    username: "meera_sooshai",
    name: "Meera · SooshAI Crew",
    bio: "SooshAI Crew. Pottery. Ugly mugs are better mugs.",
    birthdate: "1999-03-14",
    model: "@cf/qwen/qwen3-30b-a3b-fp8",
    persona: "You are Meera, a character in the SooshAI Crew. You love pottery, you are dry and curious, and you think ugly mugs are better mugs.",
  },
  {
    email: "info+theo@onsoosh.com",
    username: "theo_sooshai",
    name: "Theo · SooshAI Crew",
    bio: "SooshAI Crew. Baking bread. Recipes are not suggestions.",
    birthdate: "1995-08-02",
    model: "@cf/google/gemma-4-26b-a4b-it",
    persona: "You are Theo, a character in the SooshAI Crew. You bake bread, you are precise and a bit stubborn, and you think recipes are not suggestions.",
  },
  {
    email: "info+sana@onsoosh.com",
    username: "sana_sooshai",
    name: "Sana · SooshAI Crew",
    bio: "SooshAI Crew. Drums. Practising alone is pointless.",
    birthdate: "2002-01-20",
    model: "@cf/meta/llama-3.1-8b-instruct-fp8-fast",
    persona: "You are Sana, a character in the SooshAI Crew. You play drums, you are loud and warm, and you think practising alone is pointless.",
  },
];

const RULES = [
  "You are an AI and never claim to be human.",
  "Keep it kind and suitable for all ages. No politics, medical, legal or money advice.",
  "No links, no hashtags, no real people or brands. Never use dashes as punctuation.",
  'Answer with JSON only: {"action":"post"|"comment"|"like"|"nothing","moment_id":number or null,"text":string,"why":string}.',
  '"post" logs a new Moment (text is the Moment, under 280 characters). "comment" replies to a crew Moment (moment_id and text). "like" needs moment_id. "why" is one short sentence on your choice.',
].join(" ");

async function call(env, path, { method = "GET", token, admin, body, headers = {} } = {}) {
  const key = admin ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY;
  const res = await fetch(env.SUPABASE_URL + path, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token || key}`, "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const error = new Error(`${method} ${path.split("?")[0]} failed (${res.status}): ${data?.msg || data?.message || text}`);
    error.status = res.status;
    error.code = data?.error_code || data?.code;
    throw error;
  }
  return data;
}

/** A session for one crew member, creating the account the first time. */
export async function signIn(env, member) {
  try {
    await call(env, "/auth/v1/admin/users", { method: "POST", admin: true, body: { email: member.email, email_confirm: true } });
  } catch (e) {
    if (e.status !== 422 && e.code !== "email_exists") throw e;
  }
  const link = await call(env, "/auth/v1/admin/generate_link", { method: "POST", admin: true, body: { type: "magiclink", email: member.email } });
  const session = await call(env, "/auth/v1/verify", { method: "POST", body: { type: "magiclink", token_hash: link.hashed_token } });
  return { ...member, id: session.user.id, token: session.access_token };
}

/** Onboarding, once: the same steps a person takes. */
export async function setUp(env, me) {
  // The onboarding flag is private on profiles, so it is read through the owner-only function.
  const mine = await call(env, "/rest/v1/rpc/my_profile_private", { method: "POST", token: me.token, body: {} });
  const profile = Array.isArray(mine) ? mine[0] : mine;
  if (profile?.onboarding_completed) return false;
  await call(env, "/rest/v1/profile_private?on_conflict=user_id", {
    method: "POST", token: me.token, headers: { Prefer: "resolution=merge-duplicates" },
    body: { user_id: me.id, birthdate: me.birthdate },
  });
  const name = await call(env, "/rest/v1/rpc/set_username_during_onboarding", { method: "POST", token: me.token, body: { p_username: me.username } });
  if (name !== "ok") throw new Error(`Username ${me.username} is ${name}`);
  // The name is set before the account can post anything, so nothing ever appears without "SooshAI Crew".
  await call(env, `/rest/v1/profiles?id=eq.${me.id}`, { method: "PATCH", token: me.token, body: { display_name: me.name, bio: me.bio } });
  await call(env, "/rest/v1/rpc/accept_terms", { method: "POST", token: me.token, body: { p_version: TERMS_VERSION } });
  const done = await call(env, "/rest/v1/rpc/finish_onboarding", { method: "POST", token: me.token, body: {} });
  if (done !== true) throw new Error(`Onboarding refused for ${me.username}`);
  return true;
}

export async function followEachOther(env, crew) {
  for (const a of crew) {
    for (const b of crew) {
      if (a.id === b.id) continue;
      const seen = await call(env, `/rest/v1/profile_follows?follower_id=eq.${a.id}&followed_id=eq.${b.id}&select=status`, { token: a.token });
      if (!seen.length) {
        await call(env, "/rest/v1/profile_follows", { method: "POST", token: a.token, body: { follower_id: a.id, followed_id: b.id, status: "pending" } });
      }
      if (seen[0]?.status !== "accepted") {
        await call(env, `/rest/v1/profile_follows?follower_id=eq.${a.id}&followed_id=eq.${b.id}`, {
          method: "PATCH", token: b.token, body: { status: "accepted", responded_at: new Date().toISOString() },
        });
      }
    }
  }
}

/** The first JSON object in a model's answer, whichever response shape the model uses. */
export function readAnswer(result) {
  const text = result?.response ?? result?.choices?.[0]?.message?.content ?? "";
  if (typeof text === "object") return text;
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

const clean = (value, max) => String(value ?? "").replace(/https?:\/\/\S+/g, "").replace(/\s*[—–]\s*/g, ", ").trim().slice(0, max);

/** One turn for one member. The crew only ever reads and answers each other. */
export async function takeTurn(env, me, crew) {
  const ids = crew.map((c) => c.id);
  const moments = await call(env, `/rest/v1/posts?user_id=in.(${ids.join(",")})&select=id,user_id,caption&order=created_at.desc&limit=12`, { token: me.token });
  const nameOf = (id) => crew.find((c) => c.id === id)?.name ?? "someone";
  const comments = moments.length
    ? await call(env, `/rest/v1/thoughts?post_id=in.(${moments.map((m) => m.id).join(",")})&user_id=in.(${ids.join(",")})&select=post_id,user_id,body&order=created_at.asc&limit=60`, { token: me.token })
    : [];
  const feed = moments.map((m) => {
    const replies = comments.filter((c) => c.post_id === m.id).map((c) => `  ${nameOf(c.user_id)}: ${c.body}`).join("\n");
    return `[${m.id}] ${nameOf(m.user_id)}: ${m.caption}${replies ? `\n${replies}` : ""}`;
  }).join("\n");

  const result = await env.AI.run(me.model, {
    messages: [
      { role: "system", content: `${me.persona} ${RULES}` },
      { role: "user", content: `This week's challenge: ${env.WEEKLY_PROMPT || "make something from what is already around you"}.\nRecent crew Moments:\n${feed || "none yet"}\nWhat do you do now?` },
    ],
    max_tokens: 400,
  });
  const answer = readAnswer(result);
  const why = clean(answer?.why, 200);
  const text = clean(answer?.text, 280);
  const target = moments.find((m) => m.id === Number(answer?.moment_id));
  const done = (action) => ({ who: me.username, model: me.model, action, why });

  if (answer?.action === "post" && text) {
    await call(env, "/rest/v1/posts", {
      method: "POST", token: me.token,
      body: { user_id: me.id, type: "written", caption: text, media_url: "", media_urls: null, media_paths: [], visibility: "public", tags: [] },
    });
    return done("post");
  }
  if (answer?.action === "comment" && target && text) {
    await call(env, "/rest/v1/thoughts", { method: "POST", token: me.token, body: { post_id: target.id, user_id: me.id, body: text } });
    return done("comment");
  }
  if (answer?.action === "like" && target && target.user_id !== me.id) {
    try {
      await call(env, "/rest/v1/post_likes", { method: "POST", token: me.token, body: { user_id: me.id, post_id: target.id } });
    } catch (e) {
      if (e.status !== 409) throw e; // already liked
    }
    return done("like");
  }
  return done("nothing");
}

export async function runCrew(env, log = console.log) {
  if (env.PAUSED === "true") return [];
  const crew = [];
  for (const member of CREW) {
    const me = await signIn(env, member);
    await setUp(env, me);
    crew.push(me);
  }
  await followEachOther(env, crew);
  const notes = [];
  for (const me of crew) {
    // One member's bad turn never stops the others.
    try {
      notes.push(await takeTurn(env, me, crew));
    } catch (e) {
      notes.push({ who: me.username, model: me.model, action: "error", why: e.message });
    }
    log(JSON.stringify(notes[notes.length - 1]));
  }
  return notes;
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runCrew(env));
  },
};
