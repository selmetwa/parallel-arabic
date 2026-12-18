<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { fly, fade } from 'svelte/transition';
  import { resolve } from '$app/paths';
  import type { Pathname } from '$app/types';
  import { getNavSections, activeNavHref, sectionHasHref, LIBRARY_OPEN_KEY, type NavSection } from '$lib/constants/nav';
  import { trackEvent } from '$lib/analytics';
  import QuestTracker from './QuestTracker.svelte';

  interface Props {
    isOpen: boolean;
    onClose: () => void;
    session: any;
    handleOpenDrawer?: () => void;
    targetDialect?: string | null;
  }

  let { isOpen, onClose, session, handleOpenDrawer, targetDialect }: Props = $props();

  const navSections = $derived(getNavSections(session, targetDialect || 'egyptian-arabic'));

  const activeHref = $derived(activeNavHref(navSections, $page.url.pathname));

  // Shares the sidebar's remembered Library state; opens by itself on one of its pages.
  let libraryOpen = $state(false);
  onMount(() => {
    try {
      libraryOpen = localStorage.getItem(LIBRARY_OPEN_KEY) === 'true';
    } catch {
      // Storage blocked: stay closed.
    }
  });

  // Arriving on one of Library's pages opens it; the learner can still close it.
  afterNavigate(() => {
    if (navSections.some((s) => s.collapsible && sectionHasHref(s, activeHref))) libraryOpen = true;
  });

  function sectionOpen(section: NavSection): boolean {
    return !section.collapsible || libraryOpen;
  }

  function toggleLibrary() {
    libraryOpen = !libraryOpen;
    try {
      localStorage.setItem(LIBRARY_OPEN_KEY, String(libraryOpen));
    } catch {
      // Storage blocked: the choice lasts this visit only.
    }
    trackEvent('nav_library_toggled', { open: libraryOpen });
  }

  function navigate(label: string, group: string) {
    trackEvent('nav_item_clicked', { label, group });
    onClose();
  }

  function handleThemeClick() {
    onClose();
    handleOpenDrawer?.();
  }
</script>

{#if isOpen}
  <!-- Backdrop -->
  <button
    type="button"
    aria-label="Close menu"
    class="fixed inset-0 z-[60] bg-black/40 lg:hidden"
    transition:fade={{ duration: 200 }}
    onclick={onClose}
  ></button>

  <!-- Slide-in panel -->
  <aside
    class="fixed left-0 top-0 bottom-0 z-[70] flex w-72 max-w-[85vw] flex-col bg-gradient-to-b from-tile-300 via-tile-300 to-tile-200 border-r border-tile-500 shadow-2xl lg:hidden"
    transition:fly={{ x: -288, duration: 250 }}
  >
    <!-- Header -->
    <div class="flex items-center gap-2 px-4 pt-5 pb-4">
      <a href="/" onclick={onClose} class="group flex min-w-0 flex-1 items-center gap-2.5">
        <span class="truncate text-lg font-bold tracking-tight text-text-300 transition-colors duration-200 group-hover:text-brand">
          Home
        </span>
      </a>
      <button
        type="button"
        onclick={onClose}
        class="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg text-text-200 transition-all duration-200 hover:bg-tile-400 hover:text-text-300 active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-300"
        aria-label="Close menu"
        title="Close menu"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
        </svg>
      </button>
    </div>

    <div class="mx-4 h-px bg-tile-500/70"></div>

    <!-- Scrollable navigation -->
    <nav class="flex-1 overflow-y-auto px-3 py-4">
      {#if session}
        <div class="mb-4 px-1 empty:hidden">
          <QuestTracker onNavigate={onClose} />
        </div>
      {/if}
      {#each navSections as section (section.title)}
        {@const open = sectionOpen(section)}
        <div class="mb-3">
          {#if section.collapsible}
            <button
              type="button"
              onclick={toggleLibrary}
              aria-expanded={open}
              class="group flex w-full items-center gap-3 rounded-lg py-2 pl-4 pr-3 text-text-200 transition-all duration-200 hover:bg-tile-400 hover:text-text-300 focus-visible:outline focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-text-300"
            >
              <span class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md text-[15px] leading-none group-hover:bg-tile-300" aria-hidden="true">🗃️</span>
              <span class="flex-1 text-left text-sm font-medium">{section.title}</span>
              <svg class="h-3 w-3 transition-transform duration-300 {open ? 'rotate-0' : '-rotate-90'}" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path>
              </svg>
            </button>
          {/if}

          {#if open}
            <div class="flex flex-col gap-0.5 {section.collapsible ? 'mt-1 pl-2' : ''}">
              {#each section.groups as group, gi (group.title ?? gi)}
                {#if group.title}
                  <p class="px-4 pb-1 pt-2 text-xs font-semibold text-text-200">{group.title}</p>
                {/if}
                {#each group.items as item (item.href)}
                  {@const active = item.href === activeHref}
                  <a
                    href={resolve(item.href as Pathname)}
                    onclick={() => navigate(item.label, group.title ?? section.title)}
                    aria-current={active ? 'page' : undefined}
                    class="group relative flex items-center gap-3 rounded-lg py-2 pl-4 pr-3 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-text-300 {active
                      ? 'bg-tile-400 font-semibold text-text-300 shadow-sm'
                      : 'text-text-200 hover:bg-tile-400 hover:text-text-300'}"
                  >
                    <!-- Active indicator pill -->
                    <span
                      aria-hidden="true"
                      class="absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-brand transition-all duration-300 ease-out {active ? 'h-6 opacity-100' : 'h-0 opacity-0'}"
                    ></span>

                    <span
                      class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md text-[15px] leading-none transition-all duration-200 {active
                        ? 'scale-105 bg-tile-200 shadow-sm'
                        : 'bg-transparent group-hover:bg-tile-300'}"
                    >
                      {item.icon}
                    </span>
                    <span class="text-sm">{item.label}</span>
                  </a>
                {/each}
              {/each}
            </div>
          {/if}
        </div>
      {/each}
    </nav>

    <!-- Theme Toggle -->
    {#if handleOpenDrawer}
      <div class="border-t border-tile-500 p-3">
        <button
          type="button"
          onclick={handleThemeClick}
          class="group flex w-full items-center gap-3 rounded-lg py-2 pl-4 pr-3 text-text-200 transition-all duration-200 hover:bg-tile-400 hover:text-text-300 focus-visible:outline focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-text-300"
        >
          <span class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md text-[15px] leading-none transition-all duration-200 group-hover:bg-tile-300">
            🎨
          </span>
          <span class="text-sm font-medium">Theme</span>
        </button>
      </div>
    {/if}
  </aside>
{/if}

<style>
  aside {
    scrollbar-width: thin;
    scrollbar-color: var(--tile6) transparent;
  }

  nav::-webkit-scrollbar {
    width: 6px;
  }

  nav::-webkit-scrollbar-track {
    background: transparent;
  }

  nav::-webkit-scrollbar-thumb {
    background: var(--tile5);
    border-radius: 3px;
  }

  nav::-webkit-scrollbar-thumb:hover {
    background: var(--tile6);
  }
</style>
