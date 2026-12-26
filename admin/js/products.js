const productRows = document.getElementById("product-rows");
const catalogEmpty = document.getElementById("catalog-empty");
const catalogEmptyTitle = document.getElementById("catalog-empty-title");
const catalogEmptyText = document.getElementById("catalog-empty-text");
const catalogCount = document.getElementById("catalog-count");
const catalogSyncStatus = document.getElementById("catalog-sync-status");
const productSearch = document.getElementById("product-search");
const categoryFilter = document.getElementById("category-filter");
const stockFilter = document.getElementById("stock-filter");
const statusFilter = document.getElementById("status-filter");
const productDialog = document.getElementById("product-dialog");
const stockDialog = document.getElementById("stock-dialog");
const productForm = document.getElementById("product-form");
const stockForm = document.getElementById("stock-form");
const productFeedback = document.getElementById("product-form-feedback");
const stockFeedback = document.getElementById("stock-form-feedback");
const toast = document.getElementById("admin-toast");
const lowStockThreshold = 5;

let catalog = [];
let loading = true;
let loadError = "";
let toastTimer;

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    window.location.replace("/admin/login.html");
    throw new Error("Your session has expired. Sign in again.");
  }
  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(data?.error || "Something went wrong. Try again.");
  }
  return data;
}

function getAvailability(product) {
  if (!Number.isInteger(product.quantity) || product.quantity < 0) return "not-set";
  if (product.quantity === 0) return "out-of-stock";
  if (product.quantity <= lowStockThreshold) return "low-stock";
  return "in-stock";
}

function availabilityLabel(availability) {
  return {
    "not-set": "Not configured",
    "out-of-stock": "Out of stock",
    "low-stock": "Low stock",
    "in-stock": "In stock",
  }[availability];
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function splitList(value) {
  return String(value || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function formatPrice(price) {
  return Number.isFinite(price) ? `₦${new Intl.NumberFormat().format(price)}` : "Not configured";
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function setFormBusy(form, busy, busyLabel) {
  const button = form?.querySelector("button[type='submit']");
  if (!button) return;
  if (busy) {
    if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
    button.disabled = true;
    button.textContent = busyLabel;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.idleLabel || busyLabel;
  }
}

function setFeedback(node, message) {
  if (!node) return;
  node.textContent = message || "";
  node.classList.toggle("is-error", Boolean(message));
}

function renderCatalog() {
  if (!productRows) return;
  const query = productSearch?.value.trim().toLowerCase() || "";
  const category = categoryFilter?.value || "all";
  const requestedStock = stockFilter?.value || "all";
  const requestedStatus = statusFilter?.value || "all";
  const visible = catalog.filter((product) => {
    const matchesQuery = `${product.name} ${product.sku || ""} ${product.description || ""}`.toLowerCase().includes(query);
    const matchesCategory = category === "all" || product.category === category;
    const matchesStock = requestedStock === "all" || getAvailability(product) === requestedStock;
    const matchesStatus = requestedStatus === "all" || product.status === requestedStatus;
    return matchesQuery && matchesCategory && matchesStock && matchesStatus;
  });

  productRows.innerHTML = visible.map((product) => {
    const availability = getAvailability(product);
    const categoryLabel = product.category === "sets" ? "Matching sets" : product.category.charAt(0).toUpperCase() + product.category.slice(1);
    const description = product.description ? `<span class="product-name-sub">${escapeHtml(product.description)}</span>` : "";
    const quantity = Number.isInteger(product.quantity) ? new Intl.NumberFormat().format(product.quantity) : "Not set";
    const statusClass = availability === "not-set" ? "is-unknown" : availability === "low-stock" || availability === "out-of-stock" ? "is-low" : "";
    const statusPill = product.status === "active" ? "" : "is-unknown";
    const statusLabel = product.status === "active" ? "Active" : "Draft";

    return `<tr data-product-row="${escapeHtml(product.id)}">
      <td class="product-name-cell"><span class="product-name-main">${escapeHtml(product.name)}</span>${description}</td>
      <td class="product-sku">${escapeHtml(product.sku || "Not set")}</td>
      <td class="product-category">${escapeHtml(categoryLabel)}</td>
      <td class="product-value">${escapeHtml(formatPrice(product.price))}</td>
      <td class="product-value">${escapeHtml(quantity)}</td>
      <td><span class="stock-pill ${statusClass}">${availabilityLabel(availability)}</span></td>
      <td><span class="stock-pill ${statusPill}">${statusLabel}</span></td>
      <td><div class="row-actions"><button class="row-action" type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Edit</button><button class="row-action" type="button" data-action="stock" data-id="${escapeHtml(product.id)}">Stock</button><button class="row-action row-action-danger" type="button" data-action="delete" data-id="${escapeHtml(product.id)}">Delete</button></div></td>
    </tr>`;
  }).join("");

  if (catalogCount) {
    catalogCount.textContent = loading ? "—" : new Intl.NumberFormat().format(catalog.length);
  }

  if (catalogEmpty) {
    const isEmpty = visible.length === 0;
    catalogEmpty.hidden = !isEmpty;
    if (isEmpty) {
      if (loading) {
        if (catalogEmptyTitle) catalogEmptyTitle.textContent = "Loading catalog from MongoDB";
        if (catalogEmptyText) catalogEmptyText.textContent = "Fetching your saved products…";
      } else if (loadError) {
        if (catalogEmptyTitle) catalogEmptyTitle.textContent = "Couldn't load the catalog";
        if (catalogEmptyText) catalogEmptyText.textContent = loadError;
      } else if (catalog.length === 0) {
        if (catalogEmptyTitle) catalogEmptyTitle.textContent = "No products yet";
        if (catalogEmptyText) catalogEmptyText.textContent = "Use Add product to create the first catalog entry.";
      } else {
        if (catalogEmptyTitle) catalogEmptyTitle.textContent = "No products match these filters";
        if (catalogEmptyText) catalogEmptyText.textContent = "Try a different search or category.";
      }
    }
  }
}

function getProductById(id) {
  return catalog.find((product) => String(product.id) === String(id));
}

function openProductForm(product) {
  productForm?.reset();
  setFeedback(productFeedback, "");
  document.getElementById("product-dialog-title").textContent = product ? "Edit product" : "Add product";
  document.getElementById("edit-product-id").value = product ? String(product.id) : "";
  document.getElementById("field-name").value = product?.name || "";
  document.getElementById("field-sku").value = product?.sku || "";
  document.getElementById("field-category").value = product?.category || "shirts";
  document.getElementById("field-description").value = product?.description || "";
  document.getElementById("field-image").value = product?.image || "";
  document.getElementById("field-tag").value = product?.tag || "";
  document.getElementById("field-price").value = Number.isFinite(product?.price) ? String(product.price) : "";
  document.getElementById("field-quantity").value = Number.isInteger(product?.quantity) ? String(product.quantity) : "";
  document.getElementById("field-sizes").value = Array.isArray(product?.sizes) ? product.sizes.join(", ") : "";
  document.getElementById("field-colours").value = Array.isArray(product?.colours) ? product.colours.join(", ") : "";
  document.getElementById("field-status").value = product?.status === "active" ? "active" : "draft";
  productDialog?.showModal();
  document.getElementById("field-name")?.focus();
}

async function loadCatalog() {
  loading = true;
  loadError = "";
  renderCatalog();
  if (catalogSyncStatus) catalogSyncStatus.textContent = "Loading catalog…";
  try {
    const data = await apiRequest("/api/admin/products");
    catalog = Array.isArray(data?.products) ? data.products : [];
    if (catalogSyncStatus) {
      catalogSyncStatus.textContent = `Synced with MongoDB · ${new Intl.NumberFormat().format(catalog.length)} saved`;
    }
  } catch (error) {
    catalog = [];
    loadError = error.message;
    if (catalogSyncStatus) catalogSyncStatus.textContent = "Couldn't sync with MongoDB";
    showToast(error.message);
  } finally {
    loading = false;
    renderCatalog();
  }
}

document.querySelector("[data-add-product]")?.addEventListener("click", () => openProductForm(null));

productRows?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const product = getProductById(button.dataset.id);
  if (!product) return;

  if (button.dataset.action === "edit") {
    openProductForm(product);
    return;
  }

  if (button.dataset.action === "stock") {
    setFeedback(stockFeedback, "");
    document.getElementById("stock-product-id").value = String(product.id);
    document.getElementById("stock-product-name").textContent = product.name;
    document.getElementById("stock-quantity").value = Number.isInteger(product.quantity) ? String(product.quantity) : "";
    stockDialog?.showModal();
    document.getElementById("stock-quantity")?.focus();
    return;
  }

  if (button.dataset.action === "delete") {
    if (!window.confirm(`Delete “${product.name}”? This also removes it from the storefront.`)) return;
    button.disabled = true;
    try {
      await apiRequest(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      showToast("Product deleted from MongoDB and the storefront.");
      await loadCatalog();
    } catch (error) {
      showToast(error.message);
      button.disabled = false;
    }
  }
});

productForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!productForm.reportValidity()) return;
  const id = document.getElementById("edit-product-id").value;
  const rawPrice = document.getElementById("field-price").value;
  const rawQuantity = document.getElementById("field-quantity").value;
  const price = rawPrice === "" ? null : Number(rawPrice);
  const quantity = rawQuantity === "" ? null : Number(rawQuantity);

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    setFeedback(productFeedback, "Enter a valid non-negative price.");
    return;
  }
  if (quantity !== null && (!Number.isInteger(quantity) || quantity < 0)) {
    setFeedback(productFeedback, "Quantity must be a whole number of zero or more.");
    return;
  }

  const payload = {
    name: document.getElementById("field-name").value.trim(),
    sku: document.getElementById("field-sku").value.trim(),
    category: document.getElementById("field-category").value,
    description: document.getElementById("field-description").value.trim(),
    image: document.getElementById("field-image").value.trim(),
    tag: document.getElementById("field-tag").value.trim(),
    price,
    quantity,
    sizes: splitList(document.getElementById("field-sizes").value),
    colours: splitList(document.getElementById("field-colours").value),
    status: document.getElementById("field-status").value,
  };

  setFeedback(productFeedback, "");
  setFormBusy(productForm, true, "Saving…");
  try {
    if (id) {
      await apiRequest(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest("/api/admin/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    productDialog?.close();
    showToast(id ? "Product saved to MongoDB." : "Product added to the catalog.");
    await loadCatalog();
  } catch (error) {
    setFeedback(productFeedback, error.message);
  } finally {
    setFormBusy(productForm, false, "Save product");
  }
});

stockForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!stockForm.reportValidity()) return;
  const quantity = Number(document.getElementById("stock-quantity").value);
  const product = getProductById(document.getElementById("stock-product-id").value);
  if (!product) return;
  if (!Number.isInteger(quantity) || quantity < 0) {
    setFeedback(stockFeedback, "Enter a whole number of zero or more.");
    return;
  }

  setFeedback(stockFeedback, "");
  setFormBusy(stockForm, true, "Updating…");
  try {
    await apiRequest(`/api/admin/products/${encodeURIComponent(product.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
    stockDialog?.close();
    showToast(`Stock updated to ${new Intl.NumberFormat().format(quantity)}.`);
    await loadCatalog();
  } catch (error) {
    setFeedback(stockFeedback, error.message);
  } finally {
    setFormBusy(stockForm, false, "Update stock");
  }
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog)?.close());
});

productSearch?.addEventListener("input", renderCatalog);
categoryFilter?.addEventListener("change", renderCatalog);
stockFilter?.addEventListener("change", renderCatalog);
statusFilter?.addEventListener("change", renderCatalog);

renderCatalog();
loadCatalog();
