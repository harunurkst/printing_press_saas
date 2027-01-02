import { axios } from "@/lib/http";

import type {
  CategoryUpdate,
  Direction,
  EditorCategory,
  EditorItem,
  EditorSite,
  ItemInput,
  ItemUpdate,
  NamesInput,
  PublicSite,
  SettingsInput,
  SiteSettings,
} from "../types";

/** What visitors see. Short timeout: until it answers, the page waits on it. */
export function getPublicSite(): Promise<PublicSite> {
  return axios.get("/site/", { timeout: 5_000 });
}

export function getWebsite(): Promise<EditorSite> {
  return axios.get("/website/");
}

export function updateWebsite(input: SettingsInput): Promise<EditorSite> {
  return axios.patch("/website/", input);
}

function photoForm(file: File) {
  const form = new FormData();
  form.append("image", file);
  // Overrides the JSON default, else axios would turn the form into JSON. The browser then
  // adds the multipart boundary itself.
  return [form, { headers: { "Content-Type": "multipart/form-data" } }] as const;
}

export function uploadLogo(file: File): Promise<SiteSettings> {
  return axios.put("/website/logo/", ...photoForm(file));
}

export function removeLogo(): Promise<SiteSettings> {
  return axios.delete("/website/logo/");
}

export function createCategory(input: NamesInput): Promise<EditorCategory> {
  return axios.post("/website/categories/", input);
}

export function updateCategory(id: number, input: CategoryUpdate): Promise<EditorCategory> {
  return axios.patch(`/website/categories/${id}/`, input);
}

export function deleteCategory(id: number): Promise<void> {
  return axios.delete(`/website/categories/${id}/`);
}

export function moveCategory(id: number, direction: Direction): Promise<void> {
  return axios.post(`/website/categories/${id}/move/`, { direction });
}

export function createItem(input: ItemInput): Promise<EditorItem> {
  return axios.post("/website/items/", input);
}

export function updateItem(id: number, input: ItemUpdate): Promise<EditorItem> {
  return axios.patch(`/website/items/${id}/`, input);
}

export function deleteItem(id: number): Promise<void> {
  return axios.delete(`/website/items/${id}/`);
}

export function moveItem(id: number, direction: Direction): Promise<void> {
  return axios.post(`/website/items/${id}/move/`, { direction });
}

export function uploadItemPhoto(id: number, file: File): Promise<EditorItem> {
  return axios.post(`/website/items/${id}/photo/`, ...photoForm(file));
}

export function removeItemPhoto(id: number): Promise<EditorItem> {
  return axios.delete(`/website/items/${id}/photo/`);
}
