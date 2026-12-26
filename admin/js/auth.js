const loginForm = document.getElementById("login-form");
const setupForm = document.getElementById("setup-form");
const loginFeedback = document.getElementById("login-feedback");
const setupFeedback = document.getElementById("setup-feedback");
const loginDescription = document.getElementById("login-description");

function setFeedback(node, message) {
  if (!node) return;
  node.textContent = message;
  node.classList.toggle("is-error", Boolean(message));
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { ok: response.ok, error: data.error };
}

function showSetup() {
  if (!setupForm || !loginForm) return;
  loginForm.hidden = true;
  setupForm.hidden = false;
  const heading = document.querySelector(".login-card h1");
  if (heading) heading.textContent = "Set up your store.";
  if (loginDescription) {
    loginDescription.textContent = "Create the first admin account for this store.";
  }
  setupForm.querySelector("input[name='email']")?.focus();
}

async function checkSession() {
  try {
    const response = await fetch("/api/admin/session", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Session check failed");
    const state = await response.json();
    if (state.authenticated) {
      window.location.replace("/admin/");
      return;
    }
    if (state.setupRequired) showSetup();
  } catch {
    setFeedback(loginFeedback, "Can't reach the sign-in service right now. Try again in a moment.");
  }
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = loginForm.querySelector("button[type='submit']");
  const formData = new FormData(loginForm);
  setFeedback(loginFeedback, "");
  if (submit) {
    submit.disabled = true;
    submit.textContent = "Signing in…";
  }
  try {
    const result = await postJson("/api/admin/login", {
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (result.ok) {
      window.location.replace("/admin/");
      return;
    }
    setFeedback(loginFeedback, result.error ?? "Sign in failed. Try again.");
    loginForm.querySelector("input[name='password']")?.focus();
  } catch {
    setFeedback(loginFeedback, "Can't reach the sign-in service right now. Try again in a moment.");
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = "Sign in";
    }
  }
});

setupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = setupForm.querySelector("button[type='submit']");
  const formData = new FormData(setupForm);
  const password = String(formData.get("password") ?? "");
  setFeedback(setupFeedback, "");

  if (password !== formData.get("confirm")) {
    setFeedback(setupFeedback, "Passwords don't match.");
    return;
  }
  if (submit) {
    submit.disabled = true;
    submit.textContent = "Creating account…";
  }
  try {
    const result = await postJson("/api/admin/setup", {
      email: formData.get("email"),
      password,
    });
    if (result.ok) {
      window.location.replace("/admin/");
      return;
    }
    setFeedback(setupFeedback, result.error ?? "Setup failed. Try again.");
  } catch {
    setFeedback(setupFeedback, "Can't reach the setup service right now. Try again in a moment.");
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = "Create admin account";
    }
  }
});

checkSession();
