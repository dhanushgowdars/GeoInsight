"""require asset serial number, type and status

The models declare these columns NOT NULL but revision 8cbc7bc1d5ef added them
as nullable. No values are invented: if incomplete rows exist the upgrade stops
so that an operator can fill them in deliberately.

Revision ID: a1f3c9d7e2b4
Revises: c4e30afd2d72
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "a1f3c9d7e2b4"
down_revision: Union[str, Sequence[str], None] = "c4e30afd2d72"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = ("serial_number", "asset_type", "status")


def upgrade() -> None:
    incomplete = op.get_bind().execute(sa.text(
        "SELECT count(*) FROM assets "
        "WHERE serial_number IS NULL OR asset_type IS NULL OR status IS NULL"
    )).scalar()
    if incomplete:
        raise RuntimeError(
            f"{incomplete} row(s) in 'assets' lack serial_number, asset_type or status. "
            "Fill them in, then run the upgrade again."
        )
    for column in COLUMNS:
        op.alter_column("assets", column, nullable=False)


def downgrade() -> None:
    for column in COLUMNS:
        op.alter_column("assets", column, nullable=True)
