// THE ONE PLACE that describes your content.
// The API validation, the admin forms and the admin tables are all generated from this file.
// To add a content type: add a table in a migration, then add one entry here.
//
// Field types: text | textarea | url | image | number | boolean | select | relation | date
// Field options: required, max (text length, or max value for numbers), min, default,
//                options (select), to + toLabel (relation), pattern, help, list (show in table), hidden (not in form)

const sort = { name: "sort", type: "number", hidden: true };
const published = { name: "published", label: "Published", type: "boolean", default: true, list: true };

export const resources = {
  groups: {
    label: "Link groups", table: "groups", pk: "id", sortable: true, orderBy: "sort, id",
    children: [{ table: "links", fk: "group_id", label: "links" }],
    fields: [{ name: "title", label: "Title", type: "text", required: true, max: 80, list: true }, sort, published],
  },
  links: {
    label: "Links", table: "links", pk: "id", sortable: true, orderBy: "sort, id",
    fields: [
      { name: "group_id", label: "Group", type: "relation", to: "groups", toLabel: "title", required: true, list: true },
      { name: "name", label: "Name", type: "text", required: true, max: 80, list: true },
      { name: "url", label: "URL", type: "url", required: true, help: "https://… or /internal-path", list: true },
      { name: "note", label: "Note", type: "text", max: 200 },
      { name: "hotkey", label: "Hotkey", type: "text", max: 1, help: "single key, optional" },
      { name: "image_url", label: "Image", type: "image" },
      sort, published,
    ],
  },
  books: {
    label: "Bookshelf", table: "books", pk: "id", sortable: true, orderBy: "sort, id", public: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 150, list: true },
      { name: "author", label: "Author", type: "text", max: 100, list: true },
      { name: "status", label: "Status", type: "select", options: ["want", "reading", "read"], default: "want", list: true },
      { name: "rating", label: "Rating (1-5)", type: "number", min: 1, max: 5 },
      { name: "release_date", label: "Released", type: "date", help: "YYYY, YYYY-MM or YYYY-MM-DD" },
      { name: "url", label: "URL", type: "url" },
      { name: "image_url", label: "Cover", type: "image" },
      { name: "description", label: "Description", type: "textarea", max: 3000 },
      sort, published,
    ],
  },
  works: {
    label: "Works", table: "works", pk: "id", sortable: true, orderBy: "sort, id", public: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 120, list: true },
      { name: "year", label: "Year", type: "number", min: 1900, max: 2100, list: true },
      { name: "featured", label: "Featured", type: "boolean", default: false, list: true },
      { name: "summary", label: "Summary", type: "text", max: 300 },
      { name: "cover_url", label: "Cover", type: "image" },
      { name: "project_url", label: "Project link", type: "url" },
      { name: "repo_url", label: "Source link", type: "url" },
      { name: "tags", label: "Tags", type: "text", max: 200, help: "comma separated" },
      { name: "body", label: "Details", type: "textarea", max: 20000 },
      sort, published,
    ],
  },
  contacts: {
    label: "Contact", table: "contacts", pk: "id", sortable: true, orderBy: "sort, id", public: true,
    fields: [
      { name: "label", label: "Label", type: "text", required: true, max: 60, list: true },
      { name: "value", label: "Shown as", type: "text", required: true, max: 200, list: true },
      { name: "url", label: "Link", type: "url", help: "mailto:you@site.com, https://…" },
      sort, published,
    ],
  },
  badges: {
    label: "Footer badges", table: "badges", pk: "id", sortable: true, orderBy: "sort, id", public: true,
    fields: [
      { name: "label", label: "Label", type: "text", required: true, max: 40, list: true },
      { name: "url", label: "URL", type: "url", required: true, list: true },
      sort, published,
    ],
  },
  pages: {
    label: "Text pages", table: "pages", pk: "slug", sortable: false, orderBy: "slug",
    fields: [
      { name: "slug", label: "Slug", type: "text", required: true, max: 40, pattern: "^[a-z0-9-]+$", help: "e.g. about", list: true },
      { name: "title", label: "Title", type: "text", required: true, max: 120, list: true },
      { name: "body", label: "Body", type: "textarea", max: 20000, help: "blank line = new paragraph" },
      published,
    ],
  },
  settings: {
    label: "Site settings", table: "settings", pk: "key", sortable: false, orderBy: "key",
    fields: [
      { name: "key", label: "Key", type: "text", required: true, max: 50, pattern: "^[a-z0-9_]+$", help: "lowercase, numbers, underscores", list: true },
      { name: "value", label: "Value", type: "textarea", max: 2000, list: true },
    ],
  },
};
