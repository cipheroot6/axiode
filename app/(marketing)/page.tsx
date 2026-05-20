import {
  Navbar,
  Hero,
  SocialProof,
  Features,
  DashboardPreview,
  HowItWorks,
  Testimonials,
  PricingPreview,
  FAQ,
  CTASection,
  Footer,
} from "@/components/marketing";

export default function MarketingPage() {
  return (
    <div className="min-h-screen bg-black">
      <Navbar />
      <Hero />
      {/* <SocialProof /> */}
      <Features />
      <DashboardPreview />
      <HowItWorks />
      {/* <Testimonials /> */}
      <PricingPreview />
      <FAQ />
      <CTASection />
      <Footer />
    </div>
  );
};