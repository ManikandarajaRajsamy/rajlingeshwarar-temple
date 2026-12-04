import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { Donation, Expense, ExpenseStatus, Fund, PaymentMethod } from './models';
import { StoreService } from './store.service';
import { percentOf, sumBy, todayIso } from './utils';

export interface FundSummary {
  fund: Fund;
  collections: number;
  approvedExpenses: number;
  balance: number;
  percent: number;
}

export interface ManualCollection {
  family: string; fundId: string; amount: number; method: PaymentMethod; date: string; reference: string;
}
export interface RegistrationDetails { donorName: string; family: string; fundId: string; amount: number; }

/** Donations, collections, expenses and fund balances. */
@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly store = inject(StoreService);
  private readonly auth = inject(AuthService);

  readonly donations = computed(() => this.store.state().donations);
  readonly expenses = computed(() => this.store.state().expenses);
  readonly registered = computed(() => this.donations().filter(d => d.status === 'Registered'));

  /** Balance = opening + collections + transfers in − approved expenses − transfers out. */
  readonly fundSummaries = computed<FundSummary[]>(() =>
    this.store.state().funds.map(fund => {
      const collections = sumBy(this.registered().filter(d => d.fundId === fund.id), d => d.amount);
      const approvedExpenses = sumBy(this.expenses().filter(e => e.fundId === fund.id && e.status === 'Approved'), e => e.amount);
      return {
        fund, collections, approvedExpenses,
        balance: fund.opening + collections + fund.transfersIn - approvedExpenses - fund.transfersOut,
        percent: percentOf(collections, fund.goal),
      };
    }));

  fundName(id: string): string {
    return this.store.state().funds.find(f => f.id === id)?.nameEn ?? '?';
  }

  // ---- donations ----
  register(id: string, details: RegistrationDetails): string {
    const receiptNo = this.store.nextReceiptNo();
    this.store.patch({
      donations: this.donations().map(d => d.id === id
        ? { ...d, ...details, status: 'Registered', receiptNo } : d),
    });
    this.ensureFamily(details.family, details.donorName);
    this.store.log('register', `${receiptNo} ₹${details.amount} to ${this.fundName(details.fundId)}`);
    return receiptNo;
  }

  cancel(id: string): void {
    this.store.patch({ donations: this.donations().map(d => d.id === id ? { ...d, status: 'Cancelled' } : d) });
    this.store.log('cancel-donation', id);
  }

  recordManual(input: ManualCollection): string {
    const receiptNo = this.store.nextReceiptNo();
    const donation: Donation = {
      id: this.store.nextId('d'), date: input.date, fundId: input.fundId, donorName: input.family, family: input.family,
      mobile: '', amount: input.amount, method: input.method, status: 'Registered',
      reference: input.reference || '—', receiptNo, source: 'manual',
    };
    this.store.patch({ donations: [...this.donations(), donation] });
    this.ensureFamily(input.family, input.family);
    this.store.log('manual-collection', `${receiptNo} ₹${input.amount} ${input.method}`);
    return receiptNo;
  }

  // ---- expenses ----
  addExpense(input: Omit<Expense, 'id' | 'date' | 'status' | 'createdBy'>): void {
    const expense: Expense = {
      ...input, id: this.store.nextId('x'), date: todayIso(), status: 'Pending', createdBy: this.auth.username(),
    };
    this.store.patch({ expenses: [...this.expenses(), expense] });
    this.store.log('expense-add', `${expense.category} ₹${expense.amount}`);
  }

  /** Only the Founder may decide an expense. Returns false when blocked. */
  decideExpense(id: string, status: Exclude<ExpenseStatus, 'Pending'>): boolean {
    if (!this.auth.isFounder()) {
      this.store.log('BLOCKED', `non-founder tried to set ${status} on expense ${id}`);
      return false;
    }
    this.store.patch({ expenses: this.expenses().map(e => e.id === id ? { ...e, status } : e) });
    this.store.log(status === 'Approved' ? 'approve-expense' : 'reject-expense', id);
    return true;
  }

  // ---- funds ----
  saveFund(fund: Omit<Fund, 'id' | 'image'> & { id?: string }): void {
    const funds = this.store.state().funds;
    const next = fund.id
      ? funds.map(f => f.id === fund.id ? { ...f, ...fund, id: f.id } : f)
      : [...funds, { ...fund, id: this.store.nextId('f'), image: 'images/fund-general.jpg' }];
    this.store.patch({ funds: next });
    this.store.log('save-fund', fund.nameEn);
  }

  private ensureFamily(family: string, member: string): void {
    const name = family.trim();
    const families = this.store.state().families;
    if (!name || families.some(f => f.name.toLowerCase() === name.toLowerCase())) return;
    this.store.patch({
      families: [...families, { id: this.store.nextId('m'), name, member, tier: 'Well-wisher', year: new Date().getFullYear(), consent: false }],
    });
  }
}
