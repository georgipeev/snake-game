"""FastAPI web server for Snake Quest 2.5D."""

from datetime import datetime, timezone
from pathlib import Path
import threading
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import uvicorn

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
HIGHSCORES_FILE = BASE_DIR / "highscores.txt"
MAX_HIGH_SCORES = 10
_SCORES_LOCK = threading.Lock()

app = FastAPI(title="Snake Quest 2.5D")


class HighScoreSubmission(BaseModel):
    name: str = Field(default="Anonymous", max_length=32)
    time_seconds: float = Field(..., gt=0, lt=86400)
    restarts: int = Field(..., ge=0, le=10000)


def _sanitize_name(raw_name: str) -> str:
    cleaned = " ".join(raw_name.replace("|", " ").split()).strip()
    return (cleaned[:24] if cleaned else "Anonymous")


def _score_sort_key(entry: dict) -> tuple[float, int, str]:
    return (float(entry["time_seconds"]), int(entry["restarts"]), str(entry["date"]))


def _read_highscores_unlocked() -> list[dict]:
    if not HIGHSCORES_FILE.is_file():
        return []
    entries: list[dict] = []
    for line in HIGHSCORES_FILE.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        parts = [p.strip() for p in stripped.split("|")]
        if len(parts) < 3:
            continue
        try:
            time_val = round(float(parts[0]), 1)
            restarts_val = int(parts[1])
            if time_val <= 0 or restarts_val < 0:
                continue
            name_val = _sanitize_name(parts[2])
            date_val = parts[3] if len(parts) >= 4 else ""
            entries.append(
                {
                    "name": name_val,
                    "time_seconds": time_val,
                    "restarts": restarts_val,
                    "date": date_val,
                }
            )
        except ValueError:
            continue
    entries.sort(key=_score_sort_key)
    return entries[:MAX_HIGH_SCORES]


def _write_highscores_unlocked(entries: list[dict]) -> None:
    lines = [
        "# Snake Quest 2.5D - Global High Scores",
        "# Format: time_seconds | restarts | name | recorded_at",
    ]
    for e in entries[:MAX_HIGH_SCORES]:
        lines.append(
            f"{e['time_seconds']:.1f} | {int(e['restarts'])} | {e['name']} | {e['date']}"
        )
    HIGHSCORES_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


def _qualifies(candidate: dict, existing: list[dict]) -> bool:
    if len(existing) < MAX_HIGH_SCORES:
        return True
    return _score_sort_key(candidate) < _score_sort_key(existing[-1])


@app.middleware("http")
async def disable_code_cache(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.endswith((".html", ".js", ".css")):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
async def index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/api/health")
async def health():
    return {"status": "ok", "game": "Snake Quest 2.5D"}


@app.get("/api/highscores")
async def get_highscores():
    with _SCORES_LOCK:
        scores = _read_highscores_unlocked()
    return JSONResponse(
        {"max_entries": MAX_HIGH_SCORES, "scores": scores},
        headers={"Cache-Control": "no-store"},
    )


@app.post("/api/highscores")
async def post_highscores(submission: HighScoreSubmission):
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    entry = {
        "name": _sanitize_name(submission.name),
        "time_seconds": round(float(submission.time_seconds), 1),
        "restarts": int(submission.restarts),
        "date": now_iso,
    }
    with _SCORES_LOCK:
        scores = _read_highscores_unlocked()
        if not _qualifies(entry, scores):
            return JSONResponse(
                {
                    "saved": False,
                    "qualifies": False,
                    "rank": None,
                    "max_entries": MAX_HIGH_SCORES,
                    "scores": scores,
                },
                headers={"Cache-Control": "no-store"},
            )
        scores.append(entry)
        scores.sort(key=_score_sort_key)
        scores = scores[:MAX_HIGH_SCORES]
        _write_highscores_unlocked(scores)
        rank = next(
            (i + 1 for i, item in enumerate(scores) if item is entry),
            None,
        )
    return JSONResponse(
        {
            "saved": True,
            "qualifies": True,
            "rank": rank,
            "max_entries": MAX_HIGH_SCORES,
            "scores": scores,
        },
        headers={"Cache-Control": "no-store"},
    )


if __name__ == "__main__":
    import os
    port = int(os.environ.get("PORT", "8085"))
    uvicorn.run(app, host="0.0.0.0", port=port)
