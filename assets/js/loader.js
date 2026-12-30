(function () {
  var loader = document.getElementById("loader");
  if (!loader) return;
  var started = performance.now();
  var done = false;

  function hide() {
    if (done) return;
    done = true;
    loader.classList.add("is-done");
    loader.setAttribute("aria-hidden", "true");
    setTimeout(function () {
      if (loader.parentNode) loader.parentNode.removeChild(loader);
    }, 700);
  }

  function whenReady() {
    var wait = Math.max(0, 450 - (performance.now() - started));
    setTimeout(hide, wait);
  }

  if (document.readyState === "complete") whenReady();
  else window.addEventListener("load", whenReady, { once: true });
  setTimeout(hide, 3500);
})();
