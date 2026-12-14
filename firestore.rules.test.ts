/**
 * Phase 0/5 Security Rules Verification Matrix for eAgriFoodChain
 * Documents adversarial payloads enforced by firestore.rules.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-verify user profile escalation',
    path: '/users/user_attacker',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_attacker', verificationStatus: 'verified', ratingAvg: 5, ratingCount: 100 },
  },
  {
    id: 2,
    name: 'Shadow ghost field injection on crop listing',
    path: '/crop_listings/crop_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cropName: 'Wheat', isFeatured: true, priorityRank: 1 },
  },
  {
    id: 3,
    name: 'Cross-user private PII read',
    path: '/users/farmer_a/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { callerUid: 'buyer_b' },
  },
  {
    id: 4,
    name: 'Unverified admin email spoofing',
    path: '/admins/spoofed_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { email: 'vikashbharti.net@gmail.com', email_verified: false },
  },
  {
    id: 5,
    name: 'Seller self-bidding on own live auction',
    path: '/auctions/auc_001/bids/bid_self',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { auctionId: 'auc_001', bidderId: 'seller_owner', amount: 3500 },
  },
  {
    id: 6,
    name: 'Under-increment auction bid manipulation',
    path: '/auctions/auc_001',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { currentHighestBid: 2510, minBidIncrement: 50, previousHighestBid: 2500 },
  },
  {
    id: 7,
    name: 'Orphaned bid without atomic parent sync',
    path: '/auctions/auc_001/bids/bid_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { auctionId: 'auc_001', bidderId: 'buyer_b', amount: 3000, parentSynced: false },
  },
  {
    id: 8,
    name: 'Regulated agricultural input priced above MRP',
    path: '/input_listings/inp_illegal',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { productName: 'Neem Urea', mrp: 266, sellingPrice: 350, sellerLicenseNumber: 'LIC-001' },
  },
  {
    id: 9,
    name: 'Terminal order state tampering',
    path: '/orders/ord_completed',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { previousStatus: 'Completed', status: 'Cancelled' },
  },
  {
    id: 10,
    name: 'Third-party order negotiation chat injection',
    path: '/orders/ord_001/messages/msg_intruder',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { orderId: 'ord_001', senderId: 'unrelated_user', body: 'Phishing link' },
  },
  {
    id: 11,
    name: 'Document ID poisoning with invalid path characters',
    path: '/crop_listings/invalid id with spaces and 150+ chars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cropName: 'Mustard' },
  },
  {
    id: 12,
    name: 'Client-forged backdated createdAt timestamp',
    path: '/crop_listings/crop_backdated',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cropName: 'Soybean', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 13,
    name: 'Self-ordering own marketplace listing',
    path: '/orders/ord_self_trade',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { buyerId: 'user_a', sellerId: 'user_a', subtotal: 5000, totalAmount: 5059 },
  },
  {
    id: 14,
    name: 'Order totalAmount tampered below subtotal',
    path: '/orders/ord_tampered_total',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { buyerId: 'buyer_a', sellerId: 'seller_b', subtotal: 10000, totalAmount: 100 },
  },
  {
    id: 15,
    name: 'Unsafe javascript: imageUrl scheme injection on listing',
    path: '/crop_listings/crop_xss_img',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { cropName: 'Wheat', imageUrl: 'javascript:alert(1)' },
  },
];
