import { dbg } from './debug.js';
import { store } from './storage.js';

let models = [];
export function getModels() { return models; }
export function setModels(m) { models = m; }

export const apiBase = () => $("#url").value.trim().replace(/\/$/, "");

export async function listModels() {
  const r = await fetch(apiBase() + "/models", { headers: { Authorization: "Bearer " + $("#ak").value.trim() } });
  const j = await r.json();
  if (!r.ok) throw new Error("Liste des modèles : " + r.status);
  const ids = (j.data || j.models || []).map(x => (x.id || x.name || "").replace(/^models\//, ""));
  const bad = /(tts|image|embed|live|audio|vision|robotics|computer|learnlm|aqa|imagen|veo|gemma|native|transcribe|omni|nano|decision|genie|antigravity|research|customtools|lyria)/i;
  const sc = n => /lite/.test(n) ? 0 : /flash/.test(n) ? 1 : /pro/.test(n) ? 3 : 2;
  const vr = n => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]);
  
  models = ids.filter(n => /^gemini/.test(n) && /flash|lite|pro/.test(n) && !bad.test(n))
    .sort((a, b) => sc(a) - sc(b) || (/preview|exp/.test(a) - /preview|exp/.test(b)) || vr(b) - vr(a) || b.localeCompare(a));
  
  const mlEl = $("#ml");
  if (mlEl) mlEl.innerHTML = models.map(n => "<option>" + n + "</option>").join("");
  if (!models.length) return dbg("modèles", "aucun modèle gemini utilisable trouvé", "wr");
  
  const modEl = $("#model");
  if (modEl) {
    modEl.value = models[0];
    store("model", models[0]);
  }
  dbg("modèles", "sélectionné : " + models[0]);
}

export const tmo = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
export const wait = ms => new Promise(r => setTimeout(r, ms));

export async function chat(body) {
  const order = [body.model, ...models.filter(x => x !== body.model)].slice(0, 4);
  for (const mdl of order) {
    for (let t = 0; t < 3; t++) {
      let r;
      try {
        r = await fetch(apiBase() + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + $("#ak").value.trim(), "Content-Type": "application/json" },
          signal: tmo(30000),
          body: JSON.stringify({ ...body, model: mdl })
        });
      } catch (e) {
        if (e.name === "AbortError") {
          dbg("modèle", mdl + " ne répond pas (30 s)", "wr");
          break;
        }
        throw e;
      }
      if (r.ok) {
        if (mdl !== body.model) {
          const modEl = $("#model");
          if (modEl) modEl.value = mdl;
          dbg("modèle", "bascule sur " + mdl);
        }
        return r.json();
      }
      const d = await r.json().catch(() => ({})), e = (Array.isArray(d) ? d[0] : d).error || {};
      if (r.status === 429 || r.status === 404) {
        dbg("modèle", mdl + " : " + (e.message || r.status), "wr");
        break;
      }
      if (r.status === 503 || r.status === 500) {
        dbg("nouvel essai", mdl + " surchargé, tentative " + (t + 1) + "/3", "wr");
        await wait(2500 * (t + 1));
        continue;
      }
      throw new Error(mdl + " : " + (e.message || r.status));
    }
  }
  throw new Error("Tous les modèles essayés sont indisponibles.");
}

export async function testApi() {
  await listModels();
  const b = apiBase(), H = { Authorization: "Bearer " + $("#ak").value.trim(), "Content-Type": "application/json" }, c = models.slice(0, 8);
  const res = await Promise.all(c.map(async m => {
    try {
      const r = await fetch(b + "/chat/completions", {
        method: "POST",
        headers: H,
        signal: tmo(20000),
        body: JSON.stringify({ model: m, messages: [{ role: "user", content: "Dis bonjour en un mot" }] })
      });
      return r.ok;
    } catch (e) {
      return false;
    }
  }));
  const ok = c.filter((m, k) => res[k]);
  if (!ok.length) return;
  const modEl = $("#model");
  if (modEl) {
    modEl.value = ok[0];
    store("model", ok[0]);
  }
  dbg("test", "✔ modèle sélectionné : " + ok[0]);
}
