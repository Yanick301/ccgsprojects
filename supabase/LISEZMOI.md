# Mise en service avec Supabase

1. Créez un projet Supabase.
2. SQL Editor > New query : collez `supabase/schema.sql`, exécutez. Puis collez `supabase/mail.sql`, exécutez.
3. Project Settings > Database > Connection string (URI) : copiez-la dans `DATABASE_URL` (jamais dans le code).
4. Renseignez `SESSION_SECRET` (32 caractères aléatoires au moins), `APP_URL` et les variables `SMTP_*`.
5. `npm install`, `npm run build`, `npm start`.
6. Vérifiez `GET /api/health` : `"stockage":"postgres"` et `"courrierConfigure":true`.

Notes
- Une seule instance du serveur doit tourner (l'état est chargé en mémoire puis écrit en base).
- Les tables sont protégées par Row Level Security sans politique publique : seule la connexion du serveur y accède.
- Sans `DATABASE_URL`, un fichier local est utilisé (développement uniquement).
