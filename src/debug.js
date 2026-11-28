let D = [];
let nerr = 0;

const fmt = a => [].map.call(a, x => {
  try { return typeof x === "string" ? x : x instanceof Error ? (x.stack || x.message) : JSON.stringify(x); }
  catch (e) { return String(x); }
}).join(" ");

export function dbg(t, m, c) {
  const d = window.$ ? window.$("#dbg") : null;
  const time = new Date().toLocaleTimeString("fr-FR");
  D.push({ time, tag: t, msg: m, cls: c || "" });
  if (D.length > 500) D.shift();
  if (d) {
    const e = document.createElement("div");
    e.className = "d " + (c || "");
    e.innerHTML = `<span class="time">${time}</span><span class="tag">${t}</span><span class="msg"></span>`;
    e.querySelector(".msg").textContent = m;
    d.appendChild(e);
    while (d.children.length > 500) d.firstChild.remove();
    d.scrollTop = 1e9;
  }
  if (c === "er") {
    nerr++;
    const b = window.$ ? window.$("#bd") : null;
    if (b) b.textContent = "🐞 " + nerr;
  }
}

export function clearD() {
  D.length = 0;
  nerr = 0;
  if (window.$) {
    window.$("#dbg").innerHTML = "";
    window.$("#bd").textContent = "🐞 0";
  }
}

export async function copyD() {
  const t = D.map(x => `[${x.time}] [${x.tag}] ${x.msg}`).join("\n");
  try {
    await navigator.clipboard.writeText(t);
    dbg("debug", "copié dans le presse-papiers", "ok");
  } catch (e) {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.appendChild(a);
    a.select();
    try {
      document.execCommand("copy");
      dbg("debug", "copié", "ok");
    } catch (x) {
      dbg("debug", "copie impossible", "wr");
    }
    a.remove();
  }
}

// Hook console and events
["log", "info", "warn", "error"].forEach(l => {
  const o = console[l];
  console[l] = (...a) => {
    o.apply(console, a);
    dbg("console." + l, fmt(a), l === "error" ? "er" : l === "warn" ? "wr" : "");
  };
});

addEventListener("error", e => dbg("erreur", e.message + " (" + (e.filename || "").split("/").pop() + ":" + e.lineno + ")", "er"));
addEventListener("unhandledrejection", e => dbg("promesse rejetée", fmt([e.reason]), "er"));
addEventListener("message", e => {
  const d = e.data;
  if (d && d.__dbg) dbg("aperçu·" + d.l, d.m, d.l === "error" ? "er" : d.l === "warn" ? "wr" : "");
});
