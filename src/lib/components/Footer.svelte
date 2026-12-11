<script>
  import Logo from './Logo.svelte';
  import Tooltip from './Tooltip.svelte';
</script>

<footer class="w-full bg-gradient-to-b from-tile-500 to-tile-400 border-t-2 border-tile-600 mt-auto relative z-0 shadow-2xl">
  <div class="max-w-7xl mx-auto px-6 py-12">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
      <div class="space-y-4">
        <h2 class="text-text-100 font-semibold text-lg mb-3 tracking-wide">Parallel Arabic</h2>
        <p class="text-text-300 text-sm leading-relaxed max-w-xs">
          Open source language learning platform for Arabic and her dialects.
        </p>
        <div class="flex flex-wrap items-center gap-4">
        <a href="https://www.instagram.com/parallel_arabic/" target="_blank" rel="noopener" class="inline-flex items-center gap-2 text-text-300 text-sm hover:text-text-100 transition-colors duration-200">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
          </svg>
          Instagram
        </a>
        <a href="https://www.youtube.com/@parallel_arabic" target="_blank" rel="noopener" class="inline-flex items-center gap-2 text-text-300 text-sm hover:text-text-100 transition-colors duration-200">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="5" width="20" height="14" rx="4" />
            <path d="M10 9l5 3-5 3z" fill="currentColor" />
          </svg>
          YouTube
        </a>
        </div>
        <a href="https://startupfa.me/s/parallel-arabic?utm_source=www.parallel-arabic.com" target="_blank" rel="noopener" class="inline-block">
          <img src="https://startupfa.me/badges/featured-badge-small.webp" alt="Parallel Arabic - Featured on Startup Fame" width="224" height="36" loading="lazy" />
        </a>
      </div>

      <div class="space-y-4">
        <h3 class="text-text-100 font-semibold text-base mb-3 tracking-wide">Navigation</h3>
        <ul class="space-y-2 text-text-300 text-sm">
          <li><a href="/" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Home</a></li>
          <li><a href="/about" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">About</a></li>
          <li><a href="/features" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Features</a></li>
          <li><a href="/blog" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Blog</a></li>
          <li><a href="/pricing" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Pricing</a></li>
          <li><a href="/mobile-app" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Mobile App</a></li>
        </ul>
      </div>

      <div class="space-y-4">
        <h3 class="text-text-100 font-semibold text-base mb-3 tracking-wide">Resources</h3>
        <ul class="space-y-2 text-text-300 text-sm">
<li><a href="/egyptian-arabic/vocabulary" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Egyptian Arabic Vocabulary</a></li>
          <li><a href="/egyptian-arabic/pronunciation" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Egyptian Arabic Pronunciation</a></li>
          <li><a href="/egyptian-arabic/beginners" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Egyptian Arabic for Beginners</a></li>
          <li><a href="/anki-decks" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Anki Decks</a></li>
          <li><a href="/support" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Support</a></li>
          <li><a href="/faq" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">FAQ</a></li>
          <li><a href="https://github.com/selmetwa/parallel-arabic" target="_blank" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Source Code</a></li>
          <li><a href="/keyboard" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Virtual Keyboard</a></li>
          <li><a href="/sitemap.xml" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Sitemap</a></li>
          <li><a href="/privacy" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Privacy Policy</a></li>
          <li><a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Terms of Use</a></li>
        </ul>
      </div>
      <div class="space-y-4">
        <h3 class="text-text-100 font-semibold text-base mb-3 tracking-wide">Experimental</h3>
        <ul class="space-y-2 text-text-300 text-sm">
          <li><a href="/videos" class="hover:text-text-100 transition-all duration-200 hover:translate-x-1 inline-block">Videos</a></li>
        </ul>
      </div>
    </div>

    <div class="pt-8 border-t-2 border-tile-600">
      <div class="text-text-300 text-sm text-center">
        Made with <Tooltip text="Love">
          {#snippet children()}
            <span class="cursor-help hover:scale-110 inline-block transition-transform duration-200">حُبّ</span>
          {/snippet}
        </Tooltip> by <a href="https://arabic-for-nerds.com/interviews/9273-roots/interview-sherif-elmetwally/" target="_blank" class="hover:text-text-100 font-medium transition-colors duration-200">Sherif Elmetwally</a>
      </div>
    </div>
  </div>
</footer>