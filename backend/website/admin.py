from django.contrib import admin

from website.models import Category, Item, Website

admin.site.register(Website)
admin.site.register(Category)
admin.site.register(Item)
