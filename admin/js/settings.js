const settingsForm = document.getElementById("business-settings");
const settingsFeedback = document.getElementById("settings-feedback");

settingsForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  settingsForm.reset();
  if (settingsFeedback) settingsFeedback.textContent = "Preview only: no settings were saved.";
});
