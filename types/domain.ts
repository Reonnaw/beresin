import type { Enums, Tables } from "@/types/database";

export type UserRole = Enums<"user_role">;
export type ModuleType = Enums<"module_type">;
export type IssueSeverity = Enums<"issue_severity">;
export type ServiceType = Enums<"service_type">;
export type BookingStatus = Enums<"booking_status">;
export type OrderStatus = Enums<"order_status">;
export type EscrowStatus = Enums<"escrow_status">;
export type WarrantyStatus = Enums<"warranty_status">;
export type BlockchainStatus = Enums<"blockchain_status">;
export type WarrantyClaimStatus = Enums<"warranty_claim_status">;

export type Profile = Tables<"profiles">;
export type DiagnosticIssue = Tables<"diagnostic_issues">;
export type SparePart = Tables<"spare_parts">;
export type ServiceBooking = Tables<"service_bookings">;
export type Order = Tables<"orders">;
export type OrderItem = Tables<"order_items">;
export type PartReview = Tables<"part_reviews">;
export type SiteReview = Tables<"site_reviews">;
export type PaymentTransaction = Tables<"payment_transactions">;
export type EscrowLedgerEntry = Tables<"escrow_ledger">;
export type EscrowMovement = Tables<"escrow_movements">;
export type TechnicianPayout = Tables<"technician_payouts">;
export type WorkProof = Tables<"work_proofs">;
export type Warranty = Tables<"warranties">;
export type WarrantyClaim = Tables<"warranty_claims">;
export type AppNotification = Tables<"notifications">;

export type OrderWithItems = Order & {
  order_items: (OrderItem & { spare_parts: SparePart })[];
};

/** One issue the user confirmed while inspecting a module in the 3D viewer. */
export type DiagnosisFinding = {
  moduleType: ModuleType;
  issueId: string;
};

/** Shape stored in service_bookings.diagnosis so the technician sees what the user found. */
export type DiagnosisSnapshot = {
  findings: Pick<DiagnosisFinding, "issueId">[];
};

/** A catalog part with only the star values of its reviews, enough for the summary line. */
export type SparePartWithRatings = SparePart & {
  part_reviews: Pick<PartReview, "rating">[];
};
