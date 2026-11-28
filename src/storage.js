const LS_PREFIX = "webappia_autosave_";

export function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k) || "";
    localStorage.setItem(k, v);
  } catch (e) {
    return "";
  }
}

export function saveState(stateData) {
  try {
    localStorage.setItem(LS_PREFIX + "state", JSON.stringify(stateData));
  } catch (e) {
    console.error("Autosave error:", e);
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(LS_PREFIX + "state");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.error("Autoload error:", e);
    return null;
  }
}

export function clearLocalState() {
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
    });
    window.dbg("autosave", "données locales nettoyées", "ok");
    window.log("Données locales nettoyées avec succès.", "tool");
  } catch (e) {
    window.dbg("autosave", "erreur nettoyage : " + e.message, "er");
  }
}
