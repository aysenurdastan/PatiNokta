"""Kullanıcı girdisi doğrulama, HTML/XSS temizleme ve sayfalama yardımcıları."""

from __future__ import annotations

import html
import re
from typing import Any, Iterable

from flask import Request

ALLOWED_ANIMAL_TYPES = ("kedi", "kopek", "karma")
ALLOWED_DENSITIES = ("dusuk", "orta", "yuksek")
ALLOWED_POINT_STATUSES = ("needs_food", "fed")

_SCRIPT_STYLE_RE = re.compile(
    r"<(script|style|iframe|object|embed)\b[^>]*>.*?</\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
_HTML_COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_UNCLOSED_TAG_RE = re.compile(r"</?(script|style|iframe|object|embed|svg|img)\b.*", re.IGNORECASE | re.DOTALL)
_JS_PROTOCOL_RE = re.compile(r"javascript\s*:", re.IGNORECASE)
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MULTI_SPACE_RE = re.compile(r"[ \t\r\n]+")
_MULTI_LINE_RE = re.compile(r"\n{3,}")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ValidationError(Exception):
    """Doğrulama hatası (HTTP 400)."""

    status_code = 400

    def __init__(self, message: str, *, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


def sanitize_text(value: str, *, allow_multiline: bool = False) -> str:
    """HTML/script etiketlerini, kontrol karakterlerini ve zararlı kalıpları temizler."""
    # En fazla 2 tur unescape ile kodlanmış etiketlerin (&lt;script&gt;) sızmasını engelle
    cleaned = html.unescape(html.unescape(value))
    cleaned = _CONTROL_CHARS_RE.sub("", cleaned)
    cleaned = _HTML_COMMENT_RE.sub("", cleaned)
    cleaned = _SCRIPT_STYLE_RE.sub("", cleaned)
    cleaned = _HTML_TAG_RE.sub("", cleaned)
    cleaned = _UNCLOSED_TAG_RE.sub("", cleaned)
    cleaned = _JS_PROTOCOL_RE.sub("", cleaned)

    if allow_multiline:
        lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
        cleaned = "\n".join(lines).strip()
        cleaned = _MULTI_LINE_RE.sub("\n\n", cleaned)
    else:
        cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()

    return cleaned


def require_json_body(req: Request) -> dict[str, Any]:
    """İstek gövdesinin geçerli bir JSON nesnesi olduğunu doğrular."""
    data = req.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValidationError("Geçerli bir JSON verisi gönderilmelidir.")
    return data


def validate_text(
    value: Any,
    field_label: str,
    *,
    field: str | None = None,
    required: bool = True,
    min_length: int = 1,
    max_length: int = 255,
    allow_multiline: bool = False,
    default: str | None = None,
) -> str | None:
    """Metin alanını temizler ve uzunluk/zorunluluk kurallarına göre doğrular."""
    if value is None:
        if default is not None:
            return default
        if required:
            raise ValidationError(f"{field_label} alanı zorunludur.", field=field)
        return None

    if not isinstance(value, str):
        raise ValidationError(f"{field_label} alanı metin olmalıdır.", field=field)

    cleaned = sanitize_text(value, allow_multiline=allow_multiline)

    if not cleaned:
        if default is not None:
            return default
        if required:
            raise ValidationError(f"{field_label} alanı boş bırakılamaz.", field=field)
        return None

    if len(cleaned) < min_length:
        raise ValidationError(
            f"{field_label} en az {min_length} karakter olmalıdır.",
            field=field,
        )

    if len(cleaned) > max_length:
        raise ValidationError(
            f"{field_label} en fazla {max_length} karakter olabilir.",
            field=field,
        )

    return cleaned


def validate_choice(
    value: Any,
    field_label: str,
    allowed_values: Iterable[str],
    *,
    field: str | None = None,
    required: bool = False,
    default: str | None = None,
) -> str | None:
    """İzin verilen seçeneklerden biri olup olmadığını doğrular."""
    allowed = tuple(allowed_values)
    if value is None or (isinstance(value, str) and not value.strip()):
        if default is not None:
            return default
        if required:
            raise ValidationError(f"{field_label} alanı zorunludur.", field=field)
        return None

    if not isinstance(value, str):
        raise ValidationError(f"{field_label} alanı geçersiz.", field=field)

    normalized = sanitize_text(value).lower()
    if normalized not in allowed:
        options_str = ", ".join(allowed)
        raise ValidationError(
            f"{field_label} için geçersiz değer. İzin verilen değerler: {options_str}.",
            field=field,
        )
    return normalized


def validate_email(value: Any, *, field: str = "email") -> str:
    """E-posta biçimini ve uzunluğunu doğrular."""
    cleaned = validate_text(
        value,
        "E-posta",
        field=field,
        required=True,
        min_length=5,
        max_length=120,
    )
    assert cleaned is not None
    normalized = cleaned.lower()
    if not _EMAIL_RE.match(normalized):
        raise ValidationError("Geçerli bir e-posta adresi giriniz.", field=field)
    return normalized


def parse_pagination(
    args: Any,
    *,
    default_per_page: int = 12,
    max_per_page: int = 100,
) -> tuple[int, int]:
    """Sorgu parametrelerinden güvenli sayfa ve sayfa boyutu değerlerini çözer."""
    raw_page = args.get("page", "1")
    raw_per_page = args.get("per_page", str(default_per_page))

    try:
        page = int(raw_page)
    except (TypeError, ValueError) as exc:
        raise ValidationError("Sayfa numarası (page) geçerli bir tam sayı olmalıdır.", field="page") from exc

    try:
        per_page = int(raw_per_page)
    except (TypeError, ValueError) as exc:
        raise ValidationError(
            "Sayfa başına kayıt sayısı (per_page) geçerli bir tam sayı olmalıdır.",
            field="per_page",
        ) from exc

    if page < 1:
        raise ValidationError("Sayfa numarası en az 1 olmalıdır.", field="page")
    if per_page < 1:
        raise ValidationError("Sayfa başına kayıt sayısı en az 1 olmalıdır.", field="per_page")

    per_page = min(per_page, max_per_page)
    return page, per_page


def validate_bool(
    value: Any,
    field_label: str,
    *,
    field: str | None = None,
    default: bool = False,
) -> bool:
    """Boolean alanı doğrular."""
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in ("true", "1", "evet"):
            return True
        if normalized in ("false", "0", "hayır", "hayir"):
            return False
    raise ValidationError(
        f"{field_label} alanı geçerli bir doğru/yanlış (boolean) değeri olmalıdır.",
        field=field,
    )


def parse_optional_int(
    raw_value: Any,
    field_label: str,
    *,
    field: str | None = None,
    min_value: int | None = None,
    max_value: int | None = None,
    default: int | None = None,
) -> int | None:
    """Sorgu parametresinden isteğe bağlı tam sayı değerini güvenli şekilde ayrıştırır."""
    if raw_value is None or (isinstance(raw_value, str) and not raw_value.strip()):
        return default

    try:
        parsed = int(raw_value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(
            f"{field_label} geçerli bir tam sayı olmalıdır.",
            field=field,
        ) from exc

    if min_value is not None and parsed < min_value:
        raise ValidationError(
            f"{field_label} en az {min_value} olmalıdır.",
            field=field,
        )
    if max_value is not None and parsed > max_value:
        parsed = max_value

    return parsed
