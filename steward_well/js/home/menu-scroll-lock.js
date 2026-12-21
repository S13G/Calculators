// Home page: stop the page scrolling behind the open phone menu.
// Lock body scroll only when mobile nav is open
$(".nav_button").on("click", function () {
  const $btn = $(this);
  // Wait for Webflow to toggle w--open on the button
  setTimeout(function () {
    if ($btn.hasClass("w--open")) {
      $("body").addClass("no-scroll");
    } else {
      $("body").removeClass("no-scroll");
    }
  }, 0);
});
