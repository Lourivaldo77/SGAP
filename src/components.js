(() => {
  const components = {
    sidebar: "../components/sidebar.html",
    header: "../components/header.html",
  };

  async function loadComponent(selector, fallbackPath) {
    const element = document.querySelector(selector);

    if (!element) return;
    const path = element.dataset.sidebarSrc || element.dataset.headerSrc || fallbackPath;

    try {
      const response = await fetch(path);

      if (!response.ok) {
        throw new Error(`Erro ao carregar ${path}`);
      }

      element.innerHTML = await response.text();
    } catch (error) {
      console.error(error);
    }
  }


  function setActivePage() {
    const page = location.pathname.split("/").pop().replace(".html", "");

    const link = document.querySelector(`[data-page="${page}"]`);

    if (link) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  }


  function mobileMenu() {
    const button = document.querySelector(".menu-toggle");

    if (!button) return;

    button.addEventListener("click", () => {
      document.body.classList.toggle("sidebar-open");
    });
  }

  async function init() {
    await Promise.all([
      loadComponent("[data-sidebar]", components.sidebar),
      loadComponent("[data-header]", components.header),
    ]);

    setActivePage();
    mobileMenu();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
