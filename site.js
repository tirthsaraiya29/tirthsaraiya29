(function () {
  "use strict";

  var root = document.documentElement;
  var themeKey = "ts-theme";
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function readTheme() {
    try {
      var saved = localStorage.getItem(themeKey);
      if (saved === "light" || saved === "dark") return saved;
    } catch (e) {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(value) {
    root.setAttribute("data-theme", value);
    try {
      localStorage.setItem(themeKey, value);
    } catch (e) {}
    var toggle = document.querySelector("[data-theme-toggle]");
    if (toggle) {
      var label = value === "dark" ? "Switch to light theme" : "Switch to dark theme";
      toggle.setAttribute("aria-label", label);
      toggle.setAttribute("title", label);
    }
  }

  // Inject one shared SVG displacement filter for subtle Liquid Glass edge refraction.
  function ensureRefractionFilter() {
    if (document.getElementById("lg-svg-defs")) return;
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("id", "lg-svg-defs");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.style.width = "0";
    svg.style.height = "0";
    svg.style.overflow = "hidden";
    svg.style.pointerEvents = "none";

    var defs = document.createElementNS(ns, "defs");
    var filter = document.createElementNS(ns, "filter");
    filter.setAttribute("id", "lg-refract");
    filter.setAttribute("x", "-6%");
    filter.setAttribute("y", "-16%");
    filter.setAttribute("width", "112%");
    filter.setAttribute("height", "132%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    var noise = document.createElementNS(ns, "feTurbulence");
    noise.setAttribute("type", "fractalNoise");
    noise.setAttribute("baseFrequency", "0.009 0.028");
    noise.setAttribute("numOctaves", "1");
    noise.setAttribute("seed", "3");
    noise.setAttribute("result", "lensNoise");

    var smooth = document.createElementNS(ns, "feGaussianBlur");
    smooth.setAttribute("in", "lensNoise");
    smooth.setAttribute("stdDeviation", "2.2");
    smooth.setAttribute("result", "lensMap");

    var displace = document.createElementNS(ns, "feDisplacementMap");
    displace.setAttribute("in", "SourceGraphic");
    displace.setAttribute("in2", "lensMap");
    displace.setAttribute("scale", "10");
    displace.setAttribute("xChannelSelector", "R");
    displace.setAttribute("yChannelSelector", "G");

    filter.appendChild(noise);
    filter.appendChild(smooth);
    filter.appendChild(displace);
    defs.appendChild(filter);
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  function normalisePath(value) {
    if (value.slice(-5) === ".html") value = value.slice(0, -5);
    while (value.length > 1 && value.charAt(value.length - 1) === "/") {
      value = value.slice(0, -1);
    }
    return value || "/";
  }

  applyTheme(readTheme());

  document.addEventListener("DOMContentLoaded", function () {
    ensureRefractionFilter();

    var header = document.querySelector(".site-header");
    var shell = document.querySelector(".header-inner");

    function updateScrollState() {
      if (!header) return;
      header.setAttribute("data-scrolled", window.scrollY > 18 ? "true" : "false");
    }

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });

    if (shell && !reducedMotion && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      shell.addEventListener("pointermove", function (e) {
        var rect = shell.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = ((e.clientX - rect.left) / rect.width) * 100;
        var y = ((e.clientY - rect.top) / rect.height) * 100;
        shell.style.setProperty("--lg-x", x.toFixed(1) + "%");
        shell.style.setProperty("--lg-y", y.toFixed(1) + "%");
      });

      shell.addEventListener("pointerleave", function () {
        shell.style.setProperty("--lg-x", "18%");
        shell.style.setProperty("--lg-y", "0%");
      });
    }

    var themeButton = document.querySelector("[data-theme-toggle]");
    if (themeButton) {
      themeButton.addEventListener("click", function () {
        applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
      });
    }

    var menuButton = document.querySelector("[data-menu-toggle]");
    var nav = document.querySelector("[data-site-nav]");

    function closeMenu() {
      if (!menuButton || !nav) return;
      nav.setAttribute("data-open", "false");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
    }

    if (menuButton && nav) {
      menuButton.addEventListener("click", function () {
        var open = nav.getAttribute("data-open") === "true";
        nav.setAttribute("data-open", open ? "false" : "true");
        menuButton.setAttribute("aria-expanded", open ? "false" : "true");
        menuButton.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
      });

      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) closeMenu();
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu();
      });

      document.addEventListener("click", function (e) {
        if (!nav.contains(e.target) && !menuButton.contains(e.target)) closeMenu();
      });
    }

    var currentPath = normalisePath(location.pathname);
    document.querySelectorAll("[data-nav-link]").forEach(function (link) {
      var target = normalisePath(new URL(link.getAttribute("href"), location.origin).pathname);
      if (target === currentPath || (target === "/projects" && currentPath.indexOf("/projects/") === 0)) {
        link.setAttribute("aria-current", "page");
      }
    });

    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });

    document.querySelectorAll("[data-copy-text]").forEach(function (button) {
      button.addEventListener("click", function () {
        var text = button.getAttribute("data-copy-text");
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          button.textContent = "Copy unavailable";
          return;
        }
        navigator.clipboard.writeText(text).then(function () {
          button.textContent = "Copied email";
          button.setAttribute("data-copied", "true");
          window.setTimeout(function () {
            button.textContent = "Copy email";
            button.removeAttribute("data-copied");
          }, 2400);
        }).catch(function () {
          button.textContent = "Copy unavailable";
        });
      });
    });
  });
})();
