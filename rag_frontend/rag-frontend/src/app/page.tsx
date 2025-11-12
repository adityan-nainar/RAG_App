'use client';
import { useEffect, useState } from 'react';

export default function Home() {
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState('');
  const [darkMode, setDarkMode] = useState(false);

  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<string>('');
  const [textLen, setTextLen] = useState<number>(0);
  const [maybeScanned, setMaybeScanned] = useState<boolean>(false);

  useEffect(() => {
    fetch('http://localhost:8000/')
      .then((res) => res.json())
      .then((data) => setMessage(data.message))
      .catch(() => setMessage('Error connecting to backend'));
  }, []);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  const handleUpload = async () => {
    if (!file) {
      setStatus('Please select a file first.');
      return;
    }
    if (file.type !== 'application/pdf') {
      setStatus('Please choose a PDF file.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    setStatus('Uploading & parsing...');

    try {
      const res = await fetch('http://localhost:8000/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setStatus(data.message || 'Uploaded.');
      setUploadedFilename(data.filename || null);
      setTextPreview(data.text_preview || '');
      setTextLen(data.text_len || 0);
      setMaybeScanned(Boolean(data.maybe_scanned));
    } catch (err) {
      console.error(err);
      setStatus('Upload failed. Check console for details.');
    }
  };

  const reparseNow = async () => {
    if (!uploadedFilename) return;
    setStatus('Re-parsing...');
    try {
      const res = await fetch('http://localhost:8000/extract_text', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ filename: uploadedFilename }),
      });
      const data = await res.json();
      setTextPreview((data.text || '').slice(0, 1500) + (data.text_len > 1500 ? '…' : ''));
      setTextLen(data.text_len || 0);
      setStatus('Parsed.');
    } catch (e) {
      console.error(e);
      setStatus('Re-parse failed.');
    }
  };

  const toggleTheme = () => {
    setDarkMode(!darkMode);
    if (!darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  };

  return (
    <main
      className={`flex flex-col items-center justify-start min-h-screen p-6 transition-colors duration-300 ${
        darkMode ? 'bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-center w-full max-w-3xl mb-6">
        <h1 className="text-3xl font-bold">RAG App</h1>
        <button
          onClick={toggleTheme}
          className="px-3 py-1.5 rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
        >
          {darkMode ? '☀️ Light' : '🌙 Dark'}
        </button>
      </div>

      <p className="text-lg text-gray-600 dark:text-gray-400 mb-8">{message}</p>

      {/* Upload Card */}
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-800/70 shadow-sm p-6">
        <h2 className="text-lg font-semibold mb-4 dark:text-gray-100">Upload your PDF</h2>

        {/* Dropzone */}
        <label
          htmlFor="pdf-input"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type === 'application/pdf') {
              setFile(f);
              setStatus('');
            } else if (f) {
              setStatus('Please drop a PDF file.');
            }
          }}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-8 text-center hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-900/20 transition cursor-pointer"
        >
          <div className="text-sm text-gray-600 dark:text-gray-300">
            <span className="font-medium">Click to choose</span> or drag &amp; drop
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            PDF only, up to ~25 MB
          </div>
          <input
            id="pdf-input"
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setFile(f);
              setStatus('');
            }}
          />
        </label>

        {/* Selected file display */}
        {file ? (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-100">
                {file.name}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {formatBytes(file.size)}
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null);
                setStatus('');
                setUploadedFilename(null);
                setTextPreview('');
                setTextLen(0);
                setMaybeScanned(false);
              }}
              className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-600 transition"
            >
              Clear
            </button>
          </div>
        ) : (
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">No file selected</p>
        )}

        {/* Actions */}
        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={handleUpload}
            disabled={!file}
            className={`px-4 py-2 rounded-lg text-white transition ${
              file
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-gray-300 dark:bg-gray-600 cursor-not-allowed'
            }`}
          >
            Upload
          </button>
          {uploadedFilename && (
            <button
              onClick={reparseNow}
              className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
            >
              Re-parse
            </button>
          )}
          {status && (
            <span className="text-sm text-gray-700 dark:text-gray-300">{status}</span>
          )}
        </div>

        {/* Text preview */}
        {uploadedFilename && (
          <div className="mt-6 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">Text Preview</h3>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {textLen.toLocaleString()} chars
              </span>
            </div>
            {maybeScanned ? (
              <p className="text-sm text-amber-700 dark:text-amber-300">
                This PDF looks like it might be scanned (no extractable text). We’ll add OCR in a later module.
              </p>
            ) : (
              <pre className="whitespace-pre-wrap text-sm max-h-64 overflow-auto">
                {textPreview || 'No text extracted.'}
              </pre>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
