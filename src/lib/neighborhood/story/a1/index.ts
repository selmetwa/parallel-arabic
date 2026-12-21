/** The A1 story, in order: from landing in Cairo to the end-of-A1 big day. */
import type { Chapter } from '../types';
import { breakfast, bigDay, classDay, flat, fridge, lost, plans, week } from './guided';
import { landing, meetSayed, taxi } from './scripted';

export const A1_CHAPTERS: Chapter[] = [landing, taxi, meetSayed, flat, breakfast, fridge, lost, classDay, plans, week, bigDay];
