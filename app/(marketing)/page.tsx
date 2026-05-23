import {
  Navbar,
  Hero,
  Problem,
  HowItWorks,
  Features,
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
      <Problem />
      <HowItWorks />
      <Features />
      <PricingPreview />
      <FAQ />
      <CTASection />
      <Footer />
    </div>
  );
}
