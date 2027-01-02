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

  function isChromiumEngine() {
    var ua = navigator.userAgent || "";
    var iosWebKit = /\b(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo)\b/i.test(ua) ||
      (/\b(iPhone|iPad|iPod)\b/i.test(ua) && /AppleWebKit/i.test(ua));
    if (iosWebKit) return false;
    var brands = navigator.userAgentData && navigator.userAgentData.brands;
    if (brands && brands.some(function (brand) { return /^(Chromium|Google Chrome|Microsoft Edge|Opera)$/i.test(brand.brand); })) return true;
    return /(?:Chrome|Chromium|Edg|OPR|SamsungBrowser)\//i.test(ua);
  }

  function roundedRectDistance(x, y, width, height, radius) {
    var qx = Math.abs(x - width / 2) - (width / 2 - radius);
    var qy = Math.abs(y - height / 2) - (height / 2 - radius);
    var ox = Math.max(qx, 0);
    var oy = Math.max(qy, 0);
    return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
  }

  function initSpringIndicator(container, selector, activeSelector) {
    if (!container || reducedMotion || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var items = Array.prototype.slice.call(container.querySelectorAll(selector));
    if (!items.length) return;
    var indicator = document.createElement("span");
    indicator.className = "glass-indicator";
    indicator.setAttribute("aria-hidden", "true");
    container.insertBefore(indicator, container.firstChild);

    var current = { x: 0, y: 0, width: 0, height: 0, vx: 0, vy: 0, vw: 0, vh: 0 };
    var target = { x: 0, y: 0, width: 0, height: 0 };
    var frame = 0;
    var lastTime = 0;
    var hovered = null;
    var ready = false;

    function activeItem() { return container.querySelector(activeSelector) || items[0]; }
    function measure(item, snap) {
      if (!item) return;
      window.requestAnimationFrame(function () {
        var parent = container.getBoundingClientRect();
        var rect = item.getBoundingClientRect();
        if (!parent.width || !rect.width || !rect.height) return;
        target.x = rect.left - parent.left + container.scrollLeft;
        target.y = rect.top - parent.top + container.scrollTop;
        target.width = rect.width;
        target.height = rect.height;
        if (!ready || snap) {
          current.x = target.x; current.y = target.y;
          current.width = target.width; current.height = target.height;
          current.vx = current.vy = current.vw = current.vh = 0;
          ready = true;
          render();
        } else if (!frame) {
          lastTime = 0;
          frame = window.requestAnimationFrame(step);
        }
      });
    }
    function render() {
      indicator.style.width = Math.max(0, current.width) + "px";
      indicator.style.height = Math.max(0, current.height) + "px";
      indicator.style.transform = "translate3d(" + current.x.toFixed(2) + "px," + current.y.toFixed(2) + "px,0)";
    }
    function step(now) {
      var delta = lastTime ? Math.min(.032, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      [["x","vx"],["y","vy"],["width","vw"],["height","vh"]].forEach(function (pair) {
        var key = pair[0], velocity = pair[1];
        current[velocity] += ((target[key] - current[key]) * 245 - current[velocity] * 27) * delta;
        current[key] += current[velocity] * delta;
      });
      render();
      if (Math.abs(target.x-current.x)+Math.abs(target.y-current.y)+Math.abs(target.width-current.width)+Math.abs(target.height-current.height) < .3 &&
          Math.abs(current.vx)+Math.abs(current.vy)+Math.abs(current.vw)+Math.abs(current.vh) < .4) {
        current.x=target.x; current.y=target.y; current.width=target.width; current.height=target.height;
        current.vx=current.vy=current.vw=current.vh=0;
        render(); frame=0; lastTime=0; return;
      }
      frame = window.requestAnimationFrame(step);
    }
    function findItem(node) {
      var item = node && node.closest ? node.closest(selector) : null;
      return item && container.contains(item) ? item : null;
    }
    container.addEventListener("pointerover", function (event) {
      var item = findItem(event.target);
      if (item && item !== hovered) { hovered = item; measure(item, false); }
    });
    container.addEventListener("pointerleave", function () { hovered=null; measure(activeItem(), false); });
    container.addEventListener("focusin", function (event) { var item=findItem(event.target); if(item) measure(item,false); });
    container.addEventListener("focusout", function (event) { if(!container.contains(event.relatedTarget)) measure(activeItem(),false); });
    if ("ResizeObserver" in window) {
      var observer = new ResizeObserver(function () { measure(hovered || activeItem(), true); });
      observer.observe(container);
      items.forEach(function (item) { observer.observe(item); });
    } else {
      window.addEventListener("resize", function () { measure(hovered || activeItem(), true); }, { passive:true });
    }
    measure(activeItem(), true);
  }

  function initLiquidGlass() {
    var groups = [
      [".header-inner, .nav, .button, .theme-toggle, .menu-toggle, .filter-btn, .code-copy-btn, .doc-nav a, .copy-email", "clear"],
      [".hero-plate, .showcase-plate, .card, .contact-plate, .history-card, .profile-facts, .site-footer, .diagram-figure, .flow-step, .case-meta > div, .case-facts > div", "regular"],
      [".prose, .doc-content, .journal-entry, .callout, .doc-callout, .code-plate, .filter-empty, .tag, .status, .evidence-stamp, .claims-legend, .plate-visual, .card-visual", "reading"]
    ];
    var surfaces = [];
    groups.forEach(function (group) {
      document.querySelectorAll(group[0]).forEach(function (element) {
        if (surfaces.indexOf(element) !== -1) return;
        surfaces.push(element);
        element.setAttribute("data-glass", group[1]);
      });
    });

    surfaces.forEach(function (element) {
      var ancestor = element.parentElement;
      while (ancestor && ancestor !== document.body) {
        if (ancestor.hasAttribute("data-glass")) {
          element.setAttribute("data-glass-nested", "true");
          break;
        }
        ancestor = ancestor.parentElement;
      }
    });

    var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    if (finePointer && !reducedMotion) {
      document.querySelectorAll(".header-inner, .button, .filter-btn, .theme-toggle, .menu-toggle").forEach(function (element) {
        var pending = null;
        var frame = 0;
        element.addEventListener("pointermove", function (event) {
          if (event.pointerType === "touch") return;
          pending = { x:event.clientX, y:event.clientY };
          if (frame) return;
          frame = window.requestAnimationFrame(function () {
            frame = 0;
            if (!pending) return;
            var rect = element.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            var x = Math.max(0, Math.min(100, (pending.x - rect.left) / rect.width * 100));
            var y = Math.max(0, Math.min(100, (pending.y - rect.top) / rect.height * 100));
            element.style.setProperty("--glass-x", x.toFixed(1) + "%");
            element.style.setProperty("--glass-y", y.toFixed(1) + "%");
          });
        }, { passive:true });
        element.addEventListener("pointerleave", function () {
          pending = null;
          element.style.removeProperty("--glass-x");
          element.style.removeProperty("--glass-y");
        }, { passive:true });
      });
    }

    var reducedTransparency = window.matchMedia && window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
    var highContrast = window.matchMedia && window.matchMedia("(prefers-contrast: more)").matches;
    var forcedColors = window.matchMedia && window.matchMedia("(forced-colors: active)").matches;
    var chromium = isChromiumEngine();
    var supportsFilterUrl = Boolean(window.CSS && window.CSS.supports &&
      (window.CSS.supports("backdrop-filter", "url(#liquid-glass-test)") ||
       window.CSS.supports("-webkit-backdrop-filter", "url(#liquid-glass-test)")));
    var liveAllowed = chromium && supportsFilterUrl && !reducedTransparency && !highContrast && !forcedColors &&
      !reducedMotion && Boolean(document.createElement("canvas").getContext);
    root.setAttribute("data-glass-engine", liveAllowed ? "chromium-refraction" : (chromium ? "chromium-frost" : "frosted-fallback"));
    if (!liveAllowed) return;

    var definitions = document.getElementById("liquid-glass-definitions");
    var namespace = "http://www.w3.org/2000/svg";
    if (!definitions) {
      var svg = document.createElementNS(namespace, "svg");
      svg.id = "liquid-glass-definitions";
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.position = "absolute";
      svg.style.width = "0";
      svg.style.height = "0";
      svg.style.overflow = "hidden";
      svg.style.pointerEvents = "none";
      definitions = document.createElementNS(namespace, "defs");
      svg.appendChild(definitions);
      document.body.appendChild(svg);
    }

    var cache = new Map();
    var sequence = 0;
    var frame = 0;
    var pending = new Set();

    function append(parent, tag, attrs) {
      var node = document.createElementNS(namespace, tag);
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
      parent.appendChild(node);
      return node;
    }
    function makeMap(width, height, radius) {
      var scale = Math.min(1, 640 / Math.max(width, height), Math.sqrt(180000 / Math.max(1, width * height)));
      var mapWidth = Math.max(1, Math.ceil(width * scale));
      var mapHeight = Math.max(1, Math.ceil(height * scale));
      var canvas = document.createElement("canvas");
      canvas.width = mapWidth; canvas.height = mapHeight;
      var context = canvas.getContext("2d", { alpha:true, willReadFrequently:true });
      if (!context) return null;
      var image = context.createImageData(mapWidth, mapHeight);
      var pixels = image.data;
      var band = Math.max(5, Math.min(20, Math.min(width,height) * .28));
      for (var y=0; y<mapHeight; y++) {
        for (var x=0; x<mapWidth; x++) {
          var px=(x+.5)/scale, py=(y+.5)/scale;
          var distance=roundedRectDistance(px,py,width,height,radius);
          var red=128, green=128;
          if (distance<=0 && distance>=-band) {
            var dx=roundedRectDistance(px+1,py,width,height,radius)-roundedRectDistance(px-1,py,width,height,radius);
            var dy=roundedRectDistance(px,py+1,width,height,radius)-roundedRectDistance(px,py-1,width,height,radius);
            var length=Math.hypot(dx,dy)||1;
            var amount=50*Math.exp(distance/Math.max(1,band))*(.78+.22*Math.min(1,1+distance/(band*1.3)));
            red=Math.max(0,Math.min(255,128-(dx/length)*amount));
            green=Math.max(0,Math.min(255,128-(dy/length)*amount));
          }
          var index=(y*mapWidth+x)*4;
          pixels[index]=red; pixels[index+1]=green; pixels[index+2]=128; pixels[index+3]=255;
        }
      }
      context.putImageData(image,0,0);
      return canvas.toDataURL("image/png");
    }
    function getFilter(width,height,radius) {
      var key=Math.round(width)+"x"+Math.round(height)+"r"+Math.round(radius*10)/10;
      if(cache.has(key)) return cache.get(key);
      var source=makeMap(width,height,radius);
      if(!source) return null;
      var id="lg-lens-"+(sequence++);
      var filter=append(definitions,"filter",{
        id:id,filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse",
        x:"-14",y:"-14",width:String(width+28),height:String(height+28),
        "color-interpolation-filters":"sRGB"
      });
      var image=append(filter,"feImage",{x:"0",y:"0",width:String(width),height:String(height),preserveAspectRatio:"none",result:"lens-map"});
      image.setAttribute("href",source);
      image.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",source);
      var channels=[
        ["41","red-bend","R"],
        ["37","green-bend","G"],
        ["44","blue-bend","B"]
      ];
      var outputs=[];
      channels.forEach(function (channel,index) {
        var displaced=append(filter,"feDisplacementMap",{
          in:"SourceGraphic",in2:"lens-map",scale:channel[0],
          xChannelSelector:"R",yChannelSelector:"G",result:channel[1]
        });
        var values=[
          "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
          "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
          "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
        ][index];
        var matrix=append(filter,"feColorMatrix",{in:displaced.getAttribute("result"),type:"matrix",values:values,result:"channel-"+index});
        outputs.push(matrix.getAttribute("result"));
      });
      append(filter,"feBlend",{in:outputs[0],in2:outputs[1],mode:"screen",result:"red-green"});
      append(filter,"feBlend",{in:"red-green",in2:outputs[2],mode:"screen",result:"refracted"});
      var result={id:id};
      cache.set(key,result);
      return result;
    }
    function hasUnsafeAncestor(element) {
      var current=element.parentElement;
      while(current && current!==root) {
        var style=window.getComputedStyle(current);
        var opacity=parseFloat(style.opacity);
        var mask=(style.maskImage && style.maskImage!=="none") ||
          (style.webkitMaskImage && style.webkitMaskImage!=="none") ||
          (style.mask && style.mask!=="none");
        var clipped=style.clipPath && style.clipPath!=="none";
        var filtered=style.filter && style.filter!=="none";
        var willChange=/opacity|filter|mask|clip-path/i.test(style.willChange||"");
        if ((Number.isFinite(opacity)&&opacity<.999)||mask||clipped||filtered||willChange) return true;
        current=current.parentElement;
      }
      return false;
    }
    function activate(element) {
      if (!element.isConnected || element.getAttribute("data-glass-near")!=="true" ||
          element.getAttribute("data-glass-nested")==="true") return;
      if (hasUnsafeAncestor(element)) {
        element.setAttribute("data-glass-fallback","ancestor-boundary");
        return;
      }
      var rect=element.getBoundingClientRect();
      if (rect.width<8||rect.height<8) return;
      var style=window.getComputedStyle(element);
      var radius=parseFloat(style.borderTopLeftRadius)||Math.min(rect.width,rect.height)/2;
      radius=Math.min(rect.width/2,rect.height/2,Math.max(0,radius));
      var filter=getFilter(rect.width,rect.height,radius);
      if (!filter) return;
      element.style.setProperty("--glass-filter","url(#"+filter.id+") blur(17px) saturate(1.65)");
      element.setAttribute("data-glass-live","true");
      element.removeAttribute("data-glass-fallback");
    }
    function queue(element) {
      if (!element) return;
      pending.add(element);
      if (frame) return;
      frame=window.requestAnimationFrame(function () {
        frame=0;
        var batch=Array.from(pending);
        pending.clear();
        batch.forEach(activate);
      });
    }

    var liveSurfaces=Array.prototype.slice.call(document.querySelectorAll("[data-glass='clear']:not([data-glass-nested='true'])"));
    if (!liveSurfaces.length) return;
    if ("ResizeObserver" in window) {
      var resizeObserver=new ResizeObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.target.getAttribute("data-glass-near")==="true") queue(entry.target);
        });
      });
      liveSurfaces.forEach(function (element) { resizeObserver.observe(element); });
    } else {
      window.addEventListener("resize",function () {
        liveSurfaces.forEach(function (element) { if(element.getAttribute("data-glass-near")==="true") queue(element); });
      },{passive:true});
    }
    if ("IntersectionObserver" in window) {
      var intersectionObserver=new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var element=entry.target;
          if (entry.isIntersecting) {
            element.setAttribute("data-glass-near","true");
            queue(element);
          } else {
            element.setAttribute("data-glass-near","false");
            element.removeAttribute("data-glass-live");
            element.style.removeProperty("--glass-filter");
          }
        });
      },{rootMargin:"160px 0px",threshold:0});
      liveSurfaces.forEach(function (element) { intersectionObserver.observe(element); });
    } else {
      liveSurfaces.forEach(function (element) { element.setAttribute("data-glass-near","true"); queue(element); });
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
    var header = document.querySelector(".site-header");
    initLiquidGlass();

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

    initSpringIndicator(document.querySelector("[data-site-nav]"), "a", "a[aria-current='page']");
    initSpringIndicator(document.querySelector(".filter-bar"), "[data-filter]", "[data-filter][aria-pressed='true']");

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
