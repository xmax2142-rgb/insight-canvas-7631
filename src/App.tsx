import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import ViolationsHub from "./pages/ViolationsHub";
import RemediationLogin from "./pages/RemediationLogin";
import RemediationAdmin from "./pages/RemediationAdmin";
import RemediationDashboard from "./pages/RemediationDashboard";
import RemediationItemDetail from "./pages/RemediationItemDetail";
import Events from "./pages/Events";
import ComplianceHub from "./pages/ComplianceHub";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import { ChatWidget } from "./components/ai/ChatWidget";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/violations" element={<ViolationsHub />} />
          <Route path="/remediation" element={<RemediationLogin />} />
          <Route path="/remediation/admin" element={<RemediationAdmin />} />
          <Route path="/remediation/dashboard" element={<RemediationDashboard />} />
          <Route path="/remediation/item/:id" element={<RemediationItemDetail />} />
          <Route path="/events" element={<Events />} />
          <Route path="/compliance" element={<ComplianceHub />} />
          <Route path="/settings" element={<Settings />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <ChatWidget />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
