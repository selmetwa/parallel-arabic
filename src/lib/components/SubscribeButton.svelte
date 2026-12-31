<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import { onMount } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import { RevenueCatService, type StorePlans } from '$lib/services/revenuecat.service';
  import { PLANS, type PlanId } from '$lib/constants/pricing';
  import { trackEvent } from '$lib/analytics';

  type Props = {
    label?: string;
    className?: string;
    nativeClass?: string;
    /** 'cards' shows the plans as two large rows (the paywall popup); 'toggle' is the compact switch. */
    planLayout?: 'toggle' | 'cards';
    /** Where the paywall opened from; recorded when checkout starts. */
    source?: string;
    /** Web only: start checkout in place (embedded Stripe form) instead of posting to ?/subscribe. */
    onCheckout?: (plan: PlanId) => void | Promise<void>;
    /** iOS only: where to go after a new Apple purchase is saved, instead of reloading this page. */
    afterPurchaseHref?: string;
    /** No monthly plan to choose. Annual is already the selected one. In the app, monthly still shows if Apple has no annual plan to sell. */
    annualOnly?: boolean;
  }

  let {
    label = 'Subscribe Now',
    className = '',
    nativeClass = '',
    planLayout = 'toggle',
    source,
    onCheckout,
    afterPurchaseHref,
    annualOnly = false
  }: Props = $props();

  function trackCheckout() {
    if (source) trackEvent('paywall_checkout_started', { source, plan, native: !!isNative });
  }

  function handleWebSubmit(event: SubmitEvent) {
    trackCheckout();
    if (!onCheckout) return;
    event.preventDefault();
    onCheckout(plan);
  }

  let isNative = $state<boolean | null>(null);

  // Trial copy is web-only: offering a Stripe trial inside the iOS app would
  // be an external purchase. isNative stays null until mount, so the WebView
  // never flashes trial wording.
  const showTrial = $derived(isNative === false && page.data.trialEligible === true);

  let plan = $state<PlanId>('annual');

  // Native only: Apple's plans with StoreKit prices. Until they load, or if
  // they fail to, the native branch renders today's single button. Raw, so the
  // package handed to the Capacitor bridge is a plain object, not a proxy.
  let storePlans = $state.raw<StorePlans | null>(null);
  const nativePeriod = $derived(plan === 'annual' && storePlans?.annual ? 'year' : 'month');
  const nativePlan = $derived(
    storePlans && (nativePeriod === 'year' ? storePlans.annual : storePlans.monthly)
  );

  let isPurchasing = $state(false);
  let isRestoring = $state(false);
  let purchaseError = $state<string | null>(null);
  let purchaseSuccess = $state<string | null>(null);

  onMount(() => {
    isNative = !!(window as any).Capacitor?.isNativePlatform?.();
    const userId = page.data.purchasesUserId;
    if (isNative && userId) {
      RevenueCatService.getPlans(userId).then((plans) => (storePlans = plans));
    }
  });

  /**
   * Saves an active entitlement to our DB and reloads. Returns false, with
   * purchaseError set, when the save didn't go through.
   */
  async function saveAppleEntitlement(customerInfo: unknown, nextHref?: string): Promise<boolean> {
    const verifyRes = await fetch('/api/verify-apple-purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerInfo })
    });
    const verifyData = await verifyRes.json().catch(() => ({}));

    if (!verifyRes.ok) {
      purchaseError =
        verifyData?.error ||
        'Payment succeeded but we could not save your subscription. Please contact support.';
      console.error('[SubscribeButton] verify failed:', verifyRes.status, verifyData);
      return false;
    }

    if (verifyData?.active === false) {
      purchaseError =
        'Payment succeeded but your subscription has not propagated yet. It should activate within a minute — refresh the page.';
      return false;
    }

    purchaseSuccess = 'Subscription activated. Enjoy Parallel Arabic Premium!';
    RevenueCatService.clearPlans();

    // Force a full page reload to guarantee every loader and cached component
    // sees the new is_subscriber state. invalidateAll() alone is not enough
    // inside the Capacitor WebView where users cannot pull-to-refresh.
    await invalidateAll();
    setTimeout(() => {
      if (nextHref) window.location.assign(nextHref);
      else window.location.reload();
    }, 1200);
    return true;
  }

  async function handleRestore() {
    isRestoring = true;
    purchaseError = null;
    purchaseSuccess = null;
    try {
      const userId = page.data.purchasesUserId;
      if (!userId) {
        purchaseError = 'Please sign in before restoring purchases.';
        return;
      }
      await RevenueCatService.initialize(userId);
      const customerInfo = await RevenueCatService.restorePurchases();
      if (!RevenueCatService.isEntitlementActive(customerInfo)) {
        purchaseError = 'No active subscription found for this Apple ID.';
        return;
      }
      await saveAppleEntitlement(customerInfo);
    } catch (err: any) {
      purchaseError = err?.message || 'Restore failed. Please try again.';
      console.error('Apple restore failed:', err);
    } finally {
      isRestoring = false;
    }
  }

  async function handleApplePurchase() {
    trackCheckout();
    isPurchasing = true;
    purchaseError = null;
    purchaseSuccess = null;
    try {
      const userId = page.data.purchasesUserId;
      if (!userId) {
        purchaseError = 'Please sign in before subscribing.';
        return;
      }

      let applePlan = nativePlan;
      if (!applePlan) {
        const plans = await RevenueCatService.getPlans(userId);
        applePlan = (annualOnly && plans?.annual) || (plans?.monthly ?? null);
      }
      const pkg = applePlan?.pkg;
      if (!pkg) {
        purchaseError = 'No subscription products available. Please try again later.';
        return;
      }

      const customerInfo = await RevenueCatService.purchasePackage(pkg);

      if (!RevenueCatService.isEntitlementActive(customerInfo)) {
        purchaseError = 'Payment succeeded but the subscription is not yet active. Please contact support if this persists.';
        return;
      }

      await saveAppleEntitlement(customerInfo, afterPurchaseHref);
    } catch (err: any) {
      const code = err?.code ?? err?.errorCode;
      const userCancelled =
        code === 'PURCHASE_CANCELLED' ||
        code === 1 ||
        err?.userCancelled === true ||
        /cancel/i.test(String(err?.message ?? ''));
      if (!userCancelled) {
        purchaseError = err?.message || 'Purchase failed. Please try again.';
        console.error('Apple purchase failed:', err);
      }
    } finally {
      isPurchasing = false;
    }
  }
</script>

{#snippet planToggle(sublabel: (id: PlanId) => string)}
  <div role="radiogroup" aria-label="Billing period" class="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-tile-600 bg-tile-300 p-1">
    {#each ['monthly', 'annual'] as const as id (id)}
      <label
        class="flex cursor-pointer flex-col items-center rounded-md px-2 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tile-600 {plan === id
          ? 'bg-tile-500 text-text-300 font-semibold shadow-sm'
          : 'text-text-200 hover:text-text-300'}"
      >
        <input type="radio" name="plan" value={id} bind:group={plan} class="sr-only" />
        <span>{PLANS[id].label}</span>
        <span class="text-xs font-normal">{sublabel(id)}</span>
      </label>
    {/each}
  </div>
{/snippet}

<!-- Each plan as a large row: name and detail on the left, price on the right. -->
{#snippet planCards(rows: Record<PlanId, { detail: string; price: string; badge?: string }>)}
  <div role="radiogroup" aria-label="Billing period" class="mb-3 flex flex-col gap-2">
    {#each ['annual', 'monthly'] as const as id (id)}
      <label
        class="relative flex min-h-[3.75rem] cursor-pointer items-center gap-3 rounded-2xl border-2 px-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tile-600 {plan === id
          ? 'border-text-300 bg-tile-300'
          : 'border-tile-600 bg-tile-400 hover:border-tile-500'}"
      >
        <input type="radio" name="plan" value={id} bind:group={plan} class="sr-only" />
        <span
          aria-hidden="true"
          class="h-5 w-5 shrink-0 rounded-full {plan === id ? 'border-[6px] border-text-300' : 'border-2 border-tile-600'}"
        ></span>
        <span class="flex min-w-0 flex-1 flex-col text-left">
          <span class="text-[0.95rem] font-semibold text-text-300">{PLANS[id].label}</span>
          <span class="text-xs text-text-200">{rows[id].detail}</span>
        </span>
        <span class="flex flex-col items-end">
          <span class="text-base font-bold text-text-300">{rows[id].price}</span>
          {#if rows[id].badge}<span class="text-[0.7rem] font-bold text-emerald-700">{rows[id].badge}</span>{/if}
        </span>
      </label>
    {/each}
  </div>
{/snippet}

{#if purchaseError}
  <p class="text-red-400 text-sm mb-2 text-center">{purchaseError}</p>
{/if}
{#if purchaseSuccess}
  <p class="text-green-400 text-sm mb-2 text-center">{purchaseSuccess}</p>
{/if}

{#if isNative === null}
  <Button type="button" disabled={true} className={className}>
    Loading…
  </Button>
{:else if isNative}
  <!-- Apple prices and trial only. Never Stripe prices or PLANS copy (App Store 3.1.1). -->
  {#if annualOnly}
    <!-- One plan, so nothing to choose. -->
  {:else if storePlans?.annual && planLayout === 'cards'}
    {@render planCards({
      annual: {
        detail: `${storePlans.annual.priceString} billed yearly`,
        price: storePlans.annual.pricePerMonthString
          ? `${storePlans.annual.pricePerMonthString}/mo`
          : `${storePlans.annual.priceString}/yr`
      },
      monthly: { detail: 'Cancel any time', price: `${storePlans.monthly.priceString}/mo` }
    })}
  {:else if storePlans?.annual}
    {@render planToggle((id) =>
      id === 'annual'
        ? storePlans!.annual!.pricePerMonthString
          ? `${storePlans!.annual!.pricePerMonthString}/mo`
          : `${storePlans!.annual!.priceString}/yr`
        : `${storePlans!.monthly.priceString}/mo`
    )}
  {/if}
  <Button
    type="button"
    onClick={handleApplePurchase}
    disabled={isPurchasing || isRestoring}
    className={className}
  >
    {isPurchasing ? 'Loading...' : nativePlan?.trialDays ? `Start ${nativePlan.trialDays}-day free trial` : label}
  </Button>
  {#if nativePlan}
    <p class="mt-2 text-xs text-text-200 text-center">
      {nativePlan.trialDays
        ? `Free for ${nativePlan.trialDays} days, then ${nativePlan.priceString}/${nativePeriod}.`
        : `${nativePlan.priceString}/${nativePeriod}.`}
      Cancel anytime in Settings.
    </p>
  {/if}
  <button
    type="button"
    onclick={handleRestore}
    disabled={isPurchasing || isRestoring}
    class="mt-2 block w-full text-center text-xs text-text-200 underline hover:text-text-300 disabled:opacity-50"
  >
    {isRestoring ? 'Restoring…' : 'Restore purchases'}
  </button>
{:else}
  <form method="POST" action="/?/subscribe" onsubmit={handleWebSubmit}>
    {#if annualOnly}
      <input type="hidden" name="plan" value="annual" />
    {:else if planLayout === 'cards'}
      {@render planCards({
        annual: { detail: `${PLANS.annual.price.replace('/year', '')} billed yearly`, price: PLANS.annual.perMonth, badge: PLANS.annual.savings },
        monthly: { detail: 'Cancel any time', price: PLANS.monthly.price.replace('/month', '/mo') }
      })}
    {:else}
      {@render planToggle((id) =>
        id === 'annual' ? `${PLANS.annual.perMonth} · ${PLANS.annual.savings}` : PLANS.monthly.price
      )}
    {/if}
    <Button type="submit" className={className}>
      {showTrial ? 'Start 7-day free trial' : label}
    </Button>
    <p class="mt-2 text-xs text-text-200 text-center">
      {showTrial ? `$0 today, then ${PLANS[plan].price} after 7 days.` : `${PLANS[plan].price}.`} Cancel anytime.
    </p>
  </form>
{/if}
