import { Award, Printer, X } from 'lucide-react';
import { formatDate } from '../lib/api.ts';
import { BusinessApplication, DirectorShareholder } from '../types.ts';

interface CertificateModalProps {
  application: BusinessApplication;
  directors: DirectorShareholder[];
  onClose: () => void;
}

export function CertificateModal({
  application,
  directors,
  onClose,
}: CertificateModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-title"
    >
      <div className="w-full max-w-3xl rounded-xl border border-slate-300 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Award className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span id="certificate-title">Certificate Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate preview"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 md:p-12">
          <div className="border-2 border-slate-800 p-8 md:p-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-800 mb-2">
              BizRegister Kenya · Prototype Registry
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight mb-2">
              Certificate of {application.entityType === 'Sole Proprietorship' ? 'Business Name Registration' : 'Incorporation'}
            </h2>
            <p className="text-xs text-slate-500 mb-8">
              Issued under the BizRegister Kenya Management System Demonstration
            </p>

            <div className="my-6 border-y border-slate-200 py-6">
              <p className="text-xs uppercase tracking-wider text-slate-500 mb-2">
                This is to certify that
              </p>
              <p className="text-2xl font-bold text-slate-900 mb-2">
                {application.businessName}
              </p>
              <p className="text-sm text-slate-600">
                is registered as a <span className="font-semibold text-slate-800">{application.entityType}</span> in{' '}
                <span className="font-semibold text-slate-800">{application.county} County</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left text-xs bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6">
              <div>
                <p className="text-slate-500 mb-1">Registration Number</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums">
                  {application.certificateNumber || 'PENDING'}
                </p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Tracking Reference</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums">
                  {application.trackingNumber}
                </p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Date of Registration</p>
                <p className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatDate(application.reviewedAt || application.updatedAt)}
                </p>
              </div>
            </div>

            {directors.length > 0 && (
              <div className="text-left mb-6">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Registered Directors / Partners / Proprietors:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                  {directors.map((d) => (
                    <div key={d.id} className="border border-slate-200 rounded px-3 py-2">
                      <span className="font-semibold text-slate-900">{d.fullName}</span>
                      <span className="text-slate-500"> · {d.roleType} ({d.sharePercentage}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-400 pt-4 border-t border-slate-100">
              Academic Prototype Notice: Generated by BizRegister Kenya for fourth-year system
              demonstration. Not a legal instrument of the Republic of Kenya BRS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
