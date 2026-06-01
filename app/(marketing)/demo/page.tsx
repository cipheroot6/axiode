import Link from "next/link";
import { Navbar, Footer } from "@/components/marketing";

export const metadata = {
  title: "Product Demo — Axiode",
  description: "Watch how Axiode captures every billable minute silently inside your developers' IDE.",
};

const VIDEOS = [
  {
    id: "demo-1",
    title: "Axiode in Action",
    description: "Watch how Axiode silently tracks billable hours in the background.",
    src: "/demo.mp4",
  },
  {
    id: "demo-2",
    title: "Automated Invoicing",
    description: "See how time logs are converted into detailed client reports.",
    src: "/demo-2.mp4",
  }
];

type SearchParams = { [key: string]: string | string[] | undefined };

export default async function DemoPage(props: {
  searchParams: Promise<SearchParams> | SearchParams;
}) {
  const searchParams = await props.searchParams;
  const videoId = typeof searchParams.v === "string" ? searchParams.v : null;
  const selectedVideo = VIDEOS.find(v => v.id === videoId);

  return (
    <div className="min-h-screen bg-black">
      {/* Navbar will handle its own header positioning */}
      <Navbar />

      <main className="pt-32 pb-24 px-6 relative z-10">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl mb-6">
            See Axiode in Action
          </h1>
          <p className="text-lg text-muted-foreground mb-12 max-w-2xl mx-auto">
            Discover how our IDE-native time capture works seamlessly to recover billable hours without interrupting developer workflow.
          </p>

          {selectedVideo ? (
            <div className="max-w-4xl mx-auto">
              <div className="mb-4 text-left flex justify-between items-end">
                <div>
                  <Link 
                    href="/demo" 
                    className="text-sm text-muted-foreground hover:text-white transition-colors mb-4 inline-flex items-center gap-1"
                  >
                    &larr; Back to all videos
                  </Link>
                  <h2 className="text-3xl font-bold text-white mt-2">{selectedVideo.title}</h2>
                  <p className="text-muted-foreground mt-2">{selectedVideo.description}</p>
                </div>
              </div>

              {/* Video Player */}
              <div className="relative aspect-video w-full rounded-2xl border border-white/[0.08] bg-white/[0.02] shadow-[0_0_80px_rgba(255,255,255,0.05)] overflow-hidden mb-16">
                <video
                  className="w-full h-full object-cover"
                  controls
                  autoPlay
                  playsInline
                  poster={`/images/${selectedVideo.id}-poster.png`}
                >
                  <source src={selectedVideo.src} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              </div>

              {/* Short CTA Section */}
              <div className="p-10 rounded-2xl border border-white/[0.08] bg-white/[0.02]">
                <h2 className="text-2xl font-bold text-white mb-4">
                  Ready to stop losing billable time?
                </h2>
                <p className="text-muted-foreground mb-8">
                  Join leading agencies using Axiode to automate time tracking. No credit card required.
                </p>
                <Link
                  href="/signup"
                  className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-8 text-sm font-bold text-black transition-all hover:bg-white/90"
                >
                  Start your 7-day free trial
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 text-left max-w-3xl mx-auto">
              {VIDEOS.map((video) => (
                <Link 
                  key={video.id} 
                  href={`/demo?v=${video.id}`} 
                  className="group flex items-center justify-between p-6 rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.15] transition-all"
                >
                  <div>
                    <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors">
                      {video.title}
                    </h3>
                    <p className="text-muted-foreground mt-2">
                      {video.description}
                    </p>
                  </div>
                  <div className="flex-shrink-0 ml-6 h-12 w-12 rounded-full border border-white/10 flex items-center justify-center bg-white/[0.02] group-hover:bg-white group-hover:text-black text-white transition-all">
                    <svg className="w-5 h-5 ml-1" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z"/>
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
