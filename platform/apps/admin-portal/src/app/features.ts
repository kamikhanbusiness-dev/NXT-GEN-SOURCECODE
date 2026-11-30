/**
 * Feature switches.
 *
 * CMS_ENABLED: the full website CMS (Pages block editor, Blog, Media library, Menus, Redirects).
 * Archived for launch: the client edits only Site settings, the quote estimator and the catalogue.
 * The screens, API endpoints and database tables are all still in place; set this to true (and
 * redeploy) to bring them back. The website keeps rendering pages, menus and posts from the
 * database as before.
 */
export const CMS_ENABLED = false;
