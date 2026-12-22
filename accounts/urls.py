from django.urls import path

from . import views

app_name = "accounts"

urlpatterns = [
    path("me/", views.api_me, name="api_me"),
    path("login/", views.api_login, name="api_login"),
    path("register/", views.api_register, name="api_register"),
    path("logout/", views.api_logout, name="api_logout"),
    path("users/", views.api_users, name="api_users"),
    path("users/<int:pk>/", views.api_user_detail, name="api_user_detail"),
]
