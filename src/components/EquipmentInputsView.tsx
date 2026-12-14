import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  MapPin,
  Plus,
  Scale,
  ShieldCheck,
  Tractor,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  BRAND_ASSETS,
  EQUIPMENT_CATEGORIES,
  getDistrictsForState,
  INDIA_STATES_AND_UTS,
  INPUT_CATEGORIES,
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
import {
  EquipmentListing,
  EquipmentListingMode,
  EquipmentPriceUnit,
  InputCategory,
  InputListing,
} from '../types/marketplace';
import { MediaImage } from './MediaImage';

interface EquipmentViewProps {
  equipment: EquipmentListing[];
  onRefresh: () => Promise<void>;
}

export function EquipmentMarketView({ equipment, onRefresh }: EquipmentViewProps) {
  const { user, profile, handleSignIn, showToast, setRoute } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [showCreate, setShowCreate] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [formCat, setFormCat] = useState<string>('Tractors');
  const [formMode, setFormMode] = useState<EquipmentListingMode>('New');
  const [formMfg, setFormMfg] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formYear, setFormYear] = useState('2026');
  const [formCondition, setFormCondition] = useState('Factory New');
  const [formPrice, setFormPrice] = useState('850000');
  const [formUnit, setFormUnit] = useState<EquipmentPriceUnit>('Total');
  const [formState, setFormState] = useState(profile?.state || 'Punjab');
  const [formDistrict, setFormDistrict] = useState(profile?.district || 'Ludhiana');
  const [formWarranty, setFormWarranty] = useState('3 Years Manufacturer Warranty');
  const [formSpecs, setFormSpecs] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCompareModal) setShowCompareModal(false);
        else if (showCreate) setShowCreate(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCompareModal, showCreate]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 machinery listings side-by-side.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const compareItems = equipment.filter((e) => compareIds.includes(e.id));

  const filtered = equipment.filter((item) => {
    if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
    if (modeFilter !== 'All' && item.listingMode !== modeFilter) return false;
    if (stateFilter !== 'All' && item.state !== stateFilter) return false;
    return true;
  });

  const handleRequestEquipmentOrder = async (item: EquipmentListing) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (item.sellerId === user.uid) {
      showToast('You cannot request a purchase order on your own machinery listing.', 'error');
      return;
    }
    const orderId = generateSafeId('ord');
    const orderNumber = generateOrderNumber();
    const subtotal = item.price;
    const platformFee = Math.round(subtotal * 0.01);
    const gstAmount = Math.round(platformFee * 0.18);
    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        listingType: 'equipment',
        listingId: item.id,
        itemTitle: sanitizeText(`${item.listingMode}: ${item.manufacturer} ${item.model}`, 120),
        buyerId: user.uid,
        buyerName: sanitizeText(profile?.displayName || user.displayName || 'Farmer Buyer', 100),
        sellerId: item.sellerId,
        sellerName: sanitizeText(item.sellerName, 100),
        quantity: 1,
        quantityUnit: item.priceUnit,
        unitPrice: item.price,
        offeredPrice: item.price,
        subtotal,
        platformFee,
        gstAmount,
        totalAmount: subtotal + platformFee + gstAmount,
        paymentMethod: 'Bank Transfer',
        paymentStatus: 'unpaid',
        status: 'Order Requested',
        deliveryAddress: sanitizeText(
          profile ? `${profile.district}, ${profile.state}` : `${item.district}, ${item.state}`,
          240,
        ),
        pickupLocation: sanitizeText(`${item.district}, ${item.state}`, 180),
        notes: `Machinery ${item.listingMode} quotation & booking request.`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Quotation / Booking ${orderNumber} created.`, 'success');
      setRoute('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleCreateEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    const eqId = generateSafeId('eq');
    try {
      await setDoc(doc(db, 'equipment_listings', eqId), {
        sellerId: user.uid,
        sellerName: sanitizeText(profile?.businessName || profile?.displayName || user.displayName || 'Dealer', 100),
        sellerVerified: profile?.verificationStatus === 'verified',
        category: sanitizeText(formCat, 60),
        listingMode: formMode,
        manufacturer: sanitizeText(formMfg, 80),
        model: sanitizeText(formModel, 80),
        manufacturingYear: Number(formYear) || 2026,
        condition: sanitizeText(formCondition, 40),
        price: Math.max(1, Number(formPrice) || 1),
        priceUnit: formUnit,
        state: sanitizeText(formState, 80),
        district: sanitizeText(formDistrict, 80),
        warranty: sanitizeText(formWarranty, 100),
        specifications: sanitizeText(formSpecs, 400),
        imageUrl: BRAND_ASSETS.agriMachinery,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Machinery listing published.', 'success');
      setShowCreate(false);
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `equipment_listings/${eqId}`);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            Agricultural Equipment &amp; Machinery Market
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Buy new or used farm machinery, hire per-acre custom rentals, or connect with verified service dealers.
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
            onClick={() => (user ? setShowCreate(true) : handleSignIn())}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            List Machinery / Rental
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 mb-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg"
        >
          <option value="All">All Machinery Categories</option>
          {EQUIPMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg"
        >
          <option value="All">All Modes (Buy / Rent / Service)</option>
          {(['New', 'Used', 'Rental', 'Service', 'Spare Parts'] as const).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8F9F7] border border-stone-200 rounded-lg"
        >
          <option value="All">All Indian States &amp; UTs</option>
          {INDIA_STATES_AND_UTS.map((s) => (
            <option key={s.name} value={s.name}>{s.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                <MediaImage
                  src={item.imageUrl || BRAND_ASSETS.agriMachinery}
                  alt={`${item.manufacturer} ${item.model}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
                  <span className="font-semibold text-[#1B5E20]">{item.listingMode}</span>
                  <span>·</span>
                  <span>{item.category}</span>
                  <span>·</span>
                  <span>{item.manufacturingYear}</span>
                </div>
                <h3 className="text-lg font-bold text-[#141A15]">
                  {item.manufacturer} {item.model}
                </h3>
                <p className="text-xs text-stone-600 mt-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-stone-400" />
                  {item.district}, {item.state}
                </p>
                <p className="text-xs text-stone-500 mt-2 line-clamp-2">{item.specifications}</p>
                {item.warranty && (
                  <p className="text-xs text-[#7A5226] mt-2 font-medium">{item.warranty}</p>
                )}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl font-bold font-mono tabular-nums text-[#141A15]">
                      {formatINR(item.price)}
                    </span>
                    <span className="text-xs text-stone-500">
                      {item.priceUnit === 'Total' ? '' : ` / ${item.priceUnit}`}
                    </span>
                  </div>
                  <span className="text-xs text-stone-600 inline-flex items-center gap-1">
                    {item.sellerName}
                    {item.sellerVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#1B5E20]" />}
                  </span>
                </div>
              </div>
            </div>
            <div className="px-5 pb-5 flex items-center gap-2">
              {user && item.sellerId === user.uid ? (
                <button
                  type="button"
                  disabled
                  className="flex-1 py-2.5 bg-stone-100 text-stone-500 text-xs font-semibold rounded-lg min-h-[40px] cursor-not-allowed"
                >
                  Your Listing
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRequestEquipmentOrder(item)}
                  className="flex-1 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg cursor-pointer min-h-[40px]"
                >
                  {item.listingMode === 'Rental' ? 'Book Rental' : 'Request Quotation / Buy'}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleCompare(item.id)}
                className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer min-h-[40px] ${
                  compareIds.includes(item.id)
                    ? 'bg-[#E7F3E8] border-[#1B5E20] text-[#1B5E20]'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                {compareIds.includes(item.id) ? 'Comparing' : 'Compare'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Side-by-Side Equipment Comparison Modal */}
      {showCompareModal && compareItems.length >= 2 && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[85vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-[#141A15]">Compare Selected Machinery</h2>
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
                    {compareItems.map((m) => (
                      <th key={m.id} className="py-2 px-3 font-bold text-[#141A15]">
                        {m.manufacturer} {m.model}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Mode &amp; Category</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3">{m.listingMode} · {m.category}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Price</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#1B5E20]">
                        {formatINR(m.price)}{m.priceUnit === 'Total' ? '' : ` / ${m.priceUnit}`}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Year &amp; Condition</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3">{m.manufacturingYear} · {m.condition}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Location</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3">{m.district}, {m.state}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Warranty</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3">{m.warranty || 'Dealer Terms'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">Specs</td>
                    {compareItems.map((m) => (
                      <td key={m.id} className="py-2.5 px-3 text-xs text-stone-600">{m.specifications || '—'}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Machinery Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#141A15] flex items-center gap-2">
                <Tractor className="w-5 h-5 text-[#1B5E20]" /> List Agricultural Machinery
              </h2>
              <button type="button" onClick={() => setShowCreate(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEquipment} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
                  <select
                    value={formCat}
                    onChange={(e) => setFormCat(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {EQUIPMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Listing Mode</label>
                  <select
                    value={formMode}
                    onChange={(e) => setFormMode(e.target.value as EquipmentListingMode)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                  >
                    {(['New', 'Used', 'Rental', 'Service', 'Spare Parts'] as const).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Manufacturer</label>
                  <input required type="text" value={formMfg} onChange={(e) => setFormMfg(e.target.value)} placeholder="e.g. Swaraj / Shaktiman" className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Model</label>
                  <input required type="text" value={formModel} onChange={(e) => setFormModel(e.target.value)} placeholder="e.g. 855 FE 4WD" className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Year</label>
                  <input required type="number" min="1985" max="2035" value={formYear} onChange={(e) => setFormYear(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Price (₹)</label>
                  <input required type="number" min="1" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Price Unit</label>
                  <select value={formUnit} onChange={(e) => setFormUnit(e.target.value as EquipmentPriceUnit)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    <option value="Total">Total</option>
                    <option value="Per Acre">Per Acre</option>
                    <option value="Per Day">Per Day</option>
                    <option value="Per Hour">Per Hour</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">State</label>
                  <select value={formState} onChange={(e) => { setFormState(e.target.value); setFormDistrict(getDistrictsForState(e.target.value)[0] || e.target.value); }} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    {INDIA_STATES_AND_UTS.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">District</label>
                  <select value={formDistrict} onChange={(e) => setFormDistrict(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    {getDistrictsForState(formState).map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Condition</label>
                  <input required type="text" value={formCondition} onChange={(e) => setFormCondition(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Warranty / Terms</label>
                  <input type="text" value={formWarranty} onChange={(e) => setFormWarranty(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Specifications</label>
                <textarea rows={2} value={formSpecs} onChange={(e) => setFormSpecs(e.target.value)} placeholder="Engine HP, PTO RPM, hydraulics, or rental inclusions..." className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-stone-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-[#1B5E20] text-white text-sm font-semibold rounded-lg cursor-pointer">Publish Machinery</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface InputsViewProps {
  inputs: InputListing[];
  onRefresh: () => Promise<void>;
}

export function InputsMarketView({ inputs, onRefresh }: InputsViewProps) {
  const { user, profile, handleSignIn, showToast, setRoute } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showCreate, setShowCreate] = useState(false);

  const [formCategory, setFormCategory] = useState<InputCategory>('Organic Manure');
  const [formProduct, setFormProduct] = useState('');
  const [formManufacturer, setFormManufacturer] = useState('');
  const [formLicense, setFormLicense] = useState('');
  const [formRegNo, setFormRegNo] = useState('');
  const [formBatch, setFormBatch] = useState('');
  const [formMfgDate, setFormMfgDate] = useState('2026-10-01');
  const [formExpiryDate, setFormExpiryDate] = useState('2028-09-30');
  const [formMrp, setFormMrp] = useState('500');
  const [formSellingPrice, setFormSellingPrice] = useState('450');
  const [formPackSize, setFormPackSize] = useState('50 kg Bag');
  const [formStock, setFormStock] = useState('100');
  const [formState, setFormState] = useState(profile?.state || 'Maharashtra');
  const [formDistrict, setFormDistrict] = useState(profile?.district || 'Pune');
  const [formSpecs, setFormSpecs] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreate) setShowCreate(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreate]);

  const filtered = inputs.filter((i) =>
    categoryFilter === 'All' ? true : i.category === categoryFilter,
  );

  const handleOrderInput = async (item: InputListing) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (item.sellerId === user.uid) {
      showToast('You cannot place an order on your own agricultural input listing.', 'error');
      return;
    }
    const orderId = generateSafeId('ord');
    const orderNumber = generateOrderNumber();
    const qty = 5;
    const subtotal = qty * item.sellingPrice;
    const platformFee = Math.round(subtotal * 0.01);
    const gstAmount = Math.round(subtotal * 0.05);
    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        listingType: 'input',
        listingId: item.id,
        itemTitle: sanitizeText(`${item.productName} (${item.packSize})`, 120),
        buyerId: user.uid,
        buyerName: sanitizeText(profile?.displayName || user.displayName || 'Farmer', 100),
        sellerId: item.sellerId,
        sellerName: sanitizeText(item.sellerName, 100),
        quantity: qty,
        quantityUnit: 'Packs',
        unitPrice: item.sellingPrice,
        offeredPrice: item.sellingPrice,
        subtotal,
        platformFee,
        gstAmount,
        totalAmount: subtotal + platformFee + gstAmount,
        paymentMethod: 'UPI',
        paymentStatus: 'unpaid',
        status: 'Order Requested',
        deliveryAddress: sanitizeText(
          profile ? `${profile.district}, ${profile.state}` : `${item.district}, ${item.state}`,
          240,
        ),
        pickupLocation: sanitizeText(`${item.district}, ${item.state}`, 180),
        notes: `Batch ${item.batchNumber} · License ${item.sellerLicenseNumber}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Licensed input order ${orderNumber} placed with batch traceability.`, 'success');
      setRoute('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleCreateInput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    const mrpNum = Number(formMrp);
    const sellNum = Number(formSellingPrice);
    if (sellNum > mrpNum) {
      showToast('Regulatory block: Selling price cannot exceed Legal Metrology MRP.', 'error');
      return;
    }
    if (formLicense.trim().length < 4 || formBatch.trim().length < 2) {
      showToast('Valid Seller License Number and Batch Number are mandatory under FCO / Seeds Act.', 'error');
      return;
    }
    const inputId = generateSafeId('inp');
    try {
      await setDoc(doc(db, 'input_listings', inputId), {
        sellerId: user.uid,
        sellerName: sanitizeText(profile?.businessName || profile?.displayName || user.displayName || 'Authorized Dealer', 100),
        sellerLicenseNumber: sanitizeText(formLicense, 60),
        licenseVerified: profile?.verificationStatus === 'verified',
        category: formCategory,
        productName: sanitizeText(formProduct, 100),
        manufacturer: sanitizeText(formManufacturer, 80),
        registrationNumber: sanitizeText(formRegNo, 60),
        batchNumber: sanitizeText(formBatch, 40),
        mfgDate: sanitizeText(formMfgDate, 30),
        expiryDate: sanitizeText(formExpiryDate, 30),
        mrp: mrpNum,
        sellingPrice: sellNum,
        packSize: sanitizeText(formPackSize, 40),
        availableStock: Math.max(0, Number(formStock) || 0),
        state: sanitizeText(formState, 80),
        district: sanitizeText(formDistrict, 80),
        specifications: sanitizeText(formSpecs, 400),
        imageUrl: BRAND_ASSETS.agriInputs,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Compliant agricultural input listed.', 'success');
      setShowCreate(false);
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `input_listings/${inputId}`);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            Fertilizers, Certified Seeds &amp; Agri-Inputs
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Compliance-gated catalog requiring valid dealer license, batch number, manufacturing/expiry dates, and MRP cap.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (user ? setShowCreate(true) : handleSignIn())}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg cursor-pointer min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          List Licensed Input
        </button>
      </div>

      {/* Compliance Notice */}
      <div className="mb-6 p-4 bg-[#F3F8F3] border border-[#1B5E20]/20 rounded-xl flex items-start gap-3 text-xs text-stone-700">
        <ShieldCheck className="w-5 h-5 text-[#1B5E20] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Regulatory Safeguard (FCO, Seeds Act &amp; Insecticides Act):</strong> Only legally permitted inputs from licensed sellers are permitted. Database rules automatically reject listings priced above MRP or missing license and batch traceability fields. Counterfeit or prohibited products are suspended and audited.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-7">
        {(['All', ...INPUT_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              categoryFilter === cat
                ? 'bg-[#1B5E20] text-white border-[#1B5E20]'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                <MediaImage
                  src={item.imageUrl || BRAND_ASSETS.agriInputs}
                  alt={item.productName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
                  <span className="font-semibold text-[#1B5E20]">{item.category}</span>
                  <span>·</span>
                  <span>{item.packSize}</span>
                </div>
                <h3 className="text-base font-bold text-[#141A15]">{item.productName}</h3>
                <p className="text-xs text-stone-600 mt-0.5">
                  Manufacturer: {item.manufacturer} · {item.district}, {item.state}
                </p>

                <div className="mt-3 p-2.5 bg-[#F8F9F7] border border-stone-200 rounded-lg text-[11px] font-mono text-stone-700 space-y-0.5">
                  <p className="flex items-center gap-1 text-[#1B5E20] font-semibold">
                    <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                    License: {item.sellerLicenseNumber}
                  </p>
                  <p>Batch: {item.batchNumber} · Stock: {item.availableStock}</p>
                  <p>Mfg: {item.mfgDate} · Exp: {item.expiryDate}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-100 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl font-bold font-mono tabular-nums text-[#141A15]">
                      {formatINR(item.sellingPrice)}
                    </span>
                    <span className="text-xs text-stone-400 line-through ml-2 font-mono">
                      MRP {formatINR(item.mrp)}
                    </span>
                  </div>
                  <span className="text-xs text-stone-600">{item.sellerName}</span>
                </div>
              </div>
            </div>
            <div className="px-5 pb-5">
              {user && item.sellerId === user.uid ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 bg-stone-100 text-stone-500 text-xs font-semibold rounded-lg min-h-[40px] cursor-not-allowed"
                >
                  Your Listing
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOrderInput(item)}
                  className="w-full py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg cursor-pointer min-h-[40px]"
                >
                  Order 5 Packs with GST Invoice
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Create Input Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#141A15]">List Compliant Agricultural Input</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInput} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
                  <select value={formCategory} onChange={(e) => setFormCategory(e.target.value as InputCategory)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    {INPUT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Dealer License No. *</label>
                  <input required type="text" value={formLicense} onChange={(e) => setFormLicense(e.target.value)} placeholder="e.g. FCO-MH-2026-1029" className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Product Name *</label>
                  <input required type="text" value={formProduct} onChange={(e) => setFormProduct(e.target.value)} placeholder="e.g. Certified Wheat Seed" className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Manufacturer *</label>
                  <input required type="text" value={formManufacturer} onChange={(e) => setFormManufacturer(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Batch No. *</label>
                  <input required type="text" value={formBatch} onChange={(e) => setFormBatch(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Mfg Date *</label>
                  <input required type="date" value={formMfgDate} onChange={(e) => setFormMfgDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Expiry Date *</label>
                  <input required type="date" value={formExpiryDate} onChange={(e) => setFormExpiryDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">MRP (₹) *</label>
                  <input required type="number" min="1" value={formMrp} onChange={(e) => setFormMrp(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Sell Price (₹) *</label>
                  <input required type="number" min="1" max={formMrp} value={formSellingPrice} onChange={(e) => setFormSellingPrice(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Pack Size</label>
                  <input required type="text" value={formPackSize} onChange={(e) => setFormPackSize(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Qty</label>
                  <input required type="number" min="0" value={formStock} onChange={(e) => setFormStock(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Reg. No. (Opt)</label>
                  <input type="text" value={formRegNo} onChange={(e) => setFormRegNo(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">State</label>
                  <select value={formState} onChange={(e) => { setFormState(e.target.value); setFormDistrict(getDistrictsForState(e.target.value)[0] || e.target.value); }} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    {INDIA_STATES_AND_UTS.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">District</label>
                  <select value={formDistrict} onChange={(e) => setFormDistrict(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                    {getDistrictsForState(formState).map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Specifications &amp; Usage Notes</label>
                <textarea rows={2} value={formSpecs} onChange={(e) => setFormSpecs(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-stone-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-[#1B5E20] text-white text-sm font-semibold rounded-lg cursor-pointer">Publish Compliant Input</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
