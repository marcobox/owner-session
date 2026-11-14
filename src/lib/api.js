// The intake's /v1 API. The access token is read from chrome.storage.session (memory only, cleared when the
// browser closes, never written to disk) and sent as a Bearer; no cookie is ever sent to the intake.
import { CONFIG } from "../config.js";

export async function getToken() {
  const { auth } = await chrome.storage.session.get("auth");
  if (!auth || typeof auth.token !== "string" || !(auth.exp > Date.now())) return null;
  return auth.token;
}

export async function clearToken() {
  await chrome.storage.session.remove("auth");
}

/** {status, ok, body}; a 401 clears the token, so the popup falls back to "Sign in". */
export async function call(path, { method = "GET", body } = {}) {
  const token = await getToken();
  if (!token) return { status: 401, ok: false, body: { error: "not signed in" } };
  let r;
  try {
    r = await fetch(CONFIG.intake + path, {
      method, credentials: "omit", cache: "no-store",
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return { status: 0, ok: false, body: { error: `the intake cannot be reached (${e.name}) — at home or over NetBird?` } };
  }
  let answer = {};
  try { answer = await r.json(); } catch { /* an empty or non-JSON answer: keep {} */ }
  if (r.status === 401) await clearToken();
  return { status: r.status, ok: r.ok, body: answer };
}
