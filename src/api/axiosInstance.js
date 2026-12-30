import axios from "axios";

const axiosInstance = axios.create({
  //  baseURL: "https://localhost:7023/api",

  //  baseURL: "https://ishraqhr-api.ishraqhr.com/api",
   baseURL: "https://ishraqhr-api.ishraqhr.com/api",

  //  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = error.response?.data;

    return Promise.reject({
      message:
        apiError?.message ||
        error.message ||
        "Something went wrong. Please try again.",
      status: error.response?.status,
      errors: apiError?.errors,
      data: apiError,
    });
  },
);

export default axiosInstance;
