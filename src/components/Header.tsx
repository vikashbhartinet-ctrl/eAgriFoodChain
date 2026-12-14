import { useState } from 'react';
import {
  Gavel,
  Globe,
  Home,
  LineChart,
  Menu,
  Package,
  Sprout,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_ASSETS } from '../data/indiaLocations';
import { SUPPORTED_LANGUAGES, t } from '../data/i18n';
import { MainRoute } from '../types/marketplace';

interface HeaderProps {
  onOpenSellModal: () => void;
}

export function Header({ onOpenSellModal }: HeaderProps) {
  const { user, lang, setLang, route, setRoute, handleSignIn, unreadCount } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: MainRoute; label: string }[] = [
    { id: 'home', label: t(lang, 'navHome') },
    { id: 'crops', label: t(lang, 'navCrops') },
    { id: 'auctions', label: t(lang, 'navAuctions') },
    { id: 'equipment', label: t(lang, 'navEquipment') },
    { id: 'inputs', label: t(lang, 'navInputs') },
    { id: 'prices', label: t(lang, 'navPrices') },
    { id: 'orders', label: t(lang, 'navOrders') },
    { id: 'profile', label: t(lang, 'navProfile') },
  ];

  const mobileTabs: { id: MainRoute; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t(lang, 'navHome'), icon: Home },
    { id: 'crops', label: t(lang, 'navCrops'), icon: Sprout },
    { id: 'auctions', label: t(lang, 'navAuctions'), icon: Gavel },
    { id: 'prices', label: t(lang, 'navPrices'), icon: LineChart },
    { id: 'orders', label: t(lang, 'navOrders'), icon: Package },
    { id: 'profile', label: t(lang, 'navProfile'), icon: User },
  ];

  const navigate = (nextRoute: MainRoute) => {
    setRoute(nextRoute);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Cutout Logo Mark + Single-Line Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle full navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 -ml-2 text-stone-700 hover:text-[#1B5E20] rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B5E20] rounded-lg"
            >
              <img
                src={BRAND_ASSETS.iconCutout}
                alt="eAgriFoodChain Logo"
                className="h-9 w-9 object-contain shrink-0"
              />
              <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
                <span className="text-[#7A5226]">e</span>
                <span className="text-[#1B5E20]">Agri</span>
                <span className="text-[#141A15]">FoodChain</span>
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary Marketplace Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-stone-600"
          >
            {navItems.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#1B5E20] font-semibold'
                      : 'text-stone-600 hover:text-[#141A15]'
                  }`}
                >
                  {item.label}
                  {item.id === 'profile' && unreadCount > 0 && (
                    <span className="ml-1 text-xs font-mono text-[#1B5E20]">({unreadCount})</span>
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#1B5E20]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onOpenSellModal}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                {t(lang, 'sellProduce')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                {t(lang, 'signIn')}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Full-Menu Drawer (gives mobile users direct access to all 8 routes incl. Equipment & Inputs + Language) */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-4 shadow-lg">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`px-3.5 py-2.5 text-left text-sm font-semibold rounded-lg border min-h-[44px] cursor-pointer ${
                      active
                        ? 'bg-[#E7F3E8] border-[#1B5E20] text-[#1B5E20]'
                        : 'bg-[#F8F9F7] border-stone-200 text-stone-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-stone-200">
              <p className="text-xs font-semibold text-stone-500 mb-2 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> Language
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer ${
                      lang === l.code
                        ? 'bg-[#1B5E20] text-white border-[#1B5E20] font-semibold'
                        : 'bg-white text-stone-700 border-stone-200'
                    }`}
                  >
                    {l.nativeLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Thumb Navigation (<= 60px height, compliant with 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-stone-200 px-1 py-1.5 grid grid-cols-6 gap-0.5"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = route === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-md min-h-[44px] transition-colors cursor-pointer ${
                active ? 'text-[#1B5E20] bg-[#E7F3E8]/60 font-semibold' : 'text-stone-500'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5 shrink-0" />
              <span className="text-[10px] leading-tight truncate max-w-full px-0.5">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
