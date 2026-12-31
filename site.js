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
    return "dark";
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
    noise.setAttribute("baseFrequency", "0.008 0.026");
    noise.setAttribute("numOctaves", "1");
    noise.setAttribute("seed", "7");
    noise.setAttribute("result", "lensNoise");

    var smooth = document.createElementNS(ns, "feGaussianBlur");
    smooth.setAttribute("in", "lensNoise");
    smooth.setAttribute("stdDeviation", "2.2");
    smooth.setAttribute("result", "lensMap");

    var displace = document.createElementNS(ns, "feDisplacementMap");
    displace.setAttribute("in", "SourceGraphic");
    displace.setAttribute("in2", "lensMap");
    displace.setAttribute("scale", "11");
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

    // Scroll progress bar at top edge.
    var progressBar = document.createElement("div");
    progressBar.className = "scroll-progress";
    progressBar.setAttribute("aria-hidden", "true");
    document.body.insertBefore(progressBar, document.body.firstChild);

    function updateScroll() {
      var scrollTop = window.scrollY || 0;
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
      root.style.setProperty("--scroll-progress", ratio.toFixed(4));
      if (header) {
        header.setAttribute("data-scrolled", scrollTop > 18 ? "true" : "false");
      }
    }

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });

    // Pointer-reactive specular highlight on the floating Liquid Glass capsule.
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

    // Theme toggle.
    var themeButton = document.querySelector("[data-theme-toggle]");
    if (themeButton) {
      themeButton.addEventListener("click", function () {
        applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
      });
    }

    // Mobile drawer menu.
    var menuButton = document.querySelector("[data-menu-toggle]");
    var nav = document.querySelector("[data-site-nav]");

    function closeMenu(returnFocus) {
      if (!menuButton || !nav) return;
      if (nav.getAttribute("data-open") !== "true") return;
      nav.setAttribute("data-open", "false");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
      if (returnFocus) menuButton.focus();
    }

    if (menuButton && nav) {
      menuButton.addEventListener("click", function () {
        var open = nav.getAttribute("data-open") === "true";
        nav.setAttribute("data-open", open ? "false" : "true");
        menuButton.setAttribute("aria-expanded", open ? "false" : "true");
        menuButton.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
      });

      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) closeMenu(false);
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu(true);
      });

      document.addEventListener("click", function (e) {
        if (!nav.contains(e.target) && !menuButton.contains(e.target)) closeMenu(false);
      });
    }

    // Active nav marker.
    var currentPath = normalisePath(location.pathname);
    document.querySelectorAll("[data-nav-link]").forEach(function (link) {
      var target = normalisePath(new URL(link.getAttribute("href"), location.origin).pathname);
      if (target === currentPath || (target === "/projects" && currentPath.indexOf("/projects/") === 0)) {
        link.setAttribute("aria-current", "page");
      }
    });

    // Dynamic year.
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });

    // Copy email buttons.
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

    // Auto-wrap .code-plate blocks with a working copy button.
    document.querySelectorAll(".code-plate").forEach(function (plate) {
      if (plate.parentElement && plate.parentElement.classList.contains("code-plate-wrap")) return;
      var wrap = document.createElement("div");
      wrap.className = "code-plate-wrap";
      plate.parentNode.insertBefore(wrap, plate);
      wrap.appendChild(plate);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "Copy code snippet");
      btn.addEventListener("click", function () {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          btn.textContent = "N/A";
          return;
        }
        navigator.clipboard.writeText(plate.textContent.trim()).then(function () {
          btn.textContent = "Copied";
          window.setTimeout(function () {
            btn.textContent = "Copy";
          }, 2000);
        }).catch(function () {
          btn.textContent = "Failed";
        });
      });
      wrap.appendChild(btn);
    });

    // Scroll spy for developer documentation TOC links.
    var docLinks = document.querySelectorAll(".doc-nav a[href^='#']");
    if (docLinks.length && "IntersectionObserver" in window) {
      var sectionMap = {};
      docLinks.forEach(function (link) {
        var id = link.getAttribute("href").slice(1);
        var section = document.getElementById(id);
        if (section) sectionMap[id] = link;
      });

      var docObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          docLinks.forEach(function (l) {
            l.removeAttribute("data-active");
          });
          var active = sectionMap[entry.target.id];
          if (active) active.setAttribute("data-active", "true");
        });
      }, { rootMargin: "-22% 0px -68% 0px", threshold: 0 });

      Object.keys(sectionMap).forEach(function (id) {
        docObserver.observe(document.getElementById(id));
      });
    }

    // Working filter bar on /projects.
    var filterButtons = document.querySelectorAll("[data-filter]");
    var filterItems = document.querySelectorAll("[data-category]");
    var filterCount = document.querySelector("[data-filter-count]");
    var emptyNotice = document.querySelector("[data-filter-empty]");

    if (filterButtons.length && filterItems.length) {
      function applyFilter(category) {
        var shown = 0;
        filterItems.forEach(function (item) {
          var cats = (item.getAttribute("data-category") || "").split(/\s+/);
          var match = category === "all" || cats.indexOf(category) !== -1;
          item.setAttribute("data-hidden", match ? "false" : "true");
          if (match) shown++;
        });
        filterButtons.forEach(function (btn) {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-filter") === category ? "true" : "false");
        });
        if (filterCount) {
          filterCount.textContent = "Showing " + shown + (shown === 1 ? " project" : " projects");
        }
        if (emptyNotice) {
          emptyNotice.setAttribute("data-hidden", shown === 0 ? "false" : "true");
        }
      }

      filterButtons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          applyFilter(btn.getAttribute("data-filter"));
        });
      });

      applyFilter("all");
    }

    // Subtle scroll reveal for showcase plates.
    var reveals = document.querySelectorAll("[data-reveal]");
    if (reveals.length) {
      if (reducedMotion || !("IntersectionObserver" in window)) {
        reveals.forEach(function (el) {
          el.setAttribute("data-reveal", "visible");
        });
      } else {
        var revealObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.setAttribute("data-reveal", "visible");
            revealObserver.unobserve(entry.target);
          });
        }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });

        reveals.forEach(function (el) {
          revealObserver.observe(el);
        });
      }
    }
  });
})();
