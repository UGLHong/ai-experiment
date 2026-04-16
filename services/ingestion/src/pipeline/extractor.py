from pathlib import Path
from mineru import Dripper


def extract_pdf_to_markdown(
    pdf_path: Path,
    output_dir: Path,
) -> tuple[str, list[Path]]:
    """
    Run MinerU extraction on a PDF.
    Returns the raw Markdown string and a list of extracted image paths.
    """
    output_dir.mkdir(parents=True, exist_ok=True)

    dripper = Dripper()
    dripper.parse(
        str(pdf_path),
        output_dir=str(output_dir),
        output_format="markdown",
    )

    md_files = list(output_dir.glob("**/*.md"))
    if not md_files:
        raise RuntimeError(f"MinerU produced no Markdown output for {pdf_path.name}")

    raw_md = md_files[0].read_text(encoding="utf-8")

    image_dir = output_dir / "images"
    images = list(image_dir.glob("*")) if image_dir.exists() else []

    return raw_md, images
