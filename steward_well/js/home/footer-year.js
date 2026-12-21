// Home page: keep the footer copyright year current. The year written in the HTML is the fallback.
document.querySelectorAll("[data-current-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});
