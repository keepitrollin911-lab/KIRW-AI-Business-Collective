"use strict";
const byId = (id) => document.getElementById(id);
const input = byId("kit"), status = byId("status"), remove = byId("remove");
const urls = new Map();
const labels = { video: "Video", audio: "Audio", copy: "Copy" };
function decode(value, max, type) {
  if (typeof value !== "string" || !value || value.length > Math.ceil(max / 3) * 4) throw Error("A media file is missing or too large.");
  const binary = atob(value);
  if (!binary.length || binary.length > max) throw Error("A media file is missing or too large.");
  if (type === "video/mp4" && binary.slice(4, 8) !== "ftyp") throw Error("The promo is not an MP4.");
  if (type === "audio/wav" && (binary.slice(0, 4) !== "RIFF" || binary.slice(8, 12) !== "WAVE")) throw Error("The loop is not a WAV.");
  return new Blob([Uint8Array.from(binary, (char) => char.charCodeAt(0))], { type });
}
function parseKit(data) {
  if (!data || data.format !== "kirw-launch-kit-v1" || typeof data.copy !== "string" || !data.copy.trim() || data.copy.length > 30000) throw Error("Choose the KIRW Launch Kit JSON file.");
  return { copy: data.copy, video: decode(data.video, 1000000, "video/mp4"), audio: decode(data.audio, 2000000, "audio/wav") };
}
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("kirw-creator-launch-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("campaigns");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(Error("Browser storage is unavailable."));
    request.onblocked = () => reject(Error("Close other Launch Kit tabs and retry."));
  });
}
async function local(action) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("campaigns", action === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("campaigns");
      const request = typeof action === "object" ? store.put(action, "current") : store[action]("current");
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(Error("Browser storage is unavailable or full."));
    });
  } finally { db.close(); }
}
function draw(kit) {
  for (const [key, label] of Object.entries(labels)) {
    const el = byId(key), link = byId("get" + label), empty = byId("empty" + label);
    if (key !== "copy") { el.pause(); el.removeAttribute("src"); el.load(); }
    const old = urls.get(key);
    if (old) { URL.revokeObjectURL(old); urls.delete(key); }
    link.removeAttribute("href");
    el.hidden = link.hidden = !kit;
    empty.hidden = Boolean(kit);
    if (!kit) { if (key === "copy") el.textContent = ""; continue; }
    const url = URL.createObjectURL(key === "copy" ? new Blob([kit.copy], { type: "text/plain;charset=utf-8" }) : kit[key]);
    urls.set(key, url);
    link.href = url;
    if (key === "copy") el.textContent = kit.copy;
    else el.src = url;
  }
  remove.hidden = !kit;
}
input.disabled = true;
local("get").then((kit) => {
  draw(kit);
  status.textContent = kit ? "KIRW campaign loaded from this browser." : "No campaign loaded. The prompt generator is ready to use.";
}).catch(() => {
  status.textContent = "Browser storage is unavailable. Imported files can still be used until this tab closes.";
}).finally(() => { input.disabled = false; });
input.addEventListener("change", async () => {
  const file = input.files[0];
  if (!file) return;
  input.disabled = true;
  remove.disabled = true;
  try {
    if (file.size > 4300000) throw Error("The kit file is too large.");
    const kit = parseKit(JSON.parse(await file.text()));
    draw(kit);
    try {
      await local(kit);
      status.textContent = "Campaign loaded and saved in this browser.";
    } catch {
      status.textContent = "Campaign loaded for this tab only. Browser storage could not be saved.";
    }
  } catch (err) {
    status.textContent = "Could not import the kit. " + (err instanceof SyntaxError ? "Choose the KIRW Launch Kit JSON file." : err.message);
  } finally { input.value = ""; input.disabled = remove.disabled = false; }
});
remove.addEventListener("click", async () => {
  input.disabled = remove.disabled = true;
  try { await local("delete"); draw(); status.textContent = "Local campaign files removed."; }
  catch { draw(); status.textContent = "Cleared this tab, but saved files could not be removed from browser storage."; }
  finally { input.disabled = remove.disabled = false; }
});
