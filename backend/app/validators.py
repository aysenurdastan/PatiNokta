"""Kullanıcı girdisi doğrulama, HTML/XSS temizleme ve sayfalama yardımcıları."""

from __future__ import annotations

import html
import re
import uuid
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Iterable
from urllib.parse import urlparse

from flask import Request
from werkzeug.utils import secure_filename

ALLOWED_ANIMAL_TYPES = ("kedi", "kopek", "karma")
ALLOWED_POLL_ANIMAL_TYPES = (
    "kedi",
    "kopek",
    "kus_karga",
    "kirpi",
    "kaplumbaga",
    "diger_yaban",
)
WILDLIFE_ANIMAL_TYPES = frozenset(
    {"kus_karga", "kirpi", "kaplumbaga", "diger_yaban"}
)
ALLOWED_IMAGE_EXTENSIONS = frozenset({"jpg", "jpeg", "png", "webp"})
ALLOWED_DENSITIES = ("dusuk", "orta", "yuksek")
ALLOWED_POINT_STATUSES = ("needs_food", "fed")
ALLOWED_POLL_STATUSES = ("aktif", "tamamlandi")
POLL_STATUS_ALIASES = {
    "aktif": "aktif",
    "open": "aktif",
    "tamamlandi": "tamamlandi",
    "tamamlandı": "tamamlandi",
    "completed": "tamamlandi",
    "closed": "tamamlandi",
}
ALLOWED_SUPPORT_TYPES = (
    "maddi_destek",
    "veteriner_ulasim",
    "gecici_yuva",
    "paylasim",
)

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
_PHONE_ALLOWED_RE = re.compile(r"^[0-9+\-() /]+$")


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


def validate_password(
    value: Any,
    *,
    field: str = "password",
    enforce_strength: bool = True,
    min_length: int = 8,
    max_length: int = 128,
) -> str:
    """Şifre uzunluğunu ve (kayıt sırasında) güç kurallarını doğrular."""
    if value is None or not isinstance(value, str):
        raise ValidationError("Şifre alanı zorunludur.", field=field)

    if "\x00" in value:
        raise ValidationError("Şifre geçersiz karakter içeriyor.", field=field)

    if not value.strip():
        raise ValidationError("Şifre alanı boş bırakılamaz.", field=field)

    if len(value) > max_length:
        raise ValidationError(
            f"Şifre en fazla {max_length} karakter olabilir.",
            field=field,
        )

    if enforce_strength:
        if len(value) < min_length:
            raise ValidationError(
                f"Şifre en az {min_length} karakter olmalıdır.",
                field=field,
            )
        if not any(ch.isupper() for ch in value):
            raise ValidationError(
                "Şifre en az 1 büyük harf içermelidir.",
                field=field,
            )
        if not any(ch.islower() for ch in value):
            raise ValidationError(
                "Şifre en az 1 küçük harf içermelidir.",
                field=field,
            )
        if not any(ch.isdigit() for ch in value):
            raise ValidationError(
                "Şifre en az 1 rakam içermelidir.",
                field=field,
            )

    return value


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


def escape_like(term: str) -> str:
    """SQL LIKE / ILIKE sorguları için joker karakterleri kaçışlar."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def validate_decimal(
    value: Any,
    field_label: str,
    *,
    field: str | None = None,
    required: bool = False,
    min_value: Decimal = Decimal("0.00"),
    max_value: Decimal = Decimal("99999999.99"),
    default: Decimal = Decimal("0.00"),
) -> Decimal:
    """Parasal/sayısal alanı güvenli Decimal (2 ondalık) olarak doğrular."""
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            raise ValidationError(f"{field_label} alanı zorunludur.", field=field)
        return default

    if isinstance(value, bool):
        raise ValidationError(f"{field_label} geçerli bir sayı olmalıdır.", field=field)

    try:
        if isinstance(value, Decimal):
            parsed = value
        elif isinstance(value, (int, float)):
            parsed = Decimal(str(value))
        elif isinstance(value, str):
            raw = sanitize_text(value).replace(",", ".")
            parsed = Decimal(raw)
        else:
            raise ValidationError(f"{field_label} geçerli bir sayı olmalıdır.", field=field)
    except InvalidOperation as exc:
        raise ValidationError(f"{field_label} geçerli bir sayı olmalıdır.", field=field) from exc

    if not parsed.is_finite():
        raise ValidationError(f"{field_label} sonlu bir sayı olmalıdır.", field=field)

    parsed = parsed.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    if parsed < min_value:
        raise ValidationError(
            f"{field_label} en az {min_value} olmalıdır.",
            field=field,
        )
    if parsed > max_value:
        raise ValidationError(
            f"{field_label} en fazla {max_value} olabilir.",
            field=field,
        )

    return parsed


def validate_phone(
    value: Any,
    field_label: str,
    *,
    field: str | None = None,
    required: bool = True,
    max_length: int = 30,
) -> str | None:
    """Telefon veya acil ihbar numarasını (ör. 153, 444 06 01, 0378 ...) doğrular."""
    cleaned = validate_text(
        value,
        field_label,
        field=field,
        required=required,
        min_length=3,
        max_length=max_length,
    )
    if cleaned is None:
        return None

    if not _PHONE_ALLOWED_RE.match(cleaned):
        raise ValidationError(
            f"{field_label} yalnızca rakam ve geçerli telefon karakterleri (+, -, (), boşluk) içermelidir.",
            field=field,
        )

    digit_count = sum(1 for ch in cleaned if ch.isdigit())
    if digit_count < 3 or digit_count > 15:
        raise ValidationError(
            f"{field_label} en az 3, en fazla 15 rakam içermelidir.",
            field=field,
        )

    return cleaned


_SAFE_LOCAL_IMAGE_RE = re.compile(
    r"^/(?:api/uploads|images/polls)/[a-zA-Z0-9_\-]+\.(?:jpg|jpeg|png|webp)$"
)


def validate_image_url(
    value: Any,
    *,
    field: str = "image_url",
    max_length: int = 500,
) -> str | None:
    """Fotoğraf URL'sini veya yerel yükleme yolunu XSS ve zararlı protokollerden arındırarak doğrular."""
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValidationError("Fotoğraf adresi metin olmalıdır.", field=field)

    raw = value.strip()
    if not raw:
        return None

    # Ham girdide zararlı protokol veya HTML etiketi varsa reddet
    lowered = html.unescape(raw).strip().lower()
    if (
        lowered.startswith(("javascript:", "data:", "vbscript:", "file:"))
        or "<" in raw
        or ">" in raw
        or '"' in raw
        or "'" in raw
        or "\x00" in raw
    ):
        raise ValidationError(
            "Geçersiz fotoğraf adresi. Yalnızca güvenli HTTPS/HTTP görsel bağlantısı veya yüklenen dosya kullanılabilir.",
            field=field,
        )

    cleaned = sanitize_text(raw)
    if not cleaned:
        return None

    if len(cleaned) > max_length:
        raise ValidationError(
            f"Fotoğraf adresi en fazla {max_length} karakter olabilir.",
            field=field,
        )

    if cleaned.startswith("/"):
        if not _SAFE_LOCAL_IMAGE_RE.match(cleaned):
            raise ValidationError(
                "Geçersiz yerel fotoğraf yolu.",
                field=field,
            )
        return cleaned

    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValidationError(
            "Fotoğraf bağlantısı http:// veya https:// ile başlamalıdır.",
            field=field,
        )

    return cleaned


def _matches_image_signature(ext: str, content: bytes) -> bool:
    """Dosya uzantısı ile gerçek ikili (magic byte) imzasının uyuştuğunu doğrular."""
    if ext in ("jpg", "jpeg"):
        return content.startswith(b"\xff\xd8\xff")
    if ext == "png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == "webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    return False


def validate_uploaded_image(
    file_storage: Any,
    *,
    field: str = "image",
    max_bytes: int = 4 * 1024 * 1024,
) -> tuple[str, bytes]:
    """Yüklenen fotoğraf dosyasının uzantısını, boyutunu ve ikili imzasını doğrular."""
    if file_storage is None or not getattr(file_storage, "filename", ""):
        raise ValidationError("Yüklenecek fotoğraf dosyası seçilmedi.", field=field)

    raw_filename = str(file_storage.filename).strip()
    safe_orig = secure_filename(raw_filename)
    if "." not in safe_orig:
        raise ValidationError(
            "Fotoğraf uzantısı geçersiz. İzin verilen formatlar: JPG, JPEG, PNG, WEBP.",
            field=field,
        )

    ext = safe_orig.rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        allowed_str = ", ".join(sorted(ALLOWED_IMAGE_EXTENSIONS))
        raise ValidationError(
            f"Desteklenmeyen dosya uzantısı. İzin verilen uzantılar: {allowed_str}.",
            field=field,
        )

    stream = getattr(file_storage, "stream", file_storage)
    stream.seek(0)
    content = stream.read(max_bytes + 1)

    if not content:
        raise ValidationError("Yüklenen fotoğraf dosyası boş olamaz.", field=field)

    if len(content) > max_bytes:
        max_mb = max(1, max_bytes // (1024 * 1024))
        raise ValidationError(
            f"Fotoğraf boyutu en fazla {max_mb} MB olabilir.",
            field=field,
        )

    if not _matches_image_signature(ext, content):
        raise ValidationError(
            "Dosya içeriği geçerli bir görsel (JPG, PNG veya WEBP) ile eşleşmiyor.",
            field=field,
        )

    canonical_ext = "jpg" if ext == "jpeg" else ext
    generated_name = f"poll_{uuid.uuid4().hex}.{canonical_ext}"
    return generated_name, content
