use comrak::{markdown_to_html, Options};

/// Markdown to HTML. Raw HTML is dropped (`unsafe = false`) and alerts are not
/// enabled, so `> [!NOTE]` stays a plain blockquote.
pub fn render_html(source: &str) -> String {
    let mut options = Options::default();
    options.extension.strikethrough = true;
    options.extension.table = true;
    options.extension.autolink = true;
    options.extension.tasklist = true;
    options.extension.footnotes = true;
    options.extension.front_matter_delimiter = Some("---".to_string());
    options.extension.header_id_prefix = Some(String::new());
    options.extension.math_dollars = true;
    options.render.r#unsafe = false;
    markdown_to_html(source, &options)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_tables_strikethrough_and_autolinks() {
        let html = render_html("|a|b|\n|-|-|\n|1|2|\n\n~~x~~ https://example.com");
        assert!(html.contains("<table>"));
        assert!(html.contains("<del>x</del>"));
        assert!(html.contains("<a href=\"https://example.com\""));
    }

    #[test]
    fn renders_tasklists() {
        let html = render_html("- [x] done\n- [ ] todo");
        assert!(html.contains("type=\"checkbox\""));
        assert!(html.contains("checked"));
    }

    #[test]
    fn renders_footnotes() {
        let html = render_html("Text[^1]\n\n[^1]: Note");
        assert!(html.contains("footnote"));
    }

    #[test]
    fn renders_math_markup() {
        let html = render_html("Inline $x^2$ and\n\n$$\ny=1\n$$");
        assert!(html.contains("data-math-style=\"inline\""));
        assert!(html.contains("data-math-style=\"display\""));
    }

    #[test]
    fn alerts_stay_plain_blockquotes() {
        let html = render_html("> [!NOTE]\n> hey");
        assert!(html.contains("<blockquote>"));
        assert!(!html.contains("markdown-alert"));
    }

    #[test]
    fn raw_html_is_not_rendered() {
        let html = render_html("<script>alert(1)</script>\n\nhi");
        assert!(!html.contains("<script>"));
        assert!(html.contains("hi"));
    }

    #[test]
    fn front_matter_is_hidden_and_headings_have_ids() {
        let html = render_html("---\ntitle: x\n---\n\n# Hello World");
        assert!(!html.contains("title: x"));
        assert!(html.contains("id=\"hello-world\""));
    }
}
