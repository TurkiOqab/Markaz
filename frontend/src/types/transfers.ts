// Inter-center transfer orders — see backend/app/schemas/transfers.py.

export type TransferStatus =
  | "pending_rabea_search"
  | "pending_owner_rabea"
  | "pending_owner_manager"
  | "rejected"
  | "approved"
  | "preparing"
  | "in_transit"
  | "received"
  | "completed"
  | "cancelled";

export interface Transfer {
  id: number;
  status: TransferStatus;
  rejection_reason: string | null;

  catalog_item_id: number;
  item_name: string;
  item_unit: string;
  quantity: number;
  reason: string;

  requester_center_id: number;
  requester_center_label: string;
  requester_rabea_id: number | null;
  owner_center_id: number | null;
  owner_center_label: string | null;
  owner_rabea_id: number | null;

  rabea_selected_at: string | null;
  rabea_forwarded_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  prepared_at: string | null;
  delivered_at: string | null;
  received_at: string | null;
  completed_at: string | null;

  delivery_photo: string | null;
  receive_photo: string | null;

  rating_of_owner: number | null;
  rating_of_requester: number | null;
  rating_notes_requester: string | null;
  rating_notes_owner: string | null;

  created_at: string;
  updated_at: string;
}

export interface TransferCreateInput {
  catalog_item_id: number;
  quantity: number;
  reason?: string;
}

export interface TransferSearchHit {
  center_id: number;
  center_label: string;
  center_call_sign: string | null;
  rabea_id: number | null;
  quantity_available: number;
}

export interface TransferSearchResponse {
  item_name: string;
  item_unit: string;
  quantity_needed: number;
  hits: TransferSearchHit[];
}
