import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { useState, useEffect, useRef } from "react";
import { initTheme } from "@/lib/theme";
import { trackPageview } from "@/lib/analytics";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import Onboarding from "./pages/Onboarding";
import Welcome from "./pages/Welcome";
import HomePage from "./pages/HomePage";
import BabyTracker from "./pages/BabyTracker";
import AskDoula from "./pages/AskDoula";
import Community from "./pages/Community";
import Profile from "./pages/Profile";
import Journal from "./pages/Journal";
import Courses from "./pages/Courses";
import Tour from "./pages/Tour";
import Learn from "./pages/Learn";
import Shop from "./pages/Shop";
import CantSleep from "./pages/CantSleep";
import Orders from "./pages/Orders";
import OrderSuccess from "./pages/OrderSuccess";
import PremiumSuccess from "./pages/PremiumSuccess";
import Recipes from "./pages/Recipes";
import RecipeDetail from "./pages/RecipeDetail";
import Cart from "./pages/Cart";
import BellyBreathe from "./pages/BellyBreathe";
import FeedingTracker from "./pages/FeedingTracker";
import Journey from "./pages/Journey";
import { Terms, Privacy, Disclaimer, AutoRenewal } from "./pages/Legal";
import AuthConfirm from "./pages/AuthConfirm";
import { isPregnantSeason } from "./lib/season";
import { HARD_PAYWALL } from "./lib/flags";
import { resolveHardPaywall } from "./lib/paywallGate";
import { WelcomePaywall } from "./components/WelcomePaywall";
import BottomNav from "./components/BottomNav";
import NotFound from "./pages/NotFound";
import { SavedRecipesProvider } from "./contexts/SavedRecipesContext";
import { CartProvider } from "./contexts/CartContext";
import { PostSheetProvider } from "./components/PostSheet";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminGuard from "./pages/admin/AdminGuard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminPromoCodes from "./pages/admin/AdminPromoCodes";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminPremium from "./pages/admin/AdminPremium";
import AdminChats from "./pages/admin/AdminChats";
import AdminAI from "./pages/admin/AdminAI";
import AdminSupport from "./pages/admin/AdminSupport";
import AdminCommunity from "./pages/admin/AdminCommunity";
import AdminBroadcast from "./pages/admin/AdminBroadcast";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminSocial from "./pages/admin/AdminSocial";
import Bellaverse from "./pages/Bellaverse";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
    },
  },
});

const SplashScreen = ({ onDone }: { onDone: () => void }) => {
  const [showLogo, setShowLogo] = useState(false);

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    const t1 = setTimeout(() => setShowLogo(true), 400);
    const t2 = setTimeout(() => onDoneRef.current(), 1600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center" style={{ background: "linear-gradient(180deg, #150A1F 0%, #0d0713 100%)" }}>
      <div
        style={{
          opacity: showLogo ? 1 : 0,
          transform: showLogo ? "translateY(0)" : "translateY(6px)",
          transition: "opacity 400ms ease, transform 400ms ease",
        }}
        className="text-center"
      >
        <h1 className="gh-brand" style={{ fontSize: 34 }}>
          belly
        </h1>
        <p className="gh-brand-tag" style={{ marginTop: 6, textAlign: "center" }}>
          Virtual Doula
        </p>
      </div>
    </div>
  );
};

// HARD_PAYWALL lock screen: night gradient with the non-dismissible Pro
// sheet — no app content mounts behind it. Promo redemption inside the sheet
// (or checkout completing) flips is_premium via realtime and the gate opens.
const HardPaywallScreen = () => (
  <div className="min-h-screen" style={{ background: "linear-gradient(180deg, var(--night) 0%, #0d0713 100%)" }}>
    <WelcomePaywall open dismissible={false} source="hard_gate" />
  </div>
);

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, profile, loading } = useAuth();
  const location = useLocation();
  const Spinner = (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--gold)", borderTopColor: "transparent" }} />
    </div>
  );
  if (loading) return Spinner;
  if (!session) return <Navigate to="/auth" replace />;
  if (!profile) return Spinner;
  if (!profile.onboarding_completed) return <Navigate to="/onboarding" replace />;
  const gate = resolveHardPaywall({
    enabled: HARD_PAYWALL,
    profile,
    localTasteDone: localStorage.getItem(`belly-welcome-done-${session.user.id}`) === "1",
    pathname: location.pathname,
  });
  if (gate === "welcome") return <Navigate to="/welcome" replace />;
  if (gate === "lock") return <HardPaywallScreen />;
  return <>{children}</>;
};

// overflow: clip (not hidden) — hidden boxes are programmatically scrollable, so
// mobile browsers scroll them when focusing an input and the content gets stuck
// off-screen; clip clips identically but can never scroll.
const AppLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="app-layout" style={{ maxWidth: 430, margin: "0 auto", minHeight: "100vh", position: "relative", overflow: "clip", background: "linear-gradient(180deg, var(--night) 0%, #0d0713 100%)" }}>
    {children}
    <BottomNav />
  </div>
);

// The fetal tracker only makes sense on the pregnancy track; other seasons'
// nav slot points at /recipes, and deep links/bookmarks land there too.
const BabyRoute = () => {
  const { profile } = useAuth();
  if (!isPregnantSeason(profile)) return <Navigate to="/recipes" replace />;
  return <AppLayout><BabyTracker /></AppLayout>;
};

const FullScreenLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="app-layout" style={{ maxWidth: 430, margin: "0 auto", minHeight: "100vh", position: "relative", overflow: "clip", background: "linear-gradient(180deg, var(--night) 0%, #0d0713 100%)" }}>
    {children}
  </div>
);

const AppContent = () => {
  useEffect(() => { initTheme(); }, []);
  const location = useLocation();
  useEffect(() => { trackPageview(); }, [location.pathname]);
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem("belly-splash-shown"));

  if (showSplash) {
    return (
      <SplashScreen
        onDone={() => {
          sessionStorage.setItem("belly-splash-shown", "1");
          setShowSplash(false);
        }}
      />
    );
  }

  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/auth/confirm" element={<AuthConfirm />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/welcome" element={<Welcome />} />
      {/* Legal pages are public — reachable from the signup screen pre-login. */}
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/disclaimer" element={<Disclaimer />} />
      <Route path="/auto-renewal" element={<AutoRenewal />} />
      <Route path="/" element={<ProtectedRoute><AppLayout><HomePage /></AppLayout></ProtectedRoute>} />
      <Route path="/baby" element={<ProtectedRoute><BabyRoute /></ProtectedRoute>} />
      <Route path="/ask" element={<ProtectedRoute><AppLayout><AskDoula /></AppLayout></ProtectedRoute>} />
      <Route path="/journey" element={<ProtectedRoute><AppLayout><Journey /></AppLayout></ProtectedRoute>} />
      <Route path="/community" element={<ProtectedRoute><AppLayout><Community /></AppLayout></ProtectedRoute>} />
      <Route path="/shop" element={<ProtectedRoute><AppLayout><Shop /></AppLayout></ProtectedRoute>} />
      <Route path="/cart" element={<ProtectedRoute><AppLayout><Cart /></AppLayout></ProtectedRoute>} />
      <Route path="/me" element={<ProtectedRoute><AppLayout><Profile /></AppLayout></ProtectedRoute>} />
      <Route path="/journal" element={<ProtectedRoute><AppLayout><Journal /></AppLayout></ProtectedRoute>} />
      <Route path="/learn" element={<ProtectedRoute><AppLayout><Learn /></AppLayout></ProtectedRoute>} />
      <Route path="/tour" element={<ProtectedRoute><AppLayout><Tour /></AppLayout></ProtectedRoute>} />
      <Route path="/courses" element={<ProtectedRoute><AppLayout><Courses /></AppLayout></ProtectedRoute>} />
      <Route path="/cant-sleep" element={<ProtectedRoute><FullScreenLayout><CantSleep /></FullScreenLayout></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute><AppLayout><Orders /></AppLayout></ProtectedRoute>} />
      <Route path="/order-success" element={<ProtectedRoute><AppLayout><OrderSuccess /></AppLayout></ProtectedRoute>} />
      <Route path="/premium-success" element={<ProtectedRoute><AppLayout><PremiumSuccess /></AppLayout></ProtectedRoute>} />
      <Route path="/recipes" element={<ProtectedRoute><AppLayout><Recipes /></AppLayout></ProtectedRoute>} />
      <Route path="/recipes/:id" element={<ProtectedRoute><FullScreenLayout><RecipeDetail /></FullScreenLayout></ProtectedRoute>} />
      <Route path="/bellaverse" element={<ProtectedRoute><Bellaverse /></ProtectedRoute>} />
      <Route path="/breathe" element={<ProtectedRoute><FullScreenLayout><BellyBreathe /></FullScreenLayout></ProtectedRoute>} />
      <Route path="/feeding" element={<ProtectedRoute><AppLayout><FeedingTracker /></AppLayout></ProtectedRoute>} />
      {/* Founder dashboard: standalone mobile-first home at exact /admin (no
          sidebar shell); the console keeps every deeper /admin/* page below. */}
      <Route path="/admin" element={<AdminGuard><AdminDashboard /></AdminGuard>} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="promo-codes" element={<AdminPromoCodes />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="premium" element={<AdminPremium />} />
        <Route path="chats" element={<AdminChats />} />
        <Route path="ai" element={<AdminAI />} />
        <Route path="support" element={<AdminSupport />} />
        <Route path="community" element={<AdminCommunity />} />
        <Route path="broadcast" element={<AdminBroadcast />} />
        <Route path="social" element={<AdminSocial />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner
        position="bottom-center"
        toastOptions={{
          style: {
            background: "#FBEEE0",
            color: "#150A1F",
            borderRadius: 30,
            padding: "10px 22px",
            fontFamily: "'Inter', system-ui, sans-serif",
            fontSize: 13,
            fontWeight: 600,
            boxShadow: "0 8px 32px rgba(0,0,0,0.45)",
            border: "none",
            whiteSpace: "nowrap",
          },
        }}
        offset={90}
      />
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <SavedRecipesProvider>
              <PostSheetProvider>
                <AppContent />
              </PostSheetProvider>
            </SavedRecipesProvider>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
