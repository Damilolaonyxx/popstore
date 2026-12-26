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
