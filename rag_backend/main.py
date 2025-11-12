from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
from pydantic import BaseModel
from pypdf import PdfReader
import re

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # replace with your frontend origin later
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "helloo worldd"}

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

def clean_text(txt: str) -> str:
    txt = txt.replace("\x00", "")
    txt = re.sub(r"[ \t]+", " ", txt)
    txt = re.sub(r"\n{3,}", "\n\n", txt)
    return txt.strip()

def extract_text(file_path: Path) -> tuple[str, int]:
    reader = PdfReader(str(file_path))
    pieces = []
    extracted_chars = 0
    for i, page in enumerate(reader.pages):
        t = (page.extract_text() or "").strip()
        extracted_chars += len(t)
        pieces.append(f"\n\n--- Page {i+1} ---\n{t}")
    full_text = clean_text("".join(pieces))
    return full_text, extracted_chars


class ExtractRequest(BaseModel):
    filename: str

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")
    file_path = UPLOAD_DIR / file.filename
    with open(file_path, "wb") as f:
        f.write(await file.read())

    try:
        text, real_chars = extract_text(file_path)   # <- unpack here
    except HTTPException:
        text, real_chars = "", 0

    txt_path = file_path.with_suffix(".txt")
    txt_path.write_text(text, encoding="utf-8", errors="ignore")  # <- text is str

    preview = (
        (text[:1500] + "…") if real_chars > 0 and len(text) > 1500
        else (text if real_chars > 0 else "")
    )

    return {
        "message": "File uploaded successfully",
        "filename": file.filename,
        "text_preview": preview,
        "text_len": real_chars,          # only real extracted chars
        "maybe_scanned": (real_chars == 0)
    }


@app.post("/extract_text")
def extract_text_endpoint(req: ExtractRequest):
    file_path = UPLOAD_DIR / req.filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found.")
    text, real_chars = extract_text(file_path)      # <- unpack
    file_path.with_suffix(".txt").write_text(text, encoding="utf-8", errors="ignore")
    return {"text": text, "text_len": real_chars}
