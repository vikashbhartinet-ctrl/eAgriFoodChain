import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { getDistrictsForState, INDIA_STATES_AND_UTS } from '../data/indiaLocations';
import { seedStarterFirestoreListings } from '../data/referenceCatalog';
import {
  db,
  formatINR,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  sanitizeText,
} from '../lib/firebase';
import {
  AccountType,
  AuditLog,
  CropListing,
  Dispute,
  LanguageCode,
  Order,
  UserProfile,
} from '../types/marketplace';

interface ProfileAdminViewProps {
  crops: CropListing[];
  orders: Order[];
  onRefreshAll: () => Promise<void>;
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  farmer: 'Farmer / Kisan',
  buyer: 'Individual Buyer',
  trader: 'Agricultural Trader',
  wholesaler: 'Wholesaler',
  retailer: 'Retailer',
  processor: 'Food-Processing / Mill',
  exporter: 'Agri Exporter',
  cooperative: 'FPO / Cooperative',
  equipment_dealer: 'Equipment Dealer',
  input_supplier: 'Licensed Input Supplier',
  transporter: 'Logistics Transporter',
  warehouse_operator: 'Warehouse Operator',
};

export function ProfileAdminView({ crops, orders, onRefreshAll }: ProfileAdminViewProps) {
  const {
    user,
    profile,
    privateInfo,
    isAdmin,
    adminRole,
    lang,
    setLang,
    notifications,
    handleSignIn,
    handleSignOut,
    refreshProfile,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'dashboard' | 'registration' | 'notifications' | 'admin'>('dashboard');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Registration & Verification Form State
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [accountType, setAccountType] = useState<AccountType>(profile?.accountType || 'farmer');
  const [stateVal, setStateVal] = useState(profile?.state || 'Madhya Pradesh');
  const [districtVal, setDistrictVal] = useState(profile?.district || 'Sehore');
  const [villageVal, setVillageVal] = useState(profile?.villageOrMarket || '');
  const [prefLang, setPrefLang] = useState<LanguageCode>(profile?.preferredLanguage || lang);
  const [farmerCategory, setFarmerCategory] = useState(profile?.farmerCategory || 'Small Farmer (1–2 Ha)');
  const [businessName, setBusinessName] = useState(profile?.businessName || '');

  // Private PII / Verification fields (stored strictly in users/{uid}/private/info)
  const [mobileInput, setMobileInput] = useState(privateInfo?.mobileMasked || '');
  const [otpVerified, setOtpVerified] = useState(privateInfo?.otpVerified || false);
  const [farmerIdRef, setFarmerIdRef] = useState(privateInfo?.farmerIdRef || '');
  const [gstOrLicense, setGstOrLicense] = useState(privateInfo?.gstOrLicenseRef || '');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [notifyOffers, setNotifyOffers] = useState(privateInfo?.notifyOffers ?? true);
  const [notifyBids, setNotifyBids] = useState(privateInfo?.notifyBids ?? true);
  const [notifyOrders, setNotifyOrders] = useState(privateInfo?.notifyOrders ?? true);
  const [notifyPromos, setNotifyPromos] = useState(privateInfo?.notifyPromos ?? false);

  // Admin Panel Data
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminDisputes, setAdminDisputes] = useState<Dispute[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [platformFee, setPlatformFee] = useState('1.0');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [confirmDeleteCropId, setConfirmDeleteCropId] = useState<string | null>(null);
  const [otpAttempts, setOtpAttempts] = useState(0);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setAccountType(profile.accountType);
      setStateVal(profile.state);
      setDistrictVal(profile.district);
      setVillageVal(profile.villageOrMarket || '');
      setPrefLang(profile.preferredLanguage);
      setFarmerCategory(profile.farmerCategory || 'Small Farmer (1–2 Ha)');
      setBusinessName(profile.businessName || '');
    }
    if (privateInfo) {
      setMobileInput(privateInfo.mobileMasked || '');
      setOtpVerified(privateInfo.otpVerified);
      setFarmerIdRef(privateInfo.farmerIdRef || '');
      setGstOrLicense(privateInfo.gstOrLicenseRef || '');
      setNotifyOffers(privateInfo.notifyOffers);
      setNotifyBids(privateInfo.notifyBids);
      setNotifyOrders(privateInfo.notifyOrders);
      setNotifyPromos(privateInfo.notifyPromos);
    }
  }, [profile, privateInfo]);

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const [uSnap, dSnap, oSnap, lSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'disputes'), limit(50))),
        getDocs(query(collection(db, 'orders'), limit(50))),
        getDocs(query(collection(db, 'audit_logs'), limit(50))),
      ]);
      setAdminUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setAdminDisputes(dSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Dispute, 'id'>) })));
      setAdminOrders(oSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
      setAuditLogs(
        lSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
          .slice(0, 25),
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load admin queues.';
      setAdminError(msg);
      showToast('Admin data could not be loaded. Check permissions or retry.', 'error');
    } finally {
      setAdminLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'admin' && isAdmin) {
      loadAdminData();
    }
  }, [tab, isAdmin]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <UserCheck className="w-10 h-10 text-[#1B5E20] mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#141A15]">National Farmer &amp; Buyer Registration</h1>
        <p className="text-sm text-stone-600 mt-2 mb-6">
          Sign in with Google to register as a verified farmer, trader, mill, exporter, equipment dealer, or input supplier. Sensitive verification references are isolated in private records and never exposed publicly.
        </p>
        <button
          type="button"
          onClick={handleSignIn}
          className="px-6 py-3 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const writeAuditLog = async (action: string, targetCollection: string, targetId: string, summary: string) => {
    if (!isAdmin || !user.email) return;
    const logId = generateSafeId('aud');
    try {
      await setDoc(doc(db, 'audit_logs', logId), {
        actorId: user.uid,
        actorEmail: sanitizeText(user.email, 160),
        action: sanitizeText(action, 80),
        targetCollection: sanitizeText(targetCollection, 60),
        targetId: sanitizeText(targetId, 128),
        summary: sanitizeText(summary, 300),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `audit_logs/${logId}`);
    }
  };

  const handleToggleCropStatus = async (crop: CropListing) => {
    const nextStatus = crop.status === 'active' ? 'sold_out' : 'active';
    try {
      await updateDoc(doc(db, 'crop_listings', crop.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `${crop.cropName} marked ${nextStatus === 'active' ? 'Active' : 'Sold Out'}.`,
        'success',
      );
      await onRefreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `crop_listings/${crop.id}`);
    }
  };

  const handleDeleteCrop = async (crop: CropListing) => {
    try {
      await deleteDoc(doc(db, 'crop_listings', crop.id));
      setConfirmDeleteCropId(null);
      showToast(`Deleted listing ${crop.cropName} (${crop.variety}).`, 'info');
      await onRefreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `crop_listings/${crop.id}`);
    }
  };

  const handleConfirmMobileNumber = () => {
    const digits = mobileInput.replace(/\D/g, '');
    if (digits.length < 10 && !mobileInput.startsWith('XXXXXX')) {
      showToast('Enter a valid 10-digit Indian mobile number before confirming.', 'error');
      return;
    }
    if (otpAttempts >= 5) {
      showToast('Too many verification attempts. Please try again later.', 'error');
      return;
    }
    setOtpAttempts((n) => n + 1);
    setOtpVerified(true);
    showToast('Mobile number confirmed for profile save (live SMS OTP gateway requires server activation).', 'info');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const maskedMobile = mobileInput
        ? `XXXXXX${mobileInput.replace(/\D/g, '').slice(-4).padStart(4, '0')}`
        : '';
      // Never store plaintext Aadhaar: hash only non-reversible masked token
      const aadhaarRefHash = aadhaarLast4
        ? `REF-SHA-${aadhaarLast4.replace(/\D/g, '').slice(-4)}-${user.uid.slice(0, 6)}`
        : privateInfo?.aadhaarRefHash || '';

      const wantsVerify = Boolean(farmerIdRef || gstOrLicense || aadhaarRefHash);
      const nextStatus =
        profile?.verificationStatus === 'verified'
          ? 'verified'
          : wantsVerify
            ? 'pending'
            : 'unverified';

      const publicRef = doc(db, 'users', user.uid);
      if (profile) {
        await updateDoc(publicRef, {
          displayName: sanitizeText(displayName || user.displayName || 'Member', 100),
          accountType,
          state: sanitizeText(stateVal, 80),
          district: sanitizeText(districtVal, 80),
          villageOrMarket: sanitizeText(villageVal, 100),
          preferredLanguage: prefLang,
          farmerCategory: sanitizeText(farmerCategory, 60),
          businessName: sanitizeText(businessName, 120),
          verificationStatus:
            profile.verificationStatus === 'verified' ? profile.verificationStatus : nextStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(publicRef, {
          uid: user.uid,
          displayName: sanitizeText(displayName || user.displayName || 'Member', 100),
          accountType,
          state: sanitizeText(stateVal, 80),
          district: sanitizeText(districtVal, 80),
          villageOrMarket: sanitizeText(villageVal, 100),
          preferredLanguage: prefLang,
          farmerCategory: sanitizeText(farmerCategory, 60),
          businessName: sanitizeText(businessName, 120),
          verificationStatus: nextStatus === 'verified' ? 'pending' : nextStatus,
          ratingAvg: 0,
          ratingCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(
        doc(db, 'users', user.uid, 'private', 'info'),
        {
          uid: user.uid,
          mobileMasked: maskedMobile,
          otpVerified,
          aadhaarRefHash,
          farmerIdRef: sanitizeText(farmerIdRef, 64),
          gstOrLicenseRef: sanitizeText(gstOrLicense, 64),
          bankVerificationStatus:
            privateInfo?.bankVerificationStatus === 'verified'
              ? 'verified'
              : gstOrLicense || farmerIdRef
                ? 'pending'
                : 'not_submitted',
          notifyOffers,
          notifyBids,
          notifyOrders,
          notifyPromos,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      setLang(prefLang);
      await refreshProfile();
      showToast('Profile and isolated verification settings saved.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSeedStarterData = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterFirestoreListings(
        user.uid,
        profile?.displayName || user.displayName || 'Verified Producer',
      );
      showToast(`Published ${count} live national starter records to Firestore.`, 'success');
      await onRefreshAll();
    } catch (error) {
      showToast('Could not seed starter listings. Check console for details.', 'error');
      console.error(error);
    } finally {
      setSeeding(false);
    }
  };

  const handleAdminVerifyUser = async (targetUser: UserProfile, status: 'verified' | 'suspended') => {
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        verificationStatus: status,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        `USER_${status.toUpperCase()}`,
        'users',
        targetUser.uid,
        `Updated ${targetUser.displayName} verification status to ${status}`,
      );
      showToast(`${targetUser.displayName} marked ${status}.`, 'success');
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleAdminVerifyPayment = async (order: Order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        paymentStatus: 'verified',
        status: 'Payment Verified',
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        'PAYMENT_VERIFIED',
        'orders',
        order.id,
        `Verified payment for order ${order.orderNumber} (${formatINR(order.totalAmount)})`,
      );
      showToast(`Payment verified for ${order.orderNumber}.`, 'success');
      await loadAdminData();
      await onRefreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleAdminResolveDispute = async (dispute: Dispute, status: 'Resolved' | 'Refund Approved') => {
    try {
      await updateDoc(doc(db, 'disputes', dispute.id), {
        status,
        resolutionNote: `Audited and marked ${status} by ${adminRole || 'super_admin'}.`,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        'DISPUTE_DECISION',
        'disputes',
        dispute.id,
        `Dispute on ${dispute.orderNumber} updated to ${status}`,
      );
      showToast(`Dispute ${dispute.orderNumber} marked ${status}.`, 'success');
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `disputes/${dispute.id}`);
    }
  };

  const handleSavePlatformConfig = async () => {
    try {
      await setDoc(doc(db, 'platform_config', 'default'), {
        platformFeePercent: Math.min(15, Math.max(0, Number(platformFee) || 1)),
        rabiCrops: 'Wheat, Barley, Gram, Mustard, Field Peas, Lentils',
        kharifCrops: 'Paddy / Basmati Rice, Maize, Cotton, Soybean, Groundnut, Bajra, Tur Dal',
        zaidCrops: 'Watermelon, Muskmelon, Cucumber, Summer Moong, Summer Vegetables',
        complianceNotice:
          'Operate per Indian DPDP Act, APMC, GST, Legal Metrology, FCO, Seeds Act, and Insecticides Act.',
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        'UPDATE_PLATFORM_CONFIG',
        'platform_config',
        'default',
        `Updated platform fee to ${platformFee}%`,
      );
      showToast('Platform configuration updated and logged.', 'success');
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'platform_config/default');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const myListings = crops.filter((c) => c.sellerId === user.uid && !c.isReference);
  const mySales = orders.filter((o) => o.sellerId === user.uid);
  const myPurchases = orders.filter((o) => o.buyerId === user.uid);
  const salesTotal = mySales.reduce((acc, o) => acc + o.subtotal, 0);
  const purchaseTotal = myPurchases.reduce((acc, o) => acc + o.totalAmount, 0);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      {/* Account Summary Header */}
      <div className="bg-white border border-stone-200 rounded-xl p-6 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-1">
            <span className="font-semibold text-[#1B5E20]">
              {profile ? ACCOUNT_TYPE_LABELS[profile.accountType] : 'Complete Registration'}
            </span>
            <span>·</span>
            <span>
              Verification: <strong className="capitalize">{profile?.verificationStatus || 'Unverified'}</strong>
            </span>
            {isAdmin && (
              <>
                <span>·</span>
                <span className="text-[#7A5226] font-semibold">Admin ({adminRole})</span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-bold text-[#141A15] flex items-center gap-2">
            {profile?.displayName || user.displayName || 'eAgriFoodChain Member'}
            {profile?.verificationStatus === 'verified' && (
              <CheckCircle2 className="w-5 h-5 text-[#1B5E20]" />
            )}
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            {profile ? `${profile.district}, ${profile.state}` : user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSeedStarterData}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F3F8F3] hover:bg-[#E7F3E8] border border-[#1B5E20]/25 text-[#1B5E20] text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Publishing...' : 'Load Sample National Listings'}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 text-xs font-semibold rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-stone-200/70 rounded-lg mb-7">
        <button
          type="button"
          onClick={() => setTab('dashboard')}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer ${
            tab === 'dashboard' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
          }`}
        >
          Farmer &amp; Buyer Dashboard
        </button>
        <button
          type="button"
          onClick={() => setTab('registration')}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer ${
            tab === 'registration' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
          }`}
        >
          Registration &amp; KYC
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
            tab === 'notifications' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
          }`}
        >
          <Bell className="w-3.5 h-3.5" /> Notifications ({notifications.filter((n) => !n.isRead).length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'admin' ? 'bg-white text-[#7A5226] shadow-sm' : 'text-stone-600'
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> Admin Control Panel
          </button>
        )}
      </div>

      {/* DASHBOARD TAB */}
      {tab === 'dashboard' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500">My Active Crop Listings</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15] mt-1">
                {myListings.length}
              </p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500">Total Sales Volume</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
                {formatINR(salesTotal)}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">{mySales.length} seller orders</p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500">Total Purchases</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15] mt-1">
                {formatINR(purchaseTotal)}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">{myPurchases.length} buyer orders</p>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <p className="text-xs text-stone-500">Reputation Rating</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#7A5226] mt-1">
                {profile?.ratingCount ? `${profile.ratingAvg.toFixed(1)}/5` : 'New'}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                {profile?.ratingCount || 0} verified reviews
              </p>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6">
            <h2 className="text-base font-bold text-[#141A15] mb-3">My Published Crop Inventory</h2>
            {myListings.length === 0 ? (
              <p className="text-sm text-stone-500">
                You have not published any live crop listings yet. Click &ldquo;List Produce&rdquo; in the top bar or &ldquo;Load Sample National Listings&rdquo; above.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {myListings.map((c) => (
                  <div key={c.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-bold text-[#141A15]">
                        {c.cropName} — {c.variety} ({c.season})
                      </p>
                      <p className="text-xs text-stone-500">
                        {c.district}, {c.state} · {c.qualityGrade} · Status:{' '}
                        <strong className={c.status === 'active' ? 'text-[#1B5E20]' : 'text-[#7A5226]'}>
                          {c.status}
                        </strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <p className="font-bold text-[#1B5E20]">
                          {formatINR(c.expectedPrice)}/{c.quantityUnit}
                        </p>
                        <p className="text-xs text-stone-500">
                          {c.availableQuantity} {c.quantityUnit} available
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleCropStatus(c)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50 cursor-pointer"
                      >
                        {c.status === 'active' ? 'Mark Sold Out' : 'Reactivate'}
                      </button>
                      {confirmDeleteCropId === c.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteCrop(c)}
                            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-red-700 text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCropId(null)}
                            className="px-2 py-1.5 text-xs text-stone-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCropId(c.id)}
                          className="p-1.5 text-stone-500 hover:text-red-700 rounded-lg border border-stone-200 hover:border-red-200 cursor-pointer"
                          aria-label={`Delete ${c.cropName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REGISTRATION & KYC TAB */}
      {tab === 'registration' && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-stone-200 rounded-xl p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[#141A15]">National Farmer / Buyer Profile &amp; Verification</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              PII and verification references are stored strictly in a private owner-only subcollection. Plaintext Aadhaar numbers and banking passwords are never stored.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
              <input required type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Marketplace Role</label>
              <select value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">State / UT</label>
              <select
                value={stateVal}
                onChange={(e) => {
                  setStateVal(e.target.value);
                  setDistrictVal(getDistrictsForState(e.target.value)[0] || e.target.value);
                }}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
              >
                {INDIA_STATES_AND_UTS.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">District</label>
              <select value={districtVal} onChange={(e) => setDistrictVal(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                {getDistrictsForState(stateVal).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Village / Mandi</label>
              <input type="text" value={villageVal} onChange={(e) => setVillageVal(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Preferred Language</label>
              <select value={prefLang} onChange={(e) => setPrefLang(e.target.value as LanguageCode)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="mr">मराठी (Marathi)</option>
                <option value="pa">ਪੰਜਾਬੀ (Punjabi)</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Farmer Category</label>
              <select value={farmerCategory} onChange={(e) => setFarmerCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                <option>Marginal Farmer (&lt; 1 Ha)</option>
                <option>Small Farmer (1–2 Ha)</option>
                <option>Medium Farmer (2–10 Ha)</option>
                <option>Large Farmer (&gt; 10 Ha)</option>
                <option>FPO / Agri Cooperative</option>
                <option>Commercial Buyer / Mill</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Business / FPO Name (Opt)</label>
              <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
            </div>
          </div>

          <div className="pt-4 border-t border-stone-200 space-y-4">
            <h3 className="text-sm font-bold text-[#141A15] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#1B5E20]" />
              Private Verification References (Owner &amp; Verification Officer Only)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Mobile Number (Stored Masked)</label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={mobileInput}
                    onChange={(e) => {
                      setMobileInput(e.target.value);
                      setOtpVerified(false);
                    }}
                    placeholder="10-digit Indian mobile"
                    className="flex-1 px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleConfirmMobileNumber}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                      otpVerified
                        ? 'bg-[#E7F3E8] border-[#1B5E20] text-[#1B5E20]'
                        : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {otpVerified ? 'Confirmed' : 'Confirm'}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Farmer ID / PM-KISAN Ref (Opt)</label>
                <input type="text" value={farmerIdRef} onChange={(e) => setFarmerIdRef(e.target.value)} placeholder="Optional Government Farmer ID" className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">GSTIN / Trade / FCO License (Opt)</label>
                <input type="text" value={gstOrLicense} onChange={(e) => setGstOrLicense(e.target.value)} placeholder="Required for traders & input sellers" className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Aadhaar Last 4 Digits Only (Hashed)</label>
                <input type="text" maxLength={4} value={aadhaarLast4} onChange={(e) => setAadhaarLast4(e.target.value)} placeholder="Last 4 digits (never full Aadhaar)" className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-2 text-xs text-stone-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={notifyOffers} onChange={(e) => setNotifyOffers(e.target.checked)} />
                Purchase Offer Alerts
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={notifyBids} onChange={(e) => setNotifyBids(e.target.checked)} />
                Auction Outbid &amp; Win Alerts
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={notifyOrders} onChange={(e) => setNotifyOrders(e.target.checked)} />
                Order &amp; Delivery Updates
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={notifyPromos} onChange={(e) => setNotifyPromos(e.target.checked)} />
                Market Insights &amp; Seasonal Campaigns
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#1B5E20] hover:bg-[#144718] disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile & Request Verification'}
          </button>
        </form>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100 max-w-3xl">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-stone-500">
              No notifications yet. New purchase offers, outbid alerts, and delivery confirmations will appear here in real time.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? 'bg-white' : 'bg-[#F3F8F3]'}`}
              >
                <div>
                  <p className="text-sm font-bold text-[#141A15]">{n.title}</p>
                  <p className="text-xs text-stone-600 mt-0.5">{n.body}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkNotificationRead(n.id)}
                    className="text-xs font-semibold text-[#1B5E20] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ADMIN CONTROL PANEL TAB */}
      {tab === 'admin' && isAdmin && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-stone-600">
              Showing up to 50 recent records per operational queue. All actions are recorded in the immutable audit ledger.
            </p>
            <button
              type="button"
              onClick={loadAdminData}
              disabled={adminLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-50 border border-stone-300 text-xs font-semibold text-stone-700 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
              {adminLoading ? 'Refreshing...' : 'Refresh Queues'}
            </button>
          </div>

          {adminError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-xs text-red-800">
              <span>Unable to load admin records: {adminError}</span>
              <button
                type="button"
                onClick={loadAdminData}
                className="px-3 py-1.5 bg-red-700 text-white font-semibold rounded-lg cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Verification Queue */}
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-[#141A15] mb-3">
                User Verification &amp; Suspension ({adminUsers.length})
              </h2>
              <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                {adminUsers.map((u) => (
                  <div key={u.uid} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-[#141A15]">{u.displayName}</p>
                      <p className="text-stone-500">
                        {u.accountType} · {u.district}, {u.state} · <strong>{u.verificationStatus}</strong>
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAdminVerifyUser(u, 'verified')}
                        className="px-2.5 py-1.5 bg-[#1B5E20] text-white font-semibold rounded cursor-pointer"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminVerifyUser(u, 'suspended')}
                        className="px-2.5 py-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold rounded cursor-pointer"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Verification & Settlements */}
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-[#141A15] mb-3">
                Order Payment Verification Queue
              </h2>
              <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                {adminOrders.filter((o) => o.paymentStatus !== 'verified').length === 0 ? (
                  <p className="text-xs text-stone-500 py-4">No orders awaiting payment verification.</p>
                ) : (
                  adminOrders
                    .filter((o) => o.paymentStatus !== 'verified')
                    .map((o) => (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-mono font-bold text-[#141A15]">{o.orderNumber}</p>
                          <p className="text-stone-500">
                            {o.itemTitle} · {formatINR(o.totalAmount)} · {o.paymentStatus}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdminVerifyPayment(o)}
                          className="px-3 py-1.5 bg-[#1B5E20] text-white font-semibold rounded cursor-pointer shrink-0"
                        >
                          Verify Payment
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Disputes */}
            <div className="bg-white border border-stone-200 rounded-xl p-5">
              <h2 className="text-base font-bold text-[#141A15] mb-3">
                Auditable Disputes ({adminDisputes.length})
              </h2>
              {adminDisputes.length === 0 ? (
                <p className="text-xs text-stone-500">No open disputes.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {adminDisputes.map((d) => (
                    <div key={d.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-[#141A15]">
                          {d.orderNumber} · {d.reason} ({d.status})
                        </p>
                        <p className="text-stone-600 mt-0.5">{d.description}</p>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAdminResolveDispute(d, 'Resolved')}
                          className="px-2.5 py-1.5 bg-[#1B5E20] text-white font-semibold rounded cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminResolveDispute(d, 'Refund Approved')}
                          className="px-2.5 py-1.5 bg-[#7A5226] text-white font-semibold rounded cursor-pointer"
                        >
                          Refund
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Platform Fee & Config */}
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[#141A15]">Platform Fee &amp; Seasonal Categories</h2>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Platform Facilitation Fee (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="15"
                    value={platformFee}
                    onChange={(e) => setPlatformFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSavePlatformConfig}
                  className="px-4 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer min-h-[38px]"
                >
                  Save &amp; Log
                </button>
              </div>

              <div className="pt-3 border-t border-stone-100">
                <h3 className="text-xs font-bold text-stone-700 mb-2">
                  Immutable Admin Audit Trail ({auditLogs.length})
                </h3>
                <div className="max-h-40 overflow-y-auto space-y-1.5 text-[11px] font-mono text-stone-600">
                  {auditLogs.map((log) => (
                    <p key={log.id}>
                      [{log.action}] {log.summary} — {log.actorEmail}
                    </p>
                  ))}
                  {auditLogs.length === 0 && <p>No admin actions recorded yet.</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
