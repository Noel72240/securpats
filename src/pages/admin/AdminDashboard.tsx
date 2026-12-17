import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import {
  Users, Dog, Briefcase, CreditCard, Globe, ArrowRight, Handshake, Shield, PauseCircle, Clock,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { StatCard, Card, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { AdminMaintenanceControl } from '@/components/admin/AdminMaintenanceControl'
import { useApp } from '@/contexts/AppContext'
import { buildMonthlyRevenue, totalPaidRevenue } from '@/lib/admin/analytics'
import { resolveAccountStatus, resolveDisplayRoles } from '@/lib/admin/user-roles'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts'

function ClickableStat({
  to,
  icon,
  label,
  value,
  color,
}: {
  to: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string | number
  color?: 'brand' | 'accent' | 'blue' | 'purple'
}) {
  return (
    <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-2xl">
      <StatCard icon={icon} label={label} value={value} color={color} />
    </Link>
  )
}

export default function AdminDashboard() {
  const { allUsers, registeredUsers, pets, missions, invoices, allPetsitterProfiles } = useApp()
  const totalRevenue = totalPaidRevenue(invoices)
  const monthlyRevenue = useMemo(() => buildMonthlyRevenue(invoices), [invoices])
  const [partnerSuspendedIds, setPartnerSuspendedIds] = useState<Set<string>>(new Set())
  const [partnerUserIds, setPartnerUserIds] = useState<Set<string>>(new Set())
  const [proUserIds, setProUserIds] = useState<Set<string>>(new Set())
  const [audit, setAudit] = useState<Array<{ id: string; action: string; created_at: string; target_id: string | null }>>([])

  useEffect(() => {
    if (!isSupabaseConfigured()) return
    let cancelled = false
    void (async () => {
      const sb = getSupabase()
      const [{ data: partners }, { data: pros }, { data: logs }] = await Promise.all([
        sb.from('animal_partners').select('user_id, suspended_at').not('user_id', 'is', null),
        sb.from('pro_profiles').select('user_id'),
        sb.from('admin_audit_logs').select('id, action, created_at, target_id').order('created_at', { ascending: false }).limit(12),
      ])
      if (cancelled) return
      const partnerIds = new Set<string>()
      const suspended = new Set<string>()
      for (const row of partners || []) {
        if (!row.user_id) continue
        partnerIds.add(row.user_id)
        if (row.suspended_at) suspended.add(row.user_id)
      }
      setPartnerUserIds(partnerIds)
      setPartnerSuspendedIds(suspended)
      setProUserIds(new Set((pros || []).map((p) => p.user_id)))
      setAudit((logs || []) as typeof audit)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const counts = useMemo(() => {
    const petsitterVerified = new Map(allPetsitterProfiles.map((p) => [p.userId, Boolean(p.verified)]))
    const links = {
      partnerUserIds,
      petsitterUserIds: new Set(allPetsitterProfiles.map((p) => p.userId)),
      proUserIds,
    }
    let owners = 0
    let partners = 0
    let petsitters = 0
    let rescue = 0
    let active = 0
    let pending = 0
    let suspended = 0
    for (const u of allUsers) {
      const roles = resolveDisplayRoles(u, links)
      if (roles.includes('owner')) owners += 1
      if (roles.includes('partner')) partners += 1
      if (roles.includes('petsitter')) petsitters += 1
      if (roles.includes('pro_rescue')) rescue += 1
      const status = resolveAccountStatus(u, {
        partnerSuspended: partnerSuspendedIds.has(u.id),
        petsitterVerified: petsitterVerified.has(u.id) ? petsitterVerified.get(u.id) : null,
      })
      if (status === 'active') active += 1
      if (status === 'pending') pending += 1
      if (status === 'suspended') suspended += 1
    }
    return {
      total: allUsers.length,
      owners,
      partners,
      petsitters,
      rescue,
      active,
      pending,
      suspended,
    }
  }, [allUsers, allPetsitterProfiles, partnerUserIds, proUserIds, partnerSuspendedIds])

  const monthlyUsers = useMemo(() => {
    const now = new Date()
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']
    const rows: Array<{ month: string; users: number }> = []

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59)
      const users = registeredUsers.filter(u => {
        const created = new Date(u.createdAt)
        return created <= end
      }).length
      rows.push({ month: months[d.getMonth()], users })
    }

    return rows
  }, [registeredUsers])

  return (
    <DashboardLayout variant="admin" title="Administration">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Back-office SécurPats</h2>
          <p className="text-slate-600">Vue d&apos;ensemble de la plateforme. Cliquez sur un compteur pour filtrer la liste.</p>
        </div>

        <AdminMaintenanceControl />

        <Card className="bg-purple-50 border-purple-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center">
              <Globe className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Contenu du site public</p>
              <p className="text-sm text-slate-600">Modifier adresses, contacts, images et témoignages</p>
            </div>
          </div>
          <Link to="/admin/contenu-site">
            <Button size="sm" icon={ArrowRight}>Gérer le contenu</Button>
          </Link>
        </Card>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <ClickableStat to="/admin/utilisateurs" icon={Users} label="Utilisateurs" value={counts.total} color="purple" />
          <ClickableStat to="/admin/utilisateurs?role=owner" icon={Users} label="Propriétaires" value={counts.owners} color="brand" />
          <ClickableStat to="/admin/partenaires-animaliers" icon={Handshake} label="Partenaires animaliers" value={counts.partners} color="accent" />
          <ClickableStat to="/admin/utilisateurs?role=petsitter" icon={Dog} label="Pet-sitters" value={counts.petsitters} color="blue" />
          <ClickableStat to="/admin/utilisateurs?role=pro_rescue" icon={Shield} label="Services de secours" value={counts.rescue} color="blue" />
          <ClickableStat to="/admin/utilisateurs?status=active" icon={Users} label="Comptes actifs" value={counts.active} color="brand" />
          <ClickableStat to="/admin/utilisateurs?status=suspended" icon={PauseCircle} label="Comptes suspendus" value={counts.suspended} color="accent" />
          <ClickableStat to="/admin/utilisateurs?status=pending" icon={Clock} label="En attente de validation" value={counts.pending} color="purple" />
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Dog} label="Animaux" value={pets.length} color="brand" />
          <StatCard icon={Briefcase} label="Missions" value={missions.length} color="blue" />
          <StatCard icon={CreditCard} label="Revenus" value={`${totalRevenue.toFixed(2).replace('.', ',')} €`} color="accent" />
          <StatCard icon={Users} label="Inscrits (historique)" value={registeredUsers.length} color="purple" />
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader title="Croissance utilisateurs" />
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={monthlyUsers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="users" stroke="#9333ea" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <Card>
            <CardHeader title="Revenus mensuels (Stripe)" />
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => [`${Number(value ?? 0).toFixed(2).replace('.', ',')} €`, 'Revenus']} />
                <Bar dataKey="revenue" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Historique des actions administratives"
            subtitle="Création, modification, suspension, suppression, changement de rôle (si journal disponible)."
          />
          {audit.length === 0 ? (
            <p className="text-sm text-slate-500">
              Aucune entrée pour l’instant. Les prochaines actions admin seront journalisées après application de la migration 057.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {audit.map((row) => (
                <li key={row.id} className="flex flex-wrap gap-2 justify-between border-b border-slate-50 py-2">
                  <span className="font-medium text-slate-800">{row.action}</span>
                  <span className="text-slate-500">{row.target_id || '—'}</span>
                  <span className="text-slate-400">{new Date(row.created_at).toLocaleString('fr-FR')}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </DashboardLayout>
  )
}
