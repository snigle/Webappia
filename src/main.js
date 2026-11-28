import { VERSION, BUILD } from './config.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import { load, create, commit, loadChangelog, testApi, listModels, autoLoadIfReady } from './github.js';
import { agent, render, preview, clearScreenshot, handleScreenshot } from './app.js';
import { copyD, clearD, dbg } from './debug.js';

window.VERSION = VERSION;
window.BUILD = BUILD;
window.clearLocalState = clearLocalState;
window.loadLocalState = loadLocalState;
window.saveLocalState = saveLocalState;
window.load = load;
window.create = create;
window.commit = commit;
window.loadChangelog = loadChangelog;
window.testApi = testApi;
window.listModels = listModels;
window.autoLoadIfReady = autoLoadIfReady;
window.agent = agent;
window.render = render;
window.preview = preview;
window.clearScreenshot = clearScreenshot;
window.handleScreenshot = handleScreenshot;
window.copyD = copyD;
window.clearD = clearD;
window.go = async f => { try { await f(); } catch(e) { log("⚠ " + e.message, "tool"); console.error(e); } };

const $ = s => document.querySelector(s);
window.$ = $;

document.addEventListener("DOMContentLoaded", () => {
  $("#ver").textContent = VERSION + " · " + BUILD;
  dbg("app", "WebAppIA " + VERSION + " (" + BUILD + ")");
  loadLocalState();
  if(Object.keys(window.fs || {}).length === 0) {
    autoLoadIfReady();
  } else {
    render();
    preview();
  }
});
