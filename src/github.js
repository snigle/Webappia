import { dbg } from './debug.js';
import { store } from './storage.js';
import { chat } from './ai.js';

export const rp = () => { const [o, r] = $("#repo").value.trim().split("/"); return `/repos/${o}/${r}`; };
export const br = () => $("#br").value.trim() || "main";

export async function gh(p, o = {}) {
  const h = {
    Authorization: "Bearer " + $("#gt").value.trim(),
    Accept: o.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
    "Content-Type": "application/json"
  };
  const r = await fetch("https://api.github.com" + p, { method: o.method, body: o.body, headers: h });
  if (!r.ok) throw new Error("GitHub " + r.status + " " + (await r.text()).slice(0, 160));
  return o.raw ? r.text() : r.status === 204 ? null : r.json();
}

export async function load() {
  window.log("Chargement du dépôt…", "tool");
  const ref = await gh(`${rp()}/git/ref/heads/${br()}`);
  window.lastLoadedSha = ref.object.sha;
  const t = await gh(`${rp()}/git/trees/${br()}?recursive=1`);
  const l = t.tree.filter(x => x.type === "blob" && /\.(html?|css|m?js|json|md|txt|svg|xml)$/i.test(x.path) && x.size < 200000).slice(0, 80);
  
  window.fs = {};
  await Promise.all(l.map(async f => {
    window.fs[f.path] = await gh(`${rp()}/contents/${encodeURI(f.path)}?ref=${br()}`, { raw: 1 });
  }));
  
  window.orig = { ...window.fs };
  window.cur = null;
  window.render();
  window.preview();
  window.log(l.length + " fichiers chargés.", "tool");
  try { await loadChangelog(); } catch (e) { console.log(e); }
}

export async function loadChangelog() {
  const cl = $("#changelog");
  cl.innerHTML = "<small style='color:var(--mu)'>Chargement des commits...</small>";
  try {
    const commits = await gh(`${rp()}/commits?sha=${br()}&per_page=15`);
    if (!commits || !commits.length) {
      cl.innerHTML = "<small style='color:var(--mu)'>Aucun commit trouvé.</small>";
      return;
    }
    cl.innerHTML = "";
    commits.forEach(c => {
      const msg = c.commit.message.split("\n")[0];
      const date = new Date(c.commit.author.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
      const author = c.author ? c.author.login : c.commit.author.name;
      const shaShort = c.sha.slice(0, 7);
      const item = document.createElement("div");
      item.className = "commit-item";
      item.innerHTML = `<span class="commit-msg">${msg.replace(/</g, "&lt;")}</span><span class="commit-meta"><code>${shaShort}</code> · ${date} (${author})</span>`;
      cl.appendChild(item);
    });
    dbg("changelog", "15 derniers commits chargés", "ok");
  } catch (e) {
    cl.innerHTML = `<small style="color:#e53935">Erreur de chargement du changelog : ${e.message}</small>`;
    dbg("changelog", "Erreur : " + e.message, "er");
  }
}

export async function autoLoadIfReady() {
  const gt = $("#gt").value.trim();
  const repo = $("#repo").value.trim();
  if (gt && repo && repo.includes("/")) {
    try { await load(); } catch (e) { console.log("Chargement automatique ignoré ou échoué :", e.message); }
  }
}

export async function create() {
  const n = $("#newname").value.trim();
  if (!n) return;
  const u = await gh("/user/repos", { method: "POST", body: JSON.stringify({ name: n, auto_init: true, description: "Créé avec WebAppIA" }) });
  await new Promise(r => setTimeout(r, 1500));
  try {
    await gh(`/repos/${u.full_name}/pages`, { method: "POST", body: JSON.stringify({ source: { branch: u.default_branch, path: "/" } }) });
  } catch (e) {
    window.log("Pages à activer manuellement : " + e.message, "tool");
  }
  $("#repo").value = u.full_name;
  $("#br").value = u.default_branch;
  store("repo", u.full_name);
  store("br", u.default_branch);
  await load();
}

export async function commit() {
  const ch = [...new Set([...Object.keys(window.fs), ...Object.keys(window.orig)])].filter(p => window.fs[p] !== window.orig[p]);
  if (!ch.length) return window.log("Rien à publier.", "tool");
  
  const ld = $("#loader"), lt = $("#load-txt");
  ld.classList.add("show");
  try {
    lt.textContent = "Vérification de la branche...";
    const ref = await gh(`${rp()}/git/ref/heads/${br()}`);
    const latestSha = ref.object.sha;

    if (window.lastLoadedSha && latestSha !== window.lastLoadedSha) {
      ld.classList.remove("show");
      window.log("⚠ Conflit détecté : le dépôt distant a été modifié.", "tool");
      let conflictDiv = $("#conflict-warning");
      if (!conflictDiv) {
        conflictDiv = document.createElement("div");
        conflictDiv.id = "conflict-warning";
        conflictDiv.style.cssText = "background:rgba(229,57,53,0.15);border:1px solid #e53935;padding:8px;border-radius:6px;margin-top:8px;font-size:13px;";
        $("#files").after(conflictDiv);
      }
      conflictDiv.innerHTML = `<b>Conflit distant détecté !</b><br>
      <button class="p" onclick="go(async()=>{
        const oldFs = {...window.fs};
        await load();
        for(const k in oldFs){ if(oldFs[k] !== window.orig[k]) window.fs[k] = oldFs[k]; }
        window.render();
        $('#conflict-warning').remove();
        window.log('Modifications locales préservées.','tool');
      })" style="margin-top:6px">🔄 Fusionner / Recharger</button>`;
      throw new Error("Push rejeté : conflit distant.");
    }

    lt.textContent = "Montée de version...";
    let vnum = "v1.0.0";
    if ("index.html" in window.fs) {
      const m = window.fs["index.html"].match(/VERSION\s*=\s*["'](v?(\d+)\.(\d+)(?:\.(\d+))?)["']/i);
      if (m) {
        const maj = parseInt(m[2]), min = parseInt(m[3]), pat = (m[4] ? parseInt(m[4]) : 0) + 1;
        vnum = `v${maj}.${min}.${pat}`;
        window.fs["index.html"] = window.fs["index.html"].replace(m[1], vnum);
      }
    }

    lt.textContent = "Génération du message de commit par l'IA...";
    let commitMsg = "Mise à jour via WebAppIA";
    try {
      const sessionPrompts = (window.msgs || []).filter(m => m.role === "user").map(m => typeof m.content === "string" ? m.content : "(screenshot)").join(" | ");
      if (sessionPrompts) {
        const commitChat = await chat({
          model: $("#model").value.trim(),
          messages: [
            { role: "system", content: "Tu génères un court message de commit Git en français, max 60 caractères." },
            { role: "user", content: "Prompts de la session : " + sessionPrompts }
          ]
        });
        if (commitChat.choices?.[0]?.message?.content) {
          commitMsg = commitChat.choices[0].message.content.trim().replace(/^["']|["']$/g, "");
        }
      }
    } catch (e) {
      console.log(e);
    }

    lt.textContent = "Envoi des modifications...";
    const hc = await gh(`${rp()}/git/commits/${latestSha}`);
    const tree = [];
    for (const p of ch) {
      if (p in window.fs) {
        const b = await gh(`${rp()}/git/blobs`, { method: "POST", body: JSON.stringify({ content: window.fs[p], encoding: "utf-8" }) });
        tree.push({ path: p, mode: "100644", type: "blob", sha: b.sha });
      } else {
        tree.push({ path: p, mode: "100644", type: "blob", sha: null });
      }
    }
    const nt = await gh(`${rp()}/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: hc.tree.sha, tree }) });
    const nc = await gh(`${rp()}/git/commits`, { method: "POST", body: JSON.stringify({ message: commitMsg + " (" + vnum + ")", tree: nt.sha, parents: [latestSha] }) });
    await gh(`${rp()}/git/refs/heads/${br()}`, { method: "PATCH", body: JSON.stringify({ sha: nc.sha }) });
    window.lastLoadedSha = nc.sha;
    window.orig = { ...window.fs };
    window.render();
    window.log(`✔ Commit publié : ${vnum} (${ch.length} fichier(s)).`, "tool");
    try { await loadChangelog(); } catch (e) {}
  } finally {
    ld.classList.remove("show");
  }
}
