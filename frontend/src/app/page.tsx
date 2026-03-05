import Link from 'next/link';
import { ArrowRight, Upload, Sparkles, Download, Scissors } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-950 dark:to-gray-900">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm dark:bg-gray-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
              <Scissors className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold">AutoClip</span>
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/pricing" className="text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100">
              Pricing
            </Link>
            <Link href="/login" className="btn-ghost text-sm">
              Log in
            </Link>
            <Link href="/register" className="btn-primary text-sm">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 py-24 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary-100 px-4 py-1.5 text-sm font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-400">
          <Sparkles className="h-4 w-4" />
          AI-Powered Captions
        </div>
        <h1 className="mb-6 text-5xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-6xl">
          Clip videos for social media
          <br />
          <span className="text-primary-600">in seconds</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg text-gray-600 dark:text-gray-400">
          Import any video, trim the best moments, add auto-captions, and export
          in perfect formats for TikTok, Reels, and YouTube Shorts.
        </p>
        <div className="flex justify-center gap-4">
          <Link href="/register" className="btn-primary flex items-center gap-2 px-6 py-3 text-base">
            Start clipping free
            <ArrowRight className="h-5 w-5" />
          </Link>
          <Link href="#demo" className="btn-secondary px-6 py-3 text-base">
            Watch demo
          </Link>
        </div>
      </section>

      {/* Features Grid */}
      <section className="mx-auto max-w-7xl px-4 py-24">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold text-gray-900 dark:text-white">
            Everything you need to create viral clips
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Simple tools, powerful results.
          </p>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          <FeatureCard
            icon={<Upload className="h-6 w-6" />}
            title="Upload or Import"
            description="Upload videos directly or paste a YouTube/TikTok URL. We handle the rest."
          />
          <FeatureCard
            icon={<Sparkles className="h-6 w-6" />}
            title="Auto Captions"
            description="AI-powered speech-to-text with word-by-word highlighting. Edit and style easily."
          />
          <FeatureCard
            icon={<Download className="h-6 w-6" />}
            title="Export Anywhere"
            description="Download in 9:16, 1:1, or 16:9. Perfect for TikTok, Reels, and Shorts."
          />
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-primary-600 py-24">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <h2 className="mb-4 text-3xl font-bold text-white">
            Ready to create your first clip?
          </h2>
          <p className="mb-8 text-lg text-primary-100">
            Join thousands of creators making viral content with AutoClip.
          </p>
          <Link href="/register" className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-medium text-primary-600 hover:bg-gray-100">
            Get started for free
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-white py-12 dark:bg-gray-950">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
                <Scissors className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold">AutoClip</span>
            </div>
            <div className="flex gap-6 text-sm text-gray-600 dark:text-gray-400">
              <Link href="/terms" className="hover:text-gray-900 dark:hover:text-gray-100">Terms</Link>
              <Link href="/privacy" className="hover:text-gray-900 dark:hover:text-gray-100">Privacy</Link>
              <Link href="/contact" className="hover:text-gray-900 dark:hover:text-gray-100">Contact</Link>
            </div>
            <p className="text-sm text-gray-500">
              © 2026 AutoClip. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-2xl border bg-white p-8 shadow-sm transition-shadow hover:shadow-md dark:bg-gray-900">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100 text-primary-600 dark:bg-primary-900/30">
        {icon}
      </div>
      <h3 className="mb-2 text-xl font-semibold text-gray-900 dark:text-white">{title}</h3>
      <p className="text-gray-600 dark:text-gray-400">{description}</p>
    </div>
  );
}
