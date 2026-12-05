# Learning Life — coordinated release v12

This release adds Chat with Admin and a global Night Mode contrast repair on top of the v11 wallet, salary, and work-report fixes. Preserve the existing assets and Supabase project.

## Chat setup

Run `CHAT-WITH-ADMIN-SUPABASE-SETUP.sql` once in the existing Supabase SQL Editor, then follow `CHAT-WITH-ADMIN-README.md` to grant your account the central administrator role using `CHAT-ADMIN-ASSIGN-ADMIN.sql`. Do not rerun the older shared-money, reset-data, or coordinated-sync scripts just for this feature.

## Deploy

Upload the full release contents to the existing Learning Life repository. Keep the `assets` folder intact. The release includes a new service-worker cache version to load updated files.

## Validation note

Run-time behavior still needs to be verified in the live Supabase project and on physical iPhone/Android devices. The app archive and local syntax/static checks should be completed before deployment.
