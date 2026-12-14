import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AuctionsView } from './components/AuctionsView';
import { CropMarketView } from './components/CropMarketView';
import { EquipmentMarketView, InputsMarketView } from './components/EquipmentInputsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MarketPricesView } from './components/MarketPricesView';
import { OrdersLogisticsView } from './components/OrdersLogisticsView';
import { ProfileAdminView } from './components/ProfileAdminView';
import { AppProvider, useApp } from './context/AppContext';
import { BRAND_ASSETS } from './data/indiaLocations';
import {
  REFERENCE_AUCTIONS,
  REFERENCE_CROPS,
  REFERENCE_EQUIPMENT,
  REFERENCE_INPUTS,
  REFERENCE_WAREHOUSES,
} from './data/referenceCatalog';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  Auction,
  CropListing,
  EquipmentListing,
  InputListing,
  LogisticsRequest,
  Order,
  Warehouse,
  WarehouseBooking,
} from './types/marketplace';

function MarketplaceShell() {
  const { user, authReady, dbConnected, route, setRoute, toast, handleSignIn } = useApp();

  const [liveCrops, setLiveCrops] = useState<CropListing[]>([]);
  const [liveAuctions, setLiveAuctions] = useState<Auction[]>([]);
  const [liveEquipment, setLiveEquipment] = useState<EquipmentListing[]>([]);
  const [liveInputs, setLiveInputs] = useState<InputListing[]>([]);
  const [liveWarehouses, setLiveWarehouses] = useState<Warehouse[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logistics, setLogistics] = useState<LogisticsRequest[]>([]);
  const [warehouseBookings, setWarehouseBookings] = useState<WarehouseBooking[]>([]);

  const [pendingStateFilter, setPendingStateFilter] = useState('');
  const [openSellFromHeader, setOpenSellFromHeader] = useState(false);
  const [pendingOfferCropId, setPendingOfferCropId] = useState<string | null>(null);
  const [pendingAuctionId, setPendingAuctionId] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const loadPublicCatalogs = useCallback(async () => {
    setCatalogError(null);
    try {
      const [cropSnap, eqSnap, inpSnap, whSnap] = await Promise.all([
        getDocs(query(collection(db, 'crop_listings'), where('status', 'in', ['active', 'sold_out']), limit(40))),
        getDocs(query(collection(db, 'equipment_listings'), where('status', 'in', ['active', 'sold_out']), limit(30))),
        getDocs(query(collection(db, 'input_listings'), where('status', 'in', ['active', 'sold_out']), limit(30))),
        getDocs(query(collection(db, 'warehouses'), where('status', 'in', ['active', 'full']), limit(30))),
      ]);
      setLiveCrops(cropSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CropListing, 'id'>) })));
      setLiveEquipment(eqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentListing, 'id'>) })));
      setLiveInputs(inpSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InputListing, 'id'>) })));
      setLiveWarehouses(whSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, 'id'>) })));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sync live marketplace listings.';
      setCatalogError(msg);
      console.warn('Public catalog fetch notice:', error);
    }
  }, []);

  const loadUserOperations = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLogistics([]);
      setWarehouseBookings([]);
      return;
    }
    try {
      const [buySnap, sellSnap, logSnap, whFarmSnap, whOpSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), where('buyerId', '==', user.uid), limit(40))),
        getDocs(query(collection(db, 'orders'), where('sellerId', '==', user.uid), limit(40))),
        getDocs(query(collection(db, 'logistics_requests'), where('requesterId', '==', user.uid), limit(30))),
        getDocs(query(collection(db, 'warehouse_bookings'), where('farmerId', '==', user.uid), limit(30))),
        getDocs(query(collection(db, 'warehouse_bookings'), where('operatorId', '==', user.uid), limit(30))),
      ]);

      const orderMap = new Map<string, Order>();
      [...buySnap.docs, ...sellSnap.docs].forEach((d) => {
        orderMap.set(d.id, { id: d.id, ...(d.data() as Omit<Order, 'id'>) });
      });
      setOrders(
        Array.from(orderMap.values()).sort(
          (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
        ),
      );

      setLogistics(
        logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LogisticsRequest, 'id'>) })),
      );

      const whMap = new Map<string, WarehouseBooking>();
      [...whFarmSnap.docs, ...whOpSnap.docs].forEach((d) => {
        whMap.set(d.id, { id: d.id, ...(d.data() as Omit<WarehouseBooking, 'id'>) });
      });
      setWarehouseBookings(Array.from(whMap.values()));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  }, [user]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublicCatalogs(), loadUserOperations()]);
  }, [loadPublicCatalogs, loadUserOperations]);

  useEffect(() => {
    if (!authReady) return;
    loadPublicCatalogs();
  }, [authReady, loadPublicCatalogs]);

  useEffect(() => {
    if (!authReady) return;
    loadUserOperations();
  }, [authReady, user?.uid, loadUserOperations]);

  // Real-time live auctions subscription (bounded, public status filter)
  useEffect(() => {
    if (!authReady) return;
    const aucQuery = query(
      collection(db, 'auctions'),
      where('status', 'in', ['upcoming', 'live', 'closed']),
      limit(30),
    );
    const unsub = onSnapshot(
      aucQuery,
      (snap) => {
        setLiveAuctions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Auction, 'id'>) })),
        );
      },
      (error) => {
        console.warn('Auctions listener notice:', error.message);
      },
    );
    return unsub;
  }, [authReady]);

  const allCrops = [...liveCrops, ...REFERENCE_CROPS];
  const allAuctions = [...liveAuctions, ...REFERENCE_AUCTIONS];
  const allEquipment = [...liveEquipment, ...REFERENCE_EQUIPMENT];
  const allInputs = [...liveInputs, ...REFERENCE_INPUTS];
  const allWarehouses = [...liveWarehouses, ...REFERENCE_WAREHOUSES];

  const handleOpenSellModal = () => {
    if (!user) {
      handleSignIn();
      return;
    }
    setRoute('crops');
    setOpenSellFromHeader(true);
  };

  const handleInspectCrop = (cropId: string) => {
    setPendingOfferCropId(cropId);
    setRoute('crops');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectAuction = (auctionId: string) => {
    setPendingAuctionId(auctionId);
    setRoute('auctions');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F7] text-[#141A15]">
      <Header onOpenSellModal={handleOpenSellModal} />

      {(!dbConnected || catalogError) && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              {!dbConnected
                ? 'Live database connection is currently unreachable. Showing reference marketplace catalog.'
                : 'Some live marketplace records could not be refreshed.'}
            </span>
            <button
              type="button"
              onClick={refreshAll}
              className="px-3 py-1 bg-amber-900 text-white font-semibold rounded-md cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {!authReady ? (
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-20 flex flex-col items-center justify-center gap-3 text-stone-500">
            <img
              src={BRAND_ASSETS.iconCutout}
              alt="eAgriFoodChain"
              className="h-12 w-12 object-contain animate-pulse"
            />
            <p className="text-sm font-medium">Loading eAgriFoodChain marketplace...</p>
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomeView
                crops={allCrops}
                auctions={allAuctions}
                equipment={allEquipment}
                inputs={allInputs}
                onOpenSellModal={handleOpenSellModal}
                onSelectStateFilter={(st) => setPendingStateFilter(st)}
                onInspectCrop={handleInspectCrop}
                onInspectAuction={handleInspectAuction}
              />
            )}

            {route === 'crops' && (
              <CropMarketView
                crops={allCrops}
                initialStateFilter={pendingStateFilter}
                onClearInitialState={() => setPendingStateFilter('')}
                onRefresh={loadPublicCatalogs}
                externalOpenCreate={openSellFromHeader}
                onCloseExternalCreate={() => setOpenSellFromHeader(false)}
                externalOfferCropId={pendingOfferCropId}
                onClearExternalOfferCrop={() => setPendingOfferCropId(null)}
              />
            )}

            {route === 'auctions' && (
              <AuctionsView
                auctions={allAuctions}
                onRefresh={loadPublicCatalogs}
                externalAuctionId={pendingAuctionId}
                onClearExternalAuction={() => setPendingAuctionId(null)}
              />
            )}

        {route === 'equipment' && (
          <EquipmentMarketView equipment={allEquipment} onRefresh={loadPublicCatalogs} />
        )}

        {route === 'inputs' && (
          <InputsMarketView inputs={allInputs} onRefresh={loadPublicCatalogs} />
        )}

        {route === 'prices' && (
          <MarketPricesView crops={allCrops} auctions={allAuctions} orders={orders} />
        )}

        {route === 'orders' && (
          <OrdersLogisticsView
            orders={orders}
            logistics={logistics}
            warehouses={allWarehouses}
            warehouseBookings={warehouseBookings}
            onRefresh={refreshAll}
          />
        )}

            {route === 'profile' && (
              <ProfileAdminView crops={allCrops} orders={orders} onRefreshAll={refreshAll} />
            )}
          </>
        )}
      </main>

      {/* Quiet Production Footer */}
      <footer className="bg-white border-t border-stone-200 mt-auto pb-20 lg:pb-0">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.iconCutout}
              alt="eAgriFoodChain"
              className="h-9 w-9 object-contain shrink-0"
            />
            <div>
              <p className="text-sm font-bold text-[#141A15]">
                eAgriFoodChain
              </p>
              <p className="text-xs text-stone-500">
                Farm to Fork, Connected · One Nation, One Digital Agriculture Marketplace
              </p>
            </div>
          </div>

          <div className="text-xs text-stone-500 max-w-xl leading-relaxed">
            Built for transparent trade across all 28 Indian States &amp; 8 Union Territories. Designed around Indian DPDP, APMC, GST, Legal Metrology, FCO, Seeds Act, and Insecticides Act frameworks. Independent digital marketplace — does not claim government endorsement or e-NAM certification prior to official regulatory approval.
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-xl text-xs font-semibold shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-red-900 text-white border-red-800'
              : toast.tone === 'success'
                ? 'bg-[#144718] text-white border-[#1B5E20]'
                : 'bg-[#141A15] text-white border-stone-800'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MarketplaceShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
