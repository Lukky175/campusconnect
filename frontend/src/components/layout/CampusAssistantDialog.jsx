import { useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, Check, LoaderCircle, MessageSquarePlus, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../common/Button";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";

const suggestions = [
  "What events are coming up?",
  "Show me recent hackathons",
  "Which tech clubs can I explore?",
];

export default function CampusAssistantDialog({ open, onClose }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const openerRef = useRef(null);
  const firstName = user?.name?.trim().split(/\s+/)[0];

  useEffect(() => {
    if (!open) return undefined;
    openerRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll("button:not(:disabled), textarea:not(:disabled), a[href]");
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      openerRef.current?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const ask = async (value = question) => {
    const prompt = value.trim();
    if (!prompt || sending) return;
    setQuestion("");
    setError("");
    setMessages((current) => [...current, { id: makeId(), role: "user", content: prompt }]);
    setSending(true);
    try {
      const response = await api.askCampusAssistant(prompt);
      setMessages((current) => [...current, {
        id: makeId(),
        role: "assistant",
        content: response.answer,
        sources: response.sources || [],
      }]);
    } catch (requestError) {
      const message = requestError.message === "Failed to fetch"
        ? "I couldn’t reach the CampusConnect server. Check that the backend is running, then try again."
        : (requestError.message || "I couldn’t answer that just now. Please try again.");
      setError(message);
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
    <button type="button" aria-label="Close Campus Assistant" onClick={onClose} className="assistant-backdrop absolute inset-0 cursor-default bg-[#100d0b]/75 backdrop-blur-sm" />
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="campus-assistant-title" className="assistant-panel relative flex h-[min(780px,calc(100dvh-1.5rem))] w-full max-w-3xl flex-col overflow-hidden rounded-[1.5rem] border border-[var(--cc-border)] bg-[var(--cc-surface)] shadow-2xl sm:h-[min(820px,calc(100dvh-3rem))]">
      <header className="relative flex items-center justify-between gap-4 border-b border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-4 sm:px-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--cc-primary)]/70 to-transparent" />
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--cc-primary)] text-white shadow-md"><Sparkles className="size-5" /></span>
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--cc-primary)]">CampusConnect</p><h2 id="campus-assistant-title" className="truncate text-base font-semibold text-[var(--cc-heading)] sm:text-lg">Campus Assistant</h2><p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--cc-text-soft)]"><span className="size-1.5 rounded-full bg-[var(--cc-success)]" /> Bennett campus guide</p></div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => { setMessages([]); setError(""); setQuestion(""); }} title="Start a new chat" aria-label="Start a new chat" className="focus-ring flex size-9 items-center justify-center rounded-xl text-[var(--cc-text-muted)] transition hover:bg-[var(--cc-surface-subtle)] hover:text-[var(--cc-primary)]"><MessageSquarePlus className="size-4" /></button>
          <button type="button" onClick={onClose} title="Close assistant" aria-label="Close Campus Assistant" className="focus-ring flex size-9 items-center justify-center rounded-xl text-[var(--cc-text-muted)] transition hover:bg-[var(--cc-surface-subtle)] hover:text-[var(--cc-heading)]"><X className="size-4" /></button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[var(--cc-bg)]/55 px-4 py-5 sm:px-7 sm:py-7" aria-live="polite">
        {!messages.length && <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center py-6 text-center">
          <div className="relative"><span className="absolute -inset-3 rounded-[1.75rem] bg-[var(--cc-primary-soft)]/70 blur-md" /><span className="relative flex size-14 items-center justify-center rounded-[1.35rem] border border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-primary)] shadow-sm"><Bot className="size-7" /></span></div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.15em] text-[var(--cc-primary)]">Your campus, at a glance</p>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--cc-heading)]">{firstName ? `Hi ${firstName}. What’s happening?` : "What’s happening on campus?"}</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[var(--cc-text-muted)]">Ask about events, hackathons, student tech clubs, campus stories, or FAQs. I’ll point you to published information from CampusConnect.</p>
          <div className="mt-6 grid w-full gap-2 sm:grid-cols-3">{suggestions.map((item) => <button key={item} type="button" onClick={() => ask(item)} disabled={sending} className="focus-ring min-h-14 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 text-left text-xs font-medium leading-5 text-[var(--cc-text)] shadow-[var(--cc-shadow-sm)] transition hover:-translate-y-0.5 hover:border-[var(--cc-primary)] hover:text-[var(--cc-primary)] disabled:opacity-50">{item}<span className="mt-1 block text-[10px] font-normal text-[var(--cc-text-soft)]">Ask CampusConnect</span></button>)}</div>
          <p className="mt-6 inline-flex items-center gap-1.5 text-[10px] text-[var(--cc-text-soft)]"><Check className="size-3 text-[var(--cc-success)]" /> Uses public campus information only</p>
        </div>}

        <div className="mx-auto max-w-2xl space-y-5">{messages.map((message) => <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><article className={`max-w-[92%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[85%] ${message.role === "user" ? "rounded-br-md bg-[var(--cc-primary)] text-white" : "rounded-bl-md border border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text)]"}`}><p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>{message.sources?.length > 0 && <div className="mt-3 space-y-2">{message.sources.map((source, index) => <Link key={`${source.type}-${source.title}-${index}`} to={source.href} onClick={onClose} className="block rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-3 transition hover:border-[var(--cc-primary)] hover:shadow-sm"><span className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--cc-primary)]">{source.type}</span><span className="mt-0.5 block text-sm font-semibold text-[var(--cc-heading)]">{source.title}</span>{(source.date || source.time || source.location) && <span className="mt-1 block text-xs text-[var(--cc-text-muted)]">{[source.date, source.time, source.location].filter(Boolean).join(" · ")}</span>}{source.summary && <span className="mt-1 line-clamp-3 block text-xs leading-5 text-[var(--cc-text-muted)]">{source.summary}</span>}</Link>)}</div>}</article></div>)}</div>
        {sending && <div className="mx-auto mt-5 flex max-w-2xl justify-start"><div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-3 text-xs text-[var(--cc-text-muted)] shadow-sm"><LoaderCircle className="size-4 animate-spin text-[var(--cc-primary)]" /> Looking through campus information…</div></div>}
        {error && <div role="alert" className="mx-auto mt-5 max-w-2xl rounded-xl border border-[var(--cc-danger)]/25 bg-[var(--cc-danger-soft)] px-4 py-3 text-sm text-[var(--cc-danger)]">{error}</div>}
      </div>

      <form onSubmit={(event) => { event.preventDefault(); ask(); }} className="border-t border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 py-3 sm:px-5 sm:py-4">
        <label htmlFor="assistant-question" className="sr-only">Ask CampusConnect a question</label>
        <div className="flex items-end gap-2 rounded-2xl border border-[var(--cc-border-strong)] bg-[var(--cc-bg)] p-2 transition focus-within:border-[var(--cc-primary)] focus-within:ring-2 focus-within:ring-[var(--cc-primary)]/10"><textarea ref={inputRef} id="assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); ask(); } }} rows={1} maxLength={1000} placeholder="Ask about events, clubs, hackathons, or FAQs…" className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-2 py-2.5 text-sm text-[var(--cc-text)] outline-none placeholder:text-[var(--cc-text-soft)]" /><Button type="submit" aria-label="Send question" disabled={!question.trim() || sending} loading={sending} className="size-10 min-h-10 shrink-0 rounded-xl p-0"><ArrowUp className="size-4" /></Button></div>
        <div className="mt-2 flex items-center justify-between gap-3 px-1"><p className="text-[9px] leading-4 text-[var(--cc-text-soft)]">Public campus information only · No student account or credential lookup</p><span className="shrink-0 text-[9px] tabular-nums text-[var(--cc-text-soft)]">{question.length}/1000</span></div>
      </form>
    </section>
  </div>;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
