"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Upload,
  Search,
  Trash2,
  Sparkles,
  FileText,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";

interface DocItem {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  status: "processing" | "ready" | "failed";
  errorMessage?: string;
  chunkCount: number;
  hasEmbeddings: boolean;
  createdAt: string;
}

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [embeddingModel, setEmbeddingModel] = useState("gemini-embedding-001");
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Product Catalogue");
  const [fileName, setFileName] = useState("catalogue.txt");
  const [fileType, setFileType] = useState("TXT");
  const [content, setContent] = useState("");
  const [uploading, setUploading] = useState(false);

  const [testQuery, setTestQuery] = useState("");
  const [matches, setMatches] = useState<
    Array<{ documentTitle: string; content: string; score: number }>
  >([]);
  const [searching, setSearching] = useState(false);

  const loadDocs = useCallback(async () => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (categoryFilter !== "All") params.set("category", categoryFilter);
    const res = await fetch(`/api/knowledge?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setDocuments(data.documents || []);
      setEmbeddingModel(data.embeddingModel || "gemini-embedding-001");
      setHasGeminiKey(Boolean(data.hasGeminiKey));
    }
  }, [query, categoryFilter]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const ext = file.name.split(".").pop()?.toUpperCase() || "TXT";
    setFileType(ext);
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    const text = await file.text();
    setContent(text.slice(0, 150_000));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upload",
          title,
          category,
          fileName,
          fileType,
          content,
        }),
      });
      if (res.ok) {
        setUploadOpen(false);
        setTitle("");
        setContent("");
        await loadDocs();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/knowledge?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadDocs();
  };

  const handleSemanticTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "search", query: testQuery }),
      });
      if (res.ok) {
        const data = await res.json();
        setMatches(data.matches || []);
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <AppShell title="Knowledge Base">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Knowledge Base (RAG)</h2>
          <p className="text-sm text-slate-500">
            Upload company catalogues, manuals, policies, and FAQs. Embeddings:{" "}
            <code className="font-mono">{embeddingModel}</code> (768-dim
            pgvector) • {hasGeminiKey ? "Live Embeddings Active" : "Keyword Fallback (add GEMINI_API_KEY)"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand shadow-md"
        >
          <Upload size={15} /> Upload Document
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 flex gap-3">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search documents..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              <option value="All">All Categories</option>
              <option value="Product Catalogue">Product Catalogue</option>
              <option value="Service Manual">Service Manual</option>
              <option value="Company Policy">Company Policy</option>
              <option value="FAQ">FAQ</option>
            </select>
          </div>

          <div className="space-y-3">
            {documents.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 text-center">
                <BookOpen size={32} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold">No documents uploaded</p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload PDF, DOCX, TXT, CSV, or XLSX files to power your AI
                  Employee&apos;s answers.
                </p>
              </div>
            ) : (
              documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                      <FileText size={17} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm">{doc.title}</h3>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {doc.category} • {doc.fileName} ({doc.fileType}) •{" "}
                        {doc.chunkCount} chunks
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                          {doc.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700">
                          {doc.hasEmbeddings
                            ? "pgvector Embedded"
                            : "Text Indexed"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Knowledge Testing Interface */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#131622] border border-slate-200/80 dark:border-slate-800 h-fit space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-purple-600" />
            <h3 className="font-semibold text-sm">
              Test Semantic Knowledge Search
            </h3>
          </div>
          <form onSubmit={handleSemanticTest} className="flex gap-2">
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="Ask a question about products or prices..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              {searching ? "..." : "Test"}
            </button>
          </form>

          <div className="space-y-2.5">
            {matches.map((m, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              >
                <div className="flex justify-between font-semibold mb-1">
                  <span>{m.documentTitle}</span>
                  <span className="text-purple-600">Score: {m.score}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  {m.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Knowledge Document"
        subtitle="Supported: PDF, DOCX, TXT, CSV, XLSX"
      >
        <form onSubmit={handleUpload} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Select File (or paste text below)
            </label>
            <input
              type="file"
              accept=".txt,.csv,.pdf,.docx,.xlsx"
              onChange={handleFileChange}
              className="text-xs"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="Product Catalogue">Product Catalogue</option>
                <option value="Service Manual">Service Manual</option>
                <option value="Company Policy">Company Policy</option>
                <option value="FAQ">FAQ</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Document Content *
            </label>
            <textarea
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste product catalogue, pricing, or FAQ text..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white gradient-brand"
            >
              {uploading ? "Processing & Embedding..." : "Save & Embed"}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
