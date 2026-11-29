from flask import Blueprint, request

from ..services.assistant_service import answer_campus_question
from ..utils.auth import get_current_user
from ..utils.response import failure, success


assistant_bp = Blueprint("assistant", __name__)


@assistant_bp.post("/chat")
def chat():
    if not get_current_user():
        return failure("Please sign in to use the CampusConnect assistant.", 401)

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return failure("Enter a question to get started.", 400)
    question = " ".join(str(data.get("question", "")).split())
    if not question:
        return failure("Enter a question to get started.", 400)
    if len(question) > 1000:
        return failure("Questions must be 1,000 characters or fewer.", 400)

    try:
        return success(answer_campus_question(question), "Campus information retrieved.")
    except Exception:
        return failure("The campus assistant is unavailable right now. Please try again shortly.", 500)
