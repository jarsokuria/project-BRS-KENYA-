import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Save,
  Settings,
  Users,
} from 'lucide-react';
import { apiFetch, formatDate, formatKes } from '../lib/api.ts';
import { SystemConfig, UserRole } from '../types.ts';

export type AdminSection = 'monitoring' | 'users' | 'configs';

interface AdminPortalProps {
  activeSection: AdminSection;
}

interface AdminOverviewData {
  totals: {
    users: number;
    officers: number;
    applications: number;
    approved: number;
    totalRevenueKes: number;
  };
  statusBreakdown: Record<string, number>;
  entityBreakdown: Record<string, number>;
  countyBreakdown: Record<string, number>;
  users: Array<{
    id: number;
    uid: string;
    email: string;
    fullName: string;
    role: UserRole;
    county: string;
    phone: string;
    createdAt: string;
  }>;
  configs: SystemConfig[];
  applicationsForReport: Array<{
    trackingNumber: string;
    businessName: string;
    entityType: string;
    county: string;
    feeAmountKes: number;
    status: string;
    certificateNumber: string;
    createdAt: string;
  }>;
}

function csvSafeCell(value: string | number): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function AdminPortal({ activeSection }: AdminPortalProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [configDrafts, setConfigDrafts] = useState<Record<string, string>>({});

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview');
      setData(res);
      const map: Record<string, string> = {};
      for (const cfg of res.configs) {
        map[cfg.configKey] = cfg.configValue;
      }
      setConfigDrafts(map);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleRoleChange = async (userId: number, newRole: UserRole) => {
    setErrorBanner('');
    setSuccessBanner('');
    try {
      await apiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: newRole }),
      });
      setSuccessBanner('User role permissions updated.');
      await loadAdmin();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update user role.');
    }
  };

  const handleSaveConfig = async (configKey: string) => {
    setErrorBanner('');
    setSuccessBanner('');
    try {
      await apiFetch('/api/admin/configs', {
        method: 'PUT',
        body: JSON.stringify({ configKey, configValue: configDrafts[configKey] }),
      });
      setSuccessBanner(`Configuration "${configKey}" updated.`);
      await loadAdmin();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Configuration update failed.');
    }
  };

  const handleDownloadCsv = () => {
    if (!data) return;
    const headers = [
      'Tracking Number',
      'Business Name',
      'Entity Type',
      'County',
      'Statutory Fee (KES)',
      'Status',
      'Certificate Number',
      'Created Date',
    ];
    const rows = data.applicationsForReport.map((row) =>
      [
        csvSafeCell(row.trackingNumber),
        csvSafeCell(row.businessName),
        csvSafeCell(row.entityType),
        csvSafeCell(row.county),
        csvSafeCell(row.feeAmountKes),
        csvSafeCell(row.status),
        csvSafeCell(row.certificateNumber),
        csvSafeCell(formatDate(row.createdAt)),
      ].join(',')
    );
    const csv = [headers.map(csvSafeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bizregister-kenya-applications-report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-slate-200 animate-pulse" />
        <div className="h-64 rounded-xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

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

      {activeSection === 'monitoring' && data && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Registry Monitoring & Statutory Reports
              </h2>
              <p className="text-xs text-slate-500">
                Real-time application throughput, entity distribution, and exportable registry audit
                reports.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV Report</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Registered Users</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{data.totals.users}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Active Officers</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {data.totals.officers}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Total Filings</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {data.totals.applications}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500 mb-1">Approved Entities</p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                {data.totals.approved}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 col-span-2 lg:col-span-1">
              <p className="text-xs text-slate-500 mb-1">Statutory Revenue</p>
              <p className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                {formatKes(data.totals.totalRevenueKes)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Applications by Status</h3>
              <dl className="space-y-2.5 text-xs">
                {Object.entries(data.statusBreakdown).map(([status, val]) => (
                  <div key={status} className="flex items-center justify-between">
                    <dt className="capitalize text-slate-600">{status.replace(/_/g, ' ')}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Entity Type Breakdown</h3>
              <dl className="space-y-2.5 text-xs">
                {Object.entries(data.entityBreakdown).map(([entity, val]) => (
                  <div key={entity} className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 truncate">{entity}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">County Distribution</h3>
              <dl className="space-y-2.5 text-xs">
                {Object.entries(data.countyBreakdown).map(([county, val]) => (
                  <div key={county} className="flex items-center justify-between">
                    <dt className="text-slate-600">{county}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'users' && data && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">
                User & Government Officer Access Control
              </h2>
            </div>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter users by name or email..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">User Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">County</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.users
                  .filter((u) => {
                    const q = userSearch.trim().toLowerCase();
                    return (
                      !q ||
                      u.email.toLowerCase().includes(q) ||
                      u.fullName.toLowerCase().includes(q)
                    );
                  })
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {u.fullName || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">{u.county || '—'}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                        >
                          <option value="applicant">Applicant</option>
                          <option value="officer">Government Officer</option>
                          <option value="admin">System Administrator</option>
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'configs' && data && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
            <Settings className="h-4 w-4 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              System Statutory Fee & Policy Configuration
            </h2>
          </div>

          <div className="divide-y divide-slate-200">
            {data.configs.map((cfg) => (
              <div
                key={cfg.configKey}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-900">{cfg.configKey}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{cfg.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    aria-label={cfg.configKey}
                    value={configDrafts[cfg.configKey] ?? cfg.configValue}
                    onChange={(e) =>
                      setConfigDrafts((prev) => ({
                        ...prev,
                        [cfg.configKey]: e.target.value,
                      }))
                    }
                    className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveConfig(cfg.configKey)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
