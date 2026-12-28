from datetime import datetime, timedelta, timezone
from decimal import Decimal
import sqlalchemy as sa
from sqlalchemy import or_
from werkzeug.security import check_password_hash, generate_password_hash

from app import db


def utc_now() -> datetime:
    """SQLite ve PostgreSQL ile uyumlu UTC zaman damgası döndürür."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _iso_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.isoformat() + "Z"


def _to_float(value: Decimal | float | int | None) -> float:
    if value is None:
        return 0.0
    return float(value)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(30), nullable=False, default="volunteer")
    token_version = db.Column(
        db.Integer,
        nullable=False,
        default=0,
        server_default="0",
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def bump_token_version(self) -> None:
        self.token_version = int(self.token_version or 0) + 1

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "created_at": _iso_utc(self.created_at),
        }


class Location(db.Model):
    __tablename__ = "locations"
    __table_args__ = (
        db.UniqueConstraint(
            "city",
            "district",
            "neighborhood",
            name="uq_location_city_district_neighborhood",
        ),
        db.Index("ix_locations_city_district", "city", "district"),
    )

    id = db.Column(db.Integer, primary_key=True)
    city = db.Column(db.String(60), nullable=False, index=True)
    district = db.Column(db.String(80), nullable=False, index=True)
    neighborhood = db.Column(db.String(120), nullable=False, index=True)
    is_custom = db.Column(db.Boolean, nullable=False, default=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "city": self.city,
            "district": self.district,
            "neighborhood": self.neighborhood,
            "is_custom": self.is_custom,
        }


class FeedingPoint(db.Model):
    __tablename__ = "feeding_points"
    __table_args__ = (
        db.Index("ix_feeding_points_city_district_status", "city", "district", "status"),
    )

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    city = db.Column(db.String(60), nullable=False, index=True)
    district = db.Column(db.String(80), nullable=False, index=True)
    neighborhood = db.Column(db.String(120), nullable=False, index=True)
    address_note = db.Column(db.Text, nullable=True)
    animal_type = db.Column(db.String(30), nullable=False, default="karma")
    density = db.Column(db.String(20), nullable=False, default="orta")
    status = db.Column(db.String(20), nullable=False, default="needs_food", index=True)
    last_fed_at = db.Column(db.DateTime, nullable=True, index=True)
    owner_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    owner = db.relationship("User", foreign_keys=[owner_id])

    feeding_logs = db.relationship(
        "FeedingLog",
        back_populates="point",
        cascade="all, delete-orphan",
        order_by="FeedingLog.fed_at.desc()",
    )
    volunteer_notes = db.relationship(
        "VolunteerNote",
        back_populates="point",
        cascade="all, delete-orphan",
        order_by="VolunteerNote.created_at.desc()",
    )

    @classmethod
    def reset_expired(cls, reset_hours: int = 12) -> int:
        """Belirtilen saatten eski 'fed' noktalarını tek toplu sorguda 'needs_food' yapar."""
        cutoff = utc_now() - timedelta(hours=max(1, reset_hours))
        updated = (
            cls.query.filter(
                cls.status == "fed",
                or_(cls.last_fed_at.is_(None), cls.last_fed_at <= cutoff),
            ).update({cls.status: "needs_food"}, synchronize_session=False)
        )
        if updated:
            db.session.commit()
        return updated

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "title": self.title,
            "city": self.city,
            "district": self.district,
            "neighborhood": self.neighborhood,
            "address_note": self.address_note,
            "animal_type": self.animal_type,
            "density": self.density,
            "status": self.status,
            "owner_id": self.owner_id,
            "last_fed_at": _iso_utc(self.last_fed_at),
            "created_at": _iso_utc(self.created_at),
        }


class FeedingLog(db.Model):
    __tablename__ = "feeding_logs"

    id = db.Column(db.Integer, primary_key=True)
    point_id = db.Column(
        db.Integer,
        db.ForeignKey("feeding_points.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    volunteer_name = db.Column(db.String(100), nullable=False)
    food_type = db.Column(db.String(60), nullable=False, default="Kuru Mama")
    note = db.Column(db.Text, nullable=True)
    fed_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

    point = db.relationship("FeedingPoint", back_populates="feeding_logs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "point_id": self.point_id,
            "user_id": self.user_id,
            "volunteer_name": self.volunteer_name,
            "food_type": self.food_type,
            "note": self.note,
            "fed_at": _iso_utc(self.fed_at),
        }


class VolunteerNote(db.Model):
    __tablename__ = "volunteer_notes"

    id = db.Column(db.Integer, primary_key=True)
    point_id = db.Column(
        db.Integer,
        db.ForeignKey("feeding_points.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    author_name = db.Column(db.String(100), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_urgent = db.Column(db.Boolean, nullable=False, default=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

    point = db.relationship("FeedingPoint", back_populates="volunteer_notes")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "point_id": self.point_id,
            "user_id": self.user_id,
            "author_name": self.author_name,
            "message": self.message,
            "is_urgent": self.is_urgent,
            "created_at": _iso_utc(self.created_at),
        }


class ChatMessage(db.Model):
    __tablename__ = "chat_messages"
    __table_args__ = (
        db.Index("ix_chat_messages_room_created", "room_city", "created_at"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    room_city = db.Column(db.String(60), nullable=False, default="Genel", index=True)
    sender_name = db.Column(db.String(100), nullable=False)
    message = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "room_city": self.room_city,
            "sender_name": self.sender_name,
            "message": self.message,
            "created_at": _iso_utc(self.created_at),
        }


class TreatmentPoll(db.Model):
    __tablename__ = "treatment_polls"
    __table_args__ = (
        db.Index("ix_treatment_polls_city_district_status", "city", "district", "status"),
    )

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title = db.Column(db.String(180), nullable=False)
    city = db.Column(db.String(60), nullable=False, index=True)
    district = db.Column(db.String(80), nullable=False, index=True)
    animal_type = db.Column(
        db.String(30),
        nullable=False,
        default="kedi",
        server_default="kedi",
        index=True,
    )
    image_url = db.Column(db.String(500), nullable=True)
    is_wildlife = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=sa.false(),
        index=True,
    )
    clinic_verified = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=sa.false(),
    )
    is_sample = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=sa.false(),
        index=True,
    )
    animal_info = db.Column(db.Text, nullable=False)
    estimated_cost = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    pledged_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    status = db.Column(db.String(20), nullable=False, default="aktif", index=True)
    contact_name = db.Column(db.String(100), nullable=True)
    contact_phone = db.Column(db.String(30), nullable=True)
    clinic_name = db.Column(db.String(150), nullable=True)
    clinic_phone = db.Column(db.String(30), nullable=True)
    location_detail = db.Column(db.String(300), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

    votes = db.relationship(
        "PollVote",
        back_populates="poll",
        cascade="all, delete-orphan",
        order_by="PollVote.created_at.desc()",
    )

    def to_dict(self, *, include_contact_phones: bool = False) -> dict:
        return {
            "id": self.id,
            "owner_id": self.owner_id,
            "title": self.title,
            "city": self.city,
            "district": self.district,
            "animal_type": self.animal_type or "kedi",
            "image_url": self.image_url,
            "is_wildlife": bool(self.is_wildlife),
            "clinic_verified": bool(self.clinic_verified),
            "is_sample": bool(self.is_sample),
            "animal_info": self.animal_info,
            "estimated_cost": _to_float(self.estimated_cost),
            "pledged_amount": _to_float(self.pledged_amount),
            "status": self.status,
            "contact_name": self.contact_name,
            "contact_phone": self.contact_phone if include_contact_phones else None,
            "clinic_name": self.clinic_name,
            "clinic_phone": self.clinic_phone if include_contact_phones else None,
            "has_contact_phone": bool(self.contact_phone),
            "has_clinic_phone": bool(self.clinic_phone),
            "location_detail": self.location_detail,
            "created_at": _iso_utc(self.created_at),
        }


class PollVote(db.Model):
    __tablename__ = "poll_votes"

    id = db.Column(db.Integer, primary_key=True)
    poll_id = db.Column(
        db.Integer,
        db.ForeignKey("treatment_polls.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    volunteer_name = db.Column(db.String(100), nullable=False)
    support_type = db.Column(db.String(40), nullable=False)
    pledge_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    note = db.Column(db.Text, nullable=True)
    contact_info = db.Column(db.String(150), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    poll = db.relationship("TreatmentPoll", back_populates="votes")

    def to_dict(self, *, include_contact_info: bool = False) -> dict:
        return {
            "id": self.id,
            "poll_id": self.poll_id,
            "user_id": self.user_id,
            "volunteer_name": self.volunteer_name,
            "support_type": self.support_type,
            "pledge_amount": _to_float(self.pledge_amount),
            "note": self.note,
            "contact_info": self.contact_info if include_contact_info else None,
            "has_contact_info": bool(self.contact_info),
            "created_at": _iso_utc(self.created_at),
        }


class VetContact(db.Model):
    __tablename__ = "vet_contacts"
    __table_args__ = (
        db.Index("ix_vet_contacts_city_district", "city", "district"),
    )

    id = db.Column(db.Integer, primary_key=True)
    city = db.Column(db.String(60), nullable=False, index=True)
    district = db.Column(db.String(80), nullable=False, index=True)
    institution_name = db.Column(db.String(180), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    emergency_line = db.Column(db.String(30), nullable=True)
    working_hours = db.Column(db.String(120), nullable=True)
    address = db.Column(db.Text, nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "city": self.city,
            "district": self.district,
            "institution_name": self.institution_name,
            "phone": self.phone,
            "emergency_line": self.emergency_line,
            "working_hours": self.working_hours,
            "address": self.address,
        }


class WildlifeEmergency(db.Model):
    __tablename__ = "wildlife_emergencies"

    id = db.Column(db.Integer, primary_key=True)
    organization_name = db.Column(db.String(180), nullable=False)
    phone_number = db.Column(db.String(30), nullable=False)
    description = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(50), nullable=False, default="dkmp", index=True)
    is_direct_line = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=sa.true(),
        index=True,
    )
    display_order = db.Column(db.Integer, nullable=False, default=0)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "organization_name": self.organization_name,
            "phone_number": self.phone_number,
            "description": self.description,
            "category": self.category,
            "is_direct_line": bool(self.is_direct_line),
        }


class UploadedImage(db.Model):
    __tablename__ = "uploaded_images"

    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(80), unique=True, nullable=False, index=True)
    content_type = db.Column(db.String(40), nullable=False)
    data = db.Column(db.LargeBinary, nullable=False)
    size_bytes = db.Column(db.Integer, nullable=False)
    uploader_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

