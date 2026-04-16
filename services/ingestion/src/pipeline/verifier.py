import os
import base64
from pathlib import Path

from google import genai

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

client = genai.Client(api_key=GEMINI_API_KEY)

VERIFICATION_PROMPT = """You are a hardware documentation verification agent.

Compare the following GENERATED MARKDOWN against the SOURCE PDF page images provided.

RULES:
1. Check every numerical value (voltages, currents, frequencies, timing, pin numbers).
2. Check every RTL/HDL code snippet for syntax accuracy.
3. Check every table — row counts, column headers, and cell values must match exactly.
4. If anything is WRONG, return the corrected Markdown.
5. If everything is CORRECT, return the original Markdown unchanged.

Return ONLY the Markdown content (with frontmatter). Set the `verified` field to `true` in the frontmatter if verified correct.

GENERATED MARKDOWN:
```
{markdown_content}
```
"""


async def verify_against_source(
    atoms: list[dict],
    pdf_path: Path,
) -> list[dict]:
    pdf_bytes = pdf_path.read_bytes()
    pdf_b64 = base64.b64encode(pdf_bytes).decode()

    verified_atoms = []

    for atom in atoms:
        prompt = VERIFICATION_PROMPT.format(markdown_content=atom["content"])

        response = client.models.generate_content(
            model="gemini-3-pro",
            contents=[
                {
                    "parts": [
                        {
                            "inline_data": {
                                "mime_type": "application/pdf",
                                "data": pdf_b64,
                            }
                        },
                        {"text": prompt},
                    ]
                }
            ],
        )

        corrected_content = response.text.strip()

        if corrected_content.startswith("```"):
            corrected_content = corrected_content.strip("`").strip()
            if corrected_content.startswith("markdown"):
                corrected_content = corrected_content[8:].strip()

        atom["content"] = corrected_content
        atom["frontmatter"]["verified"] = True
        verified_atoms.append(atom)

    return verified_atoms
