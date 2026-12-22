from django.urls import path

from . import views

app_name = "leaves"

urlpatterns = [
    path("", views.api_leaves, name="api_leaves"),
    path("<int:pk>/", views.api_leave_detail, name="api_leave_detail"),
]
