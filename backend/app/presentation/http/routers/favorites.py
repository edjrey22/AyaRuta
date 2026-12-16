from fastapi import APIRouter, Depends, Response

from app.application.use_cases.favorites import AddFavorite, DeleteFavorite, ListFavorites
from app.domain.entities import User
from app.presentation.http import deps
from app.presentation.http.schemas import FavoriteIn, FavoriteOut

router = APIRouter(prefix="/favorites", tags=["favoritos"])


@router.get("", response_model=list[FavoriteOut], summary="Lugares favoritos del conductor")
def list_favorites(user: User = Depends(deps.current_user), uc: ListFavorites = Depends(deps.list_favorites)):
    return uc.execute(user.id)


@router.post("", response_model=FavoriteOut, status_code=201, summary="Guardar un lugar favorito")
def add_favorite(body: FavoriteIn, user: User = Depends(deps.current_user),
                 uc: AddFavorite = Depends(deps.add_favorite)):
    return uc.execute(user.id, body.label, body.lat, body.lon)


@router.delete("/{fav_id}", status_code=204, summary="Eliminar un lugar favorito propio")
def delete_favorite(fav_id: int, user: User = Depends(deps.current_user),
                    uc: DeleteFavorite = Depends(deps.delete_favorite)):
    uc.execute(user.id, fav_id)
    return Response(status_code=204)
