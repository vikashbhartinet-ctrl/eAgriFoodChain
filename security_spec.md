# eAgriFoodChain — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: Public `/users/{userId}` documents never store phone numbers, emails, bank details, or Aadhaar numbers. All private verification references live exclusively under `/users/{userId}/private/info` readable only by the owner or verified Admin.
2. **No Self-Verification or Self-Admin**: Users creating `/users/{userId}` can only initialize `verificationStatus` to `'unverified'` or `'pending'`. Only Admins can transition `verificationStatus` to `'verified'` or `'suspended'`, or create `/admins/{userId}` documents.
3. **Atomic Auction Bid Integrity**: A bid created in `/auctions/{auctionId}/bids/{bidId}` must:
   - Be placed by a verified signed-in user who is NOT the auction seller.
   - Reference a parent auction in `'live'` status.
   - Satisfy `amount >= startingPrice` (first bid) or `amount >= currentHighestBid + minBidIncrement`.
   - Synchronously update the parent `/auctions/{auctionId}` document in the same atomic transaction (`getAfter(...)` check).
4. **MRP Compliance on Agricultural Inputs**: Every `/input_listings/{inputId}` document requires a non-empty `sellerLicenseNumber`, `batchNumber`, `mfgDate`, `expiryDate`, and enforces `sellingPrice <= mrp`.
5. **Order Terminal State Locking & Payment Integrity**: Non-admin users cannot mark `paymentStatus = 'verified'` directly without server/admin verification flow or advance orders past terminal states (`Completed`, `Cancelled`, `Refunded`).
6. **Master Gate on Subcollections**: `/orders/{orderId}/messages/{messageId}` verifies via `get()` that the caller is `buyerId` or `sellerId` of the parent order (or Admin).
7. **Strict Temporal Integrity & Key Allowlists**: Every `create` verifies `createdAt == request.time`, `updatedAt == request.time`, and `keys().hasAll(...) && keys().hasOnly(...)`. Every `update` wraps with `isValid[Entity](incoming())` and explicit `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Verify Profile Escalation**: User creates `/users/{uid}` with `verificationStatus: 'verified'`.
2. **Shadow Ghost Field Injection**: Seller creates `/crop_listings/{id}` with extra field `isFeatured: true`.
3. **Cross-User PII Read**: Authenticated User B attempts `get` on `/users/{userA}/private/info`.
4. **Unverified Admin Email Spoofing**: Token has `email: 'vikashbharti.net@gmail.com'` with `email_verified: false`.
5. **Self-Bidding on Own Auction**: Seller places bid in `/auctions/{auctionId}/bids/{bidId}` where `bidderId == auction.sellerId`.
6. **Under-Increment Bid Manipulation**: Bidder submits `amount < currentHighestBid + minBidIncrement`.
7. **Orphaned Bid Without Parent Sync**: Bidder creates `/auctions/{auctionId}/bids/{bidId}` without atomically updating parent `currentHighestBid`.
8. **Input Selling Above MRP**: Supplier creates `/input_listings/{id}` with `sellingPrice: 1500, mrp: 1200`.
9. **Terminal Order Tampering**: Buyer attempts to modify `status` on an order already in `status: 'Completed'`.
10. **Unauthorized Order Chat Injection**: User C (neither buyer nor seller) attempts to create `/orders/{orderId}/messages/{msgId}`.
11. **ID Poisoning**: Attacker attempts write to `/crop_listings/{150_char_invalid_id}` containing spaces or `../`.
12. **Client-Forged Timestamp**: Attacker creates `/crop_listings/{id}` with backdated `createdAt` instead of `serverTimestamp()`.
