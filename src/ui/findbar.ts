import type { FindTarget } from "../editors/types";

/** Find & replace bar (Ctrl/Cmd+F) bound to whichever editor is active. */
export class FindBar {
  private readonly el: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly replaceInput: HTMLInputElement;
  private readonly count: HTMLElement;
  private total = 0;

  constructor(
    container: HTMLElement,
    private readonly target: () => FindTarget,
    private readonly canEdit: () => boolean,
  ) {
    this.el = document.createElement("div");
    this.el.className = "findbar";
    this.el.hidden = true;
    this.el.innerHTML = `
      <input class="find-input" type="search" placeholder="Buscar" aria-label="Buscar" />
      <span class="find-count" aria-live="polite"></span>
      <button class="icon-btn small" data-act="prev" title="Anterior (Shift+Enter)" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="m18 15-6-6-6 6"/></svg></button>
      <button class="icon-btn small" data-act="next" title="Siguiente (Enter)" aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
      <input class="replace-input" type="text" placeholder="Reemplazar" aria-label="Reemplazar" />
      <button class="text-btn" data-act="replace" title="Reemplazar esta coincidencia">Reemplazar</button>
      <button class="text-btn" data-act="all" title="Reemplazar todas">Todas</button>
      <button class="icon-btn small" data-act="close" title="Cerrar (Esc)" aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>`;
    container.prepend(this.el);
    this.input = this.el.querySelector(".find-input")!;
    this.replaceInput = this.el.querySelector(".replace-input")!;
    this.count = this.el.querySelector(".find-count")!;

    this.input.addEventListener("input", () => this.search());
    this.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.shiftKey ? this.target().prev() : this.target().next();
        this.updateCount();
      }
    });
    this.replaceInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.act("replace");
      }
    });
    this.el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      }
    });
    this.el.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
      b.addEventListener("click", () => this.act(b.dataset.act!)),
    );
  }

  get isOpen() {
    return !this.el.hidden;
  }

  open(query?: string) {
    this.el.hidden = false;
    const editable = this.canEdit();
    this.el.classList.toggle("no-replace", !editable);
    if (query !== undefined) this.input.value = query;
    this.input.focus();
    this.input.select();
    this.search();
  }

  close() {
    this.el.hidden = true;
    this.target().clear();
  }

  /** Re-runs the search, e.g. after the document or the editor changed. */
  search() {
    this.total = this.isOpen ? this.target().setQuery(this.input.value) : 0;
    this.updateCount();
  }

  private act(action: string) {
    const t = this.target();
    if (action === "prev") t.prev();
    if (action === "next") t.next();
    if (action === "close") return this.close();
    if (action === "replace" && this.canEdit()) {
      t.replaceCurrent(this.replaceInput.value);
      this.total = t.setQuery(this.input.value);
    }
    if (action === "all" && this.canEdit()) {
      t.replaceAll(this.replaceInput.value);
      this.total = t.setQuery(this.input.value);
    }
    this.updateCount();
  }

  private updateCount() {
    if (!this.input.value) {
      this.count.textContent = "";
      return;
    }
    const current = this.target().current();
    this.count.textContent = this.total ? `${current + 1 || "–"} de ${this.total}` : "Sin resultados";
  }
}
