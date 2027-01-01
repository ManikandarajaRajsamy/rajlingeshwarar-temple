import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { api, serverMode } from '../core/api';
import { ContentService } from '../core/content.service';
import { DONOR_KINDS, DonorKind, FamilyMember, RASIS, starsOf } from '../core/models';
import { isPhone } from '../core/phone';
import { ContactNumbersComponent } from '../shared/contact-numbers.component';
import { DatePartsComponent } from '../shared/date-parts.component';
import { ImageUploadComponent } from '../shared/image-upload.component';
import { PhoneInputComponent } from '../shared/phone-input.component';
import { StarPickerComponent } from '../shared/star-picker.component';

type Person = Omit<FamilyMember, 'name' | 'whatsapp'>;

/** The form the temple shares by link: people enter their own details, which wait for the temple's approval. */
@Component({
  selector: 'app-register-page',
  imports: [RouterLink, ContactNumbersComponent, DatePartsComponent, ImageUploadComponent, PhoneInputComponent, StarPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main id="main" class="reg">
      <div class="rg-banner">
        <span class="rg-om" aria-hidden="true">ॐ</span>
        <h1 class="ta">{{ temple().nameTa }}</h1>
        <p>{{ temple().nameEn }}</p>
        <h2><span class="ta">நன்கொடையாளர் பதிவுப் படிவம்</span> · Donor Registration</h2>
      </div>

      @if (!open) {
        <section><p>This form is not available here. Please contact the temple.</p></section>
      } @else if (sent()) {
        <section class="done" role="status">
          <h3><span class="ta">நன்றி!</span> Thank you!</h3>
          <p>Your details have reached the temple. They will be added after the temple checks them.</p>
          <p><a class="btn btn-maroon" routerLink="/">Visit the temple website</a></p>
        </section>
      } @else {
        <form (submit)="send($event)" novalidate>
          <section>
            <h3><i>1</i><span>Your details<small class="ta">அடிப்படை விவரம் · about 2 minutes, * is required</small></span></h3>
            <div class="kind" role="radiogroup" aria-label="Registering as">
              @for (k of kinds; track k) { <label><input type="radio" name="kind" [checked]="kind() === k" (change)="kind.set(k)" /> {{ k === 'Family' ? 'Family · குடும்பம்' : 'Individual · தனிநபர்' }}</label> }
            </div>
            <label class="f">{{ isFamily() ? 'Family name · குடும்பப் பெயர் *' : 'Full name · பெயர் *' }}<input maxlength="120" autocomplete="name" [value]="name()" (input)="name.set(val($event))" />
              @if (tried() && !name().trim()) { <small>Please enter the name.</small> }</label>
            @if (isFamily()) { <label class="f">Head of family · குடும்பத் தலைவர் *<input maxlength="100" [value]="member()" (input)="member.set(val($event))" />
              @if (tried() && !member().trim()) { <small>Please enter the head of family.</small> }</label> }
            <app-contact-numbers class="two" [mobile]="mobile()" (mobileChange)="mobile.set($event)" [whatsapp]="whatsapp()" (whatsappChange)="whatsapp.set($event)" [showError]="tried()" />
            <label class="f">Place / village · ஊர்<input maxlength="100" [value]="place()" (input)="place.set(val($event))" /></label>
            <label class="f">Address · விலாசம்<textarea rows="2" maxlength="300" autocomplete="street-address" [value]="address()" (input)="address.set(val($event))"></textarea></label>
          </section>

          <section>
            <h3><i>2</i><span>{{ isFamily() ? 'Head of family' : 'Pooja details' }}<small class="ta">பூஜை விவரங்கள் · optional</small></span></h3>
            <div class="person">
            <app-image-upload [value]="head().photo" [maxSize]="320" [label]="isFamily() ? 'Head of family photo' : 'Your photo'" (changed)="setHead({ photo: $event })" />
            <div class="two">
              <label class="f">Rasi · ராசி<select (change)="setHead({ rasi: val($event), star: keep(val($event), head().star) })"><option value="">—</option>@for (r of rasis; track r) { <option [value]="r" [selected]="head().rasi === r">{{ r }}</option> }</select></label>
              <app-star-picker [rasi]="head().rasi" [value]="head().star" (picked)="setHead({ star: $event })" />
              <app-date-parts label="Birthday · பிறந்த நாள்" [value]="head().birthDate ?? ''" (valueChange)="setHead({ birthDate: $event })" />
              <app-date-parts label="Wedding day · திருமண நாள்" [value]="head().weddingDate ?? ''" (valueChange)="setHead({ weddingDate: $event })" />
            </div>
            </div>
          </section>

          @if (isFamily()) {
            <section>
              <h3><i>3</i><span>Family members<small class="ta">குடும்ப உறுப்பினர்கள் · optional</small></span></h3>
              @for (p of people(); track $index) {
                <fieldset class="person">
                  <legend>{{ p.name || 'Member ' + ($index + 1) }}</legend>
                  <button type="button" class="remove" (click)="removePerson($index)">Remove</button>
                  <app-image-upload [value]="p.photo" [maxSize]="320" label="Member photo" (changed)="setPerson($index, { photo: $event })" />
                  <div class="two">
                    <label class="f">Name · பெயர் *<input maxlength="100" [value]="p.name" (input)="setPerson($index, { name: val($event) })" />
                      @if (tried() && !p.name.trim()) { <small>Enter the name, or remove this member.</small> }</label>
                    <label class="f">Relation · உறவு<input maxlength="40" placeholder="Wife, Son, Daughter…" [value]="p.relation ?? ''" (input)="setPerson($index, { relation: val($event) })" /></label>
                    <app-phone label="Mobile number" [value]="p.mobile ?? ''" (valueChange)="setPerson($index, { mobile: $event })" [showError]="false" />
                    <label class="f">Rasi · ராசி<select (change)="setPerson($index, { rasi: val($event), star: keep(val($event), p.star) })"><option value="">—</option>@for (r of rasis; track r) { <option [value]="r" [selected]="p.rasi === r">{{ r }}</option> }</select></label>
                    <app-star-picker [rasi]="p.rasi" [value]="p.star" (picked)="setPerson($index, { star: $event })" />
                    <app-date-parts label="Birthday · பிறந்த நாள்" [value]="p.birthDate ?? ''" (valueChange)="setPerson($index, { birthDate: $event })" />
                    <app-date-parts label="Wedding day · திருமண நாள்" [value]="p.weddingDate ?? ''" (valueChange)="setPerson($index, { weddingDate: $event })" />
                  </div>
                </fieldset>
              }
              @if (people().length < 15) { <button type="button" class="btn btn-line add" (click)="addPerson()">+ Add member · உறுப்பினர் சேர்க்க</button> }
              <div class="group"><app-image-upload [value]="familyPhoto()" [maxSize]="480" label="Family photo (all together)" (changed)="familyPhoto.set($event)" /><p><b>Family photo</b><span class="ta">குடும்பப் புகைப்படம் · all together, optional</span></p></div>
            </section>
          }

          <section>
            <h3><i>{{ isFamily() ? 4 : 3 }}</i><span>Confirm and send<small class="ta">உறுதி செய்து அனுப்பவும்</small></span></h3>
            <label class="tick"><input type="checkbox" [checked]="agreed()" (change)="agreed.set($any($event.target).checked)" />
              <span>I agree that the temple may keep these details for poojas, receipts and temple news. I have my family's permission to share theirs. *</span></label>
            <label class="tick"><input type="checkbox" [checked]="consent()" (change)="consent.set($any($event.target).checked)" />
              <span>Also show our names and photos on the temple website's donor board, with birthday and anniversary wishes (day and month only). <em>Optional</em></span></label>
            <!-- people never see this box; programs that fill every box give themselves away -->
            <input class="trap" tabindex="-1" autocomplete="off" aria-hidden="true" [value]="trap()" (input)="trap.set(val($event))" />
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn btn-maroon send" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send to the temple · அனுப்பு' }}</button>
          </section>
        </form>
      }
    </main>`,
  styles: `
    :host { display: block; min-height: 100vh; background: #f9f4ef; }
    .reg { max-width: 780px; margin: 0 auto; padding: 0 14px 48px; }
    .rg-banner { display: block; margin: 0 calc(50% - 50vw); padding: 28px 16px 70px; text-align: center; color: #fff; background: radial-gradient(circle at 50% -20%, #8e2c3b, var(--maroon) 45%, #46101a); border-bottom: 4px solid var(--gold); }
    .rg-om { display: inline-grid; place-items: center; width: 62px; height: 62px; border-radius: 50%; color: var(--gold); border: 2px solid var(--gold); box-shadow: 0 0 0 6px rgba(232, 163, 61, .15); font-size: 2rem; }
    h1 { max-width: 640px; margin: 14px auto 4px; font-size: clamp(1.05rem, 3.4vw, 1.45rem); line-height: 1.5; color: var(--gold); }
    .rg-banner p { margin: 0; font-size: .84rem; opacity: .85; }
    h2 { display: inline-block; margin: 16px 0 0; padding: 7px 18px; border: 1px solid rgba(255, 255, 255, .25); border-radius: 99px; background: rgba(255, 255, 255, .08); font-size: .9rem; font-weight: 600; color: #fff; }
    form, .rg-banner + section { display: block; position: relative; margin-top: -44px; }
    section { background: #fff; border: 1px solid #eee2db; border-radius: 18px; padding: 22px; margin-bottom: 16px; box-shadow: 0 8px 24px rgba(70, 16, 26, .06); }
    h3 { display: flex; align-items: center; gap: 12px; margin: 0 0 18px; padding-bottom: 14px; border-bottom: 1px solid #f0e6e0; font-size: 1.02rem; color: var(--maroon); }
    h3 i { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--maroon); color: var(--gold); font-style: normal; font-size: .9rem; }
    h3 small { display: block; font-size: .76rem; font-weight: 500; color: var(--muted); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .kind { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 18px; padding: 4px; border-radius: 14px; background: #f4ece7; }
    .kind label { display: grid; place-items: center; min-height: 42px; border-radius: 11px; font-weight: 600; font-size: .9rem; text-align: center; color: var(--muted); cursor: pointer; transition: .15s; }
    .kind input { position: absolute; opacity: 0; pointer-events: none; }
    .kind label:has(input:checked) { background: var(--maroon); color: #fff; box-shadow: 0 3px 10px rgba(110, 31, 43, .3); }
    .kind label:has(input:focus-visible) { outline: 2px solid var(--gold); }
    app-contact-numbers.two { display: grid; align-items: end; margin-bottom: 14px; }
    .f { display: block; font-size: .8rem; font-weight: 600; color: var(--muted); margin-bottom: 14px; }
    .two .f { margin-bottom: 0; }
    .f input, .f select, .f textarea { display: block; width: 100%; box-sizing: border-box; margin-top: 5px; min-height: 44px; border: 1px solid #d9ccc6; border-radius: 11px; padding: 9px 13px; font: inherit; font-size: .95rem; color: var(--ink); background-color: #fff; transition: border-color .15s, box-shadow .15s; }
    .f input:focus, .f select:focus, .f textarea:focus { outline: 0; border-color: var(--maroon); box-shadow: 0 0 0 3px rgba(110, 31, 43, .12); }
    .f small, .err { display: block; margin-top: 3px; color: var(--red, #c9393f); font-size: .78rem; }
    .person { display: grid; grid-template-columns: 128px minmax(0, 1fr); gap: 20px; align-items: start; }
    fieldset.person { border: 1px solid #eee2db; border-radius: 14px; padding: 18px 16px 16px; margin: 0 0 14px; position: relative; background: #fdfaf8; }
    legend { font-weight: 700; color: var(--maroon); padding: 0 8px; }
    .remove { position: absolute; top: 0; right: 12px; border: 0; background: none; color: var(--red, #c9393f); cursor: pointer; font: inherit; font-size: .78rem; font-weight: 600; }
    app-image-upload { display: block; }
    :host ::ng-deep .imgup { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    :host ::ng-deep .imgup-prev { display: grid; place-items: center; width: 104px; height: 104px; overflow: hidden; border-radius: 50%; border: 2px dashed #d9bfb6; background: #fbf3ee; color: var(--muted); font-size: .74rem; text-align: center; }
    :host ::ng-deep .imgup-prev img { width: 100%; height: 100%; object-fit: cover; }
    :host ::ng-deep .imgup-act { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    :host ::ng-deep .imgup-act .btn { white-space: nowrap; text-transform: none; letter-spacing: 0; padding: 7px 14px; font-size: .78rem; }
    :host ::ng-deep .sp-label { display: block; margin-bottom: 5px; font-size: .78rem; font-weight: 600; color: var(--muted); }
    :host ::ng-deep .sp-box { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 44px; }
    :host ::ng-deep .sp-box button { min-height: 36px; padding: 6px 14px; border: 1px solid #d9ccc6; border-radius: 99px; background: #fff; font: inherit; font-size: .84rem; color: var(--ink); cursor: pointer; }
    :host ::ng-deep .sp-box button.on { border-color: var(--maroon); background: var(--maroon); color: #fff; }
    :host ::ng-deep .sp-box.sp-empty { padding: 0 13px; border: 1px dashed #d9ccc6; border-radius: 11px; background: #fbf7f4; }
    :host ::ng-deep .sp-box.sp-empty::after { content: 'Choose the rasi first'; color: var(--muted); font-size: .84rem; }
    .add { width: 100%; text-transform: none; min-height: 46px; margin-bottom: 16px; border-style: dashed; }
    .group { display: flex; align-items: center; gap: 18px; padding: 14px; border-radius: 14px; background: #fbf7f4; }
    .group p { margin: 0; } .group span { display: block; color: var(--muted); font-size: .8rem; }
    .tick { display: flex; gap: 12px; margin-bottom: 12px; padding: 14px; border: 1px solid #eee2db; border-radius: 12px; font-size: .88rem; line-height: 1.55; cursor: pointer; }
    .tick:has(input:checked) { border-color: #d7a9a0; background: #fdf6f4; }
    .tick input { flex: none; width: 19px; height: 19px; margin-top: 2px; accent-color: var(--maroon); }
    .send { width: 100%; min-height: 52px; margin-top: 4px; border-radius: 14px; font-size: 1rem; }
    .err { margin-bottom: 10px; padding: 10px 14px; border-radius: 10px; background: #fdeeee; font-size: .85rem; }
    .trap { position: absolute; left: -10000px; }
    .done { text-align: center; padding: 40px 22px; }
    .done h3 { justify-content: center; border: 0; font-size: 1.3rem; }
    @media (max-width: 640px) {
      section { padding: 18px 14px; border-radius: 16px; }
      .two, app-contact-numbers.two, .person { grid-template-columns: minmax(0, 1fr); }
      .group { flex-direction: column; text-align: center; }
    }`,
})
export class RegisterPageComponent {
  private readonly content = inject(ContentService);
  protected readonly temple = computed(() => this.content.temple());
  protected readonly open = serverMode();
  protected readonly kinds = DONOR_KINDS;
  protected readonly rasis = RASIS;

  protected readonly kind = signal<DonorKind>('Family');
  protected readonly isFamily = computed(() => this.kind() === 'Family');
  protected readonly name = signal('');
  protected readonly member = signal('');
  protected readonly mobile = signal('');
  protected readonly whatsapp = signal<string | undefined>(undefined);
  protected readonly place = signal('');
  protected readonly address = signal('');
  protected readonly head = signal<Person>({});
  protected readonly people = signal<FamilyMember[]>([]);
  protected readonly familyPhoto = signal('');
  protected readonly agreed = signal(false);
  protected readonly consent = signal(false);
  protected readonly trap = signal('');
  protected readonly tried = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly sent = signal(false);

  protected val = (e: Event) => (e.target as HTMLInputElement).value;
  protected keep = (rasi: string, star: string | undefined) => star && starsOf(rasi).includes(star) ? star : '';
  protected setHead(patch: Partial<Person>): void { this.head.update(h => ({ ...h, ...patch })); }
  protected addPerson(): void { this.people.update(l => [...l, { name: '' }]); }
  protected removePerson(i: number): void { this.people.update(l => l.filter((_, j) => j !== i)); }
  protected setPerson(i: number, patch: Partial<FamilyMember>): void { this.people.update(l => l.map((p, j) => j === i ? { ...p, ...patch } : p)); }

  protected async send(e: Event): Promise<void> {
    e.preventDefault();
    if (this.busy()) return;
    this.tried.set(true);
    const family = this.isFamily();
    const people = family ? this.people() : [];
    const whatsapp = this.whatsapp();
    const problem = !this.name().trim() || (family && !this.member().trim()) || people.some(p => !p.name.trim()) ? 'Please fill in the names marked *.'
      : !isPhone(this.mobile()) || (whatsapp !== undefined && !isPhone(whatsapp)) ? 'Please check the mobile and WhatsApp numbers.'
      : people.some(p => p.mobile && !isPhone(p.mobile)) ? 'Please check the members’ mobile numbers.'
      : !this.agreed() ? 'Please tick the box to agree.' : '';
    this.error.set(problem);
    if (problem) return;
    if (this.trap()) { this.sent.set(true); return; }
    this.busy.set(true);
    const { photo, ...head } = this.head();
    try {
      await api('POST', '/public/registrations', {
        kind: this.kind(), name: this.name().trim(), member: family ? this.member().trim() : '', mobile: this.mobile(), whatsapp,
        place: this.place().trim(), address: this.address().trim(), ...head,
        // one picture for an individual; a family has the head's picture and one of everyone together
        headPhoto: family ? photo ?? '' : '', photo: family ? this.familyPhoto() : photo ?? '',
        people: people.map(p => ({ ...p, name: p.name.trim() })), agreed: true, consent: this.consent(),
      });
      this.sent.set(true);
      window.scrollTo({ top: 0 });
    } catch (error) { this.error.set((error as Error).message); }
    this.busy.set(false);
  }
}
