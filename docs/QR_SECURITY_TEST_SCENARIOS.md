# Scénarios de test — sécurité QR

Prérequis SQL : migrations `038`, `039`, `040` appliquées. Resend (email) configuré. MFA Auth activée côté Supabase (Authentication → MFA).

## Signalement public (Priorité 2)

1. Scanner un QR animal ou foyer.
2. Cliquer « Signaler une situation ».
3. Remplir le formulaire (motif + email), envoyer.
4. **Attendu** : statut « à vérifier », aucun email aux référents ; accusé de réception au déclarant.

## Anti-abus

1. Scan public → plusieurs signalements avec le même email.
2. **Attendu** : rate-limit après quelques envois.

## Alerte propriétaire / pro

1. Compte propriétaire ou pro habilité déclenche une alerte.
2. **Attendu** : emails de confirmation aux référents (pas de SMS).
