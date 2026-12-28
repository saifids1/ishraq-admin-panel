import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    BriefcaseBusiness,
    MapPin,
    RefreshCw,
    Search as SearchIcon,
} from "lucide-react";
import dayjs from "dayjs";

import { getAllJDByAdmin } from "../../../api/Services/jdfornonregistercompanyApi";
import {
    getAppliedJdIds,
    applyRegisteredJd,
} from "../../../api/Services/jdApplicationApi";
import { getCurrentUserId } from "../../../utils/authUtils";

import { useStatusToast } from "../../../components/common/StatusModalProvider";
import { downloadExcel } from "../../../utils/exportToExcel";
import ExportExcelButton from "../../../components/common/ExportExcelButton";

/* ------------------------------ CONSTANTS ------------------------------ */

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100];
const TABLE_MIN_WIDTH = 1180;
const PAGE_WINDOW = 5;
const PROFILE_PATH = "/jobseeker/profile"; // adjust to your profile route

const TABLE_COLUMNS = [
    { key: "srNo", label: "Sr.No", width: "70px" },
    { key: "jobId", label: "Job Requirement Id", width: "190px" },
    { key: "location", label: "Location", width: "150px" },
    { key: "instituteType", label: "Job Type", width: "230px" },
    { key: "jobRole", label: "Job Role", width: "150px" },
    { key: "jobCategory", label: "Job Category", width: "180px" },
    { key: "status", label: "Status", width: "120px" },
    { key: "actions", label: "Action", width: "130px" },
];

const TABLE_COL_COUNT = TABLE_COLUMNS.length;

const STYLES = {
    pageBtn:
        "grid h-8 min-w-8 cursor-pointer place-items-center rounded-lg px-2.5 text-[13px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c6b8a]",
    navBtn:
        "border border-[#dce3eb] bg-white text-[#34445a] hover:border-[#2c6b8a] hover:bg-[#e8f1f6] hover:text-[#2c6b8a] disabled:cursor-not-allowed disabled:border-[#e2e8ee] disabled:text-[#b8c4d3] disabled:hover:bg-white disabled:hover:text-[#b8c4d3]",
    td: "border-t border-[#e2e8ee] px-3.5 py-2.5 text-[15px] text-slate-900",
    th: "whitespace-nowrap bg-gradient-to-r from-[#2c6b8a] to-[#3b86a6] px-4 py-1.5 text-center text-[15px] font-semibold tracking-wide text-white shadow-[0_3px_6px_-3px_rgba(30,43,54,0.45)]",
    stickyActionsHead:
        "sticky right-0 z-30 whitespace-nowrap bg-gradient-to-r from-[#2c6b8a] to-[#3b86a6] px-4 py-1.5 text-center text-[15px] font-semibold tracking-wide text-white shadow-[-8px_0_12px_-8px_rgba(30,43,54,0.25)]",
    stickyActionsCell:
        "sticky right-0 z-20 bg-white shadow-[-8px_0_12px_-8px_rgba(30,43,54,0.15)] group-even:bg-[#f9fbfc] group-hover:bg-[#e8f1f6]",
    refreshBtn:
        "group inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#c9d5dd] bg-white px-3 text-[13px] font-semibold text-[#34445a] shadow-sm transition hover:-translate-y-0.5 hover:border-[#2c6b8a] hover:bg-[#e8f1f6] hover:text-[#2c6b8a] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c6b8a] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0",
    applyBtn:
        "mx-auto inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-gradient-to-br from-[#2c6b8a] to-[#3b86a6] px-3 text-[13px] font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c6b8a] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0",
    appliedBtn:
        "mx-auto inline-flex h-8 cursor-not-allowed items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 text-[13px] font-semibold text-white shadow-sm",
};

/* ------------------------------ HELPERS ------------------------------ */

const hasValue = (value) =>
    value !== undefined && value !== null && String(value).trim() !== "";

const toId = (value) => {
    const n = Number(value);
    return hasValue(value) && Number.isFinite(n) ? n : null;
};

const isTrue = (value) =>
    value === true ||
    value === 1 ||
    String(value).toLowerCase() === "true" ||
    String(value) === "1";

const normalizeKeys = (item) =>
    Object.fromEntries(
        Object.entries(item ?? {}).map(([key, value]) => [
            key.toLowerCase(),
            value,
        ]),
    );

/* Returns the first non-empty value among the candidate keys (case-insensitive). */
const pick = (row, ...keys) => {
    for (const key of keys) {
        const value = row[key.toLowerCase()];
        if (hasValue(value)) return value;
    }
    return undefined;
};

/* Converts the HTML description to plain text (no scripts are executed). */
const htmlToText = (html) => {
    if (!hasValue(html)) return "";
    const doc = new DOMParser().parseFromString(String(html), "text/html");
    return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
};

/* Trims fractional seconds beyond milliseconds so dayjs can parse the value. */
const formatDate = (value) => {
    if (!hasValue(value)) return "-";
    const date = dayjs(String(value).slice(0, 23));
    return date.isValid() ? date.format("DD-MM-YYYY") : "-";
};

const getErrorMessage = (err, fallback) =>
    err?.response?.data?.message ||
    err?.response?.data?.Message ||
    err?.message ||
    fallback;

const isFailedResponse = (response) =>
    response?.success === false ||
    response?.Success === false ||
    response?.data?.success === false ||
    response?.data?.Success === false;

const getResponseMessage = (response) =>
    response?.message ||
    response?.Message ||
    response?.data?.message ||
    response?.data?.Message ||
    "Unable to load jobs.";

/* Finds the array of job records regardless of the wrapper shape. */
const extractRows = (response) => {
    const candidates = [
        response,
        response?.data,
        response?.data?.data,
        response?.data?.Data,
        response?.Data,
    ];
    return candidates.find(Array.isArray) ?? [];
};

/* getAppliedJdIds returns the array directly, e.g. [3, 5, 9]. */
const extractAppliedIds = (response) => {
    const list = Array.isArray(response) ? response : response?.data;
    return Array.isArray(list) ? list.map(Number).filter(Number.isFinite) : [];
};

const normalizeJob = (item) => {
    const row = normalizeKeys(item);

    return {
        id: pick(row, "id"),
        jobId: pick(row, "jdbA_Id") ?? "-",
        location: pick(row, "jdbA_Location") ?? "-",
        instituteType: pick(row, "instituteTypeName") ?? "-",
        jobRole: pick(row, "roleName") ?? "-",
        jobCategory: pick(row, "categoryName") ?? "-",
        description: htmlToText(pick(row, "description")),
        applicants: Number(pick(row, "applicantCount")) || 0,
        createdAt: pick(row, "createdAt"),
        createdBy: pick(row, "createdByName") ?? "-",
        updatedAt: pick(row, "updatedAt"),
        updatedBy: pick(row, "updatedByName") ?? "-",
        isActive: isTrue(pick(row, "isActive")),
    };
};

const SEARCH_FIELDS = [
    "jobId",
    "location",
    "instituteType",
    "jobRole",
    "jobCategory",
    "description",
    "createdBy",
];

const matchesJobSearch = (job, search) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;

    return SEARCH_FIELDS.some((field) => {
        const value = job[field];
        return hasValue(value) && String(value).toLowerCase().includes(query);
    });
};

/* ------------------------------ COMPONENT ------------------------------ */

const JobsForYouAdmin = () => {
    const navigate = useNavigate();

    const [jobs, setJobs] = useState([]);
    const [appliedIds, setAppliedIds] = useState(() => new Set());
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [profileNotice, setProfileNotice] = useState("");
    const [applyingId, setApplyingId] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [exporting, setExporting] = useState(false);
    const [toast, setToast] = useStatusToast();

    const headerScrollRef = useRef(null);

    useEffect(() => {
        if (!toast) return undefined;
        const t = setTimeout(() => setToast(null), 2800);
        return () => clearTimeout(t);
    }, [toast, setToast]);

    /* --------------------------- LOAD JOBS + APPLIED IDS --------------------------- */

    useEffect(() => {
        let cancelled = false;

        const run = async () => {
            setLoading(true);
            setError("");

            try {
                const jobseekerId = toId(getCurrentUserId());
                if (jobseekerId === null) {
                    throw new Error("Your session has expired. Please log in again.");
                }

                const [jobsResponse, appliedResponse] = await Promise.all([
                    getAllJDByAdmin(),
                    getAppliedJdIds(jobseekerId),
                ]);

                if (isFailedResponse(jobsResponse)) {
                    throw new Error(getResponseMessage(jobsResponse));
                }

                const rows = extractRows(jobsResponse).map(normalizeJob);
                const ids = extractAppliedIds(appliedResponse);

                if (!cancelled) {
                    setJobs(rows);
                    setAppliedIds(new Set(ids));
                }
            } catch (err) {
                if (!cancelled) {
                    setJobs([]);
                    setAppliedIds(new Set());
                    setError(getErrorMessage(err, "Failed to load jobs."));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        run();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    /* --------------------------- SEARCH + PAGINATION --------------------------- */

    const filteredJobs = useMemo(
        () => jobs.filter((job) => matchesJobSearch(job, search)),
        [jobs, search],
    );

    const totalRecords = filteredJobs.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const currentPage = Math.min(page, totalPages);
    const start = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalRecords);

    const pagedJobs = useMemo(
        () =>
            filteredJobs.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        [filteredJobs, currentPage, pageSize],
    );

    const pageNumbers = useMemo(() => {
        const from = Math.max(
            1,
            Math.min(
                currentPage - Math.floor(PAGE_WINDOW / 2),
                totalPages - PAGE_WINDOW + 1,
            ),
        );
        const to = Math.min(totalPages, from + PAGE_WINDOW - 1);
        return Array.from({ length: to - from + 1 }, (_, i) => from + i);
    }, [currentPage, totalPages]);

    const handleSearchChange = (e) => {
        setSearch(e.target.value);
        setPage(1);
    };

    const handlePageSizeChange = (e) => {
        setPageSize(Number(e.target.value));
        setPage(1);
    };

    const refresh = () => {
        setPage(1);
        setProfileNotice("");
        setReloadKey((value) => value + 1);
    };

    /* --------------------------- APPLY (registered jobseeker) --------------------------- */

    const markApplied = (jobId) => {
        setAppliedIds((prev) => new Set(prev).add(Number(jobId)));
    };

    const handleApply = async (job) => {
        const jobseekerId = toId(getCurrentUserId());

        if (jobseekerId === null) {
            setToast({
                id: Date.now(),
                tone: "err",
                msg: "Your session has expired. Please log in again.",
            });
            return;
        }

        setApplyingId(job.id);
        setProfileNotice("");

        try {
            await applyRegisteredJd({
                jdByAdminId: Number(job.id),
                jobseekerId,
            });

            // 201 Created
            markApplied(job.id);
            setToast({
                id: Date.now(),
                tone: "ok",
                msg: `Applied for ${job.jobRole} successfully.`,
            });
        } catch (err) {
            const status = err?.response?.status;
            const body = err?.response?.data ?? {};

            if (status === 409) {
                // Already applied: mark the card and show the date from application.createdAt
                markApplied(job.id);

                const appliedOn = formatDate(
                    body?.application?.createdAt ?? body?.Application?.CreatedAt,
                );

                setToast({
                    id: Date.now(),
                    tone: "warn",
                    msg:
                        appliedOn === "-"
                            ? "You have already applied for this job."
                            : `You have already applied for this job on ${appliedOn}.`,
                });
            } else if (status === 400) {
                // Profile incomplete, CV missing, or JD closed
                setProfileNotice(
                    getErrorMessage(
                        err,
                        "Your profile is incomplete or this job is closed.",
                    ),
                );
            } else {
                setToast({
                    id: Date.now(),
                    tone: "err",
                    msg: getErrorMessage(err, "Unable to apply for this job."),
                });
            }
        } finally {
            setApplyingId(null);
        }
    };

    /* --------------------------- EXPORT TO EXCEL --------------------------- */

    const handleExportExcel = () => {
        if (exporting || loading) return;

        if (filteredJobs.length === 0) {
            setToast({ id: Date.now(), tone: "warn", msg: "No jobs to export." });
            return;
        }

        setExporting(true);

        try {
            const rows = filteredJobs.map((job) => ({
                jobId: job.jobId ?? "",
                location: job.location ?? "",
                instituteType: job.instituteType ?? "",
                jobRole: job.jobRole ?? "",
                jobCategory: job.jobCategory ?? "",
                description: job.description ?? "",
                applicants: job.applicants ?? 0,
                createdAt: formatDate(job.createdAt),
                createdBy: job.createdBy ?? "",
                updatedAt: formatDate(job.updatedAt),
                updatedBy: job.updatedBy ?? "",
                status: job.isActive ? "Active" : "Inactive",
            }));

            downloadExcel({
                columns: [
                    { header: "Sr.No", key: "__index", width: 8 },
                    { header: "Job Requirement Id", key: "jobId", width: 22 },
                    { header: "Location", key: "location", width: 20 },
                    { header: "Job Type", key: "instituteType", width: 36 },
                    { header: "Job Role", key: "jobRole", width: 22 },
                    { header: "Job Category", key: "jobCategory", width: 26 },
                    { header: "Description", key: "description", width: 50 },
                    { header: "Applicants", key: "applicants", width: 14 },
                    { header: "Created On", key: "createdAt", width: 14 },
                    { header: "Created By", key: "createdBy", width: 26 },
                    { header: "Updated On", key: "updatedAt", width: 14 },
                    { header: "Updated By", key: "updatedBy", width: 26 },
                    { header: "Status", key: "status", width: 12 },
                ],
                rows,
                sheetName: "Jobs Posted By Admin",
                fileName: `admin-jobs${search.trim() ? "-filtered" : ""}`,
            });

            setToast({
                id: Date.now(),
                tone: "ok",
                msg: `Exported ${rows.length} job${rows.length === 1 ? "" : "s"} successfully.`,
            });
        } catch (err) {
            setToast({
                id: Date.now(),
                tone: "err",
                msg: getErrorMessage(err, "Unable to export jobs."),
            });
        } finally {
            setExporting(false);
        }
    };

    /* --------------------------- RENDER --------------------------- */

    return (
        <div className="mx-auto max-w-[1500px] rounded-[14px] border border-[#e2e8ee] bg-white lg:p-4 p-2 text-[#1e2b36] shadow-[0_1px_2px_rgba(30,43,54,0.05),0_12px_28px_-16px_rgba(44,107,138,0.35)] sm:px-5">
            {/* HEADER */}
            <div className="mb-2 flex flex-col items-start justify-between gap-3 xl:flex-row xl:items-center">
                <h1 className="m-0 text-[22px] font-extrabold tracking-tight text-[#2c6b8a] sm:text-[26px]">
                    Jobs Posted By Admin
                </h1>

                <div className="flex w-full flex-wrap items-center gap-2.5 xl:w-auto">
                    <div className="relative min-w-[280px] flex-1 xl:flex-none">
                        <SearchIcon
                            size={15}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa5b1]"
                        />
                        <input
                            type="search"
                            aria-label="Search jobs"
                            placeholder="Search by job ID, type, role, category or location"
                            value={search}
                            onChange={handleSearchChange}
                            className="h-9 w-full rounded-lg border border-[#c9d5dd] bg-[#f9fbfc] pl-9 pr-3 text-[13px] text-[#1e2b36] outline-none transition placeholder:text-[#9aa5b1] hover:border-[#2c6b8a] hover:bg-white focus:border-[#2c6b8a] focus:bg-white focus:ring-2 focus:ring-[#2c6b8a]/30"
                        />
                    </div>

                    <button
                        type="button"
                        title="Refresh table"
                        aria-label="Refresh table"
                        onClick={refresh}
                        disabled={loading}
                        className={STYLES.refreshBtn}
                    >
                        <RefreshCw
                            size={15}
                            strokeWidth={2.2}
                            className={`transition-transform duration-500 ${loading ? "animate-spin" : "group-hover:rotate-90"
                                }`}
                        />
                        <span className="hidden sm:inline">
                            {loading ? "Refreshing..." : "Refresh"}
                        </span>
                    </button>

                    <ExportExcelButton
                        onClick={handleExportExcel}
                        exporting={exporting}
                        disabled={loading}
                    />
                </div>
            </div>

            <div
                aria-hidden="true"
                className="my-3.5 h-px bg-gradient-to-r from-[#2c6b8a]/45 via-[#e2e8ee] to-transparent"
            />

            {/* ERROR */}
            {error && (
                <div
                    role="alert"
                    className="mb-3 flex flex-col gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between"
                >
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={refresh}
                        className="font-semibold underline"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* PROFILE NOTICE (400 from apply) */}
            {profileNotice && (
                <div
                    role="alert"
                    className="mb-3 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between"
                >
                    <span>{profileNotice}</span>
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate(PROFILE_PATH)}
                            className="font-semibold underline"
                        >
                            Go to profile
                        </button>
                        <button
                            type="button"
                            onClick={() => setProfileNotice("")}
                            className="font-semibold text-amber-700 underline"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* TABLE */}
            <div className="mt-4 h-[470px] overflow-hidden rounded-lg border border-[#cbe1f4]">
                <div className="flex h-full flex-col">
                    {/* TABLE HEADER */}
                    <div ref={headerScrollRef} className="shrink-0 overflow-hidden">
                        <table
                            className="w-full table-fixed border-collapse text-[15px]"
                            style={{ minWidth: `${TABLE_MIN_WIDTH}px` }}
                        >
                            <colgroup>
                                {TABLE_COLUMNS.map((column) => (
                                    <col key={column.key} style={{ width: column.width }} />
                                ))}
                            </colgroup>
                            <thead>
                                <tr>
                                    {TABLE_COLUMNS.map((column) => (
                                        <th
                                            key={column.key}
                                            scope="col"
                                            className={
                                                column.key === "actions"
                                                    ? STYLES.stickyActionsHead
                                                    : STYLES.th
                                            }
                                        >
                                            {column.label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                        </table>
                    </div>

                    {/* TABLE BODY */}
                    <div
                        className="common-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-auto"
                        style={{ scrollbarGutter: "stable" }}
                        onScroll={(e) => {
                            if (headerScrollRef.current) {
                                headerScrollRef.current.scrollLeft = e.currentTarget.scrollLeft;
                            }
                        }}
                        aria-busy={loading}
                    >
                        <table
                            className="w-full table-fixed border-collapse text-[15px]"
                            style={{ minWidth: `${TABLE_MIN_WIDTH}px` }}
                        >
                            <colgroup>
                                {TABLE_COLUMNS.map((column) => (
                                    <col key={column.key} style={{ width: column.width }} />
                                ))}
                            </colgroup>

                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td
                                            colSpan={TABLE_COL_COUNT}
                                            className="px-4 py-12 text-center"
                                        >
                                            <div className="flex flex-col items-center">
                                                <span
                                                    aria-hidden="true"
                                                    className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#e8f1f6] border-t-[#2c6b8a]"
                                                />
                                                <p className="mt-3 text-[15px] text-[#6b7a88]">
                                                    Loading jobs...
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : pagedJobs.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={TABLE_COL_COUNT}
                                            className="border-t border-[#e2e8ee] px-4 py-12 text-center"
                                        >
                                            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#e8f1f6] text-[#2c6b8a] shadow-[0_0_0_6px_rgba(232,241,246,0.6)]">
                                                <BriefcaseBusiness size={22} />
                                            </div>
                                            <p className="mt-3 text-[15px] text-[#1e2b36]">
                                                {search.trim()
                                                    ? "No jobs match your search"
                                                    : "No jobs posted yet"}
                                            </p>
                                            <p className="mt-1 text-[13px] text-[#60738a]">
                                                {search.trim()
                                                    ? "Try a different keyword."
                                                    : "Jobs posted by admin will appear here."}
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    pagedJobs.map((job, index) => {
                                        const isApplied = appliedIds.has(Number(job.id));
                                        const isApplying = applyingId === job.id;

                                        return (
                                            <tr
                                                key={job.id ?? `${job.jobId}-${index}`}
                                                style={{
                                                    animationDelay: `${Math.min(index, 12) * 35}ms`,
                                                }}
                                                className="js-row group transition-colors even:bg-[#f9fbfc] hover:bg-[#e8f1f6]"
                                            >
                                                <td className={`${STYLES.td} tabular-nums text-center`}>
                                                    {start + index}
                                                </td>

                                                <td className={`${STYLES.td} tabular-nums text-center`}>
                                                    {job.jobId}
                                                </td>

                                                <td className={STYLES.td}>
                                                    <div className="flex items-center gap-1.5 truncate text-[14px] text-black">
                                                        <MapPin size={12} className="shrink-0" />
                                                        <span className="truncate">{job.location}</span>
                                                    </div>
                                                </td>

                                                <td className={`${STYLES.td} whitespace-nowrap`}>
                                                    <div className="w-full min-w-0 truncate">
                                                        {job.instituteType}
                                                    </div>
                                                </td>

                                                <td className={`${STYLES.td} whitespace-nowrap`}>
                                                    <div className="w-full min-w-0 truncate">
                                                        {job.jobRole}
                                                    </div>
                                                </td>

                                                <td
                                                    className={`${STYLES.td} whitespace-nowrap text-center`}
                                                >
                                                    <span
                                                        className="inline-flex max-w-full items-center rounded-md bg-orange-600 px-2.5 py-1 text-[13px] font-medium text-white ring-1 ring-inset ring-orange-700 shadow-sm"
                                                        title={job.jobCategory}
                                                    >
                                                        <span className="truncate">{job.jobCategory}</span>
                                                    </span>
                                                </td>

                                                <td className={`${STYLES.td} text-center`}>
                                                    {job.isActive ? (
                                                        <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-emerald-100 px-3 py-1 text-[13px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-300">
                                                            Active
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-rose-100 px-3 py-1 text-[13px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-300">
                                                            Inactive
                                                        </span>
                                                    )}
                                                </td>

                                                <td
                                                    className={`${STYLES.td} ${STYLES.stickyActionsCell} text-center`}
                                                >
                                                    {isApplied ? (
                                                        <button
                                                            type="button"
                                                            disabled
                                                            title="You have already applied"
                                                            aria-label={`Applied to ${job.jobRole}`}
                                                            className={STYLES.appliedBtn}
                                                        >
                                                            Applied
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleApply(job)}
                                                            disabled={!job.id || !job.isActive || applyingId !== null}
                                                            title={
                                                                !job.isActive
                                                                    ? "This job is closed"
                                                                    : `Apply for ${job.jobRole}`
                                                            }
                                                            aria-label={`Apply for ${job.jobRole}`}
                                                            className={STYLES.applyBtn}
                                                        >
                                                            {isApplying ? "Applying..." : "Apply"}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* PAGINATION */}
            <div className="mt-3.5 flex flex-col gap-3 border-t border-[#e2e8ee] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3.5 text-[13px] text-[#60738a]">
                    <span>
                        Showing{" "}
                        <strong className="font-semibold text-[#53677f]">{start}</strong> to{" "}
                        <strong className="font-semibold text-[#53677f]">{end}</strong> of{" "}
                        <strong className="font-semibold text-[#53677f]">
                            {totalRecords}
                        </strong>{" "}
                        entries
                    </span>

                    <label className="flex items-center gap-1.5">
                        <span>Show:</span>
                        <select
                            value={pageSize}
                            onChange={handlePageSizeChange}
                            disabled={loading}
                            className="h-8 cursor-pointer rounded-lg border border-[#dce3eb] bg-white px-2 text-[13px] text-[#34445a] hover:border-[#2c6b8a] focus:border-[#2c6b8a] focus:outline-none focus:ring-2 focus:ring-[#2c6b8a]/30 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {DEFAULT_PAGE_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <nav
                    aria-label="Admin jobs pagination"
                    className="flex flex-wrap items-center gap-1"
                >
                    <button
                        type="button"
                        onClick={() => setPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage <= 1 || loading}
                        className={`${STYLES.pageBtn} ${STYLES.navBtn}`}
                    >
                        Previous
                    </button>

                    {pageNumbers.map((number) => (
                        <button
                            key={number}
                            type="button"
                            onClick={() => setPage(number)}
                            disabled={loading}
                            aria-current={number === currentPage ? "page" : undefined}
                            className={`${STYLES.pageBtn} ${number === currentPage
                                    ? "bg-gradient-to-br from-[#2c6b8a] to-[#3b86a6] font-semibold text-white shadow-[0_2px_6px_rgba(44,107,138,0.45)] ring-2 ring-[#2c6b8a]/25"
                                    : "border border-[#dce3eb] bg-white text-[#34445a] hover:border-[#2c6b8a] hover:bg-[#e8f1f6] hover:text-[#2c6b8a]"
                                } disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                            {number}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage >= totalPages || loading}
                        className={`${STYLES.pageBtn} ${STYLES.navBtn}`}
                    >
                        Next
                    </button>
                </nav>
            </div>

            {toast && (
                <div
                    key={toast.id}
                    role="status"
                    aria-live="polite"
                    className="js-toast fixed bottom-3 left-3 right-3 z-[60] flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#1e2b36] px-4 py-3 text-[14px] font-medium text-white shadow-2xl sm:bottom-5 sm:left-auto sm:right-5 sm:text-[15px]"
                >
                    <span
                        className={`grid h-5 w-5 place-items-center rounded-full ${toast.tone === "ok"
                                ? "bg-emerald-500"
                                : toast.tone === "warn"
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                            }`}
                    >
                        ✓
                    </span>
                    {toast.msg}
                </div>
            )}
        </div>
    );
};

export default JobsForYouAdmin;