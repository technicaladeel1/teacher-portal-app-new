import { useState, useEffect, useRef, useCallback } from "react";

const DB_NAME = "TeacherPortalDB";
const DB_VERSION = 2;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("books")) {
        const bs = db.createObjectStore("books", { keyPath: "id" });
        bs.createIndex("teacherId", "teacherId", { unique: false });
      }
      if (!db.objectStoreNames.contains("topics")) {
        const ts = db.createObjectStore("topics", { keyPath: "id" });
        ts.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains("images")) {
        db.createObjectStore("images", { keyPath: "topicId" });
      }
      if (!db.objectStoreNames.contains("pdfs")) {
        db.createObjectStore("pdfs", { keyPath: "bookId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(storeName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbDelete(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAllByIndex(storeName, indexName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const req = index.getAll(value);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const typedArray = new Uint8Array(e.target.result);
        if (window.pdfjsLib) {
          const pdf = await window.pdfjsLib.getDocument({ data: typedArray }).promise;
          let text = "";
          const maxPages = Math.min(pdf.numPages, 15);
          for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map((item) => item.str).join(" ") + "\n";
          }
          resolve(text.slice(0, 8000));
        } else {
          resolve("");
        }
      } catch {
        resolve("");
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

async function callClaude(messages, system = "") {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    messages,
  };
  if (system) body.system = system;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return data.content?.map((c) => c.text || "").join("") || "";
}

async function extractTopicsFromText(text, bookTitle) {
  const systemPrompt = `You are an expert curriculum analyzer. Extract the main topics/chapters from educational text. Return ONLY a JSON array of topic strings, no other text. Example: ["Introduction to Photosynthesis","Light Reactions","Calvin Cycle","Factors Affecting Rate"]`;
  const userMsg = `Book: "${bookTitle}"\n\nText excerpt:\n${text}\n\nExtract 4-12 main topics or chapters from this content. Return only a JSON array of topic title strings.`;
  try {
    const result = await callClaude([{ role: "user", content: userMsg }], systemPrompt);
    const clean = result.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    if (Array.isArray(parsed)) return parsed.filter((t) => typeof t === "string").slice(0, 15);
  } catch {}
  return ["Introduction", "Main Concepts", "Key Principles", "Applications", "Summary"];
}

const TEACHER = { id: "teacher-001", name: "Mr. Johnson", email: "teacher@example.com" };

export default function TeacherPortal() {
  const [view, setView] = useState("login");
  const [books, setBooks] = useState([]);
  const [currentBook, setCurrentBook] = useState(null);
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [presentationMode, setPresentationMode] = useState(false);
  const [presentationIndex, setPresentationIndex] = useState(0);
  const [topicImages, setTopicImages] = useState({});
  const [pdfDataUrls, setPdfDataUrls] = useState({});
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [uploadModal, setUploadModal] = useState(false);
  const [uploadState, setUploadState] = useState({ title: "", file: null, loading: false, error: "", progress: "" });
  const [addTopicInput, setAddTopicInput] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const fileInputRef = useRef(null);
  const imgInputRef = useRef(null);
  const presRef = useRef(null);

  useEffect(() => {
    const session = localStorage.getItem("tp_session");
    if (session) {
      setView("dashboard");
      loadBooks();
    }
  }, []);

  const loadBooks = async () => {
    try {
      const all = await dbGetAllByIndex("books", "teacherId", TEACHER.id);
      all.sort((a, b) => b.createdAt - a.createdAt);
      setBooks(all);
    } catch (err) {
      console.error(err);
    }
  };

  const loadTopics = async (bookId) => {
    try {
      const all = await dbGetAllByIndex("topics", "bookId", bookId);
      all.sort((a, b) => a.order - b.order);
      setTopics(all);
      if (all.length > 0) setSelectedTopic(all[0]);
      else setSelectedTopic(null);
      // load images
      const imgs = {};
      for (const t of all) {
        const rec = await dbGet("images", t.id);
        if (rec) imgs[t.id] = rec.dataUrl;
      }
      setTopicImages(imgs);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogin = () => {
    if (loginForm.email === "teacher@example.com" && loginForm.password === "demo123") {
      localStorage.setItem("tp_session", "1");
      setView("dashboard");
      loadBooks();
    } else {
      setLoginError("Invalid credentials. Use: teacher@example.com / demo123");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("tp_session");
    setView("login");
    setBooks([]);
    setCurrentBook(null);
    setTopics([]);
  };

  const handleOpenBook = async (book) => {
    setCurrentBook(book);
    await loadTopics(book.id);
    // load pdf
    const pdfRec = await dbGet("pdfs", book.id);
    if (pdfRec) setPdfDataUrls((p) => ({ ...p, [book.id]: pdfRec.dataUrl }));
    setView("reader");
  };

  const handleUploadBook = async () => {
    const { title, file } = uploadState;
    if (!title.trim() || !file) {
      setUploadState((s) => ({ ...s, error: "Please provide a title and PDF file" }));
      return;
    }
    setUploadState((s) => ({ ...s, loading: true, error: "", progress: "Reading PDF..." }));
    try {
      const dataUrl = await fileToBase64(file);
      const bookId = uid();
      const book = { id: bookId, teacherId: TEACHER.id, title: title.trim(), createdAt: Date.now() };
      await dbPut("books", book);
      await dbPut("pdfs", { bookId, dataUrl });
      setUploadState((s) => ({ ...s, progress: "Extracting text..." }));
      const text = await extractPdfText(file);
      setUploadState((s) => ({ ...s, progress: "AI extracting topics..." }));
      const topicTitles = await extractTopicsFromText(text, title.trim());
      setUploadState((s) => ({ ...s, progress: "Saving topics..." }));
      for (let i = 0; i < topicTitles.length; i++) {
        await dbPut("topics", { id: uid(), bookId, title: topicTitles[i], order: i, createdAt: Date.now() });
      }
      await loadBooks();
      setUploadModal(false);
      setUploadState({ title: "", file: null, loading: false, error: "", progress: "" });
      const newBook = { ...book };
      await handleOpenBook(newBook);
    } catch (err) {
      setUploadState((s) => ({ ...s, loading: false, error: err.message || "Upload failed", progress: "" }));
    }
  };

  const handleAddTopic = async () => {
    if (!addTopicInput.trim() || !currentBook) return;
    const t = { id: uid(), bookId: currentBook.id, title: addTopicInput.trim(), order: topics.length, createdAt: Date.now() };
    await dbPut("topics", t);
    setAddTopicInput("");
    await loadTopics(currentBook.id);
  };

  const handleDeleteTopic = async (topicId) => {
    await dbDelete("topics", topicId);
    await dbDelete("images", topicId);
    const updated = topics.filter((t) => t.id !== topicId);
    setTopics(updated);
    if (selectedTopic?.id === topicId) setSelectedTopic(updated[0] || null);
    setTopicImages((p) => { const n = { ...p }; delete n[topicId]; return n; });
  };

  const handleDeleteBook = async (bookId) => {
    const bookTopics = await dbGetAllByIndex("topics", "bookId", bookId);
    for (const t of bookTopics) {
      await dbDelete("topics", t.id);
      await dbDelete("images", t.id);
    }
    await dbDelete("pdfs", bookId);
    await dbDelete("books", bookId);
    await loadBooks();
  };

  const handleImageUpload = async (file, topicId) => {
    if (!file || !file.type.startsWith("image/")) return;
    setImageUploading(true);
    try {
      const dataUrl = await fileToBase64(file);
      await dbPut("images", { topicId, dataUrl });
      setTopicImages((p) => ({ ...p, [topicId]: dataUrl }));
    } catch (err) {
      console.error(err);
    }
    setImageUploading(false);
  };

  const handleDeleteImage = async (topicId) => {
    await dbDelete("images", topicId);
    setTopicImages((p) => { const n = { ...p }; delete n[topicId]; return n; });
  };

  const startPresentation = () => {
    if (topics.length === 0) return;
    setPresentationIndex(0);
    setPresentationMode(true);
  };

  const exitPresentation = () => {
    setPresentationMode(false);
    if (document.fullscreenElement) document.exitFullscreen?.();
  };

  const goFullscreen = () => {
    if (presRef.current) {
      presRef.current.requestFullscreen?.();
    }
  };

  useEffect(() => {
    if (!presentationMode) return;
    const handler = (e) => {
      if (e.key === "ArrowRight" || e.key === " ") setPresentationIndex((i) => Math.min(i + 1, topics.length - 1));
      if (e.key === "ArrowLeft") setPresentationIndex((i) => Math.max(i - 1, 0));
      if (e.key === "Escape") exitPresentation();
      if (e.key === "f" || e.key === "F") goFullscreen();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [presentationMode, topics.length]);

  const filteredBooks = books.filter((b) => b.title.toLowerCase().includes(searchQuery.toLowerCase()));

  if (presentationMode && currentBook) {
    const topic = topics[presentationIndex];
    const img = topic ? topicImages[topic.id] : null;
    return (
      <div ref={presRef} style={{ width: "100%", minHeight: "600px", background: "#0a0a0f", display: "flex", flexDirection: "column", fontFamily: "'Georgia', serif", userSelect: "none" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem", minHeight: "520px" }}>
          <div style={{ textAlign: "center", marginBottom: "1.5rem", maxWidth: "900px" }}>
            <p style={{ color: "#6366f1", fontSize: "13px", letterSpacing: "3px", textTransform: "uppercase", marginBottom: "0.75rem", fontFamily: "sans-serif" }}>{currentBook.title}</p>
            <h1 style={{ color: "#f8fafc", fontSize: "clamp(1.8rem, 4vw, 3.5rem)", fontWeight: "400", lineHeight: 1.2, margin: 0 }}>{topic?.title}</h1>
          </div>
          {img ? (
            <div style={{ width: "100%", maxWidth: "800px", background: "#fff", borderRadius: "12px", overflow: "hidden", boxShadow: "0 0 60px rgba(99,102,241,0.3)" }}>
              <img src={img} alt={topic?.title} style={{ width: "100%", maxHeight: "420px", objectFit: "contain", display: "block" }} />
            </div>
          ) : (
            <div style={{ width: "100%", maxWidth: "800px", height: "320px", background: "rgba(99,102,241,0.08)", border: "2px dashed rgba(99,102,241,0.3)", borderRadius: "12px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}>
              <i className="ti ti-photo-off" style={{ fontSize: "48px", color: "rgba(255,255,255,0.2)" }} aria-hidden="true"></i>
              <p style={{ color: "rgba(255,255,255,0.3)", fontFamily: "sans-serif", fontSize: "14px" }}>No infographic for this topic</p>
            </div>
          )}
          <div style={{ display: "flex", gap: "6px", marginTop: "1.5rem" }}>
            {topics.map((_, i) => (
              <div key={i} onClick={() => setPresentationIndex(i)} style={{ width: i === presentationIndex ? "24px" : "8px", height: "8px", borderRadius: "4px", background: i === presentationIndex ? "#6366f1" : "rgba(255,255,255,0.2)", cursor: "pointer", transition: "all 0.3s" }} />
            ))}
          </div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.04)", borderTop: "1px solid rgba(255,255,255,0.08)", padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button onClick={() => setPresentationIndex((i) => Math.max(i - 1, 0))} disabled={presentationIndex === 0} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: presentationIndex === 0 ? "rgba(255,255,255,0.2)" : "#fff", padding: "8px 16px", borderRadius: "8px", cursor: presentationIndex === 0 ? "default" : "pointer", fontSize: "13px", fontFamily: "sans-serif" }}>← Prev</button>
            <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "13px", fontFamily: "sans-serif", minWidth: "60px", textAlign: "center" }}>{presentationIndex + 1} / {topics.length}</span>
            <button onClick={() => setPresentationIndex((i) => Math.min(i + 1, topics.length - 1))} disabled={presentationIndex === topics.length - 1} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: presentationIndex === topics.length - 1 ? "rgba(255,255,255,0.2)" : "#fff", padding: "8px 16px", borderRadius: "8px", cursor: presentationIndex === topics.length - 1 ? "default" : "pointer", fontSize: "13px", fontFamily: "sans-serif" }}>Next →</button>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button onClick={goFullscreen} style={{ background: "rgba(99,102,241,0.3)", border: "1px solid rgba(99,102,241,0.5)", color: "#a5b4fc", padding: "8px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontFamily: "sans-serif" }}>⛶ Fullscreen (F)</button>
            <button onClick={exitPresentation} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#f87171", padding: "8px 14px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontFamily: "sans-serif" }}>✕ Exit (Esc)</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "login") {
    return (
      <div style={{ minHeight: "600px", background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e40af 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "#fff", borderRadius: "20px", padding: "2.5rem", width: "100%", maxWidth: "400px", boxShadow: "0 25px 60px rgba(0,0,0,0.4)" }}>
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <div style={{ width: "60px", height: "60px", background: "linear-gradient(135deg, #6366f1, #4f46e5)", borderRadius: "16px", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem" }}>
              <i className="ti ti-school" style={{ fontSize: "28px", color: "#fff" }} aria-hidden="true"></i>
            </div>
            <h1 style={{ margin: 0, fontSize: "24px", fontWeight: "700", color: "#111827", fontFamily: "sans-serif" }}>Teacher Portal</h1>
            <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: "14px", fontFamily: "sans-serif" }}>Sign in to manage your materials</p>
          </div>
          <div style={{ marginBottom: "1rem" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#374151", marginBottom: "6px", fontFamily: "sans-serif" }}>Email</label>
            <input type="email" value={loginForm.email} onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))} placeholder="teacher@example.com" onKeyDown={(e) => e.key === "Enter" && handleLogin()} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb", borderRadius: "10px", fontSize: "14px", fontFamily: "sans-serif", boxSizing: "border-box", outline: "none" }} />
          </div>
          <div style={{ marginBottom: "1.5rem" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#374151", marginBottom: "6px", fontFamily: "sans-serif" }}>Password</label>
            <input type="password" value={loginForm.password} onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))} placeholder="••••••••" onKeyDown={(e) => e.key === "Enter" && handleLogin()} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb", borderRadius: "10px", fontSize: "14px", fontFamily: "sans-serif", boxSizing: "border-box", outline: "none" }} />
          </div>
          {loginError && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", marginBottom: "1rem", fontFamily: "sans-serif" }}>{loginError}</div>}
          <button onClick={handleLogin} style={{ width: "100%", padding: "12px", background: "linear-gradient(135deg, #6366f1, #4f46e5)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: "600", cursor: "pointer", fontFamily: "sans-serif" }}>Sign In</button>
          <div style={{ marginTop: "1.5rem", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "12px", fontFamily: "sans-serif" }}>
            <p style={{ margin: "0 0 6px", fontSize: "12px", fontWeight: "600", color: "#6b7280" }}>DEMO CREDENTIALS</p>
            <p style={{ margin: "0", fontSize: "13px", color: "#374151", fontFamily: "monospace" }}>teacher@example.com / demo123</p>
          </div>
        </div>
      </div>
    );
  }

  if (view === "dashboard") {
    return (
      <div style={{ minHeight: "600px", background: "#f8fafc", fontFamily: "sans-serif" }}>
        <header style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "40px", height: "40px", background: "linear-gradient(135deg, #6366f1, #4f46e5)", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <i className="ti ti-school" style={{ fontSize: "20px", color: "#fff" }} aria-hidden="true"></i>
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: "20px", fontWeight: "700", color: "#111827" }}>Teacher Portal</h1>
              <p style={{ margin: 0, fontSize: "12px", color: "#6b7280" }}>Welcome, {TEACHER.name}</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button onClick={() => setUploadModal(true)} style={{ padding: "9px 18px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "9px", fontSize: "14px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
              <i className="ti ti-plus" aria-hidden="true"></i> Upload PDF
            </button>
            <button onClick={handleLogout} style={{ padding: "9px 14px", background: "transparent", border: "1px solid #e5e7eb", color: "#6b7280", borderRadius: "9px", fontSize: "14px", cursor: "pointer" }}>
              <i className="ti ti-logout" aria-hidden="true"></i>
            </button>
          </div>
        </header>

        <div style={{ padding: "24px" }}>
          <div style={{ position: "relative", marginBottom: "24px", maxWidth: "400px" }}>
            <i className="ti ti-search" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#9ca3af", fontSize: "16px" }} aria-hidden="true"></i>
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search books..." style={{ width: "100%", padding: "10px 14px 10px 38px", border: "1px solid #e5e7eb", borderRadius: "10px", fontSize: "14px", boxSizing: "border-box", background: "#fff", outline: "none" }} />
          </div>

          {filteredBooks.length === 0 ? (
            <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
              <i className="ti ti-books" style={{ fontSize: "56px", color: "#d1d5db", display: "block", marginBottom: "16px" }} aria-hidden="true"></i>
              <p style={{ color: "#6b7280", marginBottom: "16px" }}>No books yet. Upload a PDF to get started.</p>
              <button onClick={() => setUploadModal(true)} style={{ padding: "10px 20px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "9px", fontSize: "14px", cursor: "pointer" }}>Upload your first PDF</button>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "16px" }}>
              {filteredBooks.map((book) => (
                <div key={book.id} style={{ background: "#fff", borderRadius: "14px", border: "1px solid #e5e7eb", overflow: "hidden", cursor: "pointer", transition: "box-shadow 0.2s" }} onClick={() => handleOpenBook(book)}>
                  <div style={{ height: "120px", background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 60%, #3730a3 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <i className="ti ti-file-type-pdf" style={{ fontSize: "48px", color: "rgba(255,255,255,0.7)" }} aria-hidden="true"></i>
                  </div>
                  <div style={{ padding: "16px" }}>
                    <h3 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: "600", color: "#111827", lineHeight: 1.3 }}>{book.title}</h3>
                    <p style={{ margin: "0 0 12px", fontSize: "12px", color: "#9ca3af" }}>{new Date(book.createdAt).toLocaleDateString()}</p>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button onClick={(e) => { e.stopPropagation(); handleOpenBook(book); }} style={{ flex: 1, padding: "7px", background: "#eff6ff", color: "#3b82f6", border: "none", borderRadius: "7px", fontSize: "12px", cursor: "pointer", fontWeight: "600" }}>Open</button>
                      <button onClick={(e) => { e.stopPropagation(); if (confirm("Delete this book?")) handleDeleteBook(book.id); }} style={{ padding: "7px 10px", background: "#fef2f2", color: "#ef4444", border: "none", borderRadius: "7px", fontSize: "12px", cursor: "pointer" }}>
                        <i className="ti ti-trash" aria-hidden="true"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {uploadModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem" }}>
            <div style={{ background: "#fff", borderRadius: "16px", padding: "2rem", width: "100%", maxWidth: "480px", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "700", color: "#111827" }}>Upload PDF Book</h2>
                <button onClick={() => !uploadState.loading && setUploadModal(false)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6b7280" }}>✕</button>
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Book Title *</label>
                <input value={uploadState.title} onChange={(e) => setUploadState((s) => ({ ...s, title: e.target.value }))} placeholder="e.g. Biology Chapter 5" disabled={uploadState.loading} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb", borderRadius: "10px", fontSize: "14px", boxSizing: "border-box", outline: "none" }} />
              </div>
              <div style={{ marginBottom: "1.5rem" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>PDF File *</label>
                <div onClick={() => fileInputRef.current?.click()} style={{ border: "2px dashed #c7d2fe", borderRadius: "12px", padding: "2rem", textAlign: "center", cursor: uploadState.loading ? "default" : "pointer", background: "#f5f3ff" }}>
                  <i className="ti ti-file-type-pdf" style={{ fontSize: "40px", color: "#6366f1", display: "block", marginBottom: "8px" }} aria-hidden="true"></i>
                  <p style={{ margin: 0, fontSize: "14px", color: "#6b7280" }}>{uploadState.file ? uploadState.file.name : "Click to select PDF"}</p>
                  {uploadState.file && <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#a5b4fc" }}>{(uploadState.file.size / 1024 / 1024).toFixed(1)} MB</p>}
                </div>
                <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f && f.type === "application/pdf") setUploadState((s) => ({ ...s, file: f })); }} />
              </div>
              {uploadState.error && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", marginBottom: "1rem" }}>{uploadState.error}</div>}
              {uploadState.progress && (
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#16a34a", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ animation: "spin 1s linear infinite", display: "inline-block" }}>⟳</span> {uploadState.progress}
                </div>
              )}
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => setUploadModal(false)} disabled={uploadState.loading} style={{ flex: 1, padding: "11px", background: "#f3f4f6", color: "#374151", border: "none", borderRadius: "10px", fontSize: "14px", cursor: uploadState.loading ? "default" : "pointer", fontWeight: "600" }}>Cancel</button>
                <button onClick={handleUploadBook} disabled={uploadState.loading || !uploadState.file || !uploadState.title.trim()} style={{ flex: 2, padding: "11px", background: uploadState.loading || !uploadState.file || !uploadState.title.trim() ? "#c7d2fe" : "#6366f1", color: "#fff", border: "none", borderRadius: "10px", fontSize: "14px", cursor: uploadState.loading || !uploadState.file || !uploadState.title.trim() ? "default" : "pointer", fontWeight: "600" }}>
                  {uploadState.loading ? "Processing..." : "Upload & Extract Topics"}
                </button>
              </div>
            </div>
          </div>
        )}
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (view === "reader" && currentBook) {
    return (
      <div style={{ height: "600px", display: "flex", flexDirection: "column", background: "#f1f5f9", fontFamily: "sans-serif" }}>
        <header style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "12px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <button onClick={() => { setView("dashboard"); setCurrentBook(null); setTopics([]); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b7280", padding: "4px 8px", borderRadius: "6px", fontSize: "14px" }}>← Back</button>
            <button onClick={() => setSidebarOpen((s) => !s)} style={{ background: "none", border: "1px solid #e5e7eb", cursor: "pointer", color: "#6b7280", padding: "5px 10px", borderRadius: "7px", fontSize: "13px" }}>
              <i className={`ti ti-layout-sidebar${sidebarOpen ? "-right" : ""}`} aria-hidden="true"></i>
            </button>
            <h1 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentBook.title}</h1>
          </div>
          <button onClick={startPresentation} style={{ padding: "9px 18px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "9px", fontSize: "14px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            <i className="ti ti-player-play" aria-hidden="true"></i> Present
          </button>
        </header>

        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {sidebarOpen && (
            <div style={{ width: "240px", flexShrink: 0, background: "#fff", borderRight: "1px solid #e5e7eb", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ padding: "14px 16px", borderBottom: "1px solid #f3f4f6" }}>
                <p style={{ margin: "0 0 10px", fontSize: "11px", fontWeight: "700", color: "#9ca3af", letterSpacing: "1px", textTransform: "uppercase" }}>Topics ({topics.length})</p>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input value={addTopicInput} onChange={(e) => setAddTopicInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleAddTopic()} placeholder="Add topic..." style={{ flex: 1, padding: "7px 10px", border: "1px solid #e5e7eb", borderRadius: "7px", fontSize: "12px", outline: "none" }} />
                  <button onClick={handleAddTopic} style={{ padding: "7px 10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "7px", cursor: "pointer", fontSize: "14px" }}>+</button>
                </div>
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
                {topics.map((t) => (
                  <div key={t.id} onClick={() => setSelectedTopic(t)} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 10px", borderRadius: "8px", cursor: "pointer", marginBottom: "2px", background: selectedTopic?.id === t.id ? "#eff6ff" : "transparent", transition: "background 0.15s" }}>
                    <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: topicImages[t.id] ? "#22c55e" : "#d1d5db", flexShrink: 0 }} title={topicImages[t.id] ? "Has image" : "No image"} />
                    <span style={{ flex: 1, fontSize: "13px", color: selectedTopic?.id === t.id ? "#1d4ed8" : "#374151", lineHeight: 1.3, fontWeight: selectedTopic?.id === t.id ? "600" : "400" }}>{t.title}</span>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteTopic(t.id); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#fca5a5", padding: "2px 4px", borderRadius: "4px", fontSize: "13px", opacity: 0.6 }}>✕</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ flex: 1, overflowY: "auto", padding: "24px" }}>
            {selectedTopic ? (
              <div style={{ maxWidth: "700px", margin: "0 auto" }}>
                <div style={{ marginBottom: "24px" }}>
                  <h2 style={{ margin: "0 0 6px", fontSize: "26px", fontWeight: "700", color: "#111827" }}>{selectedTopic.title}</h2>
                  <p style={{ margin: 0, fontSize: "13px", color: "#9ca3af" }}>Upload an infographic for classroom presentations</p>
                </div>

                {topicImages[selectedTopic.id] ? (
                  <div>
                    <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #e5e7eb", overflow: "hidden", marginBottom: "16px" }}>
                      <img src={topicImages[selectedTopic.id]} alt={selectedTopic.title} style={{ width: "100%", maxHeight: "440px", objectFit: "contain", display: "block" }} />
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button onClick={() => imgInputRef.current?.click()} disabled={imageUploading} style={{ flex: 1, padding: "10px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "9px", fontSize: "14px", cursor: "pointer", fontWeight: "600" }}>
                        <i className="ti ti-replace" aria-hidden="true"></i> {imageUploading ? "Uploading..." : "Replace Image"}
                      </button>
                      <button onClick={() => handleDeleteImage(selectedTopic.id)} style={{ padding: "10px 16px", background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca", borderRadius: "9px", fontSize: "14px", cursor: "pointer" }}>
                        <i className="ti ti-trash" aria-hidden="true"></i>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div onClick={() => imgInputRef.current?.click()} style={{ border: "2px dashed #c7d2fe", borderRadius: "14px", padding: "3rem 2rem", textAlign: "center", cursor: "pointer", background: "#fafafe" }}>
                    <i className="ti ti-photo-up" style={{ fontSize: "48px", color: "#a5b4fc", display: "block", marginBottom: "12px" }} aria-hidden="true"></i>
                    <p style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: "600", color: "#4f46e5" }}>{imageUploading ? "Uploading..." : "Upload Infographic"}</p>
                    <p style={{ margin: 0, fontSize: "13px", color: "#9ca3af" }}>PNG, JPG, GIF up to 20MB</p>
                  </div>
                )}
                <input ref={imgInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImageUpload(f, selectedTopic.id); e.target.value = ""; }} />

                {pdfDataUrls[currentBook.id] && (
                  <div style={{ marginTop: "24px" }}>
                    <p style={{ fontSize: "13px", fontWeight: "600", color: "#6b7280", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.5px" }}>PDF Preview</p>
                    <iframe src={pdfDataUrls[currentBook.id]} style={{ width: "100%", height: "500px", borderRadius: "12px", border: "1px solid #e5e7eb" }} title="PDF Preview" />
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
                <i className="ti ti-list" style={{ fontSize: "48px", color: "#d1d5db", display: "block", marginBottom: "12px" }} aria-hidden="true"></i>
                <p style={{ color: "#6b7280" }}>Select a topic from the sidebar or add one</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
