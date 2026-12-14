import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gavel,
  History,
  MapPin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  BRAND_ASSETS,
  getDistrictsForState,
  INDIA_STATES_AND_UTS,
  SEASON_CROP_CATALOG,
} from '../data/indiaLocations';
import {
  db,
  formatINR,
  generateOrderNumber,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  sanitizeText,
} from '../lib/firebase';
import { Auction, AuctionBid, QuantityUnit, Season } from '../types/marketplace';
import { MediaImage } from './MediaImage';

interface AuctionsViewProps {
  auctions: Auction[];
  onRefresh: () => Promise<void>;
  externalAuctionId?: string | null;
  onClearExternalAuction?: () => void;
}

function formatRemaining(endTimeMs: number, nowMs: number): string {
  const diff = endTimeMs - nowMs;
  if (diff <= 0) return 'Closed';
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function AuctionsView({
  auctions,
  onRefresh,
  externalAuctionId,
  onClearExternalAuction,
}: AuctionsViewProps) {
  const { user, profile, isAdmin, handleSignIn, showToast, createNotification, setRoute } = useApp();

  const [statusTab, setStatusTab] = useState<'all' | 'live' | 'upcoming' | 'closed'>('all');
  const [selectedAuction, setSelectedAuction] = useState<Auction | null>(null);
  const [bidHistory, setBidHistory] = useState<AuctionBid[]>([]);
  const [bidAmount, setBidAmount] = useState('');
  const [bidding, setBidding] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formSeason, setFormSeason] = useState<Season>('Rabi');
  const [formCropName, setFormCropName] = useState('Wheat');
  const [formVariety, setFormVariety] = useState('Sharbati Grade-A');
  const [formState, setFormState] = useState(profile?.state || 'Madhya Pradesh');
  const [formDistrict, setFormDistrict] = useState(profile?.district || 'Sehore');
  const [formQty, setFormQty] = useState('100');
  const [formUnit, setFormUnit] = useState<QuantityUnit>('Quintal');
  const [formGrade, setFormGrade] = useState('Grade A');
  const [formStartPrice, setFormStartPrice] = useState('2700');
  const [formReservePrice, setFormReservePrice] = useState('2850');
  const [formIncrement, setFormIncrement] = useState('25');
  const [formDurationHrs, setFormDurationHrs] = useState('4');
  const [formAntiSnipe, setFormAntiSnipe] = useState(true);
  const [formDeliveryTerms, setFormDeliveryTerms] = useState('Ex-Mandi Pickup · Loading Included');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!externalAuctionId) return;
    const found = auctions.find((a) => a.id === externalAuctionId);
    if (found) {
      setSelectedAuction(found);
      setBidAmount(
        String(found.bidCount === 0 ? found.startingPrice : found.currentHighestBid + found.minBidIncrement),
      );
      onClearExternalAuction?.();
    }
  }, [externalAuctionId, auctions, onClearExternalAuction]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedAuction) setSelectedAuction(null);
        else if (showCreateModal) setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedAuction, showCreateModal]);

  // Live bid history subscription when a live Firestore auction is inspected
  const selectedId = selectedAuction && !selectedAuction.isReference ? selectedAuction.id : null;
  useEffect(() => {
    if (!selectedId) {
      setBidHistory([]);
      return;
    }
    const q = query(
      collection(db, 'auctions', selectedId, 'bids'),
      where('auctionId', '==', selectedId),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AuctionBid, 'id'>),
          }))
          .sort((a, b) => b.amount - a.amount);
        setBidHistory(items);
      },
      (err) => {
        console.warn('Bid history listener warning:', err.message);
      },
    );
    return unsub;
  }, [selectedId]);

  // Keep selectedAuction fresh with parent auctions array
  const activeAuction = selectedAuction
    ? auctions.find((a) => a.id === selectedAuction.id) || selectedAuction
    : null;

  const filtered = auctions.filter((a) => (statusTab === 'all' ? true : a.status === statusTab));

  const getMinNextBid = (auc: Auction) =>
    auc.bidCount === 0 ? auc.startingPrice : auc.currentHighestBid + auc.minBidIncrement;

  const openAuctionRoom = (auc: Auction) => {
    setSelectedAuction(auc);
    setBidAmount(String(getMinNextBid(auc)));
  };

  const handlePlaceAtomicBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAuction) return;
    if (!user) {
      await handleSignIn();
      return;
    }
    if (activeAuction.isReference) {
      showToast(
        'This is a national showcase auction. Create a live auction or seed starter lots in your Profile to bid on live Firestore auctions.',
        'info',
      );
      return;
    }
    if (activeAuction.sellerId === user.uid) {
      showToast('Auction rules prohibit sellers from bidding on their own lot.', 'error');
      return;
    }

    const amountNum = Number(bidAmount);
    const minRequired = getMinNextBid(activeAuction);
    if (!Number.isFinite(amountNum) || amountNum < minRequired) {
      showToast(`Bid must be at least ${formatINR(minRequired)}.`, 'error');
      return;
    }

    setBidding(true);
    const auctionRef = doc(db, 'auctions', activeAuction.id);
    const bidId = generateSafeId('bid');
    const bidRef = doc(db, 'auctions', activeAuction.id, 'bids', bidId);

    let prevBidderId: string | undefined;

    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(auctionRef);
        if (!snap.exists()) {
          throw new Error('Auction no longer exists.');
        }
        const cur = snap.data() as Omit<Auction, 'id'>;
        if (cur.status !== 'live' || Date.now() > cur.endTimeMs) {
          throw new Error('This auction has already closed.');
        }
        if (cur.sellerId === user.uid) {
          throw new Error('Sellers cannot bid on their own auction.');
        }
        const serverMin =
          cur.bidCount === 0 ? cur.startingPrice : cur.currentHighestBid + cur.minBidIncrement;
        if (amountNum < serverMin) {
          throw new Error(`Another bidder outbid you! Minimum valid bid is now ${formatINR(serverMin)}.`);
        }

        prevBidderId = cur.highestBidderId;

        // Anti-sniping rule: extend by 2 minutes if bid arrives in final 2 minutes
        let nextEndTimeMs = cur.endTimeMs;
        if (cur.antiSnipingEnabled && cur.endTimeMs - Date.now() < 120000) {
          nextEndTimeMs = Date.now() + 120000;
        }

        const bidderName = sanitizeText(profile?.displayName || user.displayName || 'Verified Bidder', 100);

        tx.set(bidRef, {
          auctionId: activeAuction.id,
          bidderId: user.uid,
          bidderName,
          amount: amountNum,
          createdAt: serverTimestamp(),
        });

        tx.update(auctionRef, {
          currentHighestBid: amountNum,
          highestBidderId: user.uid,
          highestBidderName: bidderName,
          bidCount: cur.bidCount + 1,
          endTimeMs: nextEndTimeMs,
          updatedAt: serverTimestamp(),
        });
      });

      if (prevBidderId && prevBidderId !== user.uid) {
        await createNotification(
          prevBidderId,
          'outbid',
          `Outbid Alert: ${activeAuction.cropName}`,
          `A higher bid of ${formatINR(amountNum)}/${activeAuction.quantityUnit} was placed on ${activeAuction.cropName}.`,
        );
      }

      showToast(`Atomic bid of ${formatINR(amountNum)} recorded.`, 'success');
      setBidAmount(String(amountNum + activeAuction.minBidIncrement));
      await onRefresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Bid rejected';
      if (msg.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.WRITE, `auctions/${activeAuction.id}/bids/${bidId}`);
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setBidding(false);
    }
  };

  const handleCloseAuction = async (auc: Auction) => {
    if (!user || auc.isReference) return;
    try {
      await updateDoc(doc(db, 'auctions', auc.id), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
      if (auc.highestBidderId) {
        await createNotification(
          auc.highestBidderId,
          'bid',
          `You Won Auction: ${auc.cropName}`,
          `Winning bid ${formatINR(auc.currentHighestBid)}/${auc.quantityUnit}. Place your final purchase order now.`,
        );
      }
      showToast('Auction closed cleanly.', 'success');
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `auctions/${auc.id}`);
    }
  };

  const handleClaimWinningOrder = async (auc: Auction) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (auc.sellerId === user.uid) {
      showToast('Sellers cannot claim a winning buyer order on their own auction.', 'error');
      return;
    }
    const orderId = generateSafeId('ord');
    const orderNumber = generateOrderNumber();
    const subtotal = Math.round(auc.quantity * auc.currentHighestBid);
    const platformFee = Math.round(subtotal * 0.01);
    const gstAmount = Math.round(platformFee * 0.18);
    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        listingType: 'auction',
        listingId: auc.id,
        itemTitle: sanitizeText(`Auction Lot: ${auc.cropName} (${auc.variety || auc.season})`, 120),
        buyerId: user.uid,
        buyerName: sanitizeText(profile?.displayName || user.displayName || 'Winner', 100),
        sellerId: auc.sellerId,
        sellerName: sanitizeText(auc.sellerName, 100),
        quantity: auc.quantity,
        quantityUnit: auc.quantityUnit,
        unitPrice: auc.currentHighestBid,
        offeredPrice: auc.currentHighestBid,
        subtotal,
        platformFee,
        gstAmount,
        totalAmount: subtotal + platformFee + gstAmount,
        paymentMethod: 'Bank Transfer',
        paymentStatus: 'unpaid',
        status: 'Order Requested',
        deliveryAddress: sanitizeText(
          profile ? `${profile.district}, ${profile.state}` : 'Buyer Dispatch Warehouse',
          240,
        ),
        pickupLocation: sanitizeText(`${auc.district}, ${auc.state}`, 180),
        notes: 'Final purchase order from winning agricultural auction bid.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Winning order ${orderNumber} generated. Proceed to Orders for settlement.`, 'success');
      setSelectedAuction(null);
      setRoute('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleCreateAuction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    const qtyNum = Number(formQty);
    const startNum = Number(formStartPrice);
    const reserveNum = Number(formReservePrice);
    const incNum = Number(formIncrement);
    const hrsNum = Math.max(1, Number(formDurationHrs) || 4);

    if (qtyNum <= 0 || startNum <= 0 || incNum <= 0) {
      showToast('Quantity, starting price, and minimum bid increment must be positive.', 'error');
      return;
    }

    const aucId = generateSafeId('auc');
    const seasonImg =
      formSeason === 'Rabi'
        ? BRAND_ASSETS.rabiGrains
        : formSeason === 'Kharif'
          ? BRAND_ASSETS.kharifPaddy
          : BRAND_ASSETS.zaidProduce;

    try {
      await setDoc(doc(db, 'auctions', aucId), {
        sellerId: user.uid,
        sellerName: sanitizeText(profile?.displayName || user.displayName || 'Farmer Seller', 100),
        sellerVerified: profile?.verificationStatus === 'verified',
        cropName: sanitizeText(formCropName, 80),
        season: formSeason,
        variety: sanitizeText(formVariety, 80),
        state: sanitizeText(formState, 80),
        district: sanitizeText(formDistrict, 80),
        quantity: qtyNum,
        quantityUnit: formUnit,
        qualityGrade: sanitizeText(formGrade, 40),
        startingPrice: startNum,
        reservePrice: Math.max(0, reserveNum),
        minBidIncrement: incNum,
        currentHighestBid: 0,
        bidCount: 0,
        startTimeIso: new Date().toISOString(),
        endTimeMs: Date.now() + hrsNum * 3600000,
        antiSnipingEnabled: formAntiSnipe,
        deliveryTerms: sanitizeText(formDeliveryTerms, 120),
        imageUrl: seasonImg,
        status: 'live',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Live auction launched for ${formCropName}.`, 'success');
      setShowCreateModal(false);
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `auctions/${aucId}`);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            Online Agricultural Auctions
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Atomic bid validation, transparent bid ledgers, reserve-price protection, and anti-sniping extensions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setShowCreateModal(true) : handleSignIn())}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          Create Auction Lot
        </button>
      </div>

      {/* Status Segmented Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg mb-7">
        {(['all', 'live', 'upcoming', 'closed'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusTab(tab)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md capitalize cursor-pointer ${
              statusTab === tab ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
            }`}
          >
            {tab} ({tab === 'all' ? auctions.length : auctions.filter((a) => a.status === tab).length})
          </button>
        ))}
      </div>

      {/* Auctions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filtered.map((auc) => {
          const timeLeft = formatRemaining(auc.endTimeMs, nowMs);
          const reserveMet = auc.currentHighestBid >= auc.reservePrice && auc.reservePrice > 0;
          return (
            <div
              key={auc.id}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col sm:flex-row"
            >
              <div className="sm:w-52 shrink-0 bg-stone-100">
                <MediaImage
                  src={auc.imageUrl || BRAND_ASSETS.rabiGrains}
                  alt={auc.cropName}
                  className="w-full h-48 sm:h-full object-cover"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 mb-1.5">
                    <span>
                      <strong className="text-[#1B5E20] uppercase">{auc.status}</strong> · {auc.season}
                      {auc.isReference ? ' · Showcase' : ''}
                    </span>
                    <span className="font-mono tabular-nums inline-flex items-center gap-1 text-[#7A5226] font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      {auc.status === 'closed' ? 'Closed' : timeLeft}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#141A15]">
                    {auc.cropName} — {auc.variety || 'Graded Lot'}
                  </h3>

                  <p className="text-xs text-stone-600 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    {auc.district}, {auc.state} · {auc.quantity} {auc.quantityUnit}
                  </p>

                  <p className="text-xs text-stone-500 mt-1 flex items-center gap-1">
                    Seller: {auc.sellerName}
                    {auc.sellerVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#1B5E20]" />}
                  </p>

                  <div className="mt-4 pt-3 border-t border-stone-100 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-stone-500">Current Highest Bid</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                        {formatINR(auc.currentHighestBid || auc.startingPrice)}
                        <span className="text-xs font-sans font-normal text-stone-500">
                          /{auc.quantityUnit}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500">Bid Increment &amp; Reserve</p>
                      <p className="font-mono tabular-nums text-stone-800 font-semibold mt-1">
                        +{formatINR(auc.minBidIncrement)} ·{' '}
                        <span className={reserveMet ? 'text-[#1B5E20]' : 'text-stone-600'}>
                          {reserveMet ? 'Reserve Met' : 'Reserve Protected'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAuctionRoom(auc)}
                    className="flex-1 py-2.5 px-4 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[40px]"
                  >
                    {auc.status === 'live' ? `Enter Live Auction (${auc.bidCount} bids)` : 'View Auction Ledger'}
                  </button>
                  {user && auc.sellerId === user.uid && auc.status === 'live' && !auc.isReference && (
                    <button
                      type="button"
                      onClick={() => handleCloseAuction(auc)}
                      className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Close Lot
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Auction Room Modal */}
      {activeAuction && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-xs text-[#1B5E20] font-semibold">
                  {activeAuction.season} Auction · {activeAuction.district}, {activeAuction.state}
                </p>
                <h2 className="text-xl font-bold text-[#141A15]">
                  {activeAuction.cropName} — {activeAuction.variety || 'Graded Lot'}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {activeAuction.quantity} {activeAuction.quantityUnit} · {activeAuction.deliveryTerms}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuction(null)}
                className="p-2 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 bg-[#F8F9F7] border border-stone-200 rounded-xl p-4 mb-5">
              <div>
                <p className="text-xs text-stone-500">Highest Bid</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                  {formatINR(activeAuction.currentHighestBid || activeAuction.startingPrice)}
                </p>
                <p className="text-[11px] text-stone-500 truncate">
                  {activeAuction.highestBidderName || 'No bids yet'}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Min Increment</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#1B5E20]">
                  +{formatINR(activeAuction.minBidIncrement)}
                </p>
                <p className="text-[11px] text-stone-500">
                  {activeAuction.antiSnipingEnabled ? 'Anti-sniping +2m' : 'Fixed end'}
                </p>
              </div>
              <div>
                <p className="text-xs text-stone-500">Time Remaining</p>
                <p className="text-base font-bold font-mono tabular-nums text-[#7A5226]">
                  {activeAuction.status === 'closed'
                    ? 'Closed'
                    : formatRemaining(activeAuction.endTimeMs, nowMs)}
                </p>
                <p className="text-[11px] text-stone-500">{activeAuction.bidCount} verified bids</p>
              </div>
            </div>

            {/* Bidding Form */}
            {activeAuction.status === 'live' && activeAuction.endTimeMs > nowMs ? (
              user && activeAuction.sellerId === user.uid ? (
                <div className="mb-6 p-4 bg-[#F5EFE6] border border-[#7A5226]/20 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#4A3219]">Your Live Auction Lot</p>
                    <p className="text-xs text-stone-700">
                      Sellers cannot bid on their own lot. Monitor live bids below or close the lot when ready.
                    </p>
                  </div>
                  {!activeAuction.isReference && (
                    <button
                      type="button"
                      onClick={() => handleCloseAuction(activeAuction)}
                      className="px-4 py-2 bg-[#7A5226] hover:bg-[#5E3E1C] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Finalize &amp; Close Auction
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={handlePlaceAtomicBid} className="mb-6">
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Place Atomic Verified Bid (Minimum {formatINR(getMinNextBid(activeAuction))}/
                    {activeAuction.quantityUnit})
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      required
                      type="number"
                      min={getMinNextBid(activeAuction)}
                      step={activeAuction.minBidIncrement}
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 text-base font-mono font-semibold border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
                    />
                    <button
                      type="submit"
                      disabled={bidding}
                      className="px-6 py-2.5 bg-[#1B5E20] hover:bg-[#144718] disabled:opacity-60 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gavel className="w-4 h-4" />
                      {bidding ? 'Validating...' : 'Submit Atomic Bid'}
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-2 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1B5E20] shrink-0" />
                    Server-enforced Firestore transaction prevents conflicting bids, under-increments, and seller self-bidding.
                  </p>
                </form>
              )
            ) : (
              <div className="mb-6 p-4 bg-[#E7F3E8] border border-[#1B5E20]/20 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#144718]">
                    {activeAuction.status === 'live' ? 'Auction Timer Ended — Awaiting Finalization' : 'Auction Closed'}
                  </p>
                  <p className="text-xs text-stone-700">
                    Winning Bidder: {activeAuction.highestBidderName || 'No winning bid'} at{' '}
                    {formatINR(activeAuction.currentHighestBid)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {user &&
                    (activeAuction.sellerId === user.uid || isAdmin) &&
                    activeAuction.status === 'live' &&
                    !activeAuction.isReference && (
                      <button
                        type="button"
                        onClick={() => handleCloseAuction(activeAuction)}
                        className="px-4 py-2 bg-[#7A5226] hover:bg-[#5E3E1C] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Finalize &amp; Close Auction
                      </button>
                    )}
                  {user &&
                    activeAuction.status === 'closed' &&
                    activeAuction.highestBidderId === user.uid && (
                      <button
                        type="button"
                        onClick={() => handleClaimWinningOrder(activeAuction)}
                        className="px-4 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Place Final Purchase Order
                      </button>
                    )}
                </div>
              </div>
            )}

            {/* Transparent Bid History */}
            <div>
              <h3 className="text-sm font-bold text-[#141A15] mb-2.5 flex items-center gap-1.5">
                <History className="w-4 h-4 text-stone-500" />
                Transparent Bid History
              </h3>
              {bidHistory.length === 0 ? (
                <p className="text-xs text-stone-500 bg-[#F8F9F7] border border-stone-200 rounded-lg p-4">
                  {activeAuction.isReference
                    ? 'Showcase lot — create a live auction or seed starter lots from Profile to see live transaction bids here.'
                    : 'No bids placed yet. Be the first verified bidder above the starting price.'}
                </p>
              ) : (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8F9F7] border-b border-stone-200 text-stone-500">
                      <tr>
                        <th className="py-2 px-3">Bidder</th>
                        <th className="py-2 px-3 text-right">Bid Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {bidHistory.map((b, idx) => (
                        <tr key={b.id} className={idx === 0 ? 'bg-[#F3F8F3]' : ''}>
                          <td className="py-2 px-3 font-medium text-[#141A15]">
                            {b.bidderName} {idx === 0 ? '· Leading' : ''}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#1B5E20]">
                            {formatINR(b.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Auction Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#141A15]">Create Online Agricultural Auction</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAuction} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Season</label>
                  <select
                    value={formSeason}
                    onChange={(e) => {
                      const s = e.target.value as Season;
                      setFormSeason(s);
                      setFormCropName(SEASON_CROP_CATALOG[s][0]?.crop || 'Wheat');
                    }}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    <option value="Rabi">Rabi</option>
                    <option value="Kharif">Kharif</option>
                    <option value="Zaid">Zaid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Crop</label>
                  <select
                    value={formCropName}
                    onChange={(e) => setFormCropName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {SEASON_CROP_CATALOG[formSeason].map((c) => (
                      <option key={c.crop} value={c.crop}>{c.crop}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Variety</label>
                  <input
                    required
                    type="text"
                    value={formVariety}
                    onChange={(e) => setFormVariety(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">State</label>
                  <select
                    value={formState}
                    onChange={(e) => {
                      setFormState(e.target.value);
                      setFormDistrict(getDistrictsForState(e.target.value)[0] || e.target.value);
                    }}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {INDIA_STATES_AND_UTS.map((s) => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">District</label>
                  <select
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {getDistrictsForState(formState).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Lot Qty</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={formQty}
                    onChange={(e) => setFormQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Unit</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value as QuantityUnit)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    <option value="Quintal">Quintal</option>
                    <option value="Metric Ton">Metric Ton</option>
                    <option value="Kilogram">Kilogram</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Start ₹/Unit</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={formStartPrice}
                    onChange={(e) => setFormStartPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Reserve ₹</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={formReservePrice}
                    onChange={(e) => setFormReservePrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Min Bid Step (₹)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={formIncrement}
                    onChange={(e) => setFormIncrement(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Duration (Hours)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="72"
                    value={formDurationHrs}
                    onChange={(e) => setFormDurationHrs(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Grade</label>
                  <input
                    type="text"
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery / Pickup Terms</label>
                <input
                  type="text"
                  value={formDeliveryTerms}
                  onChange={(e) => setFormDeliveryTerms(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formAntiSnipe}
                  onChange={(e) => setFormAntiSnipe(e.target.checked)}
                  className="rounded border-stone-300"
                />
                Enable Anti-Sniping Protection (extends closing by 2 minutes on final-minute bids)
              </label>

              <div className="p-3 bg-[#F5EFE6] border border-[#7A5226]/20 rounded-lg text-xs text-[#4A3219] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Auction bids are processed atomically. Sellers cannot bid on or alter bids on their own lots.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm text-stone-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Launch Live Auction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
