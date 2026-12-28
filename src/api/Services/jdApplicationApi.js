import axiosInstance from "../axiosInstance";

const API_BASE =
    //   process.env.REACT_APP_API_BASE_URL ||
    // "https://ishraqhr-api.ishraqhr.com/api";
"https://localhost:7023/api";

const DOCUMENT_BASE =
    //   process.env.REACT_APP_DOCUMENT_BASE_URL ||
    "https://ishraqhr-api.ishraqhr.com";
// "https://localhost:7023";

/* ------------------------- ADMIN (existing) ------------------------- */

export async function getApplicantsByJd(jdByAdminId) {
    const res = await fetch(
        `${API_BASE}/JdApplication/by-jd/${jdByAdminId}`,
        // If your admin APIs send a token, add it here:
        // { headers: { Authorization: `Bearer ${token}` } }
    );

    const data = await res.json().catch(() => []);

    if (!res.ok) {
        throw new Error(data?.message || "Unable to load applicants.");
    }

    return data;
}

export function getResumeUrl(resumePath) {
    return `${DOCUMENT_BASE}/${resumePath}`;
}

/* ------------------------- JOBSEEKER (new) ------------------------- */

// GET {API_BASE}/JdApplication/applied-jd-ids/{jobseekerId}
export const getAppliedJdIds = async (jobseekerId) => {
    const response = await axiosInstance.get(
        `${API_BASE}/JdApplication/applied-jd-ids/${jobseekerId}`,
    );
    return response.data;
};

// POST {API_BASE}/JdApplication/apply-registered
// 201 = applied, 400 = profile incomplete / CV missing / JD closed,
// 409 = already applied (body.application.createdAt has the date)
export const applyRegisteredJd = async ({ jdByAdminId, jobseekerId }) => {
    const response = await axiosInstance.post(
        `${API_BASE}/JdApplication/apply-registered`,
        { jdByAdminId, jobseekerId },
    );
    return response.data;
};