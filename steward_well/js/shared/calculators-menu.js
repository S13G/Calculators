// Shared by the home and budget pages: open and close the Calculators menu in the top bar.
document.addEventListener("DOMContentLoaded", function () {
  const calculatorToggle = document.getElementById("calculatorToggle");
  const calculatorDropdown =
    document.getElementById("calculatorDropdown");
  const navMenu = document.querySelector(".nav_menu"); // Assuming this is your main navigation menu

  if (calculatorToggle && calculatorDropdown && navMenu) {
    calculatorToggle.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation(); // Prevent this click from immediately closing the dropdown via the window listener
      calculatorDropdown.classList.toggle("show");
    });

    // Close the dropdown if the user clicks outside of it, but not if clicking inside the nav menu itself
    window.addEventListener("click", function (event) {
      if (
        !calculatorToggle.contains(event.target) &&
        !calculatorDropdown.contains(event.target) &&
        !navMenu.contains(event.target)
      ) {
        calculatorDropdown.classList.remove("show");
      }
    });

    // Prevent clicks inside the dropdown from closing it
    calculatorDropdown.addEventListener("click", function (event) {
      event.stopPropagation();
    });
  }
});
