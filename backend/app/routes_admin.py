"""The admin page's API: a look at the numbers, and adding, fixing and hiding questions.

The page is on only when EXAMAPP_ADMIN_PASSWORD is set to twelve characters or
more. Signing in returns a pass that the page sends back in X-Admin-Token.
"""

from __future__ import annotations

import hmac
import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .accounts import admin_token
from .catalog import QuestionError, add_questions, clean_question, question_uid, subjects_of
from .deps import client_ip, get_db, require_admin
from .models import Attempt, Question, Response, Subject, Test, Track, User
from .routes_study import pool_sizes

router = APIRouter(prefix="/api/admin")
guarded = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin)])

DAY = 86400
PAGE_SIZE = 25
MAX_IMPORT = 2000


class LoginBody(BaseModel):
    password: str


class QuestionBody(BaseModel):
    track: str
    question: dict


class ImportBody(BaseModel):
    track: str
    questions: list[dict] = Field(max_length=MAX_IMPORT)


def _track(db: Session, slug: str) -> Track:
    track = db.scalar(select(Track).where(Track.slug == slug))
    if track is None:
        raise HTTPException(status_code=404, detail="There is no such exam.")
    return track


def admin_question_json(question: Question, subject_slug: str) -> dict:
    return {
        "id": question.id,
        "subject": subject_slug,
        "topic": question.topic,
        "kind": question.kind,
        "lang": question.lang,
        "difficulty": question.difficulty,
        "text": question.text,
        "options": question.options,
        "answer": question.answer,
        "explanation": question.explanation,
        "active": question.active,
    }


@router.get("/status")
def status(request: Request) -> dict:
    return {"enabled": bool(request.app.state.admin_password)}


@router.post("/login")
def login(body: LoginBody, request: Request) -> dict:
    password = request.app.state.admin_password
    if not password:
        raise HTTPException(status_code=404, detail="The admin page is switched off.")
    if not request.app.state.admin_throttle.allow(client_ip(request)):
        raise HTTPException(status_code=429, detail="Too many tries. Wait a quarter of an hour.")
    if not hmac.compare_digest(body.password.encode(), password.encode()):
        raise HTTPException(status_code=401, detail="That is not the admin password.")
    return {"token": admin_token(password)}


@guarded.get("/overview")
def overview(db: Session = Depends(get_db)) -> dict:
    now = time.time()
    count = lambda query: db.scalar(query) or 0  # noqa: E731
    people = select(func.count()).select_from(User)
    counts: dict[tuple[int, str, bool], int] = {}
    for subject_id, kind, active, total in db.execute(
        select(Question.subject_id, Question.kind, Question.active, func.count()).group_by(
            Question.subject_id, Question.kind, Question.active
        )
    ):
        counts[(subject_id, kind, active)] = total
    pools = pool_sizes(db)
    all_subjects = db.scalars(select(Subject).order_by(Subject.position)).all()
    all_tests = db.scalars(select(Test).where(Test.active).order_by(Test.position)).all()

    tracks = []
    for track in db.scalars(select(Track).order_by(Track.position)):
        subjects = [subject for subject in all_subjects if subject.track_id == track.id]
        by_slug = {subject.slug: subject for subject in subjects}
        tests = []
        for test in all_tests:
            if test.track_id != track.id:
                continue
            needed: dict[str, int] = {}
            for section in test.sections:
                needed[section["subject"]] = needed.get(section["subject"], 0) + section["count"]
            short = [
                {"subject": by_slug[slug].name, "have": pools.get(by_slug[slug].id, 0), "need": need}
                for slug, need in needed.items()
                if pools.get(by_slug[slug].id, 0) < need
            ]
            tests.append({"slug": test.slug, "name": test.name, "ready": not short, "short": short})
        tracks.append(
            {
                "slug": track.slug,
                "name": track.name,
                "subjects": [
                    {
                        "slug": subject.slug,
                        "name": subject.name,
                        "mcq": counts.get((subject.id, "mcq", True), 0),
                        "qa": counts.get((subject.id, "qa", True), 0),
                        "hidden": counts.get((subject.id, "mcq", False), 0) + counts.get((subject.id, "qa", False), 0),
                    }
                    for subject in subjects
                ],
                "tests": tests,
            }
        )
    return {
        "people": {
            "total": count(people),
            "accounts": count(people.where(User.email.is_not(None))),
            "active_today": count(people.where(User.seen_at > now - DAY)),
            "new_this_week": count(people.where(User.created_at > now - 7 * DAY)),
        },
        "answers": count(select(func.count()).select_from(Response)),
        "tests_taken": count(select(func.count()).select_from(Attempt).where(Attempt.submitted_at.is_not(None))),
        "tracks": tracks,
    }


@guarded.get("/questions")
def questions(
    track: str,
    subject: str | None = None,
    kind: Literal["mcq", "qa"] | None = None,
    show: Literal["live", "hidden", "all"] = "live",
    q: str | None = None,
    page: int = Query(1, ge=1),
    db: Session = Depends(get_db),
) -> dict:
    subjects = subjects_of(db, _track(db, track))
    slugs = {item.id: slug for slug, item in subjects.items()}
    wanted = [subjects[subject].id] if subject in subjects else list(slugs)
    where = [Question.subject_id.in_(wanted)]
    if kind:
        where.append(Question.kind == kind)
    if show != "all":
        where.append(Question.active.is_(show == "live"))
    if q and q.strip():
        needle = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        where.append(Question.text.ilike(f"%{needle}%", escape="\\"))
    total = db.scalar(select(func.count()).select_from(Question).where(*where)) or 0
    rows = db.scalars(
        select(Question).where(*where).order_by(Question.id.desc()).offset((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
    )
    return {
        "total": total,
        "page": page,
        "pages": max(1, -(-total // PAGE_SIZE)),
        "questions": [admin_question_json(row, slugs[row.subject_id]) for row in rows],
    }


@guarded.post("/questions")
def create_question(body: QuestionBody, db: Session = Depends(get_db)) -> dict:
    track = _track(db, body.track)
    try:
        item = clean_question(body.question, subjects_of(db, track).keys())
    except QuestionError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    added, _ = add_questions(db, track, [item])
    if not added:
        raise HTTPException(status_code=409, detail="This question is already in the bank.")
    db.commit()
    return {"added": 1}


@guarded.put("/questions/{question_id}")
def update_question(question_id: int, body: QuestionBody, db: Session = Depends(get_db)) -> dict:
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="There is no such question.")
    track = _track(db, body.track)
    subjects = subjects_of(db, track)
    try:
        item = clean_question(body.question, subjects.keys())
    except QuestionError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    uid = question_uid(track.slug, item["subject"], item["text"])
    if db.scalar(select(Question.id).where(Question.uid == uid, Question.id != question.id)) is not None:
        raise HTTPException(status_code=409, detail="Another question already has this text.")
    question.uid = uid
    question.subject_id = subjects[item["subject"]].id
    for field in ("topic", "kind", "lang", "difficulty", "text", "options", "answer", "explanation"):
        setattr(question, field, item[field])
    db.commit()
    return {"question": admin_question_json(question, item["subject"])}


@guarded.delete("/questions/{question_id}")
def hide_question(question_id: int, db: Session = Depends(get_db)) -> dict:
    """Takes a question out of practice and new tests. It stays in old results."""
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="There is no such question.")
    question.active = False
    db.commit()
    return {"active": False}


@guarded.post("/questions/{question_id}/restore")
def restore_question(question_id: int, db: Session = Depends(get_db)) -> dict:
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="There is no such question.")
    question.active = True
    db.commit()
    return {"active": True}


@guarded.post("/import")
def import_questions(body: ImportBody, db: Session = Depends(get_db)) -> dict:
    """Adds many questions at once, in the format of the seed files. All or nothing:
    if any question is wrong, none is added and each problem is listed."""
    track = _track(db, body.track)
    subjects = subjects_of(db, track)
    items, errors = [], []
    for index, raw in enumerate(body.questions):
        try:
            items.append(clean_question(raw, subjects.keys()))
        except QuestionError as error:
            errors.append({"number": index + 1, "message": str(error)})
    if errors:
        return {"added": 0, "duplicates": 0, "errors": errors[:50], "problems": len(errors)}
    added, duplicates = add_questions(db, track, items)
    db.commit()
    return {"added": added, "duplicates": duplicates, "errors": [], "problems": 0}
