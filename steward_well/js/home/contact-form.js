// Home page: the contact form opens the visitor's email app with their message filled in.
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("email-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();

      // Get form values
      const name = document.getElementById("Full-name").value;
      const email = document.getElementById("Contact-email").value;
      const message = document.getElementById("More-info").value;

      // Construct mailto link
      const subject = `Enquiry from ${name}`;
      const body = `${message}`;

      const mailtoLink = `mailto:info@stewardwellcapital.com?subject=${encodeURIComponent(
        subject,
      )}&body=${encodeURIComponent(body)}`;

      // Open email client
      window.location.href = mailtoLink;

      // Handle UI feedback
      const successMsg = document.querySelector(".contact_success");
      const errorMsg = document.querySelector(".contact_error");

      if (errorMsg) errorMsg.style.display = "none";

      if (successMsg) {
        successMsg.style.display = "block";
        successMsg.innerHTML = "<div>Opening your email client...</div>";
      }

      // Hide the form to mimic successful submission UI
      form.style.display = "none";

      form.reset();
    });
  }
});
