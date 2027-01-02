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

  // The SVG filter is applied to an inert visual copy of the page, not to
  // backdrop-filter. This avoids browser-specific backdrop displacement limits.
  function ensureRefractionFilter() {
    if (document.getElementById("lg-svg-defs")) return;
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("id", "lg-svg-defs");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "fixed";
    svg.style.left = "0";
    svg.style.top = "0";
    svg.style.width = "0";
    svg.style.height = "0";
    svg.style.overflow = "hidden";
    svg.style.pointerEvents = "none";

    var defs = document.createElementNS(ns, "defs");
    var filter = document.createElementNS(ns, "filter");
    filter.setAttribute("id", "lg-refract");
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    filter.setAttribute("primitiveUnits", "userSpaceOnUse");
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", "100%");
    filter.setAttribute("height", "100%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    var map = document.createElementNS(ns, "feImage");
    map.setAttribute("id", "lg-displacement-map");
    map.setAttribute("x", "0");
    map.setAttribute("y", "0");
    map.setAttribute("width", "1");
    map.setAttribute("height", "1");
    map.setAttribute("preserveAspectRatio", "none");
    map.setAttribute("result", "lensMap");

    var displace = document.createElementNS(ns, "feDisplacementMap");
    displace.setAttribute("in", "SourceGraphic");
    displace.setAttribute("in2", "lensMap");
    displace.setAttribute("scale", "44");
    displace.setAttribute("xChannelSelector", "R");
    displace.setAttribute("yChannelSelector", "G");

    filter.appendChild(map);
    filter.appendChild(displace);
    defs.appendChild(filter);
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  function initLiquidGlassRefraction(header, shell) {
    var main = document.querySelector("main");
    if (!header || !shell || !main || !document.createElement("canvas").getContext) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return;

    var stage = document.createElement("div");
    stage.className = "lg-refraction-stage";
    stage.setAttribute("aria-hidden", "true");
    stage.inert = true;

    var scene = document.createElement("div");
    scene.className = "lg-refraction-scene";
    scene.inert = true;
    stage.appendChild(scene);
    document.body.appendChild(stage);

    var filter = document.getElementById("lg-refract");
    var mapNode = document.getElementById("lg-displacement-map");
    if (!filter || !mapNode) {
      stage.remove();
      return;
    }
    stage.style.filter = "url(#lg-refract)";

    var footer = document.querySelector(".site-footer");
    var rebuildQueued = false;
    var lastMapKey = "";

    function roundedRectDistance(x, y, rect, radius) {
      var qx = Math.abs(x - (rect.left + rect.width / 2)) - (rect.width / 2 - radius);
      var qy = Math.abs(y - (rect.top + rect.height / 2)) - (rect.height / 2 - radius);
      var outsideX = Math.max(qx, 0);
      var outsideY = Math.max(qy, 0);
      return Math.hypot(outsideX, outsideY) + Math.min(Math.max(qx, qy), 0) - radius;
    }

    function updateDisplacementMap(rect, viewportWidth, viewportHeight) {
      var width = Math.max(1, Math.ceil(viewportWidth));
      var height = Math.max(1, Math.ceil(viewportHeight));
      var radius = Math.min(rect.height / 2, rect.width / 2);
      var mapKey = [width, height, rect.left.toFixed(1), rect.top.toFixed(1), rect.width.toFixed(1), rect.height.toFixed(1)].join(":");
      if (mapKey === lastMapKey) return;
      lastMapKey = mapKey;

      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      var context = canvas.getContext("2d");
      if (!context) return;
      var pixels = context.createImageData(width, height);
      var data = pixels.data;
      for (var p = 0; p < data.length; p += 4) {
        data[p] = 128;
        data[p + 1] = 128;
        data[p + 2] = 128;
        data[p + 3] = 255;
      }

      var band = Math.max(10, Math.min(24, rect.height * 0.32));
      var reach = band * 3;
      var left = Math.max(1, Math.floor(rect.left - reach));
      var right = Math.min(width - 1, Math.ceil(rect.right + reach));
      var top = Math.max(1, Math.floor(rect.top - reach));
      var bottom = Math.min(height - 1, Math.ceil(rect.bottom + reach));
      var scale = 44;
      var amplitude = Math.min(13, Math.max(7, rect.height * 0.17));

      for (var y = top; y < bottom; y++) {
        for (var x = left; x < right; x++) {
          var distance = roundedRectDistance(x, y, rect, radius);
          if (distance > 0 || distance < -reach) continue;
          var dx = roundedRectDistance(x + 1, y, rect, radius) - roundedRectDistance(x - 1, y, rect, radius);
          var dy = roundedRectDistance(x, y + 1, rect, radius) - roundedRectDistance(x, y - 1, rect, radius);
          var length = Math.hypot(dx, dy) || 1;
          var strength = Math.exp(distance / band);
          var offsetX = (-dx / length) * amplitude * strength;
          var offsetY = (-dy / length) * amplitude * strength;
          var index = (y * width + x) * 4;
          data[index] = Math.max(0, Math.min(255, 128 + offsetX / scale * 255));
          data[index + 1] = Math.max(0, Math.min(255, 128 + offsetY / scale * 255));
        }
      }

      context.putImageData(pixels, 0, 0);
      var source = canvas.toDataURL("image/png");
      mapNode.setAttribute("width", String(width));
      mapNode.setAttribute("height", String(height));
      mapNode.setAttribute("href", source);
      mapNode.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", source);

      var margin = 30;
      filter.setAttribute("x", String(Math.max(0, rect.left - margin)));
      filter.setAttribute("y", String(Math.max(0, rect.top - margin)));
      filter.setAttribute("width", String(Math.min(width, rect.right + margin) - Math.max(0, rect.left - margin)));
      filter.setAttribute("height", String(Math.min(height, rect.bottom + margin) - Math.max(0, rect.top - margin)));
    }

    function rewriteCloneIds(clone, prefix) {
      var nodes = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll("[id]")));
      var ids = Object.create(null);
      nodes.forEach(function (node, index) {
        if (!node.id) return;
        var oldId = node.id;
        var newId = prefix + "-" + index + "-" + oldId;
        ids[oldId] = newId;
        node.id = newId;
      });
      nodes.forEach(function (node) {
        Array.prototype.slice.call(node.attributes || []).forEach(function (attribute) {
          var value = attribute.value;
          value = value.replace(/url\(#([^)]+)\)/g, function (match, id) {
            return "url(#" + (ids[id] || id) + ")";
          });
          if ((attribute.name === "href" || attribute.name === "xlink:href") && value.charAt(0) === "#") {
            value = "#" + (ids[value.slice(1)] || value.slice(1));
          }
          node.setAttribute(attribute.name, value);
        });
      });
      return clone;
    }

    function rebuildScene() {
      var viewportWidth = Math.max(1, document.documentElement.clientWidth);
      var viewportHeight = Math.max(1, window.innerHeight);
      scene.replaceChildren();

      var underlay = document.createElement("div");
      underlay.className = "lg-refraction-underlay";
      underlay.style.top = window.scrollY + "px";
      underlay.style.left = window.scrollX + "px";
      underlay.style.width = viewportWidth + "px";
      underlay.style.height = viewportHeight + "px";
      scene.appendChild(underlay);

      var spacer = document.createElement("div");
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.height = header.offsetHeight + "px";
      spacer.style.width = "100%";
      scene.appendChild(spacer);

      var mainClone = rewriteCloneIds(main.cloneNode(true), "lg-main-copy");
      mainClone.setAttribute("aria-hidden", "true");
      mainClone.inert = true;
      mainClone.querySelectorAll("[data-reveal]").forEach(function (element) {
        element.setAttribute("data-reveal", "visible");
      });
      mainClone.querySelectorAll("input, textarea, select").forEach(function (element) {
        if ("value" in element) element.value = "";
        if ("checked" in element) element.checked = false;
      });
      scene.appendChild(mainClone);

      if (footer) {
        var footerClone = rewriteCloneIds(footer.cloneNode(true), "lg-footer-copy");
        footerClone.setAttribute("aria-hidden", "true");
        footerClone.inert = true;
        scene.appendChild(footerClone);
      }

      scene.style.width = viewportWidth + "px";
      scene.style.minHeight = Math.max(viewportHeight, document.documentElement.scrollHeight) + "px";
      updateCoveredControls();
    }

    function updateCoveredControls() {
      var rect = shell.getBoundingClientRect();
      var controls = scene.querySelectorAll(".button, .filter-btn, .code-copy-btn");
      controls.forEach(function (element) {
        var box = element.getBoundingClientRect();
        var overlaps = box.width > 0 && box.height > 0 &&
          box.left < rect.right && box.right > rect.left &&
          box.top < rect.bottom && box.bottom > rect.top;
        element.style.visibility = overlaps ? "hidden" : "";
      });
    }

    function updatePosition() {
      var rect = shell.getBoundingClientRect();
      var width = Math.max(1, document.documentElement.clientWidth);
      var height = Math.max(1, window.innerHeight);
      scene.style.top = (-window.scrollY) + "px";
      scene.style.left = (-window.scrollX) + "px";
      var top = Math.max(0, rect.top);
      var right = Math.max(0, width - rect.right);
      var bottom = Math.max(0, height - rect.bottom);
      var left = Math.max(0, rect.left);
      var radius = Math.min(rect.height / 2, rect.width / 2);
      stage.style.clipPath = "inset(" + top + "px " + right + "px " + bottom + "px " + left + "px round " + radius + "px)";
      updateCoveredControls();
      updateDisplacementMap(rect, width, height);
    }

    function scheduleRebuild() {
      if (rebuildQueued) return;
      rebuildQueued = true;
      window.requestAnimationFrame(function () {
        rebuildQueued = false;
        rebuildScene();
        updatePosition();
      });
    }

    rebuildScene();
    updatePosition();
    window.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", scheduleRebuild, { passive: true });

    if ("ResizeObserver" in window) {
      var resizeObserver = new ResizeObserver(scheduleRebuild);
      resizeObserver.observe(shell);
    }
    if ("MutationObserver" in window) {
      var mainObserver = new MutationObserver(scheduleRebuild);
      mainObserver.observe(main, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["data-hidden", "data-reveal", "data-active", "aria-pressed"]
      });
    }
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
    initLiquidGlassRefraction(header, shell);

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
