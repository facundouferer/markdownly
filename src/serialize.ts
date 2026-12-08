const ESCAPED_ALERT = /^((?:[ \t]*>[ \t]?)+)\\\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gm;

/**
 * Repairs markdown produced by the design editor where its serializer breaks
 * syntax the app supports: GitHub alerts (`> [!NOTE]`) come out escaped as
 * `> \[!NOTE]`, which no longer renders as an alert.
 */
export function fixSerializedMarkdown(markdown: string): string {
  return markdown.replace(ESCAPED_ALERT, "$1[!$2]");
}
