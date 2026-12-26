const settingsForm = document.getElementById("business-settings");
const settingsFeedback = document.getElementById("settings-feedback");
const passwordForm = document.getElementById("password-form");
const passwordFeedback = document.getElementById("password-feedback");
const passwordSubmit = passwordForm?.querySelector("button[type='submit']");

settingsForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  settingsForm.reset();
  if (settingsFeedback) {
    settingsFeedback.classList.remove("is-error", "is-success");
    settingsFeedback.textContent = "Preview only: no business settings were saved.";
  }
});

function setPasswordFeedback(message, state = "neutral") {
  if (!passwordFeedback) return;
  passwordFeedback.textContent = message;
  passwordFeedback.classList.toggle("is-error", state === "error");
  passwordFeedback.classList.toggle("is-success", state === "success");
}

passwordForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!passwordForm.reportValidity()) return;

  const currentPassword = document.getElementById("current-password").value;
  const newPassword = document.getElementById("new-password").value;
  const confirmPassword = document.getElementById("confirm-password").value;

  if (newPassword.length < 10) {
    setPasswordFeedback("New password must be at least 10 characters.", "error");
    return;
  }
  if (newPassword !== confirmPassword) {
    setPasswordFeedback("New passwords don't match.", "error");
    return;
  }
  if (newPassword === currentPassword) {
    setPasswordFeedback("Choose a new password that differs from your current one.", "error");
    return;
  }

  setPasswordFeedback("");
  if (passwordSubmit) {
    passwordSubmit.disabled = true;
    passwordSubmit.textContent = "Updating…";
  }

  try {
    const response = await fetch("/api/admin/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 401 && data?.error === "Sign in to continue.") {
      window.location.replace("/admin/login.html");
      return;
    }
    if (!response.ok) {
      setPasswordFeedback(data?.error || "Couldn't update the password. Try again.", "error");
      return;
    }

    passwordForm.reset();
    setPasswordFeedback(
      data?.message || "Password updated. Other devices have been signed out.",
      "success",
    );
  } catch {
    setPasswordFeedback("Can't reach the server right now. Try again in a moment.", "error");
  } finally {
    if (passwordSubmit) {
      passwordSubmit.disabled = false;
      passwordSubmit.textContent = "Update password";
    }
  }
});
