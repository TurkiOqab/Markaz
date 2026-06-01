import { api } from "./client";
import type {
  Transfer,
  TransferCreateInput,
  TransferSearchResponse,
  TransferStatus,
} from "../types/transfers";

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (entries.length === 0) return "";
  return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
}

export type TransferRoleView =
  | "requester"
  | "owner"
  | "requester_rabea"
  | "owner_rabea";

export function listTransfers(opts: { role_view?: TransferRoleView; status?: TransferStatus } = {}) {
  return api.get<Transfer[]>(`/api/transfers${qs(opts)}`);
}

export function getTransfer(id: number) {
  return api.get<Transfer>(`/api/transfers/${id}`);
}

export function createTransfer(input: TransferCreateInput) {
  return api.post<Transfer>("/api/transfers", input);
}

export function cancelTransfer(id: number) {
  return api.post<Transfer>(`/api/transfers/${id}/cancel`);
}

export function selectTransferOwner(id: number, owner_center_id: number) {
  return api.post<Transfer>(`/api/transfers/${id}/select-owner`, { owner_center_id });
}

export function forwardTransfer(id: number) {
  return api.post<Transfer>(`/api/transfers/${id}/forward`);
}

export function approveTransfer(id: number) {
  return api.post<Transfer>(`/api/transfers/${id}/approve`);
}

export function rejectTransfer(id: number, rejection_reason: string) {
  return api.post<Transfer>(`/api/transfers/${id}/reject`, { rejection_reason });
}

export function prepareTransfer(id: number) {
  return api.post<Transfer>(`/api/transfers/${id}/prepare`);
}

export function deliverTransfer(id: number, delivery_photo?: string | null) {
  return api.post<Transfer>(`/api/transfers/${id}/deliver`, {
    delivery_photo: delivery_photo ?? null,
  });
}

export function receiveTransfer(id: number, receive_photo?: string | null) {
  return api.post<Transfer>(`/api/transfers/${id}/receive`, {
    receive_photo: receive_photo ?? null,
  });
}

export interface TransferCloseInput {
  rating_of_owner?: number | null;
  rating_of_requester?: number | null;
  rating_notes_requester?: string | null;
  rating_notes_owner?: string | null;
}

export function closeTransfer(id: number, body: TransferCloseInput) {
  return api.post<Transfer>(`/api/transfers/${id}/close`, body);
}

export function searchTransferOwners(opts: {
  catalog_item_id: number;
  quantity_needed?: number;
  exclude_center_id?: number;
}) {
  return api.get<TransferSearchResponse>(`/api/transfers/search${qs(opts)}`);
}
