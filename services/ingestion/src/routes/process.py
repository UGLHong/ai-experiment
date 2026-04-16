import base64
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.pipeline.extractor import extract_pdf_to_markdown
from src.pipeline.structurer import atomize_document
from src.pipeline.verifier import verify_against_source
from src.pipeline.linker import generate_wiki_links

router = APIRouter()


class ProcessRequest(BaseModel):
    file_name: str
    file_data: str
    source_url: str | None = None


class MarkdownFile(BaseModel):
    path: str
    content: str
    frontmatter: dict


class ImageFile(BaseModel):
    path: str
    data: str


class ProcessResponse(BaseModel):
    task_id: str
    markdown_files: list[MarkdownFile]
    images: list[ImageFile]


@router.post("/process", response_model=ProcessResponse)
async def process_pdf(request: ProcessRequest):
    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)

        pdf_path = tmp_path / request.file_name
        pdf_path.write_bytes(base64.b64decode(request.file_data))

        try:
            raw_md, images = extract_pdf_to_markdown(pdf_path, tmp_path / "output")
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Extraction failed: {exc}")

        atoms = atomize_document(raw_md, request.file_name, request.source_url)

        verified_atoms = await verify_against_source(atoms, pdf_path)

        linked_atoms = generate_wiki_links(verified_atoms)

        markdown_files = [
            MarkdownFile(
                path=atom["path"],
                content=atom["content"],
                frontmatter=atom["frontmatter"],
            )
            for atom in linked_atoms
        ]

        encoded_images = [
            ImageFile(
                path=img.name,
                data=base64.b64encode(img.read_bytes()).decode(),
            )
            for img in images
        ]

        return ProcessResponse(
            task_id=pdf_path.stem,
            markdown_files=markdown_files,
            images=encoded_images,
        )
