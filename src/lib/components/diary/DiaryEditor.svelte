<script lang="ts">
	import { onMount } from 'svelte';
	import {
		arabicForKey,
		chipify,
		hasLatin,
		parseEntry,
		serializeEntry,
		writtenInArabic,
		type Segment
	} from '$lib/helpers/diary-text';

	/**
	 * The Daily Diary editor: Arabic right to left, with each run of English shown as a
	 * left-to-right chip, so the two directions never fight over spaces and punctuation.
	 *
	 * The DOM is kept flat (text nodes, chips, and one end marker). Whenever a word is
	 * finished, it is read back as segments, chipified, and re-rendered, and the cursor is
	 * put back at the same character offset (chipify keeps every character).
	 * The value is the entry text with English in [brackets].
	 */
	type Props = {
		/** The saved entry to start from (read once). */
		initial: string;
		/** Physical keys type Arabic (standard layout), and the device keyboard stays down. */
		arabicKeys: boolean;
		disabled?: boolean;
		placeholder?: string;
		onchange: (value: string) => void;
	};
	let { initial, arabicKeys, disabled = false, placeholder = '', onchange }: Props = $props();

	let editor: HTMLDivElement;
	let empty = $state(true);
	/** Mostly Arabic script: right to left, and Latin words become chips. Franco: left to right, plain. */
	let arabicScript = $state(true);
	/** The last cursor position inside the editor, for typing from the on-screen keys. */
	let saved: Range | null = null;

	const isChip = (n: Node | null): n is HTMLElement => n instanceof HTMLElement && n.dataset.chip !== undefined;
	const isEndMarker = (n: Node) => n instanceof HTMLElement && n.dataset.end !== undefined;

	function makeChip(text: string) {
		const el = document.createElement('span');
		el.dataset.chip = '';
		el.className = 'chip';
		el.contentEditable = 'false';
		el.dir = 'ltr';
		el.title = 'Tap to edit';
		el.textContent = text;
		return el;
	}

	/** A <br> at the very end, so a trailing line break shows. Not part of the value. */
	function endMarker() {
		let br = editor.querySelector<HTMLElement>('br[data-end]');
		if (!br || br !== editor.lastChild) {
			br?.remove();
			br = document.createElement('br');
			br.dataset.end = '';
			editor.append(br);
		}
		return br;
	}

	function readSegments(): Segment[] {
		const out: Segment[] = [];
		const push = (kind: Segment['kind'], text: string) => {
			text = text.replaceAll(String.fromCharCode(0xa0), ' ');
			const last = out.at(-1);
			if (kind === 'text' && last?.kind === 'text') last.text += text;
			else if (text) out.push({ kind, text });
		};
		const walk = (node: Node) => {
			for (const child of node.childNodes) {
				if (child.nodeType === Node.TEXT_NODE) push('text', child.nodeValue ?? '');
				else if (isChip(child)) push('english', (child.textContent ?? '').trim());
				else if (child.nodeName === 'BR') {
					if (!isEndMarker(child)) push('text', '\n');
				} else {
					// Pasted or browser-made blocks count as line breaks.
					if ((child.nodeName === 'DIV' || child.nodeName === 'P') && out.length) push('text', '\n');
					walk(child);
				}
			}
		};
		walk(editor);
		return out;
	}

	function render(segments: Segment[]) {
		editor.replaceChildren(
			...segments.map((s) => (s.kind === 'english' ? makeChip(s.text) : document.createTextNode(s.text)))
		);
		endMarker();
	}

	export function getValue(): string {
		return serializeEntry(readSegments()).trim();
	}

	function changed() {
		endMarker();
		const value = getValue();
		empty = !value;
		arabicScript = writtenInArabic(value);
		onchange(value);
	}

	/** Characters from the start of the editor to the cursor (a chip counts its text). */
	function caretOffset(): number | null {
		const sel = getSelection();
		if (!sel?.rangeCount) return null;
		const r = sel.getRangeAt(0);
		if (!editor.contains(r.endContainer)) return null;
		const before = document.createRange();
		before.selectNodeContents(editor);
		before.setEnd(r.endContainer, r.endOffset);
		return before.toString().length;
	}

	function select(r: Range) {
		const sel = getSelection();
		sel?.removeAllRanges();
		sel?.addRange(r);
		saved = r.cloneRange();
	}

	function setCaret(offset: number) {
		const r = document.createRange();
		let left = offset;
		for (const child of editor.childNodes) {
			if (child.nodeType === Node.TEXT_NODE) {
				const len = child.nodeValue?.length ?? 0;
				if (left <= len) {
					r.setStart(child, left);
					r.collapse(true);
					return select(r);
				}
				left -= len;
			} else if (isChip(child)) {
				left -= child.textContent?.length ?? 0;
				// A cursor that would land inside a chip goes after it.
				if (left <= 0) {
					r.setStartAfter(child);
					r.collapse(true);
					return select(r);
				}
			}
		}
		r.setStartBefore(endMarker());
		r.collapse(true);
		select(r);
	}

	/**
	 * Re-renders with every finished Latin run as a chip, keeping the cursor where it was.
	 * Only in an Arabic-script entry: in Franco, Latin is the writing itself, not English.
	 */
	export function normalize() {
		const segments = readSegments();
		const arabic = writtenInArabic(segments.map((s) => s.text).join(''));
		const flat = [...editor.childNodes].every((n) => n.nodeType === Node.TEXT_NODE || isChip(n) || isEndMarker(n));
		if (flat && (!arabic || !segments.some((s) => s.kind === 'text' && hasLatin(s.text)))) return;
		const offset = document.activeElement === editor ? caretOffset() : null;
		render(arabic ? chipify(segments) : segments);
		if (offset !== null) setCaret(offset);
		changed();
	}

	/** Where typed text goes: the cursor, else the last cursor, else the end. Never inside a chip. */
	function insertionRange(): Range {
		const sel = getSelection();
		const current = sel?.rangeCount ? sel.getRangeAt(0) : null;
		let r =
			current && editor.contains(current.startContainer)
				? current
				: saved && editor.contains(saved.startContainer)
					? saved.cloneRange()
					: null;
		const end = endMarker();
		if (!r) {
			r = document.createRange();
			r.setStartBefore(end);
			r.collapse(true);
		}
		const container = r.startContainer;
		const chip = (container.nodeType === Node.TEXT_NODE ? container.parentElement : (container as Element))?.closest?.(
			'[data-chip]'
		);
		if (chip && editor.contains(chip)) {
			r = document.createRange();
			r.setStartAfter(chip);
			r.collapse(true);
		}
		if (r.startContainer === editor && r.startOffset > [...editor.childNodes].indexOf(end)) {
			r.setStartBefore(end);
			r.collapse(true);
		}
		return r;
	}

	/** Types text at the cursor, as if from the keyboard. */
	export function insertText(text: string) {
		if (disabled) return;
		const r = insertionRange();
		if (document.activeElement !== editor) editor.focus({ preventScroll: true });
		r.deleteContents();
		const node = document.createTextNode(text);
		r.insertNode(node);
		r.setStartAfter(node);
		r.collapse(true);
		select(r);
		editor.normalize();
		changed();
	}

	/** Adds an English word (or phrase) at the cursor as a chip. */
	export function insertEnglish(word: string) {
		const clean = word.replace(/[[\]\n]/g, ' ').trim();
		if (!clean) return;
		const r = insertionRange();
		const before = document.createRange();
		before.selectNodeContents(editor);
		before.setEnd(r.startContainer, r.startOffset);
		const needsSpace = before.toString().length > 0 && !/\s$/.test(before.toString());
		select(r);
		insertText(`${needsSpace ? ' ' : ''}${clean} `);
		// The chip is made straight away, even when English sits right next to English.
		const offset = caretOffset();
		const segments = readSegments();
		render(chipify(segments));
		if (offset !== null) setCaret(offset);
		changed();
	}

	/** Puts the cursor at the end of the entry. */
	export function focus() {
		if (disabled) return;
		editor.focus({ preventScroll: true });
		const r = document.createRange();
		r.setStartBefore(endMarker());
		r.collapse(true);
		select(r);
	}

	/** Adds text (a voice transcript) at the end of the entry. */
	export function appendText(text: string) {
		const r = document.createRange();
		r.setStartBefore(endMarker());
		r.collapse(true);
		saved = r;
		if (document.activeElement === editor) select(r);
		const current = getValue();
		insertText(`${current && !/\s$/.test(current) ? ' ' : ''}${text.trim()} `);
		normalize();
	}

	/** Backspace from the on-screen keys. */
	export function deleteBackward() {
		if (disabled) return;
		const r = insertionRange();
		if (document.activeElement !== editor) editor.focus({ preventScroll: true });
		select(r);
		const sel = getSelection();
		if (!sel) return;
		if (sel.isCollapsed) sel.modify('extend', 'backward', 'character');
		sel.deleteFromDocument();
		if (sel.rangeCount) saved = sel.getRangeAt(0).cloneRange();
		changed();
	}

	function onkeydown(e: KeyboardEvent) {
		if (!arabicKeys || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
		const ch = arabicForKey(e.code, e.shiftKey);
		if (ch) {
			e.preventDefault();
			insertText(ch);
		}
	}

	function onbeforeinput(e: InputEvent) {
		// Line breaks go in as "\n" text, so the DOM stays flat (no browser-made <div>s).
		if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
			e.preventDefault();
			insertText('\n');
		}
	}

	function oninput(e: Event) {
		const ie = e as InputEvent;
		// A finished word (space or punctuation typed) is when English becomes a chip.
		if (!ie.isComposing && ie.data && /[\s.,!?;:،؟)]$/.test(ie.data)) normalize();
		else changed();
	}

	function onpaste(e: ClipboardEvent) {
		e.preventDefault();
		const text = e.clipboardData?.getData('text/plain') ?? '';
		if (!text) return;
		insertText(text.replace(/\r\n?/g, '\n'));
		normalize();
	}

	/** Tapping a chip turns it back into text, to fix a typo. */
	function onclick(e: MouseEvent) {
		const chip = (e.target as Element).closest?.('[data-chip]');
		if (!chip || !editor.contains(chip) || disabled) return;
		const text = document.createTextNode(chip.textContent ?? '');
		chip.replaceWith(text);
		const r = document.createRange();
		r.setStart(text, text.length);
		r.collapse(true);
		select(r);
		editor.normalize();
		changed();
	}

	onMount(() => {
		render(parseEntry(initial));
		changed();
		const remember = () => {
			const sel = getSelection();
			if (sel?.rangeCount && editor.contains(sel.getRangeAt(0).startContainer)) saved = sel.getRangeAt(0).cloneRange();
		};
		document.addEventListener('selectionchange', remember);
		return () => document.removeEventListener('selectionchange', remember);
	});
</script>

<div class="wrap">
	<div
		bind:this={editor}
		class="editor"
		role="textbox"
		tabindex="0"
		aria-multiline="true"
		aria-label="Today's diary entry"
		aria-disabled={disabled}
		contenteditable={disabled ? 'false' : 'true'}
		dir={arabicScript ? 'rtl' : 'ltr'}
		lang={arabicScript ? 'ar' : 'en'}
		inputmode={arabicKeys ? 'none' : 'text'}
		spellcheck="false"
		{onkeydown}
		{onbeforeinput}
		{oninput}
		{onpaste}
		{onclick}
		onblur={normalize}
	></div>
	{#if empty && placeholder}
		<p class="placeholder" aria-hidden="true">{placeholder}</p>
	{/if}
</div>

<style>
	.wrap {
		position: relative;
	}
	.editor {
		min-height: 9.5rem;
		width: 100%;
		padding: 0.9rem 1rem;
		border-radius: 0.9rem;
		border: 2px solid var(--tile5);
		background: var(--tile2);
		color: var(--text1);
		font-size: 1.2rem;
		line-height: 2;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		text-align: start;
	}
	.editor:focus {
		outline: none;
		border-color: var(--tile6);
	}
	.editor[aria-disabled='true'] {
		opacity: 0.7;
	}
	.editor :global(.chip) {
		display: inline-block;
		margin: 0 0.1em;
		padding: 0 0.5em;
		border-radius: 0.5em;
		border: 1px solid rgba(14, 165, 233, 0.45);
		background: rgba(14, 165, 233, 0.14);
		font-size: 0.85em;
		font-weight: 600;
		line-height: 1.7;
		unicode-bidi: isolate;
		cursor: pointer;
		user-select: none;
	}
	.placeholder {
		position: absolute;
		top: 0.9rem;
		right: 1.1rem;
		left: 1.1rem;
		font-size: 1.2rem;
		line-height: 2;
		color: var(--text2);
		opacity: 0.7;
		pointer-events: none;
		text-align: right;
	}
</style>
