import { useEffect, useState } from 'react'
import { Download, ExternalLink, FileText } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Badge, Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import {
  CLIENT_UPDATE_REPORTS,
  getUnseenClientUpdateIds,
  markAllClientUpdatesSeen,
} from '@/lib/admin/client-update-reports'

export default function AdminClientUpdatesPage() {
  const [unseenIds, setUnseenIds] = useState<string[]>(() => getUnseenClientUpdateIds())

  useEffect(() => {
    // Affiche d’abord les pastilles « Nouveau », puis marque comme lus pour la nav.
    const pending = getUnseenClientUpdateIds()
    setUnseenIds(pending)
    const t = window.setTimeout(() => {
      markAllClientUpdatesSeen()
    }, 400)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <DashboardLayout variant="admin" title="Mises à jour cliente">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">PDF des mises à jour</h2>
          <p className="text-slate-600 max-w-2xl">
            Comptes rendus des évolutions livrées sur le site suite aux demandes de la cliente
            (Johanna). Ouvrir ou télécharger chaque PDF.
          </p>
        </div>

        <div className="grid gap-4">
          {CLIENT_UPDATE_REPORTS.map((report) => {
            const isNew = unseenIds.includes(report.id)
            return (
              <Card key={report.id} className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="font-semibold text-slate-900">{report.title}</p>
                      <Badge>{report.lot}</Badge>
                      {isNew && (
                        <span className="inline-flex items-center rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Nouveau
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600">{report.summary}</p>
                    <p className="text-xs text-slate-400 mt-1">{report.dateLabel} · {report.fileName}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 sm:justify-end">
                  <a href={report.href} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline" icon={ExternalLink}>
                      Ouvrir
                    </Button>
                  </a>
                  <a href={report.href} download={report.fileName}>
                    <Button size="sm" icon={Download}>
                      Télécharger
                    </Button>
                  </a>
                </div>
              </Card>
            )
          })}
        </div>
      </div>
    </DashboardLayout>
  )
}
