import { dbg } from './debug.js';

const _f = window.fetch.bind(window);
let nid = 0;

window.fetch = async (u, o = {}) => {
  const id = ++nid, t0 = performance.now(), m = o.method || "GET", sec = () => Math.round((performance.now() - t0) / 1000);
  dbg("→ #" + id, m + " " + u + (o.body ? "\n" + cut(String(o.body), 600) : ""), "nt");
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 120000);
  const hb = setInterval(() => dbg("… #" + id, "toujours en attente (" + sec() + " s)", "wr"), 10000);
  try {
    const r = await _f(u, { ...o, signal: o.signal || ac.signal });
    clearInterval(hb);
    clearTimeout(to);
    dbg("← #" + id + " en-têtes", r.status + " " + r.statusText + " après " + sec() + " s", r.ok ? "ok" : "er");
    r.clone().text().then(x => dbg("← #" + id + " corps", cut(x), r.ok ? "nt" : "er")).catch(e => dbg("← #" + id + " corps", "illisible : " + e.message, "er"));
    return r;
  } catch (e) {
    clearInterval(hb);
    clearTimeout(to);
    dbg("✖ #" + id, m + " " + u + " — " + (e.name === "AbortError" ? "requête annulée" : e.message), "er");
    throw e;
  }
};

function cut(x, n = 800) {
  return x.length > n ? x.slice(0, n) + "… (" + x.length + " car.)" : x;
}
