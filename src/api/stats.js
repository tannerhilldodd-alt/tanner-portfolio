// Visitor numbers for the editor's Stats panel (signed-in only).
import { isAuthed, json, unauthorized } from "../auth.js";
import { today } from "./hit.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  if (!env.DB) return json({ error: "Stats are not set up yet" }, 503);
  const days = Math.min(365, Math.max(1, parseInt(new URL(request.url).searchParams.get("days"), 10) || 30));
  const start = today(new Date(Date.now() - (days - 1) * 864e5));
  const q = (sql) => env.DB.prepare(sql).bind(start);
  const [tot, perDay, pages, refs, countries, devices, first] = await env.DB.batch([
    q("SELECT COUNT(*) AS views, COUNT(DISTINCT day || visitor) AS visitors FROM hits WHERE day >= ?"),
    q("SELECT day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM hits WHERE day >= ? GROUP BY day ORDER BY day"),
    q("SELECT page AS k, COUNT(*) AS n FROM hits WHERE day >= ? GROUP BY page ORDER BY n DESC"),
    q("SELECT ref AS k, COUNT(DISTINCT day || visitor) AS n FROM hits WHERE day >= ? AND ref IS NOT NULL GROUP BY ref ORDER BY n DESC LIMIT 10"),
    q("SELECT country AS k, COUNT(DISTINCT day || visitor) AS n FROM hits WHERE day >= ? AND country IS NOT NULL GROUP BY country ORDER BY n DESC LIMIT 10"),
    q("SELECT device AS k, COUNT(DISTINCT day || visitor) AS n FROM hits WHERE day >= ? GROUP BY device ORDER BY n DESC"),
    env.DB.prepare("SELECT MIN(day) AS day FROM hits"),
  ]);
  return json({
    days, start, today: today(),
    since: first.results[0] && first.results[0].day,
    views: tot.results[0].views, visitors: tot.results[0].visitors,
    perDay: perDay.results, pages: pages.results, referrers: refs.results, countries: countries.results, devices: devices.results,
  });
}
