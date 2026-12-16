import {createOwnerClient} from "../owner-client.mjs";

const $ = id => document.getElementById(id);
const owner = createOwnerClient();
let current = null;
let signedIn = false;
let paused = true;
let atCapacity = false;
let busy = false;
const msg = message => $("message").textContent = message;

function clear() {
  closeEditor();
  current = null;
  $("detail").hidden = true;
  $("files").replaceChildren();
  $("info").textContent = $("handoff").textContent = "";
  $("cover").removeAttribute("src");
  $("review").checked = false;
}

function renderAccess() {
  $("signIn").hidden = signedIn;
  $("disconnect").hidden = !signedIn;
  $("connect").disabled = busy;
  $("disconnect").disabled = busy;
  $("create").disabled = busy || !signedIn || paused || atCapacity;
  $("edit").disabled = busy || !current || paused || atCapacity;
  $("saveCopy").disabled = $("discard").disabled = busy;
  $("refresh").disabled = busy || !signedIn;
}

function clearAccess() {
  signedIn = false;
  paused = true;
  atCapacity = false;
  clear();
  $("catalog").replaceChildren();
}

async function api(path, body, download = false) {
  const options = {credentials: "same-origin", cache: "no-store", redirect: "error"};
  if (body !== undefined) {
    options.method = "POST";
    options.headers = {"Content-Type": "application/json", "X-KIRW-Session": "1"};
    options.body = JSON.stringify(body);
  }
  const response = await fetch("/api/automation/factory" + path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const failure = new Error(error.error || "Factory request failed");
    failure.status = response.status;
    throw failure;
  }
  return download ? response.blob() : response.json();
}
function productPath(product) {
  return "/" + encodeURIComponent(product.runId) + "/" + encodeURIComponent(product.division);
}

function show(product) {
  current = product;
  $("detail").hidden = false;
  $("title").textContent = product.title;
  $("cover").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(product.cover);
  $("info").textContent = product.description +
    "\n\nQuality checks:\n" + JSON.stringify(product.quality.checks, null, 2) +
    "\n\nWorker handoffs:\n" + JSON.stringify(product.workers, null, 2);
  $("files").replaceChildren(...product.files.map(file => {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const content = document.createElement("pre");
    summary.textContent = file.name;
    content.textContent = file.content;
    details.append(summary, content);
    return details;
  }));
  $("price").value = product.suggestedPriceCents;
  $("review").checked = false;
  $("handoff").textContent = "";
  for (const id of ["buyer", "seller", "listing"]) $(id).disabled = !product.approved;
}

async function refresh() {
  const catalog = await api("");
  signedIn = true;
  paused = catalog.paused;
  atCapacity = catalog.retention?.full === true;
  $("catalog").replaceChildren(...catalog.products.map(product => {
    const button = document.createElement("button");
    button.textContent = product.title + (product.revisionOf ? " · copy "+product.runId.slice(0,8) : "") + " · " + product.division + " · " + (product.approved ? "reviewed" : "draft");
    button.onclick = () => act(async () => show(await api(productPath(product))));
    return button;
  }));
  const messages = [paused ? "Master paused." : "Local factory ready."];
  if (catalog.backgroundExecutionEnabled === false) messages.push("Manual mode: schedules do not run automatically.");
  if (atCapacity) messages.push("Protected draft capacity reached. New runs are blocked; existing drafts are kept.");
  if (catalog.persistence === "memory-only") messages.push("Temporary storage: download a backup before any restart or deploy.");
  msg(messages.join(" "));
}

async function act(fn) {
  if (busy) return;
  busy = true;
  renderAccess();
  try {
    await fn();
  } catch (error) {
    if (error.status === 401) {
      clearAccess();
      msg("Sign in to open the Product Factory.");
    } else {
      if ($("editor").open) $("editStatus").textContent = error.message;
      msg(error.message);
    }
  } finally {
    busy = false;
    renderAccess();
  }
}

$("signIn").onsubmit = event => {
  event.preventDefault();
  const token = $("token").value.trim();
  $("token").value = "";
  if (!token) return;
  act(async () => {
    await owner("login", {token});
    await refresh();
  });
};
$("disconnect").onclick = () => act(async () => {
  await owner("logout");
  clearAccess();
  msg("Signed out on this browser.");
});
$("refresh").onclick = () => act(refresh);
$("create").onclick = () => act(async () => {
  show(await api("/create", {
    scope: $("scope").value,
    topic: $("topic").value,
    key: crypto.randomUUID(),
    confirmLocal: true
  }));
  await refresh();
});

async function review(approved) {
  if (!current || (approved && !$("review").checked)) throw Error("Confirm review first");
  show(await api(productPath(current) + "/review", {
    fingerprint: current.fingerprint,
    approved,
    reviewedCover: approved,
    reviewedContents: approved,
    reviewedRights: approved,
    reviewedClaims: approved
  }));
  await refresh();
}

$("approve").onclick = () => act(() => review(true));
$("revoke").onclick = () => act(() => review(false));
for (const kind of ["buyer", "seller"]) {
  $(kind).onclick = () => act(async () => {
    const blob = await api(productPath(current) + "/archive/" + kind, undefined, true);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "KIRW-" + kind + ".zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
$("listing").onclick = () => act(async () => {
  const handoff = await api(productPath(current) + "/listing", {
    fingerprint: current.fingerprint,
    priceCents: Number($("price").value)
  });
  $("handoff").textContent = JSON.stringify(handoff, null, 2);
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) return;
  clearAccess();
  renderAccess();
  act(refresh);
});
act(refresh);

let revisionKey;
function closeEditor(){
  $("editor").close();
  $("fields").replaceChildren();
  $("editStatus").textContent = "";
  revisionKey = null;
}
function cancelEditor(){
  if (busy) return;
  const changed = Array.from($("fields").querySelectorAll("textarea"))
    .some((area,i)=>area.value!==current.files[i].content);
  if (!changed || confirm("Discard unsaved edits?")) closeEditor();
}
$("editor").oncancel = event => {event.preventDefault();cancelEditor()};
$("discard").onclick = cancelEditor;
$("edit").onclick = () => {
  revisionKey = crypto.randomUUID();
  $("fields").replaceChildren(...current.files.map(file=>{
    const label=document.createElement("label");
    label.textContent=file.name;
    const area=document.createElement("textarea");
    if(file.name.endsWith(".csv")){
      label.textContent+=" (read-only template)";
      area.disabled=true;
    }
    area.rows=9;
    area.maxLength=24000;
    area.value=file.content;
    area.oninput=()=>{ revisionKey=crypto.randomUUID(); };
    label.append(area);
    return label;
  }));
  $("editor").showModal();
};
$("saveCopy").onclick = () => act(async()=>{
  const fields=Array.from($("fields").querySelectorAll("textarea"));
  fields.forEach(area=>area.readOnly=true);
  try {
    const copy=await api(productPath(current)+"/revise",{
      key:revisionKey, fingerprint:current.fingerprint, contents:fields.map((area,i)=>area.disabled?current.files[i].content:area.value)
    });
    closeEditor();
    show(copy);
    await refresh();
    msg("Saved a separate draft. Review the edited files. "+$("message").textContent);
  } finally {
    fields.forEach(area=>area.readOnly=false);
  }
});
