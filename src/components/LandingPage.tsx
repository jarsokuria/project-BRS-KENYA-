import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatKes } from '../lib/api.ts';
import { SystemConfig, UserProfile } from '../types.ts';

interface LandingPageProps {
  user: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onOpenPortal: () => void;
}

interface PublicOverviewResponse {
  configs: SystemConfig[];
  stats: {
    totalApplications: number;
    registeredBusinesses: number;
    reservedNames: number;
  };
}

interface NameCheckResponse {
  query: string;
  available: boolean;
  matches: Array<{
    name: string;
    entityType: string;
    status: string;
  }>;
}

const BRS_COMPARISON_ROWS = [
  {
    problem: 'Complicated multi-portal navigation',
    solution: 'Single role-aware workspace with categorised registration services',
  },
  {
    problem: 'Lengthy, overwhelming forms',
    solution: 'Guided 4-step registration wizard with live completeness validation',
  },
  {
    problem: 'Repetitive applicant data entry',
    solution: 'Reusable applicant profile (National ID, KRA PIN, county, address)',
  },
  {
    problem: 'Poor or vague error feedback',
    solution: 'Inline field validation (KRA PIN regex, 100% shareholding check)',
  },
  {
    problem: 'Limited application tracking',
    solution: 'Chronological audit timeline and real-time status notifications',
  },
  {
    problem: 'Document upload rejections',
    solution: 'Automated file-type, magic-byte, and size verification before submission',
  },
  {
    problem: 'Limited user guidance',
    solution: 'Integrated Help Centre with statutory fee calculator and document checklists',
  },
];

const GUIDANCE_FAQS = [
  {
    q: 'What is the difference between a Sole Proprietorship and a Private Limited Company?',
    a: 'A Sole Proprietorship (BN2) is owned by one individual with unlimited personal liability and lower registration fees. A Private Limited Company (CR1) is a separate legal entity with limited liability, directors, and allocated share capital.',
  },
  {
    q: 'Why must I validate my business name before registering?',
    a: 'Under the Kenyan Companies Act and Registration of Business Names Act, identical or confusingly similar names are rejected. Checking availability upfront prevents avoidable resubmission delays.',
  },
  {
    q: 'What format is required for supporting documents?',
    a: 'Documents must be authentic PDF, PNG, or JPEG scans under 2 MB. The system validates file signatures automatically upon upload before an officer reviews them.',
  },
  {
    q: 'What happens when a registrar requests corrections?',
    a: 'Your application returns to an editable state with explicit officer remarks explaining what needs adjustment. Once updated, you can resubmit without re-entering prior records.',
  },
];

export function LandingPage({
  user,
  authLoading,
  onSignIn,
  onOpenPortal,
}: LandingPageProps) {
  const [overview, setOverview] = useState<PublicOverviewResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<NameCheckResponse | null>(null);
  const [searchError, setSearchError] = useState('');
  const [docTab, setDocTab] = useState<'analysis' | 'architecture' | 'faq'>('analysis');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [founderImgFailed, setFounderImgFailed] = useState(false);
  const [officerImgFailed, setOfficerImgFailed] = useState(false);

  useEffect(() => {
    apiFetch<PublicOverviewResponse>('/api/public/overview', {}, false)
      .then(setOverview)
      .catch(() => {
        // Fallback fees handled cleanly below if API is still initializing
      });
  }, []);

  const getConfigNum = (key: string, fallback: number) => {
    const found = overview?.configs.find((c) => c.configKey === key);
    return found ? parseInt(found.configValue, 10) || fallback : fallback;
  };

  const handleNameSearch = async (e: FormEvent) => {
    e.preventDefault();
    setSearchError('');
    if (searchQuery.trim().length < 2) {
      setSearchError('Enter at least 2 characters to search the business name index.');
      return;
    }
    setSearchLoading(true);
    try {
      const res = await apiFetch<NameCheckResponse>(
        `/api/public/name-check?q=${encodeURIComponent(searchQuery.trim())}`,
        {},
        false
      );
      setSearchResult(res);
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Unable to check name availability.');
    } finally {
      setSearchLoading(false);
    }
  };

  const entities = [
    {
      num: '01',
      title: 'Private Limited Company',
      code: 'CR1 · Companies Act 2015',
      fee: getConfigNum('fee_private_limited', 10650),
      summary:
        'Separate legal personality with 1 to 50 shareholders, director registry, and share capital allocation.',
      docs: 'National ID/Passport, KRA PIN Certificate, CR1 Form, Memorandum & Articles',
    },
    {
      num: '02',
      title: 'Sole Proprietorship',
      code: 'BN2 · Business Names Act',
      fee: getConfigNum('fee_sole_proprietorship', 950),
      summary:
        'Fastest registration route for individual Kenyan traders, freelancers, and local retail enterprises.',
      docs: 'Proprietor National ID, KRA PIN Certificate, Passport Photo',
    },
    {
      num: '03',
      title: 'General Partnership',
      code: 'BN3 · Partnership Act',
      fee: getConfigNum('fee_partnership', 1950),
      summary:
        'Shared ownership structure for 2 to 20 partners operating under a registered trading name.',
      docs: 'Partner National IDs, KRA PIN Certificates, Partnership Deed',
    },
    {
      num: '04',
      title: 'Limited Liability Partnership',
      code: 'LLP · LLP Act 2011',
      fee: getConfigNum('fee_llp', 25000),
      summary:
        'Corporate body combining partner management flexibility with limited personal liability for professional firms.',
      docs: 'Partner IDs, KRA PINs, Statement of Particulars, LLP Agreement',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BizRegister Kenya
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#services"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#name-search"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Name Search
            </a>
            <a
              href="#guidance"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Guidance
            </a>
            <a
              href="#docs"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              System Docs
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onOpenPortal}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Portal</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{authLoading ? 'Connecting...' : 'Sign In with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-[1280px] px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 mb-3">
                  Republic of Kenya · Digital Registry Prototype
                </p>
                <h1
                  className="text-4xl lg:text-[3.25rem] font-bold tracking-tight text-slate-900 leading-[1.12] mb-5"
                  style={{ textWrap: 'balance' }}
                >
                  Register your Kenyan business with guided clarity and live tracking.
                </h1>
                <p className="text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                  BizRegister Kenya streamlines business name reservation, director and shareholder
                  filing, automated document checks, and transparent registrar review in one
                  unified portal.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={user ? onOpenPortal : onSignIn}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{user ? 'Go to Registration Portal' : 'Start Business Registration'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <a
                    href="#name-search"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Search className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <span>Check Business Name</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] lg:min-h-[400px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_nairobi_business_1795773327480.jpg"
                      alt="Nairobi commercial skyline representing Kenyan enterprise registration"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 p-8 text-center">
                      <Building2 className="h-12 w-12 text-emerald-700 mb-3" />
                      <p className="font-semibold text-slate-800">Nairobi Commercial Registry Hub</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width 4-column registry summary strip */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 pt-8">
              <div>
                <p className="text-xs text-slate-500 mb-1">Entity Categories</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">4 Statutory Types</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Name Hold Duration</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {getConfigNum('reservation_validity_days', 30)} Calendar Days
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Reserved Names Indexed</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {overview ? overview.stats.reservedNames : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Registered Businesses</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {overview ? overview.stats.registeredBusinesses : '—'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Instant Name Availability Search */}
        <section id="name-search" className="border-b border-slate-200 bg-slate-50 py-14">
          <div className="mx-auto max-w-[1280px] px-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 mb-2">
                Instant Business Name Availability Check
              </h2>
              <p className="text-sm lg:text-base text-slate-600 mb-6">
                Search the live registry index before submitting a reservation request to avoid name
                conflicts and duplicate fees.
              </p>

              <form onSubmit={handleNameSearch} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Savannah Corridor Logistics Limited"
                    aria-label="Proposed business name"
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchLoading}
                  className="rounded-lg bg-slate-900 px-6 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {searchLoading ? 'Searching...' : 'Check Availability'}
                </button>
              </form>

              {searchError && (
                <p className="mt-3 text-sm text-rose-700" role="alert">
                  {searchError}
                </p>
              )}

              {searchResult && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {searchResult.available ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-700 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {searchResult.available
                            ? `"${searchResult.query}" appears available for reservation`
                            : `"${searchResult.query}" conflicts with an existing record`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {searchResult.available
                            ? 'Final approval remains subject to registrar phonetic similarity checks.'
                            : 'Choose a distinct prefix or activity qualifier before reserving.'}
                        </p>
                      </div>
                    </div>
                    {searchResult.available && (
                      <button
                        type="button"
                        onClick={user ? onOpenPortal : onSignIn}
                        className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Reserve This Name
                      </button>
                    )}
                  </div>

                  {searchResult.matches.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="text-xs font-medium text-slate-500 mb-2">
                        Similar or matching names in registry:
                      </p>
                      <ul className="divide-y divide-slate-100 text-sm">
                        {searchResult.matches.map((m, idx) => (
                          <li key={idx} className="flex items-center justify-between py-2 gap-4">
                            <span className="font-medium text-slate-800">{m.name}</span>
                            <span className="text-xs text-slate-500 whitespace-nowrap">
                              {m.entityType} · {m.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Entity Types & Statutory Fee Schedule */}
        <section id="services" className="border-b border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-[1280px] px-6">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 mb-2">
                Registration Categories & Statutory Fees
              </h2>
              <p className="text-sm lg:text-base text-slate-600">
                Transparent fee schedules and upfront document requirements eliminate guesswork
                before you begin your application.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {entities.map((ent) => (
                <article
                  key={ent.num}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4 mb-3">
                      <span className="font-mono text-xs font-medium text-emerald-700">
                        {ent.num}. {ent.code}
                      </span>
                      <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatKes(ent.fee)}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">{ent.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">{ent.summary}</p>
                  </div>

                  <div className="border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Required documents: </span>
                    {ent.docs}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Dual-Module Workflow Proof */}
        <section id="guidance" className="border-b border-slate-200 bg-slate-50 py-16">
          <div className="mx-auto max-w-[1280px] px-6 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white aspect-[4/3]">
                  {!founderImgFailed ? (
                    <img
                      src="/src/assets/images/kenya_entrepreneur_workspace_1795773328161.jpg"
                      alt="Kenyan entrepreneur completing online business registration"
                      referrerPolicy="no-referrer"
                      onError={() => setFounderImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                      <FileCheck2 className="h-10 w-10" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-5">
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                  For Business Founders & Applicants
                </p>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
                  Reusable profile data and automated pre-submission checks
                </h2>
                <p className="text-sm lg:text-base text-slate-600 leading-relaxed">
                  Save your National ID, KRA PIN, phone number, and county once. Every new
                  registration draft pre-fills your details automatically while validating
                  shareholding totals and supporting file formats before submission.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li>01. Reserve a proposed name and link it directly to your filing</li>
                  <li>02. Add directors or partners with live 100% shareholding checks</li>
                  <li>03. Track registrar review steps and download your certificate</li>
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                  For Government Registration Officers
                </p>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
                  Structured document verification and clear correction loops
                </h2>
                <p className="text-sm lg:text-base text-slate-600 leading-relaxed">
                  Officers review queued applications in a single workbench: inspect director KRA
                  PINs, verify uploaded PDFs or scans individually, and either issue certificates
                  or send exact correction instructions back to the applicant.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li>01. Filterable application & name reservation review queues</li>
                  <li>02. Individual document verification with audit trail logging</li>
                  <li>03. Instant certificate numbering upon approval</li>
                </ul>
              </div>

              <div className="lg:col-span-6 order-1 lg:order-2">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white aspect-[4/3]">
                  {!officerImgFailed ? (
                    <img
                      src="/src/assets/images/officer_verification_desk_1795773328686.jpg"
                      alt="Public registry officer verification desk"
                      referrerPolicy="no-referrer"
                      onError={() => setOfficerImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-slate-100 text-slate-500">
                      <ShieldCheck className="h-10 w-10" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* System Documentation, BRS Analysis & Help Centre */}
        <section id="docs" className="bg-white py-16">
          <div className="mx-auto max-w-[1280px] px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 mb-2">
                  BRS Interface Analysis, Architecture & Guidance Centre
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl">
                  Documentation of identified usability challenges in legacy business registration
                  portals and the system architecture implemented in this prototype.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setDocTab('analysis')}
                  className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    docTab === 'analysis'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  BRS Problem Analysis
                </button>
                <button
                  type="button"
                  onClick={() => setDocTab('architecture')}
                  className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    docTab === 'architecture'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  SRS & Database ERD
                </button>
                <button
                  type="button"
                  onClick={() => setDocTab('faq')}
                  className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    docTab === 'faq'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Guidance FAQ
                </button>
              </div>
            </div>

            {docTab === 'analysis' && (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5">Identified Legacy BRS Challenge</th>
                      <th className="px-5 py-3.5">BizRegister Kenya Implemented Solution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {BRS_COMPARISON_ROWS.map((row) => (
                      <tr key={row.problem} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-slate-800">{row.problem}</td>
                        <td className="px-5 py-3.5 text-slate-600">{row.solution}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {docTab === 'architecture' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-xl border border-slate-200 p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    01. Application Stack
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    React 19 + Tailwind CSS frontend communicating over REST APIs with a Node.js
                    Express server, Drizzle ORM, and PostgreSQL relational database.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    02. Relational Schema (8 Tables)
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed font-mono text-xs">
                    users · name_reservations · applications · directors_shareholders · documents ·
                    application_timeline · notifications · system_configs
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    03. RBAC & Security Controls
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Signed JWT verification via Firebase Authentication, strict server-side role
                    enforcement (Applicant, Officer, Admin), and file magic-byte inspection.
                  </p>
                </div>
              </div>
            )}

            {docTab === 'faq' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {GUIDANCE_FAQS.map((item) => (
                  <div key={item.q} className="rounded-xl border border-slate-200 p-6">
                    <div className="flex items-start gap-2.5 mb-2">
                      <HelpCircle className="h-4 w-4 text-emerald-700 mt-1 shrink-0" />
                      <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed pl-6.5">{item.a}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-[1280px] flex-col md:flex-row items-start md:items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <div>
            <p className="font-semibold text-slate-800">BizRegister Kenya</p>
            <p className="mt-1">
              Academic Prototype inspired by Kenya&apos;s Business Registration Service. Not
              connected to live government BRS or eCitizen databases.
            </p>
          </div>
          <p className="whitespace-nowrap">© 2026 BizRegister Kenya Project</p>
        </div>
      </footer>
    </div>
  );
}
