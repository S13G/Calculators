// Webflow start-up: marks the page as JavaScript-capable and touch-capable before it paints.
!(function (o, c) {
  var n = c.documentElement,
    t = " w-mod-";
  ((n.className += t + "js"),
    ("ontouchstart" in o ||
      (o.DocumentTouch && c instanceof DocumentTouch)) &&
      (n.className += t + "touch"));
})(window, document);
