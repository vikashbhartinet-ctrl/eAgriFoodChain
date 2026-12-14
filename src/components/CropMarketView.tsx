import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  BRAND_ASSETS,
  getDistrictsForState,
  INDIA_STATES_AND_UTS,
  SEASON_CROP_CATALOG,
} from '../data/indiaLocations';
import { t } from '../data/i18n';
import {
  db,
  formatINR,
  generateOrderNumber,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  sanitizeText,
} from '../lib/firebase';
import {
  CropListing,
  DeliveryMode,
  PaymentMethod,
  QualityGrade,
  QuantityUnit,
  Season,
} from '../types/marketplace';
import { MediaImage } from './MediaImage';

interface CropMarketViewProps {
  crops: CropListing[];
  initialStateFilter: string;
  onClearInitialState: () => void;
  onRefresh: () => Promise<void>;
  externalOpenCreate?: boolean;
  onCloseExternalCreate?: () => void;
  externalOfferCropId?: string | null;
  onClearExternalOfferCrop?: () => void;
}

export function CropMarketView({
  crops,
  initialStateFilter,
  onClearInitialState,
  onRefresh,
  externalOpenCreate,
  onCloseExternalCreate,
  externalOfferCropId,
  onClearExternalOfferCrop,
}: CropMarketViewProps) {
  const {
    user,
    profile,
    lang,
    selectedSeason,
    setSelectedSeason,
    globalSearch,
    setGlobalSearch,
    handleSignIn,
    showToast,
    createNotification,
    setRoute,
  } = useApp();

  const [stateFilter, setStateFilter] = useState(initialStateFilter || 'All');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [deliveryFilter, setDeliveryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc' | 'qty_desc'>('recent');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [offerCrop, setOfferCrop] = useState<CropListing | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create Listing Form State
  const [formSeason, setFormSeason] = useState<Season>('Rabi');
  const [formCropName, setFormCropName] = useState('Wheat');
  const [formCategory, setFormCategory] = useState('Food Grains');
  const [formVariety, setFormVariety] = useState('Sharbati MP-306');
  const [formHarvestYear, setFormHarvestYear] = useState(2026);
  const [formState, setFormState] = useState(profile?.state || 'Madhya Pradesh');
  const [formDistrict, setFormDistrict] = useState(profile?.district || 'Sehore');
  const [formVillage, setFormVillage] = useState('');
  const [formQty, setFormQty] = useState('50');
  const [formUnit, setFormUnit] = useState<QuantityUnit>('Quintal');
  const [formPrice, setFormPrice] = useState('2900');
  const [formMinPrice, setFormMinPrice] = useState('2750');
  const [formGrade, setFormGrade] = useState<QualityGrade>('Grade A');
  const [formHarvestDate, setFormHarvestDate] = useState('2026-04-15');
  const [formStorage, setFormStorage] = useState('Dry Ventilated Godown');
  const [formMoisture, setFormMoisture] = useState('11.5');
  const [formCertRef, setFormCertRef] = useState('');
  const [formInspection, setFormInspection] = useState('');
  const [formDelivery, setFormDelivery] = useState<DeliveryMode>('Both');

  // Offer / Purchase Modal State
  const [offerQty, setOfferQty] = useState('10');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerAddress, setOfferAddress] = useState('');
  const [offerPayment, setOfferPayment] = useState<PaymentMethod>('UPI');
  const [offerNotes, setOfferNotes] = useState('');

  const createModalOpen = showCreateModal || Boolean(externalOpenCreate);
  const closeCreateModal = () => {
    setShowCreateModal(false);
    onCloseExternalCreate?.();
  };

  useEffect(() => {
    if (initialStateFilter) {
      setStateFilter(initialStateFilter);
    }
  }, [initialStateFilter]);

  useEffect(() => {
    if (!externalOfferCropId) return;
    const found = crops.find((c) => c.id === externalOfferCropId);
    if (found) {
      if (user && found.sellerId === user.uid) {
        showToast('This is your own listing. Manage it from your Farmer Dashboard.', 'info');
      } else {
        setOfferCrop(found);
        setOfferQty(String(Math.min(10, found.availableQuantity)));
        setOfferPrice(String(found.expectedPrice));
        setOfferAddress(
          profile
            ? `${profile.villageOrMarket || ''}, ${profile.district}, ${profile.state}`.replace(/^,\s*/, '')
            : '',
        );
        setOfferNotes('');
      }
      onClearExternalOfferCrop?.();
    }
  }, [externalOfferCropId, crops, user, profile, showToast, onClearExternalOfferCrop]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (offerCrop) setOfferCrop(null);
        else if (showCompareModal) setShowCompareModal(false);
        else if (createModalOpen) closeCreateModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [offerCrop, showCompareModal, createModalOpen]);

  const effectiveStateFilter = stateFilter;

  const filteredCrops = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return crops
      .filter((c) => {
        if (selectedSeason !== 'All' && c.season !== selectedSeason) return false;
        if (effectiveStateFilter !== 'All' && c.state !== effectiveStateFilter) return false;
        if (gradeFilter !== 'All' && c.qualityGrade !== gradeFilter) return false;
        if (deliveryFilter !== 'All' && c.deliveryMode !== deliveryFilter) return false;
        if (q) {
          const hay = `${c.cropName} ${c.variety} ${c.state} ${c.district} ${c.sellerName} ${c.cropCategory}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.expectedPrice - b.expectedPrice;
        if (sortBy === 'price_desc') return b.expectedPrice - a.expectedPrice;
        if (sortBy === 'qty_desc') return b.availableQuantity - a.availableQuantity;
        return 0;
      });
  }, [crops, selectedSeason, effectiveStateFilter, gradeFilter, deliveryFilter, globalSearch, sortBy]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 crop lots side-by-side.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const compareItems = crops.filter((c) => compareIds.includes(c.id));

  const handleSeasonSelectInForm = (season: Season) => {
    setFormSeason(season);
    const first = SEASON_CROP_CATALOG[season][0];
    if (first) {
      setFormCropName(first.crop);
      setFormCategory(first.category);
      setFormVariety(first.defaultVariety);
    }
  };

  const handleStateChangeInForm = (st: string) => {
    setFormState(st);
    const dists = getDistrictsForState(st);
    setFormDistrict(dists[0] || st);
  };

  const handleCreateCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    const qtyNum = Number(formQty);
    const priceNum = Number(formPrice);
    const minPriceNum = Number(formMinPrice || 0);
    const moistureNum = Number(formMoisture || 0);

    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Quantity and expected price must be positive numbers.', 'error');
      return;
    }

    setSubmitting(true);
    const listingId = generateSafeId('crop');
    const seasonImage =
      formSeason === 'Rabi'
        ? BRAND_ASSETS.rabiGrains
        : formSeason === 'Kharif'
          ? BRAND_ASSETS.kharifPaddy
          : BRAND_ASSETS.zaidProduce;

    try {
      await setDoc(doc(db, 'crop_listings', listingId), {
        sellerId: user.uid,
        sellerName: sanitizeText(profile?.displayName || user.displayName || 'Verified Farmer', 100),
        sellerVerified: profile?.verificationStatus === 'verified',
        cropName: sanitizeText(formCropName, 80),
        cropCategory: sanitizeText(formCategory, 60),
        season: formSeason,
        variety: sanitizeText(formVariety, 80),
        harvestYear: Number(formHarvestYear) || 2026,
        state: sanitizeText(formState, 80),
        district: sanitizeText(formDistrict, 80),
        villageLocation: sanitizeText(formVillage || `${formDistrict} Mandi`, 100),
        availableQuantity: qtyNum,
        quantityUnit: formUnit,
        expectedPrice: priceNum,
        minSellingPrice: Math.max(0, minPriceNum),
        qualityGrade: formGrade,
        harvestDate: sanitizeText(formHarvestDate, 30),
        storageCondition: sanitizeText(formStorage, 80),
        moisturePercent: Math.min(100, Math.max(0, moistureNum)),
        qualityCertificateRef: sanitizeText(formCertRef, 120),
        inspectionSummary: sanitizeText(formInspection, 300),
        deliveryMode: formDelivery,
        imageUrl: seasonImage,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`${formCropName} (${formSeason}) listed on the national marketplace.`, 'success');
      closeCreateModal();
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `crop_listings/${listingId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const openOfferModal = (crop: CropListing) => {
    setOfferCrop(crop);
    setOfferQty(String(Math.min(10, crop.availableQuantity)));
    setOfferPrice(String(crop.expectedPrice));
    setOfferAddress(profile ? `${profile.villageOrMarket || ''}, ${profile.district}, ${profile.state}`.replace(/^,\s*/, '') : '');
    setOfferNotes('');
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerCrop) return;
    if (!user) {
      await handleSignIn();
      return;
    }
    if (offerCrop.sellerId === user.uid) {
      showToast('You cannot submit a purchase order on your own crop listing.', 'error');
      return;
    }
    const qtyNum = Number(offerQty);
    const offeredNum = Number(offerPrice);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || qtyNum > offerCrop.availableQuantity) {
      showToast(`Enter a valid quantity up to ${offerCrop.availableQuantity} ${offerCrop.quantityUnit}.`, 'error');
      return;
    }
    if (!Number.isFinite(offeredNum) || offeredNum <= 0) {
      showToast('Enter a valid offer price per unit.', 'error');
      return;
    }
    if (offerAddress.trim().length < 4) {
      showToast('Please provide a complete delivery or pickup address.', 'error');
      return;
    }

    setSubmitting(true);
    const orderId = generateSafeId('ord');
    const orderNumber = generateOrderNumber();
    const subtotal = Math.round(qtyNum * offeredNum);
    const platformFee = Math.round(subtotal * 0.01);
    const gstAmount = Math.round(platformFee * 0.18);
    const totalAmount = subtotal + platformFee + gstAmount;
    const isNegotiation = offeredNum !== offerCrop.expectedPrice;

    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        listingType: 'crop',
        listingId: offerCrop.id,
        itemTitle: sanitizeText(`${offerCrop.cropName} — ${offerCrop.variety}`, 120),
        buyerId: user.uid,
        buyerName: sanitizeText(profile?.displayName || user.displayName || 'Buyer', 100),
        sellerId: offerCrop.sellerId,
        sellerName: sanitizeText(offerCrop.sellerName, 100),
        quantity: qtyNum,
        quantityUnit: offerCrop.quantityUnit,
        unitPrice: offerCrop.expectedPrice,
        offeredPrice: offeredNum,
        subtotal,
        platformFee,
        gstAmount,
        totalAmount,
        paymentMethod: offerPayment,
        paymentStatus: 'unpaid',
        status: isNegotiation ? 'Offer Received' : 'Order Requested',
        deliveryAddress: sanitizeText(offerAddress, 240),
        pickupLocation: sanitizeText(`${offerCrop.district}, ${offerCrop.state}`, 180),
        notes: sanitizeText(offerNotes, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!offerCrop.isReference && offerCrop.sellerId !== user.uid) {
        await createNotification(
          offerCrop.sellerId,
          'offer',
          `New ${isNegotiation ? 'Price Offer' : 'Order Request'} (${orderNumber})`,
          `${qtyNum} ${offerCrop.quantityUnit} of ${offerCrop.cropName} at ${formatINR(offeredNum)}/${offerCrop.quantityUnit}.`,
        );
      }

      showToast(`Order ${orderNumber} submitted. Track and negotiate in Orders.`, 'success');
      setOfferCrop(null);
      setRoute('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const districtsForForm = getDistrictsForState(formState);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            Food Grain &amp; Crop Market
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Direct buy, sell, and price negotiation across Rabi, Kharif, and Zaid harvest windows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-stone-300 text-stone-800 text-sm font-semibold rounded-lg hover:bg-stone-50 cursor-pointer"
            >
              <Scale className="w-4 h-4 text-[#1B5E20]" />
              Compare ({compareIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!user) {
                handleSignIn();
              } else {
                setShowCreateModal(true);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            {t(lang, 'sellProduce')}
          </button>
        </div>
      </div>

      {/* Independent Seasonal Market Windows (Segmented Control) */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg overflow-x-auto max-w-full">
          {(['All', 'Rabi', 'Kharif', 'Zaid'] as const).map((season) => {
            const active = selectedSeason === season;
            const count = season === 'All' ? crops.length : crops.filter((c) => c.season === season).length;
            return (
              <button
                key={season}
                type="button"
                onClick={() => setSelectedSeason(season)}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#1B5E20] shadow-sm'
                    : 'text-stone-600 hover:text-[#141A15]'
                }`}
              >
                {season === 'All' ? 'All Seasons' : `${season} Market`} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* National Search & Multi-Facet Filter Bar */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search crop, variety, district, or seller..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
          />
        </div>

        <select
          aria-label="Filter by State"
          value={effectiveStateFilter}
          onChange={(e) => {
            onClearInitialState();
            setStateFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
        >
          <option value="All">All States &amp; UTs</option>
          {INDIA_STATES_AND_UTS.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Quality Grade"
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
        >
          <option value="All">All Grades</option>
          <option value="Export Quality">Export Quality</option>
          <option value="Organic Certified">Organic Certified</option>
          <option value="Grade A">Grade A</option>
          <option value="FAQ">FAQ</option>
          <option value="Grade B">Grade B</option>
        </select>

        <select
          aria-label="Filter by Delivery"
          value={deliveryFilter}
          onChange={(e) => setDeliveryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
        >
          <option value="All">Pickup &amp; Delivery</option>
          <option value="Both">Both Available</option>
          <option value="Delivery Available">Delivery Available</option>
          <option value="Pickup Only">Pickup Only</option>
        </select>

        <select
          aria-label="Sort Crop Listings"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
        >
          <option value="recent">Sort: Recently Listed</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="qty_desc">Highest Quantity</option>
        </select>
      </div>

      {/* Crop Grid */}
      {filteredCrops.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
          <SlidersHorizontal className="w-8 h-8 text-stone-400 mx-auto mb-3" />
          <p className="text-base font-semibold text-[#141A15]">{t(lang, 'noListings')}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedSeason('All');
              setStateFilter('All');
              onClearInitialState();
              setGradeFilter('All');
              setDeliveryFilter('All');
              setGlobalSearch('');
            }}
            className="mt-4 px-4 py-2 text-sm font-semibold text-[#1B5E20] border border-[#1B5E20]/30 rounded-lg hover:bg-[#F3F8F3] cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCrops.map((crop) => {
            const compared = compareIds.includes(crop.id);
            return (
              <article
                key={crop.id}
                className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-stone-300 transition-colors"
              >
                <div>
                  <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                    <MediaImage
                      src={crop.imageUrl || BRAND_ASSETS.rabiGrains}
                      alt={`${crop.cropName} ${crop.variety}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 mb-1.5">
                      <span className="font-semibold text-[#1B5E20]">{crop.season}</span>
                      <span>·</span>
                      <span>{crop.qualityGrade}</span>
                      <span>·</span>
                      <span>Harvest {crop.harvestYear}</span>
                      {crop.isReference && (
                        <>
                          <span>·</span>
                          <span className="text-[#7A5226]">Reference Lot</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-[#141A15]">
                      {crop.cropName} — {crop.variety}
                    </h3>

                    <p className="text-xs text-stone-600 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      {crop.villageLocation ? `${crop.villageLocation}, ` : ''}
                      {crop.district}, {crop.state}
                    </p>

                    <div className="mt-3 text-xs text-stone-600 space-y-1">
                      <p className="flex items-center gap-1.5">
                        <span className="font-medium text-stone-800">{crop.sellerName}</span>
                        {crop.sellerVerified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1B5E20] shrink-0" />
                        )}
                      </p>
                      <p className="text-stone-500">
                        Storage: {crop.storageCondition || 'Standard'}
                        {typeof crop.moisturePercent === 'number' && crop.moisturePercent > 0
                          ? ` · Moisture ${crop.moisturePercent}%`
                          : ''}
                        {' · '}
                        {crop.deliveryMode}
                      </p>
                      {crop.qualityCertificateRef && (
                        <p className="text-[#1B5E20] font-mono text-[11px] flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          Cert: {crop.qualityCertificateRef}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-100 flex items-baseline justify-between">
                      <div>
                        <span className="text-xl font-bold font-mono tabular-nums text-[#141A15]">
                          {formatINR(crop.expectedPrice)}
                        </span>
                        <span className="text-xs text-stone-500"> /{crop.quantityUnit}</span>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-stone-700">
                        {crop.availableQuantity} {crop.quantityUnit}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 flex items-center gap-2">
                  {user && crop.sellerId === user.uid ? (
                    <button
                      type="button"
                      disabled
                      className="flex-1 py-2.5 px-3 bg-stone-100 text-stone-500 text-xs font-semibold rounded-lg min-h-[40px] cursor-not-allowed"
                    >
                      Your Listing
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openOfferModal(crop)}
                      className="flex-1 py-2.5 px-3 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[40px]"
                    >
                      {t(lang, 'makeOffer')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleCompare(crop.id)}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[40px] ${
                      compared
                        ? 'bg-[#E7F3E8] border-[#1B5E20] text-[#1B5E20]'
                        : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {compared ? 'Comparing' : 'Compare'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Seller Comparison Modal */}
      {showCompareModal && compareItems.length >= 2 && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[85vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#141A15]">Compare Selected Crop Lots</h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-2 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200">
                    <th className="py-2 pr-4 text-xs text-stone-500 font-semibold">Attribute</th>
                    {compareItems.map((c) => (
                      <th key={c.id} className="py-2 px-3 font-bold text-[#141A15]">
                        {c.cropName} ({c.variety})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Asking Price</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#1B5E20]">
                        {formatINR(c.expectedPrice)}/{c.quantityUnit}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Available Stock</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 font-mono tabular-nums">
                        {c.availableQuantity} {c.quantityUnit}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Quality &amp; Moisture</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3">
                        {c.qualityGrade} {c.moisturePercent ? `· ${c.moisturePercent}%` : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Location</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3">
                        {c.district}, {c.state}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Seller</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3">
                        {c.sellerName} {c.sellerVerified ? '(Verified)' : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Delivery</td>
                    {compareItems.map((c) => (
                      <td key={c.id} className="py-2.5 px-3">{c.deliveryMode}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Crop Listing Modal (Mobile-Friendly Farmer Form) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#141A15]">List Agricultural Produce</h2>
                <p className="text-xs text-stone-500">
                  Publish your graded Rabi, Kharif, or Zaid harvest directly to national buyers.
                </p>
              </div>
              <button
                type="button"
                onClick={closeCreateModal}
                className="p-2 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCrop} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Season</label>
                  <select
                    value={formSeason}
                    onChange={(e) => handleSeasonSelectInForm(e.target.value as Season)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    <option value="Rabi">Rabi</option>
                    <option value="Kharif">Kharif</option>
                    <option value="Zaid">Zaid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Crop Name</label>
                  <select
                    value={formCropName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormCropName(val);
                      const found = SEASON_CROP_CATALOG[formSeason].find((x) => x.crop === val);
                      if (found) {
                        setFormCategory(found.category);
                        setFormVariety(found.defaultVariety);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {SEASON_CROP_CATALOG[formSeason].map((item) => (
                      <option key={item.crop} value={item.crop}>
                        {item.crop}
                      </option>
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">State / UT</label>
                  <select
                    value={formState}
                    onChange={(e) => handleStateChangeInForm(e.target.value)}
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
                    {districtsForForm.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Village / Mandi</label>
                  <input
                    type="text"
                    value={formVillage}
                    onChange={(e) => setFormVillage(e.target.value)}
                    placeholder="e.g. Ashta Mandi Road"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Available Qty</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.5"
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
                    <option value="Kilogram">Kilogram</option>
                    <option value="Metric Ton">Metric Ton</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Expected ₹/Unit</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Min Price (Opt)</label>
                  <input
                    type="number"
                    min="0"
                    value={formMinPrice}
                    onChange={(e) => setFormMinPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Quality Grade</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value as QualityGrade)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    <option value="Grade A">Grade A</option>
                    <option value="FAQ">FAQ</option>
                    <option value="Grade B">Grade B</option>
                    <option value="Organic Certified">Organic Certified</option>
                    <option value="Export Quality">Export Quality</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Moisture %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={formMoisture}
                    onChange={(e) => setFormMoisture(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Mode</label>
                  <select
                    value={formDelivery}
                    onChange={(e) => setFormDelivery(e.target.value as DeliveryMode)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    <option value="Both">Both Pickup &amp; Delivery</option>
                    <option value="Pickup Only">Pickup Only</option>
                    <option value="Delivery Available">Delivery Available</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Harvest Year</label>
                  <input
                    required
                    type="number"
                    min="2020"
                    max="2035"
                    value={formHarvestYear}
                    onChange={(e) => setFormHarvestYear(Number(e.target.value) || 2026)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Harvest Date</label>
                  <input
                    type="date"
                    value={formHarvestDate}
                    onChange={(e) => setFormHarvestDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Storage Condition</label>
                  <input
                    type="text"
                    value={formStorage}
                    onChange={(e) => setFormStorage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Quality Cert ID (Opt)</label>
                  <input
                    type="text"
                    value={formCertRef}
                    onChange={(e) => setFormCertRef(e.target.value)}
                    placeholder="e.g. AGMARK-2026-104"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Sample Inspection Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formInspection}
                  onChange={(e) => setFormInspection(e.target.value)}
                  placeholder="Grain color, sieve cleanliness, foreign matter %, or loading terms..."
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#1B5E20] hover:bg-[#144718] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {submitting ? 'Publishing...' : 'Publish Crop Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct Buy / Negotiate Offer Modal */}
      {offerCrop && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#141A15]">Purchase / Send Price Offer</h2>
                <p className="text-xs text-stone-500">
                  {offerCrop.cropName} — {offerCrop.variety} ({offerCrop.district}, {offerCrop.state})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOfferCrop(null)}
                className="p-2 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOffer} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Quantity ({offerCrop.quantityUnit})
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={offerCrop.availableQuantity}
                    value={offerQty}
                    onChange={(e) => setOfferQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Max available: {offerCrop.availableQuantity} {offerCrop.quantityUnit}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Your Offer (₹/{offerCrop.quantityUnit})
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Seller ask: {formatINR(offerCrop.expectedPrice)}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Preferred Payment Method
                </label>
                <select
                  value={offerPayment}
                  onChange={(e) => setOfferPayment(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                >
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer (NEFT / RTGS / IMPS)</option>
                  <option value="Card">Debit / Credit Card</option>
                  <option value="Authorized Gateway">Authorized Payment Gateway</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Delivery / Pickup Address
                </label>
                <input
                  required
                  type="text"
                  value={offerAddress}
                  onChange={(e) => setOfferAddress(e.target.value)}
                  placeholder="Enter mill, warehouse, or market delivery address"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Negotiation Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={offerNotes}
                  onChange={(e) => setOfferNotes(e.target.value)}
                  placeholder="Preferred pickup date, moisture check requirement, or transport terms..."
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              {/* Transparent Price Breakdown */}
              <div className="bg-[#F8F9F7] border border-stone-200 rounded-lg p-3.5 text-xs space-y-1.5">
                {(() => {
                  const sub = Math.max(0, Math.round((Number(offerQty) || 0) * (Number(offerPrice) || 0)));
                  const fee = Math.round(sub * 0.01);
                  const gst = Math.round(fee * 0.18);
                  return (
                    <>
                      <div className="flex justify-between text-stone-600">
                        <span>Produce Subtotal</span>
                        <span className="font-mono tabular-nums">{formatINR(sub)}</span>
                      </div>
                      <div className="flex justify-between text-stone-600">
                        <span>Platform Facilitation Fee (1%)</span>
                        <span className="font-mono tabular-nums">{formatINR(fee)}</span>
                      </div>
                      <div className="flex justify-between text-stone-600">
                        <span>GST on Platform Fee (18%)</span>
                        <span className="font-mono tabular-nums">{formatINR(gst)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-[#141A15] pt-1.5 border-t border-stone-200 text-sm">
                        <span>Total Order Value</span>
                        <span className="font-mono tabular-nums">{formatINR(sub + fee + gst)}</span>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setOfferCrop(null)}
                  className="px-4 py-2 text-sm text-stone-600 hover:text-stone-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#1B5E20] hover:bg-[#144718] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Purchase Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
