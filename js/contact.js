
const ADMIN_WHATSAPP = "234XXXXXXXXXX";
const ADMIN_EMAIL = "YOUR_ADMIN_EMAIL@example.com";

const contactForm = document.getElementById("contactForm");
const whatsappBtn = document.getElementById("whatsappBtn");
const emailBtn = document.getElementById("emailBtn");
const formNotice = document.getElementById("formNotice");

function getContactMessage() {
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const subject = document.getElementById("subject").value;
    const message = document.getElementById("message").value.trim();

    if (!contactForm.reportValidity()) {
        return null;
    }

    return `POPSTORE CONTACT ENQUIRY

Name: ${name}
Email: ${email}
Phone: ${phone || "Not provided"}
Enquiry: ${subject}

Message:
${message}`;
}

whatsappBtn.addEventListener("click", () => {
    const message = getContactMessage();

    if (!message) return;

    const url = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;

    window.open(url, "_blank");
});

emailBtn.addEventListener("click", () => {
    const message = getContactMessage();

    if (!message) return;

    const subject = encodeURIComponent("PopStore Contact Enquiry");
    const body = encodeURIComponent(message);

    window.location.href =
        `mailto:${ADMIN_EMAIL}?subject=${subject}&body=${body}`;
});
