// happy-dom documents report quirks mode; KaTeX refuses to render there.
if (typeof document !== "undefined" && document.compatMode !== "CSS1Compat") {
  Object.defineProperty(document, "compatMode", { value: "CSS1Compat", configurable: true });
}
