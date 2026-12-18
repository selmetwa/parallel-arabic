<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { sidebarCollapsed } from '$lib/store/store';
	import { getNavSections, activeNavHref, sectionHasHref, LIBRARY_OPEN_KEY, type NavSection } from '$lib/constants/nav';
	import { trackEvent } from '$lib/analytics';
	import DialectSwitcher from './DialectSwitcher.svelte';
	import StreakBadge from './StreakBadge.svelte';
	import QuestTracker from './QuestTracker.svelte';
	import type { LiveStreak } from '$lib/helpers/streak';

	interface Props {
		session: any;
		handleOpenDrawer?: () => void;
		targetDialect?: string | null;
		streak?: LiveStreak | null;
	}

	let { session, handleOpenDrawer, targetDialect, streak = null }: Props = $props();

	const learningDialect = $derived(targetDialect || 'egyptian-arabic');

	// Load collapsed state from localStorage on mount
	onMount(() => {
		if (typeof window !== 'undefined') {
			const saved = localStorage.getItem('sidebar-collapsed');
			if (saved === 'true') {
				sidebarCollapsed.set(true);
			}
		}
	});

	// Sync localStorage with store changes
	$effect(() => {
		const unsubscribe = sidebarCollapsed.subscribe((value) => {
			if (typeof window !== 'undefined') {
				localStorage.setItem('sidebar-collapsed', value.toString());
			}
		});
		return unsubscribe;
	});

	function toggleSidebar() {
		sidebarCollapsed.update((collapsed) => !collapsed);
	}

	const navSections = $derived(getNavSections(session, learningDialect));

	// Library starts closed and remembers what the learner last chose; it opens
	// by itself on one of its own pages.
	let libraryOpen = $state(false);
	onMount(() => {
		try {
			libraryOpen = localStorage.getItem(LIBRARY_OPEN_KEY) === 'true';
		} catch {
			// Storage blocked: stay closed.
		}
	});

	const activeHref = $derived(activeNavHref(navSections, $page.url.pathname));

	// Arriving on one of Library's pages opens it; the learner can still close it.
	afterNavigate(() => {
		if (navSections.some((s) => s.collapsible && sectionHasHref(s, activeHref))) libraryOpen = true;
	});

	function isOpen(section: NavSection): boolean {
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
</script>

<aside
	class="fixed bottom-0 left-0 top-0 z-40 hidden flex-col overflow-hidden border-r border-tile-500 bg-gradient-to-b from-tile-300 via-tile-300 to-tile-200 transition-all duration-300 lg:flex {$sidebarCollapsed
		? 'w-0 opacity-0'
		: 'w-64 opacity-100'}"
>
	<div class="flex h-full flex-col {$sidebarCollapsed ? 'hidden' : ''}">
		<!-- Header -->
		<div class="flex items-center gap-2 px-4 pb-4 pt-5">
			<a href="/" class="group flex min-w-0 flex-1 items-center gap-2.5">
				<span
					class="truncate text-lg font-bold tracking-tight text-text-300 transition-colors duration-200 group-hover:text-brand"
				>
					Home
				</span>
			</a>
			{#if session}
				<StreakBadge {streak} />
			{/if}
			<button
				type="button"
				onclick={toggleSidebar}
				class="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg text-text-200 transition-all duration-200 hover:bg-tile-400 hover:text-text-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-300 active:scale-90"
				aria-label="Collapse sidebar"
				title="Collapse sidebar"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
					></path>
				</svg>
			</button>
		</div>

		{#if session}
			<div class="px-4 pb-4">
				<DialectSwitcher dialect={learningDialect} showLabel align="left" />
			</div>
			<div class="px-4 pb-4 empty:hidden">
				<QuestTracker />
			</div>
		{/if}

		<div class="bg-tile-500/70 mx-4 h-px"></div>

		<!-- Scrollable navigation -->
		<nav class="flex-1 overflow-y-auto px-3 py-4">
			{#each navSections as section, si (section.title)}
				{@const open = isOpen(section)}
				<div class="mb-4">
					{#if section.collapsible}
						<button
							type="button"
							onclick={toggleLibrary}
							aria-expanded={open}
							class="group flex w-full items-center gap-3 rounded-xl py-2 pl-4 pr-3 text-sm font-medium text-text-200 transition-all duration-200 hover:bg-tile-400 hover:text-text-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-text-300 focus-visible:[outline-offset:-2px]"
						>
							<span class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg text-[15px] leading-none group-hover:bg-tile-300" aria-hidden="true">🗃️</span>
							<span class="flex-1 text-left">{section.title}</span>
							<svg
								class="h-3 w-3 transition-transform duration-300 ease-out {open ? 'rotate-0' : '-rotate-90'}"
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path>
							</svg>
						</button>
					{/if}

					{#if open}
						<div class="flex flex-col gap-0.5 {section.collapsible ? 'mt-1 pl-2' : ''}">
							{#each section.groups as group, gi (group.title ?? gi)}
								{#if group.title}
									<p class="text-text-200/80 px-4 pb-1 pt-2 text-xs font-semibold">{group.title}</p>
								{/if}
								{#each group.items as item, ii (item.href)}
									{@const active = item.href === activeHref}
									<a
										href={resolve(item.href as Pathname)}
										aria-current={active ? 'page' : undefined}
										onclick={() => trackEvent('nav_item_clicked', { label: item.label, group: group.title ?? section.title })}
										style="animation-delay: {si * 70 + ii * 35}ms"
										class="nav-reveal group relative flex items-center gap-3 rounded-xl py-2 pl-4 pr-3 text-sm font-medium transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-text-300 focus-visible:[outline-offset:-2px] motion-reduce:transform-none {active
											? 'nav-active font-semibold text-text-300'
											: 'text-text-200 hover:translate-x-0.5 hover:bg-tile-400 hover:text-text-300'}"
									>
										<!-- Active indicator pill -->
										<span
											aria-hidden="true"
											class="absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-brand transition-all duration-300 ease-out {active
												? 'h-6 opacity-100'
												: 'h-0 opacity-0'}"
										></span>

										<span
											class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg text-[15px] leading-none transition-all duration-200 {active
												? 'nav-active-icon'
												: 'bg-transparent group-hover:bg-tile-300'}"
										>
											{item.icon}
										</span>
										<span>{item.label}</span>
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
					onclick={handleOpenDrawer}
					class="group flex w-full items-center gap-3 rounded-xl py-2 pl-4 pr-3 text-sm font-medium text-text-200 transition-all duration-200 hover:translate-x-0.5 hover:bg-tile-400 hover:text-text-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-text-300 focus-visible:[outline-offset:-2px]"
				>
					<span
						class="grid h-7 w-7 flex-shrink-0 place-items-center rounded-lg text-[15px] leading-none transition-all duration-200 group-hover:bg-tile-300"
					>
						🎨
					</span>
					<span>Theme</span>
				</button>
			</div>
		{/if}
	</div>
</aside>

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

	/* Active row: a brand wash rather than a flat grey block, so it reads as
     "you are here" in the same colour as the indicator pill. */
	.nav-active {
		background: color-mix(in srgb, var(--brand) 14%, transparent);
	}

	.nav-active-icon {
		background: color-mix(in srgb, var(--brand) 20%, transparent);
		transform: scale(1.04);
	}

	@keyframes nav-reveal {
		from {
			opacity: 0;
			transform: translateX(-8px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	.nav-reveal {
		animation: nav-reveal 0.35s ease both;
	}

	@media (prefers-reduced-motion: reduce) {
		.nav-reveal {
			animation: none;
		}
	}
</style>
