from sqlmodel import SQLModel, Field
from typing import Optional


class Account(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    name: str
    category: str 
    balance: float = Field(default=0.0)
    total_contributions: float = Field(default=0.0)
    # Optional role used by the First Moves mentor steps. Only "emergency"
    # (the user's buffer, on a Cash account) is recognised for now.
    tag: Optional[str] = Field(default=None, max_length=32)
    # Marks costly debt (credit card, BNPL, payday loan) on Liability accounts.
    high_interest: bool = Field(default=False)


class AccountCreate(SQLModel):
    name: str
    category: str
    balance: float
    total_contributions: float = 0.0
    tag: Optional[str] = None
    high_interest: bool = False


class AccountUpdate(SQLModel):
    name: str | None = None
    category: str | None = None
    balance: float | None = None
    total_contributions: float | None = None
    tag: str | None = None
    high_interest: bool | None = None
