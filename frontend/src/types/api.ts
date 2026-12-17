// Mirror 1:1 các Enum và DTO từ Backend Spring Boot (com.angiangstay)

export type Role = "CUSTOMER" | "HOST" | "ADMIN";
export type ZoneCode = "CHAU_DOC" | "TINH_BIEN" | "TRI_TON" | "LONG_XUYEN";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type BookingStatus =
  | "PENDING_HOLD"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";
export type DiscountType = "FIXED" | "PERCENT";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type PayoutStatus = "PENDING" | "PAID";
export type PayoutType = "COMPLETED_STAY" | "CANCELLATION_RETAINED";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  errorCode?: string | null;
  data: T;
  timestamp?: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  isLocked?: boolean;
  lockedUntil?: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  user: UserProfile;
  accessToken: string;
  expiresInMs: number;
}

export interface Zone {
  id: number;
  code: ZoneCode;
  name: string;
  centerLat: number;
  centerLng: number;
}

export interface Attraction {
  id: number;
  zoneId: number;
  zoneCode: ZoneCode;
  zoneName: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  distanceKm?: number | null;
}

export interface Experience {
  id: number;
  zoneId: number;
  zoneCode: ZoneCode;
  zoneName: string;
  name: string;
  price: number;
  partnerName: string;
  marginRate?: number | null;
  isActive: boolean;
}

export interface RoomItem {
  id: number;
  roomTypeId: number;
  roomTypeName: string;
  roomCode: string;
  isActive: boolean;
  available?: boolean | null;
  createdAt?: string;
}

export interface RoomTypeItem {
  id: number;
  homestayId: number;
  name: string;
  basePrice: number;
  maxGuests: number;
  amenities: string;
  rooms: RoomItem[];
}

export interface HomestaySummary {
  id: number;
  name: string;
  slug: string;
  zoneId: number;
  zoneCode: ZoneCode;
  zoneName: string;
  hostId: number;
  hostName: string;
  lat: number;
  lng: number;
  approvalStatus: ApprovalStatus;
  avgRating: number;
  reviewCount: number;
  minBasePrice: number | null;
  maxGuests: number | null;
  totalActiveRooms: number;
  availableRoomCount: number | null;
}

export interface HomestayDetail {
  id: number;
  name: string;
  slug: string;
  zoneId: number;
  zoneCode: ZoneCode;
  zoneName: string;
  hostId: number;
  hostName: string;
  lat: number;
  lng: number;
  approvalStatus: ApprovalStatus;
  avgRating: number;
  reviewCount: number;
  roomTypes: RoomTypeItem[];
  nearbyAttractions: Attraction[];
  nearbyExperiences: Experience[];
}

export interface RoomCalendarDay {
  date: string; // YYYY-MM-DD
  status: "AVAILABLE" | "PENDING_HOLD" | "BOOKED" | "LOCKED";
  bookingCode?: string | null;
  lockReason?: string | null;
}

export interface RoomLock {
  id: number;
  roomId: number;
  roomCode: string;
  lockDate: string;
  reason: string;
  lockedById: number;
  lockedByName: string;
}

export interface NightPriceBreakdown {
  stayDate: string;
  basePrice: number;
  factor: number;
  nightPrice: number;
  appliedRule: string;
}

export interface PricePreviewResponse {
  roomId: number;
  roomCode: string;
  roomTypeName: string;
  homestayName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  nightBreakdowns: NightPriceBreakdown[];
  roomRevenue: number;
  experienceRevenue: number;
  voucherCode?: string | null;
  voucherDiscount: number;
  totalAmount: number;
}

export interface PricingRule {
  id: number;
  zoneId?: number | null;
  zoneCode?: ZoneCode | null;
  ruleName: string;
  priority: number;
  startDate: string;
  endDate: string;
  multiplier: number;
}

export interface BookingNightDto {
  stayDate: string;
  basePrice: number;
  factor: number;
  nightPrice: number;
}

export interface BookingExperienceDto {
  experienceId: number;
  experienceName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Booking {
  id: number;
  bookingCode: string;
  customerId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  homestayId: number;
  homestayName: string;
  homestaySlug: string;
  roomId: number;
  roomCode: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  roomRevenue: number;
  experienceRevenue: number;
  voucherCode?: string | null;
  voucherDiscount: number;
  totalAmount: number;
  status: BookingStatus;
  holdExpiresAt?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  cancelledAt?: string | null;
  refundRate?: number | null;
  refundAmount?: number | null;
  createdAt?: string;
  nightDetails?: BookingNightDto[];
  experienceDetails?: BookingExperienceDto[];
}

export interface PaymentLink {
  paymentId: number;
  bookingId: number;
  bookingCode: string;
  txId?: string | null;
  orderCode?: number | null;
  paymentMethod?: string | null;
  checkoutUrl?: string | null;
  qrCode?: string | null;
  bin?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  amount: number;
  status: PaymentStatus;
  holdExpiresAt?: string | null;
  paidAt?: string | null;
}

export interface Payout {
  id: number;
  bookingId: number;
  bookingCode: string;
  hostId: number;
  hostName: string;
  payoutType: PayoutType;
  baseRoomAmount: number;
  commissionRate: number;
  platformCommission: number;
  hostAmount: number;
  status: PayoutStatus;
  releasedById?: number | null;
  releasedAt?: string | null;
}

export interface Voucher {
  id: number;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrder: number;
  usageLimit: number;
  usedCount: number;
  remainingQuota: number;
  validFrom: string;
  validTo: string;
  active: boolean;
}

export interface TaggedHomestayItem {
  id: number;
  name: string;
  slug: string;
  zoneCode: ZoneCode;
  zoneName: string;
  avgRating: number;
  reviewCount: number;
  minBasePrice?: number | null;
}

export interface BlogPost {
  id: number;
  slug: string;
  title: string;
  metaDesc: string;
  content: string;
  authorName: string;
  viewCount: number;
  recommendedHomestays: TaggedHomestayItem[];
}

export interface Review {
  id: number;
  bookingId: number;
  bookingCode: string;
  homestayId: number;
  homestayName: string;
  userId: number;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}
