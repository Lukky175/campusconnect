"""Campus-only retrieval and answer composition.

The retrieval corpus is intentionally limited to published public content.
No user, registration, feed, moderation, or admin collection is queried here.
"""
import html
import re
import threading
import time
from datetime import datetime, timezone

from ..extensions import mongo


MAX_RESULTS = 5
CORPUS_CACHE_SECONDS = 30
_corpus_cache = {"expires_at": 0.0, "documents": None}
_corpus_cache_lock = threading.Lock()
STOP_WORDS = {
    "a", "about", "an", "and", "are", "can", "could", "do", "does", "for", "from",
    "give", "have", "i", "in", "is", "it", "me", "of", "on", "please", "tell", "the",
    "there", "to", "us", "we", "what", "when", "where", "which", "who", "with", "you",
    "your", "our", "any", "some", "show", "find", "know", "latest", "recent", "new",
}
SENSITIVE_QUERY = re.compile(
    r"\b(password|passcode|credentials?|login\s+details|secret|access\s+token|email|phone|mobile|"
    r"roll\s*(?:no\.?|number)|enrollment\s*(?:id|no\.?|number)|(?:student|user|admin|person)\s*id|"
    r"personal\s+(?:information|details)|account\s+details|(?:user|student)\s+details|profile\s+(?:of|for)|who\s+is|date\s+of\s+birth|\b(?:email|phone|mobile)\s+(?:of|for)\s+(?:a\s+)?(?:user|student|person|admin)|"
    r"\b[\w.-]+['’]s\s+(?:email|phone|mobile|roll\s*(?:no\.?|number)|enrollment)\b|"
    r"\b(?:email|phone|mobile|contact\s+number)\b.{0,50}\b(?:of|for|belonging\s+to)\b)",
    re.IGNORECASE,
)
SENSITIVE_CONTENT = re.compile(
    r"\b(password|passcode|credentials?|roll\s*(?:no\.?|number)|enrollment\s*(?:id|no\.?|number)|student\s*id)\b",
    re.IGNORECASE,
)
EMAIL = re.compile(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b")
PHONE = re.compile(r"(?<!\w)(?:\+?\d[\d .()/-]{8,}\d)(?!\w)")
TAG = re.compile(r"<[^>]*>")


def _tokens(text):
    words = re.findall(r"[a-z0-9]+", str(text or "").lower())
    normalized = []
    for word in words:
        if word.endswith("ies") and len(word) > 4:
            word = word[:-3] + "y"
        elif word.endswith("s") and len(word) > 4 and not word.endswith("ss"):
            word = word[:-1]
        if word not in STOP_WORDS and len(word) > 1:
            normalized.append(word)
    return normalized


def _clean(value, limit=1000):
    value = html.unescape(TAG.sub(" ", str(value or "")))
    value = EMAIL.sub("[contact details hidden]", value)
    value = PHONE.sub("[contact details hidden]", value)
    return " ".join(value.split())[:limit]


def _date_text(value):
    if isinstance(value, datetime):
        date = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return date.astimezone(timezone.utc).strftime("%b %d, %Y")
    if isinstance(value, str):
        try:
            date = datetime.fromisoformat(value.replace("Z", "+00:00"))
            date = date if date.tzinfo else date.replace(tzinfo=timezone.utc)
            return date.astimezone(timezone.utc).strftime("%b %d, %Y")
        except ValueError:
            pass
    return _clean(value, 80)


def _event_documents():
    projection = {
        "title": 1, "slug": 1, "type": 1, "description": 1, "details": 1,
        "date": 1, "time": 1, "start_date": 1, "location": 1, "mode": 1,
        "tags": 1, "highlights": 1, "status": 1, "created_at": 1,
    }
    return [{
        "kind": "event",
        "title": _clean(row.get("title"), 180),
        "slug": _clean(row.get("slug"), 180),
        "category": _clean(row.get("type"), 80),
        "summary": _clean(row.get("description") or row.get("details") or "", 700),
        "date": _date_text(row.get("start_date") or row.get("date")),
        "date_sort": row.get("start_date") or row.get("date"),
        "time": _clean(row.get("time"), 80),
        "location": _clean(row.get("location"), 160),
        "mode": _clean(row.get("mode"), 60),
        "tags": " ".join(_clean(item, 60) for item in (row.get("tags") or [])[:12]),
        "created_at": row.get("created_at"),
    } for row in mongo.db.events.find({"status": "published"}, projection).sort("created_at", -1).limit(100)]


def _club_documents():
    projection = {"name": 1, "short_name": 1, "slug": 1, "category": 1, "summary": 1, "description": 1, "focus_areas": 1}
    return [{
        "kind": "club",
        "title": _clean(row.get("name"), 180),
        "short_name": _clean(row.get("short_name"), 80),
        "slug": _clean(row.get("slug"), 180),
        "category": _clean(row.get("category"), 100),
        "summary": _clean(row.get("summary") or row.get("description") or "", 700),
        "tags": " ".join(_clean(item, 60) for item in (row.get("focus_areas") or [])[:12]),
    } for row in mongo.db.clubs.find({"status": "published"}, projection).sort([("display_order", 1), ("name", 1)]).limit(100)]


def _faq_documents():
    settings = mongo.db.website_settings.find_one({"_id": "public"}, {"faqs": 1}) or {}
    return [{
        "kind": "faq",
        "title": _clean(item.get("question"), 300),
        "summary": _clean(item.get("answer"), 1000),
    } for item in settings.get("faqs", []) if isinstance(item, dict) and item.get("question") and item.get("answer")]


def _blog_documents():
    projection = {"title": 1, "slug": 1, "excerpt": 1, "tags": 1, "status": 1, "published_at": 1}
    return [{
        "kind": "blog",
        "title": _clean(row.get("title"), 180),
        "slug": _clean(row.get("slug"), 180),
        "summary": _clean(row.get("excerpt"), 700),
        "tags": " ".join(_clean(item, 60) for item in (row.get("tags") or [])[:12]),
        "created_at": row.get("published_at"),
    } for row in mongo.db.blogs.find({"status": "published"}, projection).sort("published_at", -1).limit(100)]


def _corpus():
    docs = _event_documents() + _club_documents() + _faq_documents() + _blog_documents()
    return [doc for doc in docs if doc.get("title") and not SENSITIVE_CONTENT.search(f"{doc.get('title', '')} {doc.get('summary', '')}")]


def _cached_corpus():
    """Reuse the small public search corpus across chat requests for 30 seconds."""
    now = time.monotonic()
    if _corpus_cache["documents"] is not None and now < _corpus_cache["expires_at"]:
        return _corpus_cache["documents"]
    with _corpus_cache_lock:
        now = time.monotonic()
        if _corpus_cache["documents"] is None or now >= _corpus_cache["expires_at"]:
            documents = _corpus()
            _corpus_cache["documents"] = documents
            _corpus_cache["expires_at"] = now + CORPUS_CACHE_SECONDS
        return _corpus_cache["documents"]


def _relevance(question, doc):
    query_tokens = set(_tokens(question))
    if not query_tokens:
        return 0
    title_tokens = set(_tokens(doc.get("title")))
    category_tokens = set(_tokens(doc.get("category")))
    tag_tokens = set(_tokens(doc.get("tags")))
    body_tokens = set(_tokens(doc.get("summary")))
    short_name_tokens = set(_tokens(doc.get("short_name")))
    score = sum(4 for token in query_tokens & title_tokens)
    score += sum(3 for token in query_tokens & category_tokens)
    score += sum(3 for token in query_tokens & tag_tokens)
    score += sum(4 for token in query_tokens & short_name_tokens)
    score += sum(1 for token in query_tokens & body_tokens)
    intents = {
        "event": {"event", "hackathon", "workshop", "seminar", "conference", "fest", "competition"},
        "club": {"club", "society", "community", "communities"},
        "faq": {"faq", "question", "answer"},
        "blog": {"blog", "story", "stories", "article"},
    }
    if query_tokens & intents.get(doc["kind"], set()):
        score += 2
    if doc.get("short_name") and doc["short_name"].lower() in question.lower():
        score += 8
    if doc.get("title") and doc["title"].lower() in question.lower():
        score += 8
    return score


def _parse_event_date(doc):
    raw = doc.get("date_sort")
    if not raw:
        return None
    for value in (raw, raw.replace("Z", "+00:00") if isinstance(raw, str) else raw):
        if isinstance(value, datetime):
            date = value
        elif isinstance(value, str):
            try:
                date = datetime.fromisoformat(value)
            except ValueError:
                continue
        else:
            continue
        return date.replace(tzinfo=timezone.utc) if date.tzinfo is None else date
    return None


def _sort_results(question, results):
    lowered = question.lower()
    if any(word in lowered for word in ("upcoming", "next", "coming")):
        now = datetime.now(timezone.utc)
        dated = [doc for doc in results if doc["kind"] == "event" and _parse_event_date(doc) and _parse_event_date(doc) >= now]
        other = [doc for doc in results if doc not in dated]
        dated.sort(key=lambda doc: _parse_event_date(doc))
        return dated + other
    if any(word in lowered for word in ("latest", "recent", "newest", "new")):
        events = [doc for doc in results if doc["kind"] == "event"]
        others = [doc for doc in results if doc["kind"] != "event"]
        events.sort(key=lambda doc: _timestamp(doc.get("created_at")), reverse=True)
        return events + others
    return results


def _is_campus_question(question, corpus):
    tokens = set(_tokens(question))
    campus_terms = {
        "bennett", "campus", "university", "campusconnect", "event", "hackathon", "workshop",
        "seminar", "contest", "club", "society", "community", "faq", "blog", "story", "registration",
        "fest", "conference", "competition",
    }
    if tokens & campus_terms:
        return True
    lowered = question.lower()
    return any(
        doc.get("title", "").lower() in lowered
        or (doc.get("short_name") and doc["short_name"].lower() in lowered)
        for doc in corpus
    )


def _timestamp(value):
    if isinstance(value, datetime):
        date = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return date.timestamp()
    if isinstance(value, str):
        try:
            date = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return (date if date.tzinfo else date.replace(tzinfo=timezone.utc)).timestamp()
        except ValueError:
            return 0
    return 0


def _source(doc):
    kind = doc["kind"]
    if kind == "event":
        return {"type": "Event", "title": doc["title"], "href": f"/events/{doc['slug']}" if doc.get("slug") else "/events", "summary": doc.get("summary", ""), "date": doc.get("date", ""), "time": doc.get("time", ""), "location": doc.get("location", "")}
    if kind == "club":
        return {"type": "Tech club", "title": doc["title"], "href": "/dashboard/clubs", "summary": doc.get("summary", "")}
    if kind == "blog":
        return {"type": "Campus story", "title": doc["title"], "href": f"/blog/{doc['slug']}" if doc.get("slug") else "/blog", "summary": doc.get("summary", "")}
    return {"type": "FAQ", "title": doc["title"], "href": "/faq", "summary": doc.get("summary", "")}


def answer_campus_question(question):
    """Retrieve from allow-listed public campus records and compose a grounded answer."""
    normalized = " ".join(str(question or "").split())
    if SENSITIVE_QUERY.search(normalized):
        return {
            "answer": "I can’t provide passwords, roll or enrollment numbers, account details, or other personal information. I only help with public Bennett campus information.",
            "sources": [],
            "refused": True,
        }

    corpus = _cached_corpus()
    if not _is_campus_question(normalized, corpus):
        return {
            "answer": "I’m focused on Bennett campus information, so I can help with published events and hackathons, tech clubs, campus stories, and website FAQs.",
            "sources": [],
            "refused": True,
        }
    ranked = [(doc, _relevance(normalized, doc)) for doc in corpus]
    ranked = [(doc, score) for doc, score in ranked if score > 0]
    ranked.sort(key=lambda item: item[1], reverse=True)
    results = _sort_results(normalized, [doc for doc, _score in ranked])[:MAX_RESULTS]
    if not results:
        return {
            "answer": "I can help with published Bennett events and hackathons, tech clubs, campus stories, and website FAQs. I couldn’t find a relevant published record for that question.",
            "sources": [],
            "refused": False,
        }

    kinds = {doc["kind"] for doc in results}
    if kinds == {"event"}:
        intro = "Here are the published campus events I found."
    elif kinds == {"club"}:
        intro = "Here are the Bennett tech communities related to your question."
    elif kinds == {"faq"}:
        intro = "I found these answers in the CampusConnect FAQs."
    elif kinds == {"blog"}:
        intro = "Here are the published CampusConnect stories related to your question."
    else:
        intro = "Here’s the most relevant published information I found."
    return {"answer": intro, "sources": [_source(doc) for doc in results], "refused": False}
