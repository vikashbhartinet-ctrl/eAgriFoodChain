import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Gavel,
  Globe,
  MapPin,
  Search,
  ShieldCheck,
  Sprout,
  Tractor,
  TrendingUp,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_ASSETS, INDIA_STATES_AND_UTS } from '../data/indiaLocations';
import { SUPPORTED_LANGUAGES, t } from '../data/i18n';
import { REFERENCE_MANDI_PRICES } from '../data/marketIntelligence';
import { formatINR } from '../lib/firebase';
import { Auction, CropListing, EquipmentListing, InputListing, Season } from '../types/marketplace';
import { MediaImage } from './MediaImage';

interface HomeViewProps {
  crops: CropListing[];
  auctions: Auction[];
  equipment: EquipmentListing[];
  inputs: InputListing[];
  onOpenSellModal: () => void;
  onSelectStateFilter: (stateName: string) => void;
  onInspectCrop: (cropId: string) => void;
  onInspectAuction: (auctionId: string) => void;
}

export function HomeView({
  crops,
  auctions,
  equipment,
  inputs,
  onOpenSellModal,
  onSelectStateFilter,
  onInspectCrop,
  onInspectAuction,
}: HomeViewProps) {
  const { lang, setLang, setRoute, setSelectedSeason, globalSearch, setGlobalSearch } = useApp();
  const [localQuery, setLocalQuery] = useState(globalSearch);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalSearch(localQuery.trim());
    setSelectedSeason('All');
    setRoute('crops');
  };

  const openSeason = (season: Season) => {
    setSelectedSeason(season);
    setRoute('crops');
  };

  const seasonCards: {
    season: Season;
    title: string;
    subtitle: string;
    cropsList: string;
    image: string;
  }[] = [
    {
      season: 'Rabi',
      title: t(lang, 'rabiMarket'),
      subtitle: 'Winter Harvest · Oct – Apr',
      cropsList: 'Wheat, Barley, Chana Gram, Mustard, Field Peas, Lentils',
      image: BRAND_ASSETS.rabiGrains,
    },
    {
      season: 'Kharif',
      title: t(lang, 'kharifMarket'),
      subtitle: 'Monsoon Harvest · Jun – Nov',
      cropsList: 'Paddy & Basmati, Maize, Cotton, Soybean, Groundnut, Bajra',
      image: BRAND_ASSETS.kharifPaddy,
    },
    {
      season: 'Zaid',
      title: t(lang, 'zaidMarket'),
      subtitle: 'Summer Harvest · Mar – Jun',
      cropsList: 'Watermelon, Muskmelon, Cucumber, Summer Moong, Fresh Produce',
      image: BRAND_ASSETS.zaidProduce,
    },
  ];

  const featuredStates = [
    'Madhya Pradesh',
    'Punjab',
    'Haryana',
    'Maharashtra',
    'Gujarat',
    'Rajasthan',
    'Uttar Pradesh',
    'Telangana',
    'Karnataka',
    'Bihar',
    'Andhra Pradesh',
    'West Bengal',
  ];

  const liveAuctions = auctions.filter((a) => a.status === 'live').slice(0, 2);
  const latestCrops = crops.slice(0, 3);

  return (
    <div className="pb-20 lg:pb-12">
      {/* Workspace Utility Strip: Language Switcher & Pan-India Presence (Below Top Header) */}
      <div className="bg-[#F2F5F0] border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-600">
          <div className="flex items-center gap-2 font-medium text-stone-700">
            <span>{t(lang, 'brandSubtitle')}</span>
            <span aria-hidden="true" className="text-stone-400">·</span>
            <span className="text-[#7A5226] font-semibold">{t(lang, 'tagline')}</span>
          </div>

          <div className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <div className="flex items-center gap-1 bg-white border border-stone-200 rounded-md p-0.5">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={`px-2 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    lang === item.code
                      ? 'bg-[#1B5E20] text-white font-semibold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.nativeLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section: Balanced 2-Column Editorial Split */}
      <section className="bg-white border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Column: Core Mission & National Search */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <img
                    src={BRAND_ASSETS.logoCutout}
                    alt="eAgriFoodChain — Farm to Fork, Connected"
                    className="h-16 sm:h-20 w-auto object-contain"
                  />
                  <div className="h-10 w-px bg-stone-200 hidden sm:block" />
                  <p className="text-xs sm:text-sm text-stone-600 max-w-xs leading-snug hidden sm:block">
                    National Digital Agriculture Trade Network across 28 States &amp; 8 Union Territories
                  </p>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#141A15] leading-[1.12] max-w-2xl mb-4">
                  {t(lang, 'heroTitle')}
                </h1>

                <p className="text-base text-stone-600 leading-relaxed max-w-2xl mb-7">
                  {t(lang, 'heroDesc')}
                </p>

                {/* National Search Form */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex flex-col sm:flex-row gap-2.5 max-w-2xl mb-6"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={localQuery}
                      onChange={(e) => setLocalQuery(e.target.value)}
                      placeholder={t(lang, 'searchPlaceholder')}
                      className="w-full pl-10 pr-4 py-3 text-sm bg-[#F8F9F7] border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E20] focus:bg-white transition-colors min-h-[46px]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-[#1B5E20] hover:bg-[#144718] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[46px]"
                  >
                    Search Market
                  </button>
                </form>

                {/* Primary & Secondary Actions */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSeason('All');
                      setRoute('crops');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141A15] hover:bg-stone-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                  >
                    <Sprout className="w-4 h-4" />
                    {t(lang, 'exploreCrops')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoute('auctions')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-stone-50 text-[#141A15] border border-stone-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                  >
                    <Gavel className="w-4 h-4 text-[#7A5226]" />
                    {t(lang, 'joinAuctions')}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSellModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#1B5E20] hover:underline cursor-pointer min-h-[42px]"
                  >
                    {t(lang, 'sellProduce')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Full-Bleed Editorial Farmland Media */}
            <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-stone-200 min-h-[280px] lg:min-h-[380px]">
              <MediaImage
                src={BRAND_ASSETS.heroHarvest}
                alt="Golden Indian wheat and emerald paddy fields at morning harvest"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-6 text-white">
                <p className="text-xs font-medium text-white/80 mb-1">
                  Direct Farmer-to-Buyer Trade · Zero Middlemen Opacity
                </p>
                <p className="text-lg font-semibold leading-snug">
                  Verified Indian farmers, FPOs, mills, exporters, and licensed agri-input dealers on one transparent ledger.
                </p>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column National Reach Strip Below Hero Split */}
          <div className="mt-10 pt-8 border-t border-stone-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15]">
                {INDIA_STATES_AND_UTS.length}
              </p>
              <p className="text-xs text-stone-600 mt-1">
                Indian States &amp; Union Territories Mapped
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#1B5E20]">
                {crops.length}
              </p>
              <p className="text-xs text-stone-600 mt-1">
                Active Rabi, Kharif &amp; Zaid Crop Lots
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#7A5226]">
                {liveAuctions.length}
              </p>
              <p className="text-xs text-stone-600 mt-1">
                Live Auctions with Atomic Bid Guard
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#141A15]">
                {equipment.length + inputs.length}
              </p>
              <p className="text-xs text-stone-600 mt-1">
                Machinery &amp; Licensed Input Catalog Items
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Three Independent Seasonal Crop Market Windows */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl font-bold text-[#141A15]">Seasonal Food Grain &amp; Crop Windows</h2>
            <p className="text-sm text-stone-600 mt-1">
              Select a harvest window to browse verified lots, inspect moisture &amp; grade certificates, and negotiate directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedSeason('All');
              setRoute('crops');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20] hover:underline whitespace-nowrap cursor-pointer"
          >
            View All Seasons <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {seasonCards.map((card) => {
            const count = crops.filter((c) => c.season === card.season).length;
            return (
              <button
                key={card.season}
                type="button"
                onClick={() => openSeason(card.season)}
                className="group text-left bg-white border border-stone-200 rounded-xl overflow-hidden hover:border-[#1B5E20]/50 transition-all cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                  <MediaImage
                    src={card.image}
                    alt={card.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500 mb-1.5">
                      <span>{card.subtitle}</span>
                      <span className="font-mono tabular-nums text-[#1B5E20] font-semibold">
                        {count} lots
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#141A15] group-hover:text-[#1B5E20] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                      {card.cropsList}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-[#1B5E20]">
                    <span>Enter {card.season} Window</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Live Auctions + National Mandi Price Snapshot */}
      <section className="bg-white border-y border-stone-200 py-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Live Auctions Column */}
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#141A15]">{t(lang, 'liveAuctions')}</h2>
                <p className="text-sm text-stone-600 mt-1">
                  Transparent bid ledgers with atomic validation and anti-sniping protection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('auctions')}
                className="text-sm font-semibold text-[#1B5E20] hover:underline whitespace-nowrap cursor-pointer"
              >
                All Auctions →
              </button>
            </div>

            <div className="space-y-4">
              {liveAuctions.map((auc) => (
                <div
                  key={auc.id}
                  className="p-5 bg-[#F8F9F7] border border-stone-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-1">
                      <span className="font-semibold text-[#1B5E20]">Live Auction</span>
                      <span>·</span>
                      <span>{auc.season}</span>
                      <span>·</span>
                      <span>{auc.district}, {auc.state}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#141A15]">
                      {auc.cropName} — {auc.variety || 'Standard Lot'}
                    </h3>
                    <p className="text-xs text-stone-600 mt-1">
                      {auc.quantity} {auc.quantityUnit} · Seller: {auc.sellerName}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-stone-500">Current Highest Bid</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                        {formatINR(auc.currentHighestBid || auc.startingPrice)}
                        <span className="text-xs font-sans font-normal text-stone-500">
                          /{auc.quantityUnit}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectAuction(auc.id)}
                      className="px-4 py-2 bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t(lang, 'placeBid')} ({auc.bidCount})
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* National Price Intelligence Snapshot */}
          <div className="lg:col-span-5">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#141A15]">{t(lang, 'priceIntelligence')}</h2>
                <p className="text-xs text-stone-500 mt-1">
                  Reference Mandi Benchmarks (Clearly separated from live ask &amp; auction prices)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('prices')}
                className="text-sm font-semibold text-[#1B5E20] hover:underline whitespace-nowrap cursor-pointer"
              >
                Full Charts →
              </button>
            </div>

            <div className="border border-stone-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F9F7] border-b border-stone-200 text-xs text-stone-500">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Crop &amp; Mandi</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Ref. Modal</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Move</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {REFERENCE_MANDI_PRICES.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/80">
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-[#141A15] text-xs">{item.crop}</p>
                        <p className="text-[11px] text-stone-500">
                          {item.district}, {item.state}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#141A15]">
                        {formatINR(item.referenceModalPrice)}/q
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                          item.dailyChangePercent >= 0 ? 'text-[#1B5E20]' : 'text-red-700'
                        }`}
                      >
                        {item.dailyChangePercent >= 0 ? '+' : ''}
                        {item.dailyChangePercent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-4 py-2.5 bg-[#F8F9F7] border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Reference Snapshot · Not a live Agmarknet feed
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-[#1B5E20]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Latest Crop Listings & Connected Ecosystem Windows */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#141A15]">Latest National Crop Lots</h2>
            <p className="text-sm text-stone-600 mt-1">
              Graded produce directly from farmers and FPOs ready for direct purchase or negotiation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute('crops')}
            className="text-sm font-semibold text-[#1B5E20] hover:underline whitespace-nowrap cursor-pointer"
          >
            Browse All ({crops.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {latestCrops.map((crop) => (
            <div
              key={crop.id}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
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
                  <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
                    <span className="font-medium text-[#1B5E20]">{crop.season}</span>
                    <span>·</span>
                    <span>{crop.qualityGrade}</span>
                    {crop.isReference && (
                      <>
                        <span>·</span>
                        <span>Reference Sample</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#141A15]">
                    {crop.cropName} — {crop.variety}
                  </h3>
                  <p className="text-xs text-stone-600 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    {crop.district}, {crop.state}
                  </p>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-baseline justify-between">
                    <div>
                      <span className="text-lg font-bold font-mono tabular-nums text-[#141A15]">
                        {formatINR(crop.expectedPrice)}
                      </span>
                      <span className="text-xs text-stone-500"> /{crop.quantityUnit}</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-stone-600">
                      {crop.availableQuantity} {crop.quantityUnit}
                    </span>
                  </div>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  type="button"
                  onClick={() => onInspectCrop(crop.id)}
                  className="w-full py-2.5 bg-[#F3F8F3] hover:bg-[#E7F3E8] text-[#1B5E20] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Inspect Lot &amp; Make Offer
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Ecosystem Doors: Machinery, Licensed Inputs, Logistics & Warehouses */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <Tractor className="w-6 h-6 text-[#1B5E20] mb-3" />
              <h3 className="text-lg font-bold text-[#141A15]">{t(lang, 'equipmentMarket')}</h3>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                Buy new or used tractors, harvesters, rotavators, and agri-drones—or book per-acre custom hiring rentals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('equipment')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20] hover:underline cursor-pointer"
            >
              Open Machinery Market <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <ShieldCheck className="w-6 h-6 text-[#1B5E20] mb-3" />
              <h3 className="text-lg font-bold text-[#141A15]">{t(lang, 'inputsMarket')}</h3>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                Licensed fertilizers, organic manure, biofertilizers, and certified seeds with mandatory batch, expiry, and MRP compliance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('inputs')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20] hover:underline cursor-pointer"
            >
              Open Inputs Market <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <WarehouseIcon className="w-6 h-6 text-[#7A5226] mb-3" />
              <h3 className="text-lg font-bold text-[#141A15]">{t(lang, 'logisticsAndStorage')}</h3>
              <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                Book tractor transport, bulk grain trucks, and WDRA-certified dry or cold storage godowns right alongside your orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('orders')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20] hover:underline cursor-pointer"
            >
              Open Orders, Logistics &amp; Storage <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 4: Regional Multi-State Discovery & Verified Farmers */}
      <section className="bg-white border-t border-stone-200 py-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7">
            <h2 className="text-xl font-bold text-[#141A15] mb-2">Regional Market Discovery</h2>
            <p className="text-sm text-stone-600 mb-5">
              Jump directly to crop listings in key agricultural belts across India.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {featuredStates.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    onSelectStateFilter(st);
                    setRoute('crops');
                  }}
                  className="px-3.5 py-2.5 text-left text-sm font-medium text-stone-700 bg-[#F8F9F7] hover:bg-[#E7F3E8] hover:text-[#1B5E20] border border-stone-200 rounded-lg transition-colors cursor-pointer truncate"
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <h2 className="text-xl font-bold text-[#141A15] mb-2">Featured Verified Producers</h2>
            <p className="text-sm text-stone-600 mb-5">
              Farmers and FPOs with completed document verification and quality-graded lots.
            </p>
            <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl bg-[#F8F9F7]">
              {[
                { name: 'Rajendra Singh Verma (Sehore FPO)', region: 'Sehore, Madhya Pradesh', specialty: 'Sharbati Wheat & Chana' },
                { name: 'Harpreet Singh Gill', region: 'Karnal, Haryana', specialty: 'Pusa 1121 Export Basmati' },
                { name: 'Savitri Devi Krishi Samiti', region: 'Alwar, Rajasthan', specialty: 'High-Oil RH-749 Mustard' },
              ].map((farmer) => (
                <div key={farmer.name} className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] flex items-center gap-1.5">
                      {farmer.name}
                      <CheckCircle2 className="w-4 h-4 text-[#1B5E20] shrink-0" />
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {farmer.region} · {farmer.specialty}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
