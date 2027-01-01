import { Pipe, PipeTransform } from '@angular/core';

/** 12500 → ₹12,500 (Indian digit grouping). */
@Pipe({ name: 'inr' })
export class InrPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return '₹' + Number(value ?? 0).toLocaleString('en-IN');
  }
}

/** 2026-12-04 → 04 Dec 2026 */
@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    if (!iso) return '';
    const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
    return isNaN(date.getTime()) ? iso : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}

/** The public website's dates, in Tamil: 2026-12-04 → 04 டிச., 2026 */
@Pipe({ name: 'taDate' })
export class TaDatePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    if (!iso) return '';
    const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
    return isNaN(date.getTime()) ? iso : date.toLocaleDateString('ta-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
