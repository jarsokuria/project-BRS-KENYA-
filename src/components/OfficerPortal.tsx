import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileCheck2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch, downloadAuthorizedFile, formatDate, formatKes } from '../lib/api.ts';
import { ApplicationDetails, BusinessApplication, NameReservation } from '../types.ts';
import { StatusBadge } from './StatusBadge.tsx';

export type OfficerSection = 'applications' | 'reservations';

interface OfficerPortalProps {
  activeSection: OfficerSection;
  onChangeSection: (section: OfficerSection) => void;
}

export function OfficerPortal({ activeSection, onChangeSection }: OfficerPortalProps) {
  const [applications, setApplications] = useState<BusinessApplication[]>([]);
  const [reservations, setReservations] = useState<NameReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedDetails, setSelectedDetails] = useState<ApplicationDetails | null>(null);
  const [remarksInput, setRemarksInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Reservation decision notes
  const [resNotesMap, setResNotesMap] = useState<Record<number, string>>({});

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    try {
      const res = await apiFetch<{
        applications: BusinessApplication[];
        reservations: NameReservation[];
      }>('/api/officer/queue');
      setApplications(res.applications);
      setReservations(res.reservations);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load officer queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const inspectCase = async (appId: number) => {
    setErrorBanner('');
    setSuccessBanner('');
    try {
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${appId}`);
      setSelectedDetails(details);
      setRemarksInput(details.application.officerRemarks || '');
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load application details.');
    }
  };

  const handleVerifyDocument = async (docId: number, status: 'verified' | 'rejected') => {
    if (!selectedDetails) return;
    setErrorBanner('');
    try {
      await apiFetch(`/api/officer/documents/${docId}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          notes:
            status === 'verified'
              ? 'Verified by registration officer'
              : 'Document illegible or mismatched; correction required',
        }),
      });
      await inspectCase(selectedDetails.application.id);
      setSuccessBanner(`Document marked as ${status}.`);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update document status.');
    }
  };

  const handleApplicationAction = async (
    action: 'under_review' | 'correction_requested' | 'approved' | 'rejected'
  ) => {
    if (!selectedDetails) return;
    setErrorBanner('');
    setSuccessBanner('');
    if (['correction_requested', 'rejected'].includes(action) && !remarksInput.trim()) {
      setErrorBanner('Provide clear registrar remarks explaining corrections or rejection reasons.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await apiFetch<{ application: BusinessApplication }>(
        `/api/officer/applications/${selectedDetails.application.id}/action`,
        {
          method: 'POST',
          body: JSON.stringify({ action, remarks: remarksInput }),
        }
      );
      setSuccessBanner(
        `Application ${res.application.trackingNumber} updated to "${res.application.status}".`
      );
      await inspectCase(selectedDetails.application.id);
      await loadQueue();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReservationDecision = async (
    resId: number,
    decision: 'reserved' | 'rejected'
  ) => {
    setErrorBanner('');
    setSuccessBanner('');
    const notes = resNotesMap[resId] || '';
    if (decision === 'rejected' && !notes.trim()) {
      setErrorBanner('Enter a note explaining why the proposed name was rejected.');
      return;
    }
    try {
      await apiFetch(`/api/officer/reservations/${resId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: notes.trim() || 'Cleared against Kenyan business name index.',
        }),
      });
      setSuccessBanner(`Name reservation ${decision === 'reserved' ? 'approved' : 'rejected'}.`);
      await loadQueue();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Reservation update failed.');
    }
  };

  const filteredApps = applications.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesQuery =
      !q ||
      a.businessName.toLowerCase().includes(q) ||
      a.trackingNumber.toLowerCase().includes(q) ||
      (a.applicantName || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {errorBanner && (
        <div
          className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {successBanner && (
        <div
          className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          role="status"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner('')}
            className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Case Inspection Workbench */}
      {selectedDetails && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedDetails(null)}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Officer Queue</span>
            </button>
            <StatusBadge status={selectedDetails.application.status} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <p className="font-mono text-xs text-slate-500 mb-1">
                  {selectedDetails.application.trackingNumber}
                </p>
                <h2 className="text-xl font-bold text-slate-900 mb-1">
                  {selectedDetails.application.businessName}
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                  {selectedDetails.application.entityType} · {selectedDetails.application.county}{' '}
                  County · Statutory Fee {formatKes(selectedDetails.application.feeAmountKes)}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-t border-slate-200 pt-4">
                  <div>
                    <p className="text-slate-500 mb-0.5">Business Activity</p>
                    <p className="text-slate-800 font-medium">
                      {selectedDetails.application.businessActivity}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-0.5">Physical & Postal Address</p>
                    <p className="text-slate-800 font-medium">
                      {selectedDetails.application.physicalAddress}
                      {selectedDetails.application.postalAddress
                        ? ` · ${selectedDetails.application.postalAddress}`
                        : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-0.5">Applicant Contact</p>
                    <p className="text-slate-800 font-medium">
                      {selectedDetails.applicant?.fullName} ({selectedDetails.applicant?.email})
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-0.5">Applicant National ID / KRA PIN</p>
                    <p className="font-mono text-slate-800">
                      {selectedDetails.applicant?.nationalId || '—'} ·{' '}
                      {selectedDetails.applicant?.kraPin || '—'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Directors & Shareholders ({selectedDetails.directors.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Role</th>
                        <th className="px-3 py-2">ID Number</th>
                        <th className="px-3 py-2">KRA PIN</th>
                        <th className="px-3 py-2 text-right">Shares %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedDetails.directors.map((d) => (
                        <tr key={d.id}>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">{d.fullName}</td>
                          <td className="px-3 py-2.5 text-slate-600">{d.roleType}</td>
                          <td className="px-3 py-2.5 font-mono">{d.idNumber}</td>
                          <td className="px-3 py-2.5 font-mono">{d.kraPin}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {d.sharePercentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Uploaded Document Verification ({selectedDetails.documents.length})
                </h3>
                {selectedDetails.documents.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No supporting files attached to this application.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {selectedDetails.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{doc.docType}</p>
                          <p className="text-slate-500">
                            {doc.fileName} · {Math.round(doc.fileSizeBytes / 1024)} KB
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={doc.validationStatus} />
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthorizedFile(
                                `/api/documents/${doc.id}/download`,
                                doc.fileName
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyDocument(doc.id, 'verified')}
                            className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyDocument(doc.id, 'rejected')}
                            className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 font-medium text-rose-800 hover:bg-rose-100 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                  <h3 className="text-sm font-bold text-slate-900">Registrar Decision</h3>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Officer Remarks / Correction Instructions
                  </label>
                  <textarea
                    rows={4}
                    value={remarksInput}
                    onChange={(e) => setRemarksInput(e.target.value)}
                    placeholder="Enter verification notes or specific items requiring correction..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleApplicationAction('under_review')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleApplicationAction('correction_requested')}
                    className="w-full rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Request Corrections from Applicant
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleApplicationAction('approved')}
                    className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    Approve & Issue Certificate
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleApplicationAction('rejected')}
                    className="w-full rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
                  >
                    Reject Application
                  </button>
                </div>

                {selectedDetails.application.certificateNumber && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    Certificate Issued:{' '}
                    <strong className="font-mono">
                      {selectedDetails.application.certificateNumber}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Queue Views */}
      {!selectedDetails && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => onChangeSection('applications')}
                className={`rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeSection === 'applications'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Applications Queue ({applications.length})
              </button>
              <button
                type="button"
                onClick={() => onChangeSection('reservations')}
                className={`rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeSection === 'reservations'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Name Reservations ({reservations.filter((r) => r.status === 'pending').length}{' '}
                pending)
              </button>
            </div>
          </div>

          {activeSection === 'applications' && (
            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'submitted', label: 'Submitted' },
                    { id: 'under_review', label: 'Under Review' },
                    { id: 'correction_requested', label: 'Corrections' },
                    { id: 'approved', label: 'Approved' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search tracking no. or business..."
                    className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
              </div>

              {loading ? (
                <div className="p-8 space-y-3">
                  <div className="h-10 rounded bg-slate-100 animate-pulse" />
                  <div className="h-10 rounded bg-slate-100 animate-pulse" />
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <FileCheck2 className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                  No applications match the active filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-5 py-3">Tracking No.</th>
                        <th className="px-5 py-3">Business Name</th>
                        <th className="px-5 py-3">Applicant</th>
                        <th className="px-5 py-3">County</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Updated</th>
                        <th className="px-5 py-3 text-right">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredApps.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {app.trackingNumber}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{app.businessName}</p>
                            <p className="text-xs text-slate-500">{app.entityType}</p>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-700">
                            {app.applicantName || app.applicantEmail}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">{app.county}</td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={app.status} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDate(app.updatedAt)}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => inspectCase(app.id)}
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                            >
                              Inspect Case
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeSection === 'reservations' && (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              {reservations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No name reservations queued.
                </div>
              ) : (
                reservations.map((res) => (
                  <div
                    key={res.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs text-slate-500">
                          {res.referenceCode}
                        </span>
                        <StatusBadge status={res.status} />
                      </div>
                      <p className="text-sm font-bold text-slate-900">{res.proposedName}</p>
                      <p className="text-xs text-slate-500">
                        {res.entityType} · Requested by {res.applicantName || res.applicantEmail}
                      </p>
                      {res.alternativeName1 && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          Alternatives: {res.alternativeName1}
                          {res.alternativeName2 ? ` / ${res.alternativeName2}` : ''}
                        </p>
                      )}
                    </div>

                    {res.status === 'pending' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={resNotesMap[res.id] || ''}
                          onChange={(e) =>
                            setResNotesMap((prev) => ({ ...prev, [res.id]: e.target.value }))
                          }
                          placeholder="Registrar note..."
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-48"
                        />
                        <button
                          type="button"
                          onClick={() => handleReservationDecision(res.id, 'reserved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReservationDecision(res.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 max-w-xs">{res.reviewerNotes}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
