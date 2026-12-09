// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar, type SidebarHandlers } from "./sidebar";

function makeHandlers(overrides: Partial<SidebarHandlers> = {}): SidebarHandlers {
  return {
    openFile: vi.fn(),
    openSearchHit: vi.fn(),
    revealHeading: vi.fn(),
    searchFolder: vi.fn(async () => []),
    create: vi.fn(async () => {}),
    rename: vi.fn(async () => {}),
    move: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    openFolder: vi.fn(),
    closeFolder: vi.fn(),
    newFile: vi.fn(),
    ...overrides,
  };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("Sidebar", () => {
  it("shows a new file button when no folder is open and calls newFile", () => {
    const el = document.createElement("aside");
    document.body.append(el);
    const handlers = makeHandlers();
    const sidebar = new Sidebar(el, handlers);
    sidebar.setFolder(null, []);

    const btn = [...el.querySelectorAll("button")].find((b) => b.textContent === "Nuevo archivo…");
    expect(btn).toBeTruthy();
    btn!.click();
    expect(handlers.newFile).toHaveBeenCalledTimes(1);
  });

  it("creates a file from the folder header button when a folder is open", async () => {
    const el = document.createElement("aside");
    document.body.append(el);
    const handlers = makeHandlers();
    const sidebar = new Sidebar(el, handlers);
    sidebar.setFolder("/notes", []);

    const newBtn = el.querySelector<HTMLButtonElement>('[data-new="file"]');
    expect(newBtn).toBeTruthy();
    newBtn!.click();

    const input = el.querySelector<HTMLInputElement>(".tree-input");
    expect(input).toBeTruthy();
    input!.value = "idea.md";
    input!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await Promise.resolve();

    expect(handlers.create).toHaveBeenCalledWith("/notes", "file", "idea.md");
  });
});
