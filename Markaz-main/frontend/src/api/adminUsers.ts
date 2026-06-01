import { api } from "./client";
import type { AppUser, AppUserCreate, AppUserUpdate } from "../types/models";

/** Admin (system-manager) user management. All endpoints require admin auth. */
export function listAppUsers() {
  return api.get<{ items: AppUser[]; total: number }>("/api/admin/users");
}

export function createAppUser(input: AppUserCreate) {
  return api.post<AppUser>("/api/admin/users", input);
}

export function updateAppUser(id: number, input: AppUserUpdate) {
  return api.patch<AppUser>(`/api/admin/users/${id}`, input);
}

export function deleteAppUser(id: number) {
  return api.del<void>(`/api/admin/users/${id}`);
}
