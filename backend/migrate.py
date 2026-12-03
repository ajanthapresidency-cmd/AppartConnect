"""
Lightweight schema migration utility.
Adds missing columns to existing SQLite tables without dropping data.
Run automatically at startup via main.py.
"""
import sqlite3
import os
import logging

logger = logging.getLogger(__name__)


def get_db_path():
    """Return absolute path to the SQLite DB file."""
    here = os.path.dirname(__file__)
    p1 = os.path.join(here, "apartment_management.db")
    if os.path.exists(p1):
        return p1
    p2 = os.path.join(os.path.dirname(here), "apartment_management.db")
    if os.path.exists(p2):
        return p2
    return p1


def _existing_columns(cursor, table: str) -> set:
    cursor.execute(f"PRAGMA table_info({table})")
    return {row[1] for row in cursor.fetchall()}


def _add_column_if_missing(cursor, table: str, column: str, col_type: str, default: str = "NULL"):
    cols = _existing_columns(cursor, table)
    if column not in cols:
        sql = f"ALTER TABLE {table} ADD COLUMN {column} {col_type} DEFAULT {default}"
        cursor.execute(sql)
        logger.info(f"Migration: added column '{column}' to table '{table}'")


def run_migrations():
    """Apply incremental schema migrations to ensure DB is up to date."""
    db_path = get_db_path()
    if not os.path.exists(db_path):
        # Fresh install — SQLAlchemy create_all handles everything
        return

    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()

        # ── community_settings ────────────────────────────────────────────────
        _add_column_if_missing(cursor, "community_settings", "city", "TEXT")
        _add_column_if_missing(cursor, "community_settings", "maintenance_fee", "REAL", "2000")
        _add_column_if_missing(cursor, "community_settings", "parking_fee", "REAL", "500")
        _add_column_if_missing(cursor, "community_settings", "clubhouse_fee", "REAL", "1000")
        _add_column_if_missing(cursor, "community_settings", "logo_url", "TEXT")
        _add_column_if_missing(cursor, "community_settings", "enable_visitors", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "community_settings", "enable_tickets", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "community_settings", "enable_amenities", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "community_settings", "enable_finances", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "community_settings", "water_meters_exist", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "community_settings", "water_distribution_type", "TEXT", "'EQUALLY'")

        # ── users ─────────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "users", "alt_phone", "TEXT")
        _add_column_if_missing(cursor, "users", "alt_email", "TEXT")
        _add_column_if_missing(cursor, "users", "avatar_url", "TEXT")
        _add_column_if_missing(cursor, "users", "is_active", "BOOLEAN", "1")
        _add_column_if_missing(cursor, "users", "created_at", "DATETIME", "CURRENT_TIMESTAMP")

        # ── flats ─────────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "flats", "area_sqft", "REAL")
        _add_column_if_missing(cursor, "flats", "parking_slot", "TEXT")
        _add_column_if_missing(cursor, "flats", "floor_number", "INTEGER", "1")
        _add_column_if_missing(cursor, "flats", "is_occupied", "BOOLEAN", "0")

        # ── maintenance_tickets ────────────────────────────────────────────────
        _add_column_if_missing(cursor, "maintenance_tickets", "ticket_number", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "location", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "photo_url", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "preferred_date", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "preferred_time_slot", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "progress", "INTEGER", "0")
        _add_column_if_missing(cursor, "maintenance_tickets", "resolution_notes", "TEXT")
        _add_column_if_missing(cursor, "maintenance_tickets", "escalated_at", "DATETIME")
        _add_column_if_missing(cursor, "maintenance_tickets", "resolved_at", "DATETIME")
        _add_column_if_missing(cursor, "maintenance_tickets", "updated_at", "DATETIME")

        # ── visitors ──────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "visitors", "visitor_vehicle", "TEXT")
        _add_column_if_missing(cursor, "visitors", "is_pre_approved", "BOOLEAN", "0")
        _add_column_if_missing(cursor, "visitors", "qr_token", "TEXT")
        _add_column_if_missing(cursor, "visitors", "otp_code", "TEXT")
        _add_column_if_missing(cursor, "visitors", "entry_time", "DATETIME")
        _add_column_if_missing(cursor, "visitors", "exit_time", "DATETIME")
        _add_column_if_missing(cursor, "visitors", "security_guard_id", "TEXT")

        # ── payments ──────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "payments", "mode", "TEXT", "'Online'")
        _add_column_if_missing(cursor, "payments", "billing_month", "TEXT")
        _add_column_if_missing(cursor, "payments", "transaction_id", "TEXT")
        _add_column_if_missing(cursor, "payments", "notes", "TEXT")

        # ── expenses ──────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "expenses", "vendor", "TEXT")
        _add_column_if_missing(cursor, "expenses", "invoice_number", "TEXT")
        _add_column_if_missing(cursor, "expenses", "billing_month", "TEXT")
        _add_column_if_missing(cursor, "expenses", "receipt_url", "TEXT")

        # ── amenities ─────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "amenities", "availability", "TEXT", "'Available'")
        _add_column_if_missing(cursor, "amenities", "open_time", "TEXT", "'06:00'")
        _add_column_if_missing(cursor, "amenities", "close_time", "TEXT", "'22:00'")
        _add_column_if_missing(cursor, "amenities", "capacity", "INTEGER", "20")
        _add_column_if_missing(cursor, "amenities", "hourly_rate", "REAL", "0")
        _add_column_if_missing(cursor, "amenities", "is_active", "BOOLEAN", "1")

        # ── amenity_bookings ──────────────────────────────────────────────────
        _add_column_if_missing(cursor, "amenity_bookings", "attendees", "INTEGER", "1")
        _add_column_if_missing(cursor, "amenity_bookings", "notes", "TEXT")
        _add_column_if_missing(cursor, "amenity_bookings", "end_time", "TEXT")

        # ── notices ───────────────────────────────────────────────────────────
        _add_column_if_missing(cursor, "notices", "tag", "TEXT", "'General'")
        _add_column_if_missing(cursor, "notices", "is_pinned", "BOOLEAN", "0")
        _add_column_if_missing(cursor, "notices", "expires_at", "DATETIME")
        _add_column_if_missing(cursor, "notices", "author_id", "TEXT")
        _add_column_if_missing(cursor, "notices", "target_audience", "TEXT", "'ALL'")
        _add_column_if_missing(cursor, "notices", "file_url", "TEXT")
        _add_column_if_missing(cursor, "notices", "file_name", "TEXT")

        conn.commit()
        conn.close()
        logger.info("Schema migration completed successfully.")

    except Exception as e:
        logger.error(f"Migration error (non-fatal): {e}")
