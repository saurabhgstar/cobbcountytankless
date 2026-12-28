/** Shared by the website and the dashboard: every editable thing is described here once. */
export type Field = {
  name: string; label: string; help?: string; half?: boolean;
  kind: "text" | "textarea" | "rich" | "image" | "images" | "select" | "bool" | "number" | "link" | "color" | "list" | "refs" | "code" | "secret";
  options?: [string, string][]; fields?: Field[]; of?: string; title?: string; min?: number; max?: number; step?: number;
};
const text = (name: string, label: string, x: Partial<Field> = {}): Field => ({ name, label, kind: "text", ...x });
const area = (name: string, label: string, x: Partial<Field> = {}): Field => ({ name, label, kind: "textarea", ...x });
const image = (name: string, label: string, x: Partial<Field> = {}): Field => ({ name, label, kind: "image", ...x });
const list = (name: string, label: string, fields: Field[], title: string, x: Partial<Field> = {}): Field => ({ name, label, kind: "list", fields, title, ...x });
const bool = (name: string, label: string, x: Partial<Field> = {}): Field => ({ name, label, kind: "bool", ...x });
const buttonFields = [text("buttonLabel", "Button text", { half: true }), { name: "buttonHref", label: "Button link", kind: "link", half: true } as Field];

export const FOCUS: [string, string][] = [["overview", "Whole system"], ["heater", "Inside the heater"], ["gas", "Gas meter and pipe"], ["valves", "Service valves"], ["board", "Control board"], ["exchanger", "Heat exchanger"], ["pair", "Two linked units"], ["tap", "Hot water outlet"]];

export type ContentDef = { label: string; one: string; fields: Field[]; path?: string; seo?: boolean; dated?: boolean; about: string };
export const CONTENT: Record<string, ContentDef> = {
  service: { label: "Services", one: "service", path: "/", seo: true, about: "Each published service gets its own page and appears on the homepage.", fields: [
    area("summary", "Short description", { help: "One or two sentences, shown in lists." }),
    { name: "focus", label: "Part of the drawing to show", kind: "select", options: FOCUS, help: "Used until you add a photo.", half: true },
    image("image", "Main photo", { half: true }),
    { name: "body", label: "Full description", kind: "rich" },
    list("included", "What is included", [text("text", "Item")], "text"),
    list("benefits", "Benefits", [text("title", "Title"), area("text", "Text")], "title"),
    list("steps", "Steps", [text("title", "Title"), area("text", "Text")], "title"),
    { name: "photos", label: "More photos", kind: "images" },
    list("prices", "Prices", [text("label", "Item", { half: true }), text("price", "Price", { half: true }), text("note", "Note")], "label", { help: "Leave empty to hide prices. Enter only prices the business has confirmed." }),
    { name: "faqs", label: "Questions to show", kind: "refs", of: "faq" },
    { name: "related", label: "Related services", kind: "refs", of: "service" },
  ] },
  project: { label: "Projects", one: "project", path: "/our-work/", seo: true, about: "Finished jobs. The project gallery and the Our Work page appear once one is published.", fields: [
    area("summary", "Short description"), text("location", "Place", { half: true, help: "Only if the customer agrees." }), text("completed", "When", { half: true }),
    image("image", "Main photo"), { name: "body", label: "The story of the job", kind: "rich" }, { name: "photos", label: "More photos", kind: "images" },
    { name: "services", label: "Services used", kind: "refs", of: "service" },
  ] },
  post: { label: "Blog posts", one: "post", path: "/blog/", seo: true, dated: true, about: "Set a future date to publish a post later.", fields: [
    area("summary", "Summary"), image("image", "Featured image"), { name: "body", label: "Post", kind: "rich" }, text("author", "Author", { half: true }),
    text("customPath", "Fixed address", { half: true, help: "Optional. Keeps an old web address working, for example /2022/07/07/my-post/" }),
    { name: "categories", label: "Categories", kind: "refs", of: "category" }, { name: "tags", label: "Tags", kind: "refs", of: "tag" },
  ] },
  category: { label: "Categories", one: "category", path: "/blog/category/", seo: true, about: "Groups of blog posts.", fields: [area("summary", "Description")] },
  tag: { label: "Tags", one: "tag", path: "/blog/tag/", seo: true, about: "Small topics that link blog posts together.", fields: [area("summary", "Description")] },
  faq: { label: "Questions", one: "question", about: "The title is the question.", fields: [{ name: "body", label: "Answer", kind: "rich" }, bool("home", "Show in the general question list")] },
  team: { label: "Team", one: "team member", about: "The title is the person's name.", fields: [text("role", "Role"), area("summary", "About them"), image("image", "Photo")] },
  brand: { label: "Brands", one: "brand", about: "Manufacturers you work with.", fields: [image("image", "Logo", { help: "Optional. Without one, the name is shown." }), { name: "href", label: "Website", kind: "link" }] },
  testimonial: { label: "Testimonials", one: "testimonial", about: "Enter only real reviews, word for word. The title is the customer's name.", fields: [area("quote", "What they said"), text("source", "Where it was posted", { half: true }), { name: "rating", label: "Stars", kind: "number", min: 1, max: 5, half: true }] },
};

export type SectionDef = { label: string; about: string; fields: Field[] };
const head = [text("title", "Heading"), area("intro", "Text")];
export const SECTIONS: Record<string, SectionDef> = {
  hero: { label: "Hero", about: "Full-screen opening", fields: [text("title", "Headline"), area("intro", "Short text"), ...buttonFields, bool("phoneButton", "Show the phone button"), { name: "photos", label: "Photos (crossfade)", kind: "images", help: "With no photos, the moving pipe drawing is shown on its own." }] },
  banner: { label: "Page banner", about: "Heading for inner pages", fields: [...head, image("image", "Photo")] },
  figures: { label: "Key figures", about: "Numbers that count up", fields: [list("items", "Figures", [text("value", "Number", { half: true, help: "Write {years} for years in business" }), text("suffix", "After the number", { half: true }), text("label", "Meaning")], "label")] },
  services: { label: "Interactive services", about: "Pointing at a service changes the picture", fields: [...head] },
  serviceList: { label: "All services", about: "Full list with descriptions", fields: [...head] },
  why: { label: "Why choose us", about: "Large statement with reasons", fields: [...head, list("items", "Reasons", [text("title", "Title"), area("text", "Text")], "title"), { name: "photos", label: "Photos (overlap)", kind: "images" }] },
  steps: { label: "How it works", about: "Steps joined by a line that fills", fields: [...head, list("items", "Steps", [text("title", "Title"), area("text", "Text")], "title")] },
  brands: { label: "Brands", about: "Hidden until a brand is published", fields: head },
  gallery: { label: "Project gallery", about: "Hidden until a project is published", fields: [...head, ...buttonFields] },
  projectList: { label: "All projects", about: "Grid of every project", fields: head },
  reviews: { label: "Customer reviews", about: "Hidden until real reviews exist", fields: head },
  faq: { label: "Questions", about: "Opens and closes", fields: [...head, bool("all", "Show every question")] },
  cta: { label: "Call to action", about: "Wide colored band", fields: [...head, ...buttonFields, bool("phoneButton", "Show the phone button")] },
  areas: { label: "Areas served", about: "Map loads only when clicked", fields: head },
  contact: { label: "Contact form", about: "Form with contact details", fields: head },
  request: { label: "Service request form", about: "Longer form with date and photos", fields: head },
  team: { label: "Team", about: "Hidden until a team member is published", fields: head },
  posts: { label: "Blog posts", about: "Latest posts", fields: [...head, { name: "count", label: "How many (0 for all)", kind: "number", min: 0, max: 50 }] },
  text: { label: "Text", about: "Free text", fields: [text("title", "Heading"), { name: "body", label: "Text", kind: "rich" }] },
  split: { label: "Text and image", about: "Side by side", fields: [text("title", "Heading"), { name: "body", label: "Text", kind: "rich" }, image("image", "Photo"), { name: "focus", label: "Drawing if there is no photo", kind: "select", options: FOCUS, half: true }, bool("flip", "Put the picture on the left"), ...buttonFields] },
  photo: { label: "Wide photo", about: "Full-width image", fields: [image("image", "Photo"), text("caption", "Caption")] },
  search: { label: "Search", about: "Search box and results", fields: head },
};
export const STYLE_FIELDS: Field[] = [
  { name: "tone", label: "Background", kind: "select", half: true, options: [["", "Automatic"], ["light", "White"], ["tint", "Pale blue"], ["dark", "Navy"], ["hot", "Red"]] },
  { name: "bg", label: "Custom background", kind: "color", half: true },
  { name: "space", label: "Space above and below", kind: "select", half: true, options: [["", "Normal"], ["s", "Small"], ["l", "Large"], ["none", "None"]] },
  { name: "anchor", label: "Link name", kind: "text", half: true, help: "Lets a link jump here, for example #quote" },
];
export type Section = { id: string; type: string; hidden?: boolean; props: Record<string, any>; style?: Record<string, any> };

export const FONTS: Record<string, string> = { archivo: "'Archivo Variable'", bricolage: "'Bricolage Grotesque Variable'", figtree: "'Figtree Variable'", instrument: "'Instrument Sans Variable'", system: "system-ui" };
const fontOptions: [string, string][] = [["archivo", "Archivo"], ["bricolage", "Bricolage Grotesque"], ["figtree", "Figtree"], ["instrument", "Instrument Sans"], ["system", "Device font"]];
export const DEFAULT_THEME = { dark: "#10294a", light: "#ffffff", tint: "#e9f0f6", accent: "#cc2f1f", cold: "#2c78b7", ink: "#152a42", headFont: "archivo", bodyFont: "instrument", headWidth: 112, headWeight: 700, scale: 100, base: 17, radius: 4, space: 100, buttonShape: "square", motion: true };
export const PRESETS: Record<string, Partial<typeof DEFAULT_THEME>> = {
  "Navy and red": DEFAULT_THEME,
  "Deep teal": { ...DEFAULT_THEME, dark: "#0d3b43", tint: "#e6f1f1", accent: "#b8450f", cold: "#177f8c", ink: "#12333a" },
  "Slate and brick": { ...DEFAULT_THEME, dark: "#2b3440", tint: "#edeff2", accent: "#a8321f", cold: "#4a769c", ink: "#232b35", headFont: "bricolage", headWidth: 100 },
};

export const SETTINGS: Record<string, { label: string; perm: string; about: string; fields: Field[] }> = {
  site: { label: "Site settings", perm: "settings", about: "Business details used across the whole website.", fields: [
    text("name", "Website name", { half: true }), text("legalName", "Business legal name", { half: true }), text("phone", "Phone", { half: true }), text("email", "Public email", { half: true }),
    text("street", "Street address"), text("city", "City", { half: true }), text("region", "State", { half: true }), text("postcode", "ZIP code", { half: true }), { name: "founded", label: "Year founded", kind: "number", half: true },
    list("hours", "Opening hours", [text("days", "Days", { half: true }), text("time", "Hours", { half: true })], "days", { help: "Leave empty to hide hours." }),
    list("areas", "Areas served", [text("name", "Name"), text("note", "Note")], "name"),
    text("license", "License number", { half: true }), text("mapQuery", "Map search text", { half: true, help: "What Google Maps should look up." }),
    list("social", "Social links", [text("label", "Name", { half: true }), { name: "href", label: "Link", kind: "link", half: true }], "label"),
    list("windows", "Time windows customers can choose", [text("text", "Time window")], "text"),
    bool("indexing", "Let search engines list this website", { help: "Keep off for a staging site. Turn on at launch." }),
    bool("maintenance", "Maintenance mode", { help: "Visitors see a short message. People signed in here still see the website." }), area("maintenanceText", "Maintenance message"),
  ] },
  header: { label: "Header", perm: "design", about: "Logo, menu, main button and announcement.", fields: [
    image("logoLight", "Logo for dark backgrounds", { half: true }), image("logoDark", "Logo for light backgrounds", { half: true }),
    list("menu", "Menu", [text("label", "Text", { half: true }), { name: "href", label: "Link", kind: "link", half: true }, list("children", "Dropdown links", [text("label", "Text", { half: true }), { name: "href", label: "Link", kind: "link", half: true }], "label")], "label"),
    ...buttonFields, bool("announceOn", "Show the announcement bar"), text("announceText", "Announcement"), { name: "announceHref", label: "Announcement link", kind: "link" },
  ] },
  footer: { label: "Footer", perm: "design", about: "Link columns and closing text.", fields: [area("text", "Short text"), list("columns", "Columns", [text("title", "Title"), list("links", "Links", [text("label", "Text", { half: true }), { name: "href", label: "Link", kind: "link", half: true }], "label")], "title"), list("legal", "Legal links", [text("label", "Text", { half: true }), { name: "href", label: "Link", kind: "link", half: true }], "label")] },
  theme: { label: "Theme", perm: "design", about: "Colors, type and shape.", fields: [
    { name: "dark", label: "Dark base", kind: "color", half: true }, { name: "tint", label: "Pale base", kind: "color", half: true }, { name: "accent", label: "Button color", kind: "color", half: true }, { name: "cold", label: "Supporting color", kind: "color", half: true }, { name: "ink", label: "Text color", kind: "color", half: true }, { name: "light", label: "Page background", kind: "color", half: true },
    { name: "headFont", label: "Headline font", kind: "select", options: fontOptions, half: true }, { name: "bodyFont", label: "Text font", kind: "select", options: fontOptions, half: true },
    { name: "headWidth", label: "Headline width (Archivo only)", kind: "number", min: 75, max: 125, half: true }, { name: "headWeight", label: "Headline weight", kind: "number", min: 400, max: 800, step: 50, half: true },
    { name: "scale", label: "Headline size (%)", kind: "number", min: 70, max: 130, half: true }, { name: "base", label: "Text size (px)", kind: "number", min: 16, max: 22, half: true },
    { name: "radius", label: "Corner radius (px)", kind: "number", min: 0, max: 32, half: true }, { name: "space", label: "Section spacing (%)", kind: "number", min: 50, max: 150, half: true },
    { name: "buttonShape", label: "Button shape", kind: "select", options: [["square", "Follow corner radius"], ["pill", "Rounded ends"]], half: true }, bool("motion", "Animation on"),
  ] },
  email: { label: "Email", perm: "email", about: "Where enquiries are sent, and how.", fields: [
    text("host", "SMTP server", { half: true }), { name: "port", label: "Port", kind: "number", half: true, min: 1, max: 65535 }, { name: "security", label: "Security", kind: "select", options: [["starttls", "STARTTLS (usually 587)"], ["ssl", "SSL (usually 465)"], ["none", "None (testing only)"]], half: true },
    text("user", "User name", { half: true }), { name: "password", label: "Password", kind: "secret", half: true }, text("fromName", "Sender name", { half: true }), text("fromEmail", "Sender address", { half: true }), text("notify", "Send enquiries to", { help: "Separate several addresses with commas." }),
    bool("sendCustomer", "Send the customer a copy"), text("businessSubject", "Subject for the business"), area("businessBody", "Message for the business", { help: "You can use {name} {email} {phone} {service} {date} {window} {address} {message} {ref} {business} {businessPhone}" }), text("customerSubject", "Subject for the customer"), area("customerBody", "Message for the customer"),
  ] },
  reviews: { label: "Google reviews", perm: "reviews", about: "Google returns up to five reviews. Nothing is shown until you connect and choose which ones to show.", fields: [bool("on", "Show Google reviews on the website"), { name: "apiKey", label: "Google Places API key", kind: "secret", half: true }, text("placeId", "Place ID", { half: true }), { name: "hours", label: "Refresh every (hours)", kind: "number", min: 6, max: 168, half: true }] },
  tracking: { label: "Analytics and consent", perm: "tracking", about: "None of these load until the visitor agrees.", fields: [text("ga", "Google Analytics ID", { half: true, help: "Starts with G-" }), text("gtm", "Tag Manager ID", { half: true, help: "Starts with GTM-" }), text("pixel", "Meta Pixel ID", { half: true }), text("bannerTitle", "Banner title"), area("bannerText", "Banner text"), text("turnstileSite", "Turnstile site key", { half: true, help: "Optional CAPTCHA from Cloudflare." }), { name: "turnstileSecret", label: "Turnstile secret key", kind: "secret", half: true }] },
  seo: { label: "SEO defaults", perm: "seo", about: "Used when a page has no details of its own.", fields: [text("suffix", "Added after page titles"), area("description", "Default description"), image("image", "Default social image"), area("robots", "Extra lines for robots.txt")] },
  code: { label: "Custom code", perm: "code", about: "Runs on the public website only. A mistake here can break pages.", fields: [bool("safeMode", "Safe mode: switch all custom code off"), bool("needConsent", "Wait for visitor consent before running"), { name: "css", label: "CSS", kind: "code" }, { name: "head", label: "Code for head", kind: "code" }, { name: "body", label: "Code after body opens", kind: "code" }, { name: "footer", label: "Code before body ends", kind: "code" }] },
};
export const secretFields = (key: string) => (SETTINGS[key]?.fields ?? []).filter((f) => f.kind === "secret").map((f) => f.name);
export const STATUSES: [string, string][] = [["new", "New"], ["contacted", "Contacted"], ["scheduled", "Scheduled"], ["completed", "Completed"], ["closed", "Closed"]];
export const SEO_FIELDS: Field[] = [text("title", "Search title", { help: "About 60 characters" }), area("description", "Search description", { help: "About 155 characters" }), image("image", "Social image"), text("canonical", "Canonical address", { help: "Leave empty for the normal address" }), bool("noindex", "Hide this page from search engines")];
