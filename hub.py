"""Combined FastAPI hub serving Snake Quest 2.5D (/snake/) and Linear Equation Trainer (/math/)."""

import importlib.util
import os
import sys
import uuid
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
import uvicorn

HERE = Path(__file__).resolve().parent
SNAKE_DIR = HERE if (HERE / "static").is_dir() else HERE / "snake-game"
MATH_DIR = (
    HERE.parent / "linear-equations"
    if (HERE.parent / "linear-equations").is_dir()
    else HERE / "linear-equations"
)


def load_module(name: str, file_path: Path):
    spec = importlib.util.spec_from_file_location(name, str(file_path))
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


sys.path.insert(0, str(MATH_DIR))
snake_server = load_module("snake_server", SNAKE_DIR / "server.py")
math_server = load_module("math_server", MATH_DIR / "server.py")

hub = FastAPI(title="Apps Hub")


@hub.get("/", response_class=HTMLResponse)
async def home():
    return """<!doctype html>
<html><body style="font-family:system-ui;padding:40px;background:#0f172a;color:#f8fafc">
  <h1>Apps Hub</h1>
  <ul>
    <li><a style="color:#4ade80;font-size:20px" href="/snake/">Snake Quest 2.5D</a></li>
    <li><a style="color:#60a5fa;font-size:20px" href="/math/">Linear Equation Trainer</a></li>
  </ul>
</body></html>"""


@hub.get("/snake")
async def snake_redirect():
    return RedirectResponse("/snake/")


hub.mount("/snake", snake_server.app)


@hub.get("/math")
async def math_redirect():
    return RedirectResponse("/math/")


@hub.get("/math/")
async def math_index():
    return FileResponse(str(math_server.INDEX_PATH), headers={"Cache-Control": "no-store"})


@hub.get("/math/api/health")
async def math_health():
    return {"status": "ok"}


@hub.post("/math/api/equation")
async def math_new_equation(request: Request):
    raw_body = await request.body()
    body = await request.json() if raw_body else {}
    num_vars = math_server._parse_num_vars(body.get("num_vars", 1))
    if num_vars is None:
        return JSONResponse({"error": "Invalid num_vars."}, status_code=400)
    pic_raw = body.get("picture_mode", False)
    pic = (
        pic_raw
        if isinstance(pic_raw, bool)
        else str(pic_raw).strip().lower() in ("1", "true", "yes", "on")
    )
    session = math_server.LinearEquationHandler.store.create(num_vars, picture_mode=pic)
    return JSONResponse(session.public_payload(), headers={"Cache-Control": "no-store"})


@hub.post("/math/api/check")
async def math_check(request: Request):
    body = await request.json()
    store = math_server.LinearEquationHandler.store
    session = store.get(body.get("problem_id", ""))
    if session is None:
        return JSONResponse(
            {"error": "Equation session expired. Please load a new problem."},
            status_code=404,
        )

    prob = session.problem
    raw_answers = body.get("answers") or {}
    guesses = {}
    for var in prob.variables:
        val = math_server._parse_int_answer(raw_answers.get(var))
        if val is None:
            return JSONResponse(
                {
                    "error": (
                        "Please enter a valid whole integer for each variable "
                        f"({', '.join(prob.variables)})."
                    )
                },
                status_code=400,
            )
        guesses[var] = val

    with store._lock:
        if session.finished:
            return JSONResponse(
                {"error": "This problem is already finished. Load a new one."},
                status_code=409,
            )
        if all(guesses[v] == prob.solutions[v] for v in prob.variables):
            session.finished = True
            next_session = math_server.ProblemSession(
                problem_id=uuid.uuid4().hex,
                problem=math_server.generate_problem(
                    prob.num_vars, picture_mode=session.picture_mode
                ),
                picture_mode=session.picture_mode,
            )
            store._sessions[next_session.problem_id] = next_session
            while len(store._sessions) > store._capacity:
                store._sessions.popitem(last=False)
            sol_text = math_server._format_solution_summary(
                prob.solutions, prob.variables
            )
            return {
                "correct": True,
                "num_vars": prob.num_vars,
                "variables": list(prob.variables),
                "equations": list(prob.equations),
                "solutions": dict(prob.solutions),
                "attempts": session.attempts,
                "max_attempts": session.max_attempts,
                "message": f"Congratulations! {sol_text} is correct.",
                "next_problem": next_session.public_payload(),
            }

        session.attempts += 1
        session.wrong_guesses.append(guesses)
        revealed = session.attempts >= session.max_attempts
        if revealed:
            session.finished = True
        payload = {
            "correct": False,
            "attempts": session.attempts,
            "max_attempts": session.max_attempts,
            "revealed": revealed,
            "wrong_guesses": list(session.wrong_guesses),
        }
        if revealed:
            payload.update(
                {
                    "num_vars": prob.num_vars,
                    "variables": list(prob.variables),
                    "equations": list(prob.equations),
                    "solutions": dict(prob.solutions),
                    "steps": [s.to_dict() for s in prob.steps],
                    "verification": prob.verification,
                    "message": (
                        f"You've used all {session.max_attempts} attempts. "
                        "Review the step-by-step solution below."
                    ),
                }
            )
        else:
            rem = session.max_attempts - session.attempts
            noun = "attempt" if rem == 1 else "attempts"
            summary = math_server._format_solution_summary(
                guesses, prob.variables
            )
            payload["message"] = (
                f"Not quite! ({summary}) isn't right — {rem} {noun} remaining."
            )
        return payload


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    uvicorn.run(hub, host="0.0.0.0", port=port)
