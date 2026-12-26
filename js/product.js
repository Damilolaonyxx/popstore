// POPSTORE PRODUCT CATALOGUE — loaded live from MongoDB via /api/products

const productGrid = document.getElementById("productGrid");
const productCount = document.getElementById("productCount");
const emptyProducts = document.getElementById("emptyProducts");
const productSearch = document.getElementById("productSearch");
const filterButtons = document.querySelectorAll(".filter-btn");

let products = [];
let activeCategory = "all";
let searchTerm = "";
let loadState = "loading";

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function formatPrice(price) {
    return Number.isFinite(price)
        ? `₦${new Intl.NumberFormat().format(price)}`
        : "Enquire for price";
}

function displayProducts() {
    if (!productGrid) return;

    const query = searchTerm.trim().toLowerCase();
    const filteredProducts = products.filter((product) => {
        const matchesCategory =
            activeCategory === "all" || product.category === activeCategory;
        const matchesSearch =
            !query ||
            `${product.name} ${product.description || ""}`
                .toLowerCase()
                .includes(query);
        return matchesCategory && matchesSearch;
    });

    productGrid.innerHTML = filteredProducts.map((product) => {
        const categoryLabel = product.category === "sets"
            ? "Matching sets"
            : product.category;
        const image = product.image
            ? `<img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy">`
            : "";
        const tag = product.tag
            ? `<span class="product-tag">${escapeHtml(product.tag)}</span>`
            : "";

        return `<article class="market-card">
            <div class="market-card-image">
                ${image}
                ${tag}
            </div>
            <div class="market-card-info">
                <span>${escapeHtml(categoryLabel.toUpperCase())}</span>
                <h3>${escapeHtml(product.name)}</h3>
                <p>${escapeHtml(product.description || "")}</p>
                <div class="product-price">${escapeHtml(formatPrice(product.price))}</div>
                <button class="order-button" type="button" data-product-id="${escapeHtml(product.id)}">
                    Order Now →
                </button>
            </div>
        </article>`;
    }).join("");

    if (productCount) {
        if (loadState === "loading") {
            productCount.textContent = "Loading products…";
        } else if (loadState === "error") {
            productCount.textContent = "Couldn't load products";
        } else {
            productCount.textContent = `${filteredProducts.length} ${filteredProducts.length === 1 ? "product" : "products"} found`;
        }
    }

    if (emptyProducts) {
        if (loadState === "loading") {
            emptyProducts.textContent = "Loading the latest catalog…";
            emptyProducts.hidden = false;
        } else if (loadState === "error") {
            emptyProducts.textContent = "We couldn't load the catalog right now. Please refresh the page.";
            emptyProducts.hidden = false;
        } else {
            emptyProducts.textContent = "No products found. Try another search.";
            emptyProducts.hidden = filteredProducts.length !== 0;
        }
    }
}

filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
        filterButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");
        activeCategory = button.dataset.category;
        displayProducts();
    });
});

if (productSearch) {
    productSearch.addEventListener("input", () => {
        searchTerm = productSearch.value;
        displayProducts();
    });
}

if (productGrid) {
    productGrid.addEventListener("click", (event) => {
        const button = event.target.closest(".order-button");
        if (!button) return;
        const product = products.find(
            (item) => String(item.id) === String(button.dataset.productId)
        );
        if (product && typeof openOrderModal === "function") {
            openOrderModal(product.name, "product");
        }
    });
}

const urlParams = new URLSearchParams(window.location.search);
const requestedCategory = urlParams.get("category");

if (
    requestedCategory &&
    ["shirts", "bags", "shoes", "sets"].includes(requestedCategory)
) {
    activeCategory = requestedCategory;
    filterButtons.forEach((button) => {
        button.classList.toggle(
            "active",
            button.dataset.category === requestedCategory
        );
    });
}

async function loadProducts() {
    loadState = "loading";
    displayProducts();
    try {
        const response = await fetch("/api/products", {
            credentials: "same-origin",
            cache: "no-store",
        });
        if (!response.ok) throw new Error("Catalog request failed");
        const data = await response.json();
        products = Array.isArray(data?.products) ? data.products : [];
        loadState = "ready";
    } catch {
        products = [];
        loadState = "error";
    }
    displayProducts();
}

loadProducts();
