import { Injectable, signal } from '@angular/core';
import { AppState } from './models';

/** Unsaved changes, handed to the preview frame (the same tab, so session storage is shared). */
export interface PreviewDraft { patch: Partial<AppState>; /** Section of the home page to show. */ section?: string; /** Banner slide to hold on screen. */ slide?: number; }

const KEY = 'temple-preview';

export const isPreview = () => new URLSearchParams(location.search).has('preview');

export function previewDraft(): PreviewDraft | null {
  if (!isPreview()) return null;
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

export interface PreviewRequest extends PreviewDraft {
  /** Page to open; the home page when left out. */ path?: string;
  dirty: boolean;
  save: () => void;
}

/** What the admin's preview window is showing. */
@Injectable({ providedIn: 'root' })
export class PreviewService {
  readonly request = signal<PreviewRequest | null>(null);

  /** False if the changes are too large to hand over. */
  open(request: PreviewRequest): boolean {
    const { patch, section, slide } = request;
    try { sessionStorage.setItem(KEY, JSON.stringify({ patch, section, slide })); } catch { return false; }
    this.request.set(request);
    return true;
  }
  close(): void { this.request.set(null); sessionStorage.removeItem(KEY); }
}
