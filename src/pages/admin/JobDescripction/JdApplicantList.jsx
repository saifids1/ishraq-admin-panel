import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronsLeft, ExternalLink, Inbox, RefreshCw } from "lucide-react";

import {
  getApplicantsByJd,
  getResumeUrl,
} from "../../../api/Services/jdApplicationApi";

const API_BASE_URL = "https://ishraqhr-api.ishraqhr.com";

const buildResumeUrl = (resumePath) => {
  if (!resumePath) return null;
  const path = resumePath.replace(/^\/+/, "");
  return `${API_BASE_URL}/${encodeURI(path)}`;
};

const COLUMNS = [
  { key: "srNo", width: "70px" },
  { key: "code", width: "210px" },
  { key: "name", width: "200px" },
  { key: "phone", width: "150px" },
  { key: "email", width: "240px" },
  { key: "registered", width: "130px" },
  { key: "appliedOn", width: "180px" },
  { key: "resume", width: "120px" },
];

const thClass =
  "whitespace-nowrap bg-gradient-to-r from-[#2c6b8a] to-[#3b86a6] px-3 py-2 text-left text-[13px] font-semibold text-white";
const tdClass =
  "border-t border-[#e2e8ee] px-3 py-2.5 text-[14px] text-slate-900";

export default function JdApplicantList() {
  const { jdId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Passed from the JD list via navigate state (optional)
  const jdInfo = location.state || {};

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getApplicantsByJd(jdId);
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setRows([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [jdId]);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const jdCode = jdInfo.jdCode || rows[0]?.jdCode || `JD #${jdId}`;
  const roleName = jdInfo.roleName || rows[0]?.jdRoleName || "";

  return (
    <div className="w-full min-w-0">
      <div className="mx-auto w-full max-w-[1400px] rounded-[14px] border border-[#e2e8ee] bg-white p-2.5 shadow-sm sm:p-4 lg:px-5">
        {/* HEADER */}
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              title="Back"
              aria-label="Back"
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl bg-[#2f6b8a] text-white transition hover:bg-[#25566f]"
            >
              <ChevronsLeft size={18} strokeWidth={2} />
            </button>

            <div>
              <h1 className="m-0 text-[22px] font-extrabold tracking-tight text-[#2c6b8a] sm:text-[24px]">
                Applicants
              </h1>
              <p className="text-[13px] text-[#60738a]">
                {jdCode}
                {roleName && <> · {roleName}</>}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchApplicants}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c9d5dd] bg-white px-3 text-[13px] font-semibold text-[#34445a] shadow-sm transition hover:border-[#2c6b8a] hover:bg-[#e8f1f6] hover:text-[#2c6b8a] disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="my-3.5 h-px bg-gradient-to-r from-[#2c6b8a]/45 via-[#e2e8ee] to-transparent" />

        {/* ERROR */}
        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* TABLE */}
        <div className="overflow-auto rounded-lg border border-[#cbe1f4]">
          <table className="w-full min-w-[1500px] table-fixed border-collapse">
            <colgroup>
              {COLUMNS.map((c) => (
                <col key={c.key} style={{ width: c.width }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th className={thClass}>Sr.No</th>
                <th className={thClass}>Applicant ID</th>
                <th className={thClass}>Full Name</th>
                <th className={thClass}>Phone</th>
                <th className={thClass}>Email</th>
                <th className={thClass}>Registered</th>
                <th className={thClass}>Applied On</th>
                <th className={thClass}>Resume</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className="px-4 py-12 text-center"
                  >
                    <span className="inline-block h-9 w-9 animate-spin rounded-full border-[3px] border-[#e8f1f6] border-t-[#2c6b8a]" />
                    <p className="mt-3 text-sm text-[#6b7a88]">
                      Loading applicants...
                    </p>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className="px-4 py-12 text-center"
                  >
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#e8f1f6] text-[#2c6b8a]">
                      <Inbox size={22} />
                    </div>
                    <p className="mt-3 text-sm text-[#1e2b36]">
                      No applicants for this job yet
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id}
                    className="transition-colors even:bg-[#f9fbfc] hover:bg-[#e8f1f6]"
                  >
                    <td className={`${tdClass} tabular-nums`}>{index + 1}</td>
                    <td
                      className={`${tdClass} whitespace-nowrap font-semibold text-[#2c6b8a]`}
                    >
                      {row.code}
                    </td>
                    <td className={`${tdClass} truncate`}>{row.fullName}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>
                      {row.phone}
                    </td>
                    <td className={`${tdClass} truncate`}>{row.email}</td>
                    <td className={tdClass}>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold ring-1 ring-inset ${
                          row.isRegistered
                            ? "bg-emerald-100 text-emerald-700 ring-emerald-300"
                            : "bg-slate-100 text-slate-700 ring-slate-300"
                        }`}
                      >
                        {String(row.isRegistered).charAt(0).toUpperCase() +
                          String(row.isRegistered).slice(1)}
                      </span>
                    </td>
                    <td className={`${tdClass} whitespace-nowrap`}>
                      {row.createdAt
                        ? new Date(row.createdAt).toLocaleString()
                        : "-"}
                    </td>
                    {/* <td className={tdClass}>
                      <a
                        href={getResumeUrl(row.resumePath)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#138a8a] hover:underline"
                      >
                        View <ExternalLink size={14} />
                      </a>
                    </td> */}
                    <td className={tdClass}>
                      {row.isRegistered && row.jobseekerId ? (
                        <Link
                          to={`/admin/jobseekers/${row.jobseekerId}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#138a8a] hover:underline"
                        >
                          View Profile <ExternalLink size={14} />
                        </Link>
                      ) : buildResumeUrl(row.resumePath) ? (
                        <a
                          href={buildResumeUrl(row.resumePath)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#138a8a] hover:underline"
                        >
                          View CV <ExternalLink size={14} />
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[13px] text-[#60738a]">
          Total applicants:{" "}
          <strong className="text-[#53677f]">{rows.length}</strong>
        </p>
      </div>
    </div>
  );
}
