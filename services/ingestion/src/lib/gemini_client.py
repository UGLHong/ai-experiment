import os

from google import genai

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

client = genai.Client(api_key=GEMINI_API_KEY)


def get_client() -> genai.Client:
    return client
