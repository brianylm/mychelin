"use client";

import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  addBookRecipeMemberships,
  booksQueryKey,
  type BookSummary,
} from "@/lib/books-client";

interface Book {
  id: number;
  title: string;
  coverEmoji: string;
  coverColor: string;
  userRole: "owner" | "editor" | "viewer";
}

interface AddToBookModalProps {
  recipeId: number;
  recipeName: string;
  onClose: () => void;
}

export function AddToBookModal({ recipeId, recipeName, onClose }: AddToBookModalProps) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBooks, setSelectedBooks] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchUserBooks();
  }, []);

  const fetchUserBooks = async () => {
    try {
      const response = await fetch("/api/books");
      if (!response.ok) throw new Error("Failed to fetch books");

      const allBooks = await response.json();
      // Filter books where user has editor or owner permissions
      const editableBooks = allBooks.filter(
        (book: Book) => book.userRole === "owner" || book.userRole === "editor"
      );
      setBooks(editableBooks);
    } catch (error) {
      console.error("Error fetching books:", error);
      addToast("Failed to load your books", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleBookToggle = (bookId: number) => {
    setSelectedBooks(prev => {
      const next = new Set(prev);
      if (next.has(bookId)) {
        next.delete(bookId);
      } else {
        next.add(bookId);
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBooks.size === 0 || submitting) return;

    setSubmitting(true);
    const results = [];

    try {
      for (const bookId of selectedBooks) {
        try {
          const response = await fetch(`/api/books/${bookId}/recipes`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ recipeId }),
          });

          if (response.ok) {
            results.push({ bookId, success: true });
          } else if (response.status === 409) {
            results.push({ bookId, success: false, reason: "already_exists" });
          } else {
            results.push({ bookId, success: false, reason: "error" });
          }
        } catch {
          results.push({ bookId, success: false, reason: "network_error" });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const duplicateCount = results.filter(r => !r.success && r.reason === "already_exists").length;

      if (successCount > 0) {
        if (user?.id) {
          const successfulBookIds = results
            .filter((result) => result.success)
            .map((result) => result.bookId);
          const additions = new Map(successfulBookIds.map((bookId) => [bookId, [recipeId]]));
          const queryKey = booksQueryKey(user.id);

          queryClient.setQueryData<BookSummary[]>(queryKey, (currentBooks) =>
            addBookRecipeMemberships(currentBooks, additions)
          );
          void queryClient.invalidateQueries({ queryKey });
        }
        addToast(`Recipe added to ${successCount} book${successCount > 1 ? 's' : ''}!`, "success");
      }

      if (duplicateCount > 0) {
        addToast(`Recipe was already in ${duplicateCount} book${duplicateCount > 1 ? 's' : ''}`, "info");
      }

      onClose();
    } catch (error) {
      console.error("Error adding recipe to books:", error);
      addToast("Failed to add recipe to books", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const getColorClass = (color: string) => {
    const colorMap: Record<string, string> = {
      amber: "bg-ui-accent-muted border-ui-border",
      rose: "bg-ui-danger-soft border-ui-border",
      emerald: "bg-ui-success-soft border-ui-border",
      sky: "bg-ui-info-soft border-ui-border",
      violet: "bg-ui-accent-muted border-ui-accent-muted",
      slate: "bg-ui-surface-subtle border-ui-border",
    };
    return colorMap[color] || "bg-ui-accent-muted border-ui-border";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ui-scrim p-4">
      <div className="w-full max-w-md rounded-2xl bg-ui-surface-raised p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-ui-text">Add to Book</h2>
            <p className="text-sm text-ui-muted">Add &ldquo;{recipeName}&rdquo; to your books</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ui-muted hover:bg-ui-surface-subtle hover:text-ui-muted"
          >
            ×
          </button>
        </div>

        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-ui-accent border-t-transparent"></div>
          </div>
        ) : books.length === 0 ? (
          <div className="py-8 text-center">
            <div className="mb-2 text-4xl">📚</div>
            <p className="text-ui-muted">No books where you can add recipes</p>
            <p className="text-sm text-ui-muted">You need owner or editor permissions to add recipes</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="max-h-64 space-y-3 overflow-y-auto">
              {books.map((book) => (
                <label
                  key={book.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-transparent p-3 transition hover:bg-ui-surface-subtle"
                >
                  <input
                    type="checkbox"
                    checked={selectedBooks.has(book.id)}
                    onChange={() => handleBookToggle(book.id)}
                    className="h-4 w-4 rounded border-ui-border-strong text-ui-accent focus:ring-ui-warning"
                  />
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg ${getColorClass(book.coverColor)}`}
                  >
                    {book.coverEmoji}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-ui-text">{book.title}</div>
                    <div className="text-xs text-ui-muted capitalize">{book.userRole}</div>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-full border border-ui-border-strong bg-ui-surface-raised px-4 py-3 font-medium text-ui-text transition-colors hover:bg-ui-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={selectedBooks.size === 0 || submitting}
                className="flex-1 rounded-full bg-ui-action px-4 py-3 font-medium text-ui-action-text transition-colors hover:bg-ui-accent disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting
                  ? "Adding..."
                  : selectedBooks.size === 0
                  ? "Select Books"
                  : `Add to ${selectedBooks.size} Book${selectedBooks.size > 1 ? 's' : ''}`
                }
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
