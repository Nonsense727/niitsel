"""POST /api/v1/match"""

from fastapi import APIRouter, Response

from niitsel.core.errors import ErrorBody
from niitsel.db.session import Db
from niitsel.modules.matching.schemas import MatchRequest, MatchResponse
from niitsel.modules.matching.service import MatchManager

router = APIRouter(prefix="/api/v1", tags=["matching"])


@router.post(
    "/match",
    operation_id="match",
    responses={409: {"model": ErrorBody}, 422: {"model": ErrorBody}, 503: {"model": ErrorBody}},
)
def match(request: MatchRequest, response: Response, session: Db) -> MatchResponse:
    """Compares the answers with every candidate. Keeps nothing."""
    response.headers["Cache-Control"] = "no-store"
    return MatchManager(session).calculate_match(request)
