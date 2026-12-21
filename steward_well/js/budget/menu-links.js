// Budget page top bar (not part of the calculator): tapping a menu link closes the phone menu.
// Ensure the navbar closes and icon reverts when a menu link is clicked
$(".nav_menu_link:not(#calculatorToggle), .nav_cta").on(
  "click",
  function () {
    // Simulate a click on the nav_button to trigger Webflow's built-in close animation
    $(".nav_button").click();
  }
);
