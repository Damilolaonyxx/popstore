const adminLayout = document.querySelector(".admin-layout");
const sidebarToggle = document.querySelector("[data-sidebar-toggle]");
const sidebarScrim = document.querySelector("[data-sidebar-close]");

function setSidebarOpen(isOpen) {
  if (!adminLayout || !sidebarToggle || !sidebarScrim) return;
  adminLayout.classList.toggle("sidebar-open", isOpen);
  sidebarToggle.setAttribute("aria-expanded", String(isOpen));
  sidebarToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  sidebarScrim.hidden = !isOpen;
}

sidebarToggle?.addEventListener("click", () => {
  setSidebarOpen(!adminLayout?.classList.contains("sidebar-open"));
});

sidebarScrim?.addEventListener("click", () => setSidebarOpen(false));

document.querySelectorAll(".sidebar-nav a").forEach((link) => {
  link.addEventListener("click", () => setSidebarOpen(false));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setSidebarOpen(false);
});

function initialsFor(email) {
  return email.slice(0, 2).toUpperCase();
}

async function hydrateAdminIdentity() {
  try {
    const response = await fetch("/api/admin/session", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Session check failed");
    const state = await response.json();
    if (!state.authenticated) {
      window.location.replace("/admin/login.html");
      return;
    }
    document.querySelectorAll("[data-admin-email]").forEach((node) => {
      node.textContent = state.email;
    });
    document.querySelectorAll("[data-admin-initials]").forEach((node) => {
      node.textContent = initialsFor(state.email);
    });
  } catch {
    document.querySelectorAll("[data-admin-email]").forEach((node) => {
      node.textContent = "Admin";
    });
  }
}

document.querySelectorAll("[data-signout]").forEach((button) => {
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Signing out…";
    try {
      await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      window.location.replace("/admin/login.html");
    }
  });
});

hydrateAdminIdentity();
