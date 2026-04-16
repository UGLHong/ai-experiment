import re
import hashlib
from datetime import datetime, timezone

import tiktoken
import yaml

TOKENIZER = tiktoken.get_encoding("cl100k_base")
MAX_TOKENS = 1000


def _count_tokens(text: str) -> int:
    return len(TOKENIZER.encode(text))


def _generate_id(file_name: str, section_title: str) -> str:
    raw = f"{file_name}::{section_title}"
    return hashlib.sha256(raw.encode()).hexdigest()[:12]


def _split_by_headings(markdown: str) -> list[dict]:
    sections = []
    current_heading = "Overview"
    current_lines: list[str] = []

    for line in markdown.split("\n"):
        heading_match = re.match(r"^(#{1,3})\s+(.+)", line)
        if heading_match and current_lines:
            sections.append({
                "title": current_heading,
                "body": "\n".join(current_lines).strip(),
            })
            current_heading = heading_match.group(2).strip()
            current_lines = []
        else:
            current_lines.append(line)

    if current_lines:
        sections.append({
            "title": current_heading,
            "body": "\n".join(current_lines).strip(),
        })

    return sections


def _further_split(section: dict) -> list[dict]:
    body = section["body"]
    if _count_tokens(body) <= MAX_TOKENS:
        return [section]

    paragraphs = re.split(r"\n{2,}", body)
    chunks: list[dict] = []
    current_chunk: list[str] = []
    current_tokens = 0
    part_index = 1

    for paragraph in paragraphs:
        para_tokens = _count_tokens(paragraph)
        if current_tokens + para_tokens > MAX_TOKENS and current_chunk:
            chunks.append({
                "title": f"{section['title']} (Part {part_index})",
                "body": "\n\n".join(current_chunk),
            })
            part_index += 1
            current_chunk = []
            current_tokens = 0

        current_chunk.append(paragraph)
        current_tokens += para_tokens

    if current_chunk:
        title = (
            f"{section['title']} (Part {part_index})"
            if part_index > 1
            else section["title"]
        )
        chunks.append({"title": title, "body": "\n\n".join(current_chunk)})

    return chunks


def _detect_category(title: str, body: str) -> str:
    lower = (title + " " + body).lower()
    if any(kw in lower for kw in ["pinout", "pin assignment", "ball map"]):
        return "pinout"
    if any(kw in lower for kw in ["protocol", "spi", "i2c", "jtag", "uart"]):
        return "protocol"
    if any(kw in lower for kw in ["rtl", "verilog", "vhdl", "hdl", "register"]):
        return "rtl"
    if any(kw in lower for kw in ["dsl", "grammar", "syntax", "language"]):
        return "dsl"
    return "general"


def _extract_part_ids(text: str) -> list[str]:
    pattern = r"\b(LIF-[A-Z0-9]+|LCMXO[0-9A-Z\-]+|ICE[0-9A-Z\-]+|LFMEC[0-9A-Z\-]+)\b"
    return list(set(re.findall(pattern, text)))


def atomize_document(
    raw_markdown: str,
    source_file_name: str,
    source_url: str | None = None,
) -> list[dict]:
    slug_base = re.sub(r"[^a-z0-9]+", "-", source_file_name.lower().rsplit(".", 1)[0])

    sections = _split_by_headings(raw_markdown)

    atoms = []
    for section in sections:
        for chunk in _further_split(section):
            atom_id = _generate_id(source_file_name, chunk["title"])
            part_ids = _extract_part_ids(chunk["body"])
            category = _detect_category(chunk["title"], chunk["body"])

            slug = re.sub(r"[^a-z0-9]+", "-", chunk["title"].lower()).strip("-")
            file_path = f"{slug_base}/{slug}.md"

            frontmatter = {
                "id": atom_id,
                "title": chunk["title"],
                "source": source_file_name,
                "source_url": source_url,
                "part_ids": part_ids,
                "category": category,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "verified": False,
            }

            fm_str = yaml.dump(frontmatter, default_flow_style=False)
            content = f"---\n{fm_str}---\n\n# {chunk['title']}\n\n{chunk['body']}"

            atoms.append({
                "path": file_path,
                "content": content,
                "frontmatter": frontmatter,
            })

    return atoms
