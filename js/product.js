
// POPSTORE PRODUCT CATALOGUE

const products = [

    {
        id: 1,
        name: "Signature Tee",
        category: "shirts",
        description: "Premium everyday PopStore shirt.",
        image: "assets/images/featured-shirt.jpg",
        tag: "POPULAR"
    },

    {
        id: 2,
        name: "Classic Tee",
        category: "shirts",
        description: "A clean and timeless everyday shirt.",
        image: "assets/images/shirt-category.jpg",
        tag: "NEW"
    },

    {
        id: 3,
        name: "Urban Backpack",
        category: "bags",
        description: "A stylish bag for everyday use.",
        image: "assets/images/featured-bag.jpg",
        tag: "POPULAR"
    },

    {
        id: 4,
        name: "Travel Bag",
        category: "bags",
        description: "Spacious and practical travel bag.",
        image: "assets/images/bag-category.jpg",
        tag: "NEW"
    },

    {
        id: 5,
        name: "Street Sneakers",
        category: "shoes",
        description: "Stylish sneakers for everyday outfits.",
        image: "assets/images/featured-shoes.jpg",
        tag: "POPULAR"
    },

    {
        id: 6,
        name: "Classic Sneakers",
        category: "shoes",
        description: "A versatile addition to your collection.",
        image: "assets/images/shoe-category.jpg",
        tag: "NEW"
    },

    {
        id: 7,
        name: "Matching Style Set",
        category: "sets",
        description: "A coordinated bag and shoe combination.",
        image: "assets/images/matching-set.jpg",
        tag: "MATCHING SET"
    },

    {
        id: 8,
        name: "Everyday Tote",
        category: "bags",
        description: "A simple and versatile everyday bag.",
        image: "assets/images/bag-category.jpg",
        tag: "NEW"
    }

];


// DISPLAY PRODUCTS

const productGrid = document.getElementById("productGrid");
const productCount = document.getElementById("productCount");
const emptyProducts = document.getElementById("emptyProducts");

let activeCategory = "all";


function displayProducts(category = "all", search = "") {

    if (!productGrid) return;

    const filteredProducts = products.filter(product => {

        const matchesCategory =
            category === "all" || product.category === category;

        const matchesSearch =
            product.name.toLowerCase().includes(search.toLowerCase()) ||
            product.description.toLowerCase().includes(search.toLowerCase());

        return matchesCategory && matchesSearch;

    });


    productGrid.innerHTML = "";

    filteredProducts.forEach(product => {

        const card = document.createElement("article");

        card.className = "market-card";

        card.innerHTML = `
            <div class="market-card-image">

                <img src="${product.image}"
                     alt="${product.name}"
                     loading="lazy">

                <span class="product-tag">${product.tag}</span>

            </div>

            <div class="market-card-info">

                <span>${product.category.toUpperCase()}</span>

                <h3>${product.name}</h3>

                <p>${product.description}</p>

                <div class="product-price">
                    Enquire for price
                </div>

                <button class="order-button"
                        data-product-id="${product.id}">
                    Order Now →
                </button>

            </div>
        `;

        productGrid.appendChild(card);

    });


    productCount.textContent =
        `${filteredProducts.length} products found`;

    emptyProducts.hidden = filteredProducts.length !== 0;

}


// CATEGORY FILTERS

const filterButtons = document.querySelectorAll(".filter-btn");

filterButtons.forEach(button => {

    button.addEventListener("click", () => {

        filterButtons.forEach(btn =>
            btn.classList.remove("active")
        );

        button.classList.add("active");

        activeCategory = button.dataset.category;

        const searchValue =
            document.getElementById("productSearch").value;

        displayProducts(activeCategory, searchValue);

    });

});


// SEARCH PRODUCTS

const productSearch = document.getElementById("productSearch");

if (productSearch) {

    productSearch.addEventListener("input", () => {

        displayProducts(
            activeCategory,
            productSearch.value
        );

    });

}


// OPEN ORDER FORM

if (productGrid) {

    productGrid.addEventListener("click", event => {

        const button = event.target.closest(".order-button");

        if (!button) return;

        const product = products.find(
            item => item.id === Number(button.dataset.productId)
        );

        if (product && typeof openOrderModal === "function") {
            openOrderModal(product.name, "product");
        }

    });

}


// SUPPORT CATEGORY LINKS FROM HOMEPAGE

const urlParams = new URLSearchParams(window.location.search);
const requestedCategory = urlParams.get("category");

if (
    requestedCategory &&
    ["shirts", "bags", "shoes"].includes(requestedCategory)
) {

    activeCategory = requestedCategory;

    filterButtons.forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.category === requestedCategory
        );

    });

}


// INITIAL DISPLAY

displayProducts(activeCategory);
