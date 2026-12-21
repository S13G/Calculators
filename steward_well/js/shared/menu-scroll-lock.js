// Shared by both calculator pages: stop the page scrolling behind the open phone menu.
//Stop body from scrolling when menu button is clicked
$(".nav_button").on("click", function () {
  $("body").toggleClass("no-scroll");
});
