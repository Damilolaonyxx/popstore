// POPSTORE HOMEPAGE SECTIONS — Shop by Category and Featured Collection, loaded live from MongoDB via /api/storefront

const categorySection = document.getElementById("categorySection");
const categoryGrid = document.getElementById("categoryGrid");
const featuredSection = document.getElementById("featuredSection");
const featuredGrid = document.getElementById("featuredGrid");

const CATEGORY_LABELS = { shirts: "Shirts", bags: "Bags", shoes: "Shoes", sets: "Matching sets" };

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function categoryLabel(category) {
    return CATEGORY_LABELS[category] || category || "";
}

function renderCategories(categories) {
    if (!categoryGrid || !Array.isArray(categories) || categories.length === 0) {
        if (categorySection) categorySection.hidden = true;
        return;
    }

    if (categorySection) categorySection.hidden = false;
    categoryGrid.innerHTML = categories.map((card) => {
        const title = card.title || categoryLabel(card.category);
        const image = card.image
            ? `<img src="${escapeHtml(card.image)}" alt="PopStore ${escapeHtml(title.toLowerCase())}" loading="lazy">`
            : "";
        return `<a href="marketplace.html?category=${encodeURIComponent(card.category)}" class="category-card">
            ${image}
            <div class="category-info">
                <h3>${escapeHtml(title)}</h3>
                <span>Explore ${escapeHtml(title)} →</span>
            </div>
        </a>`;
    }).join("");
}

function renderFeatured(featured) {
    if (!featuredGrid || !featuredSection) return;
    if (!Array.isArray(featured) || featured.length === 0) {
        featuredSection.hidden = true;
        featuredGrid.innerHTML = "";
        return;
    }

    featuredSection.hidden = false;
    featuredGrid.innerHTML = featured.map((product) => {
        const image = product.image
            ? `<img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy">`
            : "";
        return `<article class="product-card">
            ${image}
            <div class="product-info">
                <span>${escapeHtml(categoryLabel(product.category).toUpperCase())}</span>
                <h3>${escapeHtml(product.name)}</h3>
                <a href="marketplace.html" class="product-link">
                    View Product →
                </a>
            </div>
        </article>`;
    }).join("");
}

async function loadStorefront() {
    try {
        const response = await fetch("/api/storefront", {
            credentials: "same-origin",
            cache: "no-store",
        });
        if (!response.ok) throw new Error("Storefront request failed");
        const data = await response.json();
        renderCategories(data?.categories);
        renderFeatured(data?.featured);
    } catch {
        // The static homepage markup stays in place as a fallback if the catalog can't be reached.
    }
}

loadStorefront();
