// Counts one page view. No cookies and nothing stored that identifies a person:
// the "visitor" value is a one-way hash that changes every day, so it can only
// tell same-day repeat views apart, never who someone is.
import { isAuthed } from "../auth.js";

export const PAGES = ["resume", "portfolio", "archive", "contact", "retro", "channels"];
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor|curl|wget|python|scrapy/i;
const OWN = /(^|\.)tannerdodd\.com$|\.workers\.dev$|^localhost$|claude\.ai$|claudeusercontent\.com$/;

export const today = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

function refHost(r) {
  try {
    const u = new URL(r);
    if (!/^https?:$/.test(u.protocol)) return null;
    let h = u.hostname.toLowerCase().replace(/^(www|m|l|lm|mobile)\./, "");
    if (OWN.test(h)) return null;
    if (h === "t.co") h = "x.com";
    if (h === "lnkd.in") h = "linkedin.com";
    if (/^google\./.test(h)) h = "google.com";
    return h.slice(0, 80);
  } catch { return null; }
}
function device(ua) {
  if (/iPad|Tablet/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|Android/i.test(ua)) return "phone";
  return "computer";
}
async function visitorId(env, day, ip, ua) {
  const salt = env.SESSION_SECRET || env.ADMIN_PASSWORD || "thd";
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${day}|${ip}|${ua}`));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  try {
    if (!env.DB) return done;
    const ua = request.headers.get("user-agent") || "";
    if (!ua || BOT.test(ua)) return done;
    if (await isAuthed(request, env)) return done; // your own visits while signed in don't count
    const text = await request.text();
    if (text.length > 2000) return done;
    const body = JSON.parse(text);
    const page = PAGES.includes(body.p) ? body.p : null;
    if (!page) return done;
    const day = today();
    const ip = request.headers.get("cf-connecting-ip") || "";
    const country = (request.cf && request.cf.country) || null;
    await env.DB.prepare("INSERT INTO hits (ts, day, page, ref, country, device, visitor) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(Date.now(), day, page, body.r ? refHost(String(body.r)) : null, country, device(ua), await visitorId(env, day, ip, ua))
      .run();
  } catch {}
  return done;
}
