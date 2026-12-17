# Notifications push SécurPats (Android)

## Ce qui est en place

1. L’app Capacitor enregistre le token FCM et le stocke localement
2. Le token est synchronisé dans Supabase (`push_devices`) quand l’utilisateur est connecté
3. Les alertes urgence tentent aussi un push aux référents qui ont un compte SécurPats (même email)
4. Bouton **Tester une notification** : Profil → Confidentialité / données (app Android uniquement)

## À configurer (une fois)

### 1. Migration Supabase

Exécuter `supabase/migrations/036_push_devices.sql` dans le SQL Editor Supabase.

### 2. Compte de service Firebase (envoi serveur)

1. [Firebase Console](https://console.firebase.google.com) → projet `securpats-a290d`
2. Paramètres du projet → **Comptes de service** → Générer une nouvelle clé privée (JSON)
3. Sur Vercel → Variables d’environnement :
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = contenu **entier** du JSON (une seule ligne OK)
4. Redeploy Vercel

Sans cette variable, l’app s’enregistre correctement mais le serveur ne peut pas envoyer de push.

## Test rapide

1. Installer l’AAB / mise à jour Play (tests internes)
2. Ouvrir l’app, accepter les notifications, se connecter
3. Aller dans Confidentialité → **Tester une notification**
4. La notif doit apparaître même si l’app est en arrière-plan
