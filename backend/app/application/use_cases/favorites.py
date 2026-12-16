"""Casos de uso de lugares favoritos (spec 004, RF-12)."""
from __future__ import annotations

from app.application.ports import FavoriteRepository
from app.domain.entities import Favorite
from app.domain.errors import NotFoundError


class ListFavorites:
    def __init__(self, favorites: FavoriteRepository):
        self.favorites = favorites

    def execute(self, user_id: int) -> list[Favorite]:
        return self.favorites.list_for(user_id)


class AddFavorite:
    def __init__(self, favorites: FavoriteRepository):
        self.favorites = favorites

    def execute(self, user_id: int, label: str, lat: float, lon: float) -> Favorite:
        return self.favorites.add(Favorite(user_id=user_id, label=label, lat=lat, lon=lon))


class DeleteFavorite:
    def __init__(self, favorites: FavoriteRepository):
        self.favorites = favorites

    def execute(self, user_id: int, fav_id: int) -> None:
        f = self.favorites.get(fav_id)
        # un favorito ajeno responde igual que uno inexistente (no revela que existe)
        if f is None or not f.belongs_to(user_id):
            raise NotFoundError("Favorito no encontrado")
        self.favorites.delete(fav_id)
