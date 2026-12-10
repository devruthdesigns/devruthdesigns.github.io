let items = [];

const IMAGE_BASE = "public/images/";
const THUMB_BASE = "public/thumbnails/";
const CATEGORY_LABELS = {
  all: "All",
  packaging: "Packaging",
  branding: "Branding",
  "social-media": "Social Media",
  banners: "Banners",
};


// ── Scroll reveal observer ──
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const card = entry.target;
    const img = card.querySelector("img");
    const show = () => card.classList.add("visible");
    // Fade in once the thumbnail is actually ready, so the grey placeholder shows meanwhile
    if (img.complete && img.naturalWidth) show();
    else { img.addEventListener("load", show, { once: true }); img.addEventListener("error", show, { once: true }); }
    revealObserver.unobserve(card);
  });
}, { threshold: 0.08, rootMargin: "0px 0px -20px 0px" });

// ── State ──
let activeCategory = "all";
let searchQuery = "";
let visibleItems = [];
let lightboxIndex = 0;


// ── DOM refs ──
const grid        = document.getElementById("portfolioGrid");
const noResults   = document.getElementById("noResults");
const itemCount   = document.getElementById("itemCount");
const searchInput = document.getElementById("searchInput");
const searchClear = document.getElementById("searchClear");
const categoryBtn = document.getElementById("categoryBtn");
const categoryLabel = document.getElementById("categoryLabel");
const categoryDropdown = document.getElementById("categoryDropdown");
const categoryWrap = document.getElementById("categoryWrap");
const lightbox    = document.getElementById("lightbox");
const lbImg       = document.getElementById("lbImg");
const lbCaption   = document.getElementById("lbCaption");
const lbClose     = document.getElementById("lbClose");
const lbSpinner   = document.getElementById("lbSpinner");
const lbPrev      = document.getElementById("lbPrev");
const lbNext      = document.getElementById("lbNext");
const modalOverlay = document.getElementById("modalOverlay");
const modalClose  = document.getElementById("modalClose");
const contactBtn  = document.getElementById("contactBtn");

// ── Filter ──
function getFiltered() {
  const q = searchQuery.toLowerCase().trim();
  return items.filter(item => {
    const catMatch = activeCategory === "all" || item.category === activeCategory;
    const searchMatch = !q || item.title.toLowerCase().includes(q) || item.category.includes(q);
    return catMatch && searchMatch;
  });
}

function render({ resetScroll = false } = {}) {
  visibleItems = getFiltered();
  // A filter change shrinks the grid; if the page is still scrolled down, the
  // results end up hidden behind the sticky header/filter bar. Jump to top.
  if (resetScroll && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });

  grid.innerHTML = "";
  noResults.style.display = visibleItems.length ? "none" : "flex";
  itemCount.textContent = `Showing ${visibleItems.length} item${visibleItems.length !== 1 ? "s" : ""}`;

  visibleItems.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.idx = idx;

    const img = document.createElement("img");
    img.src = THUMB_BASE + item.file;
    img.alt = item.title;
    img.loading = "lazy";
    // Reserve the card's final height before the thumbnail downloads
    if (item.w && item.h) { img.width = item.w; img.height = item.h; }

    const overlay = document.createElement("div");
    overlay.className = "card-overlay";

    const info = document.createElement("div");
    info.className = "card-info";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = item.title;

    const badge = document.createElement("div");
    badge.className = "card-cat-badge";
    badge.textContent = CATEGORY_LABELS[item.category] || item.category;

    info.appendChild(title);
    info.appendChild(badge);
    overlay.appendChild(info);
    card.appendChild(img);
    card.appendChild(overlay);

    card.addEventListener("click", () => openLightbox(idx));
    grid.appendChild(card);
    revealObserver.observe(card);
  });
}

// ── Category dropdown ──
categoryBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const isOpen = categoryDropdown.classList.toggle("open");
  categoryBtn.classList.toggle("open", isOpen);
  categoryBtn.setAttribute("aria-expanded", isOpen);
});

document.addEventListener("click", (e) => {
  if (!categoryWrap.contains(e.target)) {
    categoryDropdown.classList.remove("open");
    categoryBtn.classList.remove("open");
    categoryBtn.setAttribute("aria-expanded", "false");
  }
});

document.querySelectorAll(".cat-option").forEach(option => {
  option.addEventListener("click", () => {
    activeCategory = option.dataset.value;
    categoryLabel.textContent = option.textContent;
    document.querySelectorAll(".cat-option").forEach(o => o.classList.remove("active"));
    option.classList.add("active");
    categoryDropdown.classList.remove("open");
    categoryBtn.classList.remove("open");
    render({ resetScroll: true });
  });
});

// ── Search ──
searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  searchClear.classList.toggle("visible", searchQuery.length > 0);
  render({ resetScroll: true });
});

searchClear.addEventListener("click", () => {
  searchInput.value = "";
  searchQuery = "";
  searchClear.classList.remove("visible");
  searchInput.focus();
  render({ resetScroll: true });
});


// ── Lightbox ──
function openLightbox(idx) {
  lightboxIndex = idx;
  updateLightbox();
  lightbox.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  lightbox.classList.remove("open");
  document.body.style.overflow = "";
  // Cancel any in-flight load and drop the old image, so it can't flash
  // the next time the lightbox opens.
  lbLoadToken++;
  hideLoader();
  lbImg.classList.add("loading");
  lbImg.removeAttribute("src");
}

// Each load gets a token; a newer load (or closing) invalidates older ones,
// so a slow image can never pop in over the one the user actually picked.
let lbLoadToken = 0;
let loaderShowTimer = null;
let loaderStopTimer = null;
const LOADER_DELAY = 150;  // don't flash the loader for cached/fast images
const LOADER_FADE  = 300;  // keep in sync with .lb-spinner transition

function showLoader() {
  clearTimeout(loaderStopTimer);
  lbSpinner.classList.add("running", "active");
}

function hideLoader() {
  clearTimeout(loaderShowTimer);
  lbSpinner.classList.remove("active");
  // stop the animation only after the fade-out has finished
  clearTimeout(loaderStopTimer);
  loaderStopTimer = setTimeout(() => lbSpinner.classList.remove("running"), LOADER_FADE);
}

function updateLightbox() {
  const item = visibleItems[lightboxIndex];
  const token = ++lbLoadToken;
  lbCaption.textContent = `${item.title}  ·  ${CATEGORY_LABELS[item.category]}`;
  lbPrev.style.display = lightboxIndex > 0 ? "flex" : "none";
  lbNext.style.display = lightboxIndex < visibleItems.length - 1 ? "flex" : "none";

  // Hide the current image immediately, show the loader only if loading takes a moment
  lbImg.classList.add("loading");
  clearTimeout(loaderShowTimer);
  loaderShowTimer = setTimeout(() => {
    if (token === lbLoadToken) showLoader();
  }, LOADER_DELAY);

  // Load and fully decode off-screen first, then swap it in. Swapping only
  // after decode avoids the browser briefly painting the previous image.
  const src = IMAGE_BASE + item.file;
  const pre = new Image();
  pre.src = src;
  const ready = pre.decode
    ? pre.decode()
    : new Promise((res, rej) => { pre.onload = res; pre.onerror = rej; });

  ready.catch(() => {}).then(() => {
    if (token !== lbLoadToken) return;
    lbImg.src = src;
    lbImg.alt = item.title;
    // wait a frame so the new image is painted before fading it in
    requestAnimationFrame(() => {
      if (token !== lbLoadToken) return;
      hideLoader();
      lbImg.classList.remove("loading");
    });
  });
}

lbClose.addEventListener("click", closeLightbox);
lbPrev.addEventListener("click", () => { lightboxIndex--; updateLightbox(); });
lbNext.addEventListener("click", () => { lightboxIndex++; updateLightbox(); });

lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });

document.addEventListener("keydown", (e) => {
  if (!lightbox.classList.contains("open")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft" && lightboxIndex > 0) { lightboxIndex--; updateLightbox(); }
  if (e.key === "ArrowRight" && lightboxIndex < visibleItems.length - 1) { lightboxIndex++; updateLightbox(); }
});

// ── Contact Modal ──
contactBtn.addEventListener("click", (e) => {
  e.preventDefault();
  modalOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
});

modalClose.addEventListener("click", () => {
  modalOverlay.classList.remove("open");
  document.body.style.overflow = "";
});

modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) {
    modalOverlay.classList.remove("open");
    document.body.style.overflow = "";
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalOverlay.classList.contains("open")) {
    modalOverlay.classList.remove("open");
    document.body.style.overflow = "";
  }
});

// ── Init ──
document.getElementById("footerYear").textContent = new Date().getFullYear();

fetch("public/items.json")
  .then(r => r.json())
  .then(data => {
    items = data;
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    render();
  });
