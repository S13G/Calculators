// Shared by both calculator pages: stop the page scrolling behind the open phone menu.
// The home page uses js/home/menu-scroll-lock.js, which checks whether the menu is really open.
//Stop body from scrolling when menu button is clicked
$(".nav_button").on("click", function () {
  $("body").toggleClass("no-scroll");
});
