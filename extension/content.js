(() => {
  const STORAGE_KEY = "gemini-wide-mode";
  const ATTR = "data-gemini-wide-mode";
  const BUTTON_ID = "gemini-wide-mode-toggle";
  const MODES = ["default", "blocks", "full"];
  const MODE_LABELS = {
    default: "Стандарт",
    blocks: "Блоки",
    full: "На всю ширину",
  };
  const SVG_NS = "http://www.w3.org/2000/svg";

  let uiStarted = false;
  let scheduled = false;

  function svgEl(name, attrs) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function createIcon(mode) {
    const svg = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", fill: "none" });
    if (mode === "blocks") {
      svg.append(
        svgEl("rect", { x: "3", y: "4", width: "18", height: "4.2", rx: "1.2", stroke: "currentColor", "stroke-width": "1.8" }),
        svgEl("rect", { x: "7", y: "10", width: "10", height: "4.2", rx: "1.2", stroke: "currentColor", "stroke-width": "1.8" }),
        svgEl("rect", { x: "3", y: "16", width: "18", height: "4.2", rx: "1.2", stroke: "currentColor", "stroke-width": "1.8" })
      );
      return svg;
    }
    if (mode === "full") {
      svg.append(
        svgEl("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2", stroke: "currentColor", "stroke-width": "1.8" }),
        svgEl("path", { d: "M6 8.5h12M6 12h12M6 15.5h12", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" })
      );
      return svg;
    }
    svg.append(
      svgEl("rect", { x: "7", y: "4", width: "10", height: "16", rx: "2", stroke: "currentColor", "stroke-width": "1.8" }),
      svgEl("path", { d: "M9.5 8.5h5M9.5 12h5M9.5 15.5h3.5", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" })
    );
    return svg;
  }

  function isMode(value) {
    return MODES.includes(value);
  }

  function readMode() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return isMode(stored) ? stored : "default";
    } catch (_err) {
      return "default";
    }
  }

  function writeMode(mode) {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch (_err) {}
  }

  function currentMode() {
    const attr = document.documentElement.getAttribute(ATTR);
    return isMode(attr) ? attr : readMode();
  }

  function nextMode(mode) {
    return MODES[(MODES.indexOf(mode) + 1) % MODES.length];
  }

  function tooltipFor(mode) {
    return `Ширина: ${MODE_LABELS[mode]}. Далее: ${MODE_LABELS[nextMode(mode)]} (Alt+W)`;
  }

  function syncButton(button, mode) {
    const tooltip = tooltipFor(mode);
    if (button.dataset.mode === mode && button.title === tooltip && button.querySelector("svg")) return;
    button.dataset.mode = mode;
    button.title = tooltip;
    button.setAttribute("aria-label", tooltip);
    button.replaceChildren(createIcon(mode));
  }

  function applyMode(mode) {
    const next = isMode(mode) ? mode : "default";
    if (document.documentElement.getAttribute(ATTR) !== next) {
      document.documentElement.setAttribute(ATTR, next);
    }
    const button = document.getElementById(BUTTON_ID);
    if (button) syncButton(button, next);
  }

  function cycleMode() {
    const upcoming = nextMode(currentMode());
    writeMode(upcoming);
    applyMode(upcoming);
  }

  function createButton() {
    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      cycleMode();
    });
    syncButton(button, currentMode());
    return button;
  }

  function findRightSection() {
    return document.querySelector("top-bar-actions .right-section");
  }

  function sectionChild(section, node) {
    let current = node;
    while (current && current.parentElement !== section) current = current.parentElement;
    return current && current.parentElement === section ? current : null;
  }

  function insertionAnchor(section) {
    const share = section.querySelector("gem-button.persistent-share-button");
    if (share) return sectionChild(section, share) || section.firstChild;
    const more = section.querySelector("conversation-actions-icon");
    if (more) return sectionChild(section, more) || section.firstChild;
    return section.firstChild;
  }

  function buttonInPlace() {
    const section = findRightSection();
    const button = document.getElementById(BUTTON_ID);
    if (!section || !button || button.parentElement !== section) return false;
    const anchor = insertionAnchor(section);
    return anchor === button || button.nextSibling === anchor;
  }

  function ensureButton() {
    const section = findRightSection();
    if (!section) return;

    let button = document.getElementById(BUTTON_ID);
    if (!button) button = createButton();

    const anchor = insertionAnchor(section);
    if (anchor !== button && (button.parentElement !== section || button.nextSibling !== anchor)) {
      section.insertBefore(button, anchor);
    }
    syncButton(button, currentMode());
  }

  function scheduleEnsure() {
    if (scheduled || buttonInPlace()) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!buttonInPlace()) ensureButton();
    });
  }

  function onHotkey(event) {
    if (event.code !== "KeyW" || !event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    event.preventDefault();
    cycleMode();
  }

  function startUi() {
    if (uiStarted) return;
    uiStarted = true;
    ensureButton();
    new MutationObserver(scheduleEnsure).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    window.addEventListener("keydown", onHotkey, true);
  }

  applyMode(readMode());

  if (document.body) startUi();
  else document.addEventListener("DOMContentLoaded", startUi, { once: true });
})();
