"""Add ownership fields, token_version, uploaded_images, and poll security defaults

Revision ID: c4e8a12b7f03
Revises: 969903cfd70b
Create Date: 2026-12-28 20:45:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "c4e8a12b7f03"
down_revision = "969903cfd70b"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "uploaded_images",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("filename", sa.String(length=80), nullable=False),
        sa.Column("content_type", sa.String(length=40), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("uploader_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["uploader_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("uploaded_images", schema=None) as batch_op:
        batch_op.create_index(
            batch_op.f("ix_uploaded_images_filename"), ["filename"], unique=True
        )
        batch_op.create_index(
            batch_op.f("ix_uploaded_images_uploader_id"), ["uploader_id"], unique=False
        )
        batch_op.create_index(
            batch_op.f("ix_uploaded_images_created_at"), ["created_at"], unique=False
        )

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "token_version",
                sa.Integer(),
                server_default="0",
                nullable=False,
            )
        )

    with op.batch_alter_table("feeding_points", schema=None) as batch_op:
        batch_op.add_column(sa.Column("owner_id", sa.Integer(), nullable=True))
        batch_op.create_index(
            batch_op.f("ix_feeding_points_owner_id"), ["owner_id"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_feeding_points_owner_id_users",
            "users",
            ["owner_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("feeding_logs", schema=None) as batch_op:
        batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
        batch_op.create_index(
            batch_op.f("ix_feeding_logs_user_id"), ["user_id"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_feeding_logs_user_id_users",
            "users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("volunteer_notes", schema=None) as batch_op:
        batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
        batch_op.create_index(
            batch_op.f("ix_volunteer_notes_user_id"), ["user_id"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_volunteer_notes_user_id_users",
            "users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("chat_messages", schema=None) as batch_op:
        batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
        batch_op.create_index(
            batch_op.f("ix_chat_messages_user_id"), ["user_id"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_chat_messages_user_id_users",
            "users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("treatment_polls", schema=None) as batch_op:
        batch_op.add_column(sa.Column("owner_id", sa.Integer(), nullable=True))
        batch_op.add_column(
            sa.Column(
                "is_sample",
                sa.Boolean(),
                server_default=sa.false(),
                nullable=False,
            )
        )
        batch_op.alter_column(
            "clinic_verified",
            existing_type=sa.Boolean(),
            server_default=sa.false(),
            existing_nullable=False,
        )
        batch_op.create_index(
            batch_op.f("ix_treatment_polls_owner_id"), ["owner_id"], unique=False
        )
        batch_op.create_index(
            batch_op.f("ix_treatment_polls_is_sample"), ["is_sample"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_treatment_polls_owner_id_users",
            "users",
            ["owner_id"],
            ["id"],
            ondelete="SET NULL",
        )

    with op.batch_alter_table("poll_votes", schema=None) as batch_op:
        batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
        batch_op.create_index(
            batch_op.f("ix_poll_votes_user_id"), ["user_id"], unique=False
        )
        batch_op.create_foreign_key(
            "fk_poll_votes_user_id_users",
            "users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    # Güvenlik kuralı: mevcut tüm ilanların clinic_verified değerini False yap ve stok fotoğrafları temizle
    op.execute(sa.text("UPDATE treatment_polls SET clinic_verified = FALSE"))
    op.execute(
        sa.text(
            "UPDATE treatment_polls SET image_url = NULL WHERE image_url LIKE '%images.unsplash.com%'"
        )
    )


def downgrade():
    with op.batch_alter_table("poll_votes", schema=None) as batch_op:
        batch_op.drop_constraint("fk_poll_votes_user_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_poll_votes_user_id"))
        batch_op.drop_column("user_id")

    with op.batch_alter_table("treatment_polls", schema=None) as batch_op:
        batch_op.drop_constraint("fk_treatment_polls_owner_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_treatment_polls_is_sample"))
        batch_op.drop_index(batch_op.f("ix_treatment_polls_owner_id"))
        batch_op.alter_column(
            "clinic_verified",
            existing_type=sa.Boolean(),
            server_default=sa.true(),
            existing_nullable=False,
        )
        batch_op.drop_column("is_sample")
        batch_op.drop_column("owner_id")

    with op.batch_alter_table("chat_messages", schema=None) as batch_op:
        batch_op.drop_constraint("fk_chat_messages_user_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_chat_messages_user_id"))
        batch_op.drop_column("user_id")

    with op.batch_alter_table("volunteer_notes", schema=None) as batch_op:
        batch_op.drop_constraint("fk_volunteer_notes_user_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_volunteer_notes_user_id"))
        batch_op.drop_column("user_id")

    with op.batch_alter_table("feeding_logs", schema=None) as batch_op:
        batch_op.drop_constraint("fk_feeding_logs_user_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_feeding_logs_user_id"))
        batch_op.drop_column("user_id")

    with op.batch_alter_table("feeding_points", schema=None) as batch_op:
        batch_op.drop_constraint("fk_feeding_points_owner_id_users", type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_feeding_points_owner_id"))
        batch_op.drop_column("owner_id")

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_column("token_version")

    with op.batch_alter_table("uploaded_images", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_uploaded_images_created_at"))
        batch_op.drop_index(batch_op.f("ix_uploaded_images_uploader_id"))
        batch_op.drop_index(batch_op.f("ix_uploaded_images_filename"))

    op.drop_table("uploaded_images")
