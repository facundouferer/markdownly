import { fuzzyFilter } from "../fuzzy";
import { baseName } from "../paths";

export type PaletteEntry = { path: string; hint: string };

/** Quick open (Ctrl/Cmd+P): fuzzy search over files of the folder and recents. */
export class QuickOpen {
  private readonly overlay: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly list: HTMLElement;
  private entries: PaletteEntry[] = [];
  private shown: PaletteEntry[] = [];
  private active = 0;

  constructor(private readonly onPick: (path: string) => void) {
    this.overlay = document.createElement("div");
    this.overlay.className = "palette-overlay";
    this.overlay.hidden = true;
    this.overlay.innerHTML = `
      <div class="palette" role="dialog" aria-label="Abrir archivo rápido">
        <input type="search" placeholder="Buscar archivo por nombre…" aria-label="Buscar archivo" />
        <ul role="listbox"></ul>
      </div>`;
    document.body.append(this.overlay);
    this.input = this.overlay.querySelector("input")!;
    this.list = this.overlay.querySelector("ul")!;

    this.overlay.addEventListener("mousedown", (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.input.addEventListener("input", () => this.render());
    this.input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = this.shown.length;
        if (n) this.active = (this.active + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
        this.highlight();
      } else if (e.key === "Enter") {
        e.preventDefault();
        const pick = this.shown[this.active];
        if (pick) this.pick(pick.path);
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      }
    });
  }

  open(entries: PaletteEntry[]) {
    this.entries = entries;
    this.overlay.hidden = false;
    this.input.value = "";
    this.render();
    this.input.focus();
  }

  close() {
    this.overlay.hidden = true;
  }

  private pick(path: string) {
    this.close();
    this.onPick(path);
  }

  private render() {
    this.shown = fuzzyFilter(this.input.value, this.entries, (e) => e.hint).slice(0, 50);
    this.active = 0;
    this.list.replaceChildren(
      ...this.shown.map((entry, i) => {
        const li = document.createElement("li");
        li.setAttribute("role", "option");
        li.innerHTML = `<strong></strong><span></span>`;
        li.children[0].textContent = baseName(entry.path);
        li.children[1].textContent = entry.hint;
        li.addEventListener("mousemove", () => {
          this.active = i;
          this.highlight();
        });
        li.addEventListener("click", () => this.pick(entry.path));
        return li;
      }),
    );
    if (!this.shown.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = this.entries.length ? "Sin coincidencias" : "Abrí una carpeta para buscar archivos";
      this.list.append(li);
    }
    this.highlight();
  }

  private highlight() {
    [...this.list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === this.active)));
    this.list.children[this.active]?.scrollIntoView({ block: "nearest" });
  }
}
