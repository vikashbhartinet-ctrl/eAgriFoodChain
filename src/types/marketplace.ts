import { Timestamp } from 'firebase/firestore';

export type Season = 'Rabi' | 'Kharif' | 'Zaid';
export type QuantityUnit = 'Kilogram' | 'Quintal' | 'Metric Ton';
export type QualityGrade = 'FAQ' | 'Grade A' | 'Grade B' | 'Organic Certified' | 'Export Quality';
export type DeliveryMode = 'Pickup Only' | 'Delivery Available' | 'Both';
export type ListingStatus = 'active' | 'sold_out' | 'paused' | 'removed';
export type LanguageCode = 'en' | 'hi' | 'mr' | 'pa' | 'te';

export type AccountType =
  | 'farmer'
  | 'buyer'
  | 'trader'
  | 'wholesaler'
  | 'retailer'
  | 'processor'
  | 'exporter'
  | 'cooperative'
  | 'equipment_dealer'
  | 'input_supplier'
  | 'transporter'
  | 'warehouse_operator';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'suspended';

export type AdminRole =
  | 'super_admin'
  | 'operations_admin'
  | 'verification_officer'
  | 'finance_admin'
  | 'customer_support'
  | 'content_moderator';

export type EquipmentListingMode = 'New' | 'Used' | 'Rental' | 'Service' | 'Spare Parts';
export type EquipmentPriceUnit = 'Total' | 'Per Day' | 'Per Hour' | 'Per Acre';

export type InputCategory =
  | 'Fertilizers'
  | 'Organic Manure'
  | 'Biofertilizers'
  | 'Certified Seeds'
  | 'Irrigation Products'
  | 'Agricultural Tools'
  | 'Crop Protection';

export type OrderStatus =
  | 'Order Requested'
  | 'Offer Received'
  | 'Negotiation'
  | 'Accepted'
  | 'Payment Pending'
  | 'Payment Verified'
  | 'Pickup Scheduled'
  | 'In Transit'
  | 'Delivered'
  | 'Quality Inspection'
  | 'Completed'
  | 'Cancelled'
  | 'Disputed'
  | 'Refunded';

export type PaymentMethod = 'UPI' | 'Bank Transfer' | 'Card' | 'Authorized Gateway';
export type PaymentStatus = 'unpaid' | 'pending_verification' | 'verified' | 'refunded';

export interface UserProfile {
  uid: string;
  displayName: string;
  accountType: AccountType;
  state: string;
  district: string;
  villageOrMarket?: string;
  preferredLanguage: LanguageCode;
  farmerCategory?: string;
  businessName?: string;
  verificationStatus: VerificationStatus;
  ratingAvg: number;
  ratingCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  mobileMasked?: string;
  otpVerified: boolean;
  aadhaarRefHash?: string;
  farmerIdRef?: string;
  gstOrLicenseRef?: string;
  bankVerificationStatus: 'not_submitted' | 'pending' | 'verified';
  notifyOffers: boolean;
  notifyBids: boolean;
  notifyOrders: boolean;
  notifyPromos: boolean;
  updatedAt?: Timestamp;
}

export interface AdminRecord {
  uid: string;
  adminRole: AdminRole;
  email: string;
  assignedBy: string;
  createdAt?: Timestamp;
}

export interface CropListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  cropName: string;
  cropCategory: string;
  season: Season;
  variety: string;
  harvestYear: number;
  state: string;
  district: string;
  villageLocation?: string;
  availableQuantity: number;
  quantityUnit: QuantityUnit;
  expectedPrice: number;
  minSellingPrice?: number;
  qualityGrade: QualityGrade;
  harvestDate?: string;
  storageCondition?: string;
  moisturePercent?: number;
  qualityCertificateRef?: string;
  inspectionSummary?: string;
  deliveryMode: DeliveryMode;
  imageUrl?: string;
  status: ListingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isReference?: boolean;
}

export interface Auction {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  cropName: string;
  season: Season;
  variety?: string;
  state: string;
  district: string;
  quantity: number;
  quantityUnit: QuantityUnit;
  qualityGrade?: string;
  startingPrice: number;
  reservePrice: number;
  minBidIncrement: number;
  currentHighestBid: number;
  highestBidderId?: string;
  highestBidderName?: string;
  bidCount: number;
  startTimeIso?: string;
  endTimeMs: number;
  antiSnipingEnabled: boolean;
  deliveryTerms?: string;
  imageUrl?: string;
  status: 'upcoming' | 'live' | 'closed' | 'cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isReference?: boolean;
}

export interface AuctionBid {
  id: string;
  auctionId: string;
  bidderId: string;
  bidderName: string;
  amount: number;
  createdAt?: Timestamp;
}

export interface EquipmentListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  category: string;
  listingMode: EquipmentListingMode;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  condition: string;
  price: number;
  priceUnit: EquipmentPriceUnit;
  state: string;
  district: string;
  warranty?: string;
  specifications?: string;
  imageUrl?: string;
  status: ListingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isReference?: boolean;
}

export interface InputListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerLicenseNumber: string;
  licenseVerified: boolean;
  category: InputCategory;
  productName: string;
  manufacturer: string;
  registrationNumber?: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  mrp: number;
  sellingPrice: number;
  packSize: string;
  availableStock: number;
  state: string;
  district: string;
  specifications?: string;
  imageUrl?: string;
  status: ListingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isReference?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  listingType: 'crop' | 'auction' | 'equipment' | 'input';
  listingId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  quantityUnit: string;
  unitPrice: number;
  offeredPrice: number;
  subtotal: number;
  platformFee: number;
  gstAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  deliveryAddress: string;
  pickupLocation?: string;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  body: string;
  proposedPrice?: number;
  createdAt?: Timestamp;
}

export interface LogisticsRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  orderNumber?: string;
  vehicleType: 'Tractor Transport' | 'Small Goods Vehicle' | 'Truck' | 'Bulk Grain Carrier' | 'Local Pickup';
  pickupLocation: string;
  deliveryLocation: string;
  estimatedDistanceKm: number;
  weightTons: number;
  quotedPrice: number;
  transporterName?: string;
  vehicleNumber?: string;
  status: 'Requested' | 'Quoted' | 'Scheduled' | 'In Transit' | 'Delivered' | 'Cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Warehouse {
  id: string;
  operatorId: string;
  operatorName: string;
  name: string;
  state: string;
  district: string;
  storageType: 'Dry Grain Godown' | 'Cold Storage' | 'Controlled Atmosphere Silo' | 'WDRA Certified Warehouse';
  totalCapacityMT: number;
  availableCapacityMT: number;
  ratePerMtPerMonth: number;
  facilities?: string;
  insured: boolean;
  status: 'active' | 'full' | 'inactive';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isReference?: boolean;
}

export interface WarehouseBooking {
  id: string;
  warehouseId: string;
  warehouseName: string;
  operatorId: string;
  farmerId: string;
  farmerName: string;
  cropName: string;
  quantityMT: number;
  durationDays: number;
  totalCost: number;
  status: 'Requested' | 'Confirmed' | 'Stored' | 'Released' | 'Cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Dispute {
  id: string;
  orderId: string;
  orderNumber: string;
  raisedById: string;
  raisedByName: string;
  againstUserId: string;
  reason: string;
  description: string;
  evidenceSummary?: string;
  status: 'Open' | 'Under Review' | 'Resolved' | 'Refund Approved' | 'Rejected';
  resolutionNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  type: 'offer' | 'bid' | 'outbid' | 'order' | 'payment' | 'delivery' | 'verification' | 'dispute';
  title: string;
  body: string;
  isRead: boolean;
  createdAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp;
}

export interface PlatformConfig {
  platformFeePercent: number;
  rabiCrops: string;
  kharifCrops: string;
  zaidCrops: string;
  complianceNotice?: string;
  updatedAt?: Timestamp;
}

export type MainRoute =
  | 'home'
  | 'crops'
  | 'auctions'
  | 'equipment'
  | 'inputs'
  | 'prices'
  | 'orders'
  | 'profile';
