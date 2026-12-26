const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

function revealSections() {
  if (motionPreference.matches || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08 });

  document.querySelectorAll("#portfolio h2, .feature, .project, #about > div, #services > div, #contact .wrap")
    .forEach(element => observer.observe(element));
}

// Interpolate between each pair of cubic curves in SVG coordinates.
function drawWaves() {
  for (const group of document.querySelectorAll(".waves g")) {
    const [first, last] = group.children;
    const coordinates = /-?\d+/g;
    const start = first.getAttribute("d");
    const end = last.getAttribute("d").match(coordinates).map(Number);
    const steps = 32;
    for (let i = 1; i < steps; i++) {
      let index = 0;
      const path = first.cloneNode();
      path.setAttribute("d", start.replace(coordinates, value =>
        Number(value) + (end[index++] - Number(value)) * i / steps
      ));
      group.append(path);
    }
  }
}

revealSections();
drawWaves();

// A local file browser needs explicit filenames for directory links.
if (location.protocol === "file:") {
  const root = new URL("../", document.currentScript.src);
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    const path = link.getAttribute("href").slice(1);
    const target = new URL(path || ".", root);
    if (target.pathname.endsWith("/")) target.pathname += "index.html";
    link.href = target.href;
  }
}
