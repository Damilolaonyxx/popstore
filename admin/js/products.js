const productRows = document.getElementById("product-rows");
const featuredRows = document.getElementById("featured-rows");
const categoryCardRows = document.getElementById("category-card-rows");
const catalogEmpty = document.getElementById("catalog-empty");
const catalogEmptyTitle = document.getElementById("catalog-empty-title");
const catalogEmptyText = document.getElementById("catalog-empty-text");
const catalogCount = document.getElementById("catalog-count");
const catalogSyncStatus = document.getElementById("catalog-sync-status");
const featuredEmpty = document.getElementById("featured-empty");
const featuredEmptyTitle = document.getElementById("featured-empty-title");
const featuredEmptyText = document.getElementById("featured-empty-text");
const featuredCount = document.getElementById("featured-count");
const categoryCardsEmpty = document.getElementById("category-cards-empty");
const categoryCardsEmptyTitle = document.getElementById("category-cards-empty-title");
const categoryCardsEmptyText = document.getElementById("category-cards-empty-text");
const categoryCardCount = document.getElementById("category-card-count");
const categoryCardsStatus = document.getElementById("category-cards-status");
const productSearch = document.getElementById("product-search");
const categoryFilter = document.getElementById("category-filter");
const stockFilter = document.getElementById("stock-filter");
const statusFilter = document.getElementById("status-filter");
const productDialog = document.getElementById("product-dialog");
const stockDialog = document.getElementById("stock-dialog");
const featuredDialog = document.getElementById("featured-dialog");
const categoryDialog = document.getElementById("category-dialog");
const productForm = document.getElementById("product-form");
const stockForm = document.getElementById("stock-form");
const featuredForm = document.getElementById("featured-form");
const categoryCardForm = document.getElementById("category-card-form");
const productFeedback = document.getElementById("product-form-feedback");
const stockFeedback = document.getElementById("stock-form-feedback");
const featuredFeedback = document.getElementById("featured-form-feedback");
const categoryCardFeedback = document.getElementById("category-card-feedback");
const featuredProductSelect = document.getElementById("featured-product-select");
const fieldCardCategory = document.getElementById("field-card-category");
const fieldCardTitle = document.getElementById("field-card-title");
const fieldImageFile = document.getElementById("field-image-file");
const fieldFeatured = document.getElementById("field-featured");
const fieldCategoryImageFile = document.getElementById("field-category-image-file");
const toast = document.getElementById("admin-toast");
const lowStockThreshold = 5;

const CATEGORY_LABELS = { shirts: "Shirts", bags: "Bags", shoes: "Shoes", sets: "Matching sets" };
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;

const productImagePreview = {
  preview: document.getElementById("product-image-preview"),
  img: document.getElementById("product-image-preview-img"),
  placeholder: document.getElementById("product-image-preview-placeholder"),
};
const categoryImagePreview = {
  preview: document.getElementById("category-image-preview"),
  img: document.getElementById("category-image-preview-img"),
  placeholder: document.getElementById("category-image-preview-placeholder"),
};

let catalog = [];
let categoryCards = [];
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

// Admin pages live under /admin/, so stored site paths like assets/images/x.jpg need a root prefix.
function adminImageSrc(image) {
  const value = String(image || "").trim();
  if (!value) return "";
  if (/^(https?:|blob:|data:|\/)/i.test(value)) return value;
  return `/${value}`;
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

function categoryLabel(category) {
  return CATEGORY_LABELS[category] || category || "";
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

function setImagePreview(elements, src) {
  if (!elements.preview) return;
  const resolved = adminImageSrc(src);
  if (resolved) {
    elements.img.src = resolved;
    elements.img.hidden = false;
    elements.placeholder.hidden = true;
    elements.preview.dataset.empty = "false";
  } else {
    elements.img.removeAttribute("src");
    elements.img.hidden = true;
    elements.placeholder.hidden = false;
    elements.preview.dataset.empty = "true";
  }
}

function clearPreviewObjectUrl(elements) {
  const previous = elements.preview?.dataset.objectUrl;
  if (previous) {
    URL.revokeObjectURL(previous);
    delete elements.preview.dataset.objectUrl;
  }
}

function previewSelectedFile(elements, file) {
  clearPreviewObjectUrl(elements);
  const objectUrl = URL.createObjectURL(file);
  elements.preview.dataset.objectUrl = objectUrl;
  setImagePreview(elements, objectUrl);
}

function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file).catch(() => decodeWithElement(file));
  }
  return decodeWithElement(file);
}

function decodeWithElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("That file isn't a readable image."));
    };
    image.src = objectUrl;
  });
}

function encodeCanvas(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

async function prepareImageForUpload(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("That image is very large. Choose one under 20 MB.");
  }

  const source = await decodeImage(file);
  const width = source.width || source.naturalWidth;
  const height = source.height || source.naturalHeight;
  if (!width || !height) throw new Error("That file isn't a readable image.");

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (typeof source.close === "function") source.close();

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await encodeCanvas(canvas, "image/webp", quality);
    if (blob && ALLOWED_IMAGE_TYPES.includes(blob.type) && blob.size <= MAX_UPLOAD_BYTES) {
      return blob;
    }
  }

  // Flatten transparency onto the site paper colour so the JPEG fallback stays clean.
  const flat = document.createElement("canvas");
  flat.width = canvas.width;
  flat.height = canvas.height;
  const flatContext = flat.getContext("2d");
  flatContext.fillStyle = "#fffdf6";
  flatContext.fillRect(0, 0, flat.width, flat.height);
  flatContext.drawImage(canvas, 0, 0);
  const jpeg = await encodeCanvas(flat, "image/jpeg", 0.8);
  if (jpeg && jpeg.size <= MAX_UPLOAD_BYTES) return jpeg;

  throw new Error("That image is too large to upload. Choose a smaller photo.");
}

async function uploadImage(file) {
  const blob = await prepareImageForUpload(file);
  const response = await fetch("/api/admin/uploads", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": blob.type },
    body: blob,
  });

  if (response.status === 401) {
    window.location.replace("/admin/login.html");
    throw new Error("Your session has expired. Sign in again.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data?.url) {
    throw new Error(data?.error || "Couldn't upload that image. Try again.");
  }
  return data.url;
}

function productThumbHtml(product) {
  const src = adminImageSrc(product.image);
  if (src) {
    return `<img class="table-thumb" src="${escapeHtml(src)}" alt="" loading="lazy">`;
  }
  return '<span class="table-thumb image-missing" aria-hidden="true">—</span>';
}

function productNameCell(product) {
  const description = product.description
    ? `<span class="product-name-sub">${escapeHtml(product.description)}</span>`
    : "";
  return `<td class="product-name-cell"><div class="product-name-wrap">${productThumbHtml(product)}<span class="product-name-text"><span class="product-name-main">${escapeHtml(product.name)}</span>${description}</span></div></td>`;
}

function availabilityPill(product) {
  const availability = getAvailability(product);
  const statusClass = availability === "not-set"
    ? "is-unknown"
    : availability === "low-stock" || availability === "out-of-stock"
      ? "is-low"
      : "";
  return `<span class="stock-pill ${statusClass}">${availabilityLabel(availability)}</span>`;
}

function statusPill(product) {
  const statusClass = product.status === "active" ? "" : "is-unknown";
  const statusLabel = product.status === "active" ? "Active" : "Draft";
  return `<span class="stock-pill ${statusClass}">${statusLabel}</span>`;
}

function setEmptyState(container, titleNode, textNode, { visible, title, text }) {
  if (!container) return;
  container.hidden = !visible;
  if (!visible) return;
  if (titleNode && title) titleNode.textContent = title;
  if (textNode && text) textNode.textContent = text;
}

function renderCategoryCards() {
  if (!categoryCardRows) return;

  categoryCardRows.innerHTML = categoryCards.map((card) => {
    const cardImage = adminImageSrc(card.image);
    const image = cardImage
      ? `<img class="table-thumb card-thumb" src="${escapeHtml(cardImage)}" alt="" loading="lazy">`
      : '<span class="table-thumb card-thumb image-missing" aria-hidden="true">—</span>';
    return `<tr>
      <td>${image}</td>
      <td><span class="product-name-main">${escapeHtml(card.title)}</span></td>
      <td class="product-category">marketplace.html?category=${escapeHtml(card.category)}</td>
      <td><div class="row-actions"><button class="row-action" type="button" data-card-action="edit" data-category="${escapeHtml(card.category)}">Edit</button><button class="row-action row-action-danger" type="button" data-card-action="delete" data-category="${escapeHtml(card.category)}">Delete</button></div></td>
    </tr>`;
  }).join("");

  if (categoryCardCount) {
    categoryCardCount.textContent = loading ? "—" : new Intl.NumberFormat().format(categoryCards.length);
  }

  let emptyTitle = "No category cards yet";
  let emptyText = "Add a card to show a category tile on the homepage.";
  if (loading) {
    emptyTitle = "Loading category cards from MongoDB";
    emptyText = "Fetching the homepage tiles…";
  } else if (loadError) {
    emptyTitle = "Couldn't load the category cards";
    emptyText = loadError;
  }
  setEmptyState(categoryCardsEmpty, categoryCardsEmptyTitle, categoryCardsEmptyText, {
    visible: categoryCards.length === 0,
    title: emptyTitle,
    text: emptyText,
  });
}

function renderFeatured() {
  if (!featuredRows) return;
  const featured = catalog.filter((product) => product.featured);

  featuredRows.innerHTML = featured.map((product) => `<tr data-product-row="${escapeHtml(product.id)}">
      ${productNameCell(product)}
      <td class="product-category">${escapeHtml(categoryLabel(product.category))}</td>
      <td class="product-value">${escapeHtml(formatPrice(product.price))}</td>
      <td>${availabilityPill(product)}</td>
      <td>${statusPill(product)}</td>
      <td><div class="row-actions"><button class="row-action" type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Edit</button><button class="row-action" type="button" data-action="stock" data-id="${escapeHtml(product.id)}">Stock</button><button class="row-action row-action-danger" type="button" data-action="unfeature" data-id="${escapeHtml(product.id)}">Remove</button></div></td>
    </tr>`).join("");

  if (featuredCount) {
    featuredCount.textContent = loading ? "—" : new Intl.NumberFormat().format(featured.length);
  }

  let emptyTitle = "No featured products";
  let emptyText = "Add a product from your catalog to pin it to the homepage Featured Collection.";
  if (loading) {
    emptyTitle = "Loading featured products";
    emptyText = "Fetching your featured picks from MongoDB…";
  } else if (loadError) {
    emptyTitle = "Couldn't load the featured products";
    emptyText = loadError;
  }
  setEmptyState(featuredEmpty, featuredEmptyTitle, featuredEmptyText, {
    visible: featured.length === 0,
    title: emptyTitle,
    text: emptyText,
  });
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
    const quantity = Number.isInteger(product.quantity) ? new Intl.NumberFormat().format(product.quantity) : "Not set";
    return `<tr data-product-row="${escapeHtml(product.id)}">
      ${productNameCell(product)}
      <td class="product-sku">${escapeHtml(product.sku || "Not set")}</td>
      <td class="product-category">${escapeHtml(categoryLabel(product.category))}</td>
      <td class="product-value">${escapeHtml(formatPrice(product.price))}</td>
      <td class="product-value">${escapeHtml(quantity)}</td>
      <td>${availabilityPill(product)}</td>
      <td>${statusPill(product)}</td>
      <td><div class="row-actions"><button class="row-action" type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Edit</button><button class="row-action" type="button" data-action="stock" data-id="${escapeHtml(product.id)}">Stock</button><button class="row-action row-action-danger" type="button" data-action="delete" data-id="${escapeHtml(product.id)}">Delete</button></div></td>
    </tr>`;
  }).join("");

  if (catalogCount) {
    catalogCount.textContent = loading ? "—" : new Intl.NumberFormat().format(catalog.length);
  }

  let emptyTitle = "No products match these filters";
  let emptyText = "Try a different search or category.";
  if (loading) {
    emptyTitle = "Loading catalog from MongoDB";
    emptyText = "Fetching your saved products…";
  } else if (loadError) {
    emptyTitle = "Couldn't load the catalog";
    emptyText = loadError;
  } else if (catalog.length === 0) {
    emptyTitle = "No products yet";
    emptyText = "Use Add product to create the first catalog entry.";
  }
  setEmptyState(catalogEmpty, catalogEmptyTitle, catalogEmptyText, {
    visible: visible.length === 0,
    title: emptyTitle,
    text: emptyText,
  });
}

function renderAll() {
  renderCategoryCards();
  renderFeatured();
  renderCatalog();
}

function getProductById(id) {
  return catalog.find((product) => String(product.id) === String(id));
}

function getCategoryCard(category) {
  return categoryCards.find((card) => card.category === category);
}

function openProductForm(product) {
  productForm?.reset();
  setFeedback(productFeedback, "");
  clearPreviewObjectUrl(productImagePreview);
  document.getElementById("product-dialog-title").textContent = product ? "Edit product" : "Add product";
  document.getElementById("edit-product-id").value = product ? String(product.id) : "";
  document.getElementById("field-name").value = product?.name || "";
  document.getElementById("field-sku").value = product?.sku || "";
  document.getElementById("field-category").value = product?.category || "shirts";
  document.getElementById("field-description").value = product?.description || "";
  document.getElementById("field-tag").value = product?.tag || "";
  document.getElementById("field-price").value = Number.isFinite(product?.price) ? String(product.price) : "";
  document.getElementById("field-quantity").value = Number.isInteger(product?.quantity) ? String(product.quantity) : "";
  document.getElementById("field-sizes").value = Array.isArray(product?.sizes) ? product.sizes.join(", ") : "";
  document.getElementById("field-colours").value = Array.isArray(product?.colours) ? product.colours.join(", ") : "";
  document.getElementById("field-status").value = product?.status === "active" ? "active" : "draft";
  if (fieldFeatured) fieldFeatured.checked = Boolean(product?.featured);
  setImagePreview(productImagePreview, product?.image || "");
  productDialog?.showModal();
  document.getElementById("field-name")?.focus();
}

function openStockDialog(product) {
  setFeedback(stockFeedback, "");
  document.getElementById("stock-product-id").value = String(product.id);
  document.getElementById("stock-product-name").textContent = product.name;
  document.getElementById("stock-quantity").value = Number.isInteger(product.quantity) ? String(product.quantity) : "";
  stockDialog?.showModal();
  document.getElementById("stock-quantity")?.focus();
}

function populateCategoryOptions(card) {
  if (!fieldCardCategory) return;
  if (card) {
    fieldCardCategory.innerHTML = `<option value="${escapeHtml(card.category)}">${escapeHtml(categoryLabel(card.category))}</option>`;
    fieldCardCategory.value = card.category;
    fieldCardCategory.disabled = true;
    document.getElementById("category-card-category-help").textContent = "The category can't change for an existing card.";
    return;
  }
  const used = new Set(categoryCards.map((entry) => entry.category));
  fieldCardCategory.disabled = false;
  fieldCardCategory.innerHTML = Object.entries(CATEGORY_LABELS)
    .filter(([value]) => !used.has(value))
    .map(([value, label]) => `<option value="${value}">${escapeHtml(label)}</option>`)
    .join("");
  document.getElementById("category-card-category-help").textContent = "Each category can have one card.";
}

function openCategoryForm(card) {
  const available = Object.keys(CATEGORY_LABELS).filter(
    (value) => !categoryCards.some((entry) => entry.category === value),
  );
  if (!card && available.length === 0) {
    showToast("Every category already has a card.");
    return;
  }

  categoryCardForm?.reset();
  setFeedback(categoryCardFeedback, "");
  clearPreviewObjectUrl(categoryImagePreview);
  document.getElementById("category-dialog-title").textContent = card ? "Edit category card" : "Add category card";
  document.getElementById("edit-category-card").value = card ? card.category : "";
  populateCategoryOptions(card);
  if (fieldCardTitle) fieldCardTitle.value = card?.title || "";
  setImagePreview(categoryImagePreview, card?.image || "");
  categoryDialog?.showModal();
  fieldCardTitle?.focus();
}

function openFeaturedDialog() {
  const candidates = catalog.filter((product) => product.status === "active" && !product.featured);
  if (candidates.length === 0) {
    showToast("Every active product is already in the Featured Collection.");
    return;
  }
  featuredForm?.reset();
  setFeedback(featuredFeedback, "");
  featuredProductSelect.innerHTML = candidates
    .map((product) => `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)} — ${escapeHtml(categoryLabel(product.category))}</option>`)
    .join("");
  featuredDialog?.showModal();
  featuredProductSelect?.focus();
}

async function loadCatalog() {
  loading = true;
  loadError = "";
  renderAll();
  if (catalogSyncStatus) catalogSyncStatus.textContent = "Loading catalog…";
  if (categoryCardsStatus) categoryCardsStatus.textContent = "Loading category cards…";
  try {
    const [productData, cardData] = await Promise.all([
      apiRequest("/api/admin/products"),
      apiRequest("/api/admin/category-cards"),
    ]);
    catalog = Array.isArray(productData?.products) ? productData.products : [];
    categoryCards = Array.isArray(cardData?.categories) ? cardData.categories : [];
    if (catalogSyncStatus) {
      catalogSyncStatus.textContent = `Synced with MongoDB · ${new Intl.NumberFormat().format(catalog.length)} saved`;
    }
    if (categoryCardsStatus) {
      categoryCardsStatus.textContent = `Synced with MongoDB · ${new Intl.NumberFormat().format(categoryCards.length)} saved`;
    }
  } catch (error) {
    catalog = [];
    categoryCards = [];
    loadError = error.message;
    if (catalogSyncStatus) catalogSyncStatus.textContent = "Couldn't sync with MongoDB";
    if (categoryCardsStatus) categoryCardsStatus.textContent = "Couldn't sync with MongoDB";
    showToast(error.message);
  } finally {
    loading = false;
    renderAll();
  }
}

document.querySelector("[data-add-product]")?.addEventListener("click", () => openProductForm(null));
document.querySelector("[data-add-category-card]")?.addEventListener("click", () => openCategoryForm(null));
document.querySelector("[data-add-featured]")?.addEventListener("click", openFeaturedDialog);

fieldImageFile?.addEventListener("change", () => {
  const file = fieldImageFile.files?.[0];
  if (!file) return;
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    setFeedback(productFeedback, "Choose a JPEG, PNG, or WebP image.");
    fieldImageFile.value = "";
    return;
  }
  setFeedback(productFeedback, "");
  previewSelectedFile(productImagePreview, file);
});

fieldCategoryImageFile?.addEventListener("change", () => {
  const file = fieldCategoryImageFile.files?.[0];
  if (!file) return;
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    setFeedback(categoryCardFeedback, "Choose a JPEG, PNG, or WebP image.");
    fieldCategoryImageFile.value = "";
    return;
  }
  setFeedback(categoryCardFeedback, "");
  previewSelectedFile(categoryImagePreview, file);
});

async function handleProductRowAction(button) {
  const product = getProductById(button.dataset.id);
  if (!product) return;

  if (button.dataset.action === "edit") {
    openProductForm(product);
    return;
  }

  if (button.dataset.action === "stock") {
    openStockDialog(product);
    return;
  }

  if (button.dataset.action === "unfeature") {
    button.disabled = true;
    try {
      await apiRequest(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ featured: false }),
      });
      showToast(`Removed “${product.name}” from the Featured Collection.`);
      await loadCatalog();
    } catch (error) {
      showToast(error.message);
      button.disabled = false;
    }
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
}

productRows?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (button) await handleProductRowAction(button);
});

featuredRows?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (button) await handleProductRowAction(button);
});

categoryCardRows?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-card-action]");
  if (!button) return;
  const card = getCategoryCard(button.dataset.category);
  if (!card) return;

  if (button.dataset.cardAction === "edit") {
    openCategoryForm(card);
    return;
  }

  if (button.dataset.cardAction === "delete") {
    if (!window.confirm(`Delete the “${card.title}” category card? It will be removed from the homepage.`)) return;
    button.disabled = true;
    try {
      await apiRequest(`/api/admin/category-cards/${encodeURIComponent(card.category)}`, { method: "DELETE" });
      showToast(`Deleted the “${card.title}” category card.`);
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
    tag: document.getElementById("field-tag").value.trim(),
    price,
    quantity,
    sizes: splitList(document.getElementById("field-sizes").value),
    colours: splitList(document.getElementById("field-colours").value),
    status: document.getElementById("field-status").value,
    featured: Boolean(fieldFeatured?.checked),
  };

  const selectedFile = fieldImageFile?.files?.[0];
  if (!id && !selectedFile) {
    setFeedback(productFeedback, "Upload a product image to add the product.");
    return;
  }

  setFeedback(productFeedback, "");
  setFormBusy(productForm, true, selectedFile ? "Uploading image…" : "Saving…");
  try {
    if (selectedFile) {
      payload.image = await uploadImage(selectedFile);
    } else if (!id) {
      payload.image = "";
    }
    setFormBusy(productForm, true, "Saving…");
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
    clearPreviewObjectUrl(productImagePreview);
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

featuredForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!featuredForm.reportValidity()) return;
  const productId = featuredProductSelect.value;
  if (!productId) return;

  setFeedback(featuredFeedback, "");
  setFormBusy(featuredForm, true, "Adding…");
  try {
    await apiRequest(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: JSON.stringify({ featured: true }),
    });
    featuredDialog?.close();
    showToast("Added to the homepage Featured Collection.");
    await loadCatalog();
  } catch (error) {
    setFeedback(featuredFeedback, error.message);
  } finally {
    setFormBusy(featuredForm, false, "Add to featured");
  }
});

categoryCardForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!categoryCardForm.reportValidity()) return;
  const editing = document.getElementById("edit-category-card").value;
  const title = fieldCardTitle.value.trim();
  const category = fieldCardCategory.value;
  const selectedFile = fieldCategoryImageFile?.files?.[0];

  if (!title) {
    setFeedback(categoryCardFeedback, "Enter a card title.");
    return;
  }
  if (!editing && !selectedFile) {
    setFeedback(categoryCardFeedback, "Upload an image for the category card.");
    return;
  }

  setFeedback(categoryCardFeedback, "");
  setFormBusy(categoryCardForm, true, selectedFile ? "Uploading image…" : "Saving…");
  try {
    const payload = { title };
    if (selectedFile) payload.image = await uploadImage(selectedFile);
    setFormBusy(categoryCardForm, true, "Saving…");

    if (editing) {
      await apiRequest(`/api/admin/category-cards/${encodeURIComponent(editing)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest("/api/admin/category-cards", {
        method: "POST",
        body: JSON.stringify({ ...payload, category }),
      });
    }
    categoryDialog?.close();
    clearPreviewObjectUrl(categoryImagePreview);
    showToast(editing ? "Category card saved." : "Category card added to the homepage.");
    await loadCatalog();
  } catch (error) {
    setFeedback(categoryCardFeedback, error.message);
  } finally {
    setFormBusy(categoryCardForm, false, "Save card");
  }
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog)?.close());
});

productSearch?.addEventListener("input", renderCatalog);
categoryFilter?.addEventListener("change", renderCatalog);
stockFilter?.addEventListener("change", renderCatalog);
statusFilter?.addEventListener("change", renderCatalog);

renderAll();
loadCatalog();
