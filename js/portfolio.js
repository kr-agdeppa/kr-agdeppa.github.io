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

function drawTrend() {
  const figure = document.querySelector(".analysis");
  const observations = figure.querySelector(".observations");
  const contours = figure.querySelector(".contours");
  const svg = "http://www.w3.org/2000/svg";

  // Fixed illustrative observations keep the plot stable across visits.
  const samples = Array.from({ length: 96 }, (_, i) => {
    const x = 14 + i * 512 / 95;
    const signal = 204 - .23 * x + 50 * Math.cos(x / 54);
    const noise = 32 * Math.sin(i * 2.3) + 21 * Math.cos(i * 4.8);
    const y = signal + noise;
    const dot = document.createElementNS(svg, "circle");
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.setAttribute("r", 3.1);
    dot.style.setProperty("--delay", (i / 95 * 6.4 - 7) + "s");
    observations.append(dot);
    return { x, y };
  });

  // A Gaussian-weighted mean and local spread shape the curve and its contours.
  const fit = Array.from({ length: 257 }, (_, i) => {
    const x = 14 + i * 2;
    let total = 0, sum = 0, squares = 0;
    for (const point of samples) {
      const weight = Math.exp(-0.5 * ((point.x - x) / 22) ** 2);
      total += weight;
      sum += weight * point.y;
      squares += weight * point.y ** 2;
    }
    const mean = sum / total;
    return { x, mean, spread: Math.sqrt(squares / total - mean ** 2) };
  });
  const curve = offset => "M" + fit.map(({ x, mean, spread }) =>
    x + "," + (mean + offset * spread).toFixed(2)
  ).join(" ");
  figure.querySelector("#fit").setAttribute("d", curve(0));
  for (let i = 1; i <= 9; i++) {
    const line = document.createElementNS(svg, "path");
    line.setAttribute("d", curve(i / 6) + curve(-i / 6));
    contours.append(line);
  }
  figure.hidden = false;
}

function scrollSkills(skills) {
  const list = skills.querySelector(".skills-list");
  const copy = list.cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  copy.removeAttribute("aria-labelledby");
  list.after(copy);

  skills.classList.add("is-ready");
}

scrollSkills(document.querySelector(".skills"));
revealSections();
drawTrend();
