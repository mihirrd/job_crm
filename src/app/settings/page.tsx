"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

interface BaseResumeMeta {
  id: number;
  filename: string;
  uploaded_at: string;
}

interface SyncStatus {
  connected: boolean;
  email: string | null;
  lastSyncAt: string | null;
}

interface SyncResult {
  updatedRoles: number;
  emailsScanned: number;
  lastSyncAt: string;
}

function SettingsContent() {
  const searchParams = useSearchParams();

  // Base resume state
  const [current, setCurrent] = useState<BaseResumeMeta | null>(null);
  const [resumeLoading, setResumeLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [resumeMessage, setResumeMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Gmail sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    fetch("/api/base-resume")
      .then((r) => r.json())
      .then((d) => { setCurrent(d); setResumeLoading(false); });

    fetch("/api/sync")
      .then((r) => r.json())
      .then(setSyncStatus);
  }, []);

  // Handle OAuth redirect params
  useEffect(() => {
    if (searchParams.get("gmail_connected")) {
      fetch("/api/sync").then((r) => r.json()).then(setSyncStatus);
    }
    if (searchParams.get("gmail_error")) {
      setSyncError(`Gmail connection failed: ${searchParams.get("gmail_error")}`);
    }
  }, [searchParams]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setResumeMessage("");
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/base-resume", { method: "POST", body: formData });
    const data = await res.json();
    if (res.ok) {
      setCurrent(data);
      setResumeMessage("Resume uploaded successfully.");
    } else {
      setResumeMessage(data.error ?? "Upload failed.");
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function runSync() {
    setSyncing(true);
    setSyncError("");
    setSyncResult(null);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Sync failed");
      } else {
        setSyncResult(data);
        setSyncStatus((prev) =>
          prev ? { ...prev, lastSyncAt: data.lastSyncAt } : prev
        );
      }
    } catch (e) {
      setSyncError(String(e));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* Gmail Sync */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div>
          <h2 className="font-semibold text-gray-800 mb-1">Gmail Sync</h2>
          <p className="text-sm text-gray-500">
            Automatically update application statuses by scanning recruiter emails.
          </p>
        </div>

        {syncStatus === null ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : syncStatus.connected ? (
          <>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              <span className="text-sm text-gray-700">
                Connected as <span className="font-medium">{syncStatus.email}</span>
              </span>
            </div>

            {syncStatus.lastSyncAt && (
              <p className="text-xs text-gray-400">
                Last synced: {new Date(syncStatus.lastSyncAt).toLocaleString()}
              </p>
            )}

            {syncResult && (
              <div className="bg-green-50 rounded-lg px-4 py-3 text-sm text-green-700">
                Scanned <strong>{syncResult.emailsScanned}</strong> emails —{" "}
                <strong>{syncResult.updatedRoles}</strong> role
                {syncResult.updatedRoles !== 1 ? "s" : ""} updated.
              </div>
            )}

            {syncError && (
              <p className="text-sm text-red-600">{syncError}</p>
            )}

            <div className="flex gap-3">
              <button
                onClick={runSync}
                disabled={syncing}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {syncing ? "Syncing…" : "Sync Now"}
              </button>
              <a
                href="/api/auth/gmail"
                className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
              >
                Reconnect
              </a>
            </div>
          </>
        ) : (
          <>
            <div className="bg-amber-50 rounded-lg px-4 py-3 text-sm text-amber-700 space-y-1">
              <p className="font-medium">Setup required before connecting:</p>
              <ol className="list-decimal list-inside space-y-1 text-amber-600">
                <li>
                  Create a project in{" "}
                  <a
                    href="https://console.cloud.google.com/"
                    className="underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Google Cloud Console
                  </a>
                </li>
                <li>Enable the Gmail API</li>
                <li>
                  Create OAuth credentials (Web application), add{" "}
                  <code className="bg-amber-100 px-1 rounded text-xs">
                    http://localhost:3000/api/auth/gmail/callback
                  </code>{" "}
                  as an authorized redirect URI
                </li>
                <li>
                  Add to <code className="bg-amber-100 px-1 rounded text-xs">.env.local</code>:
                  <pre className="text-xs bg-amber-100 rounded p-2 mt-1 overflow-x-auto">
{`GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/gmail/callback`}
                  </pre>
                </li>
                <li>Restart the dev server, then click Connect below</li>
              </ol>
            </div>

            {syncError && (
              <p className="text-sm text-red-600">{syncError}</p>
            )}

            <a
              href="/api/auth/gmail"
              className="inline-block bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              Connect Gmail
            </a>
          </>
        )}
      </div>

      {/* Base Resume */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div>
          <h2 className="font-semibold text-gray-800 mb-1">Base Resume (.tex)</h2>
          <p className="text-sm text-gray-500">
            Upload your LaTeX resume. Claude will tailor a copy for each role.
          </p>
        </div>

        {!resumeLoading && current && (
          <div className="bg-gray-50 rounded-lg px-4 py-3 text-sm">
            <p className="text-gray-700 font-medium">{current.filename}</p>
            <p className="text-gray-400 text-xs mt-0.5">
              Uploaded {new Date(current.uploaded_at).toLocaleString()}
            </p>
          </div>
        )}

        {!resumeLoading && !current && (
          <p className="text-sm text-amber-600 bg-amber-50 rounded-lg px-4 py-3">
            No base resume uploaded yet.
          </p>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {current ? "Replace Resume" : "Upload Resume"}
          </label>
          <input
            ref={inputRef}
            type="file"
            accept=".tex"
            onChange={handleUpload}
            disabled={uploading}
            className="block w-full text-sm text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50 cursor-pointer"
          />
          {uploading && <p className="text-sm text-gray-400 mt-2">Uploading…</p>}
          {resumeMessage && (
            <p className={`text-sm mt-2 ${resumeMessage.includes("success") ? "text-green-600" : "text-red-600"}`}>
              {resumeMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="text-gray-400 text-sm">Loading…</div>}>
      <SettingsContent />
    </Suspense>
  );
}
