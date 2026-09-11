# M11.3 Admin Applications Sidebar Fix

This patch fixes the missing **Applications** entry in the Admin Console sidebar.

## Files to replace

- `client/src/components/AdminConsoleLayout.jsx`
- `client/src/pages/AdminCatalog.jsx`
- `client/src/App.jsx`

## Result

Sales and Super Admin users now see:

Catalogue
- Products & Specs
- Applications
- Homepage
- Offers

Clicking **Applications** opens `/admin/applications` directly on the application management view, including upload/replace/remove application cover images.

No backend or database changes are required. Restart the Vite dev server after replacing the files.
