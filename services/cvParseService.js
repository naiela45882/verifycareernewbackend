const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

const BASE_URL = (process.env.CVPARSE_API_URL || "https://api.cvparse.io").replace(/\/$/, "");
const API_KEY = process.env.CVPARSE_API_KEY;

const POLL_INTERVAL_MS = 1000;
const MAX_POLL_ATTEMPTS = 90;

function assertConfigured() {
  if (!API_KEY) {
    const err = new Error("CVParse API key is not configured. Set CVPARSE_API_KEY in backend/.env");
    err.statusCode = 503;
    throw err;
  }
}

function apiHeaders() {
  return { "x-api-key": API_KEY };
}

async function uploadFile(filePath, originalName, mimeType) {
  const form = new FormData();
  form.append("file", fs.createReadStream(filePath), {
    filename: originalName,
    contentType: mimeType || "application/octet-stream",
  });

  const response = await axios.post(`${BASE_URL}/api/v1/parse`, form, {
    headers: { ...form.getHeaders(), ...apiHeaders() },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    validateStatus: () => true,
  });

  const { data, status } = response;
  if (status >= 200 && status < 300 && data?.job_id) return data.job_id;

  const detail = data?.detail || data?.message || data?.error;
  const message =
    typeof detail === "string"
      ? detail
      : detail?.message || JSON.stringify(detail || data) || "CVParse upload failed";
  const err = new Error(message);
  err.statusCode = status === 401 ? 502 : status === 429 ? 429 : 502;
  throw err;
}

async function getJobStatus(jobId) {
  const { data } = await axios.get(`${BASE_URL}/api/v1/jobs/${jobId}`, {
    headers: apiHeaders(),
    validateStatus: (s) => s < 500,
  });
  return data;
}

async function getJobResult(jobId) {
  const { data } = await axios.get(`${BASE_URL}/api/v1/jobs/${jobId}/result`, {
    headers: apiHeaders(),
    validateStatus: (s) => s < 500,
  });
  return data;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollUntilComplete(jobId) {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const status = await getJobStatus(jobId);
    const state = (status?.status || "").toLowerCase();

    if (state === "completed") {
      return getJobResult(jobId);
    }
    if (state === "failed" || state === "error") {
      throw new Error(status?.error || "CVParse failed to parse this file");
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error("CVParse timed out waiting for results");
}

/**
 * Send a resume file to CVParse and return the parsed payload ({ job_id, data, metadata }).
 */
async function parseResumeFile(filePath, originalName, mimeType) {
  assertConfigured();
  const jobId = await uploadFile(filePath, originalName, mimeType);
  return pollUntilComplete(jobId);
}

module.exports = { parseResumeFile };
