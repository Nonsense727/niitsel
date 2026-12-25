"""Tables of the first release.

There is deliberately no table about visitors, answers or results (docs/adr/0003).
"""

from datetime import date, datetime

from sqlalchemy import CheckConstraint, ForeignKey, Index, Text, UniqueConstraint, func, text
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column, relationship

from niitsel.db.base import Base

Timestamp = TIMESTAMP(timezone=True)


class QuestionnaireVersion(Base):
    __tablename__ = "questionnaire_versions"
    __table_args__ = (
        CheckConstraint("status in ('draft', 'published', 'archived')", name="status"),
        CheckConstraint("status <> 'published' or published_at is not null", name="published_at"),
        Index(
            "uq_questionnaire_versions_one_published",
            "status",
            unique=True,
            postgresql_where=text("status = 'published'"),
        ),
    )

    number: Mapped[int] = mapped_column(unique=True)
    status: Mapped[str] = mapped_column(Text)
    published_at: Mapped[datetime | None] = mapped_column(Timestamp)

    questions: Mapped[list[Question]] = relationship(
        back_populates="version", order_by="Question.sort_order", lazy="raise"
    )


class Topic(Base):
    __tablename__ = "topics"

    code: Mapped[str] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int]


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (UniqueConstraint("questionnaire_version_id", "code"),)

    questionnaire_version_id: Mapped[int] = mapped_column(ForeignKey(QuestionnaireVersion.id))
    topic_id: Mapped[int] = mapped_column(ForeignKey(Topic.id), index=True)
    code: Mapped[str] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int]

    version: Mapped[QuestionnaireVersion] = relationship(back_populates="questions", lazy="raise")
    topic: Mapped[Topic] = relationship(lazy="raise")


class Party(Base):
    __tablename__ = "parties"

    code: Mapped[str] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text)


class Candidate(Base):
    __tablename__ = "candidates"

    code: Mapped[str] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text)
    party_id: Mapped[int | None] = mapped_column(ForeignKey(Party.id), index=True)
    is_demo: Mapped[bool]

    party: Mapped[Party | None] = relationship(lazy="raise")


class Source(Base):
    __tablename__ = "sources"
    __table_args__ = (
        CheckConstraint(
            "kind in ('programme', 'interview', 'speech', 'vote', 'news')", name="kind"
        ),
    )

    code: Mapped[str] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text)
    kind: Mapped[str] = mapped_column(Text)
    base_url: Mapped[str] = mapped_column(Text)


class Document(Base):
    __tablename__ = "documents"

    source_id: Mapped[int] = mapped_column(ForeignKey(Source.id), index=True)
    url: Mapped[str] = mapped_column(Text, unique=True)
    title: Mapped[str] = mapped_column(Text)
    published_on: Mapped[date]
    collected_at: Mapped[datetime] = mapped_column(Timestamp, server_default=func.now())

    source: Mapped[Source] = relationship(lazy="raise")


class Stance(Base):
    """What a candidate said about one question. A new stance is a new row, never an update."""

    __tablename__ = "stances"
    __table_args__ = (
        CheckConstraint("value between -2 and 2", name="value"),
        CheckConstraint(
            "status in ('pending', 'published', 'rejected', 'superseded')", name="status"
        ),
        CheckConstraint("length(trim(quote)) > 0", name="quote"),
        Index(
            "ix_stances_latest_published",
            "candidate_id",
            "question_id",
            text("stated_on desc"),
            text("id desc"),
            postgresql_where=text("status = 'published'"),
        ),
    )

    candidate_id: Mapped[int] = mapped_column(ForeignKey(Candidate.id))
    question_id: Mapped[int] = mapped_column(ForeignKey(Question.id), index=True)
    document_id: Mapped[int] = mapped_column(ForeignKey(Document.id), index=True)
    value: Mapped[int]
    quote: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text)
    stated_on: Mapped[date]
    created_at: Mapped[datetime] = mapped_column(Timestamp, server_default=func.now())

    candidate: Mapped[Candidate] = relationship(lazy="raise")
    question: Mapped[Question] = relationship(lazy="raise")
    document: Mapped[Document] = relationship(lazy="raise")
