
// ==================================
// POPSTORE ADMIN CONTACT SETTINGS
// ==================================

// Replace these with the real admin details.

const ADMIN_WHATSAPP = "234XXXXXXXXXX";

const ADMIN_EMAIL = "YOUR_ADMIN_EMAIL@example.com";


// ==================================
// ORDER FORM ELEMENTS
// ==================================

const orderModal = document.getElementById("orderModal");
const orderForm = document.getElementById("orderForm");

const selectedProduct =
    document.getElementById("selectedProduct");

const orderType =
    document.getElementById("orderType");

const uploadGroup =
    document.getElementById("uploadGroup");

const referenceImage =
    document.getElementById("referenceImage");

const fileName =
    document.getElementById("fileName");

const orderResult =
    document.getElementById("orderResult");

const whatsappOrder =
    document.getElementById("whatsappOrder");

const emailOrder =
    document.getElementById("emailOrder");


// ==================================
// OPEN ORDER MODAL
// ==================================

function openOrderModal(productName, type = "product") {

    orderForm.reset();

    selectedProduct.value = productName;

    orderType.value = type;

    orderResult.hidden = true;
    orderForm.hidden = false;

    uploadGroup.hidden = type !== "custom";

    fileName.textContent =
        "Choose an image of what you want.";

    document.getElementById("modalTitle").textContent =
        type === "custom"
            ? "Custom Product Enquiry"
            : "Place Your Order";

    orderModal.hidden = false;

    document.body.style.overflow = "hidden";

}


// ==================================
// CLOSE ORDER MODAL
// ==================================

function closeOrderModal() {

    orderModal.hidden = true;

    document.body.style.overflow = "";

}


document.getElementById("closeModal")
    .addEventListener("click", closeOrderModal);


orderModal.addEventListener("click", event => {

    if (event.target === orderModal) {
        closeOrderModal();
    }

});


document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        !orderModal.hidden
    ) {
        closeOrderModal();
    }

});


// ==================================
// CUSTOM ENQUIRY
// ==================================

document.getElementById("customOrderBtn")
    .addEventListener("click", () => {

        openOrderModal(
            "Custom Product Enquiry",
            "custom"
        );

    });


// ==================================
// IMAGE UPLOAD DISPLAY
// ==================================

referenceImage.addEventListener("change", () => {

    const file = referenceImage.files[0];

    if (!file) {

        fileName.textContent =
            "Choose an image of what you want.";

        return;

    }

    if (!file.type.startsWith("image/")) {

        alert("Please select an image file.");

        referenceImage.value = "";

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        alert("Image must not exceed 5MB.");

        referenceImage.value = "";

        return;

    }

    fileName.textContent = file.name;

});


// ==================================
// PREPARE ORDER MESSAGE
// ==================================

orderForm.addEventListener("submit", event => {

    event.preventDefault();

    const customer = {

        product: selectedProduct.value,

        type: orderType.value,

        name: document.getElementById("customerName").value.trim(),

        phone: document.getElementById("customerPhone").value.trim(),

        email: document.getElementById("customerEmail").value.trim(),

        address: document.getElementById("customerAddress").value.trim(),

        quantity: document.getElementById("productQuantity").value,

        notes: document.getElementById("orderNotes").value.trim(),

        image: referenceImage.files[0]?.name || "No image uploaded"

    };


    const message = `
POPSTORE ${customer.type.toUpperCase()}

Product: ${customer.product}

Customer Name: ${customer.name}

Phone: ${customer.phone}

Email: ${customer.email}

Delivery Address: ${customer.address}

Quantity: ${customer.quantity}

Additional Information: ${customer.notes}

Reference Image: ${customer.image}

Please contact me regarding this order.
    `.trim();


    // PREPARE WHATSAPP LINK

    const whatsappNumber = ADMIN_WHATSAPP.replace(/\D/g, "");

    whatsappOrder.href =
        `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;


    // PREPARE EMAIL LINK

    const emailSubject = encodeURIComponent(
        `PopStore Order - ${customer.product}`
    );

    const emailBody = encodeURIComponent(message);

    emailOrder.href =
        `mailto:${ADMIN_EMAIL}?subject=${emailSubject}&body=${emailBody}`;


    // SHOW DELIVERY OPTIONS

    orderForm.hidden = true;

    orderResult.hidden = false;

});
