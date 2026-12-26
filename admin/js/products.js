const productRows = document.getElementById("product-rows");
const catalogEmpty = document.getElementById("catalog-empty");
const catalogCount = document.getElementById("catalog-count");
const previewCount = document.getElementById("catalog-preview-count");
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
const previewLowStockThreshold = 5;
let previewChanges = 0;
let toastTimer;

const catalog = Array.isArray(window.AdminCatalogData)
  ? window.AdminCatalogData.map((product) => ({ ...product, sku: "", price: null, quantity: null, status: "not-configured", previewOnly: false }))
  : [];

function getAvailability(product) {
  if (!Number.isInteger(product.quantity) || product.quantity < 0) return "not-set";
  if (product.quantity === 0) return "out-of-stock";
  if (product.quantity <= previewLowStockThreshold) return "low-stock";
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

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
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
    const status = product.status === "active" || product.status === "draft" ? product.status : "not-configured";
    const matchesStatus = requestedStatus === "all" || status === requestedStatus;
    return matchesQuery && matchesCategory && matchesStock && matchesStatus;
  });

  productRows.innerHTML = visible.map((product) => {
    const availability = getAvailability(product);
    const categoryLabel = product.category === "sets" ? "Matching sets" : product.category.charAt(0).toUpperCase() + product.category.slice(1);
    const description = product.description ? `<span class="product-name-sub">${escapeHtml(product.description)}</span>` : "";
    const price = Number.isFinite(product.price) ? `₦${new Intl.NumberFormat().format(product.price)}` : "Not configured";
    const quantity = Number.isInteger(product.quantity) ? new Intl.NumberFormat().format(product.quantity) : "Not set";
    const statusClass = availability === "not-set" ? "is-unknown" : availability === "low-stock" || availability === "out-of-stock" ? "is-low" : "";

    return `<tr data-product-row="${escapeHtml(product.id)}">
      <td class="product-name-cell"><span class="product-name-main">${escapeHtml(product.name)}</span>${description}${product.previewOnly ? '<span class="data-tag">Preview only</span>' : ""}</td>
      <td class="product-sku">${escapeHtml(product.sku || "Not set")}</td>
      <td class="product-category">${escapeHtml(categoryLabel)}</td>
      <td class="product-value">${escapeHtml(price)}</td>
      <td class="product-value">${escapeHtml(quantity)}</td>
      <td><span class="stock-pill ${statusClass}">${availabilityLabel(availability)}</span></td>
      <td><span class="stock-pill ${product.status === "active" ? "" : "is-unknown"}">${product.status === "active" ? "Active" : product.status === "draft" ? "Draft" : "Not configured"}</span></td>
      <td><div class="row-actions"><button class="row-action" type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Edit</button><button class="row-action" type="button" data-action="stock" data-id="${escapeHtml(product.id)}">Stock</button><button class="row-action row-action-danger" type="button" data-action="delete" data-id="${escapeHtml(product.id)}">Delete</button></div></td>
    </tr>`;
  }).join("");

  if (catalogCount) catalogCount.textContent = new Intl.NumberFormat().format(catalog.length);
  if (previewCount) previewCount.textContent = `${previewChanges} preview-only ${previewChanges === 1 ? "change" : "changes"} · low-stock illustration ≤ ${previewLowStockThreshold}`;
  if (catalogEmpty) catalogEmpty.hidden = visible.length > 0;
}

function openProductForm(product) {
  productForm?.reset();
  productFeedback.textContent = "";
  document.getElementById("product-dialog-title").textContent = product ? "Edit product" : "Add product";
  document.getElementById("edit-product-id").value = product ? String(product.id) : "";
  document.getElementById("field-name").value = product?.name || "";
  document.getElementById("field-sku").value = product?.sku || "";
  document.getElementById("field-category").value = product?.category || "shirts";
  document.getElementById("field-description").value = product?.description || "";
  document.getElementById("field-price").value = Number.isFinite(product?.price) ? String(product.price) : "";
  document.getElementById("field-quantity").value = Number.isInteger(product?.quantity) ? String(product.quantity) : "";
  document.getElementById("field-sizes").value = Array.isArray(product?.sizes) ? product.sizes.join(", ") : "";
  document.getElementById("field-colours").value = Array.isArray(product?.colours) ? product.colours.join(", ") : "";
  document.getElementById("field-status").value = product?.status === "active" ? "active" : "draft";
  productDialog?.showModal();
}

function getProductById(id) {
  return catalog.find((product) => String(product.id) === String(id));
}

document.querySelector("[data-add-product]")?.addEventListener("click", () => openProductForm(null));

productRows?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const product = getProductById(button.dataset.id);
  if (!product) return;

  if (button.dataset.action === "edit") openProductForm(product);
  if (button.dataset.action === "stock") {
    stockFeedback.textContent = "";
    document.getElementById("stock-product-id").value = String(product.id);
    document.getElementById("stock-product-name").textContent = product.name;
    document.getElementById("stock-quantity").value = Number.isInteger(product.quantity) ? String(product.quantity) : "";
    stockDialog?.showModal();
  }
  if (button.dataset.action === "delete" && window.confirm(`Remove “${product.name}” from this temporary preview? This will not affect the storefront.`)) {
    const index = catalog.indexOf(product);
    if (index >= 0) catalog.splice(index, 1);
    previewChanges += 1;
    renderCatalog();
    showToast("Removed from this temporary preview only.");
  }
});

productForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!productForm.reportValidity()) return;
  const id = document.getElementById("edit-product-id").value;
  const current = id ? getProductById(id) : null;
  const rawPrice = document.getElementById("field-price").value;
  const rawQuantity = document.getElementById("field-quantity").value;
  const price = rawPrice === "" ? null : Number(rawPrice);
  const quantity = rawQuantity === "" ? null : Number(rawQuantity);

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    productFeedback.textContent = "Enter a valid non-negative price.";
    return;
  }
  if (quantity !== null && (!Number.isInteger(quantity) || quantity < 0)) {
    productFeedback.textContent = "Quantity must be a whole number of zero or more.";
    return;
  }

  const nextProduct = {
    ...(current || {}),
    id: current?.id || `preview-${Date.now()}`,
    name: document.getElementById("field-name").value.trim(),
    sku: document.getElementById("field-sku").value.trim(),
    category: document.getElementById("field-category").value,
    description: document.getElementById("field-description").value.trim(),
    price,
    quantity,
    sizes: document.getElementById("field-sizes").value.split(",").map((value) => value.trim()).filter(Boolean),
    colours: document.getElementById("field-colours").value.split(",").map((value) => value.trim()).filter(Boolean),
    status: document.getElementById("field-status").value,
    previewOnly: true,
  };

  if (current) Object.assign(current, nextProduct);
  else catalog.unshift(nextProduct);
  previewChanges += 1;
  renderCatalog();
  productDialog.close();
  showToast("Preview updated in this tab only. Nothing was saved to the store.");
});

stockForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!stockForm.reportValidity()) return;
  const quantityField = document.getElementById("stock-quantity");
  const quantity = Number(quantityField.value);
  const product = getProductById(document.getElementById("stock-product-id").value);
  if (!product) return;
  if (!Number.isInteger(quantity) || quantity < 0) {
    stockFeedback.textContent = "Enter a whole number of zero or more.";
    return;
  }
  product.quantity = quantity;
  product.previewOnly = true;
  previewChanges += 1;
  renderCatalog();
  stockDialog.close();
  showToast("Stock preview updated. Nothing was saved to the store.");
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog)?.close());
});

productSearch?.addEventListener("input", renderCatalog);
categoryFilter?.addEventListener("change", renderCatalog);
stockFilter?.addEventListener("change", renderCatalog);
statusFilter?.addEventListener("change", renderCatalog);

renderCatalog();
