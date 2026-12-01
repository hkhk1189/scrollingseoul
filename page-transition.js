"use strict";

(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!reducedMotion.matches) {
    document.body.classList.add("page-entering");
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("page-entering")));
  }

  document.addEventListener("click",event => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== "_self" || link.hasAttribute("download")) return;
    const destination = new URL(link.href,location.href);
    if (!["http:","https:","file:"].includes(destination.protocol)) return;
    if (destination.origin !== location.origin) return;
    if (destination.pathname === location.pathname && destination.search === location.search) return;
    if (reducedMotion.matches) return;

    event.preventDefault();
    document.body.classList.remove("page-entering");
    document.body.classList.add("page-leaving");
    setTimeout(() => location.assign(destination.href),380);
  },true);

  addEventListener("pageshow",() => document.body.classList.remove("page-leaving"));
})();
