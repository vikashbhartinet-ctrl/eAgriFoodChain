import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  MessageSquare,
  Package,
  Send,
  ShieldCheck,
  Truck,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  db,
  formatINR,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  sanitizeText,
} from '../lib/firebase';
import {
  LogisticsRequest,
  Order,
  OrderMessage,
  OrderStatus,
  Warehouse,
  WarehouseBooking,
} from '../types/marketplace';

interface OrdersLogisticsViewProps {
  orders: Order[];
  logistics: LogisticsRequest[];
  warehouses: Warehouse[];
  warehouseBookings: WarehouseBooking[];
  onRefresh: () => Promise<void>;
}

const VEHICLE_RATES: Record<LogisticsRequest['vehicleType'], number> = {
  'Tractor Transport': 35,
  'Small Goods Vehicle': 28,
  Truck: 55,
  'Bulk Grain Carrier': 75,
  'Local Pickup': 15,
};

export function OrdersLogisticsView({
  orders,
  logistics,
  warehouses,
  warehouseBookings,
  onRefresh,
}: OrdersLogisticsViewProps) {
  const { user, profile, handleSignIn, showToast, createNotification } = useApp();

  const [activeTab, setActiveTab] = useState<'orders' | 'logistics' | 'warehouses'>('orders');
  const [orderRoleFilter, setOrderRoleFilter] = useState<'all' | 'buying' | 'selling'>('all');

  // Order Chat / Negotiation Drawer State
  const [chatOrder, setChatOrder] = useState<Order | null>(null);
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [msgBody, setMsgBody] = useState('');
  const [proposedPrice, setProposedPrice] = useState('');

  // Dispute Modal State
  const [disputeOrder, setDisputeOrder] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState('Quality / Moisture Mismatch');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState('');

  // Logistics Booking State
  const [vehType, setVehType] = useState<LogisticsRequest['vehicleType']>('Truck');
  const [pickupLoc, setPickupLoc] = useState('');
  const [deliveryLoc, setDeliveryLoc] = useState('');
  const [distanceKm, setDistanceKm] = useState('120');
  const [weightTons, setWeightTons] = useState('10');
  const [linkedOrderNo, setLinkedOrderNo] = useState('');

  // Warehouse Booking Modal State
  const [bookingWh, setBookingWh] = useState<Warehouse | null>(null);
  const [whCrop, setWhCrop] = useState('Wheat');
  const [whQtyMT, setWhQtyMT] = useState('15');
  const [whDays, setWhDays] = useState('60');

  const chatOrderId = chatOrder?.id ?? null;
  useEffect(() => {
    if (!chatOrderId || !user) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'orders', chatOrderId, 'messages'),
      where('orderId', '==', chatOrderId),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OrderMessage, 'id'>),
          }))
          .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
        setMessages(list);
      },
      (err) => console.warn('Order chat fallback:', err.message),
    );
    return unsub;
  }, [chatOrderId, user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (chatOrder) setChatOrder(null);
        else if (disputeOrder) setDisputeOrder(null);
        else if (bookingWh) setBookingWh(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatOrder, disputeOrder, bookingWh]);

  const activeChatOrder = chatOrder ? orders.find((o) => o.id === chatOrder.id) || chatOrder : null;

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Package className="w-10 h-10 text-[#1B5E20] mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#141A15]">Orders, Logistics &amp; Storage Hub</h1>
        <p className="text-sm text-stone-600 mt-2 mb-6">
          Sign in to manage purchase offers, negotiate prices in real time, download GST invoices, book farm transport, and reserve certified warehouse storage.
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

  const myOrders = orders.filter((o) => {
    if (orderRoleFilter === 'buying') return o.buyerId === user.uid;
    if (orderRoleFilter === 'selling') return o.sellerId === user.uid;
    return o.buyerId === user.uid || o.sellerId === user.uid;
  });

  const handleUpdateOrderStatus = async (
    order: Order,
    nextStatus: OrderStatus,
    extra: Partial<Order> = {},
  ) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        ...extra,
        updatedAt: serverTimestamp(),
      });
      const counterparty = order.buyerId === user.uid ? order.sellerId : order.buyerId;
      if (counterparty !== user.uid && !counterparty.startsWith('ref_')) {
        await createNotification(
          counterparty,
          'order',
          `Order ${order.orderNumber}: ${nextStatus}`,
          `${order.itemTitle} moved to ${nextStatus}.`,
        );
      }
      showToast(`Order ${order.orderNumber} updated to ${nextStatus}.`, 'success');
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleApplyCounterOffer = async (order: Order, nextPrice: number) => {
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) return;
    const subtotal = Math.round(order.quantity * nextPrice);
    const platformFee = Math.round(subtotal * 0.01);
    const gstAmount =
      order.listingType === 'input'
        ? Math.round(subtotal * 0.05)
        : Math.round(platformFee * 0.18);
    const totalAmount = subtotal + platformFee + gstAmount;
    await handleUpdateOrderStatus(order, 'Negotiation', {
      offeredPrice: nextPrice,
      subtotal,
      platformFee,
      gstAmount,
      totalAmount,
    });
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatOrder || !msgBody.trim()) return;
    const msgId = generateSafeId('msg');
    const propNum = proposedPrice ? Number(proposedPrice) : undefined;
    try {
      const payload: Record<string, unknown> = {
        orderId: activeChatOrder.id,
        senderId: user.uid,
        senderName: sanitizeText(profile?.displayName || user.displayName || 'User', 100),
        body: sanitizeText(msgBody, 600),
        createdAt: serverTimestamp(),
      };
      if (propNum && propNum > 0) {
        payload.proposedPrice = propNum;
      }
      await setDoc(doc(db, 'orders', activeChatOrder.id, 'messages', msgId), payload);
      setMsgBody('');
      setProposedPrice('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${activeChatOrder.id}/messages/${msgId}`);
    }
  };

  const handleDownloadInvoice = (order: Order) => {
    const text = [
      '======================================================',
      '                    eAgriFoodChain                    ',
      '              FARM TO FORK, CONNECTED                 ',
      '               TAX & TRADE INVOICE                    ',
      '======================================================',
      `Order Number    : ${order.orderNumber}`,
      `Order Status    : ${order.status}`,
      `Payment Method  : ${order.paymentMethod}`,
      `Payment Status  : ${order.paymentStatus.toUpperCase()}`,
      '------------------------------------------------------',
      `Item            : ${order.itemTitle}`,
      `Quantity        : ${order.quantity} ${order.quantityUnit}`,
      `Agreed Rate     : ${formatINR(order.offeredPrice)} / ${order.quantityUnit}`,
      `Buyer           : ${order.buyerName}`,
      `Seller          : ${order.sellerName}`,
      `Delivery Address: ${order.deliveryAddress}`,
      '------------------------------------------------------',
      `Subtotal        : ${formatINR(order.subtotal)}`,
      `Platform Fee    : ${formatINR(order.platformFee)}`,
      `GST             : ${formatINR(order.gstAmount)}`,
      `TOTAL PAYABLE   : ${formatINR(order.totalAmount)}`,
      '======================================================',
      'Note: Official settlement occurs only upon server/gateway',
      'payment verification. Never share UPI PIN or passwords.',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.orderNumber}-invoice.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded invoice for ${order.orderNumber}.`, 'success');
  };

  const handleFileDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeOrder || disputeDesc.trim().length < 5) {
      showToast('Please provide clear details of the quality or delivery issue.', 'error');
      return;
    }
    const disputeId = generateSafeId('dsp');
    const againstId =
      disputeOrder.buyerId === user.uid ? disputeOrder.sellerId : disputeOrder.buyerId;
    try {
      await setDoc(doc(db, 'disputes', disputeId), {
        orderId: disputeOrder.id,
        orderNumber: disputeOrder.orderNumber,
        raisedById: user.uid,
        raisedByName: sanitizeText(profile?.displayName || user.displayName || 'Member', 100),
        againstUserId: againstId,
        reason: sanitizeText(disputeReason, 100),
        description: sanitizeText(disputeDesc, 600),
        evidenceSummary: sanitizeText(disputeEvidence || 'Submitted via order audit trail', 300),
        status: 'Open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!['Completed', 'Cancelled', 'Refunded'].includes(disputeOrder.status)) {
        await updateDoc(doc(db, 'orders', disputeOrder.id), {
          status: 'Disputed',
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`Dispute registered for ${disputeOrder.orderNumber} and queued for audit review.`, 'info');
      setDisputeOrder(null);
      setDisputeDesc('');
      setDisputeEvidence('');
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `disputes/${disputeId}`);
    }
  };

  const handleBookLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    const dist = Math.max(1, Number(distanceKm) || 1);
    const wt = Math.max(0.5, Number(weightTons) || 1);
    const quotedPrice = Math.round(dist * VEHICLE_RATES[vehType] + wt * 220);
    const reqId = generateSafeId('log');
    try {
      await setDoc(doc(db, 'logistics_requests', reqId), {
        requesterId: user.uid,
        requesterName: sanitizeText(profile?.displayName || user.displayName || 'Farmer', 100),
        orderNumber: sanitizeText(linkedOrderNo, 40),
        vehicleType: vehType,
        pickupLocation: sanitizeText(pickupLoc, 160),
        deliveryLocation: sanitizeText(deliveryLoc, 160),
        estimatedDistanceKm: dist,
        weightTons: wt,
        quotedPrice,
        transporterName: 'Bharat Kisan Fleet Network (Assigned on Dispatch)',
        vehicleNumber: 'Pending Allocation',
        status: 'Requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Transport request created · Estimated Quote ${formatINR(quotedPrice)}.`, 'success');
      setPickupLoc('');
      setDeliveryLoc('');
      setLinkedOrderNo('');
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `logistics_requests/${reqId}`);
    }
  };

  const handleBookWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingWh) return;
    if (bookingWh.isReference) {
      showToast(
        'This is a reference warehouse showcase. Seed starter listings in Profile to create live Firestore warehouse bookings.',
        'info',
      );
      return;
    }
    const qtyMT = Math.max(1, Number(whQtyMT) || 1);
    const days = Math.max(7, Number(whDays) || 30);
    const totalCost = Math.round((bookingWh.ratePerMtPerMonth / 30) * days * qtyMT);
    const bookingId = generateSafeId('whb');
    try {
      await setDoc(doc(db, 'warehouse_bookings', bookingId), {
        warehouseId: bookingWh.id,
        warehouseName: sanitizeText(bookingWh.name, 120),
        operatorId: bookingWh.operatorId,
        farmerId: user.uid,
        farmerName: sanitizeText(profile?.displayName || user.displayName || 'Farmer', 100),
        cropName: sanitizeText(whCrop, 80),
        quantityMT: qtyMT,
        durationDays: days,
        totalCost,
        status: 'Requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Storage reservation requested at ${bookingWh.name}.`, 'success');
      setBookingWh(null);
      await onRefresh();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `warehouse_bookings/${bookingId}`);
    }
  };

  const estimatedQuote = Math.round(
    (Number(distanceKm) || 0) * VEHICLE_RATES[vehType] + (Number(weightTons) || 0) * 220,
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            Orders, Logistics &amp; Warehouse Storage
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Manage full 14-stage trade lifecycles, negotiate directly, dispatch grain trucks, and book WDRA-certified godowns.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'orders' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
            }`}
          >
            <Package className="w-4 h-4" /> Orders ({myOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logistics')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'logistics' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
            }`}
          >
            <Truck className="w-4 h-4" /> Logistics ({logistics.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('warehouses')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'warehouses' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
            }`}
          >
            <WarehouseIcon className="w-4 h-4" /> Warehouses ({warehouses.length})
          </button>
        </div>
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              {(['all', 'buying', 'selling'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setOrderRoleFilter(r)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border capitalize cursor-pointer ${
                    orderRoleFilter === r
                      ? 'bg-[#1B5E20] text-white border-[#1B5E20]'
                      : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  {r === 'all' ? 'All My Orders' : r === 'buying' ? 'My Purchases' : 'My Sales'}
                </button>
              ))}
            </div>
            <p className="text-xs text-stone-500 flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-[#1B5E20]" />
              Payments require server/admin verification before settlement.
            </p>
          </div>

          {myOrders.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-12 text-center">
              <p className="text-base font-semibold text-[#141A15]">No active orders yet</p>
              <p className="text-sm text-stone-500 mt-1">
                Submit a purchase offer from the Crop Market, Equipment Market, or Win an Auction to see your order lifecycle here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((order) => {
                const isBuyer = order.buyerId === user.uid;
                const isSeller = order.sellerId === user.uid;
                const isTerminal = ['Completed', 'Cancelled', 'Refunded'].includes(order.status);

                return (
                  <div
                    key={order.id}
                    className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span className="font-mono font-bold text-[#141A15]">
                          {order.orderNumber}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-[#1B5E20]">{order.status}</span>
                        <span>·</span>
                        <span>Payment: {order.paymentStatus.replace('_', ' ')}</span>
                        <span>·</span>
                        <span>{isBuyer ? 'Buying' : 'Selling'}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#141A15]">{order.itemTitle}</h3>
                      <p className="text-xs text-stone-600">
                        {order.quantity} {order.quantityUnit} @ {formatINR(order.offeredPrice)} · Total{' '}
                        <strong className="font-mono tabular-nums text-[#141A15]">
                          {formatINR(order.totalAmount)}
                        </strong>{' '}
                        ({order.paymentMethod})
                      </p>
                      <p className="text-xs text-stone-500">
                        Buyer: {order.buyerName} · Seller: {order.sellerName} · Delivery: {order.deliveryAddress}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {/* Seller Lifecycle Actions */}
                      {isSeller && !isTerminal && ['Order Requested', 'Offer Received', 'Negotiation'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order, 'Accepted')}
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Accept Offer
                        </button>
                      )}
                      {isSeller && order.status === 'Payment Verified' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order, 'Pickup Scheduled')}
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Schedule Pickup
                        </button>
                      )}
                      {isSeller && order.status === 'Pickup Scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order, 'In Transit')}
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Mark In Transit
                        </button>
                      )}
                      {isSeller && order.status === 'In Transit' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order, 'Delivered')}
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Mark Delivered
                        </button>
                      )}

                      {/* Buyer Lifecycle Actions */}
                      {isBuyer && !isTerminal && ['Accepted', 'Order Requested', 'Payment Pending'].includes(order.status) && order.paymentStatus === 'unpaid' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateOrderStatus(order, 'Payment Pending', {
                              paymentStatus: 'pending_verification',
                            })
                          }
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Initiate Payment Verification
                        </button>
                      )}
                      {isBuyer && order.status === 'Delivered' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order, 'Completed')}
                          className="px-3.5 py-2 bg-[#1B5E20] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Inspect &amp; Confirm Complete
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setChatOrder(order)}
                        className="px-3 py-2 bg-[#F8F9F7] hover:bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Chat
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadInvoice(order)}
                        className="px-3 py-2 bg-[#F8F9F7] hover:bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Invoice
                      </button>

                      {!isTerminal &&
                        ['Order Requested', 'Offer Received', 'Negotiation', 'Accepted', 'Payment Pending'].includes(
                          order.status,
                        ) && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(order, 'Cancelled')}
                            className="px-3 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-xs font-semibold text-stone-700 rounded-lg cursor-pointer"
                          >
                            Cancel Order
                          </button>
                        )}

                      {!isTerminal && (
                        <button
                          type="button"
                          onClick={() => setDisputeOrder(order)}
                          className="px-3 py-2 bg-white hover:bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Dispute
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AGRICULTURAL LOGISTICS */}
      {activeTab === 'logistics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-[#141A15] mb-1">Arrange Farm-to-Mandi Transport</h2>
            <p className="text-xs text-stone-500 mb-5">
              Instant distance-based quotation for tractors, mini goods vehicles, and bulk grain trucks.
            </p>
            <form onSubmit={handleBookLogistics} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Vehicle Category</label>
                <select
                  value={vehType}
                  onChange={(e) => setVehType(e.target.value as LogisticsRequest['vehicleType'])}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                >
                  <option value="Tractor Transport">Tractor Transport (Local Farm Pickup)</option>
                  <option value="Small Goods Vehicle">Small Goods Vehicle (1–3 MT)</option>
                  <option value="Truck">Standard Grain Truck (9–16 MT)</option>
                  <option value="Bulk Grain Carrier">Bulk Grain Carrier (25+ MT)</option>
                  <option value="Local Pickup">Local Pickup Arrangement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Pickup Address</label>
                <input required type="text" value={pickupLoc} onChange={(e) => setPickupLoc(e.target.value)} placeholder="e.g. Ashta Mandi Gate, Sehore, MP" className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Delivery Address</label>
                <input required type="text" value={deliveryLoc} onChange={(e) => setDeliveryLoc(e.target.value)} placeholder="e.g. Indore Roller Flour Mills, MP" className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Est. Distance (km)</label>
                  <input required type="number" min="1" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Cargo Weight (MT)</label>
                  <input required type="number" min="0.5" step="0.5" value={weightTons} onChange={(e) => setWeightTons(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Linked Order ID (Optional)</label>
                <input type="text" value={linkedOrderNo} onChange={(e) => setLinkedOrderNo(e.target.value)} placeholder="e.g. EAFC-2026-104210" className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
              </div>
              <div className="p-3.5 bg-[#F8F9F7] border border-stone-200 rounded-lg flex items-center justify-between">
                <span className="text-xs font-medium text-stone-600">Estimated Transport Quote</span>
                <span className="text-lg font-bold font-mono tabular-nums text-[#1B5E20]">
                  {formatINR(estimatedQuote)}
                </span>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Request Verified Transporter
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-lg font-bold text-[#141A15]">My Shipments &amp; Quotations</h2>
            {logistics.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-500">
                No logistics bookings yet. Request a tractor or grain truck on the left to track dispatch and proof of delivery.
              </div>
            ) : (
              logistics.map((req) => (
                <div key={req.id} className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#1B5E20] font-semibold">
                      {req.status} · {req.vehicleType} {req.orderNumber ? `· ${req.orderNumber}` : ''}
                    </p>
                    <p className="text-sm font-bold text-[#141A15] mt-1">
                      {req.pickupLocation} → {req.deliveryLocation}
                    </p>
                    <p className="text-xs text-stone-500 mt-1">
                      {req.estimatedDistanceKm} km · {req.weightTons} MT · {req.transporterName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                      {formatINR(req.quotedPrice)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: WAREHOUSES & STORAGE */}
      {activeTab === 'warehouses' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {warehouses.map((wh) => (
              <div key={wh.id} className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span className="font-semibold text-[#1B5E20]">{wh.storageType}</span>
                    <span>{wh.insured ? 'Insured' : 'Standard'}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#141A15]">{wh.name}</h3>
                  <p className="text-xs text-stone-600 mt-0.5">
                    {wh.district}, {wh.state} · Operator: {wh.operatorName}
                  </p>
                  <p className="text-xs text-stone-500 mt-2">{wh.facilities}</p>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-baseline justify-between">
                    <div>
                      <span className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                        {formatINR(wh.ratePerMtPerMonth)}
                      </span>
                      <span className="text-xs text-stone-500"> /MT/month</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#1B5E20] font-semibold">
                      {wh.availableCapacityMT} / {wh.totalCapacityMT} MT free
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingWh(wh)}
                  className="mt-4 w-full py-2.5 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Book Storage Capacity
                </button>
              </div>
            ))}
          </div>

          {warehouseBookings.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-[#141A15] mb-3">My Storage Bookings</h2>
              <div className="space-y-3">
                {warehouseBookings.map((b) => (
                  <div key={b.id} className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#1B5E20]">{b.status}</p>
                      <p className="text-sm font-bold text-[#141A15]">{b.warehouseName}</p>
                      <p className="text-xs text-stone-600">
                        {b.cropName} · {b.quantityMT} MT for {b.durationDays} days
                      </p>
                    </div>
                    <p className="text-base font-bold font-mono tabular-nums text-[#141A15]">
                      {formatINR(b.totalCost)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Order Chat & Negotiation Modal */}
      {activeChatOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[85vh] flex flex-col">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#141A15]">
                  Order Chat · {activeChatOrder.orderNumber}
                </h2>
                <p className="text-xs text-stone-500">
                  {activeChatOrder.itemTitle} · Current Rate: {formatINR(activeChatOrder.offeredPrice)}/
                  {activeChatOrder.quantityUnit}
                </p>
              </div>
              <button type="button" onClick={() => setChatOrder(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8F9F7]">
              {messages.length === 0 ? (
                <p className="text-xs text-stone-500 text-center py-8">
                  Start negotiating price, quality inspection timing, or pickup schedule securely.
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === user.uid;
                  const canApplyCounter =
                    Boolean(m.proposedPrice) &&
                    m.proposedPrice !== activeChatOrder.offeredPrice &&
                    activeChatOrder.paymentStatus === 'unpaid' &&
                    ['Order Requested', 'Offer Received', 'Negotiation', 'Accepted'].includes(
                      activeChatOrder.status,
                    );
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-xl p-3 text-xs ${
                        mine
                          ? 'ml-auto bg-[#1B5E20] text-white'
                          : 'bg-white border border-stone-200 text-[#141A15]'
                      }`}
                    >
                      <p className={`font-semibold mb-0.5 ${mine ? 'text-white/80' : 'text-stone-500'}`}>
                        {m.senderName}
                      </p>
                      <p>{m.body}</p>
                      {m.proposedPrice && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <p className={`font-mono font-bold ${mine ? 'text-white' : 'text-[#1B5E20]'}`}>
                            Counter-Offer: {formatINR(m.proposedPrice)}/{activeChatOrder.quantityUnit}
                          </p>
                          {canApplyCounter && (
                            <button
                              type="button"
                              onClick={() => handleApplyCounterOffer(activeChatOrder, m.proposedPrice!)}
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                mine
                                  ? 'bg-white/20 hover:bg-white/30 text-white'
                                  : 'bg-[#1B5E20] hover:bg-[#144718] text-white'
                              }`}
                            >
                              Apply Rate to Order
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={handleSendChatMessage} className="p-4 border-t border-stone-200 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Write message or pickup instructions..."
                  className="flex-1 px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
                <input
                  type="number"
                  min="1"
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(e.target.value)}
                  placeholder="₹ Offer (opt)"
                  className="w-28 px-2.5 py-2 text-sm font-mono border border-stone-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1B5E20] text-white rounded-lg cursor-pointer"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispute Registration Modal */}
      {disputeOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#141A15]">
                Raise Auditable Dispute · {disputeOrder.orderNumber}
              </h2>
              <button type="button" onClick={() => setDisputeOrder(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleFileDispute} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Dispute Reason</label>
                <select value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg">
                  <option>Quality / Moisture Mismatch</option>
                  <option>Short Weight Delivery</option>
                  <option>Delayed Dispatch / Non-Delivery</option>
                  <option>Payment / Refund Settlement Issue</option>
                  <option>Suspected Counterfeit Input</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Detailed Explanation</label>
                <textarea required rows={3} value={disputeDesc} onChange={(e) => setDisputeDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Evidence Reference (Weighbridge Slip / Lab Report ID)</label>
                <input type="text" value={disputeEvidence} onChange={(e) => setDisputeEvidence(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setDisputeOrder(null)} className="px-4 py-2 text-sm text-stone-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg cursor-pointer">
                  Submit Dispute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warehouse Booking Modal */}
      {bookingWh && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#141A15]">Book {bookingWh.name}</h2>
              <button type="button" onClick={() => setBookingWh(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBookWarehouse} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Crop to Store</label>
                <input required type="text" value={whCrop} onChange={(e) => setWhCrop(e.target.value)} className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Quantity (MT)</label>
                  <input required type="number" min="1" max={bookingWh.availableCapacityMT} value={whQtyMT} onChange={(e) => setWhQtyMT(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Duration (Days)</label>
                  <input required type="number" min="7" value={whDays} onChange={(e) => setWhDays(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg" />
                </div>
              </div>
              <div className="p-3 bg-[#F8F9F7] border border-stone-200 rounded-lg flex justify-between text-xs">
                <span>Estimated Storage Fee</span>
                <span className="font-mono font-bold text-[#1B5E20]">
                  {formatINR(
                    Math.round(
                      (bookingWh.ratePerMtPerMonth / 30) * (Number(whDays) || 30) * (Number(whQtyMT) || 1),
                    ),
                  )}
                </span>
              </div>
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setBookingWh(null)} className="px-4 py-2 text-sm text-stone-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-[#1B5E20] text-white text-sm font-semibold rounded-lg cursor-pointer">Confirm Reservation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
