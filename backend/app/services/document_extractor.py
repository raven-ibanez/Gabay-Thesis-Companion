import io
import re
from dataclasses import dataclass

import pymupdf
from docx import Document


@dataclass
class ExtractedDocument:
    full_text: str
    word_count: int
    page_count: int | None
    detected_headings: list[str]
    extraction_method: str
    warning: str | None = None


_HEADING_PATTERN = re.compile(
    r"^(chapter\s+\d+|1\.\d+|2\.\d+|3\.\d+|4\.\d+|5\.\d+|statement of the problem|"
    r"background of the study|scope and delimitations|review of related literature|"
    r"methodology|results and discussion|conclusions and recommendations)",
    re.IGNORECASE,
)


def _detect_headings(lines: list[str]) -> list[str]:
    headings: list[str] = []
    for raw in lines:
        line = raw.strip()
        if not line or len(line) > 120:
            continue
        if _HEADING_PATTERN.match(line):
            headings.append(line)
    return headings[:40]


def extract_text_from_docx(data: bytes) -> ExtractedDocument:
    """Extract paragraph and table text from a .docx manuscript using python-docx."""
    doc = Document(io.BytesIO(data))
    chunks: list[str] = []

    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            chunks.append(text)

    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                chunks.append(" | ".join(cells))

    full_text = "\n\n".join(chunks).strip()
    word_count = len([w for w in full_text.split() if w])
    headings = _detect_headings(chunks)

    warning = (
        "No readable text was extracted from this .docx file."
        if word_count == 0
        else None
    )
    return ExtractedDocument(
        full_text=full_text,
        word_count=word_count,
        page_count=None,
        detected_headings=headings,
        extraction_method="python-docx",
        warning=warning,
    )


def extract_text_from_pdf(data: bytes) -> ExtractedDocument:
    """Extract text from a text-based .pdf manuscript using PyMuPDF (fitz)."""
    page_texts: list[str] = []
    all_lines: list[str] = []

    with pymupdf.open(stream=data, filetype="pdf") as pdf_doc:
        page_count = len(pdf_doc)
        for page in pdf_doc:
            page_text = (page.get_text("text") or "").strip()
            if page_text:
                page_texts.append(page_text)
                all_lines.extend(page_text.splitlines())

    full_text = "\n\n".join(page_texts).strip()
    word_count = len([w for w in full_text.split() if w])
    headings = _detect_headings(all_lines)

    warning = (
        "PDF appears to be image-only or scanned (0 selectable words found). "
        "Please upload a text-based PDF or .docx for automated manuscript evaluation."
        if word_count == 0
        else None
    )
    return ExtractedDocument(
        full_text=full_text,
        word_count=word_count,
        page_count=page_count,
        detected_headings=headings,
        extraction_method="PyMuPDF (fitz)",
        warning=warning,
    )


def extract_manuscript_text(data: bytes, mime_type: str, file_name: str) -> ExtractedDocument:
    lower_name = (file_name or "").lower()
    if (
        mime_type == "application/pdf"
        or lower_name.endswith(".pdf")
    ):
        return extract_text_from_pdf(data)

    if (
        mime_type
        == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        or lower_name.endswith(".docx")
    ):
        return extract_text_from_docx(data)

    return ExtractedDocument(
        full_text="",
        word_count=0,
        page_count=None,
        detected_headings=[],
        extraction_method="unsupported",
        warning=(
            "Legacy .doc binary format does not support direct text extraction. "
            "Upload .docx or text-based .pdf for AI-ready section extraction."
        ),
    )
