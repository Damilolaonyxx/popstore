const loginForm = document.getElementById("login-form");
const loginFeedback = document.getElementById("login-feedback");

loginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  loginForm.reset();
  if (loginFeedback) loginFeedback.textContent = "Sign-in is not active in this preview. No credentials were sent or stored.";
});
