
// POPSTORE NEWSLETTER

const newsletterForm = document.getElementById("newsletterForm");

const newsletterMessage =
    document.getElementById("newsletterMessage");

if (newsletterForm) {

    newsletterForm.addEventListener("submit", event => {

        event.preventDefault();

        const email = document
            .getElementById("newsletterEmail")
            .value.trim();

        if (!email) return;

        newsletterMessage.textContent =
            "Thanks for your interest! Newsletter registration will be available soon.";

        newsletterForm.reset();

    });

}
