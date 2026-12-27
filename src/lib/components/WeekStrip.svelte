<script lang="ts">
  import Tooltip from './Tooltip.svelte';

  interface Props {
    weekActivityDates: number[];
    weekStartTimestamp: number;
  }

  let { weekActivityDates, weekStartTimestamp }: Props = $props();

  // Mon–Sun order, matching weekStartTimestamp which is always Monday midnight UTC.
  // arabicNum: the Arabic weekday names count from Sunday ("the second" is Monday),
  // so most days get their number; Friday and Saturday aren't numbers, so they get
  // their first letter. The English name sits under every circle so the row reads at a glance.
  const ARABIC_DAYS = [
    { arabic: 'الإثنين',   transliteration: 'al-ithnayn',     short: 'Mon', arabicNum: '٢' },
    { arabic: 'الثلاثاء', transliteration: 'ath-thalāthāʾ', short: 'Tue', arabicNum: '٣' },
    { arabic: 'الأربعاء', transliteration: 'al-arbiʿāʾ',     short: 'Wed', arabicNum: '٤' },
    { arabic: 'الخميس',   transliteration: 'al-khamīs',       short: 'Thu', arabicNum: '٥' },
    { arabic: 'الجمعة',   transliteration: 'al-jumuʿa',       short: 'Fri', arabicNum: 'ج' },
    { arabic: 'السبت',    transliteration: 'as-sabt',          short: 'Sat', arabicNum: 'س' },
    { arabic: 'الأحد',    transliteration: 'al-aḥad',          short: 'Sun', arabicNum: '١' },
  ];

  const days = $derived.by(() => {
    const todayDate = new Date();
    const todayMidnight = Date.UTC(
      todayDate.getUTCFullYear(),
      todayDate.getUTCMonth(),
      todayDate.getUTCDate()
    );
    const activeSet = new Set(weekActivityDates);
    return ARABIC_DAYS.map((info, i) => {
      const ts = weekStartTimestamp + i * 86400000;
      return {
        ...info,
        isToday: ts === todayMidnight,
        hasActivity: activeSet.has(ts),
      };
    });
  });
</script>

<ol class="grid grid-cols-7 gap-1 rounded-2xl bg-tile-300 px-2 py-3 sm:px-4" aria-label="This week">
  {#each days as day (day.short)}
    <li class="flex justify-center">
      <Tooltip text="{day.arabic} · {day.transliteration} · {day.short}" position="bottom">
        <div class="flex cursor-default flex-col items-center gap-1">
          <div
            class="flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200
              {day.hasActivity
                ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-md'
                : 'bg-tile-400 border border-tile-500'}
              {day.isToday ? 'ring-2 ring-offset-2 ring-offset-tile-300 ring-amber-400' : ''}"
          >
            {#if day.hasActivity}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="text-white" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>
            {:else}
              <span
                class="select-none text-base font-bold leading-none text-text-200"
                style="font-family: 'Amiri', 'Noto Sans Arabic', serif;"
                aria-hidden="true"
              >{day.arabicNum}</span>
            {/if}
          </div>
          <span class="text-xs {day.isToday ? 'font-bold text-text-300' : 'font-semibold text-text-200'}">
            {day.isToday ? 'Today' : day.short}
          </span>
          <span class="sr-only">{day.hasActivity ? 'studied' : 'not studied'}</span>
        </div>
      </Tooltip>
    </li>
  {/each}
</ol>
