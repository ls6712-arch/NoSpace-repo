import { afterEach, describe, expect, it, vi } from "vitest";
import { CREW, readAnswer, runCrew, takeTurn } from "./worker.js";

const env = (answer) => ({
  SUPABASE_URL: "https://x.test",
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  AI: { run: vi.fn(async () => ({ response: JSON.stringify(answer) })) },
});
const crew = CREW.map((m, i) => ({ ...m, id: `id${i}`, token: `t${i}` }));

function fakeFetch(handler) {
  const calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url, init) => {
    const call = { url: String(url), method: init.method, headers: init.headers, body: init.body && JSON.parse(init.body) };
    calls.push(call);
    const data = handler(call);
    return new Response(data === undefined ? "" : JSON.stringify(data), { status: 200 });
  }));
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

describe("SooshAI Crew", () => {
  it("shows the AI label in every name and bio", () => {
    for (const m of CREW) {
      expect(m.name).toContain("SooshAI Crew");
      expect(m.bio).toContain("SooshAI Crew");
    }
  });

  it("reads both response shapes and ignores junk", () => {
    expect(readAnswer({ choices: [{ message: { content: 'ok {"action":"like"}' } }] })).toEqual({ action: "like" });
    expect(readAnswer({ response: "no json" })).toBeNull();
  });

  it("posts a public written Moment as itself, without links or dashes", async () => {
    const calls = fakeFetch((c) => (c.method === "GET" ? [] : undefined));
    const note = await takeTurn(env({ action: "post", text: "A mug — lopsided https://a.b", why: "clay" }), crew[0], crew);
    const post = calls.find((c) => c.method === "POST");
    expect(post.body).toMatchObject({ user_id: "id0", type: "written", visibility: "public", caption: "A mug, lopsided" });
    expect(post.headers.Authorization).toBe("Bearer t0");
    expect(note).toMatchObject({ action: "post", why: "clay" });
  });

  it("never comments on a Moment outside the crew feed", async () => {
    const calls = fakeFetch((c) => (c.method === "GET" ? [] : undefined));
    const note = await takeTurn(env({ action: "comment", moment_id: 999, text: "hi" }), crew[0], crew);
    expect(note.action).toBe("nothing");
    expect(calls.every((c) => c.method === "GET")).toBe(true);
  });

  it("creates accounts without passwords and names them before onboarding finishes", async () => {
    const calls = fakeFetch((c) => {
      if (c.url.endsWith("/generate_link")) return { hashed_token: c.body.email };
      if (c.url.endsWith("/verify")) return { access_token: "tok", user: { id: c.body.token_hash } };
      if (c.url.includes("set_username")) return "ok";
      if (c.url.includes("finish_onboarding")) return true;
      if (c.url.includes("my_profile_private")) return [{ onboarding_completed: false }];
      return c.method === "GET" ? [] : {};
    });
    await runCrew(env({ action: "nothing" }), () => {});
    const creations = calls.filter((c) => c.url.endsWith("/admin/users"));
    expect(creations).toHaveLength(3);
    expect(creations.every((c) => !("password" in c.body))).toBe(true);
    const named = calls.findIndex((c) => c.method === "PATCH" && c.body?.display_name);
    const finished = calls.findIndex((c) => c.url.includes("finish_onboarding"));
    expect(named).toBeLessThan(finished);
    // The admin key is only used to create and sign in.
    expect(calls.filter((c) => c.headers.apikey === "service").every((c) => c.url.includes("/auth/v1/admin/"))).toBe(true);
  });

  it("does nothing when paused", async () => {
    const calls = fakeFetch(() => []);
    expect(await runCrew({ ...env({}), PAUSED: "true" })).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});
