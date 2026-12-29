"""Deletes old results. Off unless configured, so existing installations keep everything."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select, text


class ResultRetention:
    """Limits by age, number and, for SQLite, size of the database. Zero means no limit."""

    def __init__(self, model, *, max_age_hours: int = 0, max_count: int = 0, max_megabytes: int = 0):
        self.model = model
        self.max_age_hours = max_age_hours
        self.max_count = max_count
        self.max_bytes = max_megabytes * 1024 * 1024

    def _oldest_allowed(self) -> datetime:
        return datetime.now(timezone.utc) - timedelta(hours=self.max_age_hours)

    def expired(self, row) -> bool:
        if not self.max_age_hours:
            return False
        created = row.created_at
        if created.tzinfo is None:  # SQLite returns UTC without its zone
            created = created.replace(tzinfo=timezone.utc)
        return created < self._oldest_allowed()

    def clean(self, db) -> None:
        """Runs after each upload. The newest result is never deleted to make room."""
        if not (self.max_age_hours or self.max_count or self.max_bytes):
            return
        model = self.model

        def remove(condition):
            # The database compares. In Python, SQLite's times without a zone could not be compared.
            db.execute(delete(model).where(condition).execution_options(synchronize_session=False))

        if self.max_age_hours:
            remove(model.created_at < self._oldest_allowed())
        if self.max_count:
            surplus = db.scalars(
                select(model.id).order_by(model.created_at.desc(), model.id).offset(self.max_count)
            ).all()
            if surplus:
                remove(model.id.in_(surplus))
        db.commit()
        if self.max_bytes and db.get_bind().dialect.name == 'sqlite':
            while self._used_bytes(db) > self.max_bytes:
                oldest = db.scalars(select(model.id).order_by(model.created_at, model.id).limit(2)).all()
                if len(oldest) < 2:
                    break
                remove(model.id == oldest[0])
                db.commit()

    @staticmethod
    def _used_bytes(db) -> int:
        pages, free, size = (
            db.execute(text(f'PRAGMA {name}')).scalar() for name in ('page_count', 'freelist_count', 'page_size')
        )
        return (pages - free) * size
