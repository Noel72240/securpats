import type { VercelRequest, VercelResponse } from '@vercel/node'
import { applyCors } from '../../server/lib/cors.js'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'crypto'
import { verifyAdmin } from '../../server/lib/verify-admin.js'

function generateTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = randomBytes(12)
  let out = ''
  for (let i = 0; i < 12; i++) out += alphabet[bytes[i]! % alphabet.length]
  return out
}

function adminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) return null
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const auth = await verifyAdmin(req.headers.authorization)
  if (auth.valid === false) {
    return res.status(403).json({ error: auth.error })
  }

  const action = typeof req.body?.action === 'string' ? req.body.action : 'reset-password'
  const admin = adminClient()
  if (!admin) {
    return res.status(500).json({ error: 'SERVICE_ROLE_KEY non configurée' })
  }

  // Priorité 3 — création nominative d'un compte pro (pas d'inscription publique)
  if (action === 'create-pro') {
    const loginIdRaw = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toLowerCase() : ''
    const loginId = loginIdRaw.replace(/[^a-z0-9._-]/g, '')
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim() : ''
    const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim() : ''
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
    const orgId = typeof req.body?.orgId === 'string' && req.body.orgId ? req.body.orgId : null
    const permissionLevel =
      req.body?.permissionLevel === 'read' || req.body?.permissionLevel === 'org_admin'
        ? req.body.permissionLevel
        : 'alert'

    if (!firstName || !lastName) {
      return res.status(400).json({ error: 'Prénom et nom requis' })
    }
    if (!loginId && !emailRaw) {
      return res.status(400).json({ error: 'Identifiant ou email requis' })
    }
    if (loginId && (loginId.length < 3 || loginId.length > 40)) {
      return res.status(400).json({ error: 'Identifiant invalide (3–40 caractères)' })
    }

    const email = loginId ? `pro.${loginId}@securpats.auth` : emailRaw

    const tempPassword = generateTempPassword()
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        phone,
        role: 'pro_rescue',
        ...(loginId ? { login_id: loginId, pro_login_id: loginId } : {}),
      },
    })

    if (createErr || !created.user) {
      return res.status(400).json({ error: createErr?.message || 'Création compte impossible' })
    }

    const userId = created.user.id
    const now = new Date().toISOString()

    // Le trigger crée souvent un profil owner : forcer le rôle pro
    await admin.from('profiles').upsert({
      id: userId,
      email,
      first_name: firstName,
      last_name: lastName,
      phone,
      role: 'pro_rescue',
      must_change_password: true,
    })

    const proPayload: Record<string, unknown> = {
      user_id: userId,
      org_id: orgId,
      job_title: null,
      permission_level: permissionLevel,
      validated_at: now,
      validated_by: auth.valid === true ? auth.userId : null,
      mfa_required: true,
      updated_at: now,
    }
    if (loginId) proPayload.login_id = loginId

    let { error: proErr } = await admin.from('pro_profiles').upsert(proPayload)
    if (proErr && /login_id/i.test(proErr.message || '')) {
      delete proPayload.login_id
      const retry = await admin.from('pro_profiles').upsert(proPayload)
      proErr = retry.error
    }

    if (proErr) {
      console.error('[create-pro] pro_profiles', proErr)
      return res.status(500).json({
        error: 'Compte auth créé mais profil pro incomplet. Vérifiez la migration 040.',
        userId,
        tempPassword,
        loginId: loginId || undefined,
      })
    }

    return res.status(200).json({
      ok: true,
      userId,
      loginId: loginId || undefined,
      email,
      tempPassword,
      note: loginId
        ? 'Connexion avec IDENTIFIANT + mot de passe (pas d’email). Activez le 2FA à la première connexion.'
        : 'Communiquez le mot de passe temporaire de façon sécurisée. Activez le 2FA à la première connexion.',
    })
  }

  // Création nominative d’un compte partenaire animalier (pas d’inscription publique)
  if (action === 'create-partner') {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const companyName = typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : ''
    const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim() : ''
    const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim() : ''
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
    const siret = typeof req.body?.siret === 'string' ? req.body.siret.trim() : ''
    const city = typeof req.body?.city === 'string' ? req.body.city.trim() : ''
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : ''
    const pilotPartner = req.body?.pilotPartner !== false
    const customPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : ''

    if (!companyName) {
      return res.status(400).json({ error: 'Nom d’entreprise requis' })
    }
    if (!emailRaw || !emailRaw.includes('@')) {
      return res.status(400).json({ error: 'Email de connexion requis' })
    }
    if (customPassword && customPassword.length < 8) {
      return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caractères.' })
    }

    const email = emailRaw
    const tempPassword = customPassword || generateTempPassword()
    const profileFirst = firstName || companyName.split(/\s+/)[0] || 'Partenaire'
    const profileLast = lastName || companyName.split(/\s+/).slice(1).join(' ') || 'Animalier'

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        first_name: profileFirst,
        last_name: profileLast,
        phone,
        role: 'partner',
      },
    })

    if (createErr || !created.user) {
      return res.status(400).json({ error: createErr?.message || 'Création compte impossible' })
    }

    const userId = created.user.id
    const now = new Date().toISOString()

    // Le trigger crée souvent un profil owner : forcer le rôle partner
    // (pas de colonne updated_at sur profiles)
    const { error: profileErr } = await admin.from('profiles').upsert({
      id: userId,
      email,
      first_name: profileFirst,
      last_name: profileLast,
      phone,
      role: 'partner',
      must_change_password: !customPassword,
    })

    if (profileErr) {
      // Retry minimal : uniquement le rôle
      const { error: roleErr } = await admin
        .from('profiles')
        .update({ role: 'partner', must_change_password: !customPassword, phone })
        .eq('id', userId)
      if (roleErr) {
        console.error('[create-partner] profiles', profileErr, roleErr)
        return res.status(500).json({
          error: `Compte auth créé mais rôle partenaire impossible : ${roleErr.message}`,
          userId,
          tempPassword,
          email,
        })
      }
    }

    const siretClean = siret.replace(/\s+/g, '') || null

    // Si une fiche existe déjà pour cet email sans compte, on la lie
    const { data: existingFiche } = await admin
      .from('animal_partners')
      .select('id, user_id')
      .eq('contact_email', email)
      .is('user_id', null)
      .maybeSingle()

    let partnerId: string | null = null

    if (existingFiche?.id) {
      const { error: linkErr } = await admin
        .from('animal_partners')
        .update({
          user_id: userId,
          company_name: companyName,
          siret: siretClean,
          contact_phone: phone || null,
          city: city || null,
          notes,
          pilot_partner: pilotPartner,
          validated_at: now,
        })
        .eq('id', existingFiche.id)
      if (linkErr) {
        console.error('[create-partner] link fiche', linkErr)
        return res.status(500).json({
          error: linkErr.message || 'Compte créé mais liaison fiche impossible',
          userId,
          tempPassword,
          email,
        })
      }
      partnerId = existingFiche.id
    } else {
      const { data: partnerRow, error: partnerErr } = await admin
        .from('animal_partners')
        .insert({
          user_id: userId,
          company_name: companyName,
          siret: siretClean,
          contact_email: email,
          contact_phone: phone || null,
          city: city || null,
          notes,
          pilot_partner: pilotPartner,
          availability_status: 'unavailable',
          validated_at: now,
          species_handled: [],
          services: [],
        })
        .select('id')
        .single()

      if (partnerErr || !partnerRow) {
        console.error('[create-partner] animal_partners', partnerErr)
        return res.status(500).json({
          error: partnerErr?.message || 'Compte créé mais fiche partenaire incomplète',
          userId,
          tempPassword,
          email,
        })
      }
      partnerId = partnerRow.id
    }

    return res.status(200).json({
      ok: true,
      userId,
      partnerId,
      email,
      tempPassword,
      loginUrl: 'https://www.securpats.fr/partenaire/connexion',
      note: 'Communiquez email + mot de passe au partenaire. Connexion uniquement via /partenaire/connexion.',
    })
  }

  const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : ''
  const customPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : ''

  if (!targetUserId) {
    return res.status(400).json({ error: 'targetUserId requis' })
  }

  if (customPassword && customPassword.length < 8) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caractères.' })
  }

  const { data: target, error: profileErr } = await admin
    .from('profiles')
    .select('id, email, role, first_name, last_name')
    .eq('id', targetUserId)
    .maybeSingle()

  if (profileErr || !target) {
    return res.status(404).json({ error: 'Utilisateur introuvable' })
  }

  if (target.role === 'admin') {
    return res.status(403).json({ error: 'Impossible de réinitialiser un compte administrateur ici.' })
  }

  const allowedRoles = new Set(['owner', 'petsitter', 'foster_family', 'volunteer', 'pro_rescue', 'partner'])
  if (!allowedRoles.has(target.role)) {
    return res.status(400).json({ error: 'Rôle non supporté' })
  }

  const newPassword = customPassword || generateTempPassword()

  const { error: updateErr } = await admin.auth.admin.updateUserById(targetUserId, {
    password: newPassword,
  })

  if (updateErr) {
    return res.status(500).json({ error: updateErr.message || 'Échec de la réinitialisation' })
  }

  await admin.from('profiles').update({ must_change_password: true }).eq('id', targetUserId)

  return res.status(200).json({
    success: true,
    email: target.email,
    role: target.role,
    name: `${target.first_name || ''} ${target.last_name || ''}`.trim(),
    temporaryPassword: newPassword,
    note: 'Le mot de passe précédent ne peut pas être récupéré (il est chiffré). Notez ce mot de passe temporaire puis communiquez-le au client de façon sécurisée. À la connexion, un changement de mot de passe sera exigé.',
  })
}
