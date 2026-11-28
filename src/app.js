import { dbg } from './debug.js';
import { saveState } from './storage.js';
import { chat } from './ai.js';

window.fs = {};
window.orig = {};
window.cur = null;
window.msgs = [];
window.currentScreenshot = null;

const DBGJS = "<script>(function(){var p=function(l,a){try{parent.postMessage({__dbg:1,l:l,m:[].map.call(a,function(x){try{return typeof x===\"string\"?x:(x&&x.stack)||JSON.stringify(x)}catch(e){return String(x)}}).join(\" \"),\"*\")}catch(e){}};[\"log\",\"warn\",\"error\"].forEach(function(l){var o=console[l];console[l]=function(){p(l,arguments);o.apply(console,arguments)}});addEventListener(\"error\",function(e){p(\"error\",[e.message+\" (\"+(e.filename||\"\").split(\"/\").pop()+\":\"+e.lineno+\")\"])});addEventListener(\"unhandledrejection\",function(e){p(\"error\",[String(e.reason)])})})()</scr"+"ipt>";

export function handleScreenshot(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    window.currentScreenshot = e.target.result;
    $("#screenshot-name").textContent = file.name;
    $("#screenshot-clear").style.display = "inline-block";
    dbg("screenshot", "image chargée : " + file.name, "ok");
  };
  reader.readAsDataURL(file);
}

export function clearScreenshot() {
  window.currentScreenshot = null;
  $("#screenshot").value = "";
  $("#screenshot-name").textContent = "";
  $("#screenshot-clear").style.display = "none";
}

export function render(soft) {
  saveState({ fs: window.fs, orig: window.orig, cur: window.cur, repo: $("#repo").value, branch: $("#br").value, time: new Date().toISOString() });
  const f = $("#files");
  f.innerHTML = "";
  [...new Set([...Object.keys(window.fs), ...Object.keys(window.orig)])].sort().forEach(p => {
    const d = document.createElement("div");
    const s = !(p in window.orig) ? "A" : !(p in window.fs) ? "D" : window.fs[p] !== window.orig[p] ? "M" : "";
    d.innerHTML = (s ? `<b class="${s}">${s}</b> ` : "") + p.replace(/</g, "&lt;");
    if (p === window.cur) d.className = "on";
    d.onclick = () => {
      window.cur = p;
      $("#ed").value = window.fs[p] ?? "";
      $("#cur").textContent = "— " + p;
      render();
    };
    f.appendChild(d);
  });
  if (!soft && window.cur && window.cur in window.fs) $("#ed").value = window.fs[window.cur];
}

export function preview() {
  let h = window.fs["index.html"];
  const v = $("#pv");
  if (h == null) {
    v.srcdoc = "<p style='font-family:sans-serif;padding:1rem'>Pas d’index.html</p>";
    return;
  }
  const n = p => p.replace(/^\.?\//, "");
  h = h.replace(/<link[^>]*>/g, m => {
    const x = m.match(/href=["']([^"':]+)["']/);
    return /stylesheet/.test(m) && x && window.fs[n(x[1])] != null ? "<style>" + window.fs[n(x[1])] + "</style>" : m;
  });
  h = h.replace(/<script([^>]*?)\ssrc=["']([^"':]+)["']([^>]*)><\/script>/g, (m, a, p, b) => window.fs[n(p)] != null ? `<script${a}${b}>` + window.fs[n(p)].replace(/<\/script/g, "<\\/script") + "</scr" + "ipt>" : m);
  const inject = "<style>body{margin:0!important}</style>" + DBGJS;
  v.srcdoc = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + inject) : inject + h;
}

const SYS = "Tu es un agent qui crée et modifie des webapps statiques hébergées sur GitHub Pages : HTML, CSS, JS en modules ES, import maps, bibliothèques via CDN (versions épinglées), aucun build. Le projet est un système de fichiers virtuel accessible uniquement par tes outils. Explore avant de modifier, préfère str_replace pour les petits changements, garde index.html comme point d’entrée, et réponds brièvement en français.";
const S = (p, r) => { r = r || Object.keys(p); const o = { type: "object", properties: p }; if (r.length) o.required = r; return o; };
const str = { type: "string" };
const tools = [
  { name: "list_files", description: "Liste les fichiers du projet", input_schema: S({ dir: { type: "string" } }, []) },
  { name: "read_file", description: "Lit un fichier", input_schema: S({ path: str }) },
  { name: "write_file", description: "Crée ou remplace un fichier entier", input_schema: S({ path: str, content: str }) },
  { name: "str_replace", description: "Remplace une chaîne qui apparaît exactement une fois", input_schema: S({ path: str, old_str: str, new_str: str }) },
  { name: "delete_file", description: "Supprime un fichier", input_schema: S({ path: str }) },
  { name: "search", description: "Cherche un texte dans tous les fichiers", input_schema: S({ query: str }) }
];

function runTool(n, i) {
  if (n === "list_files") return Object.keys(window.fs).join("\n") || "(vide)";
  if (n === "search") return Object.entries(window.fs).flatMap(([p, c]) => c.split("\n").map((l, k) => l.includes(i.query) ? `${p}:${k + 1}: ${l.trim()}` : null).filter(Boolean)).slice(0, 50).join("\n") || "Aucun résultat";
  if (n === "write_file") { window.fs[i.path] = i.content; return "OK"; }
  if (!(i.path in window.fs)) return "Erreur: fichier introuvable";
  if (n === "read_file") return window.fs[i.path];
  if (n === "delete_file") { delete window.fs[i.path]; return "OK"; }
  if (n === "str_replace") {
    const c = window.fs[i.path].split(i.old_str).length - 1;
    if (c !== 1) return `Erreur: ${c} occurrence(s) trouvée(s), il en faut exactement 1`;
    window.fs[i.path] = window.fs[i.path].replace(i.old_str, () => i.new_str);
    return "OK";
  }
  return "Outil inconnu";
}

export function log(t, c) {
  const p = document.createElement("p");
  p.className = c || "";
  p.textContent = t;
  $("#log").appendChild(p);
  $("#log").scrollTop = 1e9;
}
window.log = log;

export async function agent() {
  const p = $("#prompt").value.trim();
  if (!p && !window.currentScreenshot) return;
  let userContent = p;
  if (window.currentScreenshot) {
    userContent = [
      { type: "text", text: p || "Voici une capture d'écran de ce que je souhaite :" },
      { type: "image_url", image_url: { url: window.currentScreenshot } }
    ];
  }
  log(p || "[Capture d'écran jointe]", "u");
  $("#prompt").value = "";
  clearScreenshot();
  window.msgs.push({ role: "user", content: userContent });
  
  const T = tools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  for (let k = 0; k < 20; k++) {
    const d = await chat({
      model: $("#model").value.trim(),
      messages: [{ role: "system", content: SYS }, ...window.msgs],
      tools: T,
      tool_choice: "auto",
      ...(/generativelanguage/.test($("#url").value) ? { reasoning_effort: "low" } : {})
    });
    const m = d.choices[0].message;
    window.msgs.push(m);
    if (m.content) log(m.content, "ai");
    const tc = m.tool_calls || [];
    if (!tc.length) break;
    for (const t of tc) {
      let i = {}, o;
      try { i = JSON.parse(t.function.arguments || "{}"); o = runTool(t.function.name, i); }
      catch (e) { o = "Erreur: " + e.message; }
      log("🔧 " + t.function.name + " " + (i.path || i.query || ""), "tool");
      window.msgs.push({ role: "tool", tool_call_id: t.id, name: t.function.name, content: String(o) });
    }
    render();
  }
  render();
  preview();
}
