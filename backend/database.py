from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

def _default_db_path() -> str:
    explicit = os.environ.get("SHRAMVANI_DB_PATH")
    if explicit:
        return explicit
    # Vercel Functions have a read-only /var/task filesystem; use /tmp for SQLite
    if os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"):
        return "/tmp/shramvani.db"
    local_dir = Path(__file__).resolve().parent
    if not os.access(local_dir, os.W_OK):
        return "/tmp/shramvani.db"
    return str(local_dir / "shramvani.db")


DB_PATH = _default_db_path()


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    """Create a SQLite connection with row factory and foreign keys enabled."""
    target = db_path or DB_PATH
    conn = sqlite3.connect(target, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Context manager yielding an active SQLite connection with auto-commit."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def create_schema(conn: sqlite3.Connection) -> None:
    """Create work_cards, ledger_entries, and bank_alerts tables if absent."""
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS work_cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_name TEXT NOT NULL,
            trade TEXT NOT NULL,
            daily_rate REAL NOT NULL,
            leave_rule TEXT NOT NULL DEFAULT 'None',
            payout_cycle TEXT NOT NULL DEFAULT 'Weekly',
            phone TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS ledger_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            card_id INTEGER NOT NULL,
            entry_type TEXT NOT NULL CHECK (entry_type IN ('earning', 'advance', 'parts', 'payment')),
            amount REAL NOT NULL,
            days REAL,
            note TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'paid')),
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (card_id) REFERENCES work_cards(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS bank_alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            raw_text TEXT NOT NULL,
            category TEXT NOT NULL CHECK (category IN ('credit', 'charge', 'scam', 'info')),
            amount REAL,
            plain_summary TEXT NOT NULL,
            is_scam INTEGER NOT NULL DEFAULT 0,
            matched_card_id INTEGER,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (matched_card_id) REFERENCES work_cards(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS worker_profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            name TEXT NOT NULL DEFAULT '',
            trade TEXT NOT NULL DEFAULT 'Karigar',
            upi_id TEXT NOT NULL DEFAULT 'yourname@upi',
            eshram_uan TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )
    # Safe additive migration for existing local/tmp SQLite databases
    cols = {
        r["name"]
        for r in conn.execute("PRAGMA table_info(worker_profile)").fetchall()
    }
    if "eshram_uan" not in cols:
        conn.execute("ALTER TABLE worker_profile ADD COLUMN eshram_uan TEXT NOT NULL DEFAULT ''")


def seed_data(conn: sqlite3.Connection) -> None:
    """Insert initial realistic Indian blue-collar demo records."""
    conn.executemany(
        """
        INSERT INTO work_cards (id, client_name, trade, daily_rate, leave_rule, payout_cycle, phone)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (1, "Ramesh ji", "Painting", 650.0, "Sunday chhutti", "Saturday", "+919876543210"),
            (2, "Sharma Electronics", "Electrical", 800.0, "None", "Per job", "+919811223344"),
            (3, "Sharma ji (Flat 302)", "Plumbing", 700.0, "None", "Monthly", "+919822334455"),
        ],
    )

    conn.executemany(
        """
        INSERT INTO ledger_entries (card_id, entry_type, amount, days, note, status)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        [
            (1, "earning", 650.0, 1.0, "Full day wall primer & putty", "confirmed"),
            (1, "parts", 180.0, None, "Sandpaper & turpentine oil", "confirmed"),
            (1, "advance", 200.0, None, "Tea & lunch kharchi", "confirmed"),
            (2, "earning", 1200.0, 1.5, "1.5 days MCB board & wiring", "confirmed"),
        ],
    )

    conn.execute(
        """
        INSERT INTO bank_alerts (raw_text, category, amount, plain_summary, is_scam, matched_card_id)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            "SBI: A/c X4821 debited by Rs. 177.00 towards MAB Penalty / Min Bal Chrg on 24-Nov.",
            "charge",
            177.0,
            "Bank ne khate mein minimum balance kam hone par ₹177 ka fine (MAB Penalty) kaata hai.",
            0,
            None,
        ),
    )

    conn.execute(
        """
        INSERT OR IGNORE INTO worker_profile (id, name, trade, upi_id)
        VALUES (1, '', 'Karigar', 'yourname@upi')
        """
    )


def init_db(db_path: str | None = None) -> None:
    """Initialize an empty SQLite schema without injecting sample records."""
    with db_session(db_path) as conn:
        create_schema(conn)
        initialized = conn.execute(
            "SELECT value FROM app_meta WHERE key = 'initialized'"
        ).fetchone()
        if initialized is None:
            conn.execute(
                "INSERT INTO app_meta (key, value) VALUES ('initialized', '1')"
            )


def clear_db(db_path: str | None = None) -> None:
    """Remove demo and ledger records while keeping schema and worker profile."""
    with db_session(db_path) as conn:
        create_schema(conn)
        conn.execute("DELETE FROM bank_alerts;")
        conn.execute("DELETE FROM ledger_entries;")
        conn.execute("DELETE FROM work_cards;")
        conn.execute(
            "DELETE FROM sqlite_sequence WHERE name IN ('work_cards', 'ledger_entries', 'bank_alerts');"
        )


def reset_db(db_path: str | None = None) -> None:
    """Clear all tables and re-seed fresh demo records."""
    with db_session(db_path) as conn:
        create_schema(conn)
        conn.execute("DELETE FROM bank_alerts;")
        conn.execute("DELETE FROM ledger_entries;")
        conn.execute("DELETE FROM work_cards;")
        conn.execute("DELETE FROM sqlite_sequence WHERE name IN ('work_cards', 'ledger_entries', 'bank_alerts');")
        seed_data(conn)
