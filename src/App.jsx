import { useEffect, useMemo, useRef, useState } from "react";
import "./index.css";

const BASE_URL = "http://localhost:3000";

function accessLabel(type) {
  if (type === "SUBSCRIPTION") return "Included in subscription";
  if (type === "PURCHASED") return "Purchased";
  return "Locked";
}

function filteredBooks(books, tab) {
  if (tab === "purchased") {
    return books.filter((b) => b.accessType === "PURCHASED");
  }
  if (tab === "locked") {
    return books.filter((b) => b.accessType === "LOCKED");
  }
  return books;
}

export default function App() {
  const [email, setEmail] = useState("ika@test.com");
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [readContent, setReadContent] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [page, setPage] = useState("library");
  const [libraryTab, setLibraryTab] = useState("all");

  const [form, setForm] = useState({
    title: "",
    description: "",
    content: "",
    price: "",
    status: "PUBLISHED",
  });
  const [editingBookId, setEditingBookId] = useState(null);

  const messageTimeoutRef = useRef(null);

  const authHeaders = useMemo(() => {
    if (!user?.id) return {};
    return {
      "Content-Type": "application/json",
      "x-user-id": user.id,
    };
  }, [user]);

  function showMessage(msg, duration = 3000) {
    setMessage(msg);

    if (messageTimeoutRef.current) {
      clearTimeout(messageTimeoutRef.current);
    }

    messageTimeoutRef.current = setTimeout(() => {
      setMessage("");
    }, duration);
  }

  useEffect(() => {
    return () => {
      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current);
      }
    };
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      setUser(data.user);
      showMessage(`Login berhasil sebagai ${data.user.name}`, 2500);
    } catch (error) {
      showMessage(error.message || "Something went wrong", 4000);
    } finally {
      setLoading(false);
    }
  }

  async function fetchBooks() {
    if (!user?.id) return;

    try {
      const response = await fetch(`${BASE_URL}/books`, {
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch books");
      }

      setBooks(data);

      if (selectedBook) {
        const updated = data.find((book) => book.id === selectedBook.id);
        if (updated) {
          setSelectedBook((prev) => ({
            ...prev,
            ...updated,
          }));
        }
      }
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  useEffect(() => {
    if (user) {
      fetchBooks();
    }
  }, [user]);

  async function handleViewDetail(bookId) {
    setMessage("");
    setReadContent("");

    try {
      const response = await fetch(`${BASE_URL}/books/${bookId}`, {
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load book detail");
      }

      setSelectedBook(data);
      setPage("library");
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  async function handleReadBook(bookId) {
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/books/${bookId}/read`, {
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to read book");
      }

      setReadContent(data.content);

      if (!selectedBook || selectedBook.id !== bookId) {
        await handleViewDetail(bookId);
      }
    } catch (error) {
      setReadContent("");
      showMessage(error.message, 4000);
    }
  }

  async function handleSubscribe() {
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/subscriptions/subscribe`, {
        method: "POST",
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Subscription failed");
      }

      showMessage("Subscription berhasil diaktifkan", 3000);
      await fetchBooks();

      if (selectedBook?.id) {
        await handleViewDetail(selectedBook.id);
      }
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  async function handleBuyBook(bookId) {
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/purchases/books/${bookId}`, {
        method: "POST",
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Purchase failed");
      }

      showMessage("Buku berhasil dibeli", 3000);
      await fetchBooks();

      if (selectedBook?.id === bookId) {
        await handleViewDetail(bookId);
      }
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  function resetForm() {
    setEditingBookId(null);
    setForm({
      title: "",
      description: "",
      content: "",
      price: "",
      status: "PUBLISHED",
    });
  }

  async function handleCreateOrUpdateBook(e) {
    e.preventDefault();
    setMessage("");

    try {
      const isEditing = Boolean(editingBookId);
      const url = isEditing
        ? `${BASE_URL}/books/${editingBookId}`
        : `${BASE_URL}/books`;

      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify({
          ...form,
          price: Number(form.price),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save book");
      }

      showMessage(
        isEditing ? "Book updated successfully" : "Book created successfully",
        3000
      );
      resetForm();
      await fetchBooks();
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  async function handleDeleteBook(bookId) {
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/books/${bookId}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete book");
      }

      showMessage("Book deleted successfully", 3000);

      if (selectedBook?.id === bookId) {
        setSelectedBook(null);
        setReadContent("");
      }

      await fetchBooks();
    } catch (error) {
      showMessage(error.message, 4000);
    }
  }

  async function handleEditBook(bookId) {
    setMessage("");

    try {
      const response = await fetch(`${BASE_URL}/books/${bookId}`, {
        headers: authHeaders,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load book");
      }

      setEditingBookId(bookId);
      setPage("manage");

      setForm({
        title: data.title || "",
        description: data.description || "",
        content: data.content || "",
        price: data.price || "",
        status: data.status || "PUBLISHED",
      });
    } catch (error) {
      showMessage(
        "Untuk edit penuh, endpoint detail buku admin bisa dipoles lagi di backend.",
        4000
      );
    }
  }

  function logout() {
    setUser(null);
    setBooks([]);
    setSelectedBook(null);
    setReadContent("");
    setMessage("");
    setPage("library");
    resetForm();
  }

 const accessibleCount = books.filter((book) => book.isAccessible).length;

// 🔥 hanya buku yang belum dibeli (LOCKED)
const unpurchasedBooks = books.filter(
  (b) => b.accessType === "LOCKED"
);

const totalPrice = unpurchasedBooks.reduce(
  (sum, b) => sum + Number(b.price || 0),
  0
);

const discountedPrice = Math.round(totalPrice * 0.9);

  if (!user) {
    return (
      <div className="login-page">
        <div className="login-shell">
          <section className="login-brand">
            <div className="brand-top">
              <div className="brand-badge">
                <span className="brand-icon">📖</span>
              </div>
              <span className="brand-name">Main Story</span>
            </div>

            <div className="brand-content">
              <h1 className="brand-quote">
                “Reading together is the quietest, most powerful gift we give our
                kids.”
              </h1>
              <p className="brand-author">— Main Story team</p>
            </div>

            <div className="brand-footer">© Main Story</div>
          </section>

          <section className="login-panel">
            <div className="login-card">
              <h2 className="login-title">Sign in</h2>
              <p className="login-subtitle">
                Enter your email to access the library.
              </p>

              <form onSubmit={handleLogin} className="login-form">
                <label htmlFor="email" className="input-label">
                  Email
                </label>

                <input
                  id="email"
                  type="email"
                  className="text-input"
                  placeholder="parent@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <button
                  type="submit"
                  className="primary-button"
                  disabled={loading}
                >
                  {loading ? "Loading..." : "Continue"}
                </button>
              </form>

              <p className="login-note">
                No password needed for this demo. Use <strong>ika@test.com</strong>{" "}
                or <strong>budi@test.com</strong>.
              </p>

              {message && <div className="login-message">{message}</div>}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="app-page">
      <div className="app-shell">
        <header className="topbar">
          <div>
            <p className="eyebrow">Main Story</p>
            <h1 className="page-title">Digital Storybook Library</h1>
            <p className="page-subtitle">
              Browse books, unlock access, and read with a simple flow.
            </p>
          </div>

          <div className="topbar-right">
            <div className="user-chip">
              <span className="user-chip-name">{user.name}</span>
              <span className="user-chip-email">{user.email}</span>
            </div>

            <button
              className={
                page === "library"
                  ? "secondary-button small-button nav-active"
                  : "secondary-button small-button"
              }
              onClick={() => setPage("library")}
            >
              Library
            </button>

            <button
              className={
                page === "manage"
                  ? "secondary-button small-button nav-active"
                  : "secondary-button small-button"
              }
              onClick={() => setPage("manage")}
            >
              Manage Books
            </button>

            <button
              className="secondary-button small-button"
              onClick={logout}
            >
              Logout
            </button>
          </div>
        </header>

        {message && <div className="app-message">{message}</div>}

        {page === "library" && (
          <main className="main-layout library-reference-layout">
            <section className="library-left">
              <div className="subscription-banner">
                <div className="subscription-banner-left">
                  <div className="subscription-icon-wrap">👑</div>
                  <div>
                    <h2>Unlimited access to all books</h2>
                    <p>Read all current and future books with one subscription.</p>
                  </div>
                </div>

                <div className="subscription-banner-right">
                  <div className="subscription-price-line">
                    <span className="subscription-only">Only</span>
                    <div className="subscription-price-block">
  <div className="price-original">
    Rp {totalPrice}
  </div>

  <div className="price-discounted">
    <strong>Rp {discountedPrice}</strong>
    <span>/ subscribe</span>
  </div>

  <div className="price-badge">
    🎉 Save 10% on remaining books
  </div>

  <p style={{ fontSize: "12px", color: "#16a34a" }}>
    You save Rp {totalPrice - discountedPrice}
  </p>
</div>
                  </div>

                  <button
                    className="primary-button subscribe-big"
                    onClick={handleSubscribe}
                  >
                    Subscribe Now
                  </button>

                  <p className="subscription-note">7 days free trial</p>
                </div>
              </div>

              <section className="stats-row reference-stats">
                <div className="stat-card stat-card-soft purple">
                  <div className="stat-icon">📚</div>
                  <div>
                    <span className="stat-label">Books in library</span>
                    <strong>{books.length}</strong>
                  </div>
                </div>

                <div className="stat-card stat-card-soft green">
                  <div className="stat-icon">🔖</div>
                  <div>
                    <span className="stat-label">Accessible for you</span>
                    <strong>{accessibleCount}</strong>
                  </div>
                </div>
              </section>

              <section className="panel library-panel-ref">
                <div className="section-header">
                  <div>
                    <h2>Library</h2>
                    <p className="section-subtitle">
                      Choose a book to see details and start reading.
                    </p>
                  </div>

                  <button className="sort-button" onClick={fetchBooks}>
                    Refresh
                  </button>
                </div>

                <div className="library-tabs">
                  <button
                    className={libraryTab === "all" ? "tab-pill active" : "tab-pill"}
                    onClick={() => setLibraryTab("all")}
                  >
                    All Books
                  </button>
                  <button
                    className={
                      libraryTab === "purchased" ? "tab-pill active" : "tab-pill"
                    }
                    onClick={() => setLibraryTab("purchased")}
                  >
                    Purchased
                  </button>
                  <button
                    className={libraryTab === "locked" ? "tab-pill active" : "tab-pill"}
                    onClick={() => setLibraryTab("locked")}
                  >
                    Locked
                  </button>
                </div>

                <div className="library-list">
                  {filteredBooks(books, libraryTab).map((book) => (
                    <article key={book.id} className="library-row">
                      <div
                        className={`library-row-icon ${
                          book.isAccessible ? "open" : "locked"
                        }`}
                      >
                        {book.isAccessible ? "📘" : "🔒"}
                      </div>

                      <div className="library-row-main">
                        <div className="library-row-top">
                          <h3>{book.title}</h3>
                          <span
                            className={`status-badge ${book.accessType.toLowerCase()}`}
                          >
                            {accessLabel(book.accessType)}
                          </span>
                        </div>
                        <p>{book.description}</p>
                      </div>

                      <div className="library-row-price">Rp {book.price}</div>

                      <div className="library-row-actions">
                        {book.isAccessible ? (
                          <button
                            className="primary-button row-action-button"
                            onClick={() => handleReadBook(book.id)}
                          >
                            Read
                          </button>
                        ) : (
                          <button
                            className="primary-button row-action-button"
                            onClick={() => handleBuyBook(book.id)}
                          >
                            Buy
                          </button>
                        )}

                        <button
                          className="text-link-button"
                          onClick={() => handleViewDetail(book.id)}
                        >
                          View details
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </section>

            <aside className="panel detail-panel-ref">
              {!selectedBook ? (
                <div className="detail-empty-state">
                  <div className="detail-empty-icon">📖</div>
                  <h3>No book selected</h3>
                  <p>Select a book from the library to view details and start reading.</p>

                  <div className="detail-tip-box">
                    <strong>Tip</strong>
                    <p>Click on any book to see its details here.</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="detail-top">
                    <span
                      className={`status-badge ${(
                        selectedBook.accessType || "LOCKED"
                      ).toLowerCase()}`}
                    >
                      {accessLabel(selectedBook.accessType || "LOCKED")}
                    </span>
                    <span className="book-price">Rp {selectedBook.price}</span>
                  </div>

                  <h2 className="detail-title">{selectedBook.title}</h2>
                  <p className="detail-description">{selectedBook.description}</p>

                  <div className="detail-actions">
                    {selectedBook.isAccessible ? (
                      <button
                        className="primary-button full-width"
                        onClick={() => handleReadBook(selectedBook.id)}
                      >
                        Read this book
                      </button>
                    ) : (
                      <>
                        <button
                          className="primary-button full-width"
                          onClick={() => handleBuyBook(selectedBook.id)}
                        >
                          Buy this book
                        </button>
                        <button
                          className="secondary-button full-width"
                          onClick={handleSubscribe}
                        >
                          Subscribe for all books
                        </button>
                      </>
                    )}
                  </div>

                  {readContent ? (
                    <div className="reader-box">
                      <div className="reader-title">Book content</div>
                      <p>{readContent}</p>
                    </div>
                  ) : (
                    <div className="reader-placeholder">
                      <p>
                        {selectedBook.isAccessible
                          ? "This book is available. Click read to open the content."
                          : "This content is locked. Buy the book or subscribe to unlock access."}
                      </p>
                    </div>
                  )}
                </>
              )}
            </aside>
          </main>
        )}

        {page === "manage" && (
          <section className="manage-page">
            <div className="manage-page-header">
              <div>
                <p className="eyebrow">Main Story</p>
                <h2 className="manage-page-title">Manage Books</h2>
              </div>

              {editingBookId && (
                <button
                  className="secondary-button small-button"
                  onClick={resetForm}
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="manage-layout">
              <section className="panel manage-form-panel">
                <div className="section-header">
                  <div>
                    <h2>{editingBookId ? "Edit book" : "Create book"}</h2>
                    <p className="section-subtitle">
                      Fill in the content details below.
                    </p>
                  </div>
                </div>

                <form className="manage-form" onSubmit={handleCreateOrUpdateBook}>
                  <div className="field-group">
                    <label>Title</label>
                    <input
                      className="text-input app-input"
                      value={form.title}
                      onChange={(e) =>
                        setForm({ ...form, title: e.target.value })
                      }
                    />
                  </div>

                  <div className="field-group">
                    <label>Description</label>
                    <input
                      className="text-input app-input"
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                    />
                  </div>

                  <div className="field-group">
                    <label>Content</label>
                    <textarea
                      className="app-textarea"
                      value={form.content}
                      onChange={(e) =>
                        setForm({ ...form, content: e.target.value })
                      }
                    />
                  </div>

                  <div className="form-row">
                    <div className="field-group">
                      <label>Price</label>
                      <input
                        type="number"
                        className="text-input app-input"
                        value={form.price}
                        onChange={(e) =>
                          setForm({ ...form, price: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Status</label>
                      <select
                        className="text-input app-input"
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value })
                        }
                      >
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="DRAFT">DRAFT</option>
                      </select>
                    </div>
                  </div>

                  <button className="primary-button" type="submit">
                    {editingBookId ? "Update book" : "Create book"}
                  </button>
                </form>
              </section>

              <section className="panel manage-list-panel">
                <div className="section-header">
                  <div>
                    <h2>Catalog</h2>
                    <p className="section-subtitle">
                      Existing books in the library.
                    </p>
                  </div>
                </div>

                <div className="manage-list">
                  {books.map((book) => (
                    <div className="manage-item" key={book.id}>
                      <div className="manage-item-main">
                        <div className="manage-item-top">
                          <h3>{book.title}</h3>
                          <span className="book-price">Rp {book.price}</span>
                        </div>
                        <p>{book.description}</p>
                      </div>

                      <div className="manage-item-actions">
                        <button
                          className="secondary-button small-button"
                          onClick={() => handleEditBook(book.id)}
                        >
                          Edit
                        </button>
                        <button
                          className="danger-button small-button"
                          onClick={() => handleDeleteBook(book.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}