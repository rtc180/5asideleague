// Phone menu: shows 4 tabs + "More". Builds the More sheet from the remaining nav links.
(() => {
  const nav = document.querySelector("header nav");
  if (!nav) return;
  const rest = [...nav.querySelectorAll("a")].slice(4);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "m-more";
  more.setAttribute("aria-haspopup", "true");
  more.setAttribute("aria-expanded", "false");
  more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg><span>More</span>';
  nav.appendChild(more);

  const sheet = document.createElement("div");
  sheet.className = "m-sheet";
  sheet.innerHTML = rest.map((a) => a.outerHTML).join("");
  const scrim = document.createElement("div");
  scrim.className = "m-scrim";
  document.body.append(scrim, sheet);

  const set = (open) => {
    sheet.classList.toggle("open", open);
    scrim.classList.toggle("open", open);
    more.setAttribute("aria-expanded", open);
  };
  const sync = () => {
    const h = location.hash || "#home";
    sheet.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.hash === h.split("/")[0]));
    more.classList.toggle("on", [...sheet.querySelectorAll("a")].some((a) => a.classList.contains("on")));
  };
  more.addEventListener("click", () => set(!sheet.classList.contains("open")));
  scrim.addEventListener("click", () => set(false));
  sheet.addEventListener("click", (e) => e.target.closest("a") && set(false));
  addEventListener("hashchange", () => { set(false); sync(); });
  sync();
})();
