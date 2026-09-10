/**
 * Shared literal unions + interfaces. Mirrored as `as const` arrays so the
 * Drizzle schema and the domain core can never drift — a status added here
 * without a matching schema column (or vice versa) is a type error somewhere.
 */

export const DEPARTMENTS = ["kitchen", "drinks", "both", "none"] as const
export type Department = (typeof DEPARTMENTS)[number]

export const ORDER_TYPES = ["dine_in", "preorder", "delivery", "retail"] as const
export type OrderType = (typeof ORDER_TYPES)[number]

export const TENDERS = ["stripe", "qerko", "cash"] as const
export type Tender = (typeof TENDERS)[number]

export const FULFILMENTS = ["eat_in", "takeaway"] as const
export type Fulfilment = (typeof FULFILMENTS)[number]

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "served",
  "collected",
  "completed",
  "cancelled",
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ROLES = ["owner", "manager", "waiter", "kitchen"] as const
export type Role = (typeof ROLES)[number]

export const GUEST_ROLES = ["owner", "manager", "kitchen", "waiter", "guest"] as const
export type GuestRole = (typeof GUEST_ROLES)[number]

export const DIETARY_TAGS = [
  "vegetarian",
  "vegan",
  "contains-seafood",
  "contains-pork",
  "contains-beef",
  "contains-chicken",
  "contains-nuts",
  "gluten-free",
  "dairy-free",
  "halal",
  "kosher",
] as const
export type DietaryTag = (typeof DIETARY_TAGS)[number]

export const ORDER_SOURCES = ["qr", "online", "staff"] as const
export type OrderSource = (typeof ORDER_SOURCES)[number]

export interface PriceTier {
  quantity: string
  price: number
}

export interface OptionGroupValue {
  value: string
  label?: string
  priceDelta?: number
  isDefault?: boolean
}

export interface OptionGroup {
  key: string
  label?: string
  values: OptionGroupValue[]
  required: boolean
  multi?: boolean
}

export interface VariantOption {
  name: string
  price: number
}

export interface Category {
  id: string
  name: string
  displayName: string
  displayNameLocal?: string
  subtitle?: string
  sortOrder: number
  isActive: boolean
}

export interface MenuItem {
  id: string
  name: string
  description?: string
  /** Unit price in Cents. */
  price: number
  categoryId: string
  isAvailable: boolean
  archivedAt?: number
  sortOrder: number
  imageUrl?: string
  allergens?: string[]
  nameLocal?: string
  nameChinese?: string
  nameGerman?: string
  signatureEmoji?: string
  quantity?: string
  isSweet?: boolean
  isFeatured?: boolean
  isGlutenFree?: boolean
  portionGrams?: number
  servingSize?: string
  priceTiers?: PriceTier[]
  itemCode?: string
  optionGroups?: OptionGroup[]
  dietaryTags?: DietaryTag[]
  department?: Department
  variants?: VariantOption[]
  /** Per-item override of the VAT rate, in basis points (e.g. 1200 = 12%). */
  vatRateOverride?: number
  createdAt?: number
  updatedAt?: number
}

export interface OrderLineOption {
  groupKey: string
  value: string
}

export interface OrderLineInput {
  menuItemId: string
  name: string
  /** Snapshotted unit price in Cents at order time. */
  unitPrice: number
  quantity: number
  options?: OrderLineOption[]
  note?: string
  department?: Department
  /** Snapshotted VAT rate in basis points for this line. */
  vatRate: number
}

export interface OrderLine extends OrderLineInput {
  id: string
  orderId: string
  sortOrder: number
  /** Pre-tax line total in Cents (= unitPrice * quantity). */
  lineSubtotal: number
  /** VAT amount for this line in Cents. */
  lineTax: number
  /** Inclusive line total in Cents (= lineSubtotal, since VAT is inclusive). */
  lineTotal: number
}

export type PaymentStatus = "pending" | "authorized" | "captured" | "refunded" | "failed"

export interface Payment {
  id: string
  tender: Tender
  /** Amount in Cents. */
  amount: number
  status: PaymentStatus
  createdAt: number
  externalRef?: string
}

export type LedgerEventType =
  | "order_created"
  | "status_changed"
  | "payment_added"
  | "payment_refunded"
  | "line_added"
  | "line_removed"
  | "note_added"
  | "cancelled"

export interface LedgerEvent {
  id: string
  orderId: string
  type: LedgerEventType
  status?: OrderStatus
  tender?: Tender
  /** Amount in Cents when meaningful (payments). */
  amount?: number
  note?: string
  actor: Role | "guest" | "system"
  at: number
  prevHash: string
  hash: string
}

export interface AuthUser {
  id: string
  name: string
  email: string
  role: GuestRole
}

export const LOCALES = ["en", "cs", "zh", "de"] as const
export type Locale = (typeof LOCALES)[number]
