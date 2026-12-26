import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


def generate_llm_response(
    system_prompt: str,
    context_json: str,
    history_messages: list[dict],
    user_message: str,
) -> str | None:
    """Call the configured external LLM provider with timeouts and safe error handling.

    Returns None when LLM_PROVIDER='local', API key is missing, or the provider fails,
    allowing chat_service to seamlessly fall back to the deterministic analyzer response.
    """
    provider = settings.LLM_PROVIDER
    api_key = settings.LLM_API_KEY

    if provider == "local" or not api_key:
        return None

    timeout = settings.LLM_TIMEOUT_SECONDS
    user_prompt = (
        f"Sanitized User Financial Summary (INR):\n{context_json}\n\n"
        f"User Question:\n{user_message}"
    )

    try:
        if provider in ("openai", "openai_compatible"):
            base_url = (settings.LLM_BASE_URL or "https://api.openai.com/v1").rstrip("/")
            url = f"{base_url}/chat/completions"
            messages = [{"role": "system", "content": system_prompt}]
            for msg in history_messages[-6:]:
                messages.append({"role": msg["role"], "content": msg["content"]})
            messages.append({"role": "user", "content": user_prompt})

            with httpx.Client(timeout=timeout) as client:
                resp = client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.LLM_MODEL,
                        "messages": messages,
                        "temperature": 0.3,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"].strip()

        if provider == "gemini":
            model = settings.LLM_MODEL or "gemini-2.0-flash"
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent?key={api_key}"
            )
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(
                    url,
                    headers={"Content-Type": "application/json"},
                    json={
                        "system_instruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()

        logger.warning("Unsupported LLM_PROVIDER configured: %s", provider)
        return None
    except Exception as exc:
        logger.warning("LLM provider call failed (%s); using safe fallback.", exc.__class__.__name__)
        return None
