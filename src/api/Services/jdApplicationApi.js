const API_BASE =
    //   process.env.REACT_APP_API_BASE_URL ||
       "https://ishraqhr-api.ishraqhr.com/api";
    // "https://localhost:7023/api";

const DOCUMENT_BASE =
    //   process.env.REACT_APP_DOCUMENT_BASE_URL ||
       "https://ishraqhr-api.ishraqhr.com";
    // "https://localhost:7023";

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