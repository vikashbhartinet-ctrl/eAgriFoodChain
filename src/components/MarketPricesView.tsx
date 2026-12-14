import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, Info, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import {
  REFERENCE_MANDI_PRICES,
  STATE_COMPLIANCE_CHECKLIST,
} from '../data/marketIntelligence';
import { formatINR } from '../lib/firebase';
import { Auction, CropListing, Order, Season } from '../types/marketplace';

interface MarketPricesViewProps {
  crops: CropListing[];
  auctions: Auction[];
  orders: Order[];
}

export function MarketPricesView({ crops, auctions, orders }: MarketPricesViewProps) {
  const [selectedId, setSelectedId] = useState(REFERENCE_MANDI_PRICES[0].id);
  const [seasonFilter, setSeasonFilter] = useState<Season | 'All'>('All');

  const filteredMandis = REFERENCE_MANDI_PRICES.filter((m) =>
    seasonFilter === 'All' ? true : m.season === seasonFilter,
  );

  const selected =
    REFERENCE_MANDI_PRICES.find((m) => m.id === selectedId) || REFERENCE_MANDI_PRICES[0];

  // Dynamically compute live asking avg, live auction avg, and actual completed order avg
  const liveSignals = useMemo(() => {
    const matchingCrops = crops.filter(
      (c) =>
        c.cropName.toLowerCase().includes(selected.crop.split(' ')[0].toLowerCase()) &&
        c.quantityUnit === 'Quintal',
    );
    const avgAsk =
      matchingCrops.length > 0
        ? Math.round(matchingCrops.reduce((acc, c) => acc + c.expectedPrice, 0) / matchingCrops.length)
        : null;

    const matchingAuctions = auctions.filter(
      (a) =>
        a.cropName.toLowerCase().includes(selected.crop.split(' ')[0].toLowerCase()) &&
        a.quantityUnit === 'Quintal' &&
        (a.currentHighestBid > 0 || a.startingPrice > 0),
    );
    const avgAuction =
      matchingAuctions.length > 0
        ? Math.round(
            matchingAuctions.reduce((acc, a) => acc + (a.currentHighestBid || a.startingPrice), 0) /
              matchingAuctions.length,
          )
        : null;

    const completedOrders = orders.filter(
      (o) =>
        o.status === 'Completed' &&
        o.itemTitle.toLowerCase().includes(selected.crop.split(' ')[0].toLowerCase()),
    );
    const avgCompleted =
      completedOrders.length > 0
        ? Math.round(
            completedOrders.reduce((acc, o) => acc + o.offeredPrice, 0) / completedOrders.length,
          )
        : null;

    return {
      avgAsk,
      askCount: matchingCrops.length,
      avgAuction,
      auctionCount: matchingAuctions.length,
      avgCompleted,
      completedCount: completedOrders.length,
    };
  }, [crops, auctions, orders, selected]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#141A15]">
            National Agricultural Price Intelligence
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Transparent separation of Reference Mandi Benchmarks, Live Seller Asking Prices, Active Auction Bids, and Completed Trades.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
          {(['All', 'Rabi', 'Kharif', 'Zaid'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSeasonFilter(s)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                seasonFilter === s ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-stone-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Transparency Notice */}
      <div className="mb-6 p-4 bg-[#F5EFE6] border border-[#7A5226]/20 rounded-xl flex items-start gap-3 text-xs text-[#4A3219]">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Price Source Transparency:</strong> Government mandi prices below are labeled as{' '}
          <em>Reference Benchmarks</em> until live Agmarknet / e-NAM API credentials are provisioned. Platform asking prices, auction high bids, and completed trade averages are computed strictly from live marketplace records and are never blended with simulated estimates.
        </p>
      </div>

      {/* 4 Distinct Price Layers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-stone-200 rounded-xl p-5">
          <p className="text-xs font-medium text-stone-500">1. Reference Mandi Modal</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15] mt-1">
            {formatINR(selected.referenceModalPrice)}
            <span className="text-xs font-sans font-normal text-stone-500">/q</span>
          </p>
          <p className="text-[11px] text-stone-500 mt-1.5">
            {selected.mandiName} · Range {formatINR(selected.referenceMinPrice)}–{formatINR(selected.referenceMaxPrice)}
          </p>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5">
          <p className="text-xs font-medium text-stone-500">2. Live Seller Asking Avg</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
            {liveSignals.avgAsk ? `${formatINR(liveSignals.avgAsk)}` : '—'}
            {liveSignals.avgAsk && (
              <span className="text-xs font-sans font-normal text-stone-500">/q</span>
            )}
          </p>
          <p className="text-[11px] text-stone-500 mt-1.5">
            From {liveSignals.askCount} active {selected.crop} seller listings
          </p>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5">
          <p className="text-xs font-medium text-stone-500">3. Current Auction High Bid</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#7A5226] mt-1">
            {liveSignals.avgAuction ? `${formatINR(liveSignals.avgAuction)}` : '—'}
            {liveSignals.avgAuction && (
              <span className="text-xs font-sans font-normal text-stone-500">/q</span>
            )}
          </p>
          <p className="text-[11px] text-stone-500 mt-1.5">
            Across {liveSignals.auctionCount} active {selected.crop} auctions
          </p>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5">
          <p className="text-xs font-medium text-stone-500">4. Completed Trade Average</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15] mt-1">
            {liveSignals.avgCompleted ? `${formatINR(liveSignals.avgCompleted)}` : 'No settled trades'}
          </p>
          <p className="text-[11px] text-stone-500 mt-1.5">
            Verified completed orders ({liveSignals.completedCount})
          </p>
        </div>
      </div>

      {/* Chart + Mandi Selector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10">
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#141A15]">
                6-Month Seasonal Trend — {selected.crop} ({selected.variety})
              </h2>
              <p className="text-xs text-stone-500">
                {selected.district}, {selected.state} · Demand: {selected.demandLevel} · Supply: {selected.supplyLevel}
              </p>
            </div>
            <span className="text-[11px] text-stone-500 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {selected.lastUpdated}
            </span>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={selected.monthlyHistory} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#57534E' }} />
                <YAxis tick={{ fontSize: 12, fill: '#57534E' }} domain={['auto', 'auto']} />
                <Tooltip
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E7E5E4',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="mandiRef"
                  name="Reference Mandi Modal (₹/q)"
                  stroke="#1B5E20"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="askingAvg"
                  name="Marketplace Ask Benchmark (₹/q)"
                  stroke="#7A5226"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-stone-500 mt-3">Source: {selected.sourceLabel}</p>
        </div>

        {/* Mandi Table */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-stone-200">
            <h2 className="text-base font-bold text-[#141A15]">State &amp; District Mandi Board</h2>
            <p className="text-xs text-stone-500">Click any crop row to inspect its trend chart.</p>
          </div>
          <div className="divide-y divide-stone-100 flex-1 overflow-y-auto">
            {filteredMandis.map((m) => {
              const active = m.id === selected.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#F3F8F3]' : 'hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[#141A15]">
                      {m.crop} <span className="font-normal text-stone-500">· {m.season}</span>
                    </p>
                    <p className="text-xs text-stone-500">
                      {m.mandiName}, {m.state}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold font-mono tabular-nums text-[#141A15]">
                      {formatINR(m.referenceModalPrice)}/q
                    </p>
                    <p
                      className={`text-xs font-mono tabular-nums inline-flex items-center gap-0.5 ${
                        m.dailyChangePercent >= 0 ? 'text-[#1B5E20]' : 'text-red-700'
                      }`}
                    >
                      {m.dailyChangePercent >= 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {m.dailyChangePercent >= 0 ? '+' : ''}
                      {m.dailyChangePercent}%
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Indian Regulatory & State Compliance Checklist */}
      <section className="bg-white border border-stone-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[#141A15] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#1B5E20]" />
              State Regulatory &amp; Compliance Readiness Checklist
            </h2>
            <p className="text-xs text-stone-600 mt-1">
              Designed for DPDP Act, IT Act, Consumer Protection E-Commerce Rules, GST Invoicing, FCO, Seeds Act, Insecticides Act, and APMC/e-NAM readiness. Note: eAgriFoodChain does not claim government endorsement or e-NAM certification until formal state/central approvals are issued.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 bg-[#F8F9F7]">
                <th className="py-2.5 px-3 font-semibold">State</th>
                <th className="py-2.5 px-3 font-semibold">APMC License Gate</th>
                <th className="py-2.5 px-3 font-semibold">e-NAM / Agmarknet</th>
                <th className="py-2.5 px-3 font-semibold">FCO &amp; Seeds Act</th>
                <th className="py-2.5 px-3 font-semibold">DPDP &amp; GST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {STATE_COMPLIANCE_CHECKLIST.map((row) => (
                <tr key={row.state}>
                  <td className="py-2.5 px-3 font-semibold text-[#141A15]">{row.state}</td>
                  <td className="py-2.5 px-3 text-stone-700">{row.apmcUnifiedLicense}</td>
                  <td className="py-2.5 px-3 text-stone-600">{row.enamApiReadiness}</td>
                  <td className="py-2.5 px-3 text-[#1B5E20] font-medium">{row.fertilizerControlOrder}</td>
                  <td className="py-2.5 px-3 text-stone-700">{row.dpdpAndGstInvoicing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
