(() => {
  const panel = document.createElement("section");
  panel.className = "card";
  panel.id = "owner-login";
  panel.innerHTML = '<h2>Owner sign-in</h2><p id="owner-login-message" role="status">Checking sign-in…</p>'
    + '<form hidden><label>Owner sign-in key <input type="password" required maxlength="512" autocomplete="current-password"></label>'
    + '<button type="submit">Sign in</button></form><button type="button" hidden>Sign out</button>';
  const form = panel.querySelector("form");
  const input = form.querySelector("input");
  const submit = form.querySelector("button");
  const logout = panel.querySelector(":scope > button");
  const message = panel.querySelector("p");
  document.querySelector("header").after(panel);
  async function auth(path, body) {
    const response = await fetch("/api/owner/" + path, {
      cache: "no-store", credentials: "same-origin",
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "Owner sign-in failed.");
    return result;
  }
  let previousSession;
  function draw({ configured, signedIn }) {
    if (previousSession === true && !signedIn) { location.reload(); return; }
    previousSession = signedIn;
    form.hidden = !configured || signedIn;
    logout.hidden = !signedIn;
    message.textContent = signedIn ? "Signed in. Server workflows are unlocked." :
      configured ? "Sign in to view or run server workflows." : "Server workflows are locked until the owner configures sign-in.";
    window.dispatchEvent(new CustomEvent("kirw-owner-session", { detail: { signedIn } }));
  }
  const refresh = () => auth("status").then(draw).catch(() => {
    message.textContent = "Could not check sign-in. Refresh to try again.";
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const token = input.value;
      input.value = "";
      await auth("login", { token });
      location.reload();
    } catch (error) { message.textContent = error.message; input.focus(); }
    finally { submit.disabled = false; }
  });
  logout.addEventListener("click", async () => {
    logout.disabled = true;
    try { await auth("logout", {}); location.reload(); }
    catch (error) { message.textContent = error.message; }
    finally { logout.disabled = false; }
  });
  // Back/forward cache can restore an old page without making a server request.
  window.addEventListener("pageshow", (event) => { if (event.persisted) location.reload(); });
  window.addEventListener("kirw-owner-refresh", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh();
})();
