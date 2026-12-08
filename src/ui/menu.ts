export type MenuItem = { label: string; shortcut?: string; action: () => void; disabled?: boolean } | "separator";

let openMenu: HTMLElement | null = null;

export function closeMenu() {
  openMenu?.remove();
  openMenu = null;
}

/** Shows a small popup menu at a point or under an element. */
export function showMenu(at: { x: number; y: number } | HTMLElement, items: MenuItem[]) {
  closeMenu();
  const menu = document.createElement("div");
  menu.className = "menu";
  menu.setAttribute("role", "menu");

  for (const item of items) {
    if (item === "separator") {
      menu.append(Object.assign(document.createElement("hr"), { className: "menu-sep" }));
      continue;
    }
    const btn = document.createElement("button");
    btn.className = "menu-item";
    btn.setAttribute("role", "menuitem");
    btn.disabled = !!item.disabled;
    btn.innerHTML = `<span></span><kbd></kbd>`;
    btn.children[0].textContent = item.label;
    btn.children[1].textContent = item.shortcut ?? "";
    btn.addEventListener("click", () => {
      closeMenu();
      item.action();
    });
    menu.append(btn);
  }

  document.body.append(menu);
  const point = at instanceof HTMLElement ? anchorPoint(at) : at;
  const { width, height } = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(point.x, window.innerWidth - width - 8)}px`;
  menu.style.top = `${Math.min(point.y, window.innerHeight - height - 8)}px`;
  openMenu = menu;
  (menu.querySelector("button:not(:disabled)") as HTMLElement | null)?.focus();
}

function anchorPoint(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.right - 220 > 0 ? r.right - 220 : r.left, y: r.bottom + 4 };
}

document.addEventListener("mousedown", (e) => {
  if (openMenu && !openMenu.contains(e.target as Node)) closeMenu();
});
document.addEventListener("keydown", (e) => {
  if (!openMenu) return;
  if (e.key === "Escape") closeMenu();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const buttons = [...openMenu.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  }
});
