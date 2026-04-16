from pydantic import BaseModel


class DocumentAtom(BaseModel):
    path: str
    content: str
    frontmatter: dict


class ExtractedImage(BaseModel):
    path: str
    data: str
