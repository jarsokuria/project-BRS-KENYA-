import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  apiFetch,
  DOCUMENT_CATEGORIES,
  downloadAuthorizedFile,
  ENTITY_TYPES,
  formatDate,
  formatKes,
  KENYAN_COUNTIES,
} from '../lib/api.ts';
import {
  ApplicationDetails,
  AppNotification,
  BusinessApplication,
  NameReservation,
  UserProfile,
} from '../types.ts';
import { CertificateModal } from './CertificateModal.tsx';
import { StatusBadge } from './StatusBadge.tsx';

export type ApplicantSection =
  | 'overview'
  | 'reservations'
  | 'wizard'
  | 'profile'
  | 'notifications';

interface ApplicantPortalProps {
  user: UserProfile;
  activeSection: ApplicantSection;
  onChangeSection: (section: ApplicantSection) => void;
  onUserUpdated: (user: UserProfile) => void;
}

const KRA_PIN_REGEX = /^[AP]\d{9}[A-Z]$/i;

export function ApplicantPortal({
  user,
  activeSection,
  onChangeSection,
  onUserUpdated,
}: ApplicantPortalProps) {
  const [applications, setApplications] = useState<BusinessApplication[]>([]);
  const [reservations, setReservations] = useState<NameReservation[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  // Detail inspection state
  const [selectedDetails, setSelectedDetails] = useState<ApplicationDetails | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);

  // Name reservation form state
  const [proposedName, setProposedName] = useState('');
  const [altName1, setAltName1] = useState('');
  const [altName2, setAltName2] = useState('');
  const [resEntityType, setResEntityType] = useState<string>('Private Limited Company');
  const [resSubmitting, setResSubmitting] = useState(false);

  // Wizard state (4 steps)
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [wizardAppId, setWizardAppId] = useState<number | null>(null);
  const [wizardDetails, setWizardDetails] = useState<ApplicationDetails | null>(null);
  const [wizardSaving, setWizardSaving] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState<string>('');
  const [bizName, setBizName] = useState('');
  const [bizEntityType, setBizEntityType] = useState<string>('Private Limited Company');
  const [bizActivity, setBizActivity] = useState('');
  const [bizCounty, setBizCounty] = useState(user.county || 'Nairobi');
  const [bizSubCounty, setBizSubCounty] = useState('');
  const [bizPhysicalAddress, setBizPhysicalAddress] = useState('');
  const [bizPostalAddress, setBizPostalAddress] = useState(user.postalAddress || '');
  const [bizEmail, setBizEmail] = useState(user.email || '');
  const [bizPhone, setBizPhone] = useState(user.phone || '');
  const [bizCapital, setBizCapital] = useState('100000');

  // Director add form
  const [dirName, setDirName] = useState('');
  const [dirRole, setDirRole] = useState('Director & Shareholder');
  const [dirIdType, setDirIdType] = useState('National ID');
  const [dirIdNum, setDirIdNum] = useState('');
  const [dirKraPin, setDirKraPin] = useState('');
  const [dirNationality, setDirNationality] = useState('Kenyan');
  const [dirShares, setDirShares] = useState('100');
  const [dirSharePct, setDirSharePct] = useState('100');
  const [dirEmail, setDirEmail] = useState('');
  const [dirPhone, setDirPhone] = useState('');

  // Document upload form
  const [docCategory, setDocCategory] = useState<string>(DOCUMENT_CATEGORIES[0]);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);

  // Reusable profile state
  const [profName, setProfName] = useState(user.fullName || '');
  const [profNationalId, setProfNationalId] = useState(user.nationalId || '');
  const [profKraPin, setProfKraPin] = useState(user.kraPin || '');
  const [profPhone, setProfPhone] = useState(user.phone || '');
  const [profPostal, setProfPostal] = useState(user.postalAddress || '');
  const [profCounty, setProfCounty] = useState(user.county || 'Nairobi');
  const [profSaving, setProfSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    try {
      const [appsRes, resRes, notifRes] = await Promise.all([
        apiFetch<{ applications: BusinessApplication[] }>('/api/applications'),
        apiFetch<{ reservations: NameReservation[] }>('/api/reservations'),
        apiFetch<{ notifications: AppNotification[] }>('/api/notifications'),
      ]);
      setApplications(appsRes.applications);
      setReservations(resRes.reservations);
      setNotifications(notifRes.notifications);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load portal data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setProfName(user.fullName || '');
    setProfNationalId(user.nationalId || '');
    setProfKraPin(user.kraPin || '');
    setProfPhone(user.phone || '');
    setProfPostal(user.postalAddress || '');
    setProfCounty(user.county || 'Nairobi');
  }, [user]);

  const openApplicationDetails = async (appId: number) => {
    setErrorBanner('');
    try {
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${appId}`);
      setSelectedDetails(details);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load application.');
    }
  };

  const startNewWizard = (fromReservation?: NameReservation) => {
    setErrorBanner('');
    setSuccessBanner('');
    setWizardAppId(null);
    setWizardDetails(null);
    setWizardStep(1);
    setSelectedReservationId(fromReservation ? String(fromReservation.id) : '');
    setBizName(fromReservation ? fromReservation.proposedName : '');
    setBizEntityType(fromReservation ? fromReservation.entityType : 'Private Limited Company');
    setBizActivity('');
    setBizCounty(user.county || 'Nairobi');
    setBizSubCounty('');
    setBizPhysicalAddress('');
    setBizPostalAddress(user.postalAddress || '');
    setBizEmail(user.email || '');
    setBizPhone(user.phone || '');
    setBizCapital('100000');
    // Pre-fill first director from reusable profile
    setDirName(user.fullName || '');
    setDirIdNum(user.nationalId || '');
    setDirKraPin(user.kraPin || '');
    setDirEmail(user.email || '');
    setDirPhone(user.phone || '');
    setSelectedDetails(null);
    onChangeSection('wizard');
  };

  const resumeDraftInWizard = async (appId: number) => {
    setErrorBanner('');
    setSuccessBanner('');
    try {
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${appId}`);
      const a = details.application;
      setWizardAppId(a.id);
      setWizardDetails(details);
      setBizName(a.businessName);
      setBizEntityType(a.entityType);
      setBizActivity(a.businessActivity);
      setBizCounty(a.county);
      setBizSubCounty(a.subCounty || '');
      setBizPhysicalAddress(a.physicalAddress);
      setBizPostalAddress(a.postalAddress || '');
      setBizEmail(a.email);
      setBizPhone(a.phone);
      setBizCapital(String(a.shareCapitalKes));
      setWizardStep(1);
      setSelectedDetails(null);
      onChangeSection('wizard');
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to resume draft.');
    }
  };

  const handleCreateReservation = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    setSuccessBanner('');
    if (proposedName.trim().length < 3) {
      setErrorBanner('Proposed business name must be at least 3 characters.');
      return;
    }
    setResSubmitting(true);
    try {
      const res = await apiFetch<{ reservation: NameReservation }>('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({
          proposedName,
          alternativeName1: altName1,
          alternativeName2: altName2,
          entityType: resEntityType,
        }),
      });
      setProposedName('');
      setAltName1('');
      setAltName2('');
      setSuccessBanner(
        `Reservation ${res.reservation.referenceCode} submitted for "${res.reservation.proposedName}".`
      );
      await loadAll();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Reservation failed.');
    } finally {
      setResSubmitting(false);
    }
  };

  const handleSaveStep1 = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    setWizardSaving(true);
    try {
      if (!wizardAppId) {
        const res = await apiFetch<{ application: BusinessApplication }>('/api/applications', {
          method: 'POST',
          body: JSON.stringify({
            reservationId: selectedReservationId ? Number(selectedReservationId) : null,
            businessName: bizName,
            entityType: bizEntityType,
            businessActivity: bizActivity,
            county: bizCounty,
            subCounty: bizSubCounty,
            physicalAddress: bizPhysicalAddress,
            postalAddress: bizPostalAddress,
            email: bizEmail,
            phone: bizPhone,
            shareCapitalKes: Number(bizCapital) || 100000,
          }),
        });
        setWizardAppId(res.application.id);
        const details = await apiFetch<ApplicationDetails>(
          `/api/applications/${res.application.id}`
        );
        setWizardDetails(details);
        await loadAll();
      } else {
        await apiFetch(`/api/applications/${wizardAppId}`, {
          method: 'PUT',
          body: JSON.stringify({
            businessActivity: bizActivity,
            county: bizCounty,
            subCounty: bizSubCounty,
            physicalAddress: bizPhysicalAddress,
            postalAddress: bizPostalAddress,
            email: bizEmail,
            phone: bizPhone,
            shareCapitalKes: Number(bizCapital) || 100000,
          }),
        });
        const details = await apiFetch<ApplicationDetails>(`/api/applications/${wizardAppId}`);
        setWizardDetails(details);
      }
      setWizardStep(2);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to save business details.');
    } finally {
      setWizardSaving(false);
    }
  };

  const handleAddDirector = async (e: FormEvent) => {
    e.preventDefault();
    if (!wizardAppId) return;
    setErrorBanner('');
    if (!KRA_PIN_REGEX.test(dirKraPin.trim())) {
      setErrorBanner('Enter a valid 11-character KRA PIN (e.g. A001234567Z).');
      return;
    }
    setWizardSaving(true);
    try {
      await apiFetch(`/api/applications/${wizardAppId}/directors`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: dirName,
          roleType: dirRole,
          idType: dirIdType,
          idNumber: dirIdNum,
          kraPin: dirKraPin,
          nationality: dirNationality,
          sharesCount: Number(dirShares) || 0,
          sharePercentage: Number(dirSharePct) || 0,
          email: dirEmail,
          phone: dirPhone,
        }),
      });
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${wizardAppId}`);
      setWizardDetails(details);
      setDirName('');
      setDirIdNum('');
      setDirKraPin('');
      setDirEmail('');
      setDirPhone('');
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to add director.');
    } finally {
      setWizardSaving(false);
    }
  };

  const handleDeleteDirector = async (directorId: number) => {
    if (!wizardAppId) return;
    setErrorBanner('');
    try {
      await apiFetch(`/api/applications/${wizardAppId}/directors/${directorId}`, {
        method: 'DELETE',
      });
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${wizardAppId}`);
      setWizardDetails(details);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to remove director.');
    }
  };

  const handleUploadDocument = async (e: FormEvent) => {
    e.preventDefault();
    if (!wizardAppId || !docFile) {
      setErrorBanner('Select a PDF, PNG, or JPG file to upload.');
      return;
    }
    if (docFile.size > 2 * 1024 * 1024) {
      setErrorBanner('File exceeds maximum allowed size of 2 MB.');
      return;
    }
    setErrorBanner('');
    setDocUploading(true);
    try {
      const formData = new FormData();
      formData.append('docType', docCategory);
      formData.append('file', docFile);
      await apiFetch(`/api/applications/${wizardAppId}/documents`, {
        method: 'POST',
        body: formData,
      });
      const details = await apiFetch<ApplicationDetails>(`/api/applications/${wizardAppId}`);
      setWizardDetails(details);
      setDocFile(null);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setDocUploading(false);
    }
  };

  const handleSubmitFinal = async () => {
    if (!wizardAppId) return;
    setErrorBanner('');
    setWizardSaving(true);
    try {
      const res = await apiFetch<{ application: BusinessApplication }>(
        `/api/applications/${wizardAppId}/submit`,
        { method: 'POST' }
      );
      setSuccessBanner(
        `Application ${res.application.trackingNumber} submitted to the Registrar for review.`
      );
      await loadAll();
      onChangeSection('overview');
      await openApplicationDetails(res.application.id);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setWizardSaving(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    setSuccessBanner('');
    setProfSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profName,
          nationalId: profNationalId,
          kraPin: profKraPin,
          phone: profPhone,
          postalAddress: profPostal,
          county: profCounty,
        }),
      });
      onUserUpdated(res.user);
      setSuccessBanner('Reusable applicant profile saved. Future forms will pre-fill automatically.');
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setProfSaving(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const profileIncomplete = !user.nationalId || !user.kraPin || !user.phone;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const totalSharePct =
    wizardDetails?.directors.reduce((sum, d) => sum + d.sharePercentage, 0) || 0;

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

      {/* Detail Inspection View */}
      {selectedDetails && activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setSelectedDetails(null)}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Applications</span>
            </button>

            <div className="flex items-center gap-3">
              {['draft', 'correction_requested'].includes(selectedDetails.application.status) && (
                <button
                  type="button"
                  onClick={() => resumeDraftInWizard(selectedDetails.application.id)}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                >
                  {selectedDetails.application.status === 'correction_requested'
                    ? 'Edit & Resubmit Application'
                    : 'Resume Draft Wizard'}
                </button>
              )}
              {selectedDetails.application.status === 'approved' && (
                <button
                  type="button"
                  onClick={() => setShowCertificate(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>View Official Certificate</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <p className="font-mono text-xs text-slate-500 mb-1">
                  {selectedDetails.application.trackingNumber}
                </p>
                <h2 className="text-xl font-bold text-slate-900">
                  {selectedDetails.application.businessName}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedDetails.application.entityType} · {selectedDetails.application.county}{' '}
                  County · Fee {formatKes(selectedDetails.application.feeAmountKes)}
                </p>
              </div>
              <StatusBadge status={selectedDetails.application.status} />
            </div>

            {selectedDetails.application.officerRemarks && (
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-semibold mb-1">Registrar Remarks:</p>
                <p>{selectedDetails.application.officerRemarks}</p>
              </div>
            )}

            {/* Progress Stepper */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-200 pb-6">
              {[
                { key: 'draft', label: '01. Draft Prepared' },
                { key: 'submitted', label: '02. Submitted' },
                { key: 'under_review', label: '03. Registrar Review' },
                { key: 'approved', label: '04. Registration Issued' },
              ].map((step, idx) => {
                const statusOrder: Record<string, number> = {
                  draft: 0,
                  submitted: 1,
                  under_review: 2,
                  correction_requested: 2,
                  rejected: 2,
                  approved: 3,
                };
                const currentIdx = statusOrder[selectedDetails.application.status] ?? 0;
                const active = idx <= currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                      active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Directors & Shareholders ({selectedDetails.directors.length})
                </h3>
                {selectedDetails.directors.length === 0 ? (
                  <p className="text-xs text-slate-500">No directors recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {selectedDetails.directors.map((d) => (
                      <div key={d.id} className="flex items-center justify-between px-4 py-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{d.fullName}</p>
                          <p className="text-slate-500">
                            {d.roleType} · KRA PIN {d.kraPin}
                          </p>
                        </div>
                        <span className="font-mono font-medium text-slate-800 tabular-nums">
                          {d.sharePercentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <h3 className="text-sm font-bold text-slate-900 mt-6 mb-3">
                  Supporting Documents ({selectedDetails.documents.length})
                </h3>
                {selectedDetails.documents.length === 0 ? (
                  <p className="text-xs text-slate-500">No supporting documents uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {selectedDetails.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{doc.docType}</p>
                          <p className="text-slate-500 truncate">{doc.fileName}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={doc.validationStatus} />
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthorizedFile(`/api/documents/${doc.id}/download`, doc.fileName)
                            }
                            aria-label={`Download ${doc.fileName}`}
                            className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">Application Audit Timeline</h3>
                <div className="space-y-3">
                  {selectedDetails.timeline.map((evt) => (
                    <div
                      key={evt.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-slate-900">{evt.title}</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {formatDate(evt.createdAt)}
                        </span>
                      </div>
                      <p className="text-slate-600 mb-1">{evt.description}</p>
                      <p className="text-slate-400">
                        Actor: {evt.actorName} ({evt.actorRole})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Overview & Applications List */}
      {activeSection === 'overview' && !selectedDetails && (
        <div className="space-y-6">
          {profileIncomplete && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-sm text-amber-950">
                <p className="font-semibold">Complete your Reusable Applicant Profile</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Save your National ID, KRA PIN, and phone once so all registration forms auto-fill.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeSection('profile')}
                className="rounded-lg bg-amber-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Update Profile
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">My Applications</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{applications.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Reserved Names</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {reservations.filter((r) => r.status === 'reserved').length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Approved Entities</p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                {applications.filter((a) => a.status === 'approved').length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Unread Notifications</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{unreadCount}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Business Registration Applications
                </h2>
                <p className="text-xs text-slate-500">
                  Track status updates, resume drafts, or download issued certificates.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onChangeSection('reservations')}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Reserve Business Name
                </button>
                <button
                  type="button"
                  onClick={() => startNewWizard()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Application</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-8 space-y-3">
                <div className="h-10 rounded bg-slate-100 animate-pulse" />
                <div className="h-10 rounded bg-slate-100 animate-pulse" />
              </div>
            ) : applications.length === 0 ? (
              <div className="p-10 text-center">
                <Building2 className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-800 mb-1">
                  No business registrations filed yet
                </p>
                <p className="text-xs text-slate-500 mb-5">
                  Start by reserving a proposed name or launch the guided 4-step registration wizard.
                </p>
                <button
                  type="button"
                  onClick={() => startNewWizard()}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Start First Application
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Tracking No.</th>
                      <th className="px-5 py-3">Proposed Business</th>
                      <th className="px-5 py-3">Entity Type</th>
                      <th className="px-5 py-3 text-right">Fee (KES)</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Updated</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {app.trackingNumber}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {app.businessName}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {app.entityType}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {formatKes(app.feeAmountKes)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDate(app.updatedAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openApplicationDetails(app.id)}
                            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                          >
                            {['draft', 'correction_requested'].includes(app.status)
                              ? 'Manage / Edit'
                              : 'Track Progress'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Name Reservation Section */}
      {activeSection === 'reservations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900 mb-1">Reserve a Business Name</h2>
            <p className="text-xs text-slate-500 mb-5">
              Proposed names are checked instantly for conflicts before submission to a registrar.
            </p>

            <form onSubmit={handleCreateReservation} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Entity Category
                </label>
                <select
                  value={resEntityType}
                  onChange={(e) => setResEntityType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {ENTITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Proposed Name *
                </label>
                <input
                  type="text"
                  required
                  value={proposedName}
                  onChange={(e) => setProposedName(e.target.value)}
                  placeholder="e.g. Rift Highlands Logistics Limited"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alternative Name 1 (Optional)
                </label>
                <input
                  type="text"
                  value={altName1}
                  onChange={(e) => setAltName1(e.target.value)}
                  placeholder="Fallback option 1"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alternative Name 2 (Optional)
                </label>
                <input
                  type="text"
                  value={altName2}
                  onChange={(e) => setAltName2(e.target.value)}
                  placeholder="Fallback option 2"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={resSubmitting}
                className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                {resSubmitting ? 'Checking & Submitting...' : 'Submit Name Reservation'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-slate-900">Your Name Reservations</h2>
            </div>

            {reservations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <Search className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                No name reservations submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {reservations.map((res) => (
                  <div key={res.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                    <div>
                      <p className="font-mono text-xs text-slate-500">{res.referenceCode}</p>
                      <p className="text-sm font-semibold text-slate-900">{res.proposedName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {res.entityType}
                        {res.expiresAt ? ` · Expires ${formatDate(res.expiresAt)}` : ''}
                      </p>
                      {res.reviewerNotes && (
                        <p className="text-xs text-slate-600 mt-1">Notes: {res.reviewerNotes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <StatusBadge status={res.status} />
                      {res.status === 'reserved' && (
                        <button
                          type="button"
                          onClick={() => startNewWizard(res)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Register Entity
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Guided 4-Step Business Registration Wizard */}
      {activeSection === 'wizard' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Guided Business Registration Wizard
              </h2>
              <p className="text-xs text-slate-500">
                {wizardDetails
                  ? `Draft ${wizardDetails.application.trackingNumber} · ${wizardDetails.application.businessName}`
                  : 'Pre-filled with your reusable applicant profile'}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { num: 1, label: '1. Business' },
                { num: 2, label: '2. Directors' },
                { num: 3, label: '3. Documents' },
                { num: 4, label: '4. Submit' },
              ].map((s) => (
                <button
                  key={s.num}
                  type="button"
                  disabled={!wizardAppId && s.num > 1}
                  onClick={() => setWizardStep(s.num as 1 | 2 | 3 | 4)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    wizardStep === s.num
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 disabled:opacity-40'
                  } ${wizardAppId || s.num === 1 ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {wizardStep === 1 && (
            <form onSubmit={handleSaveStep1} className="space-y-5 max-w-3xl">
              {!wizardAppId && reservations.filter((r) => r.status === 'reserved').length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Use Approved Name Reservation (Optional)
                  </label>
                  <select
                    value={selectedReservationId}
                    onChange={(e) => {
                      setSelectedReservationId(e.target.value);
                      const found = reservations.find((r) => String(r.id) === e.target.value);
                      if (found) {
                        setBizName(found.proposedName);
                        setBizEntityType(found.entityType);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Enter proposed name manually --</option>
                    {reservations
                      .filter((r) => r.status === 'reserved')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.proposedName} ({r.referenceCode})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Business / Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(wizardAppId)}
                    value={bizName}
                    onChange={(e) => setBizName(e.target.value)}
                    placeholder="e.g. Athi River Agri-Foods Limited"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Entity Type *
                  </label>
                  <select
                    disabled={Boolean(wizardAppId)}
                    value={bizEntityType}
                    onChange={(e) => setBizEntityType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    {ENTITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nature of Business / Principal Activity *
                </label>
                <textarea
                  required
                  rows={3}
                  value={bizActivity}
                  onChange={(e) => setBizActivity(e.target.value)}
                  placeholder="Describe products, services, or commercial sector..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">County *</label>
                  <select
                    value={bizCounty}
                    onChange={(e) => setBizCounty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {KENYAN_COUNTIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sub-County / Town
                  </label>
                  <input
                    type="text"
                    value={bizSubCounty}
                    onChange={(e) => setBizSubCounty(e.target.value)}
                    placeholder="e.g. Westlands"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal Share Capital (KES)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bizCapital}
                    onChange={(e) => setBizCapital(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Physical Address (Building, Street, Plot) *
                  </label>
                  <input
                    type="text"
                    required
                    value={bizPhysicalAddress}
                    onChange={(e) => setBizPhysicalAddress(e.target.value)}
                    placeholder="e.g. 4th Floor, Upper Hill Chambers"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Postal Address
                  </label>
                  <input
                    type="text"
                    value={bizPostalAddress}
                    onChange={(e) => setBizPostalAddress(e.target.value)}
                    placeholder="e.g. P.O. Box 12345-00100, Nairobi"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Official Business Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={bizEmail}
                    onChange={(e) => setBizEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Official Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={bizPhone}
                    onChange={(e) => setBizPhone(e.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={wizardSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                >
                  <span>{wizardSaving ? 'Saving...' : 'Save & Continue to Directors'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {wizardStep === 2 && wizardDetails && (
            <div className="space-y-6">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <span className="font-medium text-slate-700">
                  Allocated Shareholding Total: <strong className="font-mono">{totalSharePct}%</strong> of 100%
                </span>
                <span className="text-slate-500">
                  {wizardDetails.directors.length} officer(s) recorded
                </span>
              </div>

              {wizardDetails.directors.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Full Name</th>
                        <th className="px-4 py-2.5">Role</th>
                        <th className="px-4 py-2.5">ID / Passport</th>
                        <th className="px-4 py-2.5">KRA PIN</th>
                        <th className="px-4 py-2.5 text-right">Shares (%)</th>
                        <th className="px-4 py-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {wizardDetails.directors.map((d) => (
                        <tr key={d.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{d.fullName}</td>
                          <td className="px-4 py-2.5 text-slate-600">{d.roleType}</td>
                          <td className="px-4 py-2.5 font-mono">{d.idNumber}</td>
                          <td className="px-4 py-2.5 font-mono">{d.kraPin}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {d.sharePercentage}%
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteDirector(d.id)}
                              aria-label={`Remove ${d.fullName}`}
                              className="text-rose-600 hover:text-rose-800 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <form
                onSubmit={handleAddDirector}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Users className="h-4 w-4 text-emerald-700" />
                  <span>Add Director, Shareholder, or Proprietor</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Legal Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={dirName}
                      onChange={(e) => setDirName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Role *</label>
                    <select
                      value={dirRole}
                      onChange={(e) => setDirRole(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Director & Shareholder">Director & Shareholder</option>
                      <option value="Director">Director</option>
                      <option value="Shareholder">Shareholder</option>
                      <option value="Partner">Partner</option>
                      <option value="Proprietor">Proprietor</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nationality
                    </label>
                    <input
                      type="text"
                      value={dirNationality}
                      onChange={(e) => setDirNationality(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">ID Type</label>
                    <select
                      value={dirIdType}
                      onChange={(e) => setDirIdType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="National ID">National ID</option>
                      <option value="Passport">Passport</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ID / Passport No. *
                    </label>
                    <input
                      type="text"
                      required
                      value={dirIdNum}
                      onChange={(e) => setDirIdNum(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      KRA PIN *
                    </label>
                    <input
                      type="text"
                      required
                      value={dirKraPin}
                      onChange={(e) => setDirKraPin(e.target.value.toUpperCase())}
                      placeholder="A001234567Z"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Share % (0-100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={dirSharePct}
                      onChange={(e) => {
                        setDirSharePct(e.target.value);
                        setDirShares(e.target.value);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={dirEmail}
                      onChange={(e) => setDirEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
                    <input
                      type="text"
                      required
                      value={dirPhone}
                      onChange={(e) => setDirPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={wizardSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Officer / Shareholder</span>
                </button>
              </form>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <span>Continue to Documents</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {wizardStep === 3 && wizardDetails && (
            <div className="space-y-6">
              <form
                onSubmit={handleUploadDocument}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Upload className="h-4 w-4 text-emerald-700" />
                  <span>Upload Supporting Document (Automated Format & Integrity Check)</span>
                </div>
                <p className="text-xs text-slate-600">
                  Accepted formats: PDF, PNG, or JPEG (maximum 2 MB per file). Files are validated
                  automatically against binary headers upon upload.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Document Category *
                    </label>
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {DOCUMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Select File (PDF, PNG, JPG) *
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={docUploading || !docFile}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{docUploading ? 'Validating & Uploading...' : 'Upload & Validate'}</span>
                </button>
              </form>

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Uploaded Documents ({wizardDetails.documents.length})
                </h3>
                {wizardDetails.documents.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    <FileText className="h-6 w-6 text-slate-400 mx-auto mb-2" />
                    Upload at least one identification document to proceed with submission.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {wizardDetails.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{doc.docType}</p>
                          <p className="text-slate-500">
                            {doc.fileName} · {Math.round(doc.fileSizeBytes / 1024)} KB ·{' '}
                            {doc.validationNotes}
                          </p>
                        </div>
                        <StatusBadge status={doc.validationStatus} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <span>Review & Submit</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {wizardStep === 4 && wizardDetails && (
            <div className="space-y-6 max-w-3xl">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500">
                      {wizardDetails.application.trackingNumber}
                    </p>
                    <h3 className="text-base font-bold text-slate-900">
                      {wizardDetails.application.businessName}
                    </h3>
                  </div>
                  <span className="font-mono text-base font-bold text-emerald-800 tabular-nums">
                    {formatKes(wizardDetails.application.feeAmountKes)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                  <p>
                    <strong className="text-slate-800">Entity Type:</strong>{' '}
                    {wizardDetails.application.entityType}
                  </p>
                  <p>
                    <strong className="text-slate-800">County:</strong>{' '}
                    {wizardDetails.application.county}
                  </p>
                  <p>
                    <strong className="text-slate-800">Directors/Owners:</strong>{' '}
                    {wizardDetails.directors.length} recorded ({totalSharePct}% allocated)
                  </p>
                  <p>
                    <strong className="text-slate-800">Documents:</strong>{' '}
                    {wizardDetails.documents.length} uploaded & validated
                  </p>
                </div>
              </div>

              {(wizardDetails.directors.length === 0 || wizardDetails.documents.length === 0) && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  Before submitting, ensure at least 1 director/proprietor is added in Step 2 and at
                  least 1 supporting document is uploaded in Step 3.
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(3)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={
                    wizardSaving ||
                    wizardDetails.directors.length === 0 ||
                    wizardDetails.documents.length === 0
                  }
                  onClick={handleSubmitFinal}
                  className="rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {wizardSaving ? 'Submitting...' : 'Submit Application to Registrar'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reusable Applicant Profile */}
      {activeSection === 'profile' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="h-5 w-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">Reusable Applicant Profile</h2>
          </div>
          <p className="text-xs text-slate-500 mb-6">
            Maintain your personal statutory details once so every registration form pre-fills
            without repetitive data entry.
          </p>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kenyan National ID / Passport
                </label>
                <input
                  type="text"
                  value={profNationalId}
                  onChange={(e) => setProfNationalId(e.target.value)}
                  placeholder="e.g. 31482910"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">KRA PIN</label>
                <input
                  type="text"
                  value={profKraPin}
                  onChange={(e) => setProfKraPin(e.target.value.toUpperCase())}
                  placeholder="A001234567Z"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Home / Business County
                </label>
                <select
                  value={profCounty}
                  onChange={(e) => setProfCounty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {KENYAN_COUNTIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Postal Address
                </label>
                <input
                  type="text"
                  value={profPostal}
                  onChange={(e) => setProfPostal(e.target.value)}
                  placeholder="P.O. Box 12345-00100, Nairobi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={profSaving}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              {profSaving ? 'Saving Profile...' : 'Save Reusable Profile'}
            </button>
          </form>
        </div>
      )}

      {/* Notifications */}
      {activeSection === 'notifications' && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">Applicant Notifications</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{unreadCount} unread</span>
          </div>

          {notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No notifications recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 px-6 py-4 ${
                    n.isRead ? 'bg-white' : 'bg-emerald-50/40'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      {formatDate(n.createdAt)}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showCertificate && selectedDetails && (
        <CertificateModal
          application={selectedDetails.application}
          directors={selectedDetails.directors}
          onClose={() => setShowCertificate(false)}
        />
      )}
    </div>
  );
}
